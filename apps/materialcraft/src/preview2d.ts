/**
 * 2D VIEW 面板：把选中节点（或输出通道）的纹理画到画布上。
 *
 * 自带 RGBA 通道切换、网格叠加、缩放（适应 / 1:1 / 加减）、直方图叠层与页脚信息，
 * 数据来自 engine.ts 的浮点纹理，绘制前通过 textureToImageData 转成 RGBA8。
 */
import { histogram, textureToImageData, type ChannelView, type Texture } from "./engine";
import { el, iconButton, q } from "./ui";

export interface Preview2DSource {
  texture: Texture | null;
  /** 例如 "BLEND" 或 "BRICK GENERATOR" */
  name: string;
  /** 输出端口名，例如 "Base color" */
  portLabel: string;
  format: string;
}

const CHANNELS: Array<{ id: ChannelView; label: string }> = [
  { id: "rgba", label: "RGBA" },
  { id: "r", label: "R" },
  { id: "g", label: "G" },
  { id: "b", label: "B" },
  { id: "a", label: "A" }
];

export class Preview2D {
  public root: HTMLElement;
  private titleEl: HTMLElement;
  private body: HTMLElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private histogramCanvas: HTMLCanvasElement;
  private footerEl: HTMLElement;
  private zoomEl: HTMLElement;
  private channelButtons = new Map<ChannelView, HTMLButtonElement>();
  private source: Preview2DSource | null = null;
  private channel: ChannelView = "rgba";
  private gridVisible = true;
  private imageData: ImageData | null = null;
  private imageKey = "";
  private zoomMode: "fit" | number = "fit";
  private observer: ResizeObserver | null = null;
  private onExport: () => void;

  constructor(container: HTMLElement, options: { onExport: () => void }) {
    this.onExport = options.onExport;
    this.root = el("section", "mc-panel mc-preview2d");
    this.root.innerHTML = `
      <header class="mc-panel__head mc-preview2d__head">
        <span class="mc-panel__title" id="mc-2d-title">2D VIEW</span>
        <span class="mc-spacer"></span>
        <div class="mc-preview2d__channels" role="group" aria-label="Channel"></div>
        <div class="mc-preview2d__tools"></div>
      </header>
      <div class="mc-preview2d__body">
        <canvas class="mc-preview2d__canvas"></canvas>
        <div class="mc-preview2d__grid" hidden></div>
        <div class="mc-preview2d__empty">Select a node to preview it</div>
        <canvas class="mc-preview2d__histogram" width="176" height="74"></canvas>
      </div>
      <footer class="mc-panel__foot mc-preview2d__foot">
        <span class="mc-preview2d__info">512 × 512 (RGBA, 16bpc)</span>
        <span class="mc-spacer"></span>
        <span class="mc-preview2d__zoom">100%</span>
      </footer>`;

    this.titleEl = q(".mc-panel__title", this.root);
    this.body = q(".mc-preview2d__body", this.root);
    this.canvas = q(".mc-preview2d__canvas", this.root);
    this.histogramCanvas = q(".mc-preview2d__histogram", this.root);
    this.footerEl = q(".mc-preview2d__info", this.root);
    this.zoomEl = q(".mc-preview2d__zoom", this.root);
    this.ctx = this.canvas.getContext("2d") as CanvasRenderingContext2D;

    const channelHost = q(".mc-preview2d__channels", this.root);
    for (const channel of CHANNELS) {
      const button = el("button", `mc-preview2d__channel${channel.id === this.channel ? " is-active" : ""}`);
      button.type = "button";
      button.textContent = channel.label;
      button.title = `Show ${channel.label}`;
      button.addEventListener("click", () => this.setChannel(channel.id));
      channelHost.appendChild(button);
      this.channelButtons.set(channel.id, button);
    }

    const tools = q(".mc-preview2d__tools", this.root);
    const gridButton = iconButton("grid", "Toggle grid", {}, 14);
    gridButton.classList.add("is-active");
    gridButton.addEventListener("click", () => {
      this.gridVisible = !this.gridVisible;
      gridButton.classList.toggle("is-active", this.gridVisible);
      this.drawOverlay();
    });
    const fitButton = iconButton("fit", "Fit in view", {}, 14);
    fitButton.addEventListener("click", () => this.fit());
    const actualButton = el("button", "mc-2d-textbtn", "1:1");
    actualButton.type = "button";
    actualButton.title = "Actual pixels";
    actualButton.addEventListener("click", () => this.actualSize());
    const exportButton = iconButton("download", "Export this view as PNG", {}, 14);
    exportButton.addEventListener("click", () => this.onExport());
    tools.append(gridButton, fitButton, actualButton, exportButton);

    container.appendChild(this.root);
    this.bindPointer();
    this.observeSize();
    this.setSource(null);
  }

  private observeSize(): void {
    if (typeof ResizeObserver === "undefined") return;
    this.observer = new ResizeObserver(() => this.render());
    this.observer.observe(this.body);
  }

  private bindPointer(): void {
    this.canvas.addEventListener(
      "wheel",
      event => {
        event.preventDefault();
        const current = this.currentZoom();
        this.setZoom(current * (event.deltaY < 0 ? 1.15 : 1 / 1.15));
      },
      { passive: false }
    );
    this.canvas.addEventListener("dblclick", () => this.fit());
  }

  setSource(source: Preview2DSource | null): void {
    this.source = source;
    this.imageData = null;
    this.imageKey = "";
    this.root.classList.toggle("is-empty", !source || !source.texture);
    this.titleEl.textContent = source ? `${source.name.toUpperCase()} — 2D VIEW` : "2D VIEW";
    this.render();
  }

  setChannel(channel: ChannelView): void {
    this.channel = channel;
    for (const [id, button] of this.channelButtons) button.classList.toggle("is-active", id === channel);
    this.imageData = null;
    this.render();
  }

  getChannel(): ChannelView {
    return this.channel;
  }

  getTexture(): Texture | null {
    return this.source?.texture ?? null;
  }

  setFormat(format: string): void {
    if (this.source) this.source.format = format;
    this.render();
  }

  setBusy(busy: boolean): void {
    this.root.classList.toggle("is-busy", busy);
  }

  fit(): void {
    this.zoomMode = "fit";
    this.render();
  }

  actualSize(): void {
    this.zoomMode = 1;
    this.render();
  }

  setZoom(zoom: number): void {
    this.zoomMode = Math.min(8, Math.max(0.05, zoom));
    this.render();
  }

  private currentZoom(): number {
    if (this.zoomMode !== "fit") return this.zoomMode;
    return this.fitScale();
  }

  private fitScale(): number {
    const texture = this.source?.texture;
    if (!texture) return 1;
    const rect = this.body.getBoundingClientRect();
    if (!rect.width || !rect.height) return 1;
    return Math.min((rect.width - 24) / texture.width, (rect.height - 24) / texture.height);
  }

  private ensureImage(): void {
    const texture = this.source?.texture;
    if (!texture) {
      this.imageData = null;
      return;
    }
    const key = `${texture.width}x${texture.height}:${this.channel}:${texture.data.byteLength}:${texture.data[0]}:${
      texture.data[texture.data.length - 4]
    }`;
    if (key === this.imageKey && this.imageData) return;
    this.imageKey = key;
    this.imageData = textureToImageData(texture, this.channel);
  }

  render(): void {
    const texture = this.source?.texture;
    const rect = this.body.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));
    if (this.canvas.width !== Math.round(width * dpr) || this.canvas.height !== Math.round(height * dpr)) {
      this.canvas.width = Math.round(width * dpr);
      this.canvas.height = Math.round(height * dpr);
    }
    this.canvas.style.width = `${rect.width}px`;
    this.canvas.style.height = `${rect.height}px`;

    const ctx = this.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#1d1e20";
    ctx.fillRect(0, 0, width, height);

    if (!texture) {
      this.footerEl.textContent = "No preview";
      this.zoomEl.textContent = "";
      this.drawHistogram(null);
      return;
    }

    this.ensureImage();
    const zoom = this.currentZoom();
    const drawW = texture.width * zoom;
    const drawH = texture.height * zoom;
    const x = (width - drawW) / 2;
    const y = (height - drawH) / 2;

    if (this.imageData) {
      const buffer = document.createElement("canvas");
      buffer.width = texture.width;
      buffer.height = texture.height;
      const bufferCtx = buffer.getContext("2d") as CanvasRenderingContext2D;
      bufferCtx.putImageData(this.imageData, 0, 0);
      ctx.imageSmoothingEnabled = zoom < 1.2;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(buffer, x, y, drawW, drawH);
    }

    this.drawOverlay();
    this.drawHistogram(texture);

    const format = this.source?.format ?? "16";
    const channelLabel = CHANNELS.find(item => item.id === this.channel)?.label ?? "RGBA";
    const port = this.source?.portLabel ? ` · ${this.source.portLabel}` : "";
    this.footerEl.textContent = `${texture.width} × ${texture.height} (${channelLabel}, ${format}bpc)${port}`;
    this.zoomEl.textContent = `${Math.round(zoom * 100)}%`;
  }

  private drawOverlay(): void {
    const grid = q<HTMLElement>(".mc-preview2d__grid", this.root);
    grid.hidden = !this.gridVisible || !this.source?.texture;
  }

  private drawHistogram(texture: Texture | null): void {
    const canvas = this.histogramCanvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "rgba(16, 17, 19, 0.82)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, canvas.width - 1, canvas.height - 1);
    if (!texture) return;

    const data = histogram(texture);
    const series: Array<[number[], string]> = [
      [data.r, "rgba(226, 84, 76, 0.75)"],
      [data.g, "rgba(96, 196, 112, 0.7)"],
      [data.b, "rgba(86, 142, 232, 0.75)"]
    ];
    for (const [values, color] of series) {
      ctx.beginPath();
      ctx.moveTo(0, canvas.height);
      for (let index = 0; index < values.length; index += 1) {
        const px = (index / (values.length - 1)) * canvas.width;
        const py = canvas.height - values[index] * (canvas.height - 6);
        ctx.lineTo(px, py);
      }
      ctx.lineTo(canvas.width, canvas.height);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    }
  }

  exportPng(): void {
    this.onExport();
  }

  dispose(): void {
    this.observer?.disconnect();
    this.observer = null;
  }

  static channelLabel(channel: ChannelView): string {
    return CHANNELS.find(item => item.id === channel)?.label ?? channel.toUpperCase();
  }
}
