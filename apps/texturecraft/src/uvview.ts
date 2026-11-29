import type { UVRect } from "./model";

export interface UVPaintPoint {
  u: number;
  v: number;
  /** Brush radius in UV units. */
  radius: number;
}

export interface UVViewOptions {
  container: HTMLElement;
  getTexture: () => HTMLCanvasElement | null;
  getIslands: () => UVRect[];
  onStrokeStart?: (point: UVPaintPoint, event: PointerEvent) => void;
  onStrokeMove?: (point: UVPaintPoint, event: PointerEvent) => void;
  onStrokeEnd?: (event: PointerEvent) => void;
  onHover?: (point: UVPaintPoint | null) => void;
}

export class UVView {
  root: HTMLElement;
  canvas: HTMLCanvasElement;
  zoom = 1;
  panX = 0;
  panY = 0;
  onStatus?: (text: string) => void;

  private ctx: CanvasRenderingContext2D;
  private options: UVViewOptions;
  private cursor: HTMLElement;
  private dirty = true;
  private raf = 0;
  private pointerMode: "pan" | "paint" | null = null;
  private lastX = 0;
  private lastY = 0;
  private brushVisible = false;
  private brushSize = 24;
  private active = true;
  private hoverPoint: UVPaintPoint | null = null;
  private resizeObserver: ResizeObserver;
  private image: HTMLCanvasElement | null = null;
  private scratch: HTMLCanvasElement | null = null;

  constructor(options: UVViewOptions) {
    this.options = options;
    this.root = document.createElement("div");
    this.root.className = "tc-viewport2d";
    this.canvas = document.createElement("canvas");
    this.canvas.className = "tc-viewport2d__canvas";
    this.canvas.dataset.viewport = "2d";
    this.root.appendChild(this.canvas);

    const gizmo = document.createElement("div");
    gizmo.className = "tc-viewport-gizmo tc-viewport-gizmo--uv";
    gizmo.innerHTML = `
      <svg viewBox="0 0 46 46" aria-hidden="true">
        <path d="M23 26V8" stroke="#79b86a" stroke-width="1.6" />
        <path d="M18 12l5-5 5 5" fill="none" stroke="#79b86a" stroke-width="1.4" />
        <path d="M23 26h16" stroke="#c76b5b" stroke-width="1.6" />
        <path d="M35 21l5 5-5 5" fill="none" stroke="#c76b5b" stroke-width="1.4" />
        <circle cx="23" cy="26" r="2" fill="#d7d9dc" />
        <text x="19" y="6" fill="#79b86a">V</text>
        <text x="40" y="24" fill="#c76b5b">U</text>
      </svg>`;
    this.root.appendChild(gizmo);

    this.cursor = document.createElement("div");
    this.cursor.className = "tc-brush-cursor tc-brush-cursor--uv";
    this.cursor.hidden = true;
    this.root.appendChild(this.cursor);

    options.container.appendChild(this.root);
    const ctx = this.canvas.getContext("2d");
    if (!ctx) throw new Error("2D canvas unavailable");
    this.ctx = ctx;
    this.attachEvents();
    this.resizeObserver = new ResizeObserver(() => {
      this.dirty = true;
    });
    this.resizeObserver.observe(this.root);
    this.loop();
  }

  setActive(active: boolean): void {
    this.active = active;
    this.dirty = true;
  }

  setBrushCursor(sizePx: number, visible: boolean): void {
    this.brushSize = sizePx;
    this.brushVisible = visible;
    if (!visible) this.cursor.hidden = true;
    this.dirty = true;
  }

  invalidate(image?: HTMLCanvasElement | null): void {
    if (image) this.image = image;
    this.dirty = true;
  }

  fit(): void {
    this.zoom = 1;
    this.panX = 0;
    this.panY = 0;
    this.dirty = true;
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    this.resizeObserver.disconnect();
    this.root.remove();
  }

  /** Texture rectangle in CSS pixels inside the view. */
  private displayRect(): { x: number; y: number; size: number } {
    const rect = this.root.getBoundingClientRect();
    const available = Math.min(rect.width, rect.height) * 0.94;
    const size = Math.max(32, available * this.zoom);
    return {
      x: rect.width / 2 - size / 2 + this.panX,
      y: rect.height / 2 - size / 2 + this.panY,
      size
    };
  }

  private toUV(clientX: number, clientY: number): { u: number; v: number; radius: number } | null {
    const rect = this.root.getBoundingClientRect();
    const display = this.displayRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const u = (x - display.x) / display.size;
    const v = 1 - (y - display.y) / display.size;
    if (u < 0 || u > 1 || v < 0 || v > 1) return null;
    return { u, v, radius: this.brushSize / 2 / display.size };
  }

  private attachEvents(): void {
    this.canvas.addEventListener("contextmenu", event => event.preventDefault());
    this.canvas.addEventListener("pointerdown", event => {
      this.canvas.setPointerCapture(event.pointerId);
      this.lastX = event.clientX;
      this.lastY = event.clientY;
      if (event.button === 1 || event.altKey) {
        this.pointerMode = "pan";
        return;
      }
      if (event.button !== 0) return;
      const point = this.toUV(event.clientX, event.clientY);
      if (point) {
        this.pointerMode = "paint";
        this.options.onStrokeStart?.(point, event);
      } else {
        this.pointerMode = "pan";
      }
    });
    this.canvas.addEventListener("pointermove", event => {
      const point = this.toUV(event.clientX, event.clientY);
      this.hoverPoint = point;
      this.updateCursor(event.clientX, event.clientY);
      if (this.pointerMode === "paint" && point) {
        this.options.onStrokeMove?.(point, event);
        return;
      }
      if (this.pointerMode === "pan") {
        this.panX += event.clientX - this.lastX;
        this.panY += event.clientY - this.lastY;
        this.lastX = event.clientX;
        this.lastY = event.clientY;
        this.dirty = true;
        return;
      }
      this.options.onHover?.(point);
    });
    const end = (event: PointerEvent) => {
      if (this.pointerMode === "paint") this.options.onStrokeEnd?.(event);
      this.pointerMode = null;
      if (this.canvas.hasPointerCapture(event.pointerId)) this.canvas.releasePointerCapture(event.pointerId);
    };
    this.canvas.addEventListener("pointerup", end);
    this.canvas.addEventListener("pointercancel", end);
    this.canvas.addEventListener("pointerleave", () => {
      this.cursor.hidden = true;
    });
    this.canvas.addEventListener(
      "wheel",
      event => {
        event.preventDefault();
        const before = this.zoom;
        this.zoom = Math.max(0.5, Math.min(8, this.zoom * Math.exp(-event.deltaY * 0.0015)));
        if (before !== this.zoom) this.dirty = true;
      },
      { passive: false }
    );
  }

  private updateCursor(clientX: number, clientY: number): void {
    if (!this.brushVisible) {
      this.cursor.hidden = true;
      return;
    }
    const rect = this.root.getBoundingClientRect();
    const size = Math.max(3, this.brushSize);
    this.cursor.hidden = false;
    this.cursor.style.width = `${size}px`;
    this.cursor.style.height = `${size}px`;
    this.cursor.style.transform = `translate(${clientX - rect.left - size / 2}px, ${clientY - rect.top - size / 2}px)`;
    this.cursor.classList.toggle("is-off-surface", !this.hoverPoint);
  }

  private loop = (): void => {
    this.raf = requestAnimationFrame(this.loop);
    if (!this.dirty) return;
    this.dirty = false;
    this.render();
  };

  render(): void {
    const rect = this.root.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(rect.width * dpr));
    const height = Math.max(1, Math.round(rect.height * dpr));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
      this.canvas.style.width = "100%";
      this.canvas.style.height = "100%";
    }
    const ctx = this.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);

    const display = this.displayRect();
    const islands = this.options.getIslands();
    const texture = this.image ?? this.options.getTexture();

    // soft studio fade around the atlas, like the reference 2D view
    const glow = ctx.createRadialGradient(
      display.x + display.size / 2,
      display.y + display.size / 2,
      display.size * 0.2,
      display.x + display.size / 2,
      display.y + display.size / 2,
      display.size * 0.9
    );
    glow.addColorStop(0, "rgba(255,255,255,0.02)");
    glow.addColorStop(1, "rgba(0,0,0,0.12)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, rect.width, rect.height);

    ctx.save();
    ctx.translate(display.x, display.y);
    if (texture && texture.width > 0) {
      let source: HTMLCanvasElement | null = texture;
      if (islands.length) {
        const size = texture.width;
        if (!this.scratch || this.scratch.width !== size || this.scratch.height !== size) {
          this.scratch = document.createElement("canvas");
          this.scratch.width = size;
          this.scratch.height = size;
        }
        const scratchCtx = this.scratch.getContext("2d")!;
        scratchCtx.clearRect(0, 0, size, size);
        scratchCtx.globalCompositeOperation = "source-over";
        scratchCtx.drawImage(texture, 0, 0);
        scratchCtx.globalCompositeOperation = "destination-in";
        scratchCtx.fillStyle = "#ffffff";
        scratchCtx.beginPath();
        for (const island of islands) {
          scratchCtx.rect(island.x * size, (1 - island.y - island.h) * size, island.w * size, island.h * size);
        }
        scratchCtx.fill();
        scratchCtx.globalCompositeOperation = "source-over";
        source = this.scratch;
      }
      ctx.imageSmoothingEnabled = this.zoom < 2.5;
      if (source) ctx.drawImage(source, 0, 0, display.size, display.size);
      ctx.imageSmoothingEnabled = true;
    } else {
      ctx.fillStyle = "#20242a";
      ctx.fillRect(0, 0, display.size, display.size);
    }
    ctx.restore();

    if (!this.active) {
      ctx.fillStyle = "rgba(10, 12, 15, 0.35)";
      ctx.fillRect(0, 0, rect.width, rect.height);
    }
  }
}
