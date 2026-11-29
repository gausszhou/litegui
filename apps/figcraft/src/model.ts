/**
 * FigCraft 文档模型。
 *
 * 设计稿本身就是一棵可序列化的节点树：页面 → 画板/编组/组件 → 形状、文本、实例。
 * 这里只放「数据 + 纯函数」，不触碰 DOM；渲染、命中测试和检查器都建立在这套类型上。
 */

export type NodeType =
  | "frame"
  | "group"
  | "rect"
  | "ellipse"
  | "line"
  | "vector"
  | "text"
  | "component"
  | "componentSet"
  | "instance";

export type SizeMode = "fixed" | "hug" | "fill";
export type AlignMode = "left" | "hcenter" | "right" | "top" | "vcenter" | "bottom";
export type DistributeMode = "horizontal" | "vertical";
export type Tool =
  | "move"
  | "hand"
  | "frame"
  | "rect"
  | "ellipse"
  | "line"
  | "pen"
  | "text"
  | "comment"
  | "zoom";
export type EditorMode = "design" | "prototype" | "dev";
export type ThemeMode = "dark" | "light";
export type VariableMode = "light" | "dark";

export interface Vec2 {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/* ------------------------------------------------------------------ */
/* 填充、描边、效果                                                     */
/* ------------------------------------------------------------------ */

export interface GradientStop {
  offset: number;
  color: string;
}

export type FillType = "solid" | "linear" | "radial" | "image" | "none";

export interface Fill {
  id: string;
  type: FillType;
  /** 兜底色，绑定变量时作为预览色。 */
  color: string;
  opacity: number;
  visible: boolean;
  /** 变量 id；存在时颜色由变量模式决定。 */
  variable?: string;
  stops?: GradientStop[];
  angle?: number;
  imageUrl?: string;
  scale?: "fill" | "fit" | "tile";
}

export interface Stroke {
  id: string;
  color: string;
  opacity: number;
  visible: boolean;
  width: number;
  variable?: string;
  dash?: number[];
}

export type EffectType = "drop-shadow" | "inner-shadow" | "blur" | "background-blur";

export interface Effect {
  id: string;
  type: EffectType;
  x: number;
  y: number;
  blur: number;
  spread: number;
  color: string;
  opacity: number;
  visible: boolean;
}

export type BlendMode = "normal" | "multiply" | "screen" | "overlay" | "darken" | "lighten" | "color-dodge";

/* ------------------------------------------------------------------ */
/* 自动布局                                                             */
/* ------------------------------------------------------------------ */

export interface EdgePadding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface AutoLayout {
  direction: "row" | "column";
  wrap: boolean;
  /** 网格布局：wrap 为 true 且 grid 为 true 时按列数排布。 */
  grid: boolean;
  gridColumns: number;
  gap: number;
  padding: EdgePadding;
  /** 交叉轴对齐。 */
  align: "start" | "center" | "end" | "stretch";
  /** 主轴对齐。 */
  justify: "start" | "center" | "end" | "space-between";
}

export type LayoutGridType = "columns" | "rows" | "grid";

export interface LayoutGrid {
  id: string;
  type: LayoutGridType;
  count: number;
  gutter: number;
  margin: number;
  color: string;
  visible: boolean;
  /** 每格宽高比，仅 grid 使用。 */
  sectionSize?: number;
}

export interface VariantProperty {
  id: string;
  name: string;
  values: string[];
}

export interface Interaction {
  id: string;
  trigger: "click" | "hover" | "drag";
  action: "navigate" | "back";
  targetId?: string;
  transition: "instant" | "dissolve" | "slide-left" | "slide-right" | "slide-up" | "slide-down";
  duration: number;
  /** 点击热区：为空表示整个节点。 */
  preserveScroll: boolean;
}

export interface InstanceOverride {
  text?: string;
  fills?: Fill[];
  visible?: boolean;
  variantProps?: Record<string, string>;
}

/* ------------------------------------------------------------------ */
/* 节点                                                                 */
/* ------------------------------------------------------------------ */

export interface DocNode {
  id: string;
  type: NodeType;
  name: string;
  /** 相对父节点的坐标；自动布局子节点的 x/y 仅作为设计意图保留。 */
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  visible: boolean;
  locked: boolean;
  expanded: boolean;
  cornerRadius: number;
  fills: Fill[];
  strokes: Stroke[];
  effects: Effect[];
  blendMode: BlendMode;
  clipsContent: boolean;
  /** 自动布局容器；null 表示自由布局。 */
  autoLayout: AutoLayout | null;
  widthMode: SizeMode;
  heightMode: SizeMode;
  constraints: { horizontal: "left" | "right" | "center" | "scale"; vertical: "top" | "bottom" | "center" | "scale" };
  layoutGrids: LayoutGrid[];
  /** 文本 */
  text?: string;
  fontSize?: number;
  fontFamily?: string;
  fontWeight?: number;
  lineHeight?: number;
  letterSpacing?: number;
  textAlign?: "left" | "center" | "right" | "justify";
  textCase?: "none" | "upper" | "lower" | "title";
  /** 矢量 */
  points?: Vec2[];
  pathData?: string;
  /** 图标路径的 viewBox 边长（例如 24 网格图标）。 */
  viewBox?: number;
  closed?: boolean;
  vectorStroke?: boolean;
  /** 组件 / 实例 */
  componentId?: string;
  overrides?: Record<string, InstanceOverride>;
  variantProps?: Record<string, string>;
  variantProperties?: VariantProperty[];
  description?: string;
  /** 原型 */
  interactions: Interaction[];
  overflow?: "visible" | "hidden" | "scroll";
  /** 开发模式 */
  annotation?: string;
  devStatus?: "none" | "ready" | "in-progress";
  children: DocNode[];
}

export interface FigVariable {
  id: string;
  name: string;
  light: string;
  dark: string;
  /** 变量分类，仅用于侧栏分组。 */
  group: string;
}

export interface FigPage {
  id: string;
  name: string;
  children: DocNode[];
}

export interface CommentPin {
  id: string;
  pageId: string;
  x: number;
  y: number;
  text: string;
  author: string;
  createdAt: number;
  resolved: boolean;
}

export interface FigDocument {
  version: 1;
  id: string;
  name: string;
  pages: FigPage[];
  currentPageId: string;
  variables: FigVariable[];
  variableMode: VariableMode;
  comments: CommentPin[];
  updatedAt: number;
}

/* ------------------------------------------------------------------ */
/* 基础工具                                                             */
/* ------------------------------------------------------------------ */

let counter = 0;

export function uid(prefix = "n"): string {
  counter += 1;
  return `${prefix}${Date.now().toString(36).slice(-4)}${counter.toString(36)}`;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function round(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function fmt(value: number): string {
  return `${round(value, 2)}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

export const FONT_STACK =
  '"Inter", "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
export const MONO_STACK = '"JetBrains Mono", "SFMono-Regular", "Cascadia Code", Consolas, monospace';

export function hexToRgba(hex: string, alpha = 1): string {
  const value = hex.trim();
  if (value.startsWith("rgb")) {
    const match = value.match(/^rgba?\(([^)]+)\)$/);
    if (!match) return value;
    const parts = match[1].split(",").map(part => part.trim());
    const [r, g, b] = parts;
    const baseAlpha = parts[3] === undefined ? 1 : Number(parts[3]);
    return `rgba(${r}, ${g}, ${b}, ${round(Math.max(0, Math.min(1, baseAlpha * alpha)), 3)})`;
  }
  if (!value.startsWith("#")) return value;
  const clean = value.slice(1);
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map(char => char + char)
          .join("")
      : clean.padEnd(6, "0").slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16) || 0;
  const g = parseInt(full.slice(2, 4), 16) || 0;
  const b = parseInt(full.slice(4, 6), 16) || 0;
  return `rgba(${r}, ${g}, ${b}, ${round(alpha, 3)})`;
}

export function mixColor(a: string, b: string, t: number): string {
  const parse = (value: string) => {
    const clean = value.replace("#", "").padEnd(6, "0");
    return [parseInt(clean.slice(0, 2), 16), parseInt(clean.slice(2, 4), 16), parseInt(clean.slice(4, 6), 16)];
  };
  const [r1, g1, b1] = parse(a);
  const [r2, g2, b2] = parse(b);
  const channel = (x: number, y: number) => Math.round(x + (y - x) * t).toString(16).padStart(2, "0");
  return `#${channel(r1, r2)}${channel(g1, g2)}${channel(b1, b2)}`;
}

/* ------------------------------------------------------------------ */
/* 默认值与工厂                                                         */
/* ------------------------------------------------------------------ */

export function emptyFill(color = "#ffffff", type: FillType = "solid"): Fill {
  return { id: uid("f"), type, color, opacity: 1, visible: true };
}

export function emptyStroke(color = "#000000", width = 1): Stroke {
  return { id: uid("s"), color, opacity: 1, visible: true, width };
}

export function defaultAutoLayout(direction: "row" | "column" = "column"): AutoLayout {
  return {
    direction,
    wrap: false,
    grid: false,
    gridColumns: 2,
    gap: 12,
    padding: { top: 16, right: 16, bottom: 16, left: 16 },
    align: "start",
    justify: "start"
  };
}

export function layoutGrid(type: LayoutGridType = "columns"): LayoutGrid {
  return {
    id: uid("g"),
    type,
    count: type === "rows" ? 6 : 12,
    gutter: 20,
    margin: 16,
    color: "#ff4d8d",
    visible: true,
    sectionSize: 8
  };
}

export const TYPE_LABEL: Record<NodeType, string> = {
  frame: "画板",
  group: "编组",
  rect: "矩形",
  ellipse: "椭圆",
  line: "直线",
  vector: "矢量",
  text: "文本",
  component: "组件",
  componentSet: "组件集",
  instance: "实例"
};

export const TYPE_ICON: Record<NodeType, string> = {
  frame: "frame",
  group: "group",
  rect: "rect",
  ellipse: "ellipse",
  line: "line",
  vector: "pen",
  text: "text",
  component: "component",
  componentSet: "componentSet",
  instance: "instance"
};

export function isContainer(node: DocNode): boolean {
  return ["frame", "group", "component", "componentSet", "instance"].includes(node.type);
}

export function isText(node: DocNode): boolean {
  return node.type === "text";
}

export function isShape(node: DocNode): boolean {
  return ["rect", "ellipse", "line", "vector"].includes(node.type);
}

export function isAutoLayoutFrame(node: DocNode): boolean {
  return isContainer(node) && !!node.autoLayout;
}

export function createNode(type: NodeType, patch: Partial<DocNode> = {}): DocNode {
  const base: DocNode = {
    id: uid(),
    type,
    name: TYPE_LABEL[type],
    x: 0,
    y: 0,
    width: 100,
    height: 100,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    expanded: false,
    cornerRadius: 0,
    fills: type === "group" || type === "line" ? [] : [emptyFill(type === "text" ? "#111111" : "#d9d9d9")],
    strokes: [],
    effects: [],
    blendMode: "normal",
    clipsContent: false,
    autoLayout: null,
    widthMode: "fixed",
    heightMode: "fixed",
    constraints: { horizontal: "left", vertical: "top" },
    layoutGrids: [],
    interactions: [],
    children: []
  };

  switch (type) {
    case "frame":
      base.name = "画板";
      base.width = 390;
      base.height = 844;
      base.fills = [emptyFill("#ffffff")];
      base.clipsContent = true;
      base.overflow = "hidden";
      break;
    case "component":
      base.name = "组件";
      base.width = 160;
      base.height = 48;
      base.fills = [emptyFill("#0b7a5c")];
      base.cornerRadius = 8;
      base.clipsContent = true;
      break;
    case "componentSet":
      base.name = "组件集";
      base.width = 400;
      base.height = 200;
      base.fills = [];
      base.autoLayout = { ...defaultAutoLayout("row"), wrap: true, gap: 8, padding: { top: 8, right: 8, bottom: 8, left: 8 } };
      base.widthMode = "hug";
      base.heightMode = "hug";
      break;
    case "text":
      base.name = "文本";
      base.width = 200;
      base.height = 24;
      base.text = "文本";
      base.fontSize = 16;
      base.fontFamily = FONT_STACK;
      base.fontWeight = 400;
      base.lineHeight = 130;
      base.letterSpacing = 0;
      base.textAlign = "left";
      base.fills = [emptyFill("#111111")];
      break;
    case "line":
      base.name = "直线";
      base.width = 160;
      base.height = 0;
      base.strokes = [emptyStroke("#111111", 1)];
      break;
    case "vector":
      base.name = "矢量";
      base.width = 120;
      base.height = 80;
      base.fills = [emptyFill("#0b7a5c")];
      base.points = [
        { x: 0, y: 80 },
        { x: 40, y: 24 },
        { x: 80, y: 56 },
        { x: 120, y: 0 },
        { x: 120, y: 80 }
      ];
      base.closed = true;
      break;
    case "group":
      base.fills = [];
      break;
    default:
      break;
  }

  return { ...base, ...patch };
}

export function createText(text: string, patch: Partial<DocNode> = {}): DocNode {
  return createNode("text", { text, name: text.slice(0, 24) || "文本", ...patch });
}

export function createFrame(name: string, width: number, height: number, x: number, y: number, patch: Partial<DocNode> = {}): DocNode {
  return createNode("frame", { name, width, height, x, y, ...patch });
}

export function createInteraction(patch: Partial<Interaction> = {}): Interaction {
  return {
    id: uid("i"),
    trigger: "click",
    action: "navigate",
    transition: "dissolve",
    duration: 300,
    preserveScroll: false,
    ...patch
  };
}

/* ------------------------------------------------------------------ */
/* 树操作                                                               */
/* ------------------------------------------------------------------ */

export function walk(nodes: DocNode[], callback: (node: DocNode, parent: DocNode | null, depth: number) => void, parent: DocNode | null = null, depth = 0): void {
  for (const node of nodes) {
    callback(node, parent, depth);
    if (node.children.length) walk(node.children, callback, node, depth + 1);
  }
}

export function countNodes(nodes: DocNode[]): number {
  let total = 0;
  walk(nodes, () => {
    total += 1;
  });
  return total;
}

export function findNode(nodes: DocNode[], id: string | null | undefined): DocNode | null {
  if (!id) return null;
  for (const node of nodes) {
    if (node.id === id) return node;
    const nested = findNode(node.children, id);
    if (nested) return nested;
  }
  return null;
}

export function findParent(nodes: DocNode[], id: string, parent: DocNode | null = null): DocNode | null {
  for (const node of nodes) {
    if (node.id === id) return parent;
    const nested = findParent(node.children, id, node);
    if (nested) return nested;
  }
  return null;
}

export function pathToNode(nodes: DocNode[], id: string, trail: DocNode[] = []): DocNode[] | null {
  for (const node of nodes) {
    if (node.id === id) return [...trail, node];
    const nested = pathToNode(node.children, id, [...trail, node]);
    if (nested) return nested;
  }
  return null;
}

/** 跨页面查找父节点（组件实例的变体属性定义在主组件所在的页面）。 */
export function findParentInDocument(doc: FigDocument, id: string): DocNode | null {
  for (const page of doc.pages) {
    const parent = findParent(page.children, id);
    if (parent) return parent;
  }
  return null;
}

export function ancestorsOf(nodes: DocNode[], id: string): DocNode[] {
  return pathToNode(nodes, id)?.slice(0, -1) ?? [];
}

export function siblingsOf(nodes: DocNode[], id: string): DocNode[] {
  const parent = findParent(nodes, id);
  return parent ? parent.children : nodes;
}

export function removeNode(nodes: DocNode[], id: string): DocNode | null {
  const index = nodes.findIndex(node => node.id === id);
  if (index >= 0) return nodes.splice(index, 1)[0];
  for (const node of nodes) {
    const removed = removeNode(node.children, id);
    if (removed) return removed;
  }
  return null;
}

export function insertNode(nodes: DocNode[], node: DocNode, parentId: string | null, index?: number): void {
  const parent = parentId ? findNode(nodes, parentId) : null;
  const list = parent ? parent.children : nodes;
  if (index === undefined || index < 0 || index > list.length) list.push(node);
  else list.splice(index, 0, node);
}

export function cloneNode(node: DocNode, freshIds = false): DocNode {
  const copy: DocNode = JSON.parse(JSON.stringify(node));
  if (freshIds) reassignIds(copy);
  return copy;
}

function reassignIds(node: DocNode): void {
  node.id = uid();
  if (node.interactions) node.interactions = node.interactions.map(interaction => ({ ...interaction, id: uid("i") }));
  for (const child of node.children) reassignIds(child);
}

/** 复制一个子树，但保留内部 id 对应关系（用于实例覆盖）。 */
export function cloneTree(node: DocNode): DocNode {
  return JSON.parse(JSON.stringify(node)) as DocNode;
}

/** 节点所在页面。 */
export function pageOf(doc: FigDocument, id: string): FigPage | null {
  for (const page of doc.pages) {
    if (findNode(page.children, id)) return page;
  }
  return null;
}

export function currentPage(doc: FigDocument): FigPage {
  return doc.pages.find(page => page.id === doc.currentPageId) ?? doc.pages[0];
}

export function setNodeName(node: DocNode, name: string): void {
  node.name = name.trim() || TYPE_LABEL[node.type];
}

/** 编组时把子节点坐标转换为相对新父节点。 */
export function reparentChildrenIntoFrame(parent: DocNode, children: DocNode[], absoluteOf: (id: string) => Rect): void {
  for (const child of children) {
    const rect = absoluteOf(child.id);
    child.x = round(rect.x - parent.x, 2);
    child.y = round(rect.y - parent.y, 2);
  }
}

/* ------------------------------------------------------------------ */
/* 变量与颜色解析                                                       */
/* ------------------------------------------------------------------ */

export function variableOf(doc: FigDocument, id: string | null | undefined): FigVariable | null {
  if (!id) return null;
  return doc.variables.find(variable => variable.id === id) ?? null;
}

export function resolveColor(doc: FigDocument, color: string, variableId?: string): string {
  const variable = variableOf(doc, variableId);
  if (!variable) return color;
  return doc.variableMode === "light" ? variable.light : variable.dark;
}

export function resolveFill(doc: FigDocument, fill: Fill): string {
  if (fill.type === "none") return "transparent";
  if (fill.type === "solid") return hexToRgba(resolveColor(doc, fill.color, fill.variable), fill.opacity);
  if (fill.type === "image") return "transparent";
  const stops = fill.stops ?? [
    { offset: 0, color: fill.color },
    { offset: 1, color: "#ffffff" }
  ];
  const body = `${stops
    .map(stop => `${hexToRgba(resolveColor(doc, stop.color), fill.opacity)} ${round(stop.offset * 100)}%`)
    .join(", ")}`;
  return fill.type === "radial" ? `radial-gradient(circle at 50% 50%, ${body})` : `linear-gradient(${fill.angle ?? 180}deg, ${body})`;
}

export function fillPreview(doc: FigDocument, fill: Fill): string {
  if (fill.type === "solid") return resolveColor(doc, fill.color, fill.variable);
  if (fill.type === "linear" || fill.type === "radial") {
    const stops = fill.stops ?? [
      { offset: 0, color: fill.color },
      { offset: 1, color: "#ffffff" }
    ];
    const kind = fill.type === "radial" ? "radial-gradient(circle" : `linear-gradient(${fill.angle ?? 180}deg`;
    return `${kind}, ${stops.map(stop => `${resolveColor(doc, stop.color)} ${round(stop.offset * 100)}%`).join(", ")})`;
  }
  if (fill.type === "image" && fill.imageUrl) return `url("${fill.imageUrl}")`;
  return "transparent";
}

export function fillLabel(doc: FigDocument, fill: Fill): string {
  if (fill.variable) return variableOf(doc, fill.variable)?.name ?? "变量";
  if (fill.type === "solid") return resolveColor(doc, fill.color).toUpperCase();
  if (fill.type === "none") return "无";
  return fill.type === "linear" ? "线性渐变" : fill.type === "radial" ? "径向渐变" : "图片";
}

/* ------------------------------------------------------------------ */
/* 组件与实例                                                           */
/* ------------------------------------------------------------------ */

export function masterComponent(doc: FigDocument, node: DocNode | null): DocNode | null {
  if (!node) return null;
  if (node.type === "component") return node;
  const componentId = node.componentId;
  if (!componentId) return null;
  for (const page of doc.pages) {
    const master = findNode(page.children, componentId);
    if (master) return master;
  }
  return null;
}

/**
 * 实例的渲染树：以主组件的子节点为骨架，套用实例上的覆盖。
 * 返回的节点 id 被重写为 `instanceId:childId`，确保 DOM 命中测试唯一。
 */
export function instanceTree(doc: FigDocument, instance: DocNode): DocNode[] {
  const master = masterComponent(doc, instance);
  if (!master) return [];
  const overrides = instance.overrides ?? {};
  const clone = (node: DocNode, prefix: string): DocNode => {
    const override = overrides[node.id];
    const copy: DocNode = {
      ...cloneTree(node),
      id: `${prefix}:${node.id}`,
      x: node.x,
      y: node.y,
      width: node.width,
      height: node.height
    };
    if (override?.text !== undefined) copy.text = override.text;
    if (override?.fills) copy.fills = override.fills.map(fill => ({ ...fill }));
    copy.children = node.children.map(child => clone(child, prefix));
    return copy;
  };
  return master.children.map(child => clone(child, instance.id));
}

export function textDescendants(master: DocNode): DocNode[] {
  const texts: DocNode[] = [];
  walk(master.children, node => {
    if (node.type === "text") texts.push(node);
  });
  return texts;
}

export function detachInstance(node: DocNode): void {
  node.type = "frame";
  node.name = node.name.replace("实例", "画板");
  delete node.componentId;
  delete node.overrides;
  delete node.variantProps;
}

/* ------------------------------------------------------------------ */
/* 原型                                                                 */
/* ------------------------------------------------------------------ */

export function interactionTarget(doc: FigDocument, interaction: Interaction): DocNode | null {
  if (!interaction.targetId) return null;
  for (const page of doc.pages) {
    const node = findNode(page.children, interaction.targetId);
    if (node) return node;
  }
  return null;
}

export function flowsIn(_doc: FigDocument, page: FigPage): Array<{ source: DocNode; target: DocNode; interaction: Interaction }> {
  const flows: Array<{ source: DocNode; target: DocNode; interaction: Interaction }> = [];
  walk(page.children, node => {
    for (const interaction of node.interactions ?? []) {
      if (interaction.action !== "navigate" || !interaction.targetId) continue;
      const target = findNode(page.children, interaction.targetId);
      if (!target) continue;
      flows.push({ source: node, target, interaction });
    }
  });
  return flows;
}

/* ------------------------------------------------------------------ */
/* 文档                                                                 */
/* ------------------------------------------------------------------ */

export function createPage(name: string, children: DocNode[] = []): FigPage {
  return { id: uid("p"), name, children };
}

export function createDocument(name = "未命名"): FigDocument {
  const page = createPage("Page 1");
  return {
    version: 1,
    id: uid("doc"),
    name,
    pages: [page],
    currentPageId: page.id,
    variables: defaultVariables(),
    variableMode: "light",
    comments: [],
    updatedAt: Date.now()
  };
}

export function defaultVariables(): FigVariable[] {
  return [
    { id: "var-brand", name: "brand/primary", light: "#0b7a5c", dark: "#38d6a4", group: "品牌" },
    { id: "var-brand-soft", name: "brand/soft", light: "#e3f4ee", dark: "#123c33", group: "品牌" },
    { id: "var-surface", name: "surface", light: "#ffffff", dark: "#0e1520", group: "基础" },
    { id: "var-canvas", name: "surface/canvas", light: "#eff1ee", dark: "#0b111b", group: "基础" },
    { id: "var-text", name: "text/primary", light: "#111c17", dark: "#f2f7f5", group: "文字" },
    { id: "var-text-muted", name: "text/muted", light: "#64716b", dark: "#93a4ad", group: "文字" },
    { id: "var-line", name: "border/subtle", light: "#e2e6e1", dark: "#22303c", group: "描边" }
  ];
}

export function serializeDocument(doc: FigDocument): string {
  return JSON.stringify({ ...doc, updatedAt: Date.now() }, null, 2);
}

export function deserializeDocument(raw: string): FigDocument {
  const parsed = JSON.parse(raw) as FigDocument;
  if (!parsed || !Array.isArray(parsed.pages)) throw new Error("不是有效的 FigCraft 文件");
  const doc: FigDocument = {
    version: 1,
    id: parsed.id || uid("doc"),
    name: parsed.name || "未命名",
    pages: parsed.pages.map(page => ({
      id: page.id || uid("p"),
      name: page.name || "Page",
      children: Array.isArray(page.children) ? page.children : []
    })),
    currentPageId: parsed.currentPageId || parsed.pages[0]?.id,
    variables: Array.isArray(parsed.variables) && parsed.variables.length ? parsed.variables : defaultVariables(),
    variableMode: parsed.variableMode === "dark" ? "dark" : "light",
    comments: Array.isArray(parsed.comments) ? parsed.comments : [],
    updatedAt: parsed.updatedAt || Date.now()
  };
  for (const page of doc.pages) normalizeChildren(page.children);
  return doc;
}

function normalizeChildren(nodes: DocNode[]): void {
  for (const node of nodes) {
    node.visible ??= true;
    node.locked ??= false;
    node.opacity ??= 1;
    node.rotation ??= 0;
    node.fills ??= [];
    node.strokes ??= [];
    node.effects ??= [];
    node.interactions ??= [];
    node.layoutGrids ??= [];
    node.constraints ??= { horizontal: "left", vertical: "top" };
    node.autoLayout ??= null;
    node.widthMode ??= "fixed";
    node.heightMode ??= "fixed";
    node.cornerRadius ??= 0;
    node.children ??= [];
    normalizeChildren(node.children);
  }
}

/* ------------------------------------------------------------------ */
/* 命中与几何                                                           */
/* ------------------------------------------------------------------ */

export function rectOf(node: DocNode): Rect {
  return { x: node.x, y: node.y, width: node.width, height: node.height };
}

export function unionRects(rects: Rect[]): Rect {
  if (!rects.length) return { x: 0, y: 0, width: 0, height: 0 };
  const left = Math.min(...rects.map(rect => rect.x));
  const top = Math.min(...rects.map(rect => rect.y));
  const right = Math.max(...rects.map(rect => rect.x + rect.width));
  const bottom = Math.max(...rects.map(rect => rect.y + rect.height));
  return { x: left, y: top, width: right - left, height: bottom - top };
}

export function containsPoint(rect: Rect, point: Vec2): boolean {
  return point.x >= rect.x && point.x <= rect.x + rect.width && point.y >= rect.y && point.y <= rect.y + rect.height;
}

/** 从主组件克隆一个实例（复制结构样式，内容由 instanceTree 展开）。 */
export function createInstance(component: DocNode): DocNode {
  const instance = createNode("instance", {
    name: component.name,
    width: component.width,
    height: component.height,
    fills: JSON.parse(JSON.stringify(component.fills)) as Fill[],
    strokes: JSON.parse(JSON.stringify(component.strokes)) as Stroke[],
    effects: JSON.parse(JSON.stringify(component.effects)) as Effect[],
    clipsContent: component.clipsContent,
    cornerRadius: component.cornerRadius,
    autoLayout: component.autoLayout ? (JSON.parse(JSON.stringify(component.autoLayout)) as AutoLayout) : null,
    widthMode: "fixed",
    heightMode: "fixed",
    componentId: component.id,
    overrides: {},
    variantProps: component.variantProps ? { ...component.variantProps } : undefined
  });
  return instance;
}

/** 计算节点透明度（含父级）。 */
export function effectiveOpacity(nodes: DocNode[], id: string): number {
  const path = pathToNode(nodes, id);
  if (!path) return 1;
  return path.reduce((acc, node) => acc * (node.opacity ?? 1), 1);
}

/** 将颜色写入变量的两个模式。 */
export function updateVariableColor(doc: FigDocument, variableId: string, mode: VariableMode, color: string): void {
  const variable = variableOf(doc, variableId);
  if (!variable) return;
  variable[mode] = color;
}

/** 文档中引用某变量的填充数量（用于变量面板）。 */
export function variableUsage(doc: FigDocument, variableId: string): number {
  let total = 0;
  for (const page of doc.pages) {
    walk(page.children, node => {
      total += node.fills.filter(fill => fill.variable === variableId).length;
      total += node.strokes.filter(stroke => stroke.variable === variableId).length;
    });
  }
  return total;
}

/** 自动布局节点内、由浏览器计算出的位置会在渲染时写回模型（供对齐/测量使用）。 */
export function setComputedBox(node: DocNode, x: number, y: number, width: number, height: number): void {
  node.x = round(x, 2);
  node.y = round(y, 2);
  node.width = round(width, 2);
  node.height = round(height, 2);
}

/** 文本行高（px）。 */
export function textLineHeight(node: DocNode): number {
  const size = node.fontSize ?? 16;
  return Math.max(1, Math.round((size * (node.lineHeight ?? 130)) / 100));
}

/** 字体权重名称，用于树面板/代码导出。 */
export function weightLabel(weight: number | undefined): string {
  switch (weight ?? 400) {
    case 300:
      return "Light";
    case 400:
      return "Regular";
    case 500:
      return "Medium";
    case 600:
      return "Semibold";
    case 700:
      return "Bold";
    case 800:
      return "Extrabold";
    default:
      return `${weight ?? 400}`;
  }
}
