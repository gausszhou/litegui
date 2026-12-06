import { EventMitter } from "@gausszhou/litegui-core";

/** 示波器模式。 */
export type ScopeViewMode = "waveform" | "vectorscope" | "histogram";

/** 示波器像素来源：画布、图片或已经解码的像素。 */
export type ScopeViewSource = HTMLCanvasElement | HTMLImageElement | ImageData | null;

export interface ScopeViewOptions {
  id?: string;
  className?: string;
  /** 初始模式，默认 `waveform`。 */
  mode?: ScopeViewMode;
  /** 像素来源；不传时只画网格。 */
  source?: ScopeViewSource;
  /** 采样步长（每 N 个像素取一个点），默认 `3`；越小越密也越慢。 */
  pixelStep?: number;
  /** 是否画网格，默认 `true`。 */
  grid?: boolean;
  /** 左上角说明文字；不传则不显示。 */
  label?: string;
  /** 直方图是否按 RGB 三通道叠加，默认 `true`；`false` 时只看亮度。 */
  rgb?: boolean;
  /** 每次重绘后回调。 */
  onDraw?: (scope: ScopeView) => void;
}

/**
 * ScopeView — 视频示波器画布：波形（waveform）、矢量（vectorscope）、直方图（histogram）。
 *
 * ```ts
 * const scope = new ScopeView({ mode: "waveform", source: programCanvas, label: "Waveform" });
 * scope.appendTo(document.querySelector("#scope-host")!);
 * scope.setMode("vectorscope");
 * scope.setSource(nextFrameCanvas);
 * ```
 *
 * 画布跟随容器尺寸（ResizeObserver + devicePixelRatio），颜色走 `--lg-scope-*` 变量；
 * BEM：`.lg-scope`、`__canvas`、`__label`。
 */
export class ScopeView extends EventMitter {
  public readonly root: HTMLElement;
  public readonly canvas: HTMLCanvasElement;

  private readonly options: ScopeViewOptions;
  private modeValue: ScopeViewMode;
  private sourceValue: ScopeViewSource;
  private observer: ResizeObserver | null = null;
  private labelElement: HTMLSpanElement | null = null;

  constructor(options: ScopeViewOptions = {}) {
    super();
    this.options = options;
    this.modeValue = options.mode ?? "waveform";
    this.sourceValue = options.source ?? null;

    this.root = document.createElement("div");
    this.root.className = ["lg-scope", options.className].filter(Boolean).join(" ");
    if (options.id) this.root.id = options.id;

    this.canvas = document.createElement("canvas");
    this.canvas.className = "lg-scope__canvas";
    this.root.append(this.canvas);

    if (options.label) {
      this.labelElement = document.createElement("span");
      this.labelElement.className = "lg-scope__label";
      this.labelElement.textContent = options.label;
      this.root.append(this.labelElement);
    }

    if (typeof ResizeObserver !== "undefined") {
      this.observer = new ResizeObserver(() => this.draw());
      this.observer.observe(this.root);
    }
    this.draw();
  }

  get mode(): ScopeViewMode {
    return this.modeValue;
  }

  get source(): ScopeViewSource {
    return this.sourceValue;
  }

  /** 切换模式并重绘。 */
  setMode(mode: ScopeViewMode): this {
    if (mode === this.modeValue) return this;
    this.modeValue = mode;
    return this.draw();
  }

  /** 换像素来源并重绘；传 `null` 清空。 */
  setSource(source: ScopeViewSource): this {
    this.sourceValue = source;
    return this.draw();
  }

  setPixelStep(step: number): this {
    this.options.pixelStep = Math.max(1, Math.round(step));
    return this.draw();
  }

  /** 按当前模式重绘。 */
  draw(): this {
    const ctx = this.canvas.getContext("2d");
    if (!ctx) return this;

    const style = getComputedStyle(this.root);
    const width = Math.max(
      1,
      this.root.clientWidth || parseFloat(style.width) || this.canvas.width || 320
    );
    const height = Math.max(
      1,
      this.root.clientHeight || parseFloat(style.height) || this.canvas.height || 180
    );
    const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
    this.canvas.width = Math.max(1, Math.round(width * dpr));
    this.canvas.height = Math.max(1, Math.round(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const colors = {
      bg: style.getPropertyValue("--lg-scope-bg").trim() || "#050805",
      grid: style.getPropertyValue("--lg-scope-grid").trim() || "rgba(120, 200, 120, 0.16)",
      trace: style.getPropertyValue("--lg-scope-trace").trim() || "rgba(130, 235, 130, 0.78)",
      frame: style.getPropertyValue("--lg-scope-frame").trim() || "rgba(150, 255, 150, 0.28)"
    };

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = colors.bg;
    ctx.fillRect(0, 0, width, height);

    if (this.modeValue === "waveform") this.drawWaveform(ctx, width, height, colors);
    else if (this.modeValue === "vectorscope") this.drawVectorscope(ctx, width, height, colors);
    else this.drawHistogram(ctx, width, height, colors);

    if (this.options.grid !== false) {
      ctx.strokeStyle = colors.grid;
      ctx.lineWidth = 1;
      ctx.strokeRect(0.5, 0.5, Math.max(0, width - 1), Math.max(0, height - 1));
    }
    ctx.strokeStyle = colors.frame;
    ctx.strokeRect(0.5, 0.5, Math.max(0, width - 1), Math.max(0, height - 1));

    this.emit("draw", { mode: this.modeValue, width, height });
    this.options.onDraw?.(this);
    return this;
  }

  private drawWaveform(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    colors: { grid: string; trace: string }
  ): void {
    if (this.options.grid !== false) {
      for (let i = 1; i < 5; i += 1) {
        ctx.beginPath();
        ctx.moveTo(0, (height / 5) * i);
        ctx.lineTo(width, (height / 5) * i);
        ctx.strokeStyle = colors.grid;
        ctx.stroke();
      }
      for (let i = 1; i < 6; i += 1) {
        ctx.beginPath();
        ctx.moveTo((width / 6) * i, 0);
        ctx.lineTo((width / 6) * i, height);
        ctx.strokeStyle = colors.grid;
        ctx.stroke();
      }
    }

    const pixels = this.readPixels();
    if (!pixels) return;
    const { data, width: sourceWidth, height: sourceHeight } = pixels;
    const step = Math.max(1, this.options.pixelStep ?? 3);
    ctx.fillStyle = colors.trace;
    for (let y = 0; y < sourceHeight; y += step) {
      for (let x = 0; x < sourceWidth; x += step) {
        const index = (y * sourceWidth + x) * 4;
        const luma = data[index] * 0.2126 + data[index + 1] * 0.7152 + data[index + 2] * 0.0722;
        const px = (x / sourceWidth) * width;
        const py = (1 - luma / 255) * (height - 4) + 2;
        ctx.fillRect(px, py, 1, 1);
      }
    }
  }

  private drawVectorscope(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    colors: { grid: string; trace: string }
  ): void {
    const cx = width / 2;
    const cy = height / 2;
    const radius = Math.min(width, height) * 0.42;

    ctx.strokeStyle = colors.grid;
    for (const scale of [1, 0.5]) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius * scale, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(cx - radius, cy);
    ctx.lineTo(cx + radius, cy);
    ctx.moveTo(cx, cy - radius);
    ctx.lineTo(cx, cy + radius);
    ctx.stroke();

    const pixels = this.readPixels();
    if (!pixels) return;
    const { data, width: sourceWidth, height: sourceHeight } = pixels;
    const step = Math.max(1, this.options.pixelStep ?? 3);
    ctx.fillStyle = colors.trace;
    for (let y = 0; y < sourceHeight; y += step) {
      for (let x = 0; x < sourceWidth; x += step) {
        const index = (y * sourceWidth + x) * 4;
        const r = data[index] / 255;
        const g = data[index + 1] / 255;
        const b = data[index + 2] / 255;
        const cb = -0.168736 * r - 0.331264 * g + 0.5 * b;
        const cr = 0.5 * r - 0.418688 * g - 0.081312 * b;
        ctx.fillRect(cx + cb * radius * 2, cy - cr * radius * 2, 2, 2);
      }
    }
  }

  private drawHistogram(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    colors: { grid: string }
  ): void {
    if (this.options.grid !== false) {
      ctx.strokeStyle = colors.grid;
      for (let i = 1; i < 4; i += 1) {
        ctx.beginPath();
        ctx.moveTo(0, (height / 4) * i);
        ctx.lineTo(width, (height / 4) * i);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo((width / 4) * i, 0);
        ctx.lineTo((width / 4) * i, height);
        ctx.stroke();
      }
    }

    const pixels = this.readPixels();
    if (!pixels) return;
    const { data } = pixels;
    const step = Math.max(1, this.options.pixelStep ?? 3);
    const bins = Array.from({ length: 256 }, () => [0, 0, 0]);
    for (let index = 0; index < data.length; index += 4 * step) {
      bins[data[index]][0] += 1;
      bins[data[index + 1]][1] += 1;
      bins[data[index + 2]][2] += 1;
    }
    let max = 0;
    for (const bin of bins) max = Math.max(max, bin[0], bin[1], bin[2]);
    if (!max) return;

    const channels: Array<{ color: string; values: number[] }> = this.options.rgb === false
      ? [{ color: colors.grid.replace("0.16", "0.85"), values: bins.map(bin => (bin[0] + bin[1] + bin[2]) / 3) }]
      : [
          { color: "rgba(255, 92, 92, 0.72)", values: bins.map(bin => bin[0]) },
          { color: "rgba(92, 235, 122, 0.72)", values: bins.map(bin => bin[1]) },
          { color: "rgba(92, 162, 255, 0.72)", values: bins.map(bin => bin[2]) }
        ];
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const channel of channels) {
      ctx.beginPath();
      ctx.moveTo(0, height);
      channel.values.forEach((count, index) => {
        const x = (index / 255) * width;
        const y = height - (count / max) * (height - 6);
        ctx.lineTo(x, y);
      });
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fillStyle = channel.color;
      ctx.fill();
    }
    ctx.restore();
  }

  private readPixels(): ImageData | null {
    const source = this.sourceValue;
    if (!source) return null;

    if (typeof ImageData !== "undefined" && source instanceof ImageData) return source;

    if (typeof HTMLCanvasElement !== "undefined" && source instanceof HTMLCanvasElement) {
      if (!source.width || !source.height) return null;
      const context = source.getContext("2d");
      return context ? context.getImageData(0, 0, source.width, source.height) : null;
    }

    if (typeof HTMLImageElement !== "undefined" && source instanceof HTMLImageElement) {
      if (!source.complete || !source.naturalWidth) return null;
      const canvas = document.createElement("canvas");
      canvas.width = source.naturalWidth;
      canvas.height = source.naturalHeight;
      const context = canvas.getContext("2d");
      if (!context) return null;
      context.drawImage(source, 0, 0);
      return context.getImageData(0, 0, canvas.width, canvas.height);
    }

    return null;
  }

  appendTo(parent: HTMLElement): this {
    parent.append(this.root);
    return this;
  }

  destroy(): void {
    this.observer?.disconnect();
    this.observer = null;
    this.root.remove();
  }
}
