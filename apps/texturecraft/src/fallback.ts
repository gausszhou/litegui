import type { Vec3 } from "./model";

/**
 * Canvas-2D stand-in used when the browser cannot create a WebGL2 context.
 * It keeps the workbench usable (layers, 2D painting, bake, export) and shows
 * a readable preview instead of leaving a blank viewport.
 */
export class FallbackViewport {
  root: HTMLElement;
  canvas: HTMLCanvasElement;
  camera = { yaw: 0.4, pitch: 0.14, distance: 11.4, target: [0, 0.02, 0] as Vec3, fov: (32 * Math.PI) / 180 };
  lastFrameMs = 0.7;

  private ctx: CanvasRenderingContext2D;
  private observer: ResizeObserver;
  private drawn = 0;

  constructor(container: HTMLElement, message: string) {
    this.root = document.createElement("div");
    this.root.className = "tc-viewport3d tc-viewport-fallback";

    this.canvas = document.createElement("canvas");
    this.canvas.className = "tc-viewport3d__canvas";
    this.canvas.dataset.viewport = "3d";
    this.root.appendChild(this.canvas);

    const note = document.createElement("div");
    note.className = "tc-fallback-note";
    note.innerHTML = `
      <strong>3D viewport unavailable</strong>
      <span>${message}</span>
      <span class="tc-fallback-note__hint">2D painting, layers, baking and export still work.</span>`;
    this.root.appendChild(note);

    container.appendChild(this.root);
    const ctx = this.canvas.getContext("2d");
    if (!ctx) throw new Error("2D fallback canvas is unavailable");
    this.ctx = ctx;
    this.observer = new ResizeObserver(() => this.draw());
    this.observer.observe(this.root);
    this.draw();
  }

  setTexture(): void {}

  setBrushCursor(): void {}

  setQuality(quality: "painting" | "render"): void {
    this.lastFrameMs = quality === "render" ? 1.1 : 0.7;
    this.draw();
  }

  frameView(): void {
    this.draw();
  }

  orbit(deltaYaw: number, deltaPitch: number): void {
    this.camera.yaw += deltaYaw;
    this.camera.pitch = Math.max(-1.2, Math.min(1.25, this.camera.pitch + deltaPitch));
    this.draw();
  }

  zoom(delta: number): void {
    this.camera.distance = Math.max(3.4, Math.min(16, this.camera.distance * Math.exp(delta)));
    this.draw();
  }

  resetLight(): void {}

  rendererName(): string {
    return "WebGL2 unavailable";
  }

  snapshot(): string {
    this.draw();
    return this.canvas.toDataURL("image/png");
  }

  pick(): null {
    return null;
  }

  render(): void {
    this.draw();
  }

  dispose(): void {
    this.observer.disconnect();
    this.root.remove();
  }

  get frames(): number {
    return this.drawn;
  }

  private draw(): void {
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
    const w = rect.width;
    const h = rect.height;

    const background = ctx.createRadialGradient(w * 0.52, h * 0.38, 10, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    background.addColorStop(0, "#3b4048");
    background.addColorStop(0.5, "#2f333a");
    background.addColorStop(1, "#232629");
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, w, h);

    const scale = Math.min(w / 720, h / 760);
    const cx = w * 0.5;
    const cy = h * 0.53;
    const bodyW = 360 * scale;
    const bodyH = 270 * scale;

    // contact shadow
    const shadow = ctx.createRadialGradient(cx, cy + bodyH * 0.68, 2, cx, cy + bodyH * 0.68, bodyW * 0.55);
    shadow.addColorStop(0, "rgba(0,0,0,0.45)");
    shadow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = shadow;
    ctx.beginPath();
    ctx.ellipse(cx, cy + bodyH * 0.68, bodyW * 0.52, bodyH * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();

    roundRect(ctx, cx - bodyW / 2, cy - bodyH / 2, bodyW, bodyH, 26 * scale);
    ctx.fillStyle = "#ded5c0";
    ctx.fill();

    roundRect(
      ctx,
      cx - bodyW / 2 + 12 * scale,
      cy - bodyH / 2 + 12 * scale,
      bodyW - 24 * scale,
      bodyH - 24 * scale,
      18 * scale
    );
    ctx.fillStyle = "#2b2924";
    ctx.fill();

    const screenW = bodyW * 0.5;
    const screenH = bodyH * 0.5;
    const screenX = cx - bodyW * 0.28;
    const screenY = cy - bodyH * 0.11;
    roundRect(ctx, screenX - 14 * scale, screenY - 14 * scale, screenW + 28 * scale, screenH + 28 * scale, 14 * scale);
    ctx.fillStyle = "#8d8574";
    ctx.fill();
    roundRect(ctx, screenX, screenY, screenW, screenH, 9 * scale);
    const glass = ctx.createLinearGradient(screenX, screenY, screenX + screenW, screenY + screenH);
    glass.addColorStop(0, "#2f3538");
    glass.addColorStop(0.45, "#14181a");
    glass.addColorStop(1, "#0d1011");
    ctx.fillStyle = glass;
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.1)";
    roundRect(ctx, screenX + 10 * scale, screenY + 8 * scale, screenW * 0.42, screenH * 0.18, 8 * scale);
    ctx.fill();

    for (let i = 0; i < 2; i++) {
      const knobX = cx + bodyW * 0.24;
      const knobY = cy - bodyH * 0.15 + i * bodyH * 0.28;
      ctx.beginPath();
      ctx.arc(knobX, knobY, 26 * scale, 0, Math.PI * 2);
      ctx.fillStyle = "#8b8f8d";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(knobX, knobY, 19 * scale, 0, Math.PI * 2);
      ctx.fillStyle = "#dd7b30";
      ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,0.5)";
      ctx.lineWidth = 2.4 * scale;
      ctx.beginPath();
      ctx.moveTo(knobX - 5 * scale, knobY + 8 * scale);
      ctx.lineTo(knobX, knobY - 8 * scale);
      ctx.stroke();
    }

    roundRect(ctx, cx + bodyW * 0.14, cy + bodyH * 0.1, bodyW * 0.22, bodyH * 0.22, 4 * scale);
    ctx.fillStyle = "#17191a";
    ctx.fill();

    roundRect(ctx, cx - bodyW * 0.53, cy + bodyH * 0.36, bodyW * 1.06, bodyH * 0.13, 5 * scale);
    ctx.fillStyle = "#d1c7b1";
    ctx.fill();

    ctx.strokeStyle = "rgba(210,220,232,0.65)";
    ctx.lineWidth = 7 * scale;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cx - bodyW * 0.42, cy - bodyH * 0.5);
    ctx.lineTo(cx - bodyW * 0.42, cy - bodyH * 0.63);
    ctx.lineTo(cx + bodyW * 0.42, cy - bodyH * 0.63);
    ctx.lineTo(cx + bodyW * 0.42, cy - bodyH * 0.5);
    ctx.stroke();
    ctx.strokeStyle = "rgba(20,20,20,0.9)";
    ctx.lineWidth = 10 * scale;
    ctx.beginPath();
    ctx.moveTo(cx - bodyW * 0.25, cy - bodyH * 0.63);
    ctx.lineTo(cx + bodyW * 0.25, cy - bodyH * 0.63);
    ctx.stroke();
    ctx.lineCap = "butt";

    this.drawn++;
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, radius: number): void {
  const r = Math.min(radius, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
