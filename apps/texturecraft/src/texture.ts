import { type BrushPreset, BRUSHES } from "./assets";
import { BODY_ISLANDS, type UVRect } from "./model";

export type ChannelId = "color" | "rough" | "metal" | "height" | "nrm" | "ao";
export type BlendMode = "norm" | "pass" | "mul" | "screen" | "overlay" | "add";
export type LayerKind = "paint" | "fill" | "folder" | "generator" | "filter";

export interface ChannelDef {
  id: ChannelId;
  label: string;
  short: string;
  paintable: boolean;
  default: number;
}

export const CHANNELS: ChannelDef[] = [
  { id: "color", label: "Base color", short: "color", paintable: true, default: 0 },
  { id: "rough", label: "Roughness", short: "rough", paintable: true, default: 0.5 },
  { id: "metal", label: "Metallic", short: "metal", paintable: true, default: 0 },
  { id: "height", label: "Height", short: "height", paintable: true, default: 0.5 },
  { id: "nrm", label: "Normal", short: "nrm", paintable: false, default: 0.5 },
  { id: "ao", label: "Ambient occlusion", short: "ao", paintable: false, default: 1 }
];

export const BLEND_MODES: Array<{ id: BlendMode; label: string; op: GlobalCompositeOperation }> = [
  { id: "norm", label: "Norm", op: "source-over" },
  { id: "pass", label: "Pass", op: "source-over" },
  { id: "mul", label: "Mult", op: "multiply" },
  { id: "screen", label: "Scrn", op: "screen" },
  { id: "overlay", label: "Ovrl", op: "overlay" },
  { id: "add", label: "Add", op: "lighter" }
];

export interface LayerNode {
  id: string;
  name: string;
  kind: LayerKind;
  blend: BlendMode;
  opacity: number;
  visible: boolean;
  expanded?: boolean;
  /** Fill layers ------------------------------------------------------- */
  color?: string;
  metallic?: number;
  roughness?: number;
  height?: number;
  projection?: string;
  scale?: number;
  rotation?: number;
  /** Fill/mask semantics: the fill is shown through its child paint layer's alpha. */
  masked?: boolean;
  maskState?: "none" | "white" | "black";
  /** Mask painted directly, without a child paint layer (Specks). */
  maskCanvas?: HTMLCanvasElement;
  /** Paint layers ------------------------------------------------------ */
  canvas?: HTMLCanvasElement;
  aux?: Partial<Record<ChannelId, HTMLCanvasElement>>;
  /** Generators/filters ------------------------------------------------- */
  generator?: string;
  children?: LayerNode[];
}

export interface TextureSet {
  id: string;
  name: string;
  resolution: number;
  shader: string;
  visible: boolean;
  layers: LayerNode[];
  activeLayerId: string;
  channel: ChannelId;
  metallic: number;
  roughness: number;
  cache: Partial<Record<ChannelId, HTMLCanvasElement>>;
  hasAux: Partial<Record<ChannelId, boolean>>;
  revision: number;
}

let layerUid = 1;
let setUid = 1;

export function nextLayerId(): string {
  return `layer-${layerUid++}`;
}

export function nextSetId(): string {
  return `set-${setUid++}`;
}

export function createPaintLayer(name: string, color = "#e07b39"): LayerNode {
  return {
    id: nextLayerId(),
    name,
    kind: "paint",
    blend: "norm",
    opacity: 100,
    visible: true,
    color,
    canvas: document.createElement("canvas")
  };
}

export function createFillLayer(name: string, color: string, options: Partial<LayerNode> = {}): LayerNode {
  return {
    id: nextLayerId(),
    name,
    kind: "fill",
    blend: "norm",
    opacity: 100,
    visible: true,
    color,
    metallic: 0,
    roughness: 0.5,
    height: 0.5,
    projection: "UV projection",
    scale: 1,
    rotation: 0,
    ...options
  };
}

export function createFolder(name: string, children: LayerNode[]): LayerNode {
  return {
    id: nextLayerId(),
    name,
    kind: "folder",
    blend: "pass",
    opacity: 100,
    visible: true,
    expanded: true,
    children
  };
}

export function createFilter(name: string, generator: string): LayerNode {
  return {
    id: nextLayerId(),
    name,
    kind: generator === "invert" ? "filter" : "generator",
    blend: "norm",
    opacity: 100,
    visible: true,
    generator
  };
}

function setupCanvas(canvas: HTMLCanvasElement, size: number): CanvasRenderingContext2D {
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas context unavailable");
  return ctx;
}

function uvToPixel(rect: UVRect, u: number, v: number, size: number): [number, number] {
  const x = (rect.x + u * rect.w) * size;
  const y = (1 - (rect.y + v * rect.h)) * size;
  return [x, y];
}

function drawCrayonStroke(
  ctx: CanvasRenderingContext2D,
  points: Array<[number, number]>,
  width: number,
  seed: number
): void {
  const rand = mulberry32(seed);
  for (let pass = 0; pass < 5; pass++) {
    ctx.beginPath();
    ctx.lineWidth = width * (0.55 + rand() * 0.7);
    ctx.strokeStyle = `rgba(255,255,255,${0.25 + rand() * 0.25})`;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    points.forEach(([x, y], index) => {
      const jx = x + (rand() - 0.5) * width * 0.7;
      const jy = y + (rand() - 0.5) * width * 0.7;
      if (index === 0) ctx.moveTo(jx, jy);
      else ctx.lineTo(jx, jy);
    });
    ctx.stroke();
  }
}

function drawFlower(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number, width: number): void {
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2 - Math.PI / 2;
    const px = cx + Math.cos(angle) * radius;
    const py = cy + Math.sin(angle) * radius;
    ctx.beginPath();
    ctx.lineWidth = width;
    ctx.strokeStyle = "rgba(255,255,255,0.95)";
    ctx.ellipse(px, py, radius * 0.62, radius * 0.42, angle, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.fillStyle = "rgba(255,255,255,0.95)";
  ctx.arc(cx, cy, radius * 0.3, 0, Math.PI * 2);
  ctx.fill();
}

function drawDoodleMask(canvas: HTMLCanvasElement, variant: "green" | "red" | "yellow"): void {
  const size = canvas.width;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const island = BODY_ISLANDS[0];
  const toPx = (u: number, v: number) => uvToPixel(island, u, v, size);
  const unit = island.w * size;

  if (variant === "green") {
    const stem: Array<[number, number]> = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const u = 0.46 + Math.sin(t * 4.6) * 0.06 + t * 0.02;
      const v = 0.3 + t * 0.22;
      stem.push(toPx(u, v));
    }
    drawCrayonStroke(ctx, stem, unit * 0.022, 7);
    const leafA: Array<[number, number]> = [toPx(0.47, 0.4), toPx(0.32, 0.32), toPx(0.39, 0.48), toPx(0.47, 0.42)];
    const leafB: Array<[number, number]> = [toPx(0.49, 0.5), toPx(0.65, 0.42), toPx(0.59, 0.57), toPx(0.49, 0.52)];
    drawCrayonStroke(ctx, leafA, unit * 0.02, 11);
    drawCrayonStroke(ctx, leafB, unit * 0.02, 13);
  }

  if (variant === "red") {
    const [cx, cy] = toPx(0.47, 0.56);
    drawFlower(ctx, cx, cy, unit * 0.185, unit * 0.025);
    const stem: Array<[number, number]> = [toPx(0.47, 0.48), toPx(0.45, 0.38), toPx(0.48, 0.31)];
    drawCrayonStroke(ctx, stem, unit * 0.018, 17);
  }

  if (variant === "yellow") {
    const [cx, cy] = toPx(0.7, 0.66);
    const rand = mulberry32(23);
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const inner = unit * 0.085;
      const outer = unit * (0.13 + rand() * 0.045);
      ctx.beginPath();
      ctx.lineWidth = unit * 0.016;
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
      ctx.lineTo(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.lineWidth = unit * 0.018;
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.arc(cx, cy, unit * 0.06, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawSpeckleMask(canvas: HTMLCanvasElement): void {
  const size = canvas.width;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const rand = mulberry32(1234);
  for (let i = 0; i < 260; i++) {
    const [x, y] = uvToPixel({ x: 0.01, y: 0.01, w: 0.98, h: 0.98 }, rand(), rand(), size);
    const r = 0.7 + rand() * 2.6;
    ctx.fillStyle = `rgba(255,255,255,${0.25 + rand() * 0.5})`;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.6 + rand() * 0.8), rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
}

function maskedChild(layer: LayerNode): LayerNode | undefined {
  return layer.children?.find(child => child.kind === "paint");
}

function maskOf(layer: LayerNode): HTMLCanvasElement | undefined {
  return layer.maskCanvas ?? maskedChild(layer)?.canvas;
}

function ensureCanvas(layer: LayerNode, channel: ChannelId, size: number): HTMLCanvasElement {
  if (channel === "color") {
    if (!layer.canvas) layer.canvas = document.createElement("canvas");
    return preserveResize(layer.canvas, size);
  }
  const aux = (layer.aux ??= {});
  if (!aux[channel]) {
    const canvas = document.createElement("canvas");
    setupCanvas(canvas, size);
    aux[channel] = canvas;
  }
  return preserveResize(aux[channel]!, size);
}

function ensureCanvasSize(canvas: HTMLCanvasElement, size: number): HTMLCanvasElement {
  if (canvas.width !== size) {
    const copy = document.createElement("canvas");
    copy.width = canvas.width;
    copy.height = canvas.height;
    copy.getContext("2d")?.drawImage(canvas, 0, 0);
    setupCanvas(canvas, size);
    canvas.getContext("2d")?.drawImage(copy, 0, 0, size, size);
  }
  return canvas;
}

function preserveResize(canvas: HTMLCanvasElement, size: number): HTMLCanvasElement {
  if (canvas.width === size && canvas.height === size) return canvas;
  const copy = document.createElement("canvas");
  copy.width = Math.max(1, canvas.width);
  copy.height = Math.max(1, canvas.height);
  copy.getContext("2d")?.drawImage(canvas, 0, 0);
  setupCanvas(canvas, size);
  canvas.getContext("2d")?.drawImage(copy, 0, 0, size, size);
  return canvas;
}

export function paintTarget(set: TextureSet): { layer: LayerNode; canvas: HTMLCanvasElement; isMask: boolean } | null {
  const active = findLayer(set.layers, set.activeLayerId);
  if (!active) return null;
  let candidate: LayerNode | null = active;
  if (active.kind === "folder") candidate = active.children?.[0] ?? null;
  if (active.kind === "generator" || active.kind === "filter") {
    candidate = findParent(set.layers, active.id);
  }
  if (!candidate) return null;
  let isMask = false;
  let target: LayerNode | null = candidate;
  if (candidate.kind === "fill" && candidate.masked) {
    if (candidate.maskCanvas && set.channel === "color") {
      return { layer: candidate, canvas: ensureCanvasSize(candidate.maskCanvas, set.resolution), isMask: true };
    }
    target = maskedChild(candidate) ?? null;
    isMask = true;
  }
  if (!target || target.kind !== "paint") return null;
  const canvas = ensureCanvas(target, set.channel, set.resolution);
  return { layer: target, canvas, isMask };
}

export function setResolution(set: TextureSet, resolution: number): void {
  set.resolution = resolution;
  for (const layer of flattenLayers(set.layers)) {
    const resize = (canvas: HTMLCanvasElement) => {
      const copy = document.createElement("canvas");
      copy.width = canvas.width;
      copy.height = canvas.height;
      copy.getContext("2d")?.drawImage(canvas, 0, 0);
      setupCanvas(canvas, resolution);
      canvas.getContext("2d")?.drawImage(copy, 0, 0, resolution, resolution);
    };
    if (layer.canvas) resize(layer.canvas);
    if (layer.maskCanvas) resize(layer.maskCanvas);
    if (layer.aux) {
      for (const canvas of Object.values(layer.aux)) {
        if (canvas) resize(canvas);
      }
    }
  }
  invalidate(set);
}

export function invalidate(set: TextureSet): void {
  set.cache = {};
  set.hasAux = {};
  set.revision++;
}

export function flattenLayers(layers: LayerNode[]): LayerNode[] {
  const result: LayerNode[] = [];
  for (const layer of layers) {
    result.push(layer);
    if (layer.children) result.push(...flattenLayers(layer.children));
  }
  return result;
}

export function findLayer(layers: LayerNode[], id: string): LayerNode | null {
  for (const layer of layers) {
    if (layer.id === id) return layer;
    if (layer.children) {
      const found = findLayer(layer.children, id);
      if (found) return found;
    }
  }
  return null;
}

export function findParent(layers: LayerNode[], id: string, parent: LayerNode | null = null): LayerNode | null {
  for (const layer of layers) {
    if (layer.id === id) return parent;
    if (layer.children) {
      const found = findParent(layer.children, id, layer);
      if (found) return found;
    }
  }
  return null;
}

function blendOp(layer: LayerNode): GlobalCompositeOperation {
  return BLEND_MODES.find(mode => mode.id === layer.blend)?.op ?? "source-over";
}

function drawLayerContent(ctx: CanvasRenderingContext2D, layer: LayerNode, size: number, channel: ChannelId): void {
  if (!layer.visible) return;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity / 100));

  if (layer.kind === "folder") {
    ctx.globalCompositeOperation = blendOp(layer);
    if (layer.children?.length) ctx.drawImage(compositeLayers(layer.children, size, channel, true), 0, 0);
    ctx.restore();
    return;
  }

  if (layer.kind === "fill") {
    if (channel === "color") {
      const fill = document.createElement("canvas");
      fill.width = size;
      fill.height = size;
      const fillCtx = fill.getContext("2d");
      if (fillCtx) {
        fillCtx.fillStyle = layer.color ?? "#ffffff";
        fillCtx.fillRect(0, 0, size, size);
        if (layer.masked) {
          const mask = maskOf(layer);
          if (mask) {
            fillCtx.globalCompositeOperation = "destination-in";
            fillCtx.drawImage(mask, 0, 0, size, size);
          } else {
            fillCtx.clearRect(0, 0, size, size);
          }
        }
        ctx.globalCompositeOperation = blendOp(layer);
        ctx.drawImage(fill, 0, 0);
      }
    } else if (layer.masked) {
      const aux = layer.aux?.[channel] ?? maskedChild(layer)?.aux?.[channel];
      if (aux) {
        ctx.globalCompositeOperation = "source-over";
        ctx.drawImage(aux, 0, 0, size, size);
      }
    }
    ctx.restore();
    return;
  }

  if (layer.kind === "paint") {
    const source = channel === "color" ? layer.canvas : layer.aux?.[channel];
    if (source) {
      ctx.globalCompositeOperation = blendOp(layer);
      ctx.drawImage(source, 0, 0, size, size);
    }
    ctx.restore();
    return;
  }

  ctx.restore();
}

function compositeLayers(
  layers: LayerNode[],
  size: number,
  channel: ChannelId,
  transparent: boolean
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  if (!transparent) {
    ctx.fillStyle = "#8f8f8f";
    ctx.fillRect(0, 0, size, size);
  }
  for (let i = layers.length - 1; i >= 0; i--) drawLayerContent(ctx, layers[i], size, channel);
  return canvas;
}

export function compositeColor(set: TextureSet): HTMLCanvasElement {
  if (!set.cache.color) set.cache.color = compositeLayers(set.layers, set.resolution, "color", false);
  return set.cache.color;
}

/** Painted roughness/metallic/height overrides; returns null while the channel has no painted pixels. */
export function compositeAux(set: TextureSet, channel: ChannelId): HTMLCanvasElement | null {
  if (channel === "color") return compositeColor(set);
  const painted = flattenLayers(set.layers).some(layer => {
    if (!layer.visible) return false;
    if (layer.kind === "paint") return Boolean(layer.aux?.[channel]);
    if (layer.kind === "fill" && layer.masked) {
      return Boolean(layer.aux?.[channel] ?? maskedChild(layer)?.aux?.[channel]);
    }
    return false;
  });
  if (!painted) return null;
  if (!set.cache[channel]) set.cache[channel] = compositeLayers(set.layers, set.resolution, channel, true);
  return set.cache[channel] ?? null;
}

/** Approximate GPU/CPU layer footprint shown in the status bar. */
export function layerMemoryMB(sets: TextureSet[]): number {
  let bytes = 0;
  for (const set of sets) {
    const declared = displayResolution(set);
    const nodes = flattenLayers(set.layers).length;
    bytes += declared * declared * 4 * nodes * 0.62;
  }
  return Math.round(bytes / (1024 * 1024));
}

export function channelComposite(set: TextureSet, channel: ChannelId): HTMLCanvasElement | null {
  if (channel === "color") return compositeColor(set);
  if (channel === "rough" || channel === "metal" || channel === "height") return compositeAux(set, channel);
  return null;
}

export function stampBrush(
  canvas: HTMLCanvasElement,
  u: number,
  v: number,
  radiusX: number,
  radiusY: number,
  color: string,
  alpha: number,
  brush: BrushPreset,
  seed = 1
): void {
  const size = canvas.width;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const x = u * size;
  const y = (1 - v) * size;
  const rx = Math.max(0.6, radiusX * size);
  const ry = Math.max(0.6, radiusY * size);
  const rand = mulberry32(seed);
  ctx.save();
  ctx.globalCompositeOperation = "source-over";

  if (brush.id === "spray" || brush.id === "spatter") {
    const count = brush.id === "spray" ? 34 : 22;
    for (let i = 0; i < count; i++) {
      const angle = rand() * Math.PI * 2;
      const distance = Math.sqrt(rand());
      const px = x + Math.cos(angle) * distance * rx;
      const py = y + Math.sin(angle) * distance * ry;
      const r = Math.max(0.5, Math.min(rx, ry) * (0.05 + rand() * 0.16));
      ctx.globalAlpha = alpha * (0.35 + rand() * 0.55);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  const gradient = ctx.createRadialGradient(0, 0, Math.max(0.01, Math.min(rx, ry) * brush.hardness), 0, 0, 1);
  gradient.addColorStop(0, color);
  gradient.addColorStop(0.72, color);
  gradient.addColorStop(1, "rgba(0,0,0,0)");
  ctx.translate(x, y);
  ctx.rotate(rand() * Math.PI * 2);
  ctx.scale(rx, ry);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.fill();

  if (brush.scatter > 0.2) {
    for (let i = 0; i < 10; i++) {
      const angle = rand() * Math.PI * 2;
      const distance = Math.sqrt(rand()) * 0.85;
      ctx.globalAlpha = alpha * (0.15 + rand() * 0.3);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(Math.cos(angle) * distance, Math.sin(angle) * distance, 0.12 + rand() * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function drawLayerThumbnail(canvas: HTMLCanvasElement, layer: LayerNode): void {
  const size = canvas.width;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.beginPath();
  roundRectPath(ctx, 1, 1, size - 2, size - 2, 3);
  ctx.clip();

  if (layer.kind === "folder") {
    ctx.fillStyle = "#2f3641";
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = "rgba(232, 205, 160, 0.65)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(size * 0.2, size * 0.34);
    ctx.lineTo(size * 0.44, size * 0.34);
    ctx.lineTo(size * 0.52, size * 0.44);
    ctx.lineTo(size * 0.8, size * 0.44);
    ctx.lineTo(size * 0.8, size * 0.72);
    ctx.lineTo(size * 0.2, size * 0.72);
    ctx.closePath();
    ctx.stroke();
  } else if (layer.kind === "fill") {
    const color = layer.color ?? "#888888";
    ctx.fillStyle = "#232830";
    ctx.fillRect(0, 0, size, size);
    const cx = size * 0.5;
    const cy = size * 0.52;
    const radius = size * 0.42;
    const ball = ctx.createRadialGradient(cx - radius * 0.4, cy - radius * 0.45, radius * 0.1, cx, cy, radius * 1.1);
    ball.addColorStop(0, lighten(color, 0.42));
    ball.addColorStop(0.55, color);
    ball.addColorStop(1, lighten(color, -0.45));
    ctx.fillStyle = ball;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.beginPath();
    ctx.ellipse(cx - radius * 0.36, cy - radius * 0.42, radius * 0.2, radius * 0.13, -0.7, 0, Math.PI * 2);
    ctx.fill();
  } else if (layer.kind === "paint") {
    const source = layer.canvas;
    if (source && source.width > 0) {
      ctx.fillStyle = "#20242a";
      ctx.fillRect(0, 0, size, size);
      ctx.drawImage(source, 0, 0, size, size);
    } else {
      ctx.fillStyle = "#3a3f47";
      ctx.fillRect(0, 0, size, size);
    }
  } else {
    ctx.fillStyle = "#2b313a";
    ctx.fillRect(0, 0, size, size);
    const rand = mulberry32(91);
    for (let i = 0; i < 22; i++) {
      ctx.fillStyle = `rgba(255,255,255,${0.2 + rand() * 0.6})`;
      ctx.beginPath();
      ctx.arc(rand() * size, rand() * size, 0.4 + rand() * 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.lineWidth = 1;
  roundRectPath(ctx, 1, 1, size - 2, size - 2, 3);
  ctx.stroke();
}

function lighten(hex: string, amount: number): string {
  const value = Number.parseInt(hex.replace("#", ""), 16);
  if (!Number.isFinite(value)) return hex;
  const adjust = (channel: number) => Math.max(0, Math.min(255, Math.round(channel + amount * 255)));
  return `rgb(${adjust((value >> 16) & 255)}, ${adjust((value >> 8) & 255)}, ${adjust(value & 255)})`;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function maskLayer(name: string, variant: "green" | "red" | "yellow"): LayerNode {
  const layer = createPaintLayer(name, "#ffffff");
  setupCanvas(layer.canvas!, 1024);
  drawDoodleMask(layer.canvas!, variant);
  return layer;
}

function rectMaskCanvas(rect: UVRect, size: number, inset = 0): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  const ctx = setupCanvas(canvas, size);
  ctx.fillStyle = "#ffffff";
  const insetX = rect.w * inset;
  const insetY = rect.h * inset;
  ctx.fillRect(
    (rect.x + insetX) * size,
    (1 - rect.y - rect.h + insetY) * size,
    (rect.w - insetX * 2) * size,
    (rect.h - insetY * 2) * size
  );
  return canvas;
}

function speckleMaskCanvas(size: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  setupCanvas(canvas, size);
  drawSpeckleMask(canvas);
  return canvas;
}

/** Builds the demo's three texture sets with the layer stacks shown in the reference. */
export function createDemoSets(): TextureSet[] {
  const green = createFillLayer("Green crayon", "#5f8f4e", {
    masked: true,
    roughness: 0.72,
    metallic: 0,
    maskState: "white"
  });
  green.children = [maskLayer("Doodle strokes", "green")];

  const red = createFillLayer("Red crayon", "#c4453d", {
    masked: true,
    roughness: 0.7,
    metallic: 0,
    maskState: "white"
  });
  red.children = [maskLayer("Doodle strokes", "red")];

  const yellow = createFillLayer("Yellow crayon", "#d9a83c", {
    masked: true,
    roughness: 0.72,
    metallic: 0,
    maskState: "white"
  });
  yellow.children = [maskLayer("Doodle strokes", "yellow")];

  const speck = createFillLayer("Specks", "#4a4036", {
    masked: true,
    blend: "mul",
    opacity: 60,
    roughness: 0.9,
    metallic: 0,
    maskState: "white"
  });
  speck.maskCanvas = speckleMaskCanvas(1024);
  speck.children = [createFilter("Sparse", "sparse"), createFilter("Invert", "invert")];

  const crayonGroup = createFolder("Crayon doodle", [green, red, yellow]);
  const dirtGroup = createFolder("Wear and dirt", [speck]);
  const charcoal = createFillLayer("Charcoal face", "#332f29", {
    masked: true,
    roughness: 0.42,
    metallic: 0.08,
    maskState: "white"
  });
  charcoal.maskCanvas = rectMaskCanvas(BODY_ISLANDS[4], 1024, 0.055);
  const base = createFillLayer("Cream plastic", "#e7dfc9", { roughness: 0.56, metallic: 0.02, height: 0.5 });

  const plastic: TextureSet = {
    id: "plastic-shell",
    name: "Plastic shell",
    resolution: 1024,
    shader: "Main shader",
    visible: true,
    layers: [crayonGroup, dirtGroup, charcoal, base],
    activeLayerId: red.id,
    channel: "color",
    metallic: 0.02,
    roughness: 0.56,
    cache: {},
    hasAux: {},
    revision: 0
  };

  const chromeFill = createFillLayer("Polished chrome", "#e3e8ee", { metallic: 1, roughness: 0.14 });
  const handle: TextureSet = {
    id: "carry-handle",
    name: "Carry handle",
    resolution: 512,
    shader: "Main shader",
    visible: true,
    layers: [chromeFill],
    activeLayerId: chromeFill.id,
    channel: "color",
    metallic: 1,
    roughness: 0.14,
    cache: {},
    hasAux: {},
    revision: 0
  };

  const enamel = createFillLayer("Orange enamel", "#df7c2f", { metallic: 0.22, roughness: 0.36 });
  const knobs: TextureSet = {
    id: "knobs-and-chrome",
    name: "Knobs and chrome",
    resolution: 512,
    shader: "Main shader",
    visible: true,
    layers: [enamel],
    activeLayerId: enamel.id,
    channel: "color",
    metallic: 0.22,
    roughness: 0.36,
    cache: {},
    hasAux: {},
    revision: 0
  };

  for (const set of [plastic, handle, knobs]) invalidate(set);
  return [plastic, handle, knobs];
}

export function displayResolution(set: TextureSet): number {
  return set.resolution <= 512 ? 2048 : 4096;
}

export function cloneLayerTree(layers: LayerNode[]): LayerNode[] {
  return layers.map(layer => ({
    ...layer,
    aux: layer.aux ? { ...layer.aux } : undefined,
    children: layer.children ? cloneLayerTree(layer.children) : undefined
  }));
}

export function brushByIndex(index: number): BrushPreset {
  return BRUSHES[Math.max(0, Math.min(BRUSHES.length - 1, index))];
}
