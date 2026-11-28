/**
 * EffectCraft compositor.
 *
 * Renders a composition at a given time into an offscreen canvas: layer content
 * (text / shape / solid / footage / nested comp), per-layer effect stacks,
 * parenting, track mattes, blend modes, a simple 3D camera projection with
 * lights / depth-of-field / soft shadows, and adjustment layers.
 *
 * Everything is drawn with Canvas 2D. The renderer is deterministic so the same
 * time always produces the same pixels — important for scrubbing and e2e tests.
 */

import { defaultEffectParams, effectById } from "./effects";
import {
  BLEND_MODES,
  clamp,
  evaluateProp,
  isLayerVisible,
  type Composition,
  type Layer,
  type Project,
  type ShapeContent,
  type TextContent
} from "./project";

const RAD = Math.PI / 180;

const imageCache = new Map<string, HTMLImageElement>();

/** Register a decoded image so footage layers can paint it synchronously. */
export function registerImage(id: string, image: HTMLImageElement): void {
  imageCache.set(id, image);
}

interface Surface {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
}

const surfacePool: HTMLCanvasElement[] = [];
const MAX_POOL = 20;

function acquireSurface(width: number, height: number): Surface {
  const canvas = surfacePool.pop() ?? document.createElement("canvas");
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  ctx.filter = "none";
  ctx.clearRect(0, 0, width, height);
  return { canvas, ctx, width, height };
}

function releaseSurface(surface: Surface): void {
  if (surfacePool.length < MAX_POOL) surfacePool.push(surface.canvas);
}

export interface RenderOptions {
  scale?: number;
  time: number;
}

export interface RenderStats {
  ms: number;
  layers: number;
  effects: number;
  threeDLayers: number;
}

export interface RenderResult extends RenderStats {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  release: () => void;
}

interface Matrix2D {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface CameraView {
  eye: Vec3;
  focal: number;
  focus: number;
  aperture: number;
  yaw: number;
  pitch: number;
}

interface Projected {
  x: number;
  y: number;
  depth: number;
  k: number;
}

function multiplyMatrix(left: Matrix2D, right: Matrix2D): Matrix2D {
  return {
    a: left.a * right.a + left.c * right.b,
    b: left.b * right.a + left.d * right.b,
    c: left.a * right.c + left.c * right.d,
    d: left.b * right.c + left.d * right.d,
    e: left.a * right.e + left.c * right.f + left.e,
    f: left.b * right.e + left.d * right.f + left.f
  };
}

function layerLocalMatrix(layer: Layer, time: number): Matrix2D {
  const positionX = evaluateProp(layer.transform.positionX, time);
  const positionY = evaluateProp(layer.transform.positionY, time);
  const scaleX = evaluateProp(layer.transform.scaleX, time) / 100;
  const scaleY = evaluateProp(layer.transform.scaleY, time) / 100;
  const rotation = evaluateProp(layer.transform.rotation, time) * RAD;
  const anchorX = evaluateProp(layer.transform.anchorX, time);
  const anchorY = evaluateProp(layer.transform.anchorY, time);
  const cos = Math.cos(rotation);
  const sin = Math.sin(rotation);
  const a = scaleX * cos;
  const b = scaleX * sin;
  const c = -scaleY * sin;
  const d = scaleY * cos;
  return { a, b, c, d, e: positionX - (a * anchorX + c * anchorY), f: positionY - (b * anchorX + d * anchorY) };
}

function worldMatrix(comp: Composition, layer: Layer, time: number, guard = 0): Matrix2D {
  const local = layerLocalMatrix(layer, time);
  if (!layer.parent || guard > 12) return local;
  const parent = comp.layers.find(item => item.id === layer.parent);
  if (!parent) return local;
  return multiplyMatrix(worldMatrix(comp, parent, time, guard + 1), local);
}

function getCamera(comp: Composition, time: number): CameraView | null {
  const layer = comp.layers.find(
    item => item.kind === "camera" && item.enabled && isLayerVisible(item, time)
  );
  if (!layer || !layer.camera) return null;
  return {
    eye: {
      x: evaluateProp(layer.transform.positionX, time),
      y: evaluateProp(layer.transform.positionY, time),
      z: evaluateProp(layer.transform.z, time)
    },
    focal: Math.max(80, evaluateProp(layer.camera.zoom, time)),
    focus: evaluateProp(layer.camera.focus, time),
    aperture: evaluateProp(layer.camera.aperture, time),
    yaw: evaluateProp(layer.transform.rotationY, time),
    pitch: evaluateProp(layer.transform.rotationX, time)
  };
}

function projectPoint(point: Vec3, camera: CameraView): Projected | null {
  const yaw = camera.yaw * RAD;
  const pitch = camera.pitch * RAD;
  const dx = point.x - camera.eye.x;
  const dy = point.y - camera.eye.y;
  const dz = point.z - camera.eye.z;
  const x1 = dx * Math.cos(yaw) - dz * Math.sin(yaw);
  const z1 = dx * Math.sin(yaw) + dz * Math.cos(yaw);
  const y1 = dy * Math.cos(pitch) - z1 * Math.sin(pitch);
  const z2 = dy * Math.sin(pitch) + z1 * Math.cos(pitch);
  const depth = -z2;
  if (depth < 20) return null;
  const k = camera.focal / depth;
  return { x: x1 * k, y: y1 * k, depth, k };
}

interface RotatedBasis {
  ex: Vec3;
  ey: Vec3;
  normal: Vec3;
}

function rotatedBasis(rotationX: number, rotationY: number, rotationZ: number, scaleX: number, scaleY: number): RotatedBasis {
  const rx = rotationX * RAD;
  const ry = rotationY * RAD;
  const rz = rotationZ * RAD;
  const apply = (vector: Vec3): Vec3 => {
    let { x, y, z } = vector;
    const yx = y * Math.cos(rx) - z * Math.sin(rx);
    const zx = y * Math.sin(rx) + z * Math.cos(rx);
    y = yx;
    z = zx;
    const xy = x * Math.cos(ry) + z * Math.sin(ry);
    const zy = -x * Math.sin(ry) + z * Math.cos(ry);
    x = xy;
    z = zy;
    const xz = x * Math.cos(rz) - y * Math.sin(rz);
    const yz = x * Math.sin(rz) + y * Math.cos(rz);
    return { x: xz, y: yz, z };
  };
  return {
    ex: apply({ x: scaleX, y: 0, z: 0 }),
    ey: apply({ x: 0, y: scaleY, z: 0 }),
    normal: apply({ x: 0, y: 0, z: 1 })
  };
}

/* --------------------------------- content -------------------------------- */

function gradientFor(
  ctx: CanvasRenderingContext2D,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  colorA: string,
  colorB: string
): CanvasGradient {
  const gradient = ctx.createLinearGradient(fromX, fromY, toX, toY);
  gradient.addColorStop(0, colorA);
  gradient.addColorStop(1, colorB);
  return gradient;
}

function drawTextLayer(ctx: CanvasRenderingContext2D, content: TextContent): void {
  const lines = content.text.split("\n");
  const lineHeight = (content.size * content.leading) / 100;
  const totalHeight = lineHeight * lines.length;
  ctx.save();
  ctx.font = `${content.weight} ${content.size}px ${content.font}, Inter, "Segoe UI", sans-serif`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  const bounds = lines.map(line => {
    const chars = Array.from(line);
    let width = 0;
    for (const char of chars) width += ctx.measureText(char).width + content.tracking;
    return Math.max(0, width - (chars.length ? content.tracking : 0));
  });
  const blockWidth = Math.max(...bounds, 1);
  const fill = content.gradient
    ? gradientFor(ctx, -blockWidth / 2, -totalHeight / 2, blockWidth / 2, totalHeight / 2, content.color, content.colorB)
    : content.color;
  ctx.fillStyle = fill;
  lines.forEach((line, lineIndex) => {
    const chars = Array.from(line);
    let x = 0;
    if (content.align === "center") x = -bounds[lineIndex] / 2;
    else if (content.align === "right") x = -bounds[lineIndex];
    const y = -totalHeight / 2 + lineHeight * (lineIndex + 0.5);
    for (const char of chars) {
      ctx.fillText(char, x, y);
      x += ctx.measureText(char).width + content.tracking;
    }
  });
  ctx.restore();
}

function roundRectPath(ctx: CanvasRenderingContext2D, width: number, height: number, radius: number): void {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.roundRect(-width / 2, -height / 2, width, height, r);
}

function drawShapeLayer(ctx: CanvasRenderingContext2D, shape: ShapeContent): void {
  const { width, height, colorA, colorB, angle } = shape;
  const radians = (angle - 90) * RAD;
  const half = Math.max(width, height) / 2;
  const dx = Math.cos(radians) * half;
  const dy = Math.sin(radians) * half;
  const fill = gradientFor(ctx, -dx, -dy, dx, dy, colorA, colorB);
  ctx.save();
  if (shape.shape === "line") {
    ctx.strokeStyle = colorA;
    ctx.lineWidth = Math.max(1, shape.strokeWidth || 2);
    ctx.beginPath();
    ctx.moveTo(-width / 2, 0);
    ctx.lineTo(width / 2, 0);
    ctx.stroke();
    ctx.restore();
    return;
  }
  if (shape.stroke) {
    ctx.strokeStyle = fill;
    ctx.lineWidth = Math.max(0.5, shape.strokeWidth);
  } else {
    ctx.fillStyle = fill;
  }
  if (shape.shape === "rect") {
    roundRectPath(ctx, width, height, shape.radius);
  } else if (shape.shape === "ellipse") {
    ctx.beginPath();
    ctx.ellipse(0, 0, width / 2, height / 2, 0, 0, Math.PI * 2);
  } else {
    const points = Math.max(3, Math.round(shape.points));
    const outer = Math.min(width, height) / 2;
    const inner = outer * clamp(shape.innerRatio, 0.1, 0.95);
    ctx.beginPath();
    for (let index = 0; index < points * 2; index += 1) {
      const radius = index % 2 === 0 ? outer : inner;
      const theta = (index / (points * 2)) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(theta) * radius;
      const y = Math.sin(theta) * radius;
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }
  if (shape.stroke) ctx.stroke();
  else ctx.fill();
  ctx.restore();
}

function drawSolidLayer(ctx: CanvasRenderingContext2D, comp: Composition, colorA: string, colorB: string, angle: number): void {
  const radians = (angle - 90) * RAD;
  const half = Math.max(comp.width, comp.height) / 2;
  const dx = Math.cos(radians) * half;
  const dy = Math.sin(radians) * half;
  ctx.save();
  ctx.fillStyle = gradientFor(ctx, -dx, -dy, dx, dy, colorA, colorB);
  ctx.fillRect(-comp.width / 2, -comp.height / 2, comp.width, comp.height);
  ctx.restore();
}

function hash(seed: number): number {
  const value = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return value - Math.floor(value);
}

function drawFootage(ctx: CanvasRenderingContext2D, comp: Composition, preset: string, time: number): void {
  const width = comp.width;
  const height = comp.height;
  ctx.save();
  ctx.beginPath();
  ctx.rect(-width / 2, -height / 2, width, height);
  ctx.clip();
  if (preset === "skyline") {
    const sky = ctx.createLinearGradient(0, -height / 2, 0, height / 2);
    sky.addColorStop(0, "#111a33");
    sky.addColorStop(0.65, "#2b3f66");
    sky.addColorStop(1, "#080a14");
    ctx.fillStyle = sky;
    ctx.fillRect(-width / 2, -height / 2, width, height);
    for (let index = 0; index < 26; index += 1) {
      const w = 40 + hash(index * 3.1) * 130;
      const h = 120 + hash(index * 7.7) * (height * 0.5);
      const x = -width / 2 + hash(index * 5.3) * width;
      ctx.fillStyle = index % 3 === 0 ? "#0a0d18" : "#121728";
      ctx.fillRect(x, height / 2 - h, w, h);
      ctx.fillStyle = "rgba(255, 210, 140, 0.6)";
      for (let row = 0; row < h / 26; row += 1) {
        for (let col = 0; col < w / 18; col += 1) {
          if (hash(index * 100 + row * 13 + col * 7) > 0.68) {
            ctx.fillRect(x + 6 + col * 18, height / 2 - h + 8 + row * 26, 4, 6);
          }
        }
      }
    }
  } else if (preset === "sunset") {
    const sky = ctx.createLinearGradient(0, -height / 2, 0, height / 2);
    sky.addColorStop(0, "#2a1436");
    sky.addColorStop(0.45, "#c04b54");
    sky.addColorStop(0.62, "#ffb469");
    sky.addColorStop(0.63, "#5c2a3e");
    sky.addColorStop(1, "#170d1e");
    ctx.fillStyle = sky;
    ctx.fillRect(-width / 2, -height / 2, width, height);
    const sunY = height * 0.02 + Math.sin(time * 0.1) * 6;
    const sun = ctx.createRadialGradient(0, sunY, 4, 0, sunY, 190);
    sun.addColorStop(0, "rgba(255,240,190,0.95)");
    sun.addColorStop(0.35, "rgba(255,180,110,0.65)");
    sun.addColorStop(1, "rgba(255,120,80,0)");
    ctx.fillStyle = sun;
    ctx.fillRect(-width / 2, -height / 2, width, height);
    ctx.strokeStyle = "rgba(255,190,140,0.18)";
    for (let line = 0; line < 18; line += 1) {
      const offset = (line * 26 + time * 24) % (height * 0.4);
      ctx.beginPath();
      ctx.moveTo(-width / 2, height * 0.12 + offset);
      ctx.lineTo(width / 2, height * 0.12 + offset);
      ctx.stroke();
    }
  } else if (preset === "bokeh") {
    const bg = ctx.createLinearGradient(0, -height / 2, 0, height / 2);
    bg.addColorStop(0, "#0a0c1c");
    bg.addColorStop(1, "#120818");
    ctx.fillStyle = bg;
    ctx.fillRect(-width / 2, -height / 2, width, height);
    for (let index = 0; index < 46; index += 1) {
      const x = -width / 2 + hash(index * 2.7) * width;
      const y = -height / 2 + hash(index * 9.3) * height;
      const radius = 10 + hash(index * 4.1) * 90;
      const drift = Math.sin(time * 0.4 + index) * 14;
      const glow = ctx.createRadialGradient(x + drift, y, 1, x + drift, y, radius);
      const palette = ["255,150,190", "150,130,255", "120,220,255", "255,200,140"];
      const color = palette[index % palette.length];
      glow.addColorStop(0, `rgba(${color},0.35)`);
      glow.addColorStop(0.55, `rgba(${color},0.12)`);
      glow.addColorStop(1, `rgba(${color},0)`);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x + drift, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (preset === "paper") {
    ctx.fillStyle = "#d9cfb8";
    ctx.fillRect(-width / 2, -height / 2, width, height);
    for (let index = 0; index < 3200; index += 1) {
      const x = -width / 2 + hash(index * 1.7) * width;
      const y = -height / 2 + hash(index * 3.9) * height;
      ctx.fillStyle = hash(index) > 0.5 ? "rgba(96,80,52,0.06)" : "rgba(255,255,255,0.08)";
      ctx.fillRect(x, y, 2, 2);
    }
  } else if (preset === "grid") {
    ctx.fillStyle = "#0b0a16";
    ctx.fillRect(-width / 2, -height / 2, width, height);
    ctx.strokeStyle = "rgba(139,108,255,0.35)";
    ctx.lineWidth = 1;
    for (let x = -width / 2; x <= width / 2; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x, -height / 2);
      ctx.lineTo(x, height / 2);
      ctx.stroke();
    }
    for (let y = -height / 2; y <= height / 2; y += 60) {
      ctx.beginPath();
      ctx.moveTo(-width / 2, y);
      ctx.lineTo(width / 2, y);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = "#141220";
    ctx.fillRect(-width / 2, -height / 2, width, height);
    const image = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
    for (let index = 0; index < image.data.length; index += 4) {
      const noise = hash(index * 0.17 + Math.floor(time * 30)) * 255;
      image.data[index] = noise;
      image.data[index + 1] = noise;
      image.data[index + 2] = noise;
      image.data[index + 3] = Math.max(image.data[index + 3], noise * 0.35);
    }
    ctx.putImageData(image, 0, 0);
  }
  ctx.restore();
}

/* --------------------------------- effects -------------------------------- */

function runEffectStack(
  ctx: CanvasRenderingContext2D,
  effects: Layer["effects"],
  env: { width: number; height: number; time: number; seed: number }
): number {
  let count = 0;
  for (let index = 0; index < effects.length; index += 1) {
    const effect = effects[index];
    if (!effect.enabled) continue;
    const def = effectById(effect.effectId);
    if (!def) continue;
    const params = { ...defaultEffectParams(effect.effectId), ...effect.params };
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    def.apply(ctx, params, { width: env.width, height: env.height, time: env.time, seed: env.seed + index * 97 });
    ctx.restore();
    count += 1;
  }
  return count;
}

/* -------------------------------- surfaces -------------------------------- */

interface SurfaceResult {
  surface: Surface;
  effects: number;
}

function renderLayerSurface(
  project: Project,
  comp: Composition,
  layer: Layer,
  time: number,
  scale: number
): SurfaceResult {
  const width = Math.max(1, Math.round(comp.width * scale));
  const height = Math.max(1, Math.round(comp.height * scale));
  const surface = acquireSurface(width, height);
  const ctx = surface.ctx;
  ctx.save();
  ctx.scale(scale, scale);
  ctx.translate(comp.width / 2, comp.height / 2);

  if (layer.kind === "text" && layer.text) {
    drawTextLayer(ctx, layer.text);
  } else if (layer.kind === "shape" && layer.shape) {
    drawShapeLayer(ctx, layer.shape);
  } else if (layer.kind === "solid" && layer.solid) {
    drawSolidLayer(ctx, comp, layer.solid.colorA, layer.solid.colorB, layer.solid.angle);
  } else if (layer.kind === "footage") {
    const imported = layer.image ? imageCache.get(layer.image) : undefined;
    if (imported) {
      const ratio = Math.min(comp.width / imported.naturalWidth, comp.height / imported.naturalHeight);
      const drawWidth = imported.naturalWidth * ratio;
      const drawHeight = imported.naturalHeight * ratio;
      ctx.drawImage(imported, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
    } else if (layer.footage) {
      drawFootage(ctx, comp, layer.footage, time);
    }
  } else if (layer.kind === "comp" && layer.compId) {
    const source = project.comps.find(item => item.id === layer.compId);
    if (source) {
      const nested = renderComposition(project, source, time, scale);
      ctx.drawImage(nested.canvas, -source.width / 2, -source.height / 2, source.width, source.height);
      nested.release();
    }
  }
  ctx.restore();

  const env = { width, height, time, seed: layer.id.length * 41 };
  const effects = runEffectStack(surface.ctx, layer.effects, env);
  return { surface, effects };
}

function applyMatte(
  target: Surface,
  matteSource: Surface,
  mode: Layer["matte"]
): void {
  if (mode === "none") return;
  const ctx = target.ctx;
  if (mode === "alpha" || mode === "alpha-inverted") {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = mode === "alpha" ? "destination-in" : "destination-out";
    ctx.drawImage(matteSource.canvas, 0, 0);
    ctx.restore();
    return;
  }
  const mask = acquireSurface(target.width, target.height);
  mask.ctx.drawImage(matteSource.canvas, 0, 0);
  const image = mask.ctx.getImageData(0, 0, mask.width, mask.height);
  const data = image.data;
  for (let index = 0; index < data.length; index += 4) {
    const luminance = (data[index] * 0.2126 + data[index + 1] * 0.7152 + data[index + 2] * 0.0722) / 255;
    const alpha = (data[index + 3] / 255) * luminance;
    data[index] = 255;
    data[index + 1] = 255;
    data[index + 2] = 255;
    data[index + 3] = Math.round((mode === "luma" ? alpha : 1 - alpha) * 255);
  }
  mask.ctx.putImageData(image, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(mask.canvas, 0, 0);
  ctx.restore();
  releaseSurface(mask);
}

/* -------------------------------- lighting -------------------------------- */

interface LightInfo {
  position: Vec3;
  intensity: number;
  color: string;
  shadow: boolean;
}

function collectLights(comp: Composition, time: number): LightInfo[] {
  return comp.layers
    .filter(layer => layer.kind === "light" && layer.enabled && isLayerVisible(layer, time) && layer.light)
    .map(layer => ({
      position: {
        x: evaluateProp(layer.transform.positionX, time),
        y: evaluateProp(layer.transform.positionY, time),
        z: evaluateProp(layer.transform.z, time)
      },
      intensity: evaluateProp(layer.light!.intensity, time),
      color: layer.light!.color,
      shadow: layer.light!.shadow
    }));
}

function shadeFactor(lights: LightInfo[], position: Vec3, normal: Vec3): number {
  if (!lights.length) return 1;
  let shade = 0.42;
  for (const light of lights) {
    const dx = light.position.x - position.x;
    const dy = light.position.y - position.y;
    const dz = light.position.z - position.z;
    const length = Math.hypot(dx, dy, dz) || 1;
    const dot = (normal.x * dx + normal.y * dy + normal.z * dz) / length;
    shade += Math.max(0, dot) * (light.intensity / 100) * 0.8;
  }
  return clamp(shade, 0.32, 1.85);
}

/* --------------------------------- render --------------------------------- */

interface RenderPlanLayer {
  layer: Layer;
  index: number;
  matrix: Matrix2D;
  projected: Projected | null;
  ex: { x: number; y: number } | null;
  ey: { x: number; y: number } | null;
  depth: number;
  shade: number;
}

export function renderComposition(
  project: Project,
  comp: Composition,
  time: number,
  scale = 1
): RenderResult {
  const started = performance.now();
  const s = clamp(scale, 0.1, 2);
  const width = Math.max(1, Math.round(comp.width * s));
  const height = Math.max(1, Math.round(comp.height * s));
  const main = acquireSurface(width, height);
  const ctx = main.ctx;
  if (!comp.transparent) {
    ctx.fillStyle = comp.bg;
    ctx.fillRect(0, 0, width, height);
  }

  const camera = getCamera(comp, time);
  const lights = collectLights(comp, time);
  const hasSolo = comp.layers.some(layer => layer.solo);
  const visibleEntries = comp.layers
    .map((layer, index) => ({ layer, index }))
    .filter(({ layer }) => {
      if (!isLayerVisible(layer, time)) return false;
      if (layer.kind === "camera" || layer.kind === "light" || layer.kind === "null") return false;
      if (hasSolo && !layer.solo) return false;
      return true;
    });

  let renderedLayers = 0;
  let renderedEffects = 0;
  let threeDLayers = 0;

  const plans: RenderPlanLayer[] = visibleEntries.map(({ layer, index }) => {
    const z = evaluateProp(layer.transform.z, time);
    let projected: Projected | null = null;
    let ex: { x: number; y: number } | null = null;
    let ey: { x: number; y: number } | null = null;
    let depth = z;
    let shade = 1;
    if (layer.threeD && camera) {
      const basis = rotatedBasis(
        evaluateProp(layer.transform.rotationX, time),
        evaluateProp(layer.transform.rotationY, time),
        evaluateProp(layer.transform.rotation, time),
        evaluateProp(layer.transform.scaleX, time) / 100,
        evaluateProp(layer.transform.scaleY, time) / 100
      );
      const position: Vec3 = {
        x: evaluateProp(layer.transform.positionX, time),
        y: evaluateProp(layer.transform.positionY, time),
        z
      };
      const origin = projectPoint(position, camera);
      const exPoint = projectPoint(
        { x: position.x + basis.ex.x, y: position.y + basis.ex.y, z: position.z + basis.ex.z },
        camera
      );
      const eyPoint = projectPoint(
        { x: position.x + basis.ey.x, y: position.y + basis.ey.y, z: position.z + basis.ey.z },
        camera
      );
      if (origin && exPoint && eyPoint) {
        projected = origin;
        ex = { x: exPoint.x - origin.x, y: exPoint.y - origin.y };
        ey = { x: eyPoint.x - origin.x, y: eyPoint.y - origin.y };
        depth = origin.depth;
        shade = shadeFactor(lights, position, basis.normal);
      }
    }
    return {
      layer,
      index,
      matrix: worldMatrix(comp, layer, time),
      projected,
      ex,
      ey,
      depth,
      shade
    };
  });

  const consumed = new Set<string>();
  for (const plan of plans) {
    if (plan.layer.matte === "none") continue;
    const source = plans.find(item => item.index === plan.index - 1);
    if (source) consumed.add(source.layer.id);
  }

  const drawShadow = (plan: RenderPlanLayer) => {
    if (!comp.shadows || !camera || !plan.projected) return;
    if (!plan.layer.threeD || plan.layer.kind === "adjustment") return;
    if (plan.layer.name.toLowerCase().includes("floor")) return;
    const position: Vec3 = {
      x: evaluateProp(plan.layer.transform.positionX, time),
      y: evaluateProp(plan.layer.transform.positionY, time) + comp.height * 0.34,
      z: evaluateProp(plan.layer.transform.z, time) - 120
    };
    if (plan.layer.kind !== "shape" || !plan.layer.shape) return;
    if (plan.layer.shape.width > 1200 || plan.layer.shape.height > 900) return;
    if (!lights.some(light => light.shadow)) return;
    const projected = projectPoint(position, camera);
    if (!projected) return;
    const radius = Math.min(comp.width, comp.height) * 0.26 * projected.k * s;
    const centerX = (comp.width / 2 + projected.x) * s;
    const centerY = (comp.height / 2 + projected.y) * s;
    const gradient = ctx.createRadialGradient(centerX, centerY, 1, centerX, centerY, radius);
    gradient.addColorStop(0, "rgba(0,0,0,0.52)");
    gradient.addColorStop(0.6, "rgba(0,0,0,0.22)");
    gradient.addColorStop(1, "rgba(0,0,0,0)");
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.ellipse(centerX, centerY, radius, radius * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const composite2D = (plan: RenderPlanLayer) => {
    const layer = plan.layer;
    if (consumed.has(layer.id)) return;

    if (layer.kind === "adjustment") {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      renderedEffects += runEffectStack(ctx, layer.effects, {
        width,
        height,
        time,
        seed: layer.id.length * 31
      });
      ctx.restore();
      return;
    }

    const { surface, effects } = renderLayerSurface(project, comp, layer, time, s);
    renderedEffects += effects;

    if (layer.matte !== "none") {
      const sourcePlan = plans.find(item => item.index === plan.index - 1);
      if (sourcePlan) {
        const matte = renderLayerSurface(project, comp, sourcePlan.layer, time, s);
        applyMatte(surface, matte.surface, layer.matte);
        renderedEffects += matte.effects;
        releaseSurface(matte.surface);
      }
    }

    const opacity = clamp(evaluateProp(layer.transform.opacity, time), 0, 100) / 100;
    const blend = blendOperation(layer.blend);
    const cx = comp.width / 2;
    const cy = comp.height / 2;
    ctx.save();
    ctx.scale(s, s);
    ctx.translate(cx, cy);
    ctx.transform(plan.matrix.a, plan.matrix.b, plan.matrix.c, plan.matrix.d, plan.matrix.e, plan.matrix.f);
    ctx.globalAlpha = opacity;
    ctx.globalCompositeOperation = blend;
    if (layer.motionBlur) {
      const blur = clamp(Math.abs(plan.matrix.b) + Math.abs(plan.matrix.c), 0, 8);
      ctx.filter = blur > 0.4 ? `blur(${blur * 0.35}px)` : "none";
    }
    ctx.drawImage(surface.canvas, -cx, -cy, comp.width, comp.height);
    ctx.restore();
    releaseSurface(surface);
    renderedLayers += 1;
  };

  const composite3D = (plan: RenderPlanLayer) => {
    const layer = plan.layer;
    if (consumed.has(layer.id) || !plan.projected || !plan.ex || !plan.ey) return;
    if (layer.kind === "adjustment") return;
    const { surface, effects } = renderLayerSurface(project, comp, layer, time, s);
    renderedEffects += effects;
    const opacity = clamp(evaluateProp(layer.transform.opacity, time), 0, 100) / 100;
    const cx = comp.width / 2;
    const cy = comp.height / 2;
    const anchorX = evaluateProp(layer.transform.anchorX, time);
    const anchorY = evaluateProp(layer.transform.anchorY, time);
    const focusBlur = camera
      ? clamp((camera.aperture / 100) * (Math.abs(plan.depth - camera.focus) / 90), 0, 14)
      : 0;
    ctx.save();
    ctx.scale(s, s);
    ctx.translate(cx, cy);
    ctx.transform(plan.ex.x, plan.ex.y, plan.ey.x, plan.ey.y, plan.projected.x, plan.projected.y);
    ctx.globalAlpha = opacity;
    ctx.globalCompositeOperation = blendOperation(layer.blend);
    const filterParts: string[] = [];
    if (plan.shade !== 1) filterParts.push(`brightness(${plan.shade.toFixed(3)})`);
    if (focusBlur > 0.4) filterParts.push(`blur(${focusBlur.toFixed(2)}px)`);
    ctx.filter = filterParts.length ? filterParts.join(" ") : "none";
    ctx.drawImage(surface.canvas, -cx - anchorX, -cy - anchorY, comp.width, comp.height);
    ctx.restore();
    releaseSurface(surface);
    renderedLayers += 1;
  };

  if (camera) {
    const twoD = plans.filter(plan => !plan.projected);
    for (let index = twoD.length - 1; index >= 0; index -= 1) composite2D(twoD[index]);
    const threeDPlans = plans
      .filter(plan => plan.projected)
      .sort((left, right) => right.depth - left.depth);
    for (const plan of threeDPlans) {
      drawShadow(plan);
      composite3D(plan);
      threeDLayers += 1;
    }
  } else {
    for (let index = plans.length - 1; index >= 0; index -= 1) composite2D(plans[index]);
  }

  const elapsed = performance.now() - started;
  let released = false;
  return {
    canvas: main.canvas,
    width,
    height,
    ms: elapsed,
    layers: renderedLayers,
    effects: renderedEffects,
    threeDLayers,
    release: () => {
      if (released) return;
      released = true;
      releaseSurface(main);
    }
  };
}

const BLEND_LOOKUP = new Map(BLEND_MODES.map(mode => [mode.id, mode.op]));

function blendOperation(id: string): GlobalCompositeOperation {
  return BLEND_LOOKUP.get(id) ?? "source-over";
}

/* --------------------------------- exports -------------------------------- */

export function renderFrameDataUrl(project: Project, comp: Composition, time: number, scale = 1): string {
  const result = renderComposition(project, comp, time, scale);
  const url = result.canvas.toDataURL("image/png");
  result.release();
  return url;
}

export function compThumbnail(project: Project, comp: Composition, width = 320): string {
  const scale = width / comp.width;
  const time = Math.min(comp.duration * 0.55, comp.duration - 0.05);
  const result = renderComposition(project, comp, time, scale);
  const url = result.canvas.toDataURL("image/png");
  result.release();
  return url;
}

/** Render a contact sheet of the timeline — used by the render queue. */
export function renderContactSheet(project: Project, comp: Composition, columns = 4, rows = 3, cellWidth = 480): string {
  const frames = columns * rows;
  const cellHeight = Math.round((cellWidth * comp.height) / comp.width);
  const sheet = document.createElement("canvas");
  sheet.width = cellWidth * columns;
  sheet.height = cellHeight * rows;
  const ctx = sheet.getContext("2d")!;
  ctx.fillStyle = "#05040c";
  ctx.fillRect(0, 0, sheet.width, sheet.height);
  for (let index = 0; index < frames; index += 1) {
    const time = (comp.duration * (index + 0.5)) / frames;
    const frame = renderComposition(project, comp, time, cellWidth / comp.width);
    const x = (index % columns) * cellWidth;
    const y = Math.floor(index / columns) * cellHeight;
    ctx.drawImage(frame.canvas, x, y, cellWidth, cellHeight);
    ctx.strokeStyle = "rgba(139,108,255,0.35)";
    ctx.strokeRect(x + 0.5, y + 0.5, cellWidth - 1, cellHeight - 1);
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fillRect(x + 8, y + cellHeight - 26, 84, 18);
    ctx.fillStyle = "#cbbdff";
    ctx.font = "11px Inter, sans-serif";
    ctx.fillText(`${time.toFixed(2)}s`, x + 14, y + cellHeight - 13);
    frame.release();
  }
  return sheet.toDataURL("image/png");
}

