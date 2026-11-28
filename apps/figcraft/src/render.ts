/**
 * FigCraft 画布渲染器。
 *
 * 一棵设计稿节点树被渲染成真实 DOM：
 *   - 自动布局直接映射为 CSS flex / grid，文本量度、Hug/Fill 都由浏览器完成；
 *   - 填充、描边、效果、混合模式映射为 CSS；
 *   - 编组/画板/组件/实例共用同一套容器结构，实例从主组件展开；
 *   - 矢量节点用内联 SVG，直线用一条可命中的细条。
 *
 * 选择框、原型连线、画板标题等「不属于设计稿本身」的几何由 stage 在屏幕空间叠加。
 */

import {
  FONT_STACK,
  instanceTree,
  resolveFill,
  type DocNode,
  type Effect,
  type FigDocument,
  type Fill,
  type LayoutGrid,
  type Stroke
} from "./model";

export interface RenderOptions {
  /** canvas 会渲染布局网格与组件虚线框；preview / presentation 只渲染设计本身。 */
  mode?: "canvas" | "preview" | "presentation";
  /** 是否给节点打上 data-node-id（预览缩略图不需要）。 */
  identify?: boolean;
  /** 文本节点默认字体族（演示文档里可能覆盖）。 */
  resolveComponent?: (componentId: string) => DocNode | null;
}

const ALIGN_MAP: Record<string, string> = {
  start: "flex-start",
  center: "center",
  end: "flex-end",
  stretch: "stretch"
};

const JUSTIFY_MAP: Record<string, string> = {
  start: "flex-start",
  center: "center",
  end: "flex-end",
  "space-between": "space-between"
};

export function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function px(value: number): string {
  return `${Math.round(value * 100) / 100}px`;
}

/* ------------------------------------------------------------------ */
/* 填充 / 描边 / 效果 → CSS                                              */
/* ------------------------------------------------------------------ */

export function backgroundCss(doc: FigDocument, fills: Fill[]): string {
  const visible = fills.filter(fill => fill.visible && fill.type !== "none");
  if (!visible.length) return "transparent";
  const layers = visible.slice(0, 4).map(fill => {
    if (fill.type === "image" && fill.imageUrl) {
      const size = fill.scale === "fit" ? "contain" : fill.scale === "tile" ? "auto" : "cover";
      return `url("${fill.imageUrl}") center / ${size} no-repeat`;
    }
    if (fill.type === "solid") return resolveFill(doc, fill);
    // CSS 渐变的起点与角度和 Figma 一致：180deg 即自上而下。
    return resolveFill(doc, fill);
  });
  return layers.join(", ");
}

export function strokeShadow(doc: FigDocument, strokes: Stroke[]): string[] {
  return strokes
    .filter(stroke => stroke.visible && stroke.width > 0)
    .map(stroke => `inset 0 0 0 ${px(stroke.width)} ${resolveFill(doc, { ...placeholderFill(stroke.color), opacity: stroke.opacity })}`);
}

function placeholderFill(color: string): Fill {
  return { id: "stroke", type: "solid", color, opacity: 1, visible: true };
}

export function effectShadows(effects: Effect[]): string[] {
  return effects
    .filter(effect => effect.visible)
    .flatMap(effect => {
      if (effect.type === "blur" || effect.type === "background-blur") return [];
      const inset = effect.type === "inner-shadow" ? "inset " : "";
      const spread = effect.type === "inner-shadow" ? effect.spread : effect.spread;
      return [
        `${inset}${px(effect.x)} ${px(effect.y)} ${px(effect.blur)} ${px(spread)} ${rgba(
          effect.color,
          effect.opacity
        )}`
      ];
    });
}

export function blurFilter(effects: Effect[]): string {
  const blur = effects.filter(effect => effect.visible && effect.type === "blur").reduce((sum, effect) => sum + effect.blur, 0);
  if (blur <= 0) return "";
  return `blur(${px(blur)})`;
}

function rgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "").padEnd(6, "0").slice(0, 6);
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}

/* ------------------------------------------------------------------ */
/* 容器 / 子节点布局                                                     */
/* ------------------------------------------------------------------ */

export function layoutCss(node: DocNode): string {
  const style: string[] = [];
  const layout = node.autoLayout;
  if (!layout) return "";
  if (layout.grid) {
    style.push("display:grid");
    style.push(`grid-template-columns:repeat(${Math.max(1, layout.gridColumns)}, minmax(0, 1fr))`);
  } else {
    style.push("display:flex");
    style.push(`flex-direction:${layout.direction}`);
    if (layout.wrap) style.push("flex-wrap:wrap");
  }
  style.push(`gap:${px(layout.gap)}`);
  style.push(`padding:${px(layout.padding.top)} ${px(layout.padding.right)} ${px(layout.padding.bottom)} ${px(layout.padding.left)}`);
  if (!layout.grid) {
    style.push(`align-items:${ALIGN_MAP[layout.align] ?? "flex-start"}`);
    style.push(`justify-content:${JUSTIFY_MAP[layout.justify] ?? "flex-start"}`);
    style.push("align-content:flex-start");
  }
  return style.join(";");
}

/** 自动布局容器内子节点的尺寸规则。 */
export function childFlowCss(node: DocNode, parent: DocNode): string {
  const style: string[] = ["position:relative", "flex:0 0 auto"];
  const layout = parent.autoLayout!;
  if (layout.grid) {
    style.push("min-width:0");
    if (node.widthMode === "fill") style.push("width:100%");
    else if (node.widthMode === "hug") style.push("width:max-content");
    else style.push(`width:${px(node.width)}`);
    if (node.heightMode === "fill") style.push("height:100%");
    else if (node.heightMode === "hug") style.push("height:max-content");
    else style.push(`height:${px(node.height)}`);
    return style.join(";");
  }

  const row = layout.direction === "row";
  const mainMode = row ? node.widthMode : node.heightMode;
  const crossMode = row ? node.heightMode : node.widthMode;

  if (mainMode === "fill") {
    style.push("flex:1 1 0");
    if (row) style.push("min-width:0");
    else style.push("min-height:0");
  } else if (row) {
    style.push(node.widthMode === "hug" ? "width:max-content" : `width:${px(node.width)}`);
  } else {
    style.push(node.heightMode === "hug" ? "height:max-content" : `height:${px(node.height)}`);
  }

  if (crossMode === "fill") {
    style.push("align-self:stretch");
    if (row) style.push("width:100%");
    else style.push("height:100%");
  } else if (row) {
    style.push(node.heightMode === "hug" ? "height:max-content" : `height:${px(node.height)}`);
  } else {
    style.push(node.widthMode === "hug" ? "width:max-content" : `width:${px(node.width)}`);
  }
  return style.join(";");
}

export function absoluteCss(node: DocNode): string {
  return [`position:absolute`, `left:${px(node.x)}`, `top:${px(node.y)}`, `width:${px(node.width)}`, `height:${px(node.height)}`].join(
    ";"
  );
}

export function selfSizeCss(node: DocNode): string {
  const width = node.widthMode === "fixed" ? px(node.width) : node.widthMode === "hug" ? "max-content" : "100%";
  const height = node.heightMode === "fixed" ? px(node.height) : node.heightMode === "hug" ? "max-content" : "100%";
  return `width:${width};height:${height}`;
}

/* ------------------------------------------------------------------ */
/* 节点渲染                                                             */
/* ------------------------------------------------------------------ */

export interface NodeRenderResult {
  element: HTMLElement;
  /** 文本节点元素（供 stage 进入编辑态）。 */
  textElement?: HTMLElement;
}

function commonStyle(doc: FigDocument, node: DocNode, isFlowChild: boolean): string {
  const style: string[] = [];
  style.push(isFlowChild ? "" : absoluteCss(node));
  style.push(`opacity:${node.opacity}`);
  if (node.rotation) style.push(`transform:rotate(${node.rotation}deg)`);
  style.push(`transform-origin:center center`);
  style.push(`mix-blend-mode:${node.blendMode}`);
  if (node.visible === false) style.push("display:none");

  const background = backgroundCss(doc, node.fills);
  if (background !== "transparent") style.push(`background:${background}`);
  if (node.fills.some(fill => fill.visible && fill.type === "image")) style.push("background-size:cover");
  if (node.cornerRadius) style.push(`border-radius:${px(node.cornerRadius)}`);

  const shadows = [...strokeShadow(doc, node.strokes), ...effectShadows(node.effects)];
  if (shadows.length) style.push(`box-shadow:${shadows.join(", ")}`);
  const filter = blurFilter(node.effects);
  if (filter) style.push(`filter:${filter}`);
  return style.filter(Boolean).join(";");
}

function textStyle(doc: FigDocument, node: DocNode): string {
  const textFill = node.fills.find(fill => fill.visible && fill.type === "solid");
  const color = textFill ? resolveFill(doc, textFill) : "inherit";
  const style: string[] = [
    `font-family:${node.fontFamily || FONT_STACK}`,
    `font-size:${px(node.fontSize ?? 16)}`,
    `font-weight:${node.fontWeight ?? 400}`,
    `line-height:calc(${px(node.fontSize ?? 16)} * ${(node.lineHeight ?? 130) / 100})`,
    `letter-spacing:${px(node.letterSpacing ?? 0)}`,
    `color:${color}`,
    `text-align:${node.textAlign ?? "left"}`
  ];
  return style.join(";");
}

function textContent(node: DocNode): string {
  const text = node.text ?? "";
  switch (node.textCase) {
    case "upper":
      return text.toUpperCase();
    case "lower":
      return text.toLowerCase();
    case "title":
      return text.replace(/\w\S*/g, word => word.charAt(0).toUpperCase() + word.slice(1));
    default:
      return text;
  }
}

function vectorSvg(doc: FigDocument, node: DocNode): string {
  const w = Math.max(node.width, 1);
  const h = Math.max(node.height, 1);
  const viewWidth = node.viewBox ?? w;
  const viewHeight = node.viewBox ?? h;
  const fill = node.vectorStroke ? "none" : backgroundCss(doc, node.fills);
  const stroke = node.strokes.find(strokeItem => strokeItem.visible);
  const strokeAttrs = stroke
    ? ` stroke="${resolveFill(doc, { ...placeholderFill(stroke.color), opacity: stroke.opacity })}" stroke-width="${stroke.width}" stroke-linecap="round" stroke-linejoin="round"`
    : "";
  let shape: string;
  if (node.pathData) {
    shape = `<path d="${esc(node.pathData)}" fill="${node.vectorStroke ? "none" : fill}"${strokeAttrs}/>`;
  } else {
    const points = node.points ?? [];
    if (!points.length) return "";
    const d = points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x} ${point.y}`).join(" ");
    shape = `<path d="${d}${node.closed ? " Z" : ""}" fill="${fill}"${strokeAttrs}/>`;
  }
  return `<svg class="fc-vector" viewBox="0 0 ${viewWidth} ${viewHeight}" preserveAspectRatio="none" aria-hidden="true">${shape}</svg>`;
}

function renderGridOverlay(grid: LayoutGrid): HTMLElement {
  const layer = document.createElement("div");
  layer.className = "fc-grid-layer";
  layer.dataset.gridId = grid.id;
  if (grid.type === "grid") {
    layer.style.backgroundImage = `linear-gradient(to right, ${rgba(grid.color, 0.18)} 1px, transparent 1px), linear-gradient(to bottom, ${rgba(
      grid.color,
      0.18
    )} 1px, transparent 1px)`;
    layer.style.backgroundSize = `${grid.sectionSize ?? 8}px ${grid.sectionSize ?? 8}px`;
    return layer;
  }
  const cells = document.createElement("div");
  cells.className = "fc-grid-cells";
  const size = grid.count || 12;
  cells.style.display = "grid";
  cells.style.gridTemplateColumns = grid.type === "columns" ? `repeat(${size}, minmax(0, 1fr))` : "1fr";
  cells.style.gridTemplateRows = grid.type === "rows" ? `repeat(${size}, minmax(0, 1fr))` : "1fr";
  cells.style.gap = `${grid.gutter}px`;
  cells.style.padding = `0 ${grid.margin}px`;
  const total = grid.type === "rows" ? Math.max(1, size) : grid.type === "columns" ? Math.max(1, size) : 1;
  for (let index = 0; index < total; index += 1) {
    const cell = document.createElement("div");
    cell.className = "fc-grid-cell";
    cell.style.background = rgba(grid.color, 0.12);
    cells.appendChild(cell);
  }
  layer.appendChild(cells);
  return layer;
}

export function renderNode(doc: FigDocument, node: DocNode, options: RenderOptions = {}, parent: DocNode | null = null, depth = 0): HTMLElement {
  const mode = options.mode ?? "canvas";
  const isFlowChild = !!parent?.autoLayout;
  const element = document.createElement("div");
  element.className = `fc-node fc-node--${node.type}`;
  if (node.type === "text") element.classList.add("fc-text-node");
  if (node.type === "component" || node.type === "componentSet") element.classList.add("fc-node--master");
  if (node.type === "instance") element.classList.add("fc-node--instance");
  if (node.visible === false) element.classList.add("fc-node--hidden");
  if (node.locked) element.classList.add("fc-node--locked");
  if (options.identify !== false) element.dataset.nodeId = node.id;
  element.dataset.nodeType = node.type;

  const style = commonStyle(doc, node, isFlowChild);
  const extra = isFlowChild && parent ? childFlowCss(node, parent) : "";
  element.setAttribute("style", `${style};${extra}`);

  if (node.type === "text") {
    element.style.background = "transparent";
    element.style.whiteSpace = "pre-wrap";
    element.style.wordBreak = "break-word";
    element.style.overflow = "visible";
    element.style.setProperty("font-synthesis", "none");
    element.setAttribute("style", `${element.getAttribute("style")};${textStyle(doc, node)}`);
    if (!isFlowChild) element.setAttribute("style", `${element.getAttribute("style")};${selfSizeCss(node)}`);
    const text = document.createElement("div");
    text.className = "fc-text-content";
    text.textContent = textContent(node);
    element.appendChild(text);
    element.dataset.textId = node.id;
    return element;
  }

  if (node.type === "line") {
    element.style.height = "1px";
    element.style.setProperty("--fc-line-color", strokeColor(doc, node));
    element.style.setProperty("--fc-line-width", px(node.strokes[0]?.width ?? 1));
    element.classList.add("fc-line-node");
    return element;
  }

  if (node.type === "vector") {
    if (!isFlowChild) element.setAttribute("style", `${element.getAttribute("style")};${selfSizeCss(node)}`);
    element.style.background = "transparent";
    element.style.boxShadow = "none";
    element.innerHTML = vectorSvg(doc, node);
    return element;
  }

  if (node.type === "rect" || node.type === "ellipse") {
    if (node.type === "ellipse") element.style.borderRadius = "50%";
    if (!isFlowChild) element.setAttribute("style", `${element.getAttribute("style")};${selfSizeCss(node)}`);
    return element;
  }

  if (!["frame", "group", "component", "componentSet", "instance"].includes(node.type)) {
    return element;
  }

  if (!isFlowChild) element.setAttribute("style", `${element.getAttribute("style")};${selfSizeCss(node)}`);
  if (node.clipsContent) element.style.overflow = "hidden";

  // 自动布局容器把尺寸交给内容（Hug）或父级（Fill）。
  if (node.autoLayout) {
    if (node.widthMode === "hug") element.style.width = "max-content";
    if (node.heightMode === "hug") element.style.height = "auto";
  }

  if (node.fills.some(fill => fill.visible && fill.type === "image")) {
    element.style.backgroundSize = "cover";
    element.style.backgroundPosition = "center";
  }

  const children = node.type === "instance" ? instanceTree(doc, node) : node.children;
  if (node.autoLayout) {
    // 自动布局容器本身是 flex/grid；子节点直接参与排版，Hug 尺寸才能被浏览器算出来。
    element.style.cssText += `;${layoutCss(node)}`;
    for (const child of children) {
      const childElement = renderNode(doc, child, options, node, depth + 1);
      if (node.type === "instance") childElement.style.pointerEvents = "none";
      element.appendChild(childElement);
    }
  } else {
    const container = document.createElement("div");
    container.className = "fc-node__children";
    container.setAttribute("style", "position:absolute;inset:0");
    for (const child of children) {
      const childElement = renderNode(doc, child, options, node, depth + 1);
      if (node.type === "instance") childElement.style.pointerEvents = "none";
      container.appendChild(childElement);
    }
    element.appendChild(container);
  }

  if (mode === "canvas" && node.layoutGrids.length) {
    for (const grid of node.layoutGrids) {
      if (grid.visible) element.appendChild(renderGridOverlay(grid));
    }
  }
  return element;
}

function strokeColor(doc: FigDocument, node: DocNode): string {
  const stroke = node.strokes.find(item => item.visible);
  if (!stroke) return "transparent";
  return resolveFill(doc, { ...placeholderFill(stroke.color), opacity: stroke.opacity });
}

/* ------------------------------------------------------------------ */
/* 页面与缩略图                                                         */
/* ------------------------------------------------------------------ */

export function renderPage(doc: FigDocument, nodes: DocNode[], options: RenderOptions = {}): HTMLElement {
  const world = document.createElement("div");
  world.className = "fc-world";
  for (const node of nodes) {
    world.appendChild(renderNode(doc, node, { mode: "canvas", ...options }));
  }
  return world;
}

/**
 * 缩略图：按原始尺寸渲染，再整体缩放到指定盒子里。
 * 组件资源面板用 1 帧的时间换到「真的设计稿」预览。
 */
export function componentThumbnail(doc: FigDocument, node: DocNode, width: number, height: number): HTMLElement {
  const shell = document.createElement("div");
  shell.className = "fc-thumb";
  shell.style.width = `${width}px`;
  shell.style.height = `${height}px`;
  const inner = document.createElement("div");
  inner.className = "fc-thumb-inner";
  const rendered = renderNode(doc, node, { mode: "preview", identify: false });
  rendered.style.position = "relative";
  rendered.style.left = "0";
  rendered.style.top = "0";
  inner.appendChild(rendered);
  const scale = Math.min(width / Math.max(node.width, 1), height / Math.max(node.height, 1), 1);
  inner.style.width = `${node.width}px`;
  inner.style.height = `${node.height}px`;
  inner.style.transform = `translate(-50%, -50%) scale(${scale})`;
  shell.appendChild(inner);
  return shell;
}

/** 节点内容的纯 CSS 片段（检查器里的「复制 CSS」用）。 */
export function nodeCss(doc: FigDocument, node: DocNode): string {
  const lines: string[] = [];
  lines.push(`position: absolute;`);
  lines.push(`left: ${Math.round(node.x)}px;`);
  lines.push(`top: ${Math.round(node.y)}px;`);
  lines.push(`width: ${Math.round(node.width)}px;`);
  lines.push(`height: ${Math.round(node.height)}px;`);
  const background = backgroundCss(doc, node.fills);
  if (background !== "transparent") lines.push(`background: ${background};`);
  if (node.cornerRadius) lines.push(`border-radius: ${Math.round(node.cornerRadius)}px;`);
  if (node.opacity !== 1) lines.push(`opacity: ${node.opacity};`);
  if (node.type === "text") {
    lines.push(`font-family: ${(node.fontFamily || FONT_STACK).split(",")[0].replace(/"/g, "")};`);
    lines.push(`font-size: ${node.fontSize ?? 16}px;`);
    lines.push(`font-weight: ${node.fontWeight ?? 400};`);
    lines.push(`line-height: ${((node.fontSize ?? 16) * (node.lineHeight ?? 130)) / 100}px;`);
    if (node.letterSpacing) lines.push(`letter-spacing: ${node.letterSpacing}px;`);
    const fill = node.fills.find(item => item.visible && item.type === "solid");
    if (fill) lines.push(`color: ${resolveFill(doc, fill)};`);
    if (node.textAlign && node.textAlign !== "left") lines.push(`text-align: ${node.textAlign};`);
  }
  const shadows = [...strokeShadow(doc, node.strokes), ...effectShadows(node.effects)];
  if (shadows.length) lines.push(`box-shadow: ${shadows.join(", ")};`);
  return lines.join("\n");
}
