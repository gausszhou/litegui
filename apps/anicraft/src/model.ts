/**
 * AniCraft 文档模型：场景 → 图层 → 关键帧 → 矢量元素，外加符号库与补间插值。
 *
 * 与 Flash 式的习惯一致：关键帧自带起始帧与长度（例如「Keyframe at 1 · 12 frames」），
 * 补间发生在当前关键帧与下一个关键帧之间；图层顺序自上而下，绘制时反向。
 */
import { easeAt, type EaseId } from "./easing";

export const DOC_VERSION = 1;

export type TweenKind = "none" | "classic" | "shape";
export type ElementKind = "ellipse" | "rect" | "star" | "path" | "text" | "symbol";
export type LayerMode = "normal" | "mask" | "guide" | "folder";
export type SymbolType = "graphic" | "movie-clip";
export type LoopMode = "loop" | "once" | "single";

export interface Vec2 {
  x: number;
  y: number;
}

export interface GradientStop {
  offset: number;
  color: string;
}

export interface Gradient {
  type: "linear" | "radial";
  /** 线性渐变方向（度，90 为自上而下） */
  angle: number;
  stops: GradientStop[];
}

export interface Element {
  id: string;
  kind: ElementKind;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  scaleX: number;
  scaleY: number;
  rotation: number;
  alpha: number;
  fill: string;
  stroke: string;
  strokeWidth: number;
  gradient: Gradient | null;
  /** 路径点（元素局部坐标，中心为 0,0） */
  points: Vec2[] | null;
  closed: boolean;
  symbolId: string | null;
  text: string;
  fontSize: number;
  fontFamily: string;
  loop: LoopMode;
  firstFrame: number;
}

export interface Keyframe {
  start: number;
  length: number;
  elements: Element[];
  label: string;
  tween: TweenKind;
  ease: EaseId;
  curve: number[];
}

export interface Layer {
  id: string;
  name: string;
  color: string;
  visible: boolean;
  locked: boolean;
  mode: LayerMode;
  keyframes: Keyframe[];
}

export interface SymbolDef {
  id: string;
  name: string;
  type: SymbolType;
  frames: number;
  layers: Layer[];
}

export interface Scene {
  id: string;
  name: string;
  layers: Layer[];
}

export interface Doc {
  name: string;
  width: number;
  height: number;
  fps: number;
  background: string;
  scenes: Scene[];
  activeScene: number;
  symbols: SymbolDef[];
}

export interface StagePoint {
  x: number;
  y: number;
}

export interface HitResult {
  layerId: string;
  keyframeStart: number;
  elementId: string;
  element: Element;
}

export const LAYER_COLORS = ["#a98bfa", "#f2d15c", "#f0a04a", "#8fcf68", "#7fc8f0", "#f28fae", "#c7c9d4"];

let idSeed = 0;
export function uid(prefix: string): string {
  idSeed += 1;
  return `${prefix}-${idSeed.toString(36)}`;
}

/* ------------------------------------------------------------------ 元素工厂 */

export function createElement(kind: ElementKind, overrides: Partial<Element> = {}): Element {
  return {
    id: uid(kind),
    kind,
    name: overrides.name ?? defaultElementName(kind),
    x: 0,
    y: 0,
    w: 100,
    h: 100,
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
    alpha: 1,
    fill: "#8a5ef9",
    stroke: "rgba(0,0,0,0)",
    strokeWidth: 2,
    gradient: null,
    points: null,
    closed: true,
    symbolId: null,
    text: "Text",
    fontSize: 48,
    fontFamily: '"Inter", "Segoe UI", sans-serif',
    loop: "loop",
    firstFrame: 1,
    ...overrides
  };
}

function defaultElementName(kind: ElementKind): string {
  switch (kind) {
    case "ellipse":
      return "Oval";
    case "rect":
      return "Rectangle";
    case "star":
      return "Star";
    case "path":
      return "Path";
    case "text":
      return "Text";
    case "symbol":
      return "Symbol";
  }
}

export function cloneElement(element: Element): Element {
  return {
    ...element,
    gradient: element.gradient
      ? { ...element.gradient, stops: element.gradient.stops.map(stop => ({ ...stop })) }
      : null,
    points: element.points ? element.points.map(point => ({ ...point })) : null
  };
}

export function cloneKeyframe(keyframe: Keyframe): Keyframe {
  return { ...keyframe, curve: [...keyframe.curve], elements: keyframe.elements.map(cloneElement) };
}

export function cloneLayer(layer: Layer): Layer {
  return { ...layer, keyframes: layer.keyframes.map(cloneKeyframe) };
}

export function cloneDoc(doc: Doc): Doc {
  return {
    ...doc,
    scenes: doc.scenes.map(scene => ({ ...scene, layers: scene.layers.map(cloneLayer) })),
    symbols: doc.symbols.map(symbol => ({ ...symbol, layers: symbol.layers.map(cloneLayer) }))
  };
}

export function createLayer(name: string, color = LAYER_COLORS[0], keyframes: Keyframe[] = []): Layer {
  return {
    id: uid("layer"),
    name,
    color,
    visible: true,
    locked: false,
    mode: "normal",
    keyframes
  };
}

export function createKeyframe(
  start: number,
  length: number,
  elements: Element[] = [],
  overrides: Partial<Keyframe> = {}
): Keyframe {
  return {
    start,
    length,
    elements,
    label: "",
    tween: "none",
    ease: "linear",
    curve: [0, 0, 1, 1],
    ...overrides
  };
}

/* ------------------------------------------------------------------ 查询与几何 */

export function activeScene(doc: Doc): Scene {
  return doc.scenes[Math.max(0, Math.min(doc.scenes.length - 1, doc.activeScene))];
}

export function symbolById(doc: Doc, id: string | null): SymbolDef | undefined {
  if (!id) return undefined;
  return doc.symbols.find(symbol => symbol.id === id);
}

export function layerById(doc: Doc, layerId: string): Layer | undefined {
  return activeScene(doc).layers.find(layer => layer.id === layerId);
}

export function keyframeEnd(keyframe: Keyframe): number {
  return keyframe.start + keyframe.length - 1;
}

export function layerEnd(layer: Layer): number {
  return layer.keyframes.reduce((end, keyframe) => Math.max(end, keyframeEnd(keyframe)), 0);
}

export function docDuration(doc: Doc): number {
  const scene = activeScene(doc);
  return Math.max(1, ...scene.layers.map(layerEnd));
}

/** 当前帧落在哪个关键帧范围内；超出图层长度返回 null。 */
export function keyframeAt(layer: Layer, frame: number): Keyframe | null {
  let found: Keyframe | null = null;
  for (const keyframe of layer.keyframes) {
    if (keyframe.start <= frame && frame <= keyframeEnd(keyframe)) found = keyframe;
  }
  return found;
}

export function keyframeStartingAt(layer: Layer, frame: number): Keyframe | null {
  return layer.keyframes.find(keyframe => keyframe.start === frame) ?? null;
}

export function nextKeyframe(layer: Layer, keyframe: Keyframe): Keyframe | null {
  let next: Keyframe | null = null;
  for (const candidate of layer.keyframes) {
    if (candidate.start > keyframe.start && (!next || candidate.start < next.start)) next = candidate;
  }
  return next;
}

export function sortedKeyframes(layer: Layer): Keyframe[] {
  return [...layer.keyframes].sort((a, b) => a.start - b.start);
}

/** 元素在图层局部坐标下的半宽半高。 */
export function localHalfExtents(element: Element): { hw: number; hh: number } {
  if (element.points && element.points.length > 0) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const point of element.points) {
      minX = Math.min(minX, point.x);
      minY = Math.min(minY, point.y);
      maxX = Math.max(maxX, point.x);
      maxY = Math.max(maxY, point.y);
    }
    return { hw: Math.max(1, (maxX - minX) / 2), hh: Math.max(1, (maxY - minY) / 2) };
  }
  return { hw: Math.max(1, element.w / 2), hh: Math.max(1, element.h / 2) };
}

export function elementCorners(element: Element): Vec2[] {
  const { hw, hh } = localHalfExtents(element);
  const radians = (element.rotation * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const points: Vec2[] = [];
  for (const [lx, ly] of [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh]
  ] as const) {
    const sx = lx * element.scaleX;
    const sy = ly * element.scaleY;
    points.push({ x: element.x + sx * cos - sy * sin, y: element.y + sx * sin + sy * cos });
  }
  return points;
}

export function stagePointToLocal(element: Element, point: Vec2): Vec2 {
  const dx = point.x - element.x;
  const dy = point.y - element.y;
  const radians = (-element.rotation * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const rx = dx * cos - dy * sin;
  const ry = dx * sin + dy * cos;
  return { x: rx / (element.scaleX || 1e-6), y: ry / (element.scaleY || 1e-6) };
}

export function localPointToStage(element: Element, point: Vec2): Vec2 {
  const radians = (element.rotation * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const sx = point.x * element.scaleX;
  const sy = point.y * element.scaleY;
  return { x: element.x + sx * cos - sy * sin, y: element.y + sx * sin + sy * cos };
}

/** Catmull-Rom 采样，把少量控制点变成平滑的山丘轮廓。 */
function smoothOpenPath(controls: Vec2[], samples = 12): Vec2[] {
  if (controls.length < 2) return [...controls];
  const points: Vec2[] = [];
  const padded = [controls[0], ...controls, controls[controls.length - 1]];
  for (let i = 1; i < padded.length - 2; i++) {
    const p0 = padded[i - 1];
    const p1 = padded[i];
    const p2 = padded[i + 1];
    const p3 = padded[i + 2];
    for (let step = 0; step < samples; step++) {
      const t = step / samples;
      const t2 = t * t;
      const t3 = t2 * t;
      const x =
        0.5 *
        (2 * p1.x +
          (-p0.x + p2.x) * t +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
      const y =
        0.5 *
        (2 * p1.y +
          (-p0.y + p2.y) * t +
          (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
          (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
      points.push({ x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) });
    }
  }
  points.push({ ...controls[controls.length - 1] });
  return points;
}

export function starPolygon(width: number, height: number, spikes = 5, innerRatio = 0.42): Vec2[] {
  const points: Vec2[] = [];
  const outerX = width / 2;
  const outerY = height / 2;
  for (let i = 0; i < spikes * 2; i++) {
    const angle = (Math.PI / spikes) * i - Math.PI / 2;
    const ratio = i % 2 === 0 ? 1 : innerRatio;
    points.push({ x: Math.cos(angle) * outerX * ratio, y: Math.sin(angle) * outerY * ratio });
  }
  return points;
}

export function pointInPolygon(point: Vec2, polygon: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;
    const intersect = yi > point.y !== yj > point.y && point.x < ((xj - xi) * (point.y - yi)) / (yj - yi || 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function distanceToSegment(point: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0) return Math.hypot(point.x - a.x, point.y - a.y);
  let t = ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(point.x - (a.x + t * dx), point.y - (a.y + t * dy));
}

export function elementContains(element: Element, stagePoint: Vec2): boolean {
  const local = stagePointToLocal(element, stagePoint);
  if (element.kind === "ellipse") {
    const hw = element.w / 2;
    const hh = element.h / 2;
    return (local.x * local.x) / (hw * hw) + (local.y * local.y) / (hh * hh) <= 1;
  }
  if (element.kind === "path" && element.points) {
    if (element.closed && pointInPolygon(local, element.points)) return true;
    const tolerance = Math.max(5, element.strokeWidth);
    for (let i = 1; i < element.points.length; i++) {
      if (distanceToSegment(local, element.points[i - 1], element.points[i]) <= tolerance) return true;
    }
    return false;
  }
  if (element.kind === "star") {
    return pointInPolygon(local, starPolygon(element.w, element.h));
  }
  return Math.abs(local.x) <= element.w / 2 && Math.abs(local.y) <= element.h / 2;
}

export interface ElementsAtFrame {
  layer: Layer;
  keyframe: Keyframe | null;
  elements: Element[];
}

/** 计算某图层在指定帧的元素：无补间时取关键帧原样，有补间时插值到下一关键帧。 */
export function resolvedElements(_doc: Doc, layer: Layer, frame: number): ElementsAtFrame {
  const keyframe = keyframeAt(layer, frame);
  if (!keyframe) return { layer, keyframe: null, elements: [] };
  const next = nextKeyframe(layer, keyframe);
  if (!next || keyframe.tween === "none" || keyframe.elements.length === 0) {
    return { layer, keyframe, elements: keyframe.elements.map(cloneElement) };
  }
  const span = Math.max(1, next.start - keyframe.start);
  const progress = Math.max(0, Math.min(1, (frame - keyframe.start) / span));
  const eased = easeAt(keyframe.ease, progress, keyframe.curve);
  const elements = keyframe.elements.map((element, index) => {
    const target = next.elements[index];
    if (!target) return cloneElement(element);
    return tweenElement(element, target, eased, keyframe.tween);
  });
  return { layer, keyframe, elements };
}

export function tweenElement(from: Element, to: Element, progress: number, kind: TweenKind): Element {
  const lerp = (a: number, b: number) => a + (b - a) * progress;
  const result = cloneElement(from);
  result.x = lerp(from.x, to.x);
  result.y = lerp(from.y, to.y);
  result.scaleX = lerp(from.scaleX, to.scaleX);
  result.scaleY = lerp(from.scaleY, to.scaleY);
  result.rotation = lerp(from.rotation, to.rotation);
  result.alpha = lerp(from.alpha, to.alpha);
  if (kind === "shape" && from.points && to.points && from.points.length === to.points.length) {
    result.points = from.points.map((point, index) => ({
      x: lerp(point.x, to.points![index].x),
      y: lerp(point.y, to.points![index].y)
    }));
  }
  return result;
}

/** 符号实例在指定帧对应的内部帧（处理 loop / once / single）。 */
export function symbolFrame(symbol: SymbolDef, element: Element, frame: number): number {
  const total = Math.max(1, symbol.frames);
  if (element.loop === "single") return Math.max(1, Math.min(total, element.firstFrame));
  const offset = Math.max(0, element.firstFrame - 1);
  if (element.loop === "once") return Math.max(1, Math.min(total, offset + frame));
  return ((((offset + frame - 1) % total) + total) % total) + 1;
}

/** 舞台自上而下的可见元素栈（顶层在前）。 */
export function stageStack(doc: Doc, frame: number): ElementsAtFrame[] {
  return activeScene(doc)
    .layers.filter(layer => layer.visible)
    .map(layer => resolvedElements(doc, layer, frame));
}

export function hitTest(doc: Doc, frame: number, point: Vec2): HitResult | null {
  for (const layer of activeScene(doc).layers) {
    if (!layer.visible || layer.locked) continue;
    const { keyframe, elements } = resolvedElements(doc, layer, frame);
    if (!keyframe) continue;
    for (let i = elements.length - 1; i >= 0; i--) {
      const element = elements[i];
      if (elementContains(element, point)) {
        return { layerId: layer.id, keyframeStart: keyframe.start, elementId: element.id, element };
      }
    }
  }
  return null;
}

export function findElement(
  doc: Doc,
  layerId: string,
  keyframeStart: number,
  elementId: string
): { layer: Layer; keyframe: Keyframe; element: Element } | null {
  const layer = layerById(doc, layerId);
  if (!layer) return null;
  const keyframe = layer.keyframes.find(candidate => candidate.start === keyframeStart);
  if (!keyframe) return null;
  const element = keyframe.elements.find(candidate => candidate.id === elementId);
  if (!element) return null;
  return { layer, keyframe, element };
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/* ------------------------------------------------------------------ 示例文档 */

function radialGradient(stops: GradientStop[]): Gradient {
  return { type: "radial", angle: 0, stops };
}

function linearGradient(angle: number, stops: GradientStop[]): Gradient {
  return { type: "linear", angle, stops };
}

function makeSymbol(id: string, name: string, type: SymbolType, frames: number, layers: Layer[]): SymbolDef {
  return { id, name, type, frames, layers };
}

const BALL_SYMBOL = "symbol-ball";
const STAR_SYMBOL = "symbol-star";

function ballSymbol(): SymbolDef {
  const body = createElement("ellipse", {
    name: "Ball body",
    x: 0,
    y: 0,
    w: 88,
    h: 88,
    fill: "#f5833f",
    gradient: radialGradient([
      { offset: 0, color: "#ffe4b0" },
      { offset: 0.28, color: "#ffb96e" },
      { offset: 0.62, color: "#f0763b" },
      { offset: 1, color: "#c8381d" }
    ]),
    stroke: "rgba(94,24,10,0.55)",
    strokeWidth: 1.4
  });
  const shade = createElement("ellipse", {
    name: "Ball shade",
    x: 6,
    y: 22,
    w: 62,
    h: 28,
    fill: "rgba(140,32,12,0.28)",
    alpha: 0.55,
    rotation: -8
  });
  const highlight = createElement("ellipse", {
    name: "Highlight",
    x: -18,
    y: -24,
    w: 26,
    h: 17,
    fill: "rgba(255,240,214,0.92)",
    rotation: -32,
    alpha: 0.85
  });
  const layer = createLayer("Layer 1", "#f0a04a", [createKeyframe(1, 1, [body, shade, highlight])]);
  return makeSymbol(BALL_SYMBOL, "Ball", "graphic", 1, [layer]);
}

function starSymbol(): SymbolDef {
  const glow = createElement("ellipse", {
    name: "Glow",
    x: 0,
    y: 0,
    w: 148,
    h: 148,
    fill: "#fff2a8",
    gradient: radialGradient([
      { offset: 0, color: "rgba(255,242,168,0.32)" },
      { offset: 0.5, color: "rgba(255,226,120,0.1)" },
      { offset: 1, color: "rgba(255,214,90,0)" }
    ])
  });
  const star = createElement("star", {
    name: "Star",
    x: 0,
    y: 0,
    w: 100,
    h: 100,
    fill: "#f9de63",
    stroke: "#e8bf45",
    strokeWidth: 2,
    gradient: linearGradient(90, [
      { offset: 0, color: "#fffbd6" },
      { offset: 0.55, color: "#f9dc63" },
      { offset: 1, color: "#edc23c" }
    ])
  });
  const layer = createLayer("Layer 1", "#f2d15c", [createKeyframe(1, 25, [glow, star])]);
  return makeSymbol(STAR_SYMBOL, "Star", "graphic", 25, [layer]);
}

function symbolInstance(symbolId: string, name: string, x: number, y: number, width: number, height: number): Element {
  return createElement("symbol", {
    name,
    x,
    y,
    w: width,
    h: height,
    symbolId,
    loop: "loop",
    firstFrame: 1,
    fill: "#ffffff"
  });
}

function skyLayer(): Layer {
  const sky = createElement("rect", {
    name: "Sky gradient",
    x: 640,
    y: 360,
    w: 1280,
    h: 720,
    fill: "#25427b",
    gradient: linearGradient(90, [
      { offset: 0, color: "#25427b" },
      { offset: 0.22, color: "#455192" },
      { offset: 0.4, color: "#6262a8" },
      { offset: 0.56, color: "#8074c1" },
      { offset: 0.66, color: "#8b7ac9" },
      { offset: 0.74, color: "#9f84bb" },
      { offset: 0.82, color: "#b08fbc" }
    ]),
    stroke: "rgba(0,0,0,0)"
  });
  return createLayer("Sky", "#a98bfa", [createKeyframe(1, 48, [sky])]);
}

function hillsLayer(): Layer {
  const back = createElement("path", {
    name: "Back hill",
    x: 640,
    y: 360,
    w: 1280,
    h: 720,
    fill: "#508f6a",
    points: [
      ...smoothOpenPath([
        { x: -640, y: 172 },
        { x: -430, y: 118 },
        { x: -150, y: 145 },
        { x: 120, y: 178 },
        { x: 380, y: 152 },
        { x: 640, y: 112 }
      ]),
      { x: 640, y: 360 },
      { x: -640, y: 360 }
    ],
    closed: true,
    stroke: "rgba(0,0,0,0)"
  });
  const mid = createElement("path", {
    name: "Mid hill",
    x: 640,
    y: 360,
    w: 1280,
    h: 720,
    fill: "#3e7a58",
    points: [
      ...smoothOpenPath([
        { x: -640, y: 352 },
        { x: -320, y: 332 },
        { x: -20, y: 288 },
        { x: 220, y: 248 },
        { x: 440, y: 214 },
        { x: 640, y: 192 }
      ]),
      { x: 640, y: 360 },
      { x: -640, y: 360 }
    ],
    closed: true,
    stroke: "rgba(0,0,0,0)"
  });
  const ground = createElement("path", {
    name: "Foreground",
    x: 640,
    y: 360,
    w: 1280,
    h: 720,
    fill: "#2f6147",
    points: [
      ...smoothOpenPath([
        { x: -640, y: 302 },
        { x: -280, y: 328 },
        { x: 120, y: 344 },
        { x: 640, y: 298 }
      ]),
      { x: 640, y: 360 },
      { x: -640, y: 360 }
    ],
    closed: true,
    stroke: "rgba(0,0,0,0)"
  });
  return createLayer("Hills", "#8fcf68", [createKeyframe(1, 41, [back, mid, ground])]);
}

function sunLayer(): Layer {
  const glow = createElement("ellipse", {
    name: "Sun glow",
    x: 1036,
    y: 140,
    w: 300,
    h: 300,
    fill: "#ffd470",
    gradient: radialGradient([
      { offset: 0, color: "rgba(255,216,140,0.34)" },
      { offset: 0.45, color: "rgba(255,200,110,0.13)" },
      { offset: 1, color: "rgba(255,186,92,0)" }
    ])
  });
  const sun = createElement("ellipse", {
    name: "Sun",
    x: 1036,
    y: 140,
    w: 176,
    h: 176,
    fill: "#ffcf70",
    gradient: radialGradient([
      { offset: 0, color: "#fffbe0" },
      { offset: 0.3, color: "#fff2b4" },
      { offset: 0.58, color: "#ffd773" },
      { offset: 0.82, color: "#fbae43" },
      { offset: 1, color: "#f59a33" }
    ]),
    stroke: "rgba(0,0,0,0)"
  });
  return createLayer("Sun", "#f0a04a", [createKeyframe(1, 44, [glow, sun])]);
}

function starLayer(): Layer {
  const instance = symbolInstance(STAR_SYMBOL, "Star instance", 640, 110, 100, 100);
  instance.scaleX = 0.9;
  instance.scaleY = 0.9;
  instance.rotation = -4;
  const second = cloneElement(instance);
  second.scaleX = 0.95;
  second.scaleY = 0.95;
  second.rotation = 10;
  return createLayer("Star", "#f2d15c", [
    createKeyframe(1, 25, [instance], { tween: "classic", ease: "out-quad" }),
    createKeyframe(26, 20, [second], { tween: "classic", ease: "in-out-quad" })
  ]);
}

function ballLayer(): Layer {
  const makeBall = (x: number, y: number, sx = 1, sy = 1) => {
    const instance = symbolInstance(BALL_SYMBOL, "Ball instance", x, y, 88, 88);
    instance.scaleX = sx;
    instance.scaleY = sy;
    return instance;
  };
  return createLayer("Ball", "#c7c9d4", [
    createKeyframe(1, 12, [makeBall(200, 250)], { tween: "classic", ease: "in-quad" }),
    createKeyframe(13, 12, [makeBall(420, 505, 1.2, 0.8)], { tween: "classic", ease: "out-quad" }),
    createKeyframe(25, 12, [makeBall(660, 200)], { tween: "classic", ease: "in-quad" }),
    createKeyframe(37, 11, [makeBall(880, 505, 1.2, 0.8)], { tween: "classic", ease: "out-quad" }),
    createKeyframe(48, 1, [makeBall(1050, 320)])
  ]);
}

export function createSampleDoc(): Doc {
  const scene: Scene = {
    id: "scene-1",
    name: "Scene 1",
    layers: [ballLayer(), starLayer(), sunLayer(), hillsLayer(), skyLayer()]
  };
  return {
    name: "Sample animation",
    width: 1280,
    height: 720,
    fps: 24,
    background: "#ffffff",
    scenes: [scene],
    activeScene: 0,
    symbols: [ballSymbol(), starSymbol()]
  };
}

export function createEmptyDoc(): Doc {
  const layer = createLayer("Layer 1", "#a98bfa", [createKeyframe(1, 1, [])]);
  return {
    name: "Untitled",
    width: 1280,
    height: 720,
    fps: 24,
    background: "#ffffff",
    scenes: [{ id: "scene-1", name: "Scene 1", layers: [layer] }],
    activeScene: 0,
    symbols: [ballSymbol(), starSymbol()]
  };
}

/* ------------------------------------------------------------------ 序列化 */

interface SerializedDoc {
  format: "anicraft";
  version: number;
  doc: Doc;
}

export function serializeDoc(doc: Doc): string {
  const payload: SerializedDoc = { format: "anicraft", version: DOC_VERSION, doc };
  return JSON.stringify(payload, null, 2);
}

export function parseDoc(text: string): Doc {
  const data = JSON.parse(text) as Partial<SerializedDoc> & { doc?: Doc };
  if (data.format !== "anicraft" || !data.doc || !Array.isArray(data.doc.scenes)) {
    throw new Error("Not an AniCraft document");
  }
  return data.doc;
}
