/**
 * EffectCraft effect catalog.
 *
 * A pure Canvas 2D implementation of an After Effects-flavoured effect library.
 * Every effect receives a layer-sized offscreen canvas that already contains the
 * rendered layer. Effects may use canvas filters, ImageData pixel operations,
 * offscreen canvases and deterministic randomness (seeded from the effect
 * instance) to transform that canvas in place.
 *
 * There are no imports, no DOM lookups and no external images. All randomness is
 * derived from `env.seed`, so scrubbing the timeline or re-rendering a frame is
 * perfectly repeatable. Animation-aware effects read `env.time`.
 */

/* -------------------------------------------------------------------------- */
/* Public types                                                               */
/* -------------------------------------------------------------------------- */

export type EffectCategory =
  | "Blur & Sharpen"
  | "Color Correction"
  | "Distortion"
  | "Generate"
  | "Keying"
  | "Perspective"
  | "Simulation"
  | "Stylize"
  | "Time"
  | "Transition";

export interface EffectParam {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  unit?: string;
}

export interface EffectEnv {
  width: number;
  height: number;
  time: number;
  seed: number;
}

export interface EffectDef {
  id: string;
  name: string;
  category: EffectCategory;
  blurb: string;
  params: EffectParam[];
  apply: (
    ctx: CanvasRenderingContext2D,
    params: Record<string, number>,
    env: EffectEnv
  ) => void;
}

/* -------------------------------------------------------------------------- */
/* Internal helpers                                                           */
/* -------------------------------------------------------------------------- */

const TAU = Math.PI * 2;

interface Layer {
  canvas: OffscreenCanvas;
  ctx: OffscreenCanvasRenderingContext2D;
}

type WarpMapper = (x: number, y: number, out: Float32Array) => void;

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

function clampIndex(value: number, max: number): number {
  return value < 0 ? 0 : value > max ? max : value;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge1 <= edge0) return x < edge0 ? 0 : 1;
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Fast, accurate-enough atan2 approximation for polar warps. */
function fastAtan2(y: number, x: number): number {
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  if (ax === 0 && ay === 0) return 0;
  const maximum = Math.max(ax, ay);
  const minimum = Math.min(ax, ay);
  const a = minimum / maximum;
  const s = a * a;
  let angle = ((-0.0464964749 * s + 0.15931422) * s - 0.327622764) * s * a + a;
  if (ay > ax) angle = Math.PI / 2 - angle;
  if (x < 0) angle = Math.PI - angle;
  if (y < 0) angle = -angle;
  return angle;
}

function luminance(r: number, g: number, b: number): number {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function param(
  key: string,
  label: string,
  min: number,
  max: number,
  step: number,
  value: number,
  unit?: string
): EffectParam {
  return { key, label, min, max, step, value, unit };
}

function num(params: Record<string, number>, key: string, fallback: number): number {
  const value = params[key];
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

/** Deterministic mulberry32 generator. */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fast deterministic 2D hash, returns 0..1. */
function hash2(x: number, y: number, seed: number): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hue = (((h % 360) + 360) % 360) / 360;
  const sat = clamp(s, 0, 100) / 100;
  const light = clamp(l, 0, 100) / 100;
  if (sat <= 0) {
    const gray = Math.round(light * 255);
    return [gray, gray, gray];
  }
  const q = light < 0.5 ? light * (1 + sat) : light + sat - light * sat;
  const p = 2 * light - q;
  const channel = (t0: number): number => {
    let t = t0;
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [
    Math.round(channel(hue + 1 / 3) * 255),
    Math.round(channel(hue) * 255),
    Math.round(channel(hue - 1 / 3) * 255)
  ];
}

function cssHsl(h: number, s: number, l: number, a = 1): string {
  const hue = ((h % 360) + 360) % 360;
  return `hsla(${hue}, ${clamp(s, 0, 100)}%, ${clamp(l, 0, 100)}%, ${clamp(a, 0, 1)})`;
}

function makeLayer(width: number, height: number): Layer {
  const canvas = new OffscreenCanvas(Math.max(1, Math.ceil(width)), Math.max(1, Math.ceil(height)));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("EffectCraft: offscreen 2D context unavailable");
  return { canvas, ctx };
}

function copyLayer(ctx: CanvasRenderingContext2D): Layer {
  const layer = makeLayer(ctx.canvas.width, ctx.canvas.height);
  layer.ctx.drawImage(ctx.canvas, 0, 0);
  return layer;
}

function drawFilteredSelf(ctx: CanvasRenderingContext2D, filter: string): void {
  const width = ctx.canvas.width;
  const height = ctx.canvas.height;
  const source = copyLayer(ctx);
  ctx.save();
  ctx.clearRect(0, 0, width, height);
  ctx.filter = filter;
  ctx.drawImage(source.canvas, 0, 0);
  ctx.restore();
}

/**
 * Rebuild the canvas by inverse-mapping every destination pixel.
 * Sampling is inlined for speed; large canvases are processed at a reduced
 * resolution and scaled back up. `nearest` trades a little softness for speed.
 */
function warpImage(ctx: CanvasRenderingContext2D, mapper: WarpMapper, nearest = false): void {
  const width = ctx.canvas.width;
  const height = ctx.canvas.height;
  if (width < 1 || height < 1) return;
  const area = width * height;
  const step = area > 6_000_000 ? 3 : area > 1_200_000 ? 2 : 1;
  const targetWidth = Math.max(1, Math.ceil(width / step));
  const targetHeight = Math.max(1, Math.ceil(height / step));
  const source = ctx.getImageData(0, 0, width, height);
  const sourceData = source.data;
  const destination = ctx.createImageData(targetWidth, targetHeight);
  const target = destination.data;
  const coords = new Float32Array(2);
  for (let y = 0; y < targetHeight; y += 1) {
    for (let x = 0; x < targetWidth; x += 1) {
      const centerX = Math.min(width - 0.5, x * step + step / 2);
      const centerY = Math.min(height - 0.5, y * step + step / 2);
      mapper(centerX, centerY, coords);
      const sampleX = coords[0] - 0.5;
      const sampleY = coords[1] - 0.5;
      const index = (y * targetWidth + x) * 4;
      if (sampleX < 0 || sampleY < 0 || sampleX > width - 1 || sampleY > height - 1) continue;
      if (nearest) {
        const sourceIndex = ((sampleY | 0) * width + (sampleX | 0)) * 4;
        target[index] = sourceData[sourceIndex];
        target[index + 1] = sourceData[sourceIndex + 1];
        target[index + 2] = sourceData[sourceIndex + 2];
        target[index + 3] = sourceData[sourceIndex + 3];
        continue;
      }
      const x0 = sampleX | 0;
      const y0 = sampleY | 0;
      const x1 = x0 + 1 < width ? x0 + 1 : x0;
      const y1 = y0 + 1 < height ? y0 + 1 : y0;
      const fx = sampleX - x0;
      const fy = sampleY - y0;
      const w00 = (1 - fx) * (1 - fy);
      const w10 = fx * (1 - fy);
      const w01 = (1 - fx) * fy;
      const w11 = fx * fy;
      const i00 = (y0 * width + x0) * 4;
      const i10 = (y0 * width + x1) * 4;
      const i01 = (y1 * width + x0) * 4;
      const i11 = (y1 * width + x1) * 4;
      const a00 = sourceData[i00 + 3];
      const a10 = sourceData[i10 + 3];
      const a01 = sourceData[i01 + 3];
      const a11 = sourceData[i11 + 3];
      const alpha = a00 * w00 + a10 * w10 + a01 * w01 + a11 * w11;
      if (alpha <= 0.0001) continue;
      if (a00 === a10 && a10 === a01 && a01 === a11) {
        target[index] = sourceData[i00] * w00 + sourceData[i10] * w10 + sourceData[i01] * w01 + sourceData[i11] * w11;
        target[index + 1] =
          sourceData[i00 + 1] * w00 + sourceData[i10 + 1] * w10 + sourceData[i01 + 1] * w01 + sourceData[i11 + 1] * w11;
        target[index + 2] =
          sourceData[i00 + 2] * w00 + sourceData[i10 + 2] * w10 + sourceData[i01 + 2] * w01 + sourceData[i11 + 2] * w11;
        target[index + 3] = a00;
        continue;
      }
      target[index] =
        (sourceData[i00] * a00 * w00 + sourceData[i10] * a10 * w10 + sourceData[i01] * a01 * w01 + sourceData[i11] * a11 * w11) /
        alpha;
      target[index + 1] =
        (sourceData[i00 + 1] * a00 * w00 +
          sourceData[i10 + 1] * a10 * w10 +
          sourceData[i01 + 1] * a01 * w01 +
          sourceData[i11 + 1] * a11 * w11) /
        alpha;
      target[index + 2] =
        (sourceData[i00 + 2] * a00 * w00 +
          sourceData[i10 + 2] * a10 * w10 +
          sourceData[i01 + 2] * a01 * w01 +
          sourceData[i11 + 2] * a11 * w11) /
        alpha;
      target[index + 3] = alpha;
    }
  }
  if (step === 1) {
    ctx.putImageData(destination, 0, 0);
    return;
  }
  const small = makeLayer(targetWidth, targetHeight);
  small.ctx.putImageData(destination, 0, 0);
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.imageSmoothingEnabled = true;
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(small.canvas, 0, 0, targetWidth, targetHeight, 0, 0, width, height);
  ctx.restore();
}

function valueNoise2(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, seed);
  const b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed);
  const d = hash2(xi + 1, yi + 1, seed);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}

function fbm2(x: number, y: number, seed: number, octaves: number): number {
  let sum = 0;
  let amplitude = 0.5;
  let frequency = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i += 1) {
    sum += valueNoise2(x * frequency, y * frequency, seed + i * 101) * amplitude;
    norm += amplitude;
    amplitude *= 0.5;
    frequency *= 2;
  }
  return norm > 0 ? sum / norm : 0;
}

function boxBlurRows(
  source: Float32Array,
  target: Float32Array,
  width: number,
  height: number,
  radius: number
): void {
  const reciprocal = 1 / (radius * 2 + 1);
  for (let y = 0; y < height; y += 1) {
    const row = y * width;
    let s0 = 0;
    let s1 = 0;
    let s2 = 0;
    let s3 = 0;
    for (let k = -radius; k <= radius; k += 1) {
      const offset = (row + clampIndex(k, width - 1)) * 4;
      s0 += source[offset];
      s1 += source[offset + 1];
      s2 += source[offset + 2];
      s3 += source[offset + 3];
    }
    for (let x = 0; x < width; x += 1) {
      const offset = (row + x) * 4;
      target[offset] = s0 * reciprocal;
      target[offset + 1] = s1 * reciprocal;
      target[offset + 2] = s2 * reciprocal;
      target[offset + 3] = s3 * reciprocal;
      const remove = (row + clampIndex(x - radius, width - 1)) * 4;
      s0 -= source[remove];
      s1 -= source[remove + 1];
      s2 -= source[remove + 2];
      s3 -= source[remove + 3];
      const add = (row + clampIndex(x + radius + 1, width - 1)) * 4;
      s0 += source[add];
      s1 += source[add + 1];
      s2 += source[add + 2];
      s3 += source[add + 3];
    }
  }
}

function boxBlurColumns(
  source: Float32Array,
  target: Float32Array,
  width: number,
  height: number,
  radius: number
): void {
  const reciprocal = 1 / (radius * 2 + 1);
  for (let x = 0; x < width; x += 1) {
    let s0 = 0;
    let s1 = 0;
    let s2 = 0;
    let s3 = 0;
    for (let k = -radius; k <= radius; k += 1) {
      const offset = (clampIndex(k, height - 1) * width + x) * 4;
      s0 += source[offset];
      s1 += source[offset + 1];
      s2 += source[offset + 2];
      s3 += source[offset + 3];
    }
    for (let y = 0; y < height; y += 1) {
      const offset = (y * width + x) * 4;
      target[offset] = s0 * reciprocal;
      target[offset + 1] = s1 * reciprocal;
      target[offset + 2] = s2 * reciprocal;
      target[offset + 3] = s3 * reciprocal;
      const remove = (clampIndex(y - radius, height - 1) * width + x) * 4;
      s0 -= source[remove];
      s1 -= source[remove + 1];
      s2 -= source[remove + 2];
      s3 -= source[remove + 3];
      const add = (clampIndex(y + radius + 1, height - 1) * width + x) * 4;
      s0 += source[add];
      s1 += source[add + 1];
      s2 += source[add + 2];
      s3 += source[add + 3];
    }
  }
}

function boxBlur(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  radius: number,
  passes: number
): void {
  const width = ctx.canvas.width;
  const height = ctx.canvas.height;
  const r = Math.max(1, Math.round(radius));
  if (width < 1 || height < 1) return;
  const source = ctx.getImageData(0, 0, width, height);
  const count = width * height;
  const first = new Float32Array(count * 4);
  const second = new Float32Array(count * 4);
  for (let i = 0; i < count; i += 1) {
    const offset = i * 4;
    const alpha = source.data[offset + 3] / 255;
    first[offset] = source.data[offset] * alpha;
    first[offset + 1] = source.data[offset + 1] * alpha;
    first[offset + 2] = source.data[offset + 2] * alpha;
    first[offset + 3] = source.data[offset + 3];
  }
  for (let pass = 0; pass < passes; pass += 1) {
    boxBlurRows(first, second, width, height, r);
    boxBlurColumns(second, first, width, height, r);
  }
  const output = ctx.createImageData(width, height);
  for (let i = 0; i < count; i += 1) {
    const offset = i * 4;
    const alpha = first[offset + 3];
    if (alpha <= 0.0001) continue;
    const scale = 255 / alpha;
    output.data[offset] = first[offset] * scale;
    output.data[offset + 1] = first[offset + 1] * scale;
    output.data[offset + 2] = first[offset + 2] * scale;
    output.data[offset + 3] = alpha;
  }
  ctx.putImageData(output, 0, 0);
}

function drawTriangleWarp(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  s0x: number,
  s0y: number,
  s1x: number,
  s1y: number,
  s2x: number,
  s2y: number,
  d0x: number,
  d0y: number,
  d1x: number,
  d1y: number,
  d2x: number,
  d2y: number
): void {
  const ux = s1x - s0x;
  const uy = s1y - s0y;
  const vx = s2x - s0x;
  const vy = s2y - s0y;
  const det = ux * vy - uy * vx;
  if (Math.abs(det) < 1e-6) return;
  const Ux = d1x - d0x;
  const Uy = d1y - d0y;
  const Vx = d2x - d0x;
  const Vy = d2y - d0y;
  const a = (Ux * vy - Vx * uy) / det;
  const b = (Uy * vy - Vy * uy) / det;
  const c = (Vx * ux - Ux * vx) / det;
  const d = (Vy * ux - Uy * vx) / det;
  const e = d0x - (a * s0x + c * s0y);
  const f = d0y - (b * s0x + d * s0y);
  const centerX = (d0x + d1x + d2x) / 3;
  const centerY = (d0y + d1y + d2y) / 3;
  const grow = (x: number, y: number): [number, number] => {
    const dx = x - centerX;
    const dy = y - centerY;
    const length = Math.hypot(dx, dy) || 1;
    return [x + (dx / length) * 0.6, y + (dy / length) * 0.6];
  };
  const [g0x, g0y] = grow(d0x, d0y);
  const [g1x, g1y] = grow(d1x, d1y);
  const [g2x, g2y] = grow(d2x, d2y);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.beginPath();
  ctx.moveTo(g0x, g0y);
  ctx.lineTo(g1x, g1y);
  ctx.lineTo(g2x, g2y);
  ctx.closePath();
  ctx.clip();
  ctx.setTransform(a, b, c, d, e, f);
  ctx.drawImage(source, 0, 0);
  ctx.restore();
}

/* -------------------------------------------------------------------------- */
/* Catalog                                                                    */
/* -------------------------------------------------------------------------- */

export const EFFECTS: EffectDef[] = [
  /* ------------------------------ Blur & Sharpen ------------------------- */
  {
    id: "gaussian-blur",
    name: "Gaussian Blur",
    category: "Blur & Sharpen",
    blurb: "Softens the layer with a smooth, GPU-filtered Gaussian falloff.",
    params: [param("radius", "Blur Radius", 0, 80, 0.5, 8, "px")],
    apply(ctx, params, _env) {
      const radius = Math.max(0, num(params, "radius", 8));
      drawFilteredSelf(ctx, `blur(${radius}px)`);
    }
  },
  {
    id: "box-blur",
    name: "Box Blur",
    category: "Blur & Sharpen",
    blurb: "A true separable box blur with premultiplied alpha and repeated passes.",
    params: [
      param("radius", "Radius", 1, 40, 1, 6, "px"),
      param("passes", "Passes", 1, 3, 1, 1)
    ],
    apply(ctx, params, _env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const radius = num(params, "radius", 6);
      const passes = Math.round(clamp(num(params, "passes", 1), 1, 3));
      if (width * height <= 400_000) {
        boxBlur(ctx, radius, passes);
        return;
      }
      const smallWidth = Math.max(2, Math.ceil(width / 2));
      const smallHeight = Math.max(2, Math.ceil(height / 2));
      const small = makeLayer(smallWidth, smallHeight);
      small.ctx.imageSmoothingEnabled = true;
      small.ctx.drawImage(ctx.canvas, 0, 0, width, height, 0, 0, smallWidth, smallHeight);
      boxBlur(small.ctx, radius / 2, passes);
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(small.canvas, 0, 0, smallWidth, smallHeight, 0, 0, width, height);
      ctx.restore();
    }
  },
  {
    id: "directional-blur",
    name: "Directional Blur",
    category: "Blur & Sharpen",
    blurb: "Smears the layer along a single angle, like a fast camera pan.",
    params: [
      param("length", "Length", 0, 200, 1, 30, "px"),
      param("angle", "Angle", -180, 180, 1, 0, "°"),
      param("samples", "Samples", 4, 32, 1, 10)
    ],
    apply(ctx, params, _env) {
      const source = copyLayer(ctx);
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const accumulator = makeLayer(width, height);
      const samples = Math.round(clamp(num(params, "samples", 10), 2, 32));
      const length = num(params, "length", 30);
      const angle = (num(params, "angle", 0) * Math.PI) / 180;
      accumulator.ctx.globalCompositeOperation = "lighter";
      accumulator.ctx.globalAlpha = 1 / samples;
      for (let i = 0; i < samples; i += 1) {
        const t = samples === 1 ? 0 : i / (samples - 1) - 0.5;
        accumulator.ctx.drawImage(source.canvas, Math.cos(angle) * length * t, Math.sin(angle) * length * t);
      }
      ctx.save();
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(accumulator.canvas, 0, 0);
      ctx.restore();
    }
  },
  {
    id: "radial-blur",
    name: "Radial Blur",
    category: "Blur & Sharpen",
    blurb: "Spins offset copies of the layer around a focal point for a rotational smear.",
    params: [
      param("amount", "Amount", 0, 90, 1, 12, "°"),
      param("centerX", "Center X", 0, 100, 1, 50, "%"),
      param("centerY", "Center Y", 0, 100, 1, 50, "%")
    ],
    apply(ctx, params, _env) {
      const source = copyLayer(ctx);
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const samples = 7;
      const cx = (num(params, "centerX", 50) / 100) * width;
      const cy = (num(params, "centerY", 50) / 100) * height;
      const amount = (num(params, "amount", 12) * Math.PI) / 180;
      const accumulator = makeLayer(width, height);
      accumulator.ctx.globalCompositeOperation = "lighter";
      accumulator.ctx.globalAlpha = 1 / samples;
      for (let i = 0; i < samples; i += 1) {
        const t = i / (samples - 1) - 0.5;
        accumulator.ctx.save();
        accumulator.ctx.translate(cx, cy);
        accumulator.ctx.rotate(amount * t);
        accumulator.ctx.drawImage(source.canvas, -cx, -cy);
        accumulator.ctx.restore();
      }
      ctx.save();
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(accumulator.canvas, 0, 0);
      ctx.restore();
    }
  },
  {
    id: "zoom-blur",
    name: "Zoom Blur",
    category: "Blur & Sharpen",
    blurb: "Blasts scaled copies toward the viewer for a radial speed-zoom.",
    params: [
      param("amount", "Amount", 0, 200, 1, 30, "%"),
      param("centerX", "Center X", 0, 100, 1, 50, "%"),
      param("centerY", "Center Y", 0, 100, 1, 50, "%")
    ],
    apply(ctx, params, _env) {
      const source = copyLayer(ctx);
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const samples = 10;
      const cx = (num(params, "centerX", 50) / 100) * width;
      const cy = (num(params, "centerY", 50) / 100) * height;
      const amount = num(params, "amount", 30) / 100;
      const accumulator = makeLayer(width, height);
      accumulator.ctx.globalCompositeOperation = "lighter";
      accumulator.ctx.globalAlpha = 1 / samples;
      for (let i = 0; i < samples; i += 1) {
        const t = i / (samples - 1) - 0.5;
        const scale = Math.max(0.05, 1 + t * amount);
        accumulator.ctx.save();
        accumulator.ctx.translate(cx, cy);
        accumulator.ctx.scale(scale, scale);
        accumulator.ctx.drawImage(source.canvas, -cx, -cy);
        accumulator.ctx.restore();
      }
      ctx.save();
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(accumulator.canvas, 0, 0);
      ctx.restore();
    }
  },
  {
    id: "sharpen",
    name: "Sharpen",
    category: "Blur & Sharpen",
    blurb: "Boosts local contrast with a four-neighbour Laplacian kernel.",
    params: [param("amount", "Amount", 0, 200, 1, 140, "%")],
    apply(ctx, params, _env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const image = ctx.getImageData(0, 0, width, height);
      const output = ctx.createImageData(width, height);
      const source = image.data;
      const target = output.data;
      const k = num(params, "amount", 140) / 100;
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          const i = (y * width + x) * 4;
          target[i + 3] = source[i + 3];
          if (x === 0 || y === 0 || x === width - 1 || y === height - 1 || source[i + 3] === 0) {
            target[i] = source[i];
            target[i + 1] = source[i + 1];
            target[i + 2] = source[i + 2];
            continue;
          }
          for (let channel = 0; channel < 3; channel += 1) {
            const center = source[i + channel];
            const left = source[i - 4 + channel];
            const right = source[i + 4 + channel];
            const up = source[i - width * 4 + channel];
            const down = source[i + width * 4 + channel];
            target[i + channel] = clamp(center + k * (center * 4 - left - right - up - down), 0, 255);
          }
        }
      }
      ctx.putImageData(output, 0, 0);
    }
  },
  {
    id: "unsharp-mask",
    name: "Unsharp Mask",
    category: "Blur & Sharpen",
    blurb: "Subtracts a blurred copy from the original to restore crisp micro-detail.",
    params: [
      param("amount", "Amount", 0, 200, 1, 130, "%"),
      param("radius", "Radius", 0, 40, 0.5, 5, "px")
    ],
    apply(ctx, params, _env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const original = ctx.getImageData(0, 0, width, height);
      const blurredLayer = makeLayer(width, height);
      blurredLayer.ctx.filter = `blur(${Math.max(0, num(params, "radius", 5))}px)`;
      blurredLayer.ctx.drawImage(ctx.canvas, 0, 0);
      const blurred = blurredLayer.ctx.getImageData(0, 0, width, height);
      const output = ctx.createImageData(width, height);
      const amount = num(params, "amount", 130) / 100;
      for (let i = 0; i < original.data.length; i += 4) {
        const alpha = original.data[i + 3];
        output.data[i + 3] = alpha;
        if (alpha === 0) continue;
        for (let channel = 0; channel < 3; channel += 1) {
          output.data[i + channel] = clamp(
            original.data[i + channel] + (original.data[i + channel] - blurred.data[i + channel]) * amount,
            0,
            255
          );
        }
      }
      ctx.putImageData(output, 0, 0);
    }
  },
  {
    id: "camera-lens-blur",
    name: "Camera Lens Blur",
    category: "Blur & Sharpen",
    blurb: "Blurs the frame then blooms hot highlights back in for a defocused lens look.",
    params: [
      param("radius", "Radius", 0, 50, 0.5, 9, "px"),
      param("bloom", "Bloom", 0, 1, 0.01, 0.25),
      param("highlights", "Highlights", 0.5, 3, 0.05, 1.4)
    ],
    apply(ctx, params, _env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const source = copyLayer(ctx);
      const radius = num(params, "radius", 9);
      const bloom = clamp(num(params, "bloom", 0.25), 0, 1);
      const highlights = num(params, "highlights", 1.4);
      ctx.save();
      ctx.clearRect(0, 0, width, height);
      ctx.filter = `blur(${radius}px)`;
      ctx.drawImage(source.canvas, 0, 0);
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = bloom;
      ctx.filter = `blur(${radius * 1.6}px) brightness(${highlights}) saturate(1.15)`;
      ctx.drawImage(source.canvas, 0, 0);
      ctx.restore();
    }
  },

  /* ------------------------------ Color Correction ----------------------- */
  {
    id: "brightness-contrast",
    name: "Brightness & Contrast",
    category: "Color Correction",
    blurb: "Raises or lowers overall exposure and pushes tonal separation.",
    params: [
      param("brightness", "Brightness", -100, 100, 1, 10),
      param("contrast", "Contrast", -100, 100, 1, 15)
    ],
    apply(ctx, params, _env) {
      const brightness = 1 + num(params, "brightness", 10) / 100;
      const contrast = 1 + num(params, "contrast", 15) / 100;
      drawFilteredSelf(ctx, `brightness(${Math.max(0, brightness)}) contrast(${Math.max(0, contrast)})`);
    }
  },
  {
    id: "exposure",
    name: "Exposure",
    category: "Color Correction",
    blurb: "Photographic stop-based exposure compensation.",
    params: [param("exposure", "Exposure", -3, 3, 0.05, 0.6, "stops")],
    apply(ctx, params, _env) {
      const exposure = num(params, "exposure", 0.6);
      drawFilteredSelf(ctx, `brightness(${Math.pow(2, exposure)})`);
    }
  },
  {
    id: "saturation",
    name: "Saturation",
    category: "Color Correction",
    blurb: "Pushes colour intensity from fully grey to wildly oversaturated.",
    params: [param("amount", "Saturation", -100, 100, 1, 40, "%")],
    apply(ctx, params, _env) {
      const factor = Math.max(0, 1 + num(params, "amount", 40) / 100);
      drawFilteredSelf(ctx, `saturate(${factor})`);
    }
  },
  {
    id: "hue-shift",
    name: "Hue Shift",
    category: "Color Correction",
    blurb: "Rotates every hue around the colour wheel by the given angle.",
    params: [param("angle", "Hue Angle", -180, 180, 1, 40, "°")],
    apply(ctx, params, _env) {
      drawFilteredSelf(ctx, `hue-rotate(${num(params, "angle", 40)}deg)`);
    }
  },
  {
    id: "tint",
    name: "Tint",
    category: "Color Correction",
    blurb: "Washes the image toward a single coloured tint while retaining luminance.",
    params: [
      param("hue", "Tint Hue", 0, 360, 1, 35, "°"),
      param("amount", "Amount", 0, 1, 0.01, 0.7)
    ],
    apply(ctx, params, _env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const image = ctx.getImageData(0, 0, width, height);
      const data = image.data;
      const hue = num(params, "hue", 35);
      const amount = clamp(num(params, "amount", 0.7), 0, 1);
      const [tr, tg, tb] = hslToRgb(hue, 75, 55);
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 0) continue;
        const l = luminance(data[i], data[i + 1], data[i + 2]) / 255;
        data[i] = clamp(lerp(data[i], tr * l, amount), 0, 255);
        data[i + 1] = clamp(lerp(data[i + 1], tg * l, amount), 0, 255);
        data[i + 2] = clamp(lerp(data[i + 2], tb * l, amount), 0, 255);
      }
      ctx.putImageData(image, 0, 0);
    }
  },
  {
    id: "levels",
    name: "Levels",
    category: "Color Correction",
    blurb: "Remaps input black/white points, midtone gamma and output white.",
    params: [
      param("inputBlack", "Input Black", 0, 250, 1, 15),
      param("inputWhite", "Input White", 5, 255, 1, 235),
      param("gamma", "Gamma", 0.1, 4, 0.05, 1.2),
      param("outputWhite", "Output White", 0, 255, 1, 240)
    ],
    apply(ctx, params, _env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const image = ctx.getImageData(0, 0, width, height);
      const data = image.data;
      const inputBlack = num(params, "inputBlack", 15);
      const inputWhite = num(params, "inputWhite", 235);
      const gamma = Math.max(0.05, num(params, "gamma", 1.2));
      const outputWhite = num(params, "outputWhite", 240);
      const span = Math.max(1, inputWhite - inputBlack);
      const inverseGamma = 1 / gamma;
      const lookup = new Uint8ClampedArray(256);
      for (let value = 0; value < 256; value += 1) {
        const t = clamp((value - inputBlack) / span, 0, 1);
        lookup[value] = Math.pow(t, inverseGamma) * outputWhite;
      }
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 0) continue;
        data[i] = lookup[data[i]];
        data[i + 1] = lookup[data[i + 1]];
        data[i + 2] = lookup[data[i + 2]];
      }
      ctx.putImageData(image, 0, 0);
    }
  },
  {
    id: "vibrance",
    name: "Vibrance",
    category: "Color Correction",
    blurb: "Selectively saturates muted colours while protecting already-vivid tones.",
    params: [param("amount", "Amount", 0, 200, 1, 60, "%")],
    apply(ctx, params, _env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const image = ctx.getImageData(0, 0, width, height);
      const data = image.data;
      const amount = num(params, "amount", 60) / 100;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 0) continue;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const maximum = Math.max(r, g, b);
        const minimum = Math.min(r, g, b);
        const saturation = (maximum - minimum) / 255;
        const factor = 1 + amount * (1 - saturation);
        const l = luminance(r, g, b);
        data[i] = clamp(l + (r - l) * factor, 0, 255);
        data[i + 1] = clamp(l + (g - l) * factor, 0, 255);
        data[i + 2] = clamp(l + (b - l) * factor, 0, 255);
      }
      ctx.putImageData(image, 0, 0);
    }
  },
  {
    id: "sepia",
    name: "Sepia",
    category: "Color Correction",
    blurb: "Classic warm sepia toning with an adjustable mix against the original.",
    params: [param("amount", "Amount", 0, 1, 0.01, 0.8)],
    apply(ctx, params, _env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const image = ctx.getImageData(0, 0, width, height);
      const data = image.data;
      const amount = clamp(num(params, "amount", 0.8), 0, 1);
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 0) continue;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const tr = 0.393 * r + 0.769 * g + 0.189 * b;
        const tg = 0.349 * r + 0.686 * g + 0.168 * b;
        const tb = 0.272 * r + 0.534 * g + 0.131 * b;
        data[i] = clamp(lerp(r, tr, amount), 0, 255);
        data[i + 1] = clamp(lerp(g, tg, amount), 0, 255);
        data[i + 2] = clamp(lerp(b, tb, amount), 0, 255);
      }
      ctx.putImageData(image, 0, 0);
    }
  },
  {
    id: "duotone",
    name: "Duotone",
    category: "Color Correction",
    blurb: "Maps luminance onto a two-colour gradient for editorial poster tones.",
    params: [
      param("shadowHue", "Shadow Hue", 0, 360, 1, 215, "°"),
      param("highlightHue", "Highlight Hue", 0, 360, 1, 35, "°"),
      param("amount", "Amount", 0, 1, 0.01, 0.85),
      param("contrast", "Contrast", 0, 2, 0.01, 1.2)
    ],
    apply(ctx, params, _env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const image = ctx.getImageData(0, 0, width, height);
      const data = image.data;
      const amount = clamp(num(params, "amount", 0.85), 0, 1);
      const contrast = num(params, "contrast", 1.2);
      const shadow = hslToRgb(num(params, "shadowHue", 215), 75, 16);
      const highlight = hslToRgb(num(params, "highlightHue", 35), 90, 72);
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 0) continue;
        const l = clamp((luminance(data[i], data[i + 1], data[i + 2]) / 255 - 0.5) * contrast + 0.5, 0, 1);
        data[i] = clamp(lerp(data[i], lerp(shadow[0], highlight[0], l), amount), 0, 255);
        data[i + 1] = clamp(lerp(data[i + 1], lerp(shadow[1], highlight[1], l), amount), 0, 255);
        data[i + 2] = clamp(lerp(data[i + 2], lerp(shadow[2], highlight[2], l), amount), 0, 255);
      }
      ctx.putImageData(image, 0, 0);
    }
  },
  {
    id: "black-and-white",
    name: "Black & White",
    category: "Color Correction",
    blurb: "Weighted monochrome conversion with independent red, green and blue mix.",
    params: [
      param("red", "Red Weight", 0, 200, 1, 30),
      param("green", "Green Weight", 0, 200, 1, 59),
      param("blue", "Blue Weight", 0, 200, 1, 11),
      param("mix", "Mix", 0, 1, 0.01, 1)
    ],
    apply(ctx, params, _env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const image = ctx.getImageData(0, 0, width, height);
      const data = image.data;
      const red = num(params, "red", 30);
      const green = num(params, "green", 59);
      const blue = num(params, "blue", 11);
      const total = Math.max(1, red + green + blue);
      const mix = clamp(num(params, "mix", 1), 0, 1);
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 0) continue;
        const gray = (data[i] * red + data[i + 1] * green + data[i + 2] * blue) / total;
        data[i] = lerp(data[i], gray, mix);
        data[i + 1] = lerp(data[i + 1], gray, mix);
        data[i + 2] = lerp(data[i + 2], gray, mix);
      }
      ctx.putImageData(image, 0, 0);
    }
  },
  {
    id: "gamma",
    name: "Gamma",
    category: "Color Correction",
    blurb: "Bends the display gamma curve without clipping highlights.",
    params: [param("gamma", "Gamma", 0.1, 4, 0.05, 1.5)],
    apply(ctx, params, _env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const image = ctx.getImageData(0, 0, width, height);
      const data = image.data;
      const inverseGamma = 1 / Math.max(0.05, num(params, "gamma", 1.5));
      const lookup = new Uint8ClampedArray(256);
      for (let value = 0; value < 256; value += 1) {
        lookup[value] = Math.pow(value / 255, inverseGamma) * 255;
      }
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 0) continue;
        data[i] = lookup[data[i]];
        data[i + 1] = lookup[data[i + 1]];
        data[i + 2] = lookup[data[i + 2]];
      }
      ctx.putImageData(image, 0, 0);
    }
  },

  /* -------------------------------- Distortion --------------------------- */
  {
    id: "wave-warp",
    name: "Wave Warp",
    category: "Distortion",
    blurb: "Drives the layer through animated sine waves for a liquid ripple.",
    params: [
      param("height", "Wave Height", 0, 100, 1, 30, "px"),
      param("width", "Wave Width", 10, 300, 1, 120, "px"),
      param("speed", "Speed", 0, 5, 0.05, 1, "×")
    ],
    apply(ctx, params, env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const amplitude = num(params, "height", 30);
      const wavelength = Math.max(1, num(params, "width", 120));
      const phase = env.time * num(params, "speed", 1) * TAU;
      const rowShift = new Float32Array(height);
      for (let y = 0; y < height; y += 1) {
        rowShift[y] = Math.sin(((y + 0.5) / wavelength) * TAU + phase) * amplitude;
      }
      const columnShift = new Float32Array(width);
      for (let x = 0; x < width; x += 1) {
        columnShift[x] = Math.cos(((x + 0.5) / wavelength) * TAU - phase * 0.7) * amplitude * 0.45;
      }
      warpImage(ctx, (x, y, out) => {
        out[0] = x + rowShift[Math.floor(y)];
        out[1] = y + columnShift[Math.floor(x)];
      }, true);
    }
  },
  {
    id: "twirl",
    name: "Twirl",
    category: "Distortion",
    blurb: "Rotates pixels around a center with a smooth radial falloff.",
    params: [
      param("angle", "Angle", -720, 720, 1, 240, "°"),
      param("radius", "Radius", 5, 100, 1, 55, "%"),
      param("speed", "Speed", -2, 2, 0.1, 0.2, "×")
    ],
    apply(ctx, params, env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const cx = width / 2;
      const cy = height / 2;
      const maxRadius = Math.max(1, (Math.min(width, height) / 2) * (num(params, "radius", 55) / 100));
      const angle = ((num(params, "angle", 240) + env.time * num(params, "speed", 0.2) * 90) * Math.PI) / 180;
      const steps = 2048;
      const cosTable = new Float32Array(steps + 1);
      const sinTable = new Float32Array(steps + 1);
      for (let i = 0; i <= steps; i += 1) {
        const falloff = 1 - i / steps;
        const rotation = angle * falloff * falloff;
        cosTable[i] = Math.cos(rotation);
        sinTable[i] = Math.sin(rotation);
      }
      const indexScale = steps / maxRadius;
      warpImage(ctx, (x, y, out) => {
        const dx = x - cx;
        const dy = y - cy;
        const radius = Math.sqrt(dx * dx + dy * dy);
        if (radius >= maxRadius) {
          out[0] = x;
          out[1] = y;
          return;
        }
        const index = (radius * indexScale) | 0;
        const cos = cosTable[index];
        const sin = sinTable[index];
        out[0] = cx + dx * cos - dy * sin;
        out[1] = cy + dx * sin + dy * cos;
      }, true);
    }
  },
  {
    id: "bulge",
    name: "Bulge",
    category: "Distortion",
    blurb: "Magnifies or pinches a circular region like a glass ball.",
    params: [
      param("amount", "Amount", -100, 100, 1, 60),
      param("radius", "Radius", 5, 100, 1, 55, "%")
    ],
    apply(ctx, params, _env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const cx = width / 2;
      const cy = height / 2;
      const maxRadius = Math.max(1, (Math.min(width, height) / 2) * (num(params, "radius", 55) / 100));
      const strength = num(params, "amount", 60) / 100;
      const steps = 2048;
      const scaleTable = new Float32Array(steps + 1);
      for (let i = 0; i <= steps; i += 1) {
        const falloff = 1 - i / steps;
        scaleTable[i] = Math.max(0.05, 1 - strength * falloff * falloff);
      }
      const indexScale = steps / maxRadius;
      warpImage(ctx, (x, y, out) => {
        const dx = x - cx;
        const dy = y - cy;
        const radius = Math.sqrt(dx * dx + dy * dy);
        if (radius >= maxRadius) {
          out[0] = x;
          out[1] = y;
          return;
        }
        const scale = scaleTable[(radius * indexScale) | 0];
        out[0] = cx + dx * scale;
        out[1] = cy + dy * scale;
      }, true);
    }
  },
  {
    id: "mirror",
    name: "Mirror",
    category: "Distortion",
    blurb: "Reflects half of the frame across a vertical, horizontal or both axes.",
    params: [
      param("axis", "Axis", 0, 2, 1, 0),
      param("position", "Position", 0, 100, 1, 50, "%"),
      param("blend", "Blend", 0, 1, 0.01, 1)
    ],
    apply(ctx, params, _env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const image = ctx.getImageData(0, 0, width, height);
      const output = ctx.createImageData(width, height);
      const source = image.data;
      const target = output.data;
      const axis = Math.round(clamp(num(params, "axis", 0), 0, 2));
      const px = (num(params, "position", 50) / 100) * width;
      const py = (num(params, "position", 50) / 100) * height;
      const blend = clamp(num(params, "blend", 1), 0, 1);
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          let sx = x;
          let sy = y;
          if ((axis === 0 || axis === 2) && x > px) sx = Math.round(px * 2 - x);
          if ((axis === 1 || axis === 2) && y > py) sy = Math.round(py * 2 - y);
          sx = clampIndex(sx, width - 1);
          sy = clampIndex(sy, height - 1);
          const sourceIndex = (sy * width + sx) * 4;
          const index = (y * width + x) * 4;
          target[index] = lerp(source[index], source[sourceIndex], blend);
          target[index + 1] = lerp(source[index + 1], source[sourceIndex + 1], blend);
          target[index + 2] = lerp(source[index + 2], source[sourceIndex + 2], blend);
          target[index + 3] = lerp(source[index + 3], source[sourceIndex + 3], blend);
        }
      }
      ctx.putImageData(output, 0, 0);
    }
  },
  {
    id: "ripple",
    name: "Ripple",
    category: "Distortion",
    blurb: "Emits animated concentric ripples from the center of the layer.",
    params: [
      param("amplitude", "Amplitude", 0, 80, 1, 18, "px"),
      param("wavelength", "Wavelength", 10, 200, 1, 60, "px"),
      param("speed", "Speed", -5, 5, 0.05, 1, "×")
    ],
    apply(ctx, params, env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const cx = width / 2;
      const cy = height / 2;
      const amplitude = num(params, "amplitude", 18);
      const wavelength = Math.max(1, num(params, "wavelength", 60));
      const phase = env.time * num(params, "speed", 1) * TAU;
      const falloff = Math.min(width, height) * 0.85;
      const maxRadius = Math.ceil(Math.hypot(width, height) / 2) + 2;
      const radial = new Float32Array(maxRadius + 1);
      for (let radius = 1; radius <= maxRadius; radius += 1) {
        radial[radius] =
          (Math.sin((radius / wavelength) * TAU - phase) * amplitude * Math.exp(-radius / falloff)) / radius;
      }
      warpImage(ctx, (x, y, out) => {
        const dx = x - cx;
        const dy = y - cy;
        const radius = Math.sqrt(dx * dx + dy * dy);
        const scale = radius < 1 ? 0 : radial[Math.min(maxRadius, radius | 0)];
        out[0] = x + dx * scale;
        out[1] = y + dy * scale;
      }, true);
    }
  },
  {
    id: "polar-coordinates",
    name: "Polar Coordinates",
    category: "Distortion",
    blurb: "Wraps the frame into a circle or unwraps a circle back into a rectangle.",
    params: [
      param("mode", "Mode", 0, 1, 1, 0),
      param("rotation", "Rotation", -180, 180, 1, 0, "°"),
      param("zoom", "Zoom", 20, 200, 1, 100, "%")
    ],
    apply(ctx, params, _env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const cx = width / 2;
      const cy = height / 2;
      const mode = Math.round(clamp(num(params, "mode", 0), 0, 1));
      const rotation = (num(params, "rotation", 0) * Math.PI) / 180;
      const zoom = Math.max(1, num(params, "zoom", 100));
      const maxRadius = Math.max(1, Math.min(width, height) / 2);
      if (mode === 1) {
        const sinColumn = new Float32Array(width);
        const cosColumn = new Float32Array(width);
        for (let x = 0; x < width; x += 1) {
          const angle = ((x + 0.5) / width) * TAU + rotation;
          sinColumn[x] = Math.sin(angle);
          cosColumn[x] = Math.cos(angle);
        }
        const radiusRow = new Float32Array(height);
        for (let y = 0; y < height; y += 1) {
          radiusRow[y] = ((y + 0.5) / height) * maxRadius * (zoom / 100);
        }
        warpImage(ctx, (x, y, out) => {
          const xi = x | 0;
          const yi = y | 0;
          const radius = radiusRow[yi];
          out[0] = cx + cosColumn[xi] * radius;
          out[1] = cy + sinColumn[xi] * radius;
        }, true);
        return;
      }
      const radialScale = 100 / zoom;
      warpImage(ctx, (x, y, out) => {
        const dx = x - cx;
        const dy = y - cy;
        const radius = Math.sqrt(dx * dx + dy * dy);
        if (radius > maxRadius) {
          out[0] = -1e6;
          out[1] = -1e6;
          return;
        }
        let u = (fastAtan2(dy, dx) + rotation) / TAU + 0.5;
        u = ((u % 1) + 1) % 1;
        out[0] = u * width;
        out[1] = clamp((radius / maxRadius) * radialScale, 0, 1) * height;
      }, true);
    }
  },
  {
    id: "spherize",
    name: "Spherize",
    category: "Distortion",
    blurb: "Wraps the layer around a virtual sphere with a smooth falloff.",
    params: [
      param("amount", "Amount", -100, 100, 1, 70),
      param("radius", "Radius", 5, 100, 1, 60, "%")
    ],
    apply(ctx, params, _env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const cx = width / 2;
      const cy = height / 2;
      const maxRadius = Math.max(1, (Math.min(width, height) / 2) * (num(params, "radius", 60) / 100));
      const amount = num(params, "amount", 70) / 100;
      const steps = 2048;
      const scaleTable = new Float32Array(steps + 1);
      for (let i = 0; i <= steps; i += 1) {
        const radius = i / steps;
        scaleTable[i] = Math.max(0.05, 1 / (1 + amount * (1 - radius * radius)));
      }
      const indexScale = steps / maxRadius;
      warpImage(ctx, (x, y, out) => {
        const dx = x - cx;
        const dy = y - cy;
        const radius = Math.sqrt(dx * dx + dy * dy);
        if (radius >= maxRadius) {
          out[0] = x;
          out[1] = y;
          return;
        }
        const scale = scaleTable[(radius * indexScale) | 0];
        out[0] = cx + dx * scale;
        out[1] = cy + dy * scale;
      }, true);
    }
  },
  {
    id: "lens-distortion",
    name: "Lens Distortion",
    category: "Distortion",
    blurb: "Barrel and pincushion lens warp with an adjustable focal zoom.",
    params: [
      param("distortion", "Distortion", -100, 100, 1, 35),
      param("zoom", "Zoom", 50, 150, 1, 100, "%")
    ],
    apply(ctx, params, _env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const cx = width / 2;
      const cy = height / 2;
      const maxRadius = Math.max(1, Math.min(width, height) / 2);
      const k = (num(params, "distortion", 35) / 100) * 0.85;
      const zoom = 100 / Math.max(1, num(params, "zoom", 100));
      const inverseRadiusSquared = 1 / (maxRadius * maxRadius);
      warpImage(ctx, (x, y, out) => {
        const dx = x - cx;
        const dy = y - cy;
        const radiusSquared = (dx * dx + dy * dy) * inverseRadiusSquared;
        const scale = (1 + k * radiusSquared) * zoom;
        out[0] = cx + dx * scale;
        out[1] = cy + dy * scale;
      });
    }
  },
  {
    id: "chromatic-aberration",
    name: "Chromatic Aberration",
    category: "Distortion",
    blurb: "Splits the red and blue channels along an angle to fake lens dispersion.",
    params: [
      param("amount", "Amount", 0, 30, 1, 6, "px"),
      param("angle", "Angle", -180, 180, 1, 0, "°")
    ],
    apply(ctx, params, _env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const image = ctx.getImageData(0, 0, width, height);
      const output = ctx.createImageData(width, height);
      const amount = num(params, "amount", 6);
      const angle = (num(params, "angle", 0) * Math.PI) / 180;
      const offsetX = Math.round(Math.cos(angle) * amount);
      const offsetY = Math.round(Math.sin(angle) * amount);
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          const index = (y * width + x) * 4;
          const redX = clampIndex(x + offsetX, width - 1);
          const redY = clampIndex(y + offsetY, height - 1);
          const blueX = clampIndex(x - offsetX, width - 1);
          const blueY = clampIndex(y - offsetY, height - 1);
          const redIndex = (redY * width + redX) * 4;
          const blueIndex = (blueY * width + blueX) * 4;
          output.data[index] = image.data[redIndex];
          output.data[index + 1] = image.data[index + 1];
          output.data[index + 2] = image.data[blueIndex + 2];
          output.data[index + 3] = image.data[index + 3];
        }
      }
      ctx.putImageData(output, 0, 0);
    }
  },

  /* --------------------------------- Generate ----------------------------- */
  {
    id: "gradient-ramp",
    name: "Gradient Ramp",
    category: "Generate",
    blurb: "Fills the frame with a three-stop cinematic gradient at any angle.",
    params: [
      param("angle", "Angle", -180, 180, 1, 45, "°"),
      param("mid", "Midpoint", 0, 100, 1, 50, "%"),
      param("hue", "Hue", 0, 360, 1, 205, "°")
    ],
    apply(ctx, params, _env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const angle = (num(params, "angle", 45) * Math.PI) / 180;
      const mid = clamp(num(params, "mid", 50) / 100, 0.01, 0.99);
      const hue = num(params, "hue", 205);
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      const span = Math.abs(width * dx) + Math.abs(height * dy);
      const cx = width / 2;
      const cy = height / 2;
      const gradient = ctx.createLinearGradient(
        cx - (dx * span) / 2,
        cy - (dy * span) / 2,
        cx + (dx * span) / 2,
        cy + (dy * span) / 2
      );
      gradient.addColorStop(0, cssHsl(hue, 70, 10));
      gradient.addColorStop(1 - mid, cssHsl(hue + 120, 85, 70));
      gradient.addColorStop(1, cssHsl(hue + 240, 70, 24));
      ctx.save();
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  },
  {
    id: "fractal-noise",
    name: "Fractal Noise",
    category: "Generate",
    blurb: "Animated turbulent fBm noise with contrast and hue controls.",
    params: [
      param("scale", "Scale", 20, 400, 1, 150, "px"),
      param("contrast", "Contrast", 0, 2, 0.01, 1.3),
      param("speed", "Speed", 0, 3, 0.05, 0.35, "×"),
      param("hue", "Hue", 0, 360, 1, 195, "°")
    ],
    apply(ctx, params, env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const scale = Math.max(1, num(params, "scale", 150));
      const contrast = num(params, "contrast", 1.3);
      const speed = num(params, "speed", 0.35);
      const hue = num(params, "hue", 195);
      const down = width * height > 1_200_000 ? 3 : 2;
      const smallWidth = Math.max(2, Math.ceil(width / down));
      const smallHeight = Math.max(2, Math.ceil(height / down));
      const layer = makeLayer(smallWidth, smallHeight);
      const image = layer.ctx.createImageData(smallWidth, smallHeight);
      const dark = hslToRgb(hue, 65, 9);
      const bright = hslToRgb(hue + 140, 85, 64);
      const evolution = env.time * speed * 0.25;
      for (let y = 0; y < smallHeight; y += 1) {
        for (let x = 0; x < smallWidth; x += 1) {
          const n = fbm2(
            (x * down) / scale + evolution,
            (y * down) / scale - evolution * 0.6,
            env.seed,
            4
          );
          const t = clamp((n - 0.5) * contrast + 0.5, 0, 1);
          const index = (y * smallWidth + x) * 4;
          image.data[index] = lerp(dark[0], bright[0], t);
          image.data[index + 1] = lerp(dark[1], bright[1], t);
          image.data[index + 2] = lerp(dark[2], bright[2], t);
          image.data[index + 3] = 255;
        }
      }
      layer.ctx.putImageData(image, 0, 0);
      ctx.save();
      ctx.globalCompositeOperation = "source-over";
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(layer.canvas, 0, 0, smallWidth, smallHeight, 0, 0, width, height);
      ctx.restore();
    }
  },
  {
    id: "checkerboard",
    name: "Checkerboard",
    category: "Generate",
    blurb: "A rotatable checkerboard generated inside the layer's alpha channel.",
    params: [
      param("size", "Square Size", 6, 120, 1, 40, "px"),
      param("angle", "Angle", -45, 45, 1, 0, "°"),
      param("hue", "Hue", 0, 360, 1, 210, "°")
    ],
    apply(ctx, params, _env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const size = Math.max(2, num(params, "size", 40));
      const angle = (num(params, "angle", 0) * Math.PI) / 180;
      const hue = num(params, "hue", 210);
      const source = copyLayer(ctx);
      const diagonal = Math.ceil(Math.hypot(width, height)) + size * 2;
      const light = cssHsl(hue + 24, 70, 72);
      const dark = cssHsl(hue, 55, 16);
      ctx.save();
      ctx.clearRect(0, 0, width, height);
      ctx.translate(width / 2, height / 2);
      ctx.rotate(angle);
      ctx.fillStyle = dark;
      ctx.fillRect(-diagonal / 2, -diagonal / 2, diagonal, diagonal);
      ctx.fillStyle = light;
      const half = diagonal / 2;
      const start = -Math.ceil(half / size) * size;
      for (let y = start; y < half; y += size) {
        const row = Math.floor(y / size);
        for (let x = start; x < half; x += size) {
          if ((row + Math.floor(x / size)) % 2 === 0) continue;
          ctx.fillRect(x, y, size, size);
        }
      }
      ctx.restore();
      ctx.save();
      ctx.globalCompositeOperation = "destination-in";
      ctx.drawImage(source.canvas, 0, 0);
      ctx.restore();
    }
  },
  {
    id: "grid",
    name: "Grid",
    category: "Generate",
    blurb: "Draws a glowing grid with an optional vanishing-point perspective.",
    params: [
      param("cell", "Cell Size", 8, 200, 1, 60, "px"),
      param("thickness", "Thickness", 0.5, 10, 0.1, 1.5, "px"),
      param("opacity", "Opacity", 0, 1, 0.01, 0.6),
      param("perspective", "Perspective", 0, 1, 0.01, 0.6)
    ],
    apply(ctx, params, _env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const cell = Math.max(4, num(params, "cell", 60));
      const thickness = Math.max(0.1, num(params, "thickness", 1.5));
      const opacity = clamp(num(params, "opacity", 0.6), 0, 1);
      const perspective = clamp(num(params, "perspective", 0.6), 0, 1);
      ctx.save();
      ctx.globalCompositeOperation = "source-over";
      ctx.lineWidth = thickness;
      if (perspective <= 0.001) {
        ctx.strokeStyle = `rgba(150, 210, 255, ${opacity})`;
        ctx.beginPath();
        for (let x = 0; x <= width; x += cell) {
          ctx.moveTo(x, 0);
          ctx.lineTo(x, height);
        }
        for (let y = 0; y <= height; y += cell) {
          ctx.moveTo(0, y);
          ctx.lineTo(width, y);
        }
        ctx.stroke();
        ctx.restore();
        return;
      }
      const horizon = height * (0.5 - perspective * 0.2);
      const vanishX = width / 2;
      const gradient = ctx.createLinearGradient(0, horizon, 0, height);
      gradient.addColorStop(0, `rgba(130, 200, 255, ${opacity * 0.15})`);
      gradient.addColorStop(0.45, `rgba(170, 160, 255, ${opacity * 0.75})`);
      gradient.addColorStop(1, `rgba(255, 120, 220, ${opacity})`);
      ctx.strokeStyle = gradient;
      ctx.beginPath();
      const columns = Math.max(2, Math.round(width / cell));
      for (let i = 0; i <= columns; i += 1) {
        const xBottom = (i / columns) * width;
        const xTop = lerp(xBottom, vanishX, perspective * 0.95);
        ctx.moveTo(xTop, horizon);
        ctx.lineTo(xBottom, height);
      }
      const rows = Math.max(2, Math.round((height - horizon) / cell) + 2);
      const exponent = 1 + perspective * 2.5;
      for (let k = 1; k <= rows; k += 1) {
        const t = k / rows;
        const y = horizon + (height - horizon) * Math.pow(1 - t, exponent);
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();
      ctx.restore();
    }
  },
  {
    id: "circle",
    name: "Circle",
    category: "Generate",
    blurb: "Paints a soft-edged circular light source at any position.",
    params: [
      param("radius", "Radius", 1, 100, 1, 30, "%"),
      param("centerX", "Center X", 0, 100, 1, 50, "%"),
      param("centerY", "Center Y", 0, 100, 1, 50, "%"),
      param("softness", "Softness", 0, 100, 1, 35, "%")
    ],
    apply(ctx, params, _env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const radius = Math.max(1, (Math.min(width, height) / 2) * (num(params, "radius", 30) / 100));
      const cx = (num(params, "centerX", 50) / 100) * width;
      const cy = (num(params, "centerY", 50) / 100) * height;
      const softness = clamp(num(params, "softness", 35) / 100, 0, 1);
      const inner = radius * (1 - softness * 0.95);
      const gradient = ctx.createRadialGradient(cx, cy, Math.max(0, inner), cx, cy, radius);
      gradient.addColorStop(0, "rgba(255, 250, 235, 0.95)");
      gradient.addColorStop(0.55, cssHsl(42, 100, 80, 0.55));
      gradient.addColorStop(1, cssHsl(24, 100, 62, 0));
      ctx.save();
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  },
  {
    id: "lens-flare",
    name: "Lens Flare",
    category: "Generate",
    blurb: "A multi-element anamorphic flare with ghosts, rings and hot streaks.",
    params: [
      param("centerX", "Center X", 0, 100, 1, 35, "%"),
      param("centerY", "Center Y", 0, 100, 1, 30, "%"),
      param("size", "Size", 0, 100, 1, 35, "%"),
      param("intensity", "Intensity", 0, 1, 0.01, 0.8)
    ],
    apply(ctx, params, env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const cx = (num(params, "centerX", 35) / 100) * width;
      const cy = (num(params, "centerY", 30) / 100) * height;
      const intensity = clamp(num(params, "intensity", 0.8), 0, 1);
      const scale = Math.max(24, (Math.min(width, height) * num(params, "size", 35)) / 100);
      const rng = mulberry32(env.seed ^ 0x9e3779b9);
      const directionX = width / 2 - cx;
      const directionY = height / 2 - cy;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, scale * 1.5);
      glow.addColorStop(0, `rgba(255, 255, 245, ${0.95 * intensity})`);
      glow.addColorStop(0.12, `rgba(255, 236, 190, ${0.55 * intensity})`);
      glow.addColorStop(0.4, `rgba(150, 190, 255, ${0.16 * intensity})`);
      glow.addColorStop(1, "rgba(60, 80, 160, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, scale * 1.5, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = `rgba(180, 215, 255, ${0.22 * intensity})`;
      ctx.lineWidth = Math.max(1, scale * 0.015);
      ctx.beginPath();
      ctx.arc(cx, cy, scale * 0.95, 0, TAU);
      ctx.stroke();
      const streak = ctx.createLinearGradient(cx - scale * 3, cy, cx + scale * 3, cy);
      streak.addColorStop(0, "rgba(120, 180, 255, 0)");
      streak.addColorStop(0.5, `rgba(170, 220, 255, ${0.35 * intensity})`);
      streak.addColorStop(1, "rgba(120, 180, 255, 0)");
      ctx.fillStyle = streak;
      ctx.fillRect(cx - scale * 3, cy - Math.max(1, scale * 0.02), scale * 6, Math.max(2, scale * 0.04));
      for (let i = 1; i <= 5; i += 1) {
        const t = i * 0.55;
        const ghostX = cx + directionX * t * 1.8;
        const ghostY = cy + directionY * t * 1.8;
        const radius = scale * (0.08 + rng() * 0.2);
        const hue = 20 + rng() * 260;
        const ghost = ctx.createRadialGradient(ghostX, ghostY, 0, ghostX, ghostY, Math.max(1, radius));
        ghost.addColorStop(0, cssHsl(hue, 80, 70, 0.28 * intensity));
        ghost.addColorStop(1, cssHsl(hue, 80, 60, 0));
        ctx.fillStyle = ghost;
        ctx.beginPath();
        ctx.arc(ghostX, ghostY, radius, 0, TAU);
        ctx.fill();
      }
      ctx.strokeStyle = `rgba(255, 230, 170, ${0.22 * intensity})`;
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 7; i += 1) {
        const angle = rng() * TAU + env.time * 0.12;
        const length = scale * (0.6 + rng() * 1.4);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(angle) * length, cy + Math.sin(angle) * length);
        ctx.stroke();
      }
      ctx.restore();
    }
  },
  {
    id: "light-burst",
    name: "Light Burst",
    category: "Generate",
    blurb: "A rotating array of volumetric light rays around a molten core.",
    params: [
      param("rays", "Rays", 6, 64, 1, 20),
      param("spread", "Spread", 10, 180, 1, 90, "%"),
      param("speed", "Speed", -3, 3, 0.05, 0.6, "×"),
      param("softness", "Softness", 0, 1, 0.01, 0.7)
    ],
    apply(ctx, params, env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const cx = width / 2;
      const cy = height / 2;
      const rays = Math.round(clamp(num(params, "rays", 20), 3, 64));
      const spread = Math.max(10, num(params, "spread", 90));
      const softness = clamp(num(params, "softness", 0.7), 0, 1);
      const maxRadius = Math.hypot(width, height) * 0.55 * (spread / 100);
      const rotation = env.time * num(params, "speed", 0.6) + env.seed * 0.013;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxRadius * 0.46);
      core.addColorStop(0, "rgba(255, 250, 225, 0.95)");
      core.addColorStop(0.25, "rgba(255, 205, 120, 0.55)");
      core.addColorStop(1, "rgba(255, 110, 40, 0)");
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(cx, cy, maxRadius * 0.46, 0, TAU);
      ctx.fill();
      ctx.translate(cx, cy);
      ctx.rotate(rotation);
      const wedge = (TAU / rays) * (0.16 + softness * 0.55);
      for (let i = 0; i < rays; i += 1) {
        const angle = (i / rays) * TAU;
        const gradient = ctx.createLinearGradient(0, 0, Math.cos(angle) * maxRadius, Math.sin(angle) * maxRadius);
        gradient.addColorStop(0, `rgba(255, 235, 180, ${0.55 + softness * 0.2})`);
        gradient.addColorStop(0.4, `rgba(255, 180, 90, ${0.28 + softness * 0.1})`);
        gradient.addColorStop(1, "rgba(255, 90, 30, 0)");
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(angle - wedge) * maxRadius, Math.sin(angle - wedge) * maxRadius);
        ctx.lineTo(Math.cos(angle + wedge) * maxRadius, Math.sin(angle + wedge) * maxRadius);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  },
  {
    id: "starfield",
    name: "Starfield",
    category: "Generate",
    blurb: "A deterministic starfield rushing outward from the center of the frame.",
    params: [
      param("density", "Density", 50, 800, 10, 240),
      param("size", "Star Size", 0.5, 4, 0.1, 1.6, "px"),
      param("glow", "Glow", 0, 1, 0.01, 0.6),
      param("drift", "Drift", 0, 2, 0.01, 0.35, "×")
    ],
    apply(ctx, params, env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const density = Math.round(clamp(num(params, "density", 240), 10, 1200));
      const starSize = num(params, "size", 1.6);
      const glow = clamp(num(params, "glow", 0.6), 0, 1);
      const drift = num(params, "drift", 0.35);
      const rng = mulberry32(env.seed ^ 0x2545f491);
      const maxRadius = Math.hypot(width, height) * 0.55;
      ctx.save();
      ctx.globalCompositeOperation = "source-over";
      const background = ctx.createLinearGradient(0, 0, 0, height);
      background.addColorStop(0, "#050b1f");
      background.addColorStop(1, "#01030a");
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, width, height);
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < density; i += 1) {
        const angle = rng() * TAU;
        const baseDepth = rng();
        const sizeFactor = 0.45 + rng();
        const rate = 0.04 + rng() * 0.14;
        const depth = ((baseDepth + env.time * drift * rate) % 1 + 1) % 1;
        const radius = depth * depth * maxRadius;
        const x = width / 2 + Math.cos(angle) * radius;
        const y = height / 2 + Math.sin(angle) * radius;
        const alpha = 0.15 + depth * 0.85;
        const size = starSize * (0.35 + depth * 2.2) * sizeFactor;
        if (glow > 0 && depth > 0.35) {
          ctx.fillStyle = `rgba(150, 200, 255, ${alpha * 0.09 * glow})`;
          ctx.beginPath();
          ctx.arc(x, y, size * 3.2, 0, TAU);
          ctx.fill();
        }
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(0.25, size), 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
  },
  {
    id: "particle-field",
    name: "Particle Field",
    category: "Generate",
    blurb: "A drifting field of additive particles with deterministic motion.",
    params: [
      param("count", "Count", 40, 600, 10, 220),
      param("size", "Size", 1, 16, 0.5, 4, "px"),
      param("speed", "Speed", 0, 3, 0.05, 0.5, "×"),
      param("hue", "Hue", 0, 360, 1, 40, "°")
    ],
    apply(ctx, params, env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const count = Math.round(clamp(num(params, "count", 220), 1, 800));
      const size = num(params, "size", 4);
      const speed = num(params, "speed", 0.5);
      const hue = num(params, "hue", 40);
      const rng = mulberry32(env.seed ^ 0x51ed270b);
      const t = env.time * speed;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < count; i += 1) {
        const baseX = rng() * width;
        const baseY = rng() * height;
        const velocityX = (rng() - 0.5) * 24;
        const velocityY = (rng() - 0.5) * 24;
        const particleSize = size * (0.35 + rng() * 0.9);
        const phase = rng() * TAU;
        const x = (((baseX + velocityX * t) % width) + width) % width;
        const y = (((baseY + velocityY * t) % height) + height) % height;
        const alpha = 0.25 + 0.55 * Math.abs(Math.sin(phase + env.time * 1.2));
        ctx.fillStyle = cssHsl(hue + (i % 40), 82, 66, alpha);
        ctx.beginPath();
        ctx.arc(x, y, Math.max(0.25, particleSize), 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
  },
  {
    id: "twinkle",
    name: "Twinkle",
    category: "Generate",
    blurb: "Overlays a field of softly pulsing stars with deterministic timing.",
    params: [
      param("speed", "Speed", 0, 4, 0.05, 1.2, "×"),
      param("amount", "Amount", 0, 1, 0.01, 0.5)
    ],
    apply(ctx, params, env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const speed = num(params, "speed", 1.2);
      const amount = clamp(num(params, "amount", 0.5), 0, 1);
      const rng = mulberry32(env.seed ^ 0x27d4eb2f);
      const count = 180;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < count; i += 1) {
        const x = rng() * width;
        const y = rng() * height;
        const size = 0.4 + rng() * 1.8;
        const phase = rng() * TAU;
        const pulse = 0.5 + 0.5 * Math.sin(env.time * speed * 2 + phase);
        const alpha = amount * (0.15 + pulse * 0.85);
        if (alpha <= 0.01) continue;
        if (pulse > 0.75 && amount > 0.25) {
          ctx.strokeStyle = `rgba(190, 220, 255, ${alpha * 0.35})`;
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(x - size * 3, y);
          ctx.lineTo(x + size * 3, y);
          ctx.moveTo(x, y - size * 3);
          ctx.lineTo(x, y + size * 3);
          ctx.stroke();
        }
        ctx.fillStyle = `rgba(235, 245, 255, ${alpha})`;
        ctx.beginPath();
        ctx.arc(x, y, size, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
  },

  /* ---------------------------------- Keying ------------------------------ */
  {
    id: "luma-key",
    name: "Luma Key",
    category: "Keying",
    blurb: "Keys out dark or bright pixels using a feathered luminance threshold.",
    params: [
      param("threshold", "Threshold", 0, 1, 0.01, 0.4),
      param("softness", "Softness", 0, 1, 0.01, 0.12),
      param("invert", "Invert", 0, 1, 1, 0)
    ],
    apply(ctx, params, _env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const image = ctx.getImageData(0, 0, width, height);
      const data = image.data;
      const threshold = clamp(num(params, "threshold", 0.4), 0, 1) * 255;
      const softness = Math.max(0.5, clamp(num(params, "softness", 0.12), 0, 1) * 160);
      const invert = num(params, "invert", 0) >= 0.5;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 0) continue;
        const l = luminance(data[i], data[i + 1], data[i + 2]);
        let keep = smoothstep(threshold - softness, threshold + softness, l);
        if (invert) keep = 1 - keep;
        data[i + 3] *= keep;
      }
      ctx.putImageData(image, 0, 0);
    }
  },
  {
    id: "chroma-key",
    name: "Chroma Key",
    category: "Keying",
    blurb: "Keys a chroma colour in YCbCr space with tolerance, softness and spill control.",
    params: [
      param("hue", "Key Hue", 0, 360, 1, 120, "°"),
      param("tolerance", "Tolerance", 0, 1, 0.01, 0.45),
      param("softness", "Softness", 0, 1, 0.01, 0.15),
      param("spill", "Spill Suppression", 0, 1, 0.01, 0.4)
    ],
    apply(ctx, params, _env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const image = ctx.getImageData(0, 0, width, height);
      const data = image.data;
      const key = hslToRgb(num(params, "hue", 120), 100, 50);
      const keyY = luminance(key[0], key[1], key[2]);
      const keyCb = (key[2] - keyY) * 0.564;
      const keyCr = (key[0] - keyY) * 0.713;
      const tolerance = num(params, "tolerance", 0.45) * 120 + 1;
      const softness = Math.max(0.5, num(params, "softness", 0.15) * 120);
      const spill = clamp(num(params, "spill", 0.4), 0, 1);
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 0) continue;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const y = luminance(r, g, b);
        const cb = (b - y) * 0.564;
        const cr = (r - y) * 0.713;
        const distance = Math.sqrt((cb - keyCb) * (cb - keyCb) + (cr - keyCr) * (cr - keyCr));
        const keep = smoothstep(tolerance, tolerance + softness, distance);
        data[i + 3] *= keep;
        if (spill > 0 && keep < 1) {
          const desaturate = (1 - keep) * spill * 0.6;
          const gray = y;
          data[i] = lerp(r, gray, desaturate);
          data[i + 1] = lerp(g, gray, desaturate);
          data[i + 2] = lerp(b, gray, desaturate);
        }
      }
      ctx.putImageData(image, 0, 0);
    }
  },
  {
    id: "color-range-key",
    name: "Color Range Key",
    category: "Keying",
    blurb: "Removes hues inside a circular selection band with soft feathering.",
    params: [
      param("hue", "Target Hue", 0, 360, 1, 20, "°"),
      param("range", "Range", 0, 180, 1, 25, "°"),
      param("softness", "Softness", 0, 1, 0.01, 0.3),
      param("invert", "Invert", 0, 1, 1, 0)
    ],
    apply(ctx, params, _env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const image = ctx.getImageData(0, 0, width, height);
      const data = image.data;
      const target = num(params, "hue", 20);
      const range = clamp(num(params, "range", 25), 0, 180);
      const softness = Math.max(0.001, clamp(num(params, "softness", 0.3), 0, 1) * 90);
      const invert = num(params, "invert", 0) >= 0.5;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 0) continue;
        const r = data[i] / 255;
        const g = data[i + 1] / 255;
        const b = data[i + 2] / 255;
        const maximum = Math.max(r, g, b);
        const minimum = Math.min(r, g, b);
        const delta = maximum - minimum;
        if (delta <= 0.01) continue;
        let hue = 0;
        if (maximum === r) hue = ((g - b) / delta) % 6;
        else if (maximum === g) hue = (b - r) / delta + 2;
        else hue = (r - g) / delta + 4;
        hue *= 60;
        if (hue < 0) hue += 360;
        const distance = Math.abs(((hue - target + 540) % 360) - 180);
        let keep = smoothstep(range - softness, range + softness, distance);
        if (invert) keep = 1 - keep;
        data[i + 3] *= keep;
      }
      ctx.putImageData(image, 0, 0);
    }
  },
  {
    id: "extract",
    name: "Extract",
    category: "Keying",
    blurb: "Converts luminance into a high-contrast black-and-white matte plate.",
    params: [
      param("black", "Black Point", 0, 100, 1, 20, "%"),
      param("white", "White Point", 0, 100, 1, 80, "%"),
      param("invert", "Invert", 0, 1, 1, 0)
    ],
    apply(ctx, params, _env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const image = ctx.getImageData(0, 0, width, height);
      const data = image.data;
      const black = num(params, "black", 20) / 100;
      const white = num(params, "white", 80) / 100;
      const span = Math.max(0.001, white - black);
      const invert = num(params, "invert", 0) >= 0.5;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 0) continue;
        let t = clamp((luminance(data[i], data[i + 1], data[i + 2]) / 255 - black) / span, 0, 1);
        if (invert) t = 1 - t;
        const value = t * 255;
        data[i] = value;
        data[i + 1] = value;
        data[i + 2] = value;
      }
      ctx.putImageData(image, 0, 0);
    }
  },

  /* --------------------------------- Perspective -------------------------- */
  {
    id: "tilt-shift",
    name: "Tilt Shift",
    category: "Perspective",
    blurb: "Blurs outside a horizontal focus band to fake a miniature-scale lens.",
    params: [
      param("blur", "Blur", 0, 30, 0.5, 10, "px"),
      param("focus", "Focus Position", 0, 100, 1, 50, "%"),
      param("width", "Focus Width", 0, 100, 1, 24, "%")
    ],
    apply(ctx, params, _env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const source = copyLayer(ctx);
      const blurred = makeLayer(width, height);
      blurred.ctx.filter = `blur(${Math.max(0, num(params, "blur", 10))}px)`;
      blurred.ctx.drawImage(source.canvas, 0, 0);
      blurred.ctx.filter = "none";
      const center = clamp(num(params, "focus", 50) / 100, 0, 1);
      const half = clamp(num(params, "width", 24) / 200, 0, 0.5);
      const start = clamp(center - half, 0, 1);
      const end = clamp(center + half, 0, 1);
      const topFade = Math.max(0, start - 0.08);
      const bottomFade = Math.min(1, end + 0.08);
      const mask = blurred.ctx.createLinearGradient(0, 0, 0, height);
      mask.addColorStop(0, "rgba(255,255,255,1)");
      if (topFade > 0) mask.addColorStop(topFade, "rgba(255,255,255,1)");
      mask.addColorStop(start, "rgba(255,255,255,0)");
      mask.addColorStop(end, "rgba(255,255,255,0)");
      if (bottomFade < 1) mask.addColorStop(bottomFade, "rgba(255,255,255,1)");
      mask.addColorStop(1, "rgba(255,255,255,1)");
      blurred.ctx.globalCompositeOperation = "destination-in";
      blurred.ctx.fillStyle = mask;
      blurred.ctx.fillRect(0, 0, width, height);
      ctx.save();
      ctx.drawImage(blurred.canvas, 0, 0);
      ctx.restore();
    }
  },
  {
    id: "perspective-tilt",
    name: "Perspective Tilt",
    category: "Perspective",
    blurb: "Keystones the frame by scaling each scanline toward a vanishing point.",
    params: [
      param("tilt", "Tilt", -100, 100, 1, 40),
      param("perspective", "Perspective", 0, 1, 0.01, 0.6)
    ],
    apply(ctx, params, _env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const cx = width / 2;
      const cy = height / 2;
      const tilt = num(params, "tilt", 40) / 100;
      const perspective = num(params, "perspective", 0.6);
      const strength = tilt * (0.5 + perspective * 0.5);
      const inverseScale = new Float32Array(height);
      for (let y = 0; y < height; y += 1) {
        const t = ((y + 0.5) - cy) / height;
        inverseScale[y] = 1 / Math.max(0.2, 1 + strength * t * 2);
      }
      warpImage(ctx, (x, y, out) => {
        out[0] = cx + (x - cx) * inverseScale[y | 0];
        out[1] = y;
      }, true);
    }
  },
  {
    id: "corner-pin",
    name: "Corner Pin",
    category: "Perspective",
    blurb: "Pins the layer into a quadrilateral by insetting each corner.",
    params: [
      param("topLeft", "Top Left", 0, 60, 1, 8, "%"),
      param("topRight", "Top Right", 0, 60, 1, 4, "%"),
      param("bottomRight", "Bottom Right", 0, 60, 1, 20, "%"),
      param("bottomLeft", "Bottom Left", 0, 60, 1, 12, "%")
    ],
    apply(ctx, params, _env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const cx = width / 2;
      const cy = height / 2;
      const topLeft = num(params, "topLeft", 8) / 100;
      const topRight = num(params, "topRight", 4) / 100;
      const bottomRight = num(params, "bottomRight", 20) / 100;
      const bottomLeft = num(params, "bottomLeft", 12) / 100;
      const p0: [number, number] = [0, 0];
      const p1: [number, number] = [width, 0];
      const p2: [number, number] = [width, height];
      const p3: [number, number] = [0, height];
      const pin = (point: [number, number], amount: number): [number, number] => [
        point[0] + (cx - point[0]) * amount,
        point[1] + (cy - point[1]) * amount
      ];
      const q0 = pin(p0, topLeft);
      const q1 = pin(p1, topRight);
      const q2 = pin(p2, bottomRight);
      const q3 = pin(p3, bottomLeft);
      const source = copyLayer(ctx);
      ctx.save();
      ctx.clearRect(0, 0, width, height);
      drawTriangleWarp(ctx, source.canvas, p0[0], p0[1], p1[0], p1[1], p2[0], p2[1], q0[0], q0[1], q1[0], q1[1], q2[0], q2[1]);
      drawTriangleWarp(ctx, source.canvas, p0[0], p0[1], p2[0], p2[1], p3[0], p3[1], q0[0], q0[1], q2[0], q2[1], q3[0], q3[1]);
      ctx.restore();
    }
  },

  /* -------------------------------- Simulation ---------------------------- */
  {
    id: "particle-system",
    name: "Particle System",
    category: "Simulation",
    blurb: "Deterministic physics particles with gravity, drift and additive glow.",
    params: [
      param("count", "Count", 40, 600, 10, 220),
      param("size", "Size", 1, 12, 0.5, 3, "px"),
      param("speed", "Speed", 0, 3, 0.05, 0.6, "×"),
      param("gravity", "Gravity", -1, 1, 0.01, 0.25)
    ],
    apply(ctx, params, env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const count = Math.round(clamp(num(params, "count", 220), 1, 800));
      const size = num(params, "size", 3);
      const speed = num(params, "speed", 0.6);
      const gravity = num(params, "gravity", 0.25);
      const hue = num(params, "hue", 40);
      const rng = mulberry32(env.seed ^ 0x1b56c4e9);
      const t = env.time * speed * 4;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < count; i += 1) {
        const baseX = rng() * width;
        const baseY = rng() * height;
        const velocityX = (rng() - 0.5) * 30;
        const velocityY = (rng() - 0.5) * 30;
        const particleSize = size * (0.35 + rng() * 1.15);
        const phase = rng() * TAU;
        const hueOffset = rng() * 50;
        const x = (((baseX + velocityX * t + Math.sin(phase + t * 0.4) * 10) % width) + width) % width;
        const y = (((baseY + velocityY * t + 0.5 * gravity * 32 * t * t) % height) + height) % height;
        const alpha = 0.3 + 0.45 * (0.5 + 0.5 * Math.sin(phase + t * 0.7));
        ctx.fillStyle = cssHsl(hue + hueOffset, 85, 66, alpha);
        ctx.beginPath();
        ctx.arc(x, y, Math.max(0.25, particleSize), 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
  },
  {
    id: "snowfall",
    name: "Snowfall",
    category: "Simulation",
    blurb: "Soft wind-blown snowflakes with deterministic wrap-around animation.",
    params: [
      param("count", "Count", 50, 800, 10, 300),
      param("size", "Size", 1, 12, 0.5, 3, "px"),
      param("speed", "Speed", 0, 3, 0.05, 0.8, "×"),
      param("wind", "Wind", -100, 100, 1, 25, "px")
    ],
    apply(ctx, params, env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const count = Math.round(clamp(num(params, "count", 300), 1, 1000));
      const size = num(params, "size", 3);
      const speed = num(params, "speed", 0.8);
      const wind = num(params, "wind", 25);
      const rng = mulberry32(env.seed ^ 0x6a09e667);
      const span = height + size * 8;
      ctx.save();
      ctx.globalCompositeOperation = "source-over";
      for (let i = 0; i < count; i += 1) {
        const baseX = rng() * width;
        const baseY = rng() * span;
        const flakeSize = size * (0.35 + rng() * 1.1);
        const phase = rng() * TAU;
        const drift = rng() * 0.8 + 0.6;
        const y = (((baseY + env.time * speed * 40 * drift) % span) + span) % span - flakeSize * 2;
        const x = (((baseX + Math.sin(env.time * 0.7 + phase) * wind * 0.5 + env.time * wind * 0.12) % width) + width) % width;
        const alpha = 0.45 + 0.5 * (0.5 + 0.5 * Math.sin(phase * 2 + env.time));
        ctx.fillStyle = `rgba(235, 242, 255, ${alpha})`;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(0.3, flakeSize), 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
  },
  {
    id: "bokeh-field",
    name: "Bokeh Field",
    category: "Simulation",
    blurb: "Slowly drifting out-of-focus light discs with soft radial falloff.",
    params: [
      param("count", "Count", 10, 80, 1, 30),
      param("size", "Size", 10, 200, 1, 70, "px"),
      param("drift", "Drift", 0, 3, 0.05, 0.4, "×"),
      param("hue", "Hue", 0, 360, 1, 45, "°")
    ],
    apply(ctx, params, env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const count = Math.round(clamp(num(params, "count", 30), 1, 120));
      const size = num(params, "size", 70);
      const drift = num(params, "drift", 0.4);
      const hue = num(params, "hue", 45);
      const rng = mulberry32(env.seed ^ 0xbb67ae85);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < count; i += 1) {
        const baseX = rng() * width;
        const baseY = rng() * height;
        const radius = size * (0.25 + rng() * 1.15);
        const phase = rng() * TAU;
        const speed = 0.5 + rng();
        const hueOffset = rng() * 70;
        const alpha = 0.12 + rng() * 0.18;
        const x = (((baseX + Math.sin(env.time * drift * speed + phase) * size + env.time * drift * 12) % width) + width) % width;
        const y = (((baseY + Math.cos(env.time * drift * speed * 0.8 + phase) * size * 0.6) % height) + height) % height;
        const gradient = ctx.createRadialGradient(x, y, 0, x, y, Math.max(1, radius));
        gradient.addColorStop(0, cssHsl(hue + hueOffset, 80, 70, alpha));
        gradient.addColorStop(0.65, cssHsl(hue + hueOffset, 80, 64, alpha * 0.7));
        gradient.addColorStop(1, cssHsl(hue + hueOffset, 85, 58, 0));
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
  },
  {
    id: "heat-haze",
    name: "Heat Haze",
    category: "Simulation",
    blurb: "Animated refractive wobble that intensifies toward the bottom of frame.",
    params: [
      param("amount", "Amount", 0, 30, 0.5, 9, "px"),
      param("scale", "Scale", 1, 100, 1, 45),
      param("speed", "Speed", -4, 4, 0.05, 1.2, "×")
    ],
    apply(ctx, params, env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const amount = num(params, "amount", 9);
      const scale = Math.max(0.01, num(params, "scale", 45) / 100);
      const t = env.time * num(params, "speed", 1.2);
      const rowStrength = new Float32Array(height);
      const rowWaveA = new Float32Array(height);
      const rowWaveC = new Float32Array(height);
      const rowCosC = new Float32Array(height);
      for (let y = 0; y < height; y += 1) {
        const ny = (y + 0.5) / height;
        rowStrength[y] = 0.35 + 0.65 * ny;
        rowWaveA[y] = Math.sin(ny * scale * 18 + t * 2.1);
        rowWaveC[y] = Math.sin(ny * scale * 12);
        rowCosC[y] = Math.cos(ny * scale * 12);
      }
      const columnWaveB = new Float32Array(width);
      const columnSinC = new Float32Array(width);
      const columnCosC = new Float32Array(width);
      for (let x = 0; x < width; x += 1) {
        const nx = (x + 0.5) / width;
        columnWaveB[x] = Math.sin(nx * scale * 14 - t * 1.4);
        columnSinC[x] = Math.sin(nx * scale * 12 + t * 2.7);
        columnCosC[x] = Math.cos(nx * scale * 12 + t * 2.7);
      }
      warpImage(ctx, (x, y, out) => {
        const xi = x | 0;
        const yi = y | 0;
        const waveC = columnSinC[xi] * rowCosC[yi] + columnCosC[xi] * rowWaveC[yi];
        out[0] = x + rowWaveA[yi] * columnWaveB[xi] * amount * 1.1 * rowStrength[yi];
        out[1] = y + waveC * amount * 0.6;
      }, true);
    }
  },

  /* --------------------------------- Stylize ------------------------------ */
  {
    id: "glow",
    name: "Glow",
    category: "Stylize",
    blurb: "Thresholds highlights and blooms them back over the frame with additive light.",
    params: [
      param("radius", "Radius", 0, 50, 1, 12, "px"),
      param("intensity", "Intensity", 0, 3, 0.05, 0.8, "×"),
      param("threshold", "Threshold", 0, 1, 0.01, 0.55)
    ],
    apply(ctx, params, _env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const source = copyLayer(ctx);
      const cut = clamp(num(params, "threshold", 0.55), 0, 1) * 255;
      const glowSource = makeLayer(width, height);
      const image = source.ctx.getImageData(0, 0, width, height);
      for (let i = 0; i < image.data.length; i += 4) {
        if (image.data[i + 3] === 0) continue;
        if (luminance(image.data[i], image.data[i + 1], image.data[i + 2]) < cut) image.data[i + 3] = 0;
      }
      glowSource.ctx.putImageData(image, 0, 0);
      const blurred = makeLayer(width, height);
      blurred.ctx.filter = `blur(${Math.max(0, num(params, "radius", 12))}px)`;
      blurred.ctx.drawImage(glowSource.canvas, 0, 0);
      const intensity = Math.max(0, num(params, "intensity", 0.8));
      const passes = Math.max(1, Math.ceil(intensity));
      const perPass = clamp(intensity / passes, 0, 1);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = perPass;
      for (let pass = 0; pass < passes; pass += 1) ctx.drawImage(blurred.canvas, 0, 0);
      ctx.restore();
    }
  },
  {
    id: "vignette",
    name: "Vignette",
    category: "Stylize",
    blurb: "Darkens the frame edges with a soft radial falloff while preserving alpha.",
    params: [
      param("amount", "Amount", 0, 100, 1, 62, "%"),
      param("size", "Size", 0, 100, 1, 45, "%"),
      param("softness", "Softness", 0, 100, 1, 65, "%")
    ],
    apply(ctx, params, _env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const amount = clamp(num(params, "amount", 62) / 100, 0, 1);
      const inner = clamp(num(params, "size", 45) / 100, 0, 0.98);
      const softness = clamp(num(params, "softness", 65) / 100, 0, 1);
      const maxRadius = Math.hypot(width, height) / 2;
      const mid = Math.min(1, inner + (1 - inner) * softness);
      const gradient = ctx.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, maxRadius);
      gradient.addColorStop(0, "rgba(0,0,0,0)");
      gradient.addColorStop(inner, "rgba(0,0,0,0)");
      gradient.addColorStop(mid, `rgba(0,0,0,${amount * 0.35})`);
      gradient.addColorStop(1, `rgba(0,0,0,${amount})`);
      ctx.save();
      ctx.globalCompositeOperation = "source-atop";
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  },
  {
    id: "posterize",
    name: "Posterize",
    category: "Stylize",
    blurb: "Quantises each colour channel into a limited palette of flat bands.",
    params: [
      param("levels", "Levels", 2, 32, 1, 6),
      param("blend", "Blend", 0, 1, 0.01, 1)
    ],
    apply(ctx, params, _env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const image = ctx.getImageData(0, 0, width, height);
      const data = image.data;
      const levels = Math.round(clamp(num(params, "levels", 6), 2, 64));
      const step = 255 / (levels - 1);
      const blend = clamp(num(params, "blend", 1), 0, 1);
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 0) continue;
        for (let channel = 0; channel < 3; channel += 1) {
          const quantised = Math.round(data[i + channel] / step) * step;
          data[i + channel] = lerp(data[i + channel], quantised, blend);
        }
      }
      ctx.putImageData(image, 0, 0);
    }
  },
  {
    id: "find-edges",
    name: "Find Edges",
    category: "Stylize",
    blurb: "Gradient edge detection that can be inverted and blended over the source.",
    params: [
      param("strength", "Strength", 0, 3, 0.05, 1.2, "×"),
      param("invert", "Invert", 0, 1, 1, 0),
      param("blend", "Blend", 0, 1, 0.01, 1)
    ],
    apply(ctx, params, _env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const image = ctx.getImageData(0, 0, width, height);
      const source = image.data;
      const output = ctx.createImageData(width, height);
      const target = output.data;
      const luma = new Float32Array(width * height);
      for (let i = 0; i < luma.length; i += 1) {
        const offset = i * 4;
        luma[i] = luminance(source[offset], source[offset + 1], source[offset + 2]);
      }
      const strength = num(params, "strength", 1.2);
      const invert = num(params, "invert", 0) >= 0.5;
      const blend = clamp(num(params, "blend", 1), 0, 1);
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          const index = (y * width + x) * 4;
          target[index + 3] = source[index + 3];
          if (x === 0 || y === 0 || x === width - 1 || y === height - 1 || source[index + 3] === 0) {
            target[index] = source[index];
            target[index + 1] = source[index + 1];
            target[index + 2] = source[index + 2];
            continue;
          }
          const row = y * width;
          const left = luma[row + x - 1];
          const right = luma[row + x + 1];
          const up = luma[row - width + x];
          const down = luma[row + width + x];
          const gx = right - left;
          const gy = down - up;
          let magnitude = Math.min(255, (Math.abs(gx) + Math.abs(gy)) * strength);
          if (invert) magnitude = 255 - magnitude;
          if (blend >= 0.999) {
            target[index] = magnitude;
            target[index + 1] = magnitude;
            target[index + 2] = magnitude;
          } else {
            for (let channel = 0; channel < 3; channel += 1) {
              target[index + channel] = lerp(source[index + channel], magnitude, blend);
            }
          }
        }
      }
      ctx.putImageData(output, 0, 0);
    }
  },
  {
    id: "mosaic",
    name: "Mosaic",
    category: "Stylize",
    blurb: "Averages the frame into chunky square tiles with an adjustable blend.",
    params: [
      param("block", "Block Size", 2, 60, 1, 14, "px"),
      param("blend", "Blend", 0, 1, 0.01, 1)
    ],
    apply(ctx, params, _env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const block = Math.max(2, Math.round(num(params, "block", 14)));
      const blend = clamp(num(params, "blend", 1), 0, 1);
      const source = copyLayer(ctx);
      const smallWidth = Math.max(1, Math.ceil(width / block));
      const smallHeight = Math.max(1, Math.ceil(height / block));
      const small = makeLayer(smallWidth, smallHeight);
      small.ctx.imageSmoothingEnabled = true;
      small.ctx.drawImage(source.canvas, 0, 0, smallWidth, smallHeight);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      if (blend >= 0.999) {
        ctx.clearRect(0, 0, width, height);
      } else {
        ctx.globalAlpha = blend;
      }
      ctx.drawImage(small.canvas, 0, 0, smallWidth, smallHeight, 0, 0, width, height);
      ctx.restore();
    }
  },
  {
    id: "roughen-edges",
    name: "Roughen Edges",
    category: "Stylize",
    blurb: "Erodes the alpha boundary with animated seeded noise for torn edges.",
    params: [
      param("width", "Width", 1, 40, 1, 12, "px"),
      param("roughness", "Roughness", 0, 1, 0.01, 0.55),
      param("speed", "Speed", 0, 5, 0.05, 0.5, "×")
    ],
    apply(ctx, params, env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const roughness = clamp(num(params, "roughness", 0.55), 0, 1);
      if (roughness <= 0.001) return;
      const image = ctx.getImageData(0, 0, width, height);
      const mask = makeLayer(width, height);
      const maskImage = mask.ctx.createImageData(width, height);
      for (let i = 0; i < image.data.length; i += 4) {
        maskImage.data[i] = 255;
        maskImage.data[i + 1] = 255;
        maskImage.data[i + 2] = 255;
        maskImage.data[i + 3] = image.data[i + 3];
      }
      mask.ctx.putImageData(maskImage, 0, 0);
      const field = makeLayer(width, height);
      field.ctx.filter = `blur(${Math.max(0.5, num(params, "width", 12) / 2)}px)`;
      field.ctx.drawImage(mask.canvas, 0, 0);
      const fieldData = field.ctx.getImageData(0, 0, width, height).data;
      const frame = Math.floor(env.time * num(params, "speed", 0.5) * 12);
      const seed = (env.seed + frame * 131) | 0;
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          const index = (y * width + x) * 4;
          if (image.data[index + 3] === 0) continue;
          const fieldValue = fieldData[index + 3] / 255;
          const noise = hash2(x, y, seed);
          const threshold = 0.5 + (noise - 0.5) * roughness * 0.9;
          if (fieldValue < threshold) image.data[index + 3] = 0;
        }
      }
      ctx.putImageData(image, 0, 0);
    }
  },
  {
    id: "emboss",
    name: "Emboss",
    category: "Stylize",
    blurb: "Directional luminance emboss that turns surface detail into bas-relief.",
    params: [
      param("strength", "Strength", 0, 3, 0.05, 1, "×"),
      param("angle", "Angle", -180, 180, 1, 135, "°"),
      param("blend", "Blend", 0, 1, 0.01, 0.85)
    ],
    apply(ctx, params, _env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const image = ctx.getImageData(0, 0, width, height);
      const output = ctx.createImageData(width, height);
      const source = image.data;
      const target = output.data;
      const angle = (num(params, "angle", 135) * Math.PI) / 180;
      const offsetX = Math.round(Math.cos(angle));
      const offsetY = Math.round(Math.sin(angle));
      const strength = num(params, "strength", 1);
      const blend = clamp(num(params, "blend", 0.85), 0, 1);
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          const index = (y * width + x) * 4;
          target[index + 3] = source[index + 3];
          if (source[index + 3] === 0) continue;
          const lightX = clampIndex(x + offsetX, width - 1);
          const lightY = clampIndex(y + offsetY, height - 1);
          const darkX = clampIndex(x - offsetX, width - 1);
          const darkY = clampIndex(y - offsetY, height - 1);
          const light = (lightY * width + lightX) * 4;
          const dark = (darkY * width + darkX) * 4;
          for (let channel = 0; channel < 3; channel += 1) {
            const relief = 128 + (source[light + channel] - source[dark + channel]) * strength;
            target[index + channel] = lerp(source[index + channel], relief, blend);
          }
        }
      }
      ctx.putImageData(output, 0, 0);
    }
  },
  {
    id: "drop-shadow",
    name: "Drop Shadow",
    category: "Stylize",
    blurb: "Casts a blurred, offset silhouette behind the layer's alpha.",
    params: [
      param("distance", "Distance", 0, 60, 1, 18, "px"),
      param("angle", "Angle", -180, 180, 1, 135, "°"),
      param("blur", "Blur", 0, 40, 0.5, 8, "px"),
      param("opacity", "Opacity", 0, 1, 0.01, 0.7)
    ],
    apply(ctx, params, _env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const distance = num(params, "distance", 18);
      const angle = (num(params, "angle", 135) * Math.PI) / 180;
      const blur = Math.max(0, num(params, "blur", 8));
      const opacity = clamp(num(params, "opacity", 0.7), 0, 1);
      const source = copyLayer(ctx);
      const shadow = makeLayer(width, height);
      shadow.ctx.filter = `blur(${blur}px) brightness(0)`;
      shadow.ctx.globalAlpha = opacity;
      shadow.ctx.drawImage(source.canvas, Math.cos(angle) * distance, Math.sin(angle) * distance);
      ctx.save();
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(shadow.canvas, 0, 0);
      ctx.drawImage(source.canvas, 0, 0);
      ctx.restore();
    }
  },
  {
    id: "halftone",
    name: "Halftone",
    category: "Stylize",
    blurb: "Repaints the layer as a rotated grid of luminance-sized dots.",
    params: [
      param("size", "Dot Size", 3, 30, 1, 9, "px"),
      param("angle", "Angle", -90, 90, 1, 45, "°"),
      param("contrast", "Contrast", 0, 2, 0.01, 1.3)
    ],
    apply(ctx, params, _env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const image = ctx.getImageData(0, 0, width, height);
      const output = ctx.createImageData(width, height);
      const cell = Math.max(2, num(params, "size", 9));
      const angle = (num(params, "angle", 45) * Math.PI) / 180;
      const contrast = num(params, "contrast", 1.3);
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const cx = width / 2;
      const cy = height / 2;
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          const index = (y * width + x) * 4;
          const alpha = image.data[index + 3];
          if (alpha === 0) continue;
          const u = (x + 0.5 - cx) * cos + (y + 0.5 - cy) * sin;
          const v = -(x + 0.5 - cx) * sin + (y + 0.5 - cy) * cos;
          const cellU = (Math.floor(u / cell) + 0.5) * cell;
          const cellV = (Math.floor(v / cell) + 0.5) * cell;
          const sampleX = clamp(Math.floor(cx + cellU * cos - cellV * sin), 0, width - 1);
          const sampleY = clamp(Math.floor(cy + cellU * sin + cellV * cos), 0, height - 1);
          const sampleIndex = (sampleY * width + sampleX) * 4;
          const l = luminance(image.data[sampleIndex], image.data[sampleIndex + 1], image.data[sampleIndex + 2]) / 255;
          const t = clamp((l - 0.5) * contrast + 0.5, 0, 1);
          const radius = cell * 0.52 * Math.sqrt(t);
          const du = u - cellU;
          const dv = v - cellV;
          if (du * du + dv * dv > radius * radius) continue;
          output.data[index] = image.data[sampleIndex];
          output.data[index + 1] = image.data[sampleIndex + 1];
          output.data[index + 2] = image.data[sampleIndex + 2];
          output.data[index + 3] = alpha;
        }
      }
      ctx.putImageData(output, 0, 0);
    }
  },
  {
    id: "scanlines",
    name: "Scanlines",
    category: "Stylize",
    blurb: "Overlays animated CRT scanlines with adjustable spacing and opacity.",
    params: [
      param("spacing", "Spacing", 2, 40, 1, 6, "px"),
      param("thickness", "Thickness", 1, 20, 1, 2, "px"),
      param("opacity", "Opacity", 0, 1, 0.01, 0.35),
      param("speed", "Speed", -5, 5, 0.05, 0.4, "×")
    ],
    apply(ctx, params, env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const spacing = Math.max(1, num(params, "spacing", 6));
      const thickness = Math.max(0.5, num(params, "thickness", 2));
      const opacity = clamp(num(params, "opacity", 0.35), 0, 1);
      const speed = num(params, "speed", 0.4);
      const offset = ((env.time * speed * 20) % spacing + spacing) % spacing;
      ctx.save();
      ctx.globalCompositeOperation = "source-atop";
      ctx.fillStyle = `rgba(0, 0, 0, ${opacity})`;
      for (let y = offset - spacing; y < height; y += spacing) {
        ctx.fillRect(0, y, width, thickness);
      }
      ctx.restore();
    }
  },
  {
    id: "noise",
    name: "Noise",
    category: "Stylize",
    blurb: "Adds temporal, seeded monochrome or colour noise for film grain.",
    params: [
      param("amount", "Amount", 0, 1, 0.01, 0.25),
      param("size", "Grain Size", 1, 8, 1, 1, "px"),
      param("monochrome", "Monochrome", 0, 1, 1, 1),
      param("speed", "Speed", 0, 3, 0.05, 0.5, "×")
    ],
    apply(ctx, params, env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const image = ctx.getImageData(0, 0, width, height);
      const data = image.data;
      const amount = clamp(num(params, "amount", 0.25), 0, 1) * 80;
      const size = Math.max(1, num(params, "size", 1));
      const monochrome = num(params, "monochrome", 1) >= 0.5;
      const frame = Math.floor(env.time * num(params, "speed", 0.5) * 30);
      const seed = (env.seed + frame * 37) | 0;
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          const index = (y * width + x) * 4;
          if (data[index + 3] === 0) continue;
          const ix = Math.floor(x / size);
          const iy = Math.floor(y / size);
          const n1 = hash2(ix, iy, seed);
          if (monochrome) {
            const delta = (n1 - 0.5) * 2 * amount;
            data[index] = clamp(data[index] + delta, 0, 255);
            data[index + 1] = clamp(data[index + 1] + delta, 0, 255);
            data[index + 2] = clamp(data[index + 2] + delta, 0, 255);
          } else {
            data[index] = clamp(data[index] + (n1 - 0.5) * 2 * amount, 0, 255);
            data[index + 1] = clamp(data[index + 1] + (hash2(ix, iy, seed + 17) - 0.5) * 2 * amount, 0, 255);
            data[index + 2] = clamp(data[index + 2] + (hash2(ix, iy, seed + 31) - 0.5) * 2 * amount, 0, 255);
          }
        }
      }
      ctx.putImageData(image, 0, 0);
    }
  },

  /* ----------------------------------- Time ------------------------------- */
  {
    id: "echo",
    name: "Echo",
    category: "Time",
    blurb: "Repeats the layer as a fading, time-driven trail of offset copies.",
    params: [
      param("echoes", "Echoes", 1, 8, 1, 4),
      param("delay", "Echo Delay", 0, 2, 0.05, 0.35, "s"),
      param("offset", "Trail Offset", 0, 100, 1, 26, "px"),
      param("opacity", "Opacity", 0, 1, 0.01, 0.45)
    ],
    apply(ctx, params, env) {
      const source = copyLayer(ctx);
      const echoes = Math.round(clamp(num(params, "echoes", 4), 1, 8));
      const delay = num(params, "delay", 0.35);
      const offset = num(params, "offset", 26);
      const opacity = clamp(num(params, "opacity", 0.45), 0, 1);
      ctx.save();
      ctx.globalCompositeOperation = "source-over";
      for (let i = echoes; i >= 1; i -= 1) {
        const fraction = i / echoes;
        const angle = env.time * (1.2 + delay) + i * 0.65;
        const distance = offset * delay * i * 1.6;
        ctx.globalAlpha = clamp(opacity * fraction * 0.45, 0, 1);
        ctx.drawImage(source.canvas, Math.cos(angle) * distance, Math.sin(angle) * distance * 0.55);
      }
      ctx.restore();
    }
  },
  {
    id: "posterize-time",
    name: "Posterize Time",
    category: "Time",
    blurb: "Holds frames at a lower update rate for stop-motion-style stutter.",
    params: [param("frame-rate", "Frame Rate", 1, 60, 1, 8, "fps")],
    apply(ctx, params, env) {
      const rate = clamp(num(params, "frame-rate", 8), 1, 60);
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const bucket = Math.floor(env.time * rate);
      let cache = POSTERIZE_CACHE.get(ctx.canvas);
      if (!cache) {
        cache = new Map<number, PosterizeFrame>();
        POSTERIZE_CACHE.set(ctx.canvas, cache);
      }
      const cached = cache.get(env.seed);
      if (cached && cached.bucket === bucket && cached.width === width && cached.height === height) {
        ctx.putImageData(cached.image, 0, 0);
        return;
      }
      const image = ctx.getImageData(0, 0, width, height);
      cache.set(env.seed, { bucket, width, height, image });
    }
  },
  {
    id: "time-displacement",
    name: "Time Displacement",
    category: "Time",
    blurb: "Shifts pixels through a flowing temporal field driven by the timeline.",
    params: [
      param("amount", "Amount", 0, 40, 0.5, 10, "px"),
      param("scale", "Scale", 10, 200, 1, 60),
      param("speed", "Speed", 0, 5, 0.05, 1.5, "×")
    ],
    apply(ctx, params, env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const amount = num(params, "amount", 10);
      const scale = Math.max(1, num(params, "scale", 60));
      const t = env.time * num(params, "speed", 1.5);
      const rowA = new Float32Array(height);
      const rowS = new Float32Array(height);
      const rowC = new Float32Array(height);
      const rowB = new Float32Array(height);
      for (let y = 0; y < height; y += 1) {
        const ny = (y + 0.5) / scale;
        rowA[y] = Math.sin(ny * 3.1 + t);
        rowS[y] = Math.sin(ny * 1.7);
        rowC[y] = Math.cos(ny * 1.7);
        rowB[y] = 0.5 * Math.cos(ny * 1.9 + t * 1.3);
      }
      const columnA = new Float32Array(width);
      const columnS = new Float32Array(width);
      const columnC = new Float32Array(width);
      const columnB = new Float32Array(width);
      for (let x = 0; x < width; x += 1) {
        const nx = (x + 0.5) / scale;
        columnA[x] = 0.5 * Math.sin(nx * 2.3 - t * 1.7);
        columnS[x] = Math.sin(nx * 1.7 + t * 0.9);
        columnC[x] = Math.cos(nx * 1.7 + t * 0.9);
        columnB[x] = Math.cos(nx * 2.7 - t * 0.8);
      }
      warpImage(ctx, (x, y, out) => {
        const xi = x | 0;
        const yi = y | 0;
        const a = rowA[yi] + columnA[xi] + 0.3 * (columnS[xi] * rowC[yi] + columnC[xi] * rowS[yi]);
        const b = columnB[xi] + rowB[yi];
        out[0] = x + a * amount;
        out[1] = y + b * amount * 0.6;
      }, true);
    }
  },

  /* --------------------------------- Transition --------------------------- */
  {
    id: "linear-wipe",
    name: "Linear Wipe",
    category: "Transition",
    blurb: "Reveals or removes the layer along a feathered linear direction.",
    params: [
      param("progress", "Progress", 0, 100, 1, 45, "%"),
      param("angle", "Angle", -180, 180, 1, 0, "°"),
      param("feather", "Feather", 0, 100, 1, 12, "%")
    ],
    apply(ctx, params, _env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const angle = (num(params, "angle", 0) * Math.PI) / 180;
      const progress = clamp(num(params, "progress", 45) / 100, 0, 1);
      if (progress <= 0) {
        ctx.clearRect(0, 0, width, height);
        return;
      }
      if (progress >= 1) return;
      const feather = Math.max(0.0005, clamp(num(params, "feather", 12) / 100, 0, 1) * 0.5);
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      const span = Math.abs(width * dx) + Math.abs(height * dy);
      const cx = width / 2;
      const cy = height / 2;
      const gradient = ctx.createLinearGradient(
        cx - (dx * span) / 2,
        cy - (dy * span) / 2,
        cx + (dx * span) / 2,
        cy + (dy * span) / 2
      );
      const start = clamp(progress - feather, 0, 1);
      const end = clamp(progress + feather, 0, 1);
      gradient.addColorStop(0, "rgba(255,255,255,1)");
      gradient.addColorStop(start, "rgba(255,255,255,1)");
      gradient.addColorStop(end, "rgba(255,255,255,0)");
      gradient.addColorStop(1, "rgba(255,255,255,0)");
      ctx.save();
      ctx.globalCompositeOperation = "destination-in";
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  },
  {
    id: "radial-wipe",
    name: "Radial Wipe",
    category: "Transition",
    blurb: "Sweeps a feathered angular wedge around the center to reveal the layer.",
    params: [
      param("progress", "Progress", 0, 100, 1, 45, "%"),
      param("angle", "Start Angle", -180, 180, 1, -90, "°"),
      param("feather", "Feather", 0, 100, 1, 10, "%")
    ],
    apply(ctx, params, _env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const progress = clamp(num(params, "progress", 45) / 100, 0, 1);
      if (progress <= 0) {
        ctx.clearRect(0, 0, width, height);
        return;
      }
      if (progress >= 1) return;
      const cx = width / 2;
      const cy = height / 2;
      const start = (num(params, "angle", -90) * Math.PI) / 180;
      const feather = Math.max(0.0005, clamp(num(params, "feather", 10) / 100, 0, 1) * 0.6) / TAU;
      const gradient = ctx.createConicGradient(start, cx, cy);
      gradient.addColorStop(0, "rgba(255,255,255,1)");
      gradient.addColorStop(clamp(progress - feather, 0, 1), "rgba(255,255,255,1)");
      gradient.addColorStop(clamp(progress + feather, 0, 1), "rgba(255,255,255,0)");
      gradient.addColorStop(1, "rgba(255,255,255,0)");
      ctx.save();
      ctx.globalCompositeOperation = "destination-in";
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  },
  {
    id: "cross-fade",
    name: "Cross Fade",
    category: "Transition",
    blurb: "Dissolves toward a hue-shifted, brightness-graded alternate of the layer.",
    params: [
      param("mix", "Mix", 0, 1, 0.01, 0.55),
      param("hue", "Hue Shift", 0, 360, 1, 45, "°"),
      param("brightness", "Brightness", 0, 2, 0.01, 1.1, "×")
    ],
    apply(ctx, params, _env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const source = copyLayer(ctx);
      const alternate = makeLayer(width, height);
      alternate.ctx.filter = `hue-rotate(${num(params, "hue", 45)}deg) brightness(${Math.max(0, num(params, "brightness", 1.1))})`;
      alternate.ctx.drawImage(source.canvas, 0, 0);
      const first = ctx.getImageData(0, 0, width, height);
      const second = alternate.ctx.getImageData(0, 0, width, height);
      const output = ctx.createImageData(width, height);
      const mix = clamp(num(params, "mix", 0.55), 0, 1);
      for (let i = 0; i < first.data.length; i += 4) {
        output.data[i] = lerp(first.data[i], second.data[i], mix);
        output.data[i + 1] = lerp(first.data[i + 1], second.data[i + 1], mix);
        output.data[i + 2] = lerp(first.data[i + 2], second.data[i + 2], mix);
        output.data[i + 3] = lerp(first.data[i + 3], second.data[i + 3], mix);
      }
      ctx.putImageData(output, 0, 0);
    }
  },
  {
    id: "iris-wipe",
    name: "Iris Wipe",
    category: "Transition",
    blurb: "Opens a feathered circular hole from any center point to reveal the layer.",
    params: [
      param("progress", "Progress", 0, 100, 1, 55, "%"),
      param("centerX", "Center X", 0, 100, 1, 50, "%"),
      param("centerY", "Center Y", 0, 100, 1, 50, "%"),
      param("feather", "Feather", 0, 100, 1, 12, "%")
    ],
    apply(ctx, params, _env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const progress = clamp(num(params, "progress", 55) / 100, 0, 1);
      if (progress <= 0) {
        ctx.clearRect(0, 0, width, height);
        return;
      }
      if (progress >= 1) return;
      const cx = (num(params, "centerX", 50) / 100) * width;
      const cy = (num(params, "centerY", 50) / 100) * height;
      const maxRadius = Math.hypot(Math.max(cx, width - cx), Math.max(cy, height - cy));
      const edge = progress * maxRadius;
      const softness = Math.max(0.5, clamp(num(params, "feather", 12) / 100, 0, 1) * maxRadius * 0.3);
      const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxRadius);
      gradient.addColorStop(0, "rgba(255,255,255,1)");
      gradient.addColorStop(clamp((edge - softness) / maxRadius, 0, 1), "rgba(255,255,255,1)");
      gradient.addColorStop(clamp((edge + softness) / maxRadius, 0, 1), "rgba(255,255,255,0)");
      gradient.addColorStop(1, "rgba(255,255,255,0)");
      ctx.save();
      ctx.globalCompositeOperation = "destination-in";
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  },
  {
    id: "block-dissolve",
    name: "Block Dissolve",
    category: "Transition",
    blurb: "Dissolves the layer in deterministic random blocks for a digital reveal.",
    params: [
      param("progress", "Progress", 0, 1, 0.01, 0.5),
      param("block", "Block Size", 4, 100, 1, 28, "px")
    ],
    apply(ctx, params, env) {
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const image = ctx.getImageData(0, 0, width, height);
      const data = image.data;
      const progress = clamp(num(params, "progress", 0.5), 0, 1);
      const block = Math.max(1, Math.round(num(params, "block", 28)));
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          const index = (y * width + x) * 4;
          if (data[index + 3] === 0) continue;
          if (hash2(Math.floor(x / block), Math.floor(y / block), env.seed) > progress) data[index + 3] = 0;
        }
      }
      ctx.putImageData(image, 0, 0);
    }
  }
];

/* -------------------------------------------------------------------------- */
/* Catalog lookups                                                            */
/* -------------------------------------------------------------------------- */

export const EFFECT_CATEGORY_ORDER: EffectCategory[] = [
  "Blur & Sharpen",
  "Color Correction",
  "Distortion",
  "Generate",
  "Keying",
  "Perspective",
  "Simulation",
  "Stylize",
  "Time",
  "Transition"
];

export const EFFECT_CATEGORIES: EffectCategory[] = EFFECT_CATEGORY_ORDER;

interface PosterizeFrame {
  bucket: number;
  width: number;
  height: number;
  image: ImageData;
}

const POSTERIZE_CACHE = new WeakMap<HTMLCanvasElement, Map<number, PosterizeFrame>>();

const EFFECT_INDEX = new Map<string, EffectDef>();
for (const effect of EFFECTS) EFFECT_INDEX.set(effect.id, effect);

/** Short aliases used by demo projects and older UI labels. */
const EFFECT_ALIASES: Record<string, string> = {
  blur: "gaussian-blur",
  wipe: "linear-wipe"
};
for (const [alias, target] of Object.entries(EFFECT_ALIASES)) {
  const effect = EFFECT_INDEX.get(target);
  if (effect) EFFECT_INDEX.set(alias, effect);
}

export function effectById(id: string): EffectDef | undefined {
  return EFFECT_INDEX.get(id);
}

export function defaultEffectParams(id: string): Record<string, number> {
  const effect = EFFECT_INDEX.get(id);
  if (!effect) return {};
  const values: Record<string, number> = {};
  for (const parameter of effect.params) values[parameter.key] = parameter.value;
  return values;
}
