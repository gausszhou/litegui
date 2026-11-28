/**
 * EffectCraft project model.
 *
 * A composition is an ordered list of layers (top-most first, like After Effects),
 * each layer carrying transform properties, optional keyframes/expressions,
 * content (text / shape / solid / footage / nested comp / camera / light) and
 * an effect stack. Interpolation helpers and the sample project live here so the
 * renderer and the UI share one source of truth.
 */

export const FPS = 30;

export type Interp = "linear" | "bezier" | "ease-in" | "ease-out" | "ease" | "hold";

export type TransformKey =
  | "positionX"
  | "positionY"
  | "scaleX"
  | "scaleY"
  | "rotation"
  | "rotationX"
  | "rotationY"
  | "z"
  | "opacity"
  | "anchorX"
  | "anchorY";

export interface Keyframe {
  id: string;
  time: number;
  value: number;
  interp: Interp;
}

export interface Prop {
  value: number;
  keys: Keyframe[];
  expression: string;
  expressionOn: boolean;
}

export type LayerKind =
  | "text"
  | "shape"
  | "solid"
  | "footage"
  | "comp"
  | "null"
  | "adjustment"
  | "camera"
  | "light";

export type FootagePreset = "skyline" | "sunset" | "bokeh" | "paper" | "grid" | "noise";

export interface TextContent {
  text: string;
  font: string;
  size: number;
  weight: number;
  color: string;
  colorB: string;
  gradient: boolean;
  tracking: number;
  leading: number;
  align: "left" | "center" | "right";
}

export interface ShapeContent {
  shape: "rect" | "ellipse" | "star" | "line";
  width: number;
  height: number;
  radius: number;
  points: number;
  innerRatio: number;
  colorA: string;
  colorB: string;
  angle: number;
  stroke: boolean;
  strokeWidth: number;
}

export interface SolidContent {
  colorA: string;
  colorB: string;
  angle: number;
}

export interface CameraContent {
  zoom: Prop;
  focus: Prop;
  aperture: Prop;
}

export interface LightContent {
  type: "spot" | "point" | "parallel";
  color: string;
  intensity: Prop;
  shadow: boolean;
}

export interface LayerEffect {
  id: string;
  effectId: string;
  enabled: boolean;
  params: Record<string, number>;
}

export interface Layer {
  id: string;
  name: string;
  kind: LayerKind;
  color: string;
  start: number;
  duration: number;
  parent: string | null;
  blend: string;
  matte: MatteId;
  threeD: boolean;
  motionBlur: boolean;
  enabled: boolean;
  locked: boolean;
  solo: boolean;
  transform: Record<TransformKey, Prop>;
  text?: TextContent;
  shape?: ShapeContent;
  solid?: SolidContent;
  footage?: FootagePreset;
  compId?: string;
  /** data URL for imported still footage (optional) */
  image?: string;
  camera?: CameraContent;
  light?: LightContent;
  effects: LayerEffect[];
}

export type MatteId = "none" | "alpha" | "alpha-inverted" | "luma" | "luma-inverted";

export interface Composition {
  id: string;
  name: string;
  width: number;
  height: number;
  duration: number;
  fps: number;
  bg: string;
  transparent: boolean;
  shadows: boolean;
  layers: Layer[];
}

export interface Project {
  name: string;
  comps: Composition[];
}

export interface BlendMode {
  id: string;
  label: string;
  op: GlobalCompositeOperation;
}

export const BLEND_MODES: BlendMode[] = [
  { id: "normal", label: "Normal", op: "source-over" },
  { id: "dissolve", label: "Dissolve", op: "source-over" },
  { id: "dancing-dissolve", label: "Dancing Dissolve", op: "source-over" },
  { id: "darken", label: "Darken", op: "darken" },
  { id: "multiply", label: "Multiply", op: "multiply" },
  { id: "color-burn", label: "Color Burn", op: "color-burn" },
  { id: "linear-burn", label: "Linear Burn", op: "multiply" },
  { id: "darker-color", label: "Darker Color", op: "darken" },
  { id: "add", label: "Add", op: "lighter" },
  { id: "lighten", label: "Lighten", op: "lighten" },
  { id: "screen", label: "Screen", op: "screen" },
  { id: "color-dodge", label: "Color Dodge", op: "color-dodge" },
  { id: "linear-dodge", label: "Linear Dodge (Add)", op: "lighter" },
  { id: "lighter-color", label: "Lighter Color", op: "lighten" },
  { id: "overlay", label: "Overlay", op: "overlay" },
  { id: "soft-light", label: "Soft Light", op: "soft-light" },
  { id: "hard-light", label: "Hard Light", op: "hard-light" },
  { id: "vivid-light", label: "Vivid Light", op: "overlay" },
  { id: "linear-light", label: "Linear Light", op: "hard-light" },
  { id: "pin-light", label: "Pin Light", op: "hard-light" },
  { id: "hard-mix", label: "Hard Mix", op: "hard-light" },
  { id: "difference", label: "Difference", op: "difference" },
  { id: "exclusion", label: "Exclusion", op: "exclusion" },
  { id: "subtract", label: "Subtract", op: "difference" },
  { id: "divide", label: "Divide", op: "color-dodge" },
  { id: "hue", label: "Hue", op: "hue" },
  { id: "saturation", label: "Saturation", op: "saturation" },
  { id: "color", label: "Color", op: "color" },
  { id: "luminosity", label: "Luminosity", op: "luminosity" },
  { id: "stencil-alpha", label: "Stencil Alpha", op: "source-over" },
  { id: "stencil-luma", label: "Stencil Luma", op: "source-over" },
  { id: "silhouette-alpha", label: "Silhouette Alpha", op: "source-over" },
  { id: "silhouette-luma", label: "Silhouette Luma", op: "source-over" },
  { id: "alpha-add", label: "Alpha Add", op: "lighter" },
  { id: "luminescent-premul", label: "Luminescent Premul", op: "lighter" },
  { id: "classic-color-burn", label: "Classic Color Burn", op: "color-burn" },
  { id: "classic-color-dodge", label: "Classic Color Dodge", op: "color-dodge" },
  { id: "classic-difference", label: "Classic Difference", op: "difference" }
];

export const MATTES: Array<{ id: MatteId; label: string }> = [
  { id: "none", label: "No Track Matte" },
  { id: "alpha", label: "Alpha Matte" },
  { id: "alpha-inverted", label: "Alpha Inverted Matte" },
  { id: "luma", label: "Luma Matte" },
  { id: "luma-inverted", label: "Luma Inverted Matte" }
];

export const FOOTAGE_PRESETS: Array<{ id: FootagePreset; label: string }> = [
  { id: "skyline", label: "Skyline.png" },
  { id: "sunset", label: "Golden Hour.mov" },
  { id: "bokeh", label: "Bokeh Plate.mov" },
  { id: "paper", label: "Paper Texture.jpg" },
  { id: "grid", label: "Grid Plate.png" },
  { id: "noise", label: "Grain Plate.mov" }
];

export interface PropMeta {
  key: string;
  label: string;
  group: string;
  min: number;
  max: number;
  step: number;
  unit: string;
}

export const TRANSFORM_PROPS: PropMeta[] = [
  { key: "anchorX", label: "Anchor Point X", group: "Transform", min: -2000, max: 2000, step: 1, unit: "px" },
  { key: "anchorY", label: "Anchor Point Y", group: "Transform", min: -2000, max: 2000, step: 1, unit: "px" },
  { key: "positionX", label: "Position X", group: "Transform", min: -4000, max: 4000, step: 1, unit: "px" },
  { key: "positionY", label: "Position Y", group: "Transform", min: -4000, max: 4000, step: 1, unit: "px" },
  { key: "z", label: "Position Z", group: "Transform", min: -3000, max: 3000, step: 1, unit: "px" },
  { key: "scaleX", label: "Scale X", group: "Transform", min: 0, max: 400, step: 0.5, unit: "%" },
  { key: "scaleY", label: "Scale Y", group: "Transform", min: 0, max: 400, step: 0.5, unit: "%" },
  { key: "rotation", label: "Rotation", group: "Transform", min: -1080, max: 1080, step: 0.5, unit: "°" },
  { key: "rotationX", label: "X Rotation", group: "Transform", min: -1080, max: 1080, step: 0.5, unit: "°" },
  { key: "rotationY", label: "Y Rotation", group: "Transform", min: -1080, max: 1080, step: 0.5, unit: "°" },
  { key: "opacity", label: "Opacity", group: "Transform", min: 0, max: 100, step: 1, unit: "%" }
];

export const CAMERA_PROPS: PropMeta[] = [
  { key: "zoom", label: "Zoom", group: "Camera Options", min: 100, max: 3000, step: 10, unit: "px" },
  { key: "focus", label: "Focus Distance", group: "Camera Options", min: 0, max: 3000, step: 5, unit: "px" },
  { key: "aperture", label: "Aperture", group: "Camera Options", min: 0, max: 100, step: 1, unit: "" }
];

export const LIGHT_PROPS: PropMeta[] = [
  { key: "intensity", label: "Intensity", group: "Light Options", min: 0, max: 300, step: 1, unit: "%" }
];

export function metaFor(key: string): PropMeta {
  return (
    TRANSFORM_PROPS.find(item => item.key === key) ??
    CAMERA_PROPS.find(item => item.key === key) ??
    LIGHT_PROPS.find(item => item.key === key) ?? {
      key,
      label: key,
      group: "Transform",
      min: -1000,
      max: 1000,
      step: 1,
      unit: ""
    }
  );
}

let idCounter = 0;
export function makeId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${idCounter.toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
}

export function prop(value: number): Prop {
  return { value, keys: [], expression: "", expressionOn: false };
}

export function animated(value: number, keys: Array<[number, number, Interp?]>): Prop {
  return {
    value,
    keys: keys.map(([time, keyValue, interp]) => ({
      id: makeId("kf"),
      time,
      value: keyValue,
      interp: interp ?? "ease"
    })),
    expression: "",
    expressionOn: false
  };
}

export function withExpression(target: Prop, expression: string): Prop {
  return { ...target, expression, expressionOn: true };
}

export function cloneProp(source: Prop): Prop {
  return {
    value: source.value,
    keys: source.keys.map(key => ({ ...key })),
    expression: source.expression,
    expressionOn: source.expressionOn
  };
}

/* ------------------------------- interpolation ------------------------------ */

function applyEase(t: number, interp: Interp): number {
  switch (interp) {
    case "hold":
      return 0;
    case "linear":
      return t;
    case "ease-in":
      return t * t * t;
    case "ease-out":
      return 1 - (1 - t) ** 3;
    case "bezier":
      return t * t * (3 - 2 * t);
    default:
      return t * t * (3 - 2 * t);
  }
}

export function sortKeys(keys: Keyframe[]): Keyframe[] {
  return [...keys].sort((a, b) => a.time - b.time);
}

export function interpolateKeys(keysIn: Keyframe[], time: number, fallback: number): number {
  const keys = sortKeys(keysIn);
  if (!keys.length) return fallback;
  if (time <= keys[0].time) return keys[0].value;
  if (time >= keys[keys.length - 1].time) return keys[keys.length - 1].value;
  for (let index = 0; index < keys.length - 1; index += 1) {
    const a = keys[index];
    const b = keys[index + 1];
    if (time < a.time || time > b.time) continue;
    if (b.time - a.time < 1e-6) return b.value;
    const t = (time - a.time) / (b.time - a.time);
    if (a.interp === "hold") return a.value;
    return a.value + (b.value - a.value) * applyEase(t, a.interp);
  }
  return keys[keys.length - 1].value;
}

export function keyframeAt(propValue: Prop, time: number, epsilon = 1 / FPS / 2): Keyframe | null {
  return propValue.keys.find(key => Math.abs(key.time - time) <= epsilon) ?? null;
}

export function nearestKeyframe(propValue: Prop, time: number): Keyframe | null {
  if (!propValue.keys.length) return null;
  return sortKeys(propValue.keys).reduce((best, key) =>
    Math.abs(key.time - time) < Math.abs(best.time - time) ? key : best
  );
}

type ExpressionFn = (
  time: number,
  value: number,
  wiggle: (freq: number, amp: number) => number,
  loopOut: () => number,
  linear: (t: number, tMin: number, tMax: number, v1: number, v2: number) => number,
  ease: (t: number, tMin: number, tMax: number, v1: number, v2: number) => number,
  clamp: (v: number, min: number, max: number) => number,
  random: (seed?: number) => number,
  math: Math
) => unknown;

const expressionCache = new Map<string, ExpressionFn | null>();

function compileExpression(source: string): ExpressionFn | null {
  if (expressionCache.has(source)) return expressionCache.get(source) ?? null;
  try {
    const fn = new Function(
      "time",
      "value",
      "wiggle",
      "loopOut",
      "linear",
      "ease",
      "clamp",
      "random",
      "Math",
      `"use strict"; return (${source});`
    ) as ExpressionFn;
    expressionCache.set(source, fn);
    return fn;
  } catch {
    expressionCache.set(source, null);
    return null;
  }
}

function seededRandom(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function loopValue(propValue: Prop, time: number): number {
  const keys = sortKeys(propValue.keys);
  if (keys.length < 2) return interpolateKeys(keys, time, propValue.value);
  const first = keys[0].time;
  const last = keys[keys.length - 1].time;
  const span = last - first;
  if (span <= 0 || time <= last) return interpolateKeys(keys, time, propValue.value);
  const wrapped = first + ((time - first) % span);
  return interpolateKeys(keys, wrapped, propValue.value);
}

export function evaluateKeyframes(propValue: Prop, time: number): number {
  return interpolateKeys(propValue.keys, time, propValue.value);
}

export function evaluateProp(propValue: Prop, time: number): number {
  const base = evaluateKeyframes(propValue, time);
  if (!propValue.expressionOn || !propValue.expression.trim()) return base;
  const fn = compileExpression(propValue.expression.trim());
  if (!fn) return base;
  const seed = propValue.expression.length * 13.37;
  const wiggle = (freq: number, amp: number) =>
    amp *
    (Math.sin(time * freq * Math.PI * 2 + seed) * 0.62 +
      Math.sin(time * freq * Math.PI * 4.7 + seed * 1.7) * 0.38);
  try {
    const result = fn(
      time,
      base,
      wiggle,
      () => loopValue(propValue, time),
      (t, tMin, tMax, v1, v2) => {
        const clamped = Math.min(1, Math.max(0, (t - tMin) / Math.max(1e-6, tMax - tMin)));
        return v1 + (v2 - v1) * clamped;
      },
      (t, tMin, tMax, v1, v2) => {
        const clamped = Math.min(1, Math.max(0, (t - tMin) / Math.max(1e-6, tMax - tMin)));
        return v1 + (v2 - v1) * (clamped * clamped * (3 - 2 * clamped));
      },
      (value, min, max) => Math.min(max, Math.max(min, value)),
      (seedOffset = 0) => seededRandom(seed + seedOffset + Math.floor(time * FPS)),
      Math
    );
    const numeric = typeof result === "number" ? result : Number(result);
    return Number.isFinite(numeric) ? numeric : base;
  } catch {
    return base;
  }
}

export function propValue(layer: Layer, key: TransformKey, time: number): number {
  return evaluateProp(layer.transform[key], time);
}

/* --------------------------------- helpers -------------------------------- */

export function timecode(seconds: number, fps = FPS): string {
  const total = Math.max(0, Math.round(seconds * fps));
  const frames = total % fps;
  const totalSeconds = Math.floor(total / fps);
  const secs = totalSeconds % 60;
  const mins = Math.floor(totalSeconds / 60) % 60;
  const hours = Math.floor(totalSeconds / 3600);
  const pad = (value: number) => value.toString().padStart(2, "0");
  return `${pad(hours)}:${pad(mins)}:${pad(secs)}:${pad(frames)}`;
}

export function parseTimecode(value: string, fps = FPS): number {
  const parts = value.trim().split(":").map(Number);
  if (parts.some(Number.isNaN)) return 0;
  if (parts.length === 4) return parts[0] * 3600 + parts[1] * 60 + parts[2] + parts[3] / fps;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] ?? 0;
}

export function formatNumber(value: number, step = 1): string {
  const decimals = step < 0.1 ? 2 : step < 1 ? 1 : 0;
  return value.toFixed(decimals);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function compById(project: Project, id: string): Composition | undefined {
  return project.comps.find(comp => comp.id === id);
}

export function layerById(comp: Composition, id: string | null): Layer | undefined {
  if (!id) return undefined;
  return comp.layers.find(layer => layer.id === id);
}

export function layerEnd(layer: Layer): number {
  return layer.start + layer.duration;
}

export function isLayerVisible(layer: Layer, time: number): boolean {
  return layer.enabled && time >= layer.start - 1e-4 && time <= layerEnd(layer) + 1e-4;
}

export function compLayersAt(comp: Composition, time: number): Layer[] {
  return comp.layers.filter(layer => isLayerVisible(layer, time));
}

export function compName(project: Project, compId: string | undefined): string {
  if (!compId) return "—";
  return compById(project, compId)?.name ?? "Missing Comp";
}

export function layerIcon(kind: LayerKind): string {
  switch (kind) {
    case "text":
      return "text";
    case "shape":
      return "shape";
    case "solid":
      return "solid";
    case "footage":
      return "footage";
    case "comp":
      return "comp";
    case "camera":
      return "camera";
    case "light":
      return "light";
    case "adjustment":
      return "adjustment";
    default:
      return "null";
  }
}

export const LAYER_COLORS = [
  { id: "violet", label: "Violet", value: "#8b6cff" },
  { id: "magenta", label: "Magenta", value: "#f45bd0" },
  { id: "cyan", label: "Cyan", value: "#39d5ff" },
  { id: "amber", label: "Amber", value: "#ffc46b" },
  { id: "lime", label: "Lime", value: "#b8e986" },
  { id: "coral", label: "Coral", value: "#ff7a7a" },
  { id: "slate", label: "Slate", value: "#8b93a8" }
];

/* ------------------------------ layer factory ----------------------------- */

function baseTransform(): Record<TransformKey, Prop> {
  return {
    anchorX: prop(0),
    anchorY: prop(0),
    positionX: prop(0),
    positionY: prop(0),
    z: prop(0),
    scaleX: prop(100),
    scaleY: prop(100),
    rotation: prop(0),
    rotationX: prop(0),
    rotationY: prop(0),
    opacity: prop(100)
  };
}

export function describeLayer(kind: LayerKind): string {
  switch (kind) {
    case "text":
      return "Text";
    case "shape":
      return "Shape Layer";
    case "solid":
      return "Solid";
    case "footage":
      return "Footage";
    case "comp":
      return "Pre-composition";
    case "camera":
      return "Camera";
    case "light":
      return "Light";
    case "adjustment":
      return "Adjustment Layer";
    default:
      return "Null Object";
  }
}

export function createLayer(project: Project, comp: Composition, kind: LayerKind, index: number): Layer {
  const layer: Layer = {
    id: makeId("layer"),
    name: `${describeLayer(kind)} ${index + 1}`,
    kind,
    color: kind === "light" ? "#ffc46b" : kind === "camera" ? "#7fb2ff" : "#8b6cff",
    start: 0,
    duration: Math.min(comp.duration, 5),
    parent: null,
    blend: "normal",
    matte: "none",
    threeD: kind === "camera" || kind === "light",
    motionBlur: false,
    enabled: true,
    locked: false,
    solo: false,
    transform: baseTransform(),
    effects: []
  };

  if (kind === "text") {
    layer.name = "Text";
    layer.text = {
      text: "NEW TITLE",
      font: "Inter",
      size: 140,
      weight: 800,
      color: "#ffffff",
      colorB: "#a48bff",
      gradient: false,
      tracking: 8,
      leading: 100,
      align: "center"
    };
  } else if (kind === "shape") {
    layer.name = "Shape";
    layer.shape = {
      shape: "rect",
      width: 520,
      height: 220,
      radius: 24,
      points: 5,
      innerRatio: 0.45,
      colorA: "#8b6cff",
      colorB: "#f45bd0",
      angle: 35,
      stroke: false,
      strokeWidth: 4
    };
  } else if (kind === "solid") {
    layer.name = "Solid";
    layer.solid = { colorA: "#2a1d5c", colorB: "#0a0718", angle: 120 };
  } else if (kind === "footage") {
    layer.name = "Footage";
    layer.footage = "bokeh";
  } else if (kind === "comp") {
    const source = project.comps.find(item => item.id !== comp.id) ?? project.comps[0];
    layer.name = source?.name ?? "Comp";
    layer.compId = source?.id;
    layer.transform.scaleX.value = 60;
    layer.transform.scaleY.value = 60;
  } else if (kind === "camera") {
    layer.name = "Camera 1";
    layer.camera = { zoom: prop(900), focus: prop(900), aperture: prop(20) };
    layer.transform.z.value = 1200;
  } else if (kind === "light") {
    layer.name = "Light 1";
    layer.light = { type: "spot", color: "#dfe8ff", intensity: prop(100), shadow: true };
    layer.transform.positionX.value = -300;
    layer.transform.positionY.value = -260;
    layer.transform.z.value = -500;
  } else if (kind === "adjustment") {
    layer.name = "Adjustment Layer";
  } else if (kind === "null") {
    layer.name = "Null 1";
  }
  return layer;
}

export function duplicateLayer(layer: Layer): Layer {
  return {
    ...structuredClone(layer),
    id: makeId("layer"),
    name: `${layer.name} copy`,
    parent: layer.parent
  };
}

/* ----------------------------- sample project ----------------------------- */

function text(
  id: string,
  name: string,
  value: string,
  options: Partial<TextContent> & { start?: number; duration?: number } = {}
): Layer {
  const { start, duration, ...content } = options;
  return {
    id,
    name,
    kind: "text",
    color: "#f45bd0",
    start: start ?? 0,
    duration: duration ?? 10,
    parent: null,
    blend: "normal",
    matte: "none",
    threeD: false,
    motionBlur: false,
    enabled: true,
    locked: false,
    solo: false,
    transform: baseTransform(),
    text: {
      text: value,
      font: "Inter",
      size: 120,
      weight: 800,
      color: "#ffffff",
      colorB: "#a48bff",
      gradient: false,
      tracking: 6,
      leading: 100,
      align: "center",
      ...content
    },
    effects: []
  };
}

function shape(
  id: string,
  name: string,
  content: Partial<ShapeContent>,
  options: { start?: number; duration?: number } = {}
): Layer {
  return {
    id,
    name,
    kind: "shape",
    color: "#8b6cff",
    start: options.start ?? 0,
    duration: options.duration ?? 10,
    parent: null,
    blend: "normal",
    matte: "none",
    threeD: false,
    motionBlur: false,
    enabled: true,
    locked: false,
    solo: false,
    transform: baseTransform(),
    shape: {
      shape: "rect",
      width: 400,
      height: 200,
      radius: 18,
      points: 5,
      innerRatio: 0.45,
      colorA: "#8b6cff",
      colorB: "#f45bd0",
      angle: 35,
      stroke: false,
      strokeWidth: 4,
      ...content
    },
    effects: []
  };
}

function solid(id: string, name: string, content: Partial<SolidContent>, options: { start?: number; duration?: number } = {}): Layer {
  return {
    id,
    name,
    kind: "solid",
    color: "#39d5ff",
    start: options.start ?? 0,
    duration: options.duration ?? 10,
    parent: null,
    blend: "normal",
    matte: "none",
    threeD: false,
    motionBlur: false,
    enabled: true,
    locked: false,
    solo: false,
    transform: baseTransform(),
    solid: { colorA: "#120b2c", colorB: "#05040c", angle: 110, ...content },
    effects: []
  };
}

export function makeEffect(effectId: string, params: Record<string, number>, enabled = true): LayerEffect {
  return { id: makeId("fx"), effectId, enabled, params };
}

function cameraLayer(id: string): Layer {
  return {
    id,
    name: "Camera 1",
    kind: "camera",
    color: "#7fb2ff",
    start: 0,
    duration: 8,
    parent: null,
    blend: "normal",
    matte: "none",
    threeD: true,
    motionBlur: false,
    enabled: true,
    locked: false,
    solo: false,
    transform: {
      ...baseTransform(),
      positionX: prop(0),
      positionY: prop(-40),
      z: prop(1180),
      rotationX: prop(-7),
      rotationY: prop(0)
    },
    camera: { zoom: prop(900), focus: prop(1050), aperture: prop(18) },
    effects: []
  };
}

function lightLayer(id: string): Layer {
  return {
    id,
    name: "Key Light",
    kind: "light",
    color: "#ffc46b",
    start: 0,
    duration: 8,
    parent: null,
    blend: "normal",
    matte: "none",
    threeD: true,
    motionBlur: false,
    enabled: true,
    locked: false,
    solo: false,
    transform: {
      ...baseTransform(),
      positionX: prop(-420),
      positionY: prop(-360),
      z: prop(560)
    },
    light: { type: "spot", color: "#d6e4ff", intensity: prop(118), shadow: true },
    effects: []
  };
}

export function buildSampleProject(): Project {
  const title = text("layer-title", "EFFECTCRAFT", "EFFECTCRAFT", {
    size: 176,
    weight: 800,
    tracking: 24,
    color: "#f7f4ff"
  });
  title.transform.positionY = animated(-30, [
    [0.1, 140, "ease-out"],
    [1, -24, "ease"],
    [2.2, -34]
  ]);
  title.transform.scaleX = animated(100, [
    [0.1, 96],
    [1.2, 100]
  ]);
  title.transform.scaleY = animated(100, [
    [0.1, 96],
    [1.2, 100]
  ]);
  title.transform.opacity = animated(100, [
    [0.1, 0, "ease-out"],
    [0.75, 100]
  ]);
  title.transform.rotationY = animated(0, [[0.1, -14], [1.4, 0, "ease-out"]]);
  title.threeD = true;
  title.effects = [makeEffect("glow", { radius: 24, intensity: 0.95, threshold: 0.45 })];

  const tagline = text("layer-tagline", "Tagline", "MOTION GRAPHICS  ·  VISUAL EFFECTS", {
    size: 30,
    weight: 500,
    tracking: 16,
    color: "#d3c8ff"
  });
  tagline.transform.positionY = animated(190, [
    [1.1, 214],
    [2, 190]
  ]);
  tagline.transform.opacity = animated(80, [
    [1.2, 0],
    [2, 85]
  ]);

  const accent = shape("layer-accent", "Accent Line", {
    shape: "rect",
    width: 780,
    height: 3,
    radius: 2,
    colorA: "#8b6cff",
    colorB: "#f45bd0",
    angle: 0
  });
  accent.transform.positionY = prop(120);
  accent.transform.scaleX = animated(100, [
    [0.7, 2, "ease-out"],
    [1.6, 100, "ease"]
  ]);
  accent.transform.opacity = animated(60, [
    [0.7, 0],
    [1, 70]
  ]);
  accent.effects = [];

  const orbit = shape("layer-orbit", "Orbit Ring", {
    shape: "ellipse",
    width: 860,
    height: 860,
    stroke: true,
    strokeWidth: 2,
    colorA: "#6f5cff",
    colorB: "#f45bd0"
  });
  orbit.threeD = true;
  orbit.blend = "screen";
  orbit.transform.rotationX = prop(66);
  orbit.transform.rotationY = animated(0, [[0, -18], [8, 24]]);
  orbit.transform.z = prop(-160);
  orbit.transform.positionY = prop(-10);
  orbit.transform.opacity = prop(45);
  orbit.effects = [];

  const grid = solid("layer-grid", "Grid Horizon", {
    colorA: "#000000",
    colorB: "#000000"
  });
  grid.threeD = true;
  grid.blend = "screen";
  grid.transform.positionY = prop(330);
  grid.transform.z = prop(-560);
  grid.transform.rotationX = prop(74);
  grid.transform.opacity = prop(38);
  grid.effects = [
    makeEffect("grid", { cell: 74, thickness: 1.4, opacity: 0.75, perspective: 1 }),
    makeEffect("vignette", { amount: 84, size: 46, softness: 80 })
  ];

  const stars = solid("layer-stars", "Starfield", { colorA: "#05040c", colorB: "#05040c" });
  stars.effects = [
    makeEffect("starfield", { density: 220, size: 1.8, glow: 0.8, drift: 0.35 }),
    makeEffect("twinkle", { speed: 1.2, amount: 0.5 })
  ];

  const deepSky = solid("layer-sky", "Deep Sky", { colorA: "#05060f", colorB: "#05060f" });
  deepSky.effects = [
    makeEffect("gradient-ramp", { angle: 112, mid: 48 }),
    makeEffect("vignette", { amount: 62, softness: 62 })
  ];

  const embers: Layer = {
    id: "layer-embers",
    name: "Embers",
    kind: "comp",
    color: "#ffc46b",
    start: 0.2,
    duration: 7.6,
    parent: null,
    blend: "screen",
    matte: "none",
    threeD: false,
    motionBlur: true,
    enabled: true,
    locked: false,
    solo: false,
    transform: {
      ...baseTransform(),
      positionX: withExpression(prop(520), "value + wiggle(0.5, 20)"),
      positionY: prop(238),
      scaleX: prop(36),
      scaleY: prop(36),
      rotation: withExpression(prop(0), "wiggle(0.35, 1.6)"),
      opacity: prop(78)
    },
    compId: "comp-particles",
    effects: []
  };

  const emberMask = shape("layer-ember-mask", "Embers Matte", {
    shape: "ellipse",
    width: 560,
    height: 560,
    colorA: "#ffffff",
    colorB: "#ffffff"
  });
  emberMask.transform.positionX = prop(470);
  emberMask.transform.positionY = prop(260);
  emberMask.effects = [makeEffect("gaussian-blur", { radius: 28 })];
  embers.matte = "alpha";

  const wrap: Layer = {
    id: "layer-wrap",
    name: "Light Wrap",
    kind: "adjustment",
    color: "#b8e986",
    start: 0,
    duration: 8,
    parent: null,
    blend: "normal",
    matte: "none",
    threeD: false,
    motionBlur: false,
    enabled: true,
    locked: false,
    solo: false,
    transform: baseTransform(),
    effects: [makeEffect("vignette", { amount: 30, size: 60, softness: 70 })]
  };

  const titleComp: Composition = {
    id: "comp-title",
    name: "EFFECTCRAFT — Title",
    width: 1920,
    height: 1080,
    duration: 8,
    fps: FPS,
    bg: "#05040c",
    transparent: false,
    shadows: false,
    // Top-most layer first, exactly like the AE layer stack.
    layers: [wrap, emberMask, embers, title, tagline, accent, orbit, grid, stars, deepSky]
  };

  /* ------------------------------ 3D showcase ----------------------------- */

  const card = (
    id: string,
    name: string,
    colorA: string,
    colorB: string,
    position: [number, number, number],
    rotationY: number,
    rotationX = 0
  ): Layer => {
    const layer = shape(id, name, {
      shape: "rect",
      width: 560,
      height: 360,
      radius: 26,
      colorA,
      colorB,
      angle: 128
    });
    layer.threeD = true;
    layer.transform.positionX = prop(position[0]);
    layer.transform.positionY = prop(position[1]);
    layer.transform.z = prop(position[2]);
    layer.transform.rotationY = prop(rotationY);
    layer.transform.rotationX = prop(rotationX);
    layer.effects = [
      makeEffect("glow", { radius: 26, intensity: 0.7, threshold: 0.5 }),
      makeEffect("scanlines", { spacing: 5, opacity: 0.07, speed: 0 })
    ];
    return layer;
  };

  const magenta = card("layer-card-magenta", "Card · Magenta", "#ff5ea8", "#6a1fff", [-360, 40, 120], -26, 3);
  const cyan = card("layer-card-cyan", "Card · Cyan", "#35d8ff", "#4b2bff", [350, 70, -60], 28, -2);
  const amber = card("layer-card-amber", "Card · Amber", "#ffcf78", "#ff4f8b", [0, -20, -250], 6, 0);

  magenta.transform.rotationY = animated(-26, [
    [0, -32],
    [4, -18],
    [8, -32]
  ]);
  cyan.transform.rotationY = animated(28, [
    [0, 34],
    [5, 20],
    [8, 34]
  ]);
  amber.transform.positionY = animated(-20, [
    [0, 6],
    [4, -34],
    [8, 6]
  ]);

  const headline = text("layer-3d-title", "Headline", "REAL 3D", {
    size: 150,
    weight: 800,
    tracking: 18,
    color: "#f7f4ff"
  });
  headline.threeD = true;
  headline.transform.positionY = animated(-260, [
    [0, -232],
    [3, -268],
    [8, -232]
  ]);
  headline.transform.z = prop(300);
  headline.transform.rotationX = prop(-8);
  headline.effects = [makeEffect("glow", { radius: 22, intensity: 0.55, threshold: 0.6 })];

  const floor = shape("layer-floor", "Reflective Floor", {
    shape: "rect",
    width: 5200,
    height: 3000,
    colorA: "#000000",
    colorB: "#000000",
    angle: 90
  });
  floor.threeD = true;
  floor.blend = "screen";
  floor.transform.rotationX = prop(73);
  floor.transform.positionY = prop(360);
  floor.transform.z = prop(-300);
  floor.transform.opacity = prop(72);
  floor.effects = [
    makeEffect("grid", { cell: 104, thickness: 2.2, opacity: 0.34, perspective: 1 }),
    makeEffect("gaussian-blur", { radius: 1.6 }),
    makeEffect("vignette", { amount: 74, size: 52, softness: 86 })
  ];

  const volume = solid("layer-volume", "Volumetric Light", { colorA: "#0b0a1c", colorB: "#0b0a1c" });
  volume.blend = "screen";
  volume.transform.opacity = prop(26);
  volume.effects = [
    makeEffect("light-burst", { rays: 20, spread: 64, speed: 0.12, softness: 0.85 })
  ];

  const backdrop = solid("layer-backdrop", "Backdrop", { colorA: "#0a0820", colorB: "#020208", angle: 100 });
  backdrop.effects = [makeEffect("vignette", { amount: 62, softness: 55 })];

  const showcase: Composition = {
    id: "comp-3d",
    name: "3D Showcase",
    width: 1920,
    height: 1080,
    duration: 8,
    fps: FPS,
    bg: "#03030a",
    transparent: false,
    shadows: true,
    layers: [cameraLayer("layer-camera"), lightLayer("layer-light"), headline, magenta, cyan, amber, floor, volume, backdrop]
  };

  /* ------------------------------ particle comp --------------------------- */

  const burst = solid("layer-burst", "Burst", { colorA: "#000000", colorB: "#000000" });
  burst.blend = "screen";
  burst.effects = [
    makeEffect("particle-system", { count: 420, size: 3.2, speed: 1.15, gravity: 0.18, hue: 280 }),
    makeEffect("glow", { radius: 16, intensity: 0.9, threshold: 0.2 })
  ];

  const core = shape("layer-core", "Core", {
    shape: "ellipse",
    width: 120,
    height: 120,
    colorA: "#ffffff",
    colorB: "#b28bff"
  });
  core.blend = "screen";
  core.transform.scaleX = animated(100, [[0, 60], [0.6, 110], [2.4, 82]]);
  core.transform.scaleY = animated(100, [[0, 60], [0.6, 110], [2.4, 82]]);
  core.effects = [makeEffect("glow", { radius: 42, intensity: 1.8, threshold: 0.15 })];

  const rays = solid("layer-rays", "Light Rays", { colorA: "#000000", colorB: "#000000" });
  rays.blend = "screen";
  rays.transform.opacity = prop(65);
  rays.effects = [makeEffect("light-burst", { rays: 40, spread: 120, speed: 0.4, softness: 0.8 })];

  const particles: Composition = {
    id: "comp-particles",
    name: "Particle Burst",
    width: 960,
    height: 960,
    duration: 6,
    fps: FPS,
    bg: "#000000",
    transparent: true,
    shadows: false,
    layers: [core, burst, rays]
  };

  /* ------------------------------- lower third ---------------------------- */

  const lowerBar = shape("layer-lower-bar", "Name Bar", {
    shape: "rect",
    width: 760,
    height: 106,
    radius: 8,
    colorA: "#8b6cff",
    colorB: "#f45bd0",
    angle: 0
  });
  lowerBar.blend = "normal";
  lowerBar.transform.positionX = prop(-330);
  lowerBar.transform.positionY = prop(300);
  lowerBar.transform.scaleX = animated(100, [
    [0, 4, "ease-out"],
    [0.9, 100, "ease"]
  ]);
  lowerBar.transform.opacity = prop(85);
  lowerBar.effects = [makeEffect("linear-wipe", { angle: 0, feather: 18, progress: 100 })];

  const lowerName = text("layer-lower-name", "Name", "ADA LOVELACE", {
    size: 62,
    weight: 700,
    tracking: 4,
    align: "left",
    color: "#ffffff"
  });
  lowerName.transform.positionX = prop(-620);
  lowerName.transform.positionY = prop(292);
  lowerName.transform.opacity = animated(100, [[0.5, 0], [1.1, 100]]);

  const lowerRole = text("layer-lower-role", "Role", "MOTION DESIGNER", {
    size: 24,
    weight: 500,
    tracking: 10,
    align: "left",
    color: "#e5dcff"
  });
  lowerRole.transform.positionX = prop(-620);
  lowerRole.transform.positionY = prop(340);
  lowerRole.transform.opacity = animated(100, [[0.8, 0], [1.4, 100]]);

  const lowerBg = solid("layer-lower-bg", "Backdrop", { colorA: "#241744", colorB: "#05040c", angle: 105 });
  lowerBg.transform.opacity = prop(100);

  const lowerThird: Composition = {
    id: "comp-lower-third",
    name: "Lower Third",
    width: 1920,
    height: 1080,
    duration: 6,
    fps: FPS,
    bg: "#05040c",
    transparent: false,
    shadows: false,
    layers: [lowerName, lowerRole, lowerBar, lowerBg]
  };

  const project: Project = {
    name: "EffectCraft Sample Project",
    comps: [titleComp, showcase, particles, lowerThird]
  };
  for (const comp of project.comps) {
    for (const layer of comp.layers) {
      layer.duration = Math.min(layer.duration, Math.max(0.1, comp.duration - layer.start));
    }
  }
  return project;
}

export const PROJECT = buildSampleProject();
