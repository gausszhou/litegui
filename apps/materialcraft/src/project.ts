/**
 * MaterialCraft 数据层：节点注册表、图 / 包模型、连接规则、自动布局与模板。
 *
 * 只有这一份节点清单：engine.ts 按 `kind` 实现算法，UI 按 `ParamSpec` 生成控件，
 * 节点库按 `category` 分组。新增节点时补 `NodeKind` + `NODE_DEFS` + engine 内核三处。
 */

/* ------------------------------------------------------------------ 参数 */

export type ParamValue = number | string | boolean;
export type ParamType = "slider" | "number" | "select" | "toggle" | "color" | "text";
export type ParamGroup = "base" | "specific";

export interface ParamOption {
  value: string;
  label: string;
}

export interface ParamSpec {
  id: string;
  label: string;
  type: ParamType;
  default: ParamValue;
  min?: number;
  max?: number;
  step?: number;
  options?: ParamOption[];
  unit?: string;
  precision?: number;
  group?: ParamGroup;
  hint?: string;
}

export type ParamRecord = Record<string, ParamValue>;

/* ------------------------------------------------------------------ 端口与节点定义 */

export interface PortSpec {
  id: string;
  name: string;
}

export type NodeKind =
  | "color"
  | "gradient"
  | "comment"
  | "reroute"
  | "brick"
  | "tiles"
  | "wood"
  | "weave"
  | "checker"
  | "shape"
  | "perlin"
  | "noise"
  | "cells1"
  | "cells2"
  | "levels"
  | "edge"
  | "hsl"
  | "gradientMap"
  | "blend"
  | "extract"
  | "blur"
  | "warp"
  | "distance"
  | "normal"
  | "tiling"
  | "transform"
  | "floodfill"
  | "ao"
  | "curvature"
  | "output";

export type CategoryId =
  | "atomic"
  | "items"
  | "generators"
  | "patterns"
  | "noises"
  | "filters"
  | "adjustments"
  | "blending"
  | "channels"
  | "blurs"
  | "effects"
  | "normal"
  | "tiling"
  | "transforms"
  | "floodfill"
  | "material"
  | "pbr";

export interface CategorySpec {
  id: CategoryId;
  label: string;
  color: string;
}

/** 节点库里的分组顺序与强调色（同时用于图节点标题与属性面板顶条）。 */
export const CATEGORIES: CategorySpec[] = [
  { id: "atomic", label: "Atomic nodes", color: "#9aa0a6" },
  { id: "items", label: "Graph items", color: "#8d9298" },
  { id: "generators", label: "Texture generators", color: "#d0604e" },
  { id: "patterns", label: "Patterns", color: "#c08a42" },
  { id: "noises", label: "Noises", color: "#5f9bd0" },
  { id: "filters", label: "Filters", color: "#5f9f94" },
  { id: "adjustments", label: "Adjustments", color: "#9b7cf0" },
  { id: "blending", label: "Blending", color: "#7c9e5a" },
  { id: "channels", label: "Channels", color: "#8d9298" },
  { id: "blurs", label: "Blurs", color: "#5f8fb0" },
  { id: "effects", label: "Effects", color: "#b07cc6" },
  { id: "normal", label: "Normal map", color: "#7d9fd6" },
  { id: "tiling", label: "Tiling", color: "#9a9a62" },
  { id: "transforms", label: "Transforms", color: "#a3a35a" },
  { id: "floodfill", label: "Flood fill", color: "#cf7f5a" },
  { id: "material", label: "Material filters", color: "#b06a6a" },
  { id: "pbr", label: "PBR utilities", color: "#8f9aa6" }
];

export const CATEGORY_BY_ID = new Map<CategoryId, CategorySpec>(CATEGORIES.map(item => [item.id, item]));

export function categoryColor(category: CategoryId): string {
  return CATEGORY_BY_ID.get(category)?.color ?? "#9aa0a6";
}

export interface NodeDef {
  kind: NodeKind;
  title: string;
  category: CategoryId;
  description: string;
  inputs: PortSpec[];
  outputs: PortSpec[];
  params: ParamSpec[];
  /** 生成节点缩略图时使用的输出端口，默认第一个输出。 */
  previewPort?: string;
}

/* ------------------------------------------------------------------ 参数构造小工具 */

function slider(
  id: string,
  label: string,
  value: number,
  min: number,
  max: number,
  step = 0.01,
  extra: Partial<ParamSpec> = {}
): ParamSpec {
  return { id, label, type: "slider", default: value, min, max, step, ...extra };
}

function colorField(id: string, label: string, value: string): ParamSpec {
  return { id, label, type: "color", default: value };
}

function selectField(id: string, label: string, value: string, options: Array<[string, string]>): ParamSpec {
  return { id, label, type: "select", default: value, options: options.map(([v, l]) => ({ value: v, label: l })) };
}

function toggle(id: string, label: string, value: boolean): ParamSpec {
  return { id, label, type: "toggle", default: value };
}

function seedParam(value = 0): ParamSpec {
  return { id: "seed", label: "Random seed", type: "slider", default: value, min: 0, max: 999, step: 1, precision: 0 };
}

const PORTS = {
  out: { id: "out", name: "Output" },
  color: { id: "color", name: "Color" },
  height: { id: "height", name: "Height" },
  normal: { id: "normal", name: "Normal" },
  mask: { id: "mask", name: "Mask" }
};

/* ------------------------------------------------------------------ 通道定义 */

export type ChannelId = "basecolor" | "normal" | "roughness" | "metallic" | "height" | "ao" | "emissive";

export interface MaterialChannel {
  id: ChannelId;
  label: string;
  /** 引擎在输出节点未连线时用于填充的常量（0–1 或 CSS 颜色）。 */
  fallback: number | string;
  type: "color" | "scalar";
}

export const MATERIAL_CHANNELS: MaterialChannel[] = [
  { id: "basecolor", label: "Base color", fallback: "#8c8c8c", type: "color" },
  { id: "normal", label: "Normal", fallback: "#8080ff", type: "color" },
  { id: "roughness", label: "Roughness", fallback: 0.5, type: "scalar" },
  { id: "metallic", label: "Metallic", fallback: 0, type: "scalar" },
  { id: "height", label: "Height", fallback: 0.5, type: "scalar" },
  { id: "ao", label: "Ambient occlusion", fallback: 1, type: "scalar" },
  { id: "emissive", label: "Emissive", fallback: 0, type: "scalar" }
];

/* ------------------------------------------------------------------ 节点注册表 */

export const NODE_DEFS: Record<NodeKind, NodeDef> = {
  /* -------- Atomic -------- */
  color: {
    kind: "color",
    title: "Uniform Color",
    category: "atomic",
    description: "A flat color. Useful to set a channel to a constant value, like metallic 0 or 1.",
    inputs: [],
    outputs: [PORTS.out],
    params: [colorField("color", "Color", "#b5623c")]
  },
  gradient: {
    kind: "gradient",
    title: "Gradient",
    category: "atomic",
    description: "A two-stop gradient across the surface. Great for masks and falloffs.",
    inputs: [],
    outputs: [PORTS.out],
    params: [
      colorField("colorA", "Start color", "#141414"),
      colorField("colorB", "End color", "#f0f0f0"),
      slider("angle", "Angle", 90, 0, 360, 1, { unit: "°" }),
      selectField("mode", "Mode", "linear", [
        ["linear", "Linear"],
        ["radial", "Radial"]
      ]),
      slider("offset", "Offset", 0, -1, 1)
    ]
  },

  /* -------- Graph items -------- */
  comment: {
    kind: "comment",
    title: "Comment",
    category: "items",
    description: "A note pinned to the graph. It is never cooked.",
    inputs: [],
    outputs: [],
    params: [
      {
        id: "text",
        label: "Text",
        type: "text",
        default: "Describe this part of the graph…"
      },
      colorField("color", "Header color", "#6f7680")
    ]
  },
  reroute: {
    kind: "reroute",
    title: "Reroute",
    category: "items",
    description: "A pass-through dot that keeps long wires readable.",
    inputs: [{ id: "in", name: "Input" }],
    outputs: [PORTS.out],
    params: []
  },

  /* -------- Texture generators -------- */
  brick: {
    kind: "brick",
    title: "Brick Generator",
    category: "generators",
    description: "Rows of bricks with mortar gaps, bevels and random heights.",
    inputs: [],
    outputs: [PORTS.color, PORTS.height],
    params: [
      slider("bricksX", "Bricks X", 4, 1, 32, 1),
      slider("bricksY", "Bricks Y", 12, 1, 64, 1),
      slider("offset", "Row offset", 0.5, 0, 1),
      slider("gap", "Gap", 0.05, 0, 0.4, 0.005),
      slider("bevel", "Bevel", 0.3, 0, 1, 0.01),
      slider("heightRandom", "Height random", 0.12, 0, 1, 0.01),
      slider("luminanceRandom", "Luminance random", 0, 0, 1, 0.01),
      seedParam(0),
      colorField("colorA", "Brick color", "#b15a3c"),
      colorField("colorB", "Brick variation", "#7c3f28"),
      colorField("mortarColor", "Mortar color", "#c9c3b6")
    ]
  },
  tiles: {
    kind: "tiles",
    title: "Stone Tiles",
    category: "generators",
    description: "Flagstone slabs on a jittered grid, with mortar gaps and per-slab heights.",
    inputs: [],
    outputs: [PORTS.color, PORTS.height],
    params: [
      slider("tilesX", "Tiles X", 4, 1, 32, 1),
      slider("tilesY", "Tiles Y", 5, 1, 32, 1),
      slider("gap", "Gap", 0.035, 0, 0.4, 0.005),
      slider("bevel", "Bevel", 0.28, 0, 1, 0.01),
      slider("jitter", "Jitter", 0.25, 0, 1, 0.01),
      slider("heightRandom", "Height random", 0.45, 0, 1, 0.01),
      seedParam(0),
      colorField("colorA", "Slab color", "#8d9195"),
      colorField("colorB", "Slab variation", "#63686c"),
      colorField("mortarColor", "Mortar color", "#2f3336")
    ]
  },
  wood: {
    kind: "wood",
    title: "Wood Planks",
    category: "generators",
    description: "Planks with warped anisotropic grain and per-plank color variation.",
    inputs: [],
    outputs: [PORTS.color, PORTS.height],
    params: [
      slider("planks", "Planks", 6, 1, 24, 1),
      slider("gap", "Gap", 0.015, 0, 0.2, 0.005),
      slider("grain", "Grain", 7, 0.5, 40, 0.1),
      slider("warp", "Grain warp", 0.45, 0, 1, 0.01),
      slider("figure", "Figure", 0.55, 0, 1, 0.01),
      seedParam(0),
      colorField("colorLight", "Light wood", "#c99458"),
      colorField("colorDark", "Dark wood", "#5f3a22")
    ]
  },
  weave: {
    kind: "weave",
    title: "Weave",
    category: "patterns",
    description: "Over-and-under strands: wicker, rattan and woven fabric in one node.",
    inputs: [],
    outputs: [PORTS.color, PORTS.height],
    params: [
      slider("strands", "Strands", 12, 2, 48, 1),
      slider("roundness", "Roundness", 0.6, 0, 1, 0.01),
      selectField("direction", "Direction", "horizontal", [
        ["horizontal", "Horizontal"],
        ["vertical", "Vertical"],
        ["twill", "Twill"]
      ]),
      seedParam(0),
      colorField("colorA", "Strand color", "#c9a06a"),
      colorField("colorB", "Strand variation", "#7a5732")
    ]
  },

  /* -------- Patterns -------- */
  checker: {
    kind: "checker",
    title: "Checker",
    category: "patterns",
    description: "A checkerboard pattern — the usual quick test for UVs and tiling.",
    inputs: [],
    outputs: [PORTS.out],
    params: [
      slider("tiles", "Tiles", 8, 1, 64, 1),
      colorField("colorA", "Dark", "#303030"),
      colorField("colorB", "Light", "#d9d9d9")
    ]
  },
  shape: {
    kind: "shape",
    title: "Shape",
    category: "patterns",
    description: "A single centered shape with a soft edge, used as a mask.",
    inputs: [],
    outputs: [PORTS.out],
    params: [
      selectField("shape", "Shape", "circle", [
        ["circle", "Circle"],
        ["square", "Square"],
        ["star", "Star"]
      ]),
      slider("size", "Size", 0.8, 0.05, 1.5, 0.01),
      slider("softness", "Softness", 0.06, 0, 0.5, 0.005),
      slider("rotation", "Rotation", 0, 0, 360, 1, { unit: "°" })
    ]
  },

  /* -------- Noises -------- */
  perlin: {
    kind: "perlin",
    title: "Perlin Noise",
    category: "noises",
    description: "Tileable fractal gradient noise. The workhorse for organic variation.",
    inputs: [],
    outputs: [PORTS.out],
    params: [
      slider("scale", "Scale", 8, 1, 64, 1),
      slider("octaves", "Octaves", 4, 1, 8, 1, { precision: 0 }),
      slider("persistence", "Persistence", 0.5, 0, 1, 0.01),
      slider("lacunarity", "Lacunarity", 2, 1.5, 4, 0.01),
      seedParam(0)
    ]
  },
  noise: {
    kind: "noise",
    title: "White Noise",
    category: "noises",
    description: "Per-pixel random values. Grain, dither and fuzz.",
    inputs: [],
    outputs: [PORTS.out],
    params: [slider("scale", "Scale", 64, 1, 256, 1), seedParam(0)]
  },
  cells1: {
    kind: "cells1",
    title: "Cells 1",
    category: "noises",
    description: "Voronoi distance to the nearest cell center, F1. Pebbles and bumps.",
    inputs: [],
    outputs: [PORTS.out],
    params: [slider("scale", "Scale", 8, 1, 64, 1), slider("jitter", "Jitter", 1, 0, 1, 0.01), seedParam(0)]
  },
  cells2: {
    kind: "cells2",
    title: "Cells 2",
    category: "noises",
    description: "Voronoi cell borders, F2 minus F1. Cracks, grout and lava seams.",
    inputs: [],
    outputs: [PORTS.out],
    params: [
      slider("scale", "Scale", 8, 1, 64, 1),
      slider("thickness", "Thickness", 0.06, 0.005, 0.5, 0.005),
      slider("jitter", "Jitter", 1, 0, 1, 0.01),
      seedParam(0)
    ]
  },

  /* -------- Filters / adjustments -------- */
  levels: {
    kind: "levels",
    title: "Levels",
    category: "filters",
    description: "Remap the input range, with gamma and an output range. The universal contrast tool.",
    inputs: [{ id: "in", name: "Input" }],
    outputs: [PORTS.out],
    params: [
      slider("inLow", "Input low", 0, 0, 1, 0.005),
      slider("inHigh", "Input high", 1, 0, 1, 0.005),
      slider("gamma", "Gamma", 1, 0.1, 4, 0.01),
      slider("outLow", "Output low", 0, 0, 1, 0.005),
      slider("outHigh", "Output high", 1, 0, 1, 0.005),
      toggle("invert", "Invert", false)
    ]
  },
  edge: {
    kind: "edge",
    title: "Edge Detect",
    category: "filters",
    description: "Sobel edges of the input luminance. Panel gaps, scratches and outlines.",
    inputs: [{ id: "in", name: "Input" }],
    outputs: [PORTS.out],
    params: [slider("strength", "Strength", 2, 0, 8, 0.1), toggle("invert", "Invert", false)]
  },
  hsl: {
    kind: "hsl",
    title: "HSL",
    category: "adjustments",
    description: "Shift hue and adjust saturation and lightness, like a photographic HSL layer.",
    inputs: [{ id: "in", name: "Input" }],
    outputs: [PORTS.out],
    params: [
      slider("hue", "Hue", 0, -180, 180, 1, { unit: "°" }),
      slider("saturation", "Saturation", 0, -1, 1, 0.01),
      slider("lightness", "Lightness", 0, -1, 1, 0.01),
      slider("contrast", "Contrast", 0, -1, 1, 0.01)
    ]
  },
  blend: {
    kind: "blend",
    title: "Blend",
    category: "blending",
    description: "Composites the foreground over the background with a blend mode and an optional mask.",
    inputs: [
      { id: "fg", name: "Foreground" },
      { id: "bg", name: "Background" },
      { id: "mask", name: "Mask" }
    ],
    outputs: [PORTS.out],
    params: [
      selectField("mode", "Mode", "mix", [
        ["mix", "Mix"],
        ["multiply", "Multiply"],
        ["screen", "Screen"],
        ["add", "Add"],
        ["subtract", "Subtract"],
        ["overlay", "Overlay"],
        ["difference", "Difference"],
        ["max", "Lighten"],
        ["min", "Darken"]
      ]),
      slider("opacity", "Opacity", 1, 0, 1, 0.01),
      toggle("invertMask", "Invert mask", false)
    ]
  },
  gradientMap: {
    kind: "gradientMap",
    title: "Gradient Map",
    category: "adjustments",
    description:
      "Remaps the input luminance through a three-stop color gradient — the fastest way to paint a grayscale mask.",
    inputs: [{ id: "in", name: "Input" }],
    outputs: [PORTS.out],
    params: [
      colorField("colorA", "Low color", "#141414"),
      colorField("colorB", "Mid color", "#8c8c8c"),
      colorField("colorC", "High color", "#f2f2f2"),
      slider("mid", "Mid position", 0.5, 0.05, 0.95, 0.01),
      slider("smoothness", "Smoothness", 1, 0, 1, 0.01)
    ]
  },
  extract: {
    kind: "extract",
    title: "Channel Extract",
    category: "channels",
    description: "Pulls one channel (or luminance) out of a color as a grayscale image.",
    inputs: [{ id: "in", name: "Input" }],
    outputs: [PORTS.out],
    params: [
      selectField("channel", "Channel", "luminance", [
        ["luminance", "Luminance"],
        ["r", "Red"],
        ["g", "Green"],
        ["b", "Blue"],
        ["a", "Alpha"]
      ])
    ]
  },
  blur: {
    kind: "blur",
    title: "Blur",
    category: "blurs",
    description: "A separable Gaussian blur. Softer masks, broader highlights.",
    inputs: [{ id: "in", name: "Input" }],
    outputs: [PORTS.out],
    params: [slider("radius", "Radius", 6, 0, 64, 0.5, { unit: "px" })]
  },
  warp: {
    kind: "warp",
    title: "Warp",
    category: "effects",
    description: "Displaces the input along a direction, driven by a warp map.",
    inputs: [
      { id: "in", name: "Input" },
      { id: "warp", name: "Warp map" }
    ],
    outputs: [PORTS.out],
    params: [
      slider("intensity", "Intensity", 16, 0, 96, 0.5, { unit: "px" }),
      slider("angle", "Angle", 90, 0, 360, 1, { unit: "°" })
    ]
  },
  distance: {
    kind: "distance",
    title: "Distance",
    category: "effects",
    description: "Spread from the input's threshold edge, outward or inward.",
    inputs: [{ id: "in", name: "Input" }],
    outputs: [PORTS.out],
    params: [
      slider("threshold", "Threshold", 0.5, 0, 1, 0.01),
      slider("spread", "Spread", 0.15, 0.01, 1, 0.01),
      selectField("mode", "Mode", "outside", [
        ["outside", "Outside"],
        ["inside", "Inside"]
      ]),
      toggle("invert", "Invert", false)
    ]
  },

  /* -------- Normal / tiling / transforms -------- */
  normal: {
    kind: "normal",
    title: "Normal Map",
    category: "normal",
    description: "Converts a height field into a tangent-space normal map.",
    inputs: [{ id: "height", name: "Height" }],
    outputs: [PORTS.normal],
    params: [slider("strength", "Strength", 2, 0, 16, 0.05), toggle("invert", "Invert Y", false)]
  },
  tiling: {
    kind: "tiling",
    title: "Tiling",
    category: "tiling",
    description: "Repeats the input across the surface with an offset per tile.",
    inputs: [{ id: "in", name: "Input" }],
    outputs: [PORTS.out],
    params: [
      slider("repeatX", "Repeat X", 2, 1, 8, 1),
      slider("repeatY", "Repeat Y", 2, 1, 8, 1),
      slider("offsetX", "Offset X", 0, -1, 1),
      slider("offsetY", "Offset Y", 0, -1, 1),
      toggle("mirror", "Mirror", false)
    ]
  },
  transform: {
    kind: "transform",
    title: "Transform",
    category: "transforms",
    description: "Scale, rotate and offset the input in UV space.",
    inputs: [{ id: "in", name: "Input" }],
    outputs: [PORTS.out],
    params: [
      slider("scale", "Scale", 1, 0.1, 4, 0.01),
      slider("rotation", "Rotation", 0, -180, 180, 1, { unit: "°" }),
      slider("offsetX", "Offset X", 0, -1, 1),
      slider("offsetY", "Offset Y", 0, -1, 1)
    ]
  },

  /* -------- Flood fill / material filters -------- */
  floodfill: {
    kind: "floodfill",
    title: "Flood Fill",
    category: "floodfill",
    description: "Fills Voronoi cells with random colors sampled from a palette.",
    inputs: [],
    outputs: [PORTS.out],
    params: [
      slider("scale", "Scale", 10, 1, 48, 1),
      slider("randomness", "Randomness", 1, 0, 1, 0.01),
      seedParam(0),
      colorField("colorA", "Palette A", "#5a6b8c"),
      colorField("colorB", "Palette B", "#c9a06a")
    ]
  },
  ao: {
    kind: "ao",
    title: "Ambient Occlusion",
    category: "material",
    description: "Derives baked ambient occlusion from a height field.",
    inputs: [{ id: "height", name: "Height" }],
    outputs: [PORTS.out],
    params: [slider("radius", "Radius", 18, 1, 96, 1, { unit: "px" }), slider("strength", "Strength", 1.2, 0, 4, 0.01)]
  },
  curvature: {
    kind: "curvature",
    title: "Curvature",
    category: "material",
    description: "Highlights creases and ridges of a height field. A good edge-wear mask.",
    inputs: [{ id: "height", name: "Height" }],
    outputs: [PORTS.out],
    params: [slider("strength", "Strength", 2, 0, 16, 0.05), toggle("invert", "Invert", false)]
  },

  /* -------- PBR output -------- */
  output: {
    kind: "output",
    title: "Material Output",
    category: "pbr",
    description: "The material's PBR channels. Whatever you leave unconnected uses the shown default.",
    inputs: MATERIAL_CHANNELS.map(channel => ({ id: channel.id, name: channel.label })),
    outputs: [],
    params: []
  }
};

export function nodeDef(kind: NodeKind): NodeDef {
  return NODE_DEFS[kind];
}

export function defaultParams(kind: NodeKind): ParamRecord {
  const params: ParamRecord = {};
  for (const spec of nodeDef(kind).params) params[spec.id] = spec.default;
  return params;
}

export function categoryLabel(category: CategoryId): string {
  return CATEGORY_BY_ID.get(category)?.label ?? category;
}

/* ------------------------------------------------------------------ 图模型 */

export interface GraphNode {
  id: string;
  kind: NodeKind;
  title: string;
  x: number;
  y: number;
  params: ParamRecord;
}

export interface GraphLink {
  id: string;
  from: string;
  fromPort: string;
  to: string;
  toPort: string;
}

export interface GraphMeta {
  category: string;
  description: string;
  author: string;
  tags: string;
}

export type OutputFormat = "8" | "16" | "32";

export interface MaterialGraph {
  id: string;
  name: string;
  width: number;
  height: number;
  outputFormat: OutputFormat;
  seed: number;
  meta: GraphMeta;
  nodes: GraphNode[];
  links: GraphLink[];
  template: TemplateId;
}

export interface MaterialPackage {
  id: string;
  name: string;
  graphs: MaterialGraph[];
}

let idCounter = 0;

export function uid(prefix: string): string {
  idCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${idCounter.toString(36)}`;
}

export function nodeInputs(kind: NodeKind): PortSpec[] {
  return nodeDef(kind).inputs;
}

export function nodeOutputs(kind: NodeKind): PortSpec[] {
  return nodeDef(kind).outputs;
}

export function nodeById(graph: MaterialGraph, id: string): GraphNode | undefined {
  return graph.nodes.find(node => node.id === id);
}

export function createNode(kind: NodeKind, x = 0, y = 0, params: ParamRecord = {}): GraphNode {
  return {
    id: uid(kind),
    kind,
    title: nodeDef(kind).title,
    x,
    y,
    params: { ...defaultParams(kind), ...params }
  };
}

export function uniqueTitle(graph: MaterialGraph, base: string): string {
  const titles = new Set(graph.nodes.map(node => node.title));
  if (!titles.has(base)) return base;
  let index = 2;
  while (titles.has(`${base} ${index}`)) index += 1;
  return `${base} ${index}`;
}

/** 从 from 往上追溯是否会到达 to，用于阻止环路。 */
export function wouldCycle(graph: MaterialGraph, from: string, to: string): boolean {
  const stack = [from];
  const seen = new Set<string>();
  while (stack.length) {
    const current = stack.pop() as string;
    if (current === to) return true;
    if (seen.has(current)) continue;
    seen.add(current);
    for (const link of graph.links) {
      if (link.to === current) stack.push(link.from);
    }
  }
  return false;
}

export function canConnect(graph: MaterialGraph, from: string, fromPort: string, to: string, toPort: string): boolean {
  if (from === to) return false;
  const source = nodeById(graph, from);
  const target = nodeById(graph, to);
  if (!source || !target) return false;
  if (!nodeOutputs(source.kind).some(port => port.id === fromPort)) return false;
  if (!nodeInputs(target.kind).some(port => port.id === toPort)) return false;
  return !wouldCycle(graph, from, to);
}

export function connect(
  graph: MaterialGraph,
  from: string,
  fromPort: string,
  to: string,
  toPort: string
): GraphLink | null {
  if (!canConnect(graph, from, fromPort, to, toPort)) return null;
  graph.links = graph.links.filter(link => !(link.to === to && link.toPort === toPort));
  const link: GraphLink = { id: uid("link"), from, fromPort, to, toPort };
  graph.links.push(link);
  return link;
}

export function disconnectInput(graph: MaterialGraph, nodeId: string, portId: string): boolean {
  const before = graph.links.length;
  graph.links = graph.links.filter(link => !(link.to === nodeId && link.toPort === portId));
  return graph.links.length !== before;
}

export function removeNode(graph: MaterialGraph, nodeId: string): void {
  graph.nodes = graph.nodes.filter(node => node.id !== nodeId);
  graph.links = graph.links.filter(link => link.from !== nodeId && link.to !== nodeId);
}

export function incomingLink(graph: MaterialGraph, nodeId: string, portId: string): GraphLink | undefined {
  return graph.links.find(link => link.to === nodeId && link.toPort === portId);
}

export function outputNode(graph: MaterialGraph): GraphNode | undefined {
  return graph.nodes.find(node => node.kind === "output");
}

/** 上游连接失败时，输出通道使用默认值；返回实际要预览的节点。 */
export function previewableNodes(graph: MaterialGraph): GraphNode[] {
  return graph.nodes.filter(node => node.kind !== "comment" && nodeDef(node.kind).outputs.length > 0);
}

export function graphDescription(graph: MaterialGraph): string {
  if (graph.meta.description) return graph.meta.description;
  const output = outputNode(graph);
  if (!output) return "An empty graph. Add nodes from the library to build a material.";
  const def = nodeDef(output.kind);
  return def.description;
}

/* ------------------------------------------------------------------ 布局 */

const LAYOUT_COLUMN = 174;
const LAYOUT_ROW = 150;

/**
 * 按最长路径分层排布节点：生成器在最左，输出在最右。
 * 模板创建与工具栏的「自动布局」共用这一套坐标。
 */
export function autoLayout(graph: MaterialGraph): void {
  const depth = new Map<string, number>();
  const visiting = new Set<string>();

  const visit = (id: string): number => {
    const known = depth.get(id);
    if (known !== undefined) return known;
    if (visiting.has(id)) return 0;
    visiting.add(id);
    let value = 0;
    for (const link of graph.links) {
      if (link.to === id) value = Math.max(value, visit(link.from) + 1);
    }
    visiting.delete(id);
    depth.set(id, value);
    return value;
  };

  for (const node of graph.nodes) visit(node.id);

  const columns = new Map<number, GraphNode[]>();
  for (const node of graph.nodes) {
    const column = depth.get(node.id) ?? 0;
    const bucket = columns.get(column);
    if (bucket) bucket.push(node);
    else columns.set(column, [node]);
  }

  const ordered = [...columns.keys()].sort((a, b) => a - b);
  for (const column of ordered) {
    const nodes = columns.get(column) as GraphNode[];
    nodes.sort((a, b) => {
      const orderA = nodeDef(a.kind).category === "pbr" ? 1 : 0;
      const orderB = nodeDef(b.kind).category === "pbr" ? 1 : 0;
      if (orderA !== orderB) return orderA - orderB;
      return a.title.localeCompare(b.title);
    });
    nodes.forEach((node, index) => {
      node.x = 48 + column * LAYOUT_COLUMN;
      node.y = 52 + index * LAYOUT_ROW;
    });
  }
}

export function graphBounds(graph: MaterialGraph): { width: number; height: number } {
  let width = 0;
  let height = 0;
  for (const node of graph.nodes) {
    width = Math.max(width, node.x + 260);
    height = Math.max(height, node.y + 240);
  }
  return { width, height };
}

export function cloneGraph(graph: MaterialGraph): MaterialGraph {
  return {
    ...graph,
    meta: { ...graph.meta },
    nodes: graph.nodes.map(node => ({ ...node, params: { ...node.params } })),
    links: graph.links.map(link => ({ ...link }))
  };
}

export function clonePackage(pkg: MaterialPackage): MaterialPackage {
  return { ...pkg, graphs: pkg.graphs.map(cloneGraph) };
}

export function formatParamValue(spec: ParamSpec, value: ParamValue): string {
  if (typeof value === "number") {
    const precision = spec.precision ?? (spec.step && spec.step < 1 ? 3 : 0);
    const text = value.toFixed(precision);
    return spec.unit ? `${text}${spec.unit}` : text;
  }
  if (typeof value === "boolean") return value ? "On" : "Off";
  if (spec.type === "select") {
    return spec.options?.find(option => option.value === value)?.label ?? String(value);
  }
  return String(value);
}

/* ------------------------------------------------------------------ 模板 */

export type TemplateId =
  | "empty"
  | "pbr"
  | "brick"
  | "stone"
  | "wood"
  | "metal"
  | "rust"
  | "lava"
  | "marble"
  | "wicker"
  | "fabric"
  | "ground";

interface NodeSpec {
  key: string;
  kind: NodeKind;
  params?: ParamRecord;
}

interface WireSpec {
  from: string;
  fromPort: string;
  to: string;
  toPort: string;
}

function buildTemplate(
  name: string,
  template: TemplateId,
  nodes: NodeSpec[],
  wires: WireSpec[],
  meta: Partial<GraphMeta> = {}
): MaterialGraph {
  const graph: MaterialGraph = {
    id: uid("graph"),
    name,
    width: 1024,
    height: 1024,
    outputFormat: "16",
    seed: 0,
    meta: { category: "Surface", description: "", author: "", tags: "", ...meta },
    nodes: [],
    links: [],
    template
  };
  const byKey = new Map<string, GraphNode>();
  for (const spec of nodes) {
    const node = createNode(spec.kind, 0, 0, spec.params);
    node.id = spec.key;
    node.title = uniqueTitle(graph, node.title);
    byKey.set(spec.key, node);
    graph.nodes.push(node);
  }
  for (const wire of wires) {
    if (!byKey.has(wire.from) || !byKey.has(wire.to)) continue;
    graph.links.push({
      id: uid("link"),
      from: wire.from,
      fromPort: wire.fromPort,
      to: wire.to,
      toPort: wire.toPort
    });
  }
  autoLayout(graph);
  return graph;
}

const SEED_TEMPLATES: Record<Exclude<TemplateId, "empty" | "pbr">, (name: string) => MaterialGraph> = {
  brick: name =>
    buildTemplate(
      name,
      "brick",
      [
        { key: "brick", kind: "brick" },
        { key: "mottle", kind: "perlin", params: { scale: 22, octaves: 4, persistence: 0.55, seed: 7 } },
        {
          key: "tint",
          kind: "blend",
          params: { mode: "overlay", opacity: 0.4 }
        },
        { key: "speck", kind: "cells2", params: { scale: 48, thickness: 0.03, seed: 3 } },
        { key: "speckBlend", kind: "blend", params: { mode: "multiply", opacity: 0.22 } },
        { key: "height", kind: "levels", params: { inLow: 0.08, inHigh: 0.92, gamma: 1 } },
        { key: "normal", kind: "normal", params: { strength: 3.2 } },
        { key: "rough", kind: "levels", params: { inLow: 0, inHigh: 1, outLow: 0.58, outHigh: 0.86 } },
        { key: "ao", kind: "ao", params: { radius: 26, strength: 1.3 } },
        { key: "output", kind: "output" }
      ],
      [
        { from: "brick", fromPort: "color", to: "tint", toPort: "bg" },
        { from: "mottle", fromPort: "out", to: "tint", toPort: "fg" },
        { from: "tint", fromPort: "out", to: "speckBlend", toPort: "bg" },
        { from: "speck", fromPort: "out", to: "speckBlend", toPort: "fg" },
        { from: "brick", fromPort: "height", to: "height", toPort: "in" },
        { from: "brick", fromPort: "height", to: "normal", toPort: "height" },
        { from: "brick", fromPort: "height", to: "rough", toPort: "in" },
        { from: "brick", fromPort: "height", to: "ao", toPort: "height" },
        { from: "speckBlend", fromPort: "out", to: "output", toPort: "basecolor" },
        { from: "height", fromPort: "out", to: "output", toPort: "height" },
        { from: "normal", fromPort: "normal", to: "output", toPort: "normal" },
        { from: "rough", fromPort: "out", to: "output", toPort: "roughness" },
        { from: "ao", fromPort: "out", to: "output", toPort: "ao" }
      ],
      { description: "Red brick running bond with mottled mortar, beveled edges and baked height." }
    ),
  stone: name =>
    buildTemplate(
      name,
      "stone",
      [
        { key: "tiles", kind: "tiles", params: { tilesX: 4, tilesY: 5, gap: 0.03, bevel: 0.24, jitter: 0.3 } },
        { key: "mottle", kind: "perlin", params: { scale: 38, octaves: 5, seed: 12 } },
        { key: "grain", kind: "blend", params: { mode: "multiply", opacity: 0.3 } },
        { key: "height", kind: "levels", params: { inLow: 0.05, inHigh: 0.95 } },
        { key: "normal", kind: "normal", params: { strength: 2.8 } },
        { key: "rough", kind: "levels", params: { outLow: 0.5, outHigh: 0.82 } },
        { key: "ao", kind: "ao", params: { radius: 22, strength: 1.4 } },
        { key: "output", kind: "output" }
      ],
      [
        { from: "tiles", fromPort: "color", to: "grain", toPort: "bg" },
        { from: "mottle", fromPort: "out", to: "grain", toPort: "fg" },
        { from: "tiles", fromPort: "height", to: "height", toPort: "in" },
        { from: "tiles", fromPort: "height", to: "normal", toPort: "height" },
        { from: "tiles", fromPort: "height", to: "rough", toPort: "in" },
        { from: "tiles", fromPort: "height", to: "ao", toPort: "height" },
        { from: "grain", fromPort: "out", to: "output", toPort: "basecolor" },
        { from: "height", fromPort: "out", to: "output", toPort: "height" },
        { from: "normal", fromPort: "normal", to: "output", toPort: "normal" },
        { from: "rough", fromPort: "out", to: "output", toPort: "roughness" },
        { from: "ao", fromPort: "out", to: "output", toPort: "ao" }
      ],
      { description: "Weathered flagstones with jittered slabs, mineral mottling and baked occlusion." }
    ),
  wood: name =>
    buildTemplate(
      name,
      "wood",
      [
        { key: "wood", kind: "wood", params: { planks: 6, grain: 7, warp: 0.5, figure: 0.6 } },
        { key: "fuzz", kind: "perlin", params: { scale: 60, octaves: 3, seed: 4 } },
        { key: "grain", kind: "blend", params: { mode: "overlay", opacity: 0.16 } },
        { key: "height", kind: "levels", params: { inLow: 0.1, inHigh: 0.9 } },
        { key: "normal", kind: "normal", params: { strength: 2.1 } },
        { key: "rough", kind: "levels", params: { outLow: 0.42, outHigh: 0.7 } },
        { key: "ao", kind: "ao", params: { radius: 12, strength: 1 } },
        { key: "output", kind: "output" }
      ],
      [
        { from: "wood", fromPort: "color", to: "grain", toPort: "bg" },
        { from: "fuzz", fromPort: "out", to: "grain", toPort: "fg" },
        { from: "wood", fromPort: "height", to: "height", toPort: "in" },
        { from: "wood", fromPort: "height", to: "normal", toPort: "height" },
        { from: "wood", fromPort: "height", to: "rough", toPort: "in" },
        { from: "wood", fromPort: "height", to: "ao", toPort: "height" },
        { from: "grain", fromPort: "out", to: "output", toPort: "basecolor" },
        { from: "height", fromPort: "out", to: "output", toPort: "height" },
        { from: "normal", fromPort: "normal", to: "output", toPort: "normal" },
        { from: "rough", fromPort: "out", to: "output", toPort: "roughness" },
        { from: "ao", fromPort: "out", to: "output", toPort: "ao" }
      ],
      { description: "Warm oak planks with warped anisotropic grain and darkened seams." }
    ),
  metal: name =>
    buildTemplate(
      name,
      "metal",
      [
        {
          key: "tiles",
          kind: "tiles",
          params: {
            tilesX: 2,
            tilesY: 3,
            gap: 0.012,
            bevel: 0.08,
            jitter: 0.02,
            heightRandom: 0.04,
            colorA: "#3f6f9e",
            colorB: "#33608b",
            mortarColor: "#24384a"
          }
        },
        { key: "wear", kind: "perlin", params: { scale: 30, octaves: 4, seed: 9 } },
        { key: "scuff", kind: "blend", params: { mode: "overlay", opacity: 0.14 } },
        { key: "metallic", kind: "color", params: { color: "#ffffff" } },
        { key: "rough", kind: "levels", params: { outLow: 0.2, outHigh: 0.42 } },
        { key: "normal", kind: "normal", params: { strength: 1.1 } },
        { key: "ao", kind: "ao", params: { radius: 10, strength: 1.1 } },
        { key: "output", kind: "output" }
      ],
      [
        { from: "tiles", fromPort: "color", to: "scuff", toPort: "bg" },
        { from: "wear", fromPort: "out", to: "scuff", toPort: "fg" },
        { from: "wear", fromPort: "out", to: "rough", toPort: "in" },
        { from: "tiles", fromPort: "height", to: "normal", toPort: "height" },
        { from: "tiles", fromPort: "height", to: "ao", toPort: "height" },
        { from: "scuff", fromPort: "out", to: "output", toPort: "basecolor" },
        { from: "tiles", fromPort: "height", to: "output", toPort: "height" },
        { from: "normal", fromPort: "normal", to: "output", toPort: "normal" },
        { from: "rough", fromPort: "out", to: "output", toPort: "roughness" },
        { from: "metallic", fromPort: "out", to: "output", toPort: "metallic" },
        { from: "ao", fromPort: "out", to: "output", toPort: "ao" }
      ],
      { description: "Painted steel plates: low roughness, full metallic and subtle scuffing." }
    ),
  rust: name =>
    buildTemplate(
      name,
      "rust",
      [
        {
          key: "tiles",
          kind: "tiles",
          params: {
            tilesX: 2,
            tilesY: 3,
            gap: 0.02,
            bevel: 0.1,
            jitter: 0.06,
            heightRandom: 0.08,
            colorA: "#6b5a4a",
            colorB: "#4b3a2c",
            mortarColor: "#2a2018"
          }
        },
        { key: "patches", kind: "perlin", params: { scale: 7, octaves: 5, persistence: 0.6, seed: 21 } },
        {
          key: "rustColor",
          kind: "gradientMap",
          params: { colorA: "#4a2a17", colorB: "#a5532a", colorC: "#d99054" }
        },
        { key: "rustMix", kind: "blend", params: { mode: "overlay", opacity: 0.85 } },
        { key: "flake", kind: "noise", params: { scale: 120, seed: 5 } },
        { key: "flakeMix", kind: "blend", params: { mode: "multiply", opacity: 0.3 } },
        { key: "height", kind: "levels", params: { inLow: 0.05, inHigh: 0.95 } },
        { key: "normal", kind: "normal", params: { strength: 3 } },
        { key: "rough", kind: "levels", params: { outLow: 0.55, outHigh: 0.95 } },
        { key: "metallic", kind: "color", params: { color: "#b3b3b3" } },
        { key: "ao", kind: "ao", params: { radius: 20, strength: 1.5 } },
        { key: "output", kind: "output" }
      ],
      [
        { from: "patches", fromPort: "out", to: "rustColor", toPort: "in" },
        { from: "tiles", fromPort: "color", to: "rustMix", toPort: "bg" },
        { from: "rustColor", fromPort: "out", to: "rustMix", toPort: "fg" },
        { from: "rustMix", fromPort: "out", to: "flakeMix", toPort: "bg" },
        { from: "flake", fromPort: "out", to: "flakeMix", toPort: "fg" },
        { from: "tiles", fromPort: "height", to: "height", toPort: "in" },
        { from: "tiles", fromPort: "height", to: "normal", toPort: "height" },
        { from: "patches", fromPort: "out", to: "rough", toPort: "in" },
        { from: "tiles", fromPort: "height", to: "ao", toPort: "height" },
        { from: "flakeMix", fromPort: "out", to: "output", toPort: "basecolor" },
        { from: "height", fromPort: "out", to: "output", toPort: "height" },
        { from: "normal", fromPort: "normal", to: "output", toPort: "normal" },
        { from: "rough", fromPort: "out", to: "output", toPort: "roughness" },
        { from: "metallic", fromPort: "out", to: "output", toPort: "metallic" },
        { from: "ao", fromPort: "out", to: "output", toPort: "ao" }
      ],
      { description: "Oxidized steel: layered rust patches over scratched plates." }
    ),
  lava: name =>
    buildTemplate(
      name,
      "lava",
      [
        { key: "rock", kind: "perlin", params: { scale: 9, octaves: 6, persistence: 0.58, seed: 2 } },
        {
          key: "rockColor",
          kind: "gradientMap",
          params: { colorA: "#0d0b0a", colorB: "#1d1a16", colorC: "#3d352c" }
        },
        { key: "cracks", kind: "cells2", params: { scale: 5, thickness: 0.055, jitter: 0.85, seed: 11 } },
        {
          key: "glow",
          kind: "gradientMap",
          params: { colorA: "#000000", colorB: "#ff8a2a", colorC: "#ffe6a8" }
        },
        { key: "glowMask", kind: "levels", params: { inLow: 0.1, inHigh: 0.85, gamma: 0.7 } },
        { key: "surface", kind: "blend", params: { mode: "mix", opacity: 1 } },
        { key: "height", kind: "levels", params: { inLow: 0, inHigh: 1, outLow: 1, outHigh: 0 } },
        { key: "normal", kind: "normal", params: { strength: 4.2 } },
        { key: "rough", kind: "levels", params: { outLow: 0.7, outHigh: 0.95 } },
        { key: "ao", kind: "ao", params: { radius: 24, strength: 1.6 } },
        { key: "output", kind: "output" }
      ],
      [
        { from: "rock", fromPort: "out", to: "rockColor", toPort: "in" },
        { from: "cracks", fromPort: "out", to: "glowMask", toPort: "in" },
        { from: "glowMask", fromPort: "out", to: "glow", toPort: "in" },
        { from: "rockColor", fromPort: "out", to: "surface", toPort: "bg" },
        { from: "glow", fromPort: "out", to: "surface", toPort: "fg" },
        { from: "glowMask", fromPort: "out", to: "surface", toPort: "mask" },
        { from: "cracks", fromPort: "out", to: "height", toPort: "in" },
        { from: "cracks", fromPort: "out", to: "normal", toPort: "height" },
        { from: "cracks", fromPort: "out", to: "rough", toPort: "in" },
        { from: "cracks", fromPort: "out", to: "ao", toPort: "height" },
        { from: "surface", fromPort: "out", to: "output", toPort: "basecolor" },
        { from: "height", fromPort: "out", to: "output", toPort: "height" },
        { from: "normal", fromPort: "normal", to: "output", toPort: "normal" },
        { from: "rough", fromPort: "out", to: "output", toPort: "roughness" },
        { from: "glow", fromPort: "out", to: "output", toPort: "emissive" },
        { from: "ao", fromPort: "out", to: "output", toPort: "ao" }
      ],
      { description: "Basalt plates split by glowing seams. Emissive carries the lava." }
    ),
  marble: name =>
    buildTemplate(
      name,
      "marble",
      [
        { key: "grain", kind: "wood", params: { planks: 1, gap: 0, grain: 3.2, warp: 0.85, figure: 0.9 } },
        { key: "veins", kind: "perlin", params: { scale: 4, octaves: 6, persistence: 0.6, seed: 33 } },
        { key: "warp", kind: "warp", params: { intensity: 46, angle: 90 } },
        {
          key: "color",
          kind: "gradientMap",
          params: { colorA: "#f6f4ef", colorB: "#d6d2c9", colorC: "#6f6a61" }
        },
        { key: "contrast", kind: "levels", params: { inLow: 0.12, inHigh: 0.9, gamma: 0.75 } },
        { key: "normal", kind: "normal", params: { strength: 0.7 } },
        { key: "rough", kind: "levels", params: { outLow: 0.08, outHigh: 0.24 } },
        { key: "output", kind: "output" }
      ],
      [
        { from: "grain", fromPort: "height", to: "warp", toPort: "in" },
        { from: "veins", fromPort: "out", to: "warp", toPort: "warp" },
        { from: "warp", fromPort: "out", to: "contrast", toPort: "in" },
        { from: "contrast", fromPort: "out", to: "color", toPort: "in" },
        { from: "contrast", fromPort: "out", to: "normal", toPort: "height" },
        { from: "contrast", fromPort: "out", to: "rough", toPort: "in" },
        { from: "color", fromPort: "out", to: "output", toPort: "basecolor" },
        { from: "normal", fromPort: "normal", to: "output", toPort: "normal" },
        { from: "rough", fromPort: "out", to: "output", toPort: "roughness" }
      ],
      { description: "Polished white marble with warped grey veining." }
    ),
  wicker: name =>
    buildTemplate(
      name,
      "wicker",
      [
        { key: "weave", kind: "weave", params: { strands: 14, roundness: 0.55 } },
        { key: "fiber", kind: "perlin", params: { scale: 50, octaves: 3, seed: 6 } },
        { key: "fiberMix", kind: "blend", params: { mode: "overlay", opacity: 0.28 } },
        { key: "normal", kind: "normal", params: { strength: 3.4 } },
        { key: "rough", kind: "levels", params: { outLow: 0.55, outHigh: 0.85 } },
        { key: "ao", kind: "ao", params: { radius: 18, strength: 1.5 } },
        { key: "output", kind: "output" }
      ],
      [
        { from: "weave", fromPort: "color", to: "fiberMix", toPort: "bg" },
        { from: "fiber", fromPort: "out", to: "fiberMix", toPort: "fg" },
        { from: "weave", fromPort: "height", to: "normal", toPort: "height" },
        { from: "weave", fromPort: "height", to: "rough", toPort: "in" },
        { from: "weave", fromPort: "height", to: "ao", toPort: "height" },
        { from: "fiberMix", fromPort: "out", to: "output", toPort: "basecolor" },
        { from: "weave", fromPort: "height", to: "output", toPort: "height" },
        { from: "normal", fromPort: "normal", to: "output", toPort: "normal" },
        { from: "rough", fromPort: "out", to: "output", toPort: "roughness" },
        { from: "ao", fromPort: "out", to: "output", toPort: "ao" }
      ],
      { description: "Warm wicker strands woven over and under, with deep occlusion." }
    ),
  fabric: name =>
    buildTemplate(
      name,
      "fabric",
      [
        {
          key: "weave",
          kind: "weave",
          params: { strands: 26, roundness: 0.85, colorA: "#8b929c", colorB: "#4c545f" }
        },
        { key: "fuzz", kind: "noise", params: { scale: 160, seed: 8 } },
        { key: "fuzzMix", kind: "blend", params: { mode: "multiply", opacity: 0.16 } },
        { key: "normal", kind: "normal", params: { strength: 1.6 } },
        { key: "rough", kind: "levels", params: { outLow: 0.82, outHigh: 0.98 } },
        { key: "ao", kind: "ao", params: { radius: 8, strength: 1.2 } },
        { key: "output", kind: "output" }
      ],
      [
        { from: "weave", fromPort: "color", to: "fuzzMix", toPort: "bg" },
        { from: "fuzz", fromPort: "out", to: "fuzzMix", toPort: "fg" },
        { from: "weave", fromPort: "height", to: "normal", toPort: "height" },
        { from: "weave", fromPort: "height", to: "rough", toPort: "in" },
        { from: "weave", fromPort: "height", to: "ao", toPort: "height" },
        { from: "fuzzMix", fromPort: "out", to: "output", toPort: "basecolor" },
        { from: "weave", fromPort: "height", to: "output", toPort: "height" },
        { from: "normal", fromPort: "normal", to: "output", toPort: "normal" },
        { from: "rough", fromPort: "out", to: "output", toPort: "roughness" },
        { from: "ao", fromPort: "out", to: "output", toPort: "ao" }
      ],
      { description: "Tight woven fabric with a dusty micro-fibre and high roughness." }
    ),
  ground: name =>
    buildTemplate(
      name,
      "ground",
      [
        {
          key: "stones",
          kind: "tiles",
          params: {
            tilesX: 5,
            tilesY: 5,
            gap: 0.055,
            bevel: 0.22,
            jitter: 0.42,
            heightRandom: 0.6,
            colorA: "#7d7a70",
            colorB: "#54514a",
            mortarColor: "#2b2a24"
          }
        },
        { key: "mossMask", kind: "perlin", params: { scale: 6, octaves: 5, seed: 14 } },
        { key: "mossColor", kind: "gradientMap", params: { colorA: "#3c5327", colorB: "#6d8b3a", colorC: "#9bb35a" } },
        { key: "mossTint", kind: "levels", params: { inLow: 0.15, inHigh: 0.9, gamma: 1.2 } },
        { key: "ao", kind: "ao", params: { radius: 26, strength: 1.7 } },
        { key: "moss", kind: "blend", params: { mode: "mix", opacity: 0.92, invertMask: true } },
        { key: "height", kind: "levels", params: { inLow: 0.05, inHigh: 0.95 } },
        { key: "normal", kind: "normal", params: { strength: 3 } },
        { key: "rough", kind: "levels", params: { outLow: 0.72, outHigh: 0.95 } },
        { key: "output", kind: "output" }
      ],
      [
        { from: "mossMask", fromPort: "out", to: "mossTint", toPort: "in" },
        { from: "mossTint", fromPort: "out", to: "mossColor", toPort: "in" },
        { from: "mossTint", fromPort: "out", to: "moss", toPort: "mask" },
        { from: "stones", fromPort: "color", to: "moss", toPort: "bg" },
        { from: "mossColor", fromPort: "out", to: "moss", toPort: "fg" },
        { from: "stones", fromPort: "height", to: "ao", toPort: "height" },
        { from: "stones", fromPort: "height", to: "height", toPort: "in" },
        { from: "stones", fromPort: "height", to: "normal", toPort: "height" },
        { from: "stones", fromPort: "height", to: "rough", toPort: "in" },
        { from: "moss", fromPort: "out", to: "output", toPort: "basecolor" },
        { from: "height", fromPort: "out", to: "output", toPort: "height" },
        { from: "normal", fromPort: "normal", to: "output", toPort: "normal" },
        { from: "rough", fromPort: "out", to: "output", toPort: "roughness" },
        { from: "ao", fromPort: "out", to: "output", toPort: "ao" }
      ],
      { description: "Mossy ground: stone slabs with moss grown into the crevices." }
    )
};

export interface TemplateSpec {
  id: TemplateId;
  label: string;
  build: (name: string) => MaterialGraph;
}

export const TEMPLATES: TemplateSpec[] = [
  {
    id: "empty",
    label: "Empty",
    build: name => buildTemplate(name, "empty", [], [], { description: "A blank graph. Add nodes from the library." })
  },
  {
    id: "pbr",
    label: "PBR material (outputs only)",
    build: name =>
      buildTemplate(name, "pbr", [{ key: "output", kind: "output" }], [], {
        description: "Only the material output. Every channel uses its default until you connect something."
      })
  },
  ...(
    [
      ["brick", "Brick wall"],
      ["stone", "Stone tiles"],
      ["wood", "Wood planks"],
      ["metal", "Painted metal plates"],
      ["rust", "Rusty metal"],
      ["lava", "Lava rock"],
      ["marble", "Polished marble"],
      ["wicker", "Wicker weave"],
      ["fabric", "Woven fabric"],
      ["ground", "Mossy ground"]
    ] as Array<[Exclude<TemplateId, "empty" | "pbr">, string]>
  ).map(([id, label]) => ({ id, label, build: SEED_TEMPLATES[id] }))
];

export function templateSpec(id: TemplateId): TemplateSpec {
  return TEMPLATES.find(item => item.id === id) ?? TEMPLATES[0];
}

export function createGraphFromTemplate(id: TemplateId, name: string): MaterialGraph {
  return templateSpec(id).build(name);
}

export function createDefaultPackage(): MaterialPackage {
  const pkg: MaterialPackage = { id: uid("package"), name: "Untitled package", graphs: [] };
  const seeds: Array<[TemplateId, string]> = [
    ["brick", "Brick_wall"],
    ["wood", "Wood_planks"],
    ["stone", "Stone_tiles"],
    ["ground", "Mossy_ground"],
    ["lava", "Lava_rock"],
    ["marble", "Polished_marble"]
  ];
  for (const [template, name] of seeds) pkg.graphs.push(createGraphFromTemplate(template, name));
  return pkg;
}
