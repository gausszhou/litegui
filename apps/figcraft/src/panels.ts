/**
 * FigCraft 左右侧栏：页面/图层、组件资源、变量，以及设计/原型/开发检查器。
 *
 * 所有控件的交互都走 PanelHost：修改文档、记录历史、刷新画布。
 * 面板重建策略是「提交后整块重绘」，因此控件的 input 事件用于实时预览，
 * change / blur 才落历史，避免每输入一个字符就压一条撤销记录。
 */

import {
  TYPE_ICON,
  TYPE_LABEL,
  countNodes,
  defaultAutoLayout,
  fillLabel,
  fillPreview,
  findNode,
  findParent,
  findParentInDocument,
  fmt,
  isContainer,
  layoutGrid,
  masterComponent,
  resolveColor,
  textDescendants,
  uid,
  variableUsage,
  weightLabel,
  type AlignMode,
  type DistributeMode,
  type DocNode,
  type EditorMode,
  type FigDocument,
  type FigPage,
  type Effect,
  type FigVariable,
  type Fill,
  type Interaction,
  type Rect,
  type Stroke,
  type ThemeMode,
  type Tool,
  type VariableMode
} from "./model";
import { cssForNode, htmlForNode, reactForNode, tailwindForNode } from "./codegen";
import { icon } from "./icons";
import { componentThumbnail } from "./render";
import { copyToClipboard, openMenu, promptText } from "./overlay";
import { PropertyPanel, type PropertyFieldSchema, type PropertySectionSchema } from "@gausszhou/litegui-components";

export interface UiState {
  leftTab: "file" | "assets" | "variables";
  rightTab: "design" | "prototype" | "dev";
  layersQuery: string;
  codeTab: "css" | "react" | "tailwind" | "html";
  assetQuery: string;
}

export interface PanelHost {
  doc: FigDocument;
  page: FigPage;
  selection: string[];
  mode: EditorMode;
  tool: Tool;
  zoom: number;
  theme: ThemeMode;
  ui: UiState;
  selectedNode(): DocNode | null;
  setUi(patch: Partial<UiState>): void;
  setMode(mode: EditorMode): void;
  setSelection(ids: string[]): void;
  setTool(tool: Tool): void;
  edit(label: string, mutate: () => void): void;
  preview(): void;
  beginTransaction(label: string): void;
  endTransaction(changed: boolean): void;
  refreshPanels(): void;
  refreshAll(): void;
  pageRect(id: string): Rect;
  toast(message: string): void;
  focusNode(id: string): void;
  setZoom(zoom: number): void;
  zoomToFit(): void;
  zoomToSelection(): void;
  groupSelection(): void;
  ungroupSelection(): void;
  createComponent(): void;
  detachInstance(): void;
  duplicateSelection(): void;
  deleteSelection(): void;
  bringForward(): void;
  sendBackward(): void;
  addAutoLayout(): void;
  removeAutoLayout(): void;
  align(mode: AlignMode): void;
  distribute(axis: DistributeMode): void;
  createInstance(node: DocNode): void;
  present(frameId: string): void;
  share(): void;
  exportFrame(node: DocNode, format: "svg" | "png"): void;
  copySvg(node: DocNode): void;
  renamePage(id: string, name: string): void;
  addPage(): void;
  selectPage(id: string): void;
  setVariableMode(mode: VariableMode): void;
  addVariable(): void;
  updateVariable(id: string, patch: Partial<FigVariable>): void;
  deleteVariable(id: string): void;
  openNodeMenu(node: DocNode, anchor: HTMLElement): void;
  startPrototype(): void;
}

/* ------------------------------------------------------------------ */
/* DOM helpers                                                          */
/* ------------------------------------------------------------------ */

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function iconButton(name: string, title: string, onClick: () => void, className = ""): HTMLButtonElement {
  const button = el("button", `fc-icon-button${className ? ` ${className}` : ""}`);
  button.type = "button";
  button.title = title;
  button.innerHTML = icon(name, 14);
  button.addEventListener("click", event => {
    event.stopPropagation();
    onClick();
  });
  return button;
}

function field(label: string, control: HTMLElement, className = ""): HTMLElement {
  const row = el("label", `fc-field${className ? ` ${className}` : ""}`);
  if (label) {
    const caption = el("span", "fc-field__label", label);
    row.appendChild(caption);
  }
  row.appendChild(control);
  return row;
}

function numberInput(
  value: number,
  onChange: (value: number) => void,
  options: {
    min?: number;
    max?: number;
    step?: number;
    suffix?: string;
    title?: string;
    onLive?: (value: number) => void;
    className?: string;
    prop?: string;
  } = {}
): HTMLElement {
  const wrap = el("span", `fc-number${options.className ? ` ${options.className}` : ""}`);
  const input = el("input", "fc-number__input") as HTMLInputElement;
  input.type = "text";
  input.inputMode = "decimal";
  input.value = fmt(value);
  input.title = options.title ?? "";
  input.spellcheck = false;
  if (options.prop) input.dataset.prop = options.prop;
  input.addEventListener("keydown", event => {
    if (event.key === "Enter") {
      event.preventDefault();
      input.blur();
    }
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      const step = (options.step ?? 1) * (event.shiftKey ? 10 : 1) * (event.key === "ArrowUp" ? 1 : -1);
      const next = numberValue(input.value, value) + step;
      input.value = fmt(next);
      if (options.onLive) options.onLive(next);
      onChange(next);
    }
  });
  input.addEventListener("change", () => {
    const parsed = Number.parseFloat(input.value);
    onChange(Number.isFinite(parsed) ? parsed : value);
  });
  input.addEventListener("focus", () => input.select());
  wrap.appendChild(input);
  if (options.suffix) wrap.appendChild(el("span", "fc-number__suffix", options.suffix));
  return wrap;
}

function numberValue(raw: string, fallback: number): number {
  const parsed = Number.parseFloat(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function selectInput<T extends string>(
  options: Array<{ value: T; label: string }>,
  value: T,
  onChange: (value: T) => void,
  className = ""
): HTMLSelectElement {
  const select = el("select", `fc-select${className ? ` ${className}` : ""}`) as HTMLSelectElement;
  for (const option of options) {
    const node = el("option", "", option.label) as HTMLOptionElement;
    node.value = option.value;
    if (option.value === value) node.selected = true;
    select.appendChild(node);
  }
  select.addEventListener("change", () => onChange(select.value as T));
  return select;
}

function segmented<T extends string>(
  options: Array<{ value: T; label: string; icon?: string; title?: string }>,
  value: T,
  onChange: (value: T) => void,
  className = ""
): HTMLElement {
  const group = el("div", `fc-segmented${className ? ` ${className}` : ""}`);
  for (const option of options) {
    const button = el("button", `fc-segmented__item${option.value === value ? " is-active" : ""}`);
    button.type = "button";
    button.title = option.title ?? option.label;
    if (option.icon) button.innerHTML = icon(option.icon, 14);
    else button.textContent = option.label;
    button.addEventListener("click", () => {
      onChange(option.value);
    });
    group.appendChild(button);
  }
  return group;
}

function textInput(value: string, onChange: (value: string) => void, placeholder = ""): HTMLInputElement {
  const input = el("input", "fc-input") as HTMLInputElement;
  input.type = "text";
  input.value = value;
  input.placeholder = placeholder;
  input.spellcheck = false;
  input.addEventListener("keydown", event => {
    if (event.key === "Enter") {
      event.preventDefault();
      input.blur();
    }
  });
  input.addEventListener("change", () => onChange(input.value));
  return input;
}

function swatch(fill: Fill, doc: FigDocument): HTMLElement {
  const element = el("span", "fc-swatch");
  if (fill.type === "none") element.classList.add("is-none");
  else if (fill.type === "image") {
    element.classList.add("is-image");
    if (fill.imageUrl) element.style.backgroundImage = `url("${fill.imageUrl}")`;
  } else {
    const preview = fillPreview(doc, fill);
    element.style.background = preview;
    if (fill.type === "solid" && fill.opacity < 1) element.classList.add("is-checker");
  }
  return element;
}

function strokeSwatch(stroke: Stroke, doc: FigDocument): HTMLElement {
  const element = el("span", "fc-swatch");
  element.style.background = resolveColor(doc, stroke.color, stroke.variable);
  return element;
}

/* ------------------------------------------------------------------ */
/* 属性面板 schema 辅助                                                 */
/* ------------------------------------------------------------------ */

type PanelFieldType = PropertyFieldSchema["type"];

/** 检查器分区：figcraft 的分区不可折叠，表头保持与旧面板一致。 */
function figSection(
  id: string,
  title: string,
  fields: PropertyFieldSchema[],
  extra: Partial<PropertySectionSchema> = {}
): PropertySectionSchema {
  return { id, title, collapsible: false, fields, ...extra };
}

function panelField(
  key: string,
  label: string,
  type: PanelFieldType,
  value: unknown,
  extra: Partial<PropertyFieldSchema> = {}
): PropertyFieldSchema {
  return { key, label, type, value, ...extra };
}

function panelNumber(
  key: string,
  label: string,
  value: number,
  onCommit: (value: number) => void,
  options: { unit?: string; min?: number; max?: number; step?: number } = {}
): PropertyFieldSchema {
  return panelField(key, label, "number", value, {
    ...options,
    onCommit: raw => onCommit(Number(raw))
  });
}

function panelSelect<T extends string>(
  key: string,
  label: string,
  options: Array<{ value: T; label: string }>,
  value: T,
  onCommit: (value: T) => void
): PropertyFieldSchema {
  return panelField(key, label, "select", value, {
    options: options.map(option => ({ value: option.value, label: option.label })),
    onCommit: raw => onCommit(String(raw) as T)
  });
}

/** 整行自定义控件（按钮组、油漆行、代码块等），标签留空、占满整行。 */
function panelCustom(key: string, render: () => HTMLElement): PropertyFieldSchema {
  return {
    key,
    label: "",
    type: "custom",
    render: () => {
      const wrapper = document.createElement("div");
      wrapper.className = "fc-panel-widget";
      wrapper.appendChild(render());
      return wrapper;
    }
  };
}

function panelHint(key: string, text: string): PropertyFieldSchema {
  return panelCustom(key, () => el("p", "fc-hint", text));
}

const SIZE_MODE_OPTIONS: Array<{ value: DocNode["widthMode"]; label: string }> = [
  { value: "fixed", label: "固定" },
  { value: "hug", label: "Hug" },
  { value: "fill", label: "Fill" }
];

const HORIZONTAL_CONSTRAINTS: Array<{ value: DocNode["constraints"]["horizontal"]; label: string }> = [
  { value: "left", label: "左" },
  { value: "right", label: "右" },
  { value: "center", label: "居中" },
  { value: "scale", label: "缩放" }
];

const VERTICAL_CONSTRAINTS: Array<{ value: DocNode["constraints"]["vertical"]; label: string }> = [
  { value: "top", label: "上" },
  { value: "bottom", label: "下" },
  { value: "center", label: "居中" },
  { value: "scale", label: "缩放" }
];

const ALIGN_OPTIONS: Array<{ value: NonNullable<DocNode["autoLayout"]>["align"]; label: string }> = [
  { value: "start", label: "起始" },
  { value: "center", label: "居中" },
  { value: "end", label: "末尾" },
  { value: "stretch", label: "拉伸" }
];

const JUSTIFY_OPTIONS: Array<{ value: NonNullable<DocNode["autoLayout"]>["justify"]; label: string }> = [
  { value: "start", label: "紧凑" },
  { value: "center", label: "居中" },
  { value: "end", label: "末尾" },
  { value: "space-between", label: "两端" }
];

const BLEND_MODE_OPTIONS: Array<{ value: DocNode["blendMode"]; label: string }> = [
  { value: "normal", label: "正常" },
  { value: "multiply", label: "正片叠底" },
  { value: "screen", label: "滤色" },
  { value: "overlay", label: "叠加" },
  { value: "darken", label: "变暗" },
  { value: "lighten", label: "变亮" },
  { value: "color-dodge", label: "颜色减淡" }
];

const FONT_OPTIONS: Array<{ value: string; label: string }> = [
  { value: `"Inter", "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif`, label: "Inter" },
  { value: `"SF Pro Display", -apple-system, "PingFang SC", sans-serif`, label: "SF Pro" },
  { value: `"Georgia", "Songti SC", serif`, label: "Georgia" },
  { value: `"JetBrains Mono", Consolas, monospace`, label: "Mono" }
];

const WEIGHT_OPTIONS: Array<{ value: string; label: string }> = [300, 400, 500, 600, 700, 800].map(weight => ({
  value: `${weight}`,
  label: weightLabel(weight)
}));

const TEXT_CASE_OPTIONS: Array<{ value: NonNullable<DocNode["textCase"]>; label: string }> = [
  { value: "none", label: "默认" },
  { value: "upper", label: "大写" },
  { value: "lower", label: "小写" },
  { value: "title", label: "标题" }
];

const LAYOUT_GRID_TYPE_OPTIONS: Array<{ value: DocNode["layoutGrids"][number]["type"]; label: string }> = [
  { value: "columns", label: "列" },
  { value: "rows", label: "行" },
  { value: "grid", label: "网格" }
];

const OVERFLOW_OPTIONS: Array<{ value: NonNullable<DocNode["overflow"]>; label: string }> = [
  { value: "hidden", label: "不滚动" },
  { value: "visible", label: "随父级" },
  { value: "scroll", label: "垂直滚动" }
];

const DEV_STATUS_OPTIONS: Array<{ value: "none" | "in-progress" | "ready"; label: string }> = [
  { value: "none", label: "未标记" },
  { value: "in-progress", label: "开发中" },
  { value: "ready", label: "Ready for dev" }
];

/* ------------------------------------------------------------------ */
/* Sidebars                                                            */
/* ------------------------------------------------------------------ */

export class Sidebars {
  private host: PanelHost;
  private left: HTMLElement;
  private right: HTMLElement;

  constructor(left: HTMLElement, right: HTMLElement, host: PanelHost) {
    this.left = left;
    this.right = right;
    this.host = host;
  }

  render(): void {
    const leftScroll = this.left.scrollTop;
    // 检查器主体是 `.fc-inspector`（PropertyPanel 根节点），滚动位置要单独还原。
    const previousPanel = this.right.querySelector<HTMLElement>(".fc-inspector");
    const rightScroll = previousPanel ? previousPanel.scrollTop : this.right.scrollTop;
    this.left.innerHTML = "";
    this.right.innerHTML = "";
    this.renderLeft();
    this.renderRight();
    this.left.scrollTop = leftScroll;
    const panel = this.right.querySelector<HTMLElement>(".fc-inspector");
    if (panel) {
      const restore = () => (panel.scrollTop = rightScroll);
      restore();
      if (rightScroll > 0) requestAnimationFrame(() => requestAnimationFrame(restore));
    } else {
      this.right.scrollTop = rightScroll;
    }
  }

  /* ------------------------------ 左侧 ------------------------------ */

  private renderLeft(): void {
    const host = this.host;
    const head = el("div", "fc-side-head");
    const file = el("div", "fc-side-file");
    const title = el("div", "fc-side-file__name", host.doc.name);
    const sub = el("div", "fc-side-file__sub", "Drafts");
    file.append(title, sub);
    const collapse = iconButton("chevronLeft", "收起侧栏", () => host.toast("侧栏已固定"));
    head.append(file, collapse);
    this.left.appendChild(head);

    if (host.ui.leftTab === "file") this.renderFileTab();
    else if (host.ui.leftTab === "assets") this.renderAssetsTab();
    else this.renderVariablesTab();
  }

  private renderFileTab(): void {
    const host = this.host;
    const pagesSection = el("div", "fc-side-section");
    const pagesHead = el("header", "fc-side-section__header");
    pagesHead.innerHTML = `<span>页面</span><span class="fc-side-section__count">${host.doc.pages.length}</span>`;
    const pageSearch = iconButton("search", "搜索页面", () => host.toast("页面搜索尚未实现"));
    const addPage = iconButton("plus", "新建页面", () => host.addPage());
    const tools = el("div", "fc-side-section__tools");
    tools.append(pageSearch, addPage);
    pagesHead.appendChild(tools);
    pagesSection.appendChild(pagesHead);

    const pageList = el("div", "fc-pages");
    for (const page of host.doc.pages) {
      const row = el("button", `fc-page-row${page.id === host.page.id ? " is-active" : ""}`);
      row.type = "button";
      const label = el("span", "fc-page-row__name", page.name);
      row.appendChild(label);
      row.addEventListener("click", () => host.selectPage(page.id));
      row.addEventListener("dblclick", async () => {
        const name = await promptText({ title: "重命名页面", value: page.name });
        if (name) host.renamePage(page.id, name);
      });
      pageList.appendChild(row);
    }
    pagesSection.appendChild(pageList);
    this.left.appendChild(pagesSection);

    const layersSection = el("div", "fc-side-section fc-side-section--grow");
    const layersHead = el("header", "fc-side-section__header");
    layersHead.innerHTML = `<span>图层</span>`;
    const layersTools = el("div", "fc-side-section__tools");
    const searchButton = iconButton("search", "搜索图层", () => {
      const query = window.prompt("按名称筛选图层", host.ui.layersQuery);
      if (query !== null) host.setUi({ layersQuery: query });
    });
    const addMenu = iconButton("plus", "新建图层", () => {
      openMenu(addMenu, [
        { label: "新建画板", icon: "frame", shortcut: "F", action: () => host.setTool("frame") },
        { label: "新建矩形", icon: "rect", shortcut: "R", action: () => host.setTool("rect") },
        { label: "新建椭圆", icon: "ellipse", shortcut: "O", action: () => host.setTool("ellipse") },
        { label: "新建文本", icon: "text", shortcut: "T", action: () => host.setTool("text") },
        { separator: true },
        { label: "新建页面", icon: "pages", action: () => host.addPage() }
      ]);
    });
    layersTools.append(searchButton, addMenu);
    layersHead.appendChild(layersTools);
    layersSection.appendChild(layersHead);

    if (host.ui.layersQuery) {
      const chip = el("div", "fc-query-chip");
      chip.innerHTML = `<span>${host.ui.layersQuery}</span>`;
      const clear = iconButton("close", "清除筛选", () => host.setUi({ layersQuery: "" }));
      chip.appendChild(clear);
      layersSection.appendChild(chip);
    }

    const tree = el("div", "fc-tree");
    if (!host.page.children.length) {
      const empty = el("div", "fc-tree-empty", "当前页面还没有图层");
      tree.appendChild(empty);
    }
    const renderNode = (node: DocNode, depth: number) => {
      const row = this.layerRow(node, depth);
      if (row) tree.appendChild(row);
      if (node.expanded && node.children.length) {
        for (const child of [...node.children].reverse()) renderNode(child, depth + 1);
      }
    };
    for (const node of [...host.page.children].reverse()) {
      if (host.ui.layersQuery && !matchQuery(node, host.ui.layersQuery)) continue;
      renderNode(node, 0);
    }
    layersSection.appendChild(tree);
    this.left.appendChild(layersSection);

    const footer = el("div", "fc-side-footer");
    const components = el("button", "fc-side-footer__row");
    components.type = "button";
    components.innerHTML = `${icon("component", 13)}<span>组件</span><span class="fc-side-footer__count">${
      countComponents(host.doc)
    }</span>`;
    components.addEventListener("click", () => host.setUi({ leftTab: "assets" }));
    footer.appendChild(components);
    this.left.appendChild(footer);
  }

  private layerRow(node: DocNode, depth: number): HTMLElement | null {
    const host = this.host;
    const row = el("div", `fc-layer-row${host.selection.includes(node.id) ? " is-selected" : ""}`);
    row.style.paddingLeft = `${8 + depth * 12}px`;
    row.dataset.nodeId = node.id;

    const caret = el("button", "fc-layer-row__caret");
    caret.type = "button";
    if (node.children.length) {
      caret.innerHTML = icon(node.expanded ? "chevronDown" : "chevronRight", 10);
      caret.addEventListener("click", event => {
        event.stopPropagation();
        node.expanded = !node.expanded;
        host.refreshPanels();
      });
    } else {
      caret.classList.add("is-empty");
    }
    row.appendChild(caret);

    const glyph = el("span", "fc-layer-row__icon");
    glyph.innerHTML = icon(TYPE_ICON[node.type], 13);
    row.appendChild(glyph);

    const name = el("span", "fc-layer-row__name", node.name);
    if (node.visible === false) name.classList.add("is-hidden");
    row.appendChild(name);

    const tools = el("span", "fc-layer-row__tools");
    const visible = iconButton(node.visible ? "eye" : "eyeOff", node.visible ? "隐藏" : "显示", () => {
      host.edit("切换可见性", () => {
        node.visible = !node.visible;
      });
    }, node.visible ? "" : "is-off");
    const lock = iconButton(node.locked ? "lock" : "unlock", node.locked ? "解锁" : "锁定", () => {
      host.edit("切换锁定", () => {
        node.locked = !node.locked;
      });
    }, node.locked ? "is-on" : "");
    tools.append(visible, lock);
    row.appendChild(tools);

    row.addEventListener("click", event => {
      if (event.shiftKey || event.metaKey || event.ctrlKey) {
        const next = host.selection.includes(node.id)
          ? host.selection.filter(id => id !== node.id)
          : [...host.selection, node.id];
        host.setSelection(next);
      } else {
        host.setSelection([node.id]);
      }
    });
    row.addEventListener("dblclick", async event => {
      event.stopPropagation();
      const name = await promptText({ title: "重命名图层", value: node.name });
      if (name) {
        node.name = name;
        host.edit("重命名图层", () => undefined);
      }
    });
    row.addEventListener("contextmenu", event => {
      event.preventDefault();
      host.setSelection([node.id]);
      host.openNodeMenu(node, row);
    });
    return row;
  }

  private renderAssetsTab(): void {
    const host = this.host;
    const head = el("div", "fc-side-section");
    const header = el("header", "fc-side-section__header");
    header.innerHTML = `<span>资源</span>`;
    const tools = el("div", "fc-side-section__tools");
    tools.appendChild(iconButton("search", "搜索资源", () => {
      const query = window.prompt("搜索组件", host.ui.assetQuery);
      if (query !== null) host.setUi({ assetQuery: query });
    }));
    header.appendChild(tools);
    head.appendChild(header);

    const search = el("div", "fc-search");
    search.innerHTML = icon("search", 13);
    const searchInput = el("input") as HTMLInputElement;
    searchInput.placeholder = "搜索资源";
    searchInput.value = host.ui.assetQuery;
    searchInput.addEventListener("input", () => host.setUi({ assetQuery: searchInput.value }));
    search.appendChild(searchInput);
    head.appendChild(search);
    this.left.appendChild(head);

    const components: Array<{ node: DocNode; page: FigPage }> = [];
    const sets: Array<{ node: DocNode; page: FigPage }> = [];
    for (const page of host.doc.pages) {
      const visit = (node: DocNode) => {
        if (node.type === "component") components.push({ node, page });
        if (node.type === "componentSet") sets.push({ node, page });
        for (const child of node.children) visit(child);
      };
      for (const node of page.children) visit(node);
    }
    const list = el("div", "fc-assets");
    if (!components.length && !sets.length) {
      list.appendChild(el("div", "fc-tree-empty", "选择图层后执行「创建组件」即可复用"));
    }
    for (const { node, page } of sets) {
      const card = el("div", "fc-asset-set");
      const cardHead = el("div", "fc-asset-set__head");
      cardHead.innerHTML = `${icon("componentSet", 13)}<span>${node.name}</span>`;
      cardHead.addEventListener("click", () => {
        host.selectPage(page.id);
        host.setSelection([node.id]);
        host.focusNode(node.id);
      });
      card.appendChild(cardHead);
      const variants = el("div", "fc-asset-set__variants");
      for (const variant of node.children.filter(child => child.type === "component")) {
        const tile = el("button", "fc-asset-variant");
        tile.type = "button";
        const preview = componentThumbnail(host.doc, variant, 86, 40);
        tile.appendChild(preview);
        const label = el("span", "fc-asset-variant__label", variant.name);
        tile.appendChild(label);
        tile.title = `${variant.name}（双击创建实例）`;
        tile.addEventListener("dblclick", () => host.createInstance(variant));
        variants.appendChild(tile);
      }
      card.appendChild(variants);
      list.appendChild(card);
    }

    if (components.length) {
      const headerRow = el("div", "fc-assets__group", "本地组件");
      list.appendChild(headerRow);
      const grid = el("div", "fc-asset-grid");
      for (const { node, page } of components) {
        if (host.ui.assetQuery && !node.name.toLowerCase().includes(host.ui.assetQuery.toLowerCase())) continue;
        const card = el("button", "fc-asset-card");
        card.type = "button";
        const preview = componentThumbnail(host.doc, node, 108, 56);
        card.appendChild(preview);
        const label = el("span", "fc-asset-card__name", node.name);
        card.appendChild(label);
        const meta = el("span", "fc-asset-card__meta", `${Math.round(node.width)} × ${Math.round(node.height)}`);
        card.appendChild(meta);
        card.title = "单击选中 · 双击创建实例";
        card.addEventListener("click", () => {
          host.selectPage(page.id);
          host.setSelection([node.id]);
          host.focusNode(node.id);
        });
        card.addEventListener("dblclick", () => host.createInstance(node));
        const place = iconButton("instance", "放置实例", () => host.createInstance(node), "fc-asset-card__place");
        card.appendChild(place);
        grid.appendChild(card);
      }
      list.appendChild(grid);
    }
    this.left.appendChild(list);
  }

  private renderVariablesTab(): void {
    const host = this.host;
    const sectionHead = el("div", "fc-side-section");
    const header = el("header", "fc-side-section__header");
    header.innerHTML = `<span>变量</span>`;
    const tools = el("div", "fc-side-section__tools");
    tools.appendChild(iconButton("plus", "新建变量", () => host.addVariable()));
    header.appendChild(tools);
    sectionHead.appendChild(header);

    const modes = el("div", "fc-variable-modes");
    modes.appendChild(el("span", "fc-variable-modes__label", "模式"));
    modes.appendChild(
      segmented(
        [
          { value: "light" as const, label: "Light" },
          { value: "dark" as const, label: "Dark" }
        ],
        host.doc.variableMode,
        mode => host.setVariableMode(mode)
      )
    );
    sectionHead.appendChild(modes);
    this.left.appendChild(sectionHead);

    const groups = new Map<string, FigVariable[]>();
    for (const variable of host.doc.variables) {
      const list = groups.get(variable.group) ?? [];
      list.push(variable);
      groups.set(variable.group, list);
    }
    const body = el("div", "fc-side-section fc-side-section--grow");
    for (const [group, variables] of groups) {
      const groupHead = el("div", "fc-assets__group", group);
      body.appendChild(groupHead);
      for (const variable of variables) {
        const row = el("div", `fc-variable-row${host.doc.variableMode === "light" ? "" : " is-dark"}`);
        row.appendChild(el("span", "fc-variable-row__name", variable.name));
        const usage = el("span", "fc-variable-row__usage", `${variableUsage(host.doc, variable.id)}`);
        row.appendChild(usage);
        const colorWrap = el("span", "fc-variable-row__colors");
        for (const mode of ["light", "dark"] as const) {
          const input = el("input", "fc-color-dot") as HTMLInputElement;
          input.type = "color";
          input.value = variable[mode];
          input.title = `${mode === "light" ? "Light" : "Dark"} 模式颜色`;
          input.addEventListener("input", () => {
            this.host.beginTransaction(`修改变量 ${variable.name}`);
            variable[mode] = input.value;
            host.preview();
          });
          input.addEventListener("change", () => {
            host.edit(`修改变量 ${variable.name}`, () => undefined);
          });
          colorWrap.appendChild(input);
        }
        row.appendChild(colorWrap);
        const menu = iconButton("more", "变量操作", () => {
          openMenu(menu, [
            { label: "重命名", icon: "text", action: async () => {
              const name = await promptText({ title: "重命名变量", value: variable.name });
              if (name) host.updateVariable(variable.id, { name });
            } },
            { label: "删除变量", icon: "trash", danger: true, action: () => host.deleteVariable(variable.id) }
          ]);
        });
        row.appendChild(menu);
        body.appendChild(row);
      }
    }
    if (!host.doc.variables.length) body.appendChild(el("div", "fc-tree-empty", "还没有变量"));
    this.left.appendChild(body);
  }

  /* ------------------------------ 右侧 ------------------------------ */

  private renderRight(): void {
    const host = this.host;
    const head = el("div", "fc-right-head");
    const user = el("button", "fc-user");
    user.type = "button";
    user.innerHTML = `<span class="fc-avatar">MC</span><span class="fc-user__caret">${icon("chevronDown", 10)}</span>`;
    user.title = "Maya Chen · 本地会话";
    user.addEventListener("click", () => {
      openMenu(user, [
        { header: "本地账户" },
        { label: "Maya Chen", icon: "user", checked: true },
        { label: "演示协作会话…", icon: "users", action: () => host.toast("协作会话已开启（演示）") },
        { separator: true },
        { label: "偏好设置…", icon: "settings", shortcut: "⌘,", action: () => host.toast("偏好设置") }
      ]);
    });
    head.appendChild(user);

    const actions = el("div", "fc-right-actions");
    const present = iconButton("present", "演示当前画板", () => host.startPrototype(), "fc-present-button");
    const share = el("button", "fc-share-button", "分享");
    share.type = "button";
    share.addEventListener("click", () => host.share());
    actions.append(present, share);
    head.appendChild(actions);
    this.right.appendChild(head);

    const tabs = el("div", "fc-right-tabs");
    const tabList = el("div", "fc-right-tabs__list");
    const tabDefs: Array<{ id: EditorMode; label: string }> = [
      { id: "design", label: "设计" },
      { id: "prototype", label: "原型" },
      { id: "dev", label: "开发" }
    ];
    for (const tab of tabDefs) {
      const button = el("button", `fc-right-tab${host.mode === tab.id ? " is-active" : ""}`, tab.label);
      button.type = "button";
      button.addEventListener("click", () => host.setMode(tab.id));
      tabList.appendChild(button);
    }
    tabs.appendChild(tabList);
    const zoomSelect = el("select", "fc-zoom-select") as HTMLSelectElement;
    for (const option of [25, 50, 75, 100, 150, 200]) {
      const item = el("option", "", `${option}%`) as HTMLOptionElement;
      item.value = `${option}`;
      if (Math.abs(host.zoom * 100 - option) < 1) item.selected = true;
      zoomSelect.appendChild(item);
    }
    const fit = el("option", "", "适配") as HTMLOptionElement;
    fit.value = "fit";
    zoomSelect.appendChild(fit);
    const currentPercent = Math.round(host.zoom * 100);
    if (![25, 50, 75, 100, 150, 200].includes(currentPercent)) {
      const current = el("option", "", `${currentPercent}%`) as HTMLOptionElement;
      current.value = `${currentPercent}`;
      zoomSelect.appendChild(current);
    }
    zoomSelect.value = `${currentPercent}`;
    zoomSelect.addEventListener("change", () => {
      if (zoomSelect.value === "fit") host.zoomToFit();
      else host.setZoom(Number(zoomSelect.value) / 100);
    });
    tabs.appendChild(zoomSelect);
    this.right.appendChild(tabs);

    // 检查器主体：分区与字段交给 PropertyPanel，`.fc-inspector` 仍是滚动容器。
    const sections =
      host.mode === "prototype" ? this.prototypeSections() : host.mode === "dev" ? this.devSections() : this.designSections();
    const panel = new PropertyPanel({
      className: "fc-inspector pc-insp-panel",
      sections
    });
    this.right.appendChild(panel.root);
  }

  /* --------------------------- 设计检查器 --------------------------- */

  private designSections(): PropertySectionSchema[] {
    const host = this.host;
    const selection = host.selection
      .map(id => findNode(host.page.children, id))
      .filter((node): node is DocNode => !!node);

    if (!selection.length) return this.pageSections();
    if (selection.length > 1) return this.multiSelectionSections(selection);

    const node = selection[0];
    const parent = findParent(host.page.children, node.id);
    const sections: PropertySectionSchema[] = [this.alignmentSection()];

    sections.push(this.transformSection(node, parent));
    if (isContainer(node)) sections.push(this.autoLayoutSection(node));
    sections.push(this.appearanceSection(node));
    if (node.type === "text") sections.push(this.typographySection(node));
    if (node.type === "instance") sections.push(this.instanceSection(node));
    if (node.type === "component" || node.type === "componentSet") sections.push(this.masterSection(node));
    sections.push(this.fillsSection(node), this.strokesSection(node), this.effectsSection(node), this.exportSection(node));
    return sections;
  }

  private alignmentSection(): PropertySectionSchema {
    return figSection("align", "对齐", [panelCustom("align", () => this.alignmentRow())]);
  }

  private transformSection(node: DocNode, parent: DocNode | null): PropertySectionSchema {
    const fields: PropertyFieldSchema[] = [
      panelNumber("x", "X", node.x, value => this.setNode(node, { x: value }), { unit: "px" }),
      panelNumber("y", "Y", node.y, value => this.setNode(node, { y: value }), { unit: "px" }),
      panelNumber("width", "W", node.width, value => this.setNode(node, { width: Math.max(1, value) }), {
        unit: "px",
        min: 1
      }),
      panelNumber("height", "H", node.height, value => this.setNode(node, { height: Math.max(1, value) }), {
        unit: "px",
        min: 1
      }),
      panelSelect("widthMode", "宽度", SIZE_MODE_OPTIONS, node.widthMode, value =>
        this.setNode(node, { widthMode: value })
      ),
      panelSelect("heightMode", "高度", SIZE_MODE_OPTIONS, node.heightMode, value =>
        this.setNode(node, { heightMode: value })
      ),
      panelNumber("rotation", "旋转", node.rotation, value => this.setNode(node, { rotation: value }), { unit: "°" }),
      panelCustom("rotationActions", () => this.rotationActions(node))
    ];

    if (parent && !parent.autoLayout) {
      fields.push(
        panelSelect("constraintH", "水平约束", HORIZONTAL_CONSTRAINTS, node.constraints.horizontal, value =>
          this.setNode(node, { constraints: { ...node.constraints, horizontal: value } })
        ),
        panelSelect("constraintV", "垂直约束", VERTICAL_CONSTRAINTS, node.constraints.vertical, value =>
          this.setNode(node, { constraints: { ...node.constraints, vertical: value } })
        )
      );
    }

    return figSection("transform", "位置与尺寸", fields);
  }

  private rotationActions(node: DocNode): HTMLElement {
    const row = el("div", "fc-panel-actions");
    row.appendChild(iconButton("rotate", "旋转 90°", () => this.setNode(node, { rotation: node.rotation + 90 })));
    row.appendChild(iconButton("swap", "水平翻转", () => this.setNode(node, { rotation: -node.rotation })));
    return row;
  }

  private autoLayoutSection(node: DocNode): PropertySectionSchema {
    const layout = node.autoLayout;
    if (!layout) {
      return figSection("auto-layout", "自动布局", [
        panelCustom("addAutoLayout", () => {
          const button = el("button", "fc-button fc-button--ghost fc-button--full");
          button.type = "button";
          button.innerHTML = `${icon("layoutColumn", 13)}<span>添加自动布局</span><kbd>⇧A</kbd>`;
          button.addEventListener("click", () => this.host.addAutoLayout());
          return button;
        })
      ]);
    }

    const fields: PropertyFieldSchema[] = [
      panelCustom("direction", () => this.autoLayoutDirection(node, layout)),
      panelNumber("gap", "间距", layout.gap, value => this.setLayout(node, { gap: Math.max(0, value) }), {
        unit: "px",
        min: 0
      })
    ];
    if (layout.grid) {
      fields.push(
        panelNumber(
          "gridColumns",
          "列数",
          layout.gridColumns,
          value => this.setLayout(node, { gridColumns: Math.max(1, Math.round(value)) }),
          { min: 1, step: 1 }
        )
      );
    }
    fields.push(
      panelCustom("padding", () => this.paddingWidget(node, layout)),
      panelSelect("layoutAlign", "对齐", ALIGN_OPTIONS, layout.align, value => this.setLayout(node, { align: value })),
      panelSelect("layoutJustify", "分布", JUSTIFY_OPTIONS, layout.justify, value =>
        this.setLayout(node, { justify: value })
      ),
      panelCustom("layoutGrids", () => this.layoutGridsWidget(node))
    );

    return figSection("auto-layout", "自动布局", fields, {
      actions: [{ label: "−", title: "移除自动布局", action: () => this.host.removeAutoLayout() }]
    });
  }

  private autoLayoutDirection(node: DocNode, layout: NonNullable<DocNode["autoLayout"]>): HTMLElement {
    const direction = el("div", "fc-auto-layout__direction");
    direction.appendChild(
      segmented(
        [
          { value: "row" as const, label: "横向", icon: "layoutRow" },
          { value: "column" as const, label: "纵向", icon: "layoutColumn" }
        ],
        layout.direction,
        value => this.setLayout(node, { direction: value })
      )
    );
    const extras = el("div", "fc-auto-layout__extras");
    extras.appendChild(
      iconButton(
        "layoutWrap",
        "换行",
        () => {
          this.setLayout(node, { wrap: !layout.wrap, grid: layout.wrap ? false : layout.grid });
        },
        layout.wrap ? "is-on" : ""
      )
    );
    extras.appendChild(
      iconButton(
        "layoutGrid",
        "网格布局",
        () => {
          this.setLayout(node, { grid: !layout.grid, wrap: !layout.grid });
        },
        layout.grid ? "is-on" : ""
      )
    );
    direction.appendChild(extras);
    return direction;
  }

  private paddingWidget(node: DocNode, layout: NonNullable<DocNode["autoLayout"]>): HTMLElement {
    const padding = el("div", "fc-padding");
    const defs: Array<{ key: keyof NonNullable<DocNode["autoLayout"]>["padding"]; label: string }> = [
      { key: "top", label: "上" },
      { key: "right", label: "右" },
      { key: "bottom", label: "下" },
      { key: "left", label: "左" }
    ];
    for (const def of defs) {
      padding.appendChild(
        field(
          def.label,
          numberInput(layout.padding[def.key], value => {
            const next = { ...layout.padding, [def.key]: Math.max(0, value) };
            this.setLayout(node, { padding: next });
          })
        )
      );
    }
    return padding;
  }

  private layoutGridsWidget(node: DocNode): HTMLElement {
    const wrap = el("div", "fc-layout-grids");
    const header = el("div", "fc-subsection");
    header.append(
      el("span", "fc-subsection__title", "布局网格"),
      iconButton("plus", "添加布局网格", () => {
        this.setNode(node, { layoutGrids: [...node.layoutGrids, layoutGrid("columns")] }, "添加布局网格");
      })
    );
    wrap.appendChild(header);

    for (const gridItem of node.layoutGrids) {
      const row = el("div", "fc-layout-grid-row");
      row.appendChild(
        selectInput(LAYOUT_GRID_TYPE_OPTIONS, gridItem.type, value =>
          this.editNode(node, "修改布局网格", () => {
            gridItem.type = value;
          })
        )
      );
      row.appendChild(
        numberInput(
          gridItem.count,
          value =>
            this.editNode(node, "修改网格列数", () => {
              gridItem.count = Math.max(1, Math.round(value));
            }),
          { suffix: "列" }
        )
      );
      row.appendChild(
        numberInput(
          gridItem.gutter,
          value =>
            this.editNode(node, "修改网格间距", () => {
              gridItem.gutter = Math.max(0, value);
            }),
          { suffix: "px" }
        )
      );
      row.appendChild(
        iconButton("trash", "删除布局网格", () => {
          this.editNode(node, "删除布局网格", () => {
            node.layoutGrids = node.layoutGrids.filter(item => item.id !== gridItem.id);
          });
        })
      );
      wrap.appendChild(row);
    }
    return wrap;
  }

  private appearanceSection(node: DocNode): PropertySectionSchema {
    const fields: PropertyFieldSchema[] = [
      panelNumber(
        "opacity",
        "不透明度",
        Math.round(node.opacity * 100),
        value => this.setNode(node, { opacity: Math.min(1, Math.max(0, value / 100)) }),
        { unit: "%", min: 0, max: 100 }
      ),
      panelNumber("radius", "圆角", node.cornerRadius, value => this.setNode(node, { cornerRadius: Math.max(0, value) }), {
        unit: "px",
        min: 0
      }),
      panelSelect("blendMode", "混合模式", BLEND_MODE_OPTIONS, node.blendMode, value =>
        this.setNode(node, { blendMode: value })
      )
    ];
    if (isContainer(node)) {
      fields.push(
        panelField("clipsContent", "裁剪内容", "toggle", node.clipsContent, {
          onCommit: value => this.setNode(node, { clipsContent: Boolean(value) })
        })
      );
    }
    return figSection("appearance", "外观", fields);
  }

  private typographySection(node: DocNode): PropertySectionSchema {
    return figSection("typography", "文本", [
      panelSelect("fontFamily", "字体", FONT_OPTIONS, node.fontFamily ?? FONT_OPTIONS[0].value, value =>
        this.setNode(node, { fontFamily: value })
      ),
      panelNumber("fontSize", "字号", node.fontSize ?? 16, value => this.setNode(node, { fontSize: Math.max(1, value) }), {
        unit: "px",
        min: 1
      }),
      panelField("fontWeight", "字重", "select", `${node.fontWeight ?? 400}`, {
        options: WEIGHT_OPTIONS,
        onCommit: value => this.setNode(node, { fontWeight: Number(value) })
      }),
      panelNumber(
        "lineHeight",
        "行高",
        node.lineHeight ?? 130,
        value => this.setNode(node, { lineHeight: Math.max(50, value) }),
        { unit: "%", min: 50 }
      ),
      panelNumber(
        "letterSpacing",
        "字距",
        node.letterSpacing ?? 0,
        value => this.setNode(node, { letterSpacing: value }),
        { unit: "px" }
      ),
      panelSelect("textCase", "大小写", TEXT_CASE_OPTIONS, node.textCase ?? "none", value =>
        this.setNode(node, { textCase: value })
      ),
      panelCustom("textAlign", () =>
        segmented(
          [
            { value: "left" as const, label: "左", icon: "textAlignLeft" },
            { value: "center" as const, label: "中", icon: "textAlignCenter" },
            { value: "right" as const, label: "右", icon: "textAlignRight" },
            { value: "justify" as const, label: "两端", icon: "textAlignJustify" }
          ],
          node.textAlign ?? "left",
          value => this.setNode(node, { textAlign: value })
        )
      ),
      panelCustom("editText", () => {
        const button = el("button", "fc-button fc-button--ghost fc-button--full");
        button.type = "button";
        button.innerHTML = `${icon("text", 13)}<span>编辑文本内容</span>`;
        button.addEventListener("click", () => this.host.focusNode(node.id));
        return button;
      })
    ]);
  }

  private instanceSection(node: DocNode): PropertySectionSchema {
    const host = this.host;
    const master = masterComponent(host.doc, node);
    const props = master?.variantProperties ?? findParentInDocument(host.doc, master?.id ?? "")?.variantProperties ?? [];
    const texts = master ? textDescendants(master).slice(0, 4) : [];

    const fields: PropertyFieldSchema[] = [
      panelCustom("instanceInfo", () => {
        const info = el("div", "fc-component-info");
        info.innerHTML = `${icon("instance", 14)}<div><strong>${master?.name ?? "未知组件"}</strong><span>${
          master ? `${Math.round(master.width)} × ${Math.round(master.height)}` : ""
        }</span></div>`;
        return info;
      })
    ];

    for (const prop of props) {
      const current = node.variantProps?.[prop.name] ?? prop.values[0];
      fields.push(
        panelSelect(`variant-${prop.id}`, prop.name, prop.values.map(value => ({ value, label: value })), current, value =>
          this.applyVariant(node, prop.name, value)
        )
      );
    }

    if (texts.length) {
      fields.push(
        panelCustom("overridesTitle", () => {
          const header = el("div", "fc-subsection");
          header.append(el("span", "fc-subsection__title", "文本覆盖"));
          return header;
        })
      );
      for (const textNode of texts) {
        const current = node.overrides?.[textNode.id]?.text ?? textNode.text ?? "";
        fields.push(
          panelField(`override-${textNode.id}`, textNode.name.slice(0, 10), "text", current, {
            onCommit: value => {
              this.editNode(node, "覆盖实例文本", () => {
                node.overrides = {
                  ...(node.overrides ?? {}),
                  [textNode.id]: { ...(node.overrides?.[textNode.id] ?? {}), text: String(value) }
                };
              });
            }
          })
        );
      }
    }

    fields.push(
      panelCustom("instanceActions", () => {
        const actions = el("div", "fc-button-row");
        const detach = el("button", "fc-button fc-button--ghost");
        detach.type = "button";
        detach.innerHTML = `${icon("detach", 13)}<span>分离实例</span>`;
        detach.addEventListener("click", () => host.detachInstance());
        actions.appendChild(detach);
        if (master) {
          const go = el("button", "fc-button fc-button--ghost");
          go.type = "button";
          go.innerHTML = `${icon("target", 13)}<span>定位主组件</span>`;
          go.addEventListener("click", () => host.focusNode(master.id));
          actions.appendChild(go);
        }
        return actions;
      })
    );

    return figSection("instance", "组件实例", fields);
  }

  private masterSection(node: DocNode): PropertySectionSchema {
    const host = this.host;
    const fields: PropertyFieldSchema[] = [
      panelField("nodeName", "名称", "text", node.name, {
        onCommit: value =>
          this.editNode(node, "重命名组件", () => {
            node.name = String(value).trim() || node.name;
          })
      }),
      panelField("description", "描述", "textarea", node.description ?? "", {
        rows: 3,
        placeholder: "描述这个组件的用途",
        onCommit: value =>
          this.editNode(node, "编辑组件描述", () => {
            node.description = String(value);
          })
      }),
      panelHint("instanceCount", `${countInstances(host.doc, node.id)} 个实例正在使用这个组件。`)
    ];

    if (node.type === "componentSet") {
      fields.push(
        panelCustom("variantValues", () => {
          const list = el("div", "fc-variant-props");
          for (const prop of node.variantProperties ?? []) {
            const row = el("div", "fc-variant-row");
            row.appendChild(el("span", "fc-variant-row__name", prop.name));
            row.appendChild(el("span", "fc-variant-row__values", prop.values.join(" · ")));
            list.appendChild(row);
          }
          return list;
        })
      );
    }

    return figSection("master", "组件", fields);
  }

  private fillsSection(node: DocNode): PropertySectionSchema {
    const host = this.host;
    const fields: PropertyFieldSchema[] = node.fills.length
      ? node.fills.map((fill, index) => panelCustom(`fill-${fill.id}`, () => this.fillRow(node, fill, index)))
      : [panelHint("fills-empty", "暂无填充")];
    return figSection("fills", "填充", fields, {
      actions: [
        {
          label: "+",
          title: "添加填充",
          action: () => {
            this.editNode(node, "添加填充", () => {
              node.fills = [
                ...node.fills,
                {
                  id: uid("f"),
                  type: "solid",
                  color: host.doc.variableMode === "dark" ? "#ffffff" : "#111111",
                  opacity: 1,
                  visible: true
                }
              ];
            });
          }
        }
      ]
    });
  }

  private fillRow(node: DocNode, fill: Fill, index: number): HTMLElement {
    const host = this.host;
    const row = el("div", "fc-paint-row");
    const head = el("div", "fc-paint-row__head");

    const typeSelect = selectInput(
      [
        { value: "solid", label: "纯色" },
        { value: "linear", label: "线性" },
        { value: "image", label: "图片" },
        { value: "none", label: "无" }
      ],
      fill.type === "radial" ? "linear" : fill.type,
      value =>
        this.editNode(node, "修改填充类型", () => {
          fill.type = value;
          if (value === "linear" && !fill.stops) {
            fill.stops = [
              { offset: 0, color: fill.color },
              { offset: 1, color: "#ffffff" }
            ];
          }
        })
    );
    typeSelect.classList.add("fc-select--mini");
    head.appendChild(swatch(fill, host.doc));
    head.appendChild(typeSelect);

    const opacityInput = el("input", "fc-opacity-input") as HTMLInputElement;
    opacityInput.type = "text";
    opacityInput.value = `${Math.round(fill.opacity * 100)}%`;
    opacityInput.addEventListener("keydown", event => {
      if (event.key === "Enter") opacityInput.blur();
    });
    opacityInput.addEventListener("change", () => {
      const value = Number.parseFloat(opacityInput.value.replace("%", ""));
      this.editNode(node, "修改填充透明度", () => {
        fill.opacity = Math.min(1, Math.max(0, (Number.isFinite(value) ? value : 100) / 100));
      });
    });
    head.appendChild(opacityInput);

    head.appendChild(
      iconButton("minus", "移除填充", () => {
        this.editNode(node, "移除填充", () => {
          node.fills = node.fills.filter(item => item.id !== fill.id);
        });
      })
    );
    row.appendChild(head);

    const body = el("div", "fc-paint-row__body");
    if (fill.type === "solid" || fill.type === "linear") {
      if (fill.type === "solid") {
        body.appendChild(this.colorField(fill, `填充颜色 ${index + 1}`, node));
      } else {
        const stops = fill.stops ?? [
          { offset: 0, color: fill.color },
          { offset: 1, color: "#ffffff" }
        ];
        fill.stops = stops;
        const gradientRow = el("div", "fc-gradient-row");
        for (const stop of stops) {
          const input = el("input", "fc-color-dot") as HTMLInputElement;
          input.type = "color";
          input.value = stop.color;
          input.addEventListener("input", () => {
            this.host.beginTransaction("修改渐变颜色");
            stop.color = input.value;
            host.preview();
          });
          input.addEventListener("change", () => this.editNode(node, "修改渐变颜色", () => undefined));
          gradientRow.appendChild(input);
        }
        const angle = numberInput(fill.angle ?? 180, value =>
          this.editNode(node, "修改渐变角度", () => {
            fill.angle = value;
          })
        );
        gradientRow.appendChild(angle);
        body.appendChild(gradientRow);
      }
      const varRow = el("div", "fc-paint-vars");
      const variableSelect = selectInput(
        [
          { value: "", label: "绑定变量" },
          ...host.doc.variables.map(variable => ({ value: variable.id, label: variable.name }))
        ],
        fill.variable ?? "",
        value =>
          this.editNode(node, "绑定颜色变量", () => {
            fill.variable = value || undefined;
          })
      );
      varRow.appendChild(variableSelect);
      if (fill.variable) {
        varRow.appendChild(el("span", "fc-variable-chip", fillLabel(host.doc, fill)));
      }
      body.appendChild(varRow);
    } else if (fill.type === "image") {
      body.appendChild(
        textInput(
          fill.imageUrl ?? "",
          value =>
            this.editNode(node, "设置图片地址", () => {
              fill.imageUrl = value;
            }),
          "https://… 或 data:image/…"
        )
      );
    }
    row.appendChild(body);
    return row;
  }

  private colorField(fill: Fill | Stroke, title: string, node: DocNode): HTMLElement {
    const host = this.host;
    const wrap = el("span", "fc-color-field");
    const colorInput = el("input", "fc-color-input") as HTMLInputElement;
    colorInput.type = "color";
    colorInput.value = normalizeHex(fill.color);
    colorInput.title = title;
    colorInput.addEventListener("input", () => {
      host.beginTransaction("修改颜色");
      fill.color = colorInput.value;
      hexInput.value = colorInput.value.toUpperCase();
      host.preview();
    });
    colorInput.addEventListener("change", () => {
      this.editNode(node, "修改颜色", () => undefined);
    });
    const hexInput = el("input", "fc-hex-input") as HTMLInputElement;
    hexInput.type = "text";
    hexInput.value = normalizeHex(fill.color).toUpperCase();
    hexInput.spellcheck = false;
    hexInput.addEventListener("keydown", event => {
      if (event.key === "Enter") hexInput.blur();
    });
    hexInput.addEventListener("change", () => {
      const value = hexInput.value.trim();
      if (/^#?[0-9a-fA-F]{3,8}$/.test(value)) {
        fill.color = value.startsWith("#") ? value : `#${value}`;
        this.editNode(node, "修改颜色", () => {
          fill.color = value.startsWith("#") ? value : `#${value}`;
        });
      } else {
        hexInput.value = normalizeHex(fill.color).toUpperCase();
      }
    });
    wrap.append(colorInput, hexInput);
    return wrap;
  }

  private strokesSection(node: DocNode): PropertySectionSchema {
    const fields: PropertyFieldSchema[] = node.strokes.length
      ? node.strokes.map((stroke, index) => panelCustom(`stroke-${stroke.id}`, () => this.strokeRow(node, stroke, index)))
      : [panelHint("strokes-empty", "暂无描边")];
    return figSection("strokes", "描边", fields, {
      actions: [
        {
          label: "+",
          title: "添加描边",
          action: () => {
            this.editNode(node, "添加描边", () => {
              node.strokes = [...node.strokes, { id: uid("s"), color: "#111111", opacity: 1, visible: true, width: 1 }];
            });
          }
        }
      ]
    });
  }

  private strokeRow(node: DocNode, stroke: Stroke, index: number): HTMLElement {
    const row = el("div", "fc-paint-row");
    const head = el("div", "fc-paint-row__head");
    head.appendChild(strokeSwatch(stroke, this.host.doc));
    const color = el("input", "fc-color-dot") as HTMLInputElement;
    color.type = "color";
    color.value = normalizeHex(stroke.color);
    color.addEventListener("input", () => {
      this.host.beginTransaction("修改描边颜色");
      stroke.color = color.value;
      this.host.preview();
    });
    color.addEventListener("change", () => this.editNode(node, "修改描边颜色", () => undefined));
    head.appendChild(color);
    head.appendChild(
      numberInput(
        stroke.width,
        value =>
          this.editNode(node, "修改描边宽度", () => {
            stroke.width = Math.max(0, value);
          }),
        { suffix: "px", title: `描边 ${index + 1}` }
      )
    );
    head.appendChild(
      numberInput(
        Math.round(stroke.opacity * 100),
        value =>
          this.editNode(node, "修改描边透明度", () => {
            stroke.opacity = Math.min(1, Math.max(0, value / 100));
          }),
        { suffix: "%" }
      )
    );
    head.appendChild(
      iconButton("minus", "移除描边", () => {
        this.editNode(node, "移除描边", () => {
          node.strokes = node.strokes.filter(item => item.id !== stroke.id);
        });
      })
    );
    row.appendChild(head);
    const varRow = el("div", "fc-paint-vars");
    varRow.appendChild(
      selectInput(
        [
          { value: "", label: "绑定变量" },
          ...this.host.doc.variables.map(variable => ({ value: variable.id, label: variable.name }))
        ],
        stroke.variable ?? "",
        value =>
          this.editNode(node, "绑定描边变量", () => {
            stroke.variable = value || undefined;
          })
      )
    );
    row.appendChild(varRow);
    return row;
  }

  private effectsSection(node: DocNode): PropertySectionSchema {
    const fields: PropertyFieldSchema[] = node.effects.length
      ? node.effects.map(effect => panelCustom(`effect-${effect.id}`, () => this.effectCard(node, effect)))
      : [panelHint("effects-empty", "暂无效果")];
    return figSection("effects", "效果", fields, {
      actions: [
        {
          label: "+",
          title: "添加效果",
          action: () => {
            this.editNode(node, "添加效果", () => {
              node.effects = [
                ...node.effects,
                {
                  id: uid("e"),
                  type: "drop-shadow",
                  x: 0,
                  y: 8,
                  blur: 24,
                  spread: 0,
                  color: "#000000",
                  opacity: 0.18,
                  visible: true
                }
              ];
            });
          }
        }
      ]
    });
  }

  private effectCard(node: DocNode, effect: Effect): HTMLElement {
    const card = el("div", "fc-effect-row");
    const head = el("div", "fc-effect-row__head");
    head.appendChild(
      selectInput(
        [
          { value: "drop-shadow", label: "投影" },
          { value: "inner-shadow", label: "内阴影" },
          { value: "blur", label: "图层模糊" },
          { value: "background-blur", label: "背景模糊" }
        ],
        effect.type,
        value =>
          this.editNode(node, "修改效果类型", () => {
            effect.type = value;
          })
      )
    );
    const color = el("input", "fc-color-dot") as HTMLInputElement;
    color.type = "color";
    color.value = normalizeHex(effect.color);
    color.addEventListener("input", () => {
      this.host.beginTransaction("修改效果颜色");
      effect.color = color.value;
      this.host.preview();
    });
    color.addEventListener("change", () => this.editNode(node, "修改效果颜色", () => undefined));
    head.appendChild(color);
    head.appendChild(
      iconButton("minus", "移除效果", () => {
        this.editNode(node, "移除效果", () => {
          node.effects = node.effects.filter(item => item.id !== effect.id);
        });
      })
    );
    card.appendChild(head);
    if (effect.type !== "blur" && effect.type !== "background-blur") {
      const grid = el("div", "fc-grid-4");
      for (const [label, key] of [
        ["X", "x"],
        ["Y", "y"],
        ["模糊", "blur"],
        ["扩散", "spread"]
      ] as const) {
        grid.appendChild(
          numberInput(
            effect[key],
            value =>
              this.editNode(node, "修改效果参数", () => {
                effect[key] = value;
              }),
            { suffix: "px", title: label }
          )
        );
      }
      const alpha = numberInput(
        Math.round(effect.opacity * 100),
        value =>
          this.editNode(node, "修改效果透明度", () => {
            effect.opacity = Math.min(1, Math.max(0, value / 100));
          }),
        { suffix: "%" }
      );
      card.appendChild(grid);
      card.appendChild(field("透明度", alpha));
    } else {
      card.appendChild(
        field(
          "半径",
          numberInput(
            effect.blur,
            value =>
              this.editNode(node, "修改模糊半径", () => {
                effect.blur = Math.max(0, value);
              }),
            { suffix: "px" }
          )
        )
      );
    }
    return card;
  }

  private exportSection(node: DocNode): PropertySectionSchema {
    return figSection("export", "导出", [panelCustom("export", () => this.exportWidget(node))]);
  }

  private exportWidget(node: DocNode): HTMLElement {
    const host = this.host;
    const wrap = el("div", "fc-export");
    const frame = this.frameOf(node);
    const note = el("p", "fc-hint", frame && frame.id !== node.id ? `将导出所在画板「${frame.name}」` : "导出当前画板");
    wrap.appendChild(note);
    const row = el("div", "fc-button-row");
    const svg = el("button", "fc-button fc-button--ghost");
    svg.type = "button";
    svg.innerHTML = `${icon("download", 13)}<span>SVG</span>`;
    svg.addEventListener("click", () => {
      if (frame) host.exportFrame(frame, "svg");
    });
    const png = el("button", "fc-button fc-button--ghost");
    png.type = "button";
    png.innerHTML = `${icon("download", 13)}<span>PNG @2x</span>`;
    png.addEventListener("click", () => {
      if (frame) host.exportFrame(frame, "png");
    });
    const copy = el("button", "fc-button fc-button--ghost");
    copy.type = "button";
    copy.innerHTML = `${icon("copy", 13)}<span>复制 SVG</span>`;
    copy.addEventListener("click", () => {
      if (frame) host.copySvg(frame);
    });
    row.append(svg, png, copy);
    wrap.appendChild(row);
    return wrap;
  }

  /* --------------------------- 页面 / 多选 --------------------------- */

  private pageSections(): PropertySectionSchema[] {
    const host = this.host;
    const page = figSection("page", "页面", [
      panelField("pageName", "名称", "readonly", host.page.name),
      panelField("pageLayers", "图层", "readonly", `${host.page.children.length}`),
      panelField("pageNodes", "节点总数", "readonly", `${countNodes(host.page.children)}`),
      panelField("pageVariableMode", "变量模式", "readonly", host.doc.variableMode === "light" ? "Light" : "Dark")
    ]);

    const quickStart = figSection("quick-start", "快速开始", [
      panelCustom("shortcuts", () => {
        const list = el("div", "fc-shortcut-list");
        list.innerHTML = [
          ["选择工具", "V"],
          ["画板", "F"],
          ["矩形 / 椭圆", "R / O"],
          ["钢笔", "P"],
          ["文本", "T"],
          ["命令面板", "⌘K"]
        ]
          .map(([label, key]) => `<div class="fc-shortcut-list__row"><span>${label}</span><kbd>${key}</kbd></div>`)
          .join("");
        return list;
      }),
      panelHint("quick-start-tip", "从左侧「图层」选择一个对象，或直接点击画布中的内容开始编辑。")
    ]);

    const fileStats = figSection("file-stats", "文件信息", [
      panelField("statComponents", "组件", "readonly", `${countComponents(host.doc)}`),
      panelField("statPages", "页面", "readonly", `${host.doc.pages.length}`),
      panelField("statVariables", "变量", "readonly", `${host.doc.variables.length}`)
    ]);

    return [page, quickStart, fileStats];
  }

  private multiSelectionSections(selection: DocNode[]): PropertySectionSchema[] {
    return [
      this.alignmentSection(),
      figSection("multi", "多选", [
        panelCustom("multiInfo", () => {
          const card = el("div", "fc-multi-info");
          card.innerHTML = `<strong>${selection.length} 个图层</strong><span>${selection
            .slice(0, 3)
            .map(node => node.name)
            .join("、")}${selection.length > 3 ? "…" : ""}</span>`;
          return card;
        }),
        panelCustom("multiActions", () => {
          const actions = el("div", "fc-button-row");
          for (const [label, glyph, action] of [
            ["编组", "group", () => this.host.groupSelection()],
            ["创建组件", "component", () => this.host.createComponent()],
            ["自动布局", "layoutColumn", () => this.host.addAutoLayout()],
            ["删除", "trash", () => this.host.deleteSelection()]
          ] as const) {
            const button = el("button", "fc-button fc-button--ghost");
            button.type = "button";
            button.innerHTML = `${icon(glyph, 13)}<span>${label}</span>`;
            button.addEventListener("click", action);
            actions.appendChild(button);
          }
          return actions;
        })
      ])
    ];
  }

  private alignmentRow(): HTMLElement {
    const host = this.host;
    const row = el("div", "fc-align-row");
    const alignDefs: Array<{ mode: AlignMode; glyph: string; label: string }> = [
      { mode: "left", glyph: "alignLeft", label: "左对齐" },
      { mode: "hcenter", glyph: "alignCenterH", label: "水平居中" },
      { mode: "right", glyph: "alignRight", label: "右对齐" },
      { mode: "top", glyph: "alignTop", label: "顶对齐" },
      { mode: "vcenter", glyph: "alignCenterV", label: "垂直居中" },
      { mode: "bottom", glyph: "alignBottom", label: "底对齐" }
    ];
    const left = el("div", "fc-align-row__group");
    for (const def of alignDefs.slice(0, 3)) {
      left.appendChild(iconButton(def.glyph, def.label, () => host.align(def.mode)));
    }
    const center = el("div", "fc-align-row__group");
    for (const def of alignDefs.slice(3)) {
      center.appendChild(iconButton(def.glyph, def.label, () => host.align(def.mode)));
    }
    const right = el("div", "fc-align-row__group");
    right.appendChild(iconButton("distributeH", "水平分布", () => host.distribute("horizontal")));
    right.appendChild(iconButton("distributeV", "垂直分布", () => host.distribute("vertical")));
    row.append(left, center, right);
    return row;
  }

  /* --------------------------- 原型检查器 --------------------------- */

  private prototypeSections(): PropertySectionSchema[] {
    const host = this.host;
    const node = host.selectedNode();
    const sections: PropertySectionSchema[] = [];
    const fields: PropertyFieldSchema[] = [];

    if (!node) {
      fields.push(panelHint("interactions-empty", "选择一个图层来添加点击、悬停等交互。"));
    } else {
      if (!node.interactions.length) {
        fields.push(panelHint("interactions-empty", "这个图层还没有交互。点击 + 添加一条。"));
      }
      for (const interaction of node.interactions) {
        fields.push(
          panelCustom(`interaction-${interaction.id}`, () => this.interactionCard(node, interaction))
        );
      }
    }

    sections.push(
      figSection("interactions", "交互", fields, {
        actions: node
          ? [
              {
                label: "+",
                title: "添加交互",
                action: () => {
                  this.editNode(node, "添加原型交互", () => {
                    node.interactions = [
                      ...(node.interactions ?? []),
                      {
                        id: uid("i"),
                        trigger: "click",
                        action: "navigate",
                        transition: "dissolve",
                        duration: 300,
                        preserveScroll: false
                      }
                    ];
                  });
                }
              }
            ]
          : []
      })
    );

    const frameNode = node && this.frameOf(node);
    if (frameNode) {
      sections.push(
        figSection("scroll-behavior", "滚动行为", [
          panelSelect("overflow", "滚动", OVERFLOW_OPTIONS, frameNode.overflow ?? "hidden", value =>
            this.editNode(frameNode, "修改滚动行为", () => {
              frameNode.overflow = value;
            })
          )
        ])
      );
    }

    sections.push(figSection("flows", "流程", [panelCustom("flows", () => this.flowWidget())]));
    return sections;
  }

  private interactionCard(node: DocNode, interaction: Interaction): HTMLElement {
    const targets = this.frameTargets();
    const card = el("div", "fc-interaction");
    const head = el("div", "fc-interaction__head");
    head.appendChild(
      selectInput(
        [
          { value: "click", label: "点击时" },
          { value: "hover", label: "悬停时" },
          { value: "drag", label: "拖拽时" }
        ],
        interaction.trigger,
        value =>
          this.editNode(node, "修改触发方式", () => {
            interaction.trigger = value;
          })
      )
    );
    head.appendChild(
      selectInput(
        [
          { value: "navigate", label: "导航到" },
          { value: "back", label: "返回" }
        ],
        interaction.action,
        value =>
          this.editNode(node, "修改交互动作", () => {
            interaction.action = value;
            if (value === "back") interaction.targetId = undefined;
          })
      )
    );
    head.appendChild(
      iconButton("trash", "删除交互", () => {
        this.editNode(node, "删除交互", () => {
          node.interactions = node.interactions.filter(item => item.id !== interaction.id);
        });
      })
    );
    card.appendChild(head);
    if (interaction.action === "navigate") {
      card.appendChild(
        selectInput(
          [{ value: "", label: "选择目标画板" }, ...targets.map(target => ({ value: target.id, label: target.name }))],
          interaction.targetId ?? "",
          value =>
            this.editNode(node, "设置交互目标", () => {
              interaction.targetId = value || undefined;
            })
        )
      );
    }
    const transition = el("div", "fc-grid-2");
    transition.appendChild(
      selectInput(
        [
          { value: "instant", label: "立即" },
          { value: "dissolve", label: "溶解" },
          { value: "slide-left", label: "左滑入" },
          { value: "slide-right", label: "右滑入" },
          { value: "slide-up", label: "上滑入" },
          { value: "slide-down", label: "下滑入" }
        ],
        interaction.transition,
        value =>
          this.editNode(node, "修改过渡动画", () => {
            interaction.transition = value;
          })
      )
    );
    transition.appendChild(
      numberInput(
        interaction.duration,
        value =>
          this.editNode(node, "修改动画时长", () => {
            interaction.duration = Math.max(0, value);
          }),
        { suffix: "ms" }
      )
    );
    card.appendChild(transition);
    return card;
  }

  private flowWidget(): HTMLElement {
    const host = this.host;
    const wrap = el("div", "fc-flow-widget");
    const flows: Array<{ source: DocNode; target: DocNode }> = [];
    const collect = (candidate: DocNode) => {
      for (const interaction of candidate.interactions ?? []) {
        if (interaction.action === "navigate" && interaction.targetId) {
          const target = findNode(host.page.children, interaction.targetId);
          if (target) flows.push({ source: candidate, target });
        }
      }
      for (const child of candidate.children) collect(child);
    };
    for (const frame of host.page.children) collect(frame);

    if (!flows.length) {
      const hint = el("p", "fc-hint", "还没有连线。给画板里的按钮添加「导航到」交互后，原型模式会在画布上绘制连线。");
      wrap.appendChild(hint);
    } else {
      const list = el("div", "fc-flow-list");
      for (const flow of flows) {
        const row = el("button", "fc-flow-row");
        row.type = "button";
        row.innerHTML = `${icon("prototype", 12)}<span>${flow.source.name}</span><span class="fc-flow-row__arrow">→</span><span>${
          flow.target.name
        }</span>`;
        row.addEventListener("click", () => host.setSelection([flow.source.id]));
        list.appendChild(row);
      }
      wrap.appendChild(list);
    }

    const play = el("button", "fc-button fc-button--primary fc-button--full");
    play.type = "button";
    play.innerHTML = `${icon("present", 13)}<span>播放原型</span>`;
    play.addEventListener("click", () => host.startPrototype());
    wrap.appendChild(play);
    return wrap;
  }

  /* --------------------------- 开发检查器 --------------------------- */

  private devSections(): PropertySectionSchema[] {
    const node = this.host.selectedNode();
    if (!node) {
      return [
        figSection("dev-mode", "开发模式", [
          panelHint(
            "dev-mode-hint",
            "选择画板中的任意图层，查看为开发者准备的尺寸、样式和代码。画板上的粉色标注会显示它与父级容器的间距。"
          )
        ]),
        figSection("dev-status", "开发状态", [panelHint("dev-status-empty", "选择一个画板来标记开发状态。")])
      ];
    }

    return [
      figSection("inspect", "Inspect", [panelCustom("inspect-info", () => this.devInspectWidget(node))]),
      this.devStatusSection(node),
      figSection("code", "代码", [panelCustom("code", () => this.codeWidget(node))]),
      figSection("size-style", "尺寸与样式", [
        panelCustom("size-table", () => this.sizeStyleWidget(node)),
        panelCustom("colors", () => this.colorsWidget(node))
      ]),
      figSection("handoff", "交付", [panelCustom("handoff", () => this.handoffWidget(node))])
    ];
  }

  private devStatusSection(node: DocNode): PropertySectionSchema {
    const frame = this.frameOf(node) ?? node;
    return figSection("dev-status", "开发状态", [
      panelCustom("devStatus", () =>
        segmented(
          DEV_STATUS_OPTIONS,
          (frame.devStatus ?? "none") as "none" | "in-progress" | "ready",
          value =>
            this.editNode(frame, "修改开发状态", () => {
              frame.devStatus = value;
            })
        )
      ),
      panelField("annotation", "注释", "textarea", node.annotation ?? "", {
        rows: 3,
        placeholder: "添加交付注释，显示在画布上",
        onCommit: value =>
          this.editNode(node, "编辑开发注释", () => {
            node.annotation = String(value);
          })
      })
    ]);
  }

  private devInspectWidget(node: DocNode): HTMLElement {
    const info = el("div", "fc-component-info");
    info.innerHTML = `${icon(TYPE_ICON[node.type], 14)}<div><strong>${node.name}</strong><span>${TYPE_LABEL[node.type]} · ${Math.round(
      node.width
    )} × ${Math.round(node.height)}</span></div>`;
    return info;
  }

  private codeWidget(node: DocNode): HTMLElement {
    const host = this.host;
    const wrap = el("div", "fc-code-widget");
    const tabs = el("div", "fc-code-tabs");
    const tabDefs: Array<{ id: UiState["codeTab"]; label: string }> = [
      { id: "css", label: "CSS" },
      { id: "react", label: "React" },
      { id: "tailwind", label: "Tailwind" },
      { id: "html", label: "HTML" }
    ];
    for (const tab of tabDefs) {
      const button = el("button", `fc-code-tab${host.ui.codeTab === tab.id ? " is-active" : ""}`, tab.label);
      button.type = "button";
      button.addEventListener("click", () => host.setUi({ codeTab: tab.id }));
      tabs.appendChild(button);
    }
    tabs.appendChild(
      iconButton("copy", "复制代码", () => {
        void copyToClipboard(this.codeFor(node, host.ui.codeTab));
      })
    );
    wrap.appendChild(tabs);
    const pre = el("pre", "fc-code-block");
    pre.textContent = this.codeFor(node, host.ui.codeTab);
    wrap.appendChild(pre);
    return wrap;
  }

  private sizeStyleWidget(node: DocNode): HTMLElement {
    const rows: Array<[string, string]> = [
      ["位置", `X ${Math.round(node.x)} · Y ${Math.round(node.y)}`],
      ["尺寸", `${Math.round(node.width)} × ${Math.round(node.height)}`],
      ["不透明度", `${Math.round(node.opacity * 100)}%`],
      ["圆角", `${Math.round(node.cornerRadius)}px`]
    ];
    if (node.autoLayout) {
      rows.push(["自动布局", node.autoLayout.direction === "row" ? "横向" : "纵向"]);
      rows.push(["间距 / 内边距", `${node.autoLayout.gap}px · ${node.autoLayout.padding.top}px`]);
    }
    if (node.type === "text") {
      rows.push(["字体", `${node.fontFamily?.split(",")[0].replace(/"/g, "") ?? "Inter"} · ${node.fontSize ?? 16}px`]);
      rows.push(["行高 / 字距", `${node.lineHeight ?? 130}% · ${node.letterSpacing ?? 0}px`]);
    }
    const table = el("div", "fc-inspect-table");
    for (const [label, value] of rows) {
      const row = el("div", "fc-inspect-row");
      row.innerHTML = `<span>${label}</span><strong>${value}</strong>`;
      table.appendChild(row);
    }
    return table;
  }

  private colorsWidget(node: DocNode): HTMLElement {
    const host = this.host;
    const list = el("div", "fc-inspect-colors");
    for (const fill of node.fills.filter(item => item.visible)) {
      const row = el("div", "fc-inspect-row");
      const preview = swatch(fill, host.doc);
      row.append(preview, el("span", "", fill.variable ? fillLabel(host.doc, fill) : fill.color.toUpperCase()));
      list.appendChild(row);
    }
    return list;
  }

  private handoffWidget(node: DocNode): HTMLElement {
    const host = this.host;
    const wrap = el("div", "fc-handoff");
    const frame = this.frameOf(node);
    const row = el("div", "fc-button-row");
    const copyCss = el("button", "fc-button fc-button--ghost");
    copyCss.type = "button";
    copyCss.innerHTML = `${icon("code", 13)}<span>复制 CSS</span>`;
    copyCss.addEventListener("click", () => void copyToClipboard(cssForNode(host.doc, node)));
    row.appendChild(copyCss);
    if (frame) {
      const svg = el("button", "fc-button fc-button--ghost");
      svg.type = "button";
      svg.innerHTML = `${icon("download", 13)}<span>导出 SVG</span>`;
      svg.addEventListener("click", () => host.exportFrame(frame, "svg"));
      row.appendChild(svg);
      const png = el("button", "fc-button fc-button--ghost");
      png.type = "button";
      png.innerHTML = `${icon("download", 13)}<span>导出 PNG</span>`;
      png.addEventListener("click", () => host.exportFrame(frame, "png"));
      row.appendChild(png);
    }
    wrap.appendChild(row);
    return wrap;
  }

  private frameOf(node: DocNode): DocNode | null {
    let current: DocNode | null = node;
    let lastFrame: DocNode | null = node.type === "frame" ? node : null;
    while (current) {
      const parent = findParent(this.host.page.children, current.id);
      if (!parent) break;
      if (parent.type === "frame") lastFrame = parent;
      current = parent;
    }
    return lastFrame;
  }

  private frameTargets(): DocNode[] {
    const targets: DocNode[] = [];
    const visit = (node: DocNode) => {
      if (node.type === "frame" || node.type === "component") targets.push(node);
      for (const child of node.children) visit(child);
    };
    for (const node of this.host.page.children) visit(node);
    return targets;
  }
  private codeFor(node: DocNode, kind: UiState["codeTab"]): string {
    switch (kind) {
      case "react":
        return reactForNode(this.host.doc, node);
      case "tailwind":
        return tailwindForNode(this.host.doc, node);
      case "html":
        return htmlForNode(this.host.doc, node);
      default:
        return cssForNode(this.host.doc, node);
    }
  }

  /* ---------------------------- 文档修改 ---------------------------- */

  private setNode(node: DocNode, patch: Partial<DocNode>, label = "修改属性"): void {
    this.host.edit(label, () => {
      Object.assign(node, patch);
    });
  }

  private editNode(node: DocNode, label: string, mutate: () => void): void {
    void node;
    this.host.edit(label, mutate);
  }

  private setLayout(node: DocNode, patch: Partial<NonNullable<DocNode["autoLayout"]>>): void {
    this.host.edit("修改自动布局", () => {
      if (!node.autoLayout) node.autoLayout = defaultAutoLayout("column");
      Object.assign(node.autoLayout, patch);
    });
  }

  private applyVariant(instance: DocNode, property: string, value: string): void {
    const host = this.host;
    const master = masterComponent(host.doc, instance);
    const parent = master ? findParentInDocument(host.doc, master.id) : null;
    if (!master || !parent || parent.type !== "componentSet") return;
    const nextProps = { ...(instance.variantProps ?? {}), [property]: value };
    const variant = parent.children.find(
      child => child.type === "component" && Object.entries(nextProps).every(([key, expected]) => child.variantProps?.[key] === expected)
    );
    if (!variant) {
      host.toast(`没有匹配「${value}」的变体`);
      return;
    }
    host.edit("切换组件变体", () => {
      instance.componentId = variant.id;
      instance.variantProps = nextProps;
      instance.fills = variant.fills.map(fill => ({ ...fill }));
      instance.strokes = variant.strokes.map(stroke => ({ ...stroke }));
      instance.effects = variant.effects.map(effect => ({ ...effect }));
      instance.autoLayout = variant.autoLayout ? { ...variant.autoLayout, padding: { ...variant.autoLayout.padding } } : null;
      instance.cornerRadius = variant.cornerRadius;
      instance.clipsContent = variant.clipsContent;
    });
  }
}

function normalizeHex(color: string): string {
  const value = color.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(value)) return value;
  if (/^#[0-9a-fA-F]{3}$/.test(value)) {
    return `#${value
      .slice(1)
      .split("")
      .map(char => char + char)
      .join("")}`;
  }
  return "#111111";
}

function matchQuery(node: DocNode, query: string): boolean {
  const needle = query.toLowerCase();
  if (node.name.toLowerCase().includes(needle)) return true;
  return node.children.some(child => matchQuery(child, needle));
}

function countComponents(doc: FigDocument): number {
  let total = 0;
  for (const page of doc.pages) {
    const visit = (node: DocNode) => {
      if (node.type === "component" || node.type === "componentSet") total += 1;
      for (const child of node.children) visit(child);
    };
    for (const node of page.children) visit(node);
  }
  return total;
}

function countInstances(doc: FigDocument, componentId: string): number {
  let total = 0;
  for (const page of doc.pages) {
    const visit = (node: DocNode) => {
      if (node.type === "instance" && node.componentId === componentId) total += 1;
      for (const child of node.children) visit(child);
    };
    for (const node of page.children) visit(node);
  }
  return total;
}

