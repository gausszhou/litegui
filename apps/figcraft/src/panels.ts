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
  type FigVariable,
  type Fill,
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

function section(title: string, right?: HTMLElement, collapsible = false): HTMLElement {
  const root = el("section", "fc-section");
  const header = el("header", "fc-section__header");
  if (collapsible) {
    const caret = el("span", "fc-section__caret");
    caret.innerHTML = icon("chevronDown", 10);
    header.appendChild(caret);
  }
  const label = el("h3", "fc-section__title", title);
  header.appendChild(label);
  if (right) {
    const tools = el("div", "fc-section__tools");
    tools.appendChild(right);
    header.appendChild(tools);
  }
  root.appendChild(header);
  return root;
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

function toggle(label: string, checked: boolean, onChange: (checked: boolean) => void): HTMLElement {
  const row = el("label", "fc-toggle");
  const input = el("input") as HTMLInputElement;
  input.type = "checkbox";
  input.checked = checked;
  const track = el("span", "fc-toggle__track");
  const caption = el("span", "fc-toggle__label", label);
  input.addEventListener("change", () => onChange(input.checked));
  row.append(input, track, caption);
  return row;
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

function textArea(value: string, onChange: (value: string) => void, placeholder = ""): HTMLTextAreaElement {
  const area = el("textarea", "fc-textarea") as HTMLTextAreaElement;
  area.value = value;
  area.placeholder = placeholder;
  area.rows = 3;
  area.spellcheck = false;
  area.addEventListener("change", () => onChange(area.value));
  return area;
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
    const rightScroll = this.right.scrollTop;
    this.left.innerHTML = "";
    this.right.innerHTML = "";
    this.renderLeft();
    this.renderRight();
    this.left.scrollTop = leftScroll;
    this.right.scrollTop = rightScroll;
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

    const body = el("div", "fc-inspector");
    this.right.appendChild(body);

    if (host.mode === "prototype") this.renderPrototype(body);
    else if (host.mode === "dev") this.renderDev(body);
    else this.renderDesign(body);
  }

  /* --------------------------- 设计检查器 --------------------------- */

  private renderDesign(root: HTMLElement): void {
    const host = this.host;
    const selection = host.selection
      .map(id => findNode(host.page.children, id))
      .filter((node): node is DocNode => !!node);

    if (!selection.length) {
      this.renderPageInfo(root);
      return;
    }
    if (selection.length > 1) {
      this.renderMultiSelection(root, selection);
      return;
    }
    const node = selection[0];
    const parent = findParent(host.page.children, node.id);

    const alignment = section("对齐", undefined);
    alignment.appendChild(this.alignmentRow());
    root.appendChild(alignment);

    const transform = section("位置与尺寸");
    const grid = el("div", "fc-grid-2");
    grid.appendChild(field("X", numberInput(node.x, value => this.setNode(node, { x: value }), { suffix: "px", prop: "x" })));
    grid.appendChild(field("Y", numberInput(node.y, value => this.setNode(node, { y: value }), { suffix: "px", prop: "y" })));
    grid.appendChild(field("W", numberInput(node.width, value => this.setNode(node, { width: Math.max(1, value) }), { suffix: "px", prop: "width" })));
    grid.appendChild(
      field(
        "H",
        numberInput(node.height, value => this.setNode(node, { height: Math.max(1, value) }), { suffix: "px", prop: "height" })
      )
    );
    transform.appendChild(grid);
    const sizeModes = el("div", "fc-size-modes");
    sizeModes.append(
      field(
        "宽度",
        selectInput(
          [
            { value: "fixed", label: "固定" },
            { value: "hug", label: "Hug" },
            { value: "fill", label: "Fill" }
          ],
          node.widthMode,
          value => this.setNode(node, { widthMode: value })
        )
      ),
      field(
        "高度",
        selectInput(
          [
            { value: "fixed", label: "固定" },
            { value: "hug", label: "Hug" },
            { value: "fill", label: "Fill" }
          ],
          node.heightMode,
          value => this.setNode(node, { heightMode: value })
        )
      )
    );
    transform.appendChild(sizeModes);

    const rotation = el("div", "fc-inline-row");
    const rotationField = field(
      "旋转",
      numberInput(node.rotation, value => this.setNode(node, { rotation: value }), { suffix: "°", prop: "rotation" })
    );
    rotation.appendChild(rotationField);
    const flips = el("div", "fc-inline-actions");
    flips.appendChild(iconButton("rotate", "旋转 90°", () => this.setNode(node, { rotation: node.rotation + 90 })));
    flips.appendChild(iconButton("swap", "水平翻转", () => this.setNode(node, { rotation: -node.rotation })));
    rotation.appendChild(flips);
    transform.appendChild(rotation);

    if (parent && !parent.autoLayout) {
      const constraints = el("div", "fc-grid-2");
      constraints.append(
        field(
          "水平约束",
          selectInput(
            [
              { value: "left", label: "左" },
              { value: "right", label: "右" },
              { value: "center", label: "居中" },
              { value: "scale", label: "缩放" }
            ],
            node.constraints.horizontal,
            value => this.setNode(node, { constraints: { ...node.constraints, horizontal: value } })
          )
        ),
        field(
          "垂直约束",
          selectInput(
            [
              { value: "top", label: "上" },
              { value: "bottom", label: "下" },
              { value: "center", label: "居中" },
              { value: "scale", label: "缩放" }
            ],
            node.constraints.vertical,
            value => this.setNode(node, { constraints: { ...node.constraints, vertical: value } })
          )
        )
      );
      transform.appendChild(constraints);
    }
    root.appendChild(transform);

    if (isContainer(node)) this.renderAutoLayout(root, node);
    this.renderAppearance(root, node);
    if (node.type === "text") this.renderTypography(root, node);
    if (node.type === "instance") this.renderInstance(root, node);
    if (node.type === "component" || node.type === "componentSet") this.renderMaster(root, node);
    this.renderFills(root, node);
    this.renderStrokes(root, node);
    this.renderEffects(root, node);
    this.renderExport(root, node);
  }

  private renderPageInfo(root: HTMLElement): void {
    const host = this.host;
    const pageInfo = section("页面");
    const info = el("div", "fc-page-info");
    info.innerHTML = `<div class="fc-page-info__row"><span>名称</span><strong>${host.page.name}</strong></div>
      <div class="fc-page-info__row"><span>图层</span><strong>${host.page.children.length}</strong></div>
      <div class="fc-page-info__row"><span>节点总数</span><strong>${countNodes(host.page.children)}</strong></div>
      <div class="fc-page-info__row"><span>变量模式</span><strong>${host.doc.variableMode === "light" ? "Light" : "Dark"}</strong></div>`;
    pageInfo.appendChild(info);
    root.appendChild(pageInfo);

    const actions = section("快速开始");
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
    actions.appendChild(list);
    const tip = el("p", "fc-hint", "从左侧「图层」选择一个对象，或直接点击画布中的内容开始编辑。");
    actions.appendChild(tip);
    root.appendChild(actions);

    const components = countComponents(host.doc);
    const stats = section("文件信息");
    const statList = el("div", "fc-page-info");
    statList.innerHTML = `<div class="fc-page-info__row"><span>组件</span><strong>${components}</strong></div>
      <div class="fc-page-info__row"><span>页面</span><strong>${host.doc.pages.length}</strong></div>
      <div class="fc-page-info__row"><span>变量</span><strong>${host.doc.variables.length}</strong></div>`;
    stats.appendChild(statList);
    root.appendChild(stats);
  }

  private renderMultiSelection(root: HTMLElement, selection: DocNode[]): void {
    const alignment = section("对齐");
    alignment.appendChild(this.alignmentRow());
    root.appendChild(alignment);

    const info = section("多选");
    const card = el("div", "fc-multi-info");
    card.innerHTML = `<strong>${selection.length} 个图层</strong><span>${selection
      .slice(0, 3)
      .map(node => node.name)
      .join("、")}${selection.length > 3 ? "…" : ""}</span>`;
    info.appendChild(card);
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
    info.appendChild(actions);
    root.appendChild(info);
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

  private renderAutoLayout(root: HTMLElement, node: DocNode): void {
    const layout = node.autoLayout;
    const headerRight = el("div", "fc-section__actions");
    if (layout) {
      headerRight.appendChild(
        iconButton("minus", "移除自动布局", () => this.host.removeAutoLayout())
      );
    }
    const area = section("自动布局", headerRight);
    if (!layout) {
      const button = el("button", "fc-button fc-button--ghost fc-button--full");
      button.type = "button";
      button.innerHTML = `${icon("layoutColumn", 13)}<span>添加自动布局</span><kbd>⇧A</kbd>`;
      button.addEventListener("click", () => this.host.addAutoLayout());
      area.appendChild(button);
      root.appendChild(area);
      return;
    }
    const controls = el("div", "fc-auto-layout");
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
      iconButton(layout.wrap ? "layoutWrap" : "layoutWrap", "换行", () => {
        this.setLayout(node, { wrap: !layout.wrap, grid: layout.wrap ? false : layout.grid });
      }, layout.wrap ? "is-on" : "")
    );
    extras.appendChild(
      iconButton("layoutGrid", "网格布局", () => {
        this.setLayout(node, { grid: !layout.grid, wrap: !layout.grid });
      }, layout.grid ? "is-on" : "")
    );
    direction.appendChild(extras);
    controls.appendChild(direction);

    const gapRow = el("div", "fc-inline-row");
    gapRow.appendChild(field("间距", numberInput(layout.gap, value => this.setLayout(node, { gap: Math.max(0, value) }), { suffix: "px" })));
    if (layout.grid) {
      gapRow.appendChild(
        field("列数", numberInput(layout.gridColumns, value => this.setLayout(node, { gridColumns: Math.max(1, Math.round(value)) })))
      );
    }
    controls.appendChild(gapRow);

    const padding = el("div", "fc-padding");
    const padDefs: Array<{ key: keyof typeof layout.padding; label: string }> = [
      { key: "top", label: "上" },
      { key: "right", label: "右" },
      { key: "bottom", label: "下" },
      { key: "left", label: "左" }
    ];
    for (const def of padDefs) {
      padding.appendChild(
        field(def.label, numberInput(layout.padding[def.key], value => {
          const next = { ...layout.padding, [def.key]: Math.max(0, value) };
          this.setLayout(node, { padding: next });
        }))
      );
    }
    controls.appendChild(padding);

    const alignment = el("div", "fc-grid-2");
    alignment.append(
      field(
        "对齐",
        selectInput(
          [
            { value: "start", label: "起始" },
            { value: "center", label: "居中" },
            { value: "end", label: "末尾" },
            { value: "stretch", label: "拉伸" }
          ],
          layout.align,
          value => this.setLayout(node, { align: value })
        )
      ),
      field(
        "分布",
        selectInput(
          [
            { value: "start", label: "紧凑" },
            { value: "center", label: "居中" },
            { value: "end", label: "末尾" },
            { value: "space-between", label: "两端" }
          ],
          layout.justify,
          value => this.setLayout(node, { justify: value })
        )
      )
    );
    controls.appendChild(alignment);
    area.appendChild(controls);

    const gridHeader = el("div", "fc-subsection");
    const gridTitle = el("span", "fc-subsection__title", "布局网格");
    const addGrid = iconButton("plus", "添加布局网格", () => {
      this.setNode(node, { layoutGrids: [...node.layoutGrids, layoutGrid("columns")] }, "添加布局网格");
    });
    gridHeader.append(gridTitle, addGrid);
    area.appendChild(gridHeader);
    for (const gridItem of node.layoutGrids) {
      const row = el("div", "fc-layout-grid-row");
      row.appendChild(
        selectInput(
          [
            { value: "columns", label: "列" },
            { value: "rows", label: "行" },
            { value: "grid", label: "网格" }
          ],
          gridItem.type,
          value => this.editNode(node, "修改布局网格", () => {
            gridItem.type = value;
          })
        )
      );
      row.appendChild(numberInput(gridItem.count, value => this.editNode(node, "修改网格列数", () => {
        gridItem.count = Math.max(1, Math.round(value));
      }), { suffix: "列" }));
      row.appendChild(numberInput(gridItem.gutter, value => this.editNode(node, "修改网格间距", () => {
        gridItem.gutter = Math.max(0, value);
      }), { suffix: "px" }));
      row.appendChild(iconButton("trash", "删除布局网格", () => {
        this.editNode(node, "删除布局网格", () => {
          node.layoutGrids = node.layoutGrids.filter(item => item.id !== gridItem.id);
        });
      }));
      area.appendChild(row);
    }
    root.appendChild(area);
  }

  private renderAppearance(root: HTMLElement, node: DocNode): void {
    const area = section("外观");
    const row = el("div", "fc-grid-2");
    row.appendChild(
      field("不透明度", numberInput(Math.round(node.opacity * 100), value => this.setNode(node, { opacity: Math.min(1, Math.max(0, value / 100)) }), { suffix: "%", prop: "opacity" }))
    );
    row.appendChild(
      field("圆角", numberInput(node.cornerRadius, value => this.setNode(node, { cornerRadius: Math.max(0, value) }), { suffix: "px", prop: "radius" }))
    );
    area.appendChild(row);
    const blend = field(
      "混合模式",
      selectInput(
        [
          { value: "normal", label: "正常" },
          { value: "multiply", label: "正片叠底" },
          { value: "screen", label: "滤色" },
          { value: "overlay", label: "叠加" },
          { value: "darken", label: "变暗" },
          { value: "lighten", label: "变亮" },
          { value: "color-dodge", label: "颜色减淡" }
        ],
        node.blendMode,
        value => this.setNode(node, { blendMode: value })
      )
    );
    area.appendChild(blend);
    if (isContainer(node)) {
      area.appendChild(
        toggle("裁剪内容", node.clipsContent, checked => this.setNode(node, { clipsContent: checked }))
      );
    }
    root.appendChild(area);
  }

  private renderTypography(root: HTMLElement, node: DocNode): void {
    const area = section("文本");
    const family = selectInput(
      [
        { value: `"Inter", "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif`, label: "Inter" },
        { value: `"SF Pro Display", -apple-system, "PingFang SC", sans-serif`, label: "SF Pro" },
        { value: `"Georgia", "Songti SC", serif`, label: "Georgia" },
        { value: `"JetBrains Mono", Consolas, monospace`, label: "Mono" }
      ],
      node.fontFamily ?? `"Inter", "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif`,
      value => this.setNode(node, { fontFamily: value })
    );
    area.appendChild(field("字体", family));
    const row = el("div", "fc-grid-3");
    row.appendChild(
      field("字号", numberInput(node.fontSize ?? 16, value => this.setNode(node, { fontSize: Math.max(1, value) }), { suffix: "px" }))
    );
    row.appendChild(
      field(
        "字重",
        selectInput(
          [300, 400, 500, 600, 700, 800].map(weight => ({ value: `${weight}`, label: weightLabel(weight) })),
          `${node.fontWeight ?? 400}`,
          value => this.setNode(node, { fontWeight: Number(value) })
        )
      )
    );
    row.appendChild(
      field("行高", numberInput(node.lineHeight ?? 130, value => this.setNode(node, { lineHeight: Math.max(50, value) }), { suffix: "%" }))
    );
    area.appendChild(row);
    const row2 = el("div", "fc-grid-2");
    row2.appendChild(
      field("字距", numberInput(node.letterSpacing ?? 0, value => this.setNode(node, { letterSpacing: value }), { suffix: "px" }))
    );
    row2.appendChild(
      field(
        "大小写",
        selectInput(
          [
            { value: "none", label: "默认" },
            { value: "upper", label: "大写" },
            { value: "lower", label: "小写" },
            { value: "title", label: "标题" }
          ],
          node.textCase ?? "none",
          value => this.setNode(node, { textCase: value })
        )
      )
    );
    area.appendChild(row2);
    area.appendChild(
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
    );
    const edit = el("button", "fc-button fc-button--ghost fc-button--full");
    edit.type = "button";
    edit.innerHTML = `${icon("text", 13)}<span>编辑文本内容</span>`;
    edit.addEventListener("click", () => this.host.focusNode(node.id));
    area.appendChild(edit);
    root.appendChild(area);
  }

  private renderInstance(root: HTMLElement, node: DocNode): void {
    const host = this.host;
    const master = masterComponent(host.doc, node);
    const area = section("组件实例");
    const info = el("div", "fc-component-info");
    info.innerHTML = `${icon("instance", 14)}<div><strong>${master?.name ?? "未知组件"}</strong><span>${
      master ? `${Math.round(master.width)} × ${Math.round(master.height)}` : ""
    }</span></div>`;
    area.appendChild(info);

    const props = master?.variantProperties ?? findParentInDocument(host.doc, master?.id ?? "")?.variantProperties ?? [];
    if (props.length) {
      const propsBox = el("div", "fc-variant-props");
      for (const prop of props) {
        const current = node.variantProps?.[prop.name] ?? prop.values[0];
        const row = el("div", "fc-variant-row");
        row.appendChild(el("span", "fc-variant-row__name", prop.name));
        row.appendChild(
          selectInput(
            prop.values.map(value => ({ value, label: value })),
            current,
            value => this.applyVariant(node, prop.name, value)
          )
        );
        propsBox.appendChild(row);
      }
      area.appendChild(propsBox);
    }

    const masterForText = master;
    if (masterForText) {
      const texts = textDescendants(masterForText);
      if (texts.length) {
        const header = el("div", "fc-subsection");
        header.append(el("span", "fc-subsection__title", "文本覆盖"));
        area.appendChild(header);
        for (const textNode of texts.slice(0, 4)) {
          const current = node.overrides?.[textNode.id]?.text ?? textNode.text ?? "";
          const input = textInput(current, value => {
            this.editNode(node, "覆盖实例文本", () => {
              node.overrides = { ...(node.overrides ?? {}), [textNode.id]: { ...(node.overrides?.[textNode.id] ?? {}), text: value } };
            });
          }, textNode.name);
          area.appendChild(field(textNode.name.slice(0, 10), input));
        }
      }
    }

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
    area.appendChild(actions);
    root.appendChild(area);
  }

  private renderMaster(root: HTMLElement, node: DocNode): void {
    const host = this.host;
    const area = section("组件");
    const nameInput = textInput(node.name, value => this.editNode(node, "重命名组件", () => {
      node.name = value.trim() || node.name;
    }));
    area.appendChild(field("名称", nameInput));
    area.appendChild(field("描述", textArea(node.description ?? "", value => this.editNode(node, "编辑组件描述", () => {
      node.description = value;
    }), "描述这个组件的用途")));

    const instances = countInstances(host.doc, node.id);
    area.appendChild(el("p", "fc-hint", `${instances} 个实例正在使用这个组件。`));
    if (node.type === "componentSet") {
      const props = node.variantProperties ?? [];
      const list = el("div", "fc-variant-props");
      for (const prop of props) {
        const row = el("div", "fc-variant-row");
        row.appendChild(el("span", "fc-variant-row__name", prop.name));
        row.appendChild(el("span", "fc-variant-row__values", prop.values.join(" · ")));
        list.appendChild(row);
      }
      area.appendChild(list);
    }
    root.appendChild(area);
  }

  private renderFills(root: HTMLElement, node: DocNode): void {
    const host = this.host;
    const add = iconButton("plus", "添加填充", () => {
      this.editNode(node, "添加填充", () => {
        node.fills = [...node.fills, { id: uid("f"), type: "solid", color: host.doc.variableMode === "dark" ? "#ffffff" : "#111111", opacity: 1, visible: true }];
      });
    });
    const area = section("填充", add);
    if (!node.fills.length) area.appendChild(el("p", "fc-hint", "暂无填充"));
    node.fills.forEach((fill, index) => {
      area.appendChild(this.fillRow(node, fill, index));
    });
    root.appendChild(area);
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
      value => this.editNode(node, "修改填充类型", () => {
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

    const remove = iconButton("minus", "移除填充", () => {
      this.editNode(node, "移除填充", () => {
        node.fills = node.fills.filter(item => item.id !== fill.id);
      });
    });
    head.appendChild(remove);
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
        const angle = numberInput(fill.angle ?? 180, value => this.editNode(node, "修改渐变角度", () => {
          fill.angle = value;
        }));
        gradientRow.appendChild(angle);
        body.appendChild(gradientRow);
      }
      const varRow = el("div", "fc-paint-vars");
      const variableSelect = selectInput(
        [{ value: "", label: "绑定变量" }, ...host.doc.variables.map(variable => ({ value: variable.id, label: variable.name }))],
        fill.variable ?? "",
        value => this.editNode(node, "绑定颜色变量", () => {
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
        textInput(fill.imageUrl ?? "", value => this.editNode(node, "设置图片地址", () => {
          fill.imageUrl = value;
        }), "https://… 或 data:image/…")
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

  private renderStrokes(root: HTMLElement, node: DocNode): void {
    const add = iconButton("plus", "添加描边", () => {
      this.editNode(node, "添加描边", () => {
        node.strokes = [...node.strokes, { id: uid("s"), color: "#111111", opacity: 1, visible: true, width: 1 }];
      });
    });
    const area = section("描边", add);
    if (!node.strokes.length) area.appendChild(el("p", "fc-hint", "暂无描边"));
    node.strokes.forEach((stroke, index) => {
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
        numberInput(stroke.width, value => this.editNode(node, "修改描边宽度", () => {
          stroke.width = Math.max(0, value);
        }), { suffix: "px", title: `描边 ${index + 1}` })
      );
      head.appendChild(
        numberInput(Math.round(stroke.opacity * 100), value => this.editNode(node, "修改描边透明度", () => {
          stroke.opacity = Math.min(1, Math.max(0, value / 100));
        }), { suffix: "%" })
      );
      head.appendChild(iconButton("minus", "移除描边", () => {
        this.editNode(node, "移除描边", () => {
          node.strokes = node.strokes.filter(item => item.id !== stroke.id);
        });
      }));
      row.appendChild(head);
      const varRow = el("div", "fc-paint-vars");
      varRow.appendChild(
        selectInput(
          [{ value: "", label: "绑定变量" }, ...this.host.doc.variables.map(variable => ({ value: variable.id, label: variable.name }))],
          stroke.variable ?? "",
          value => this.editNode(node, "绑定描边变量", () => {
            stroke.variable = value || undefined;
          })
        )
      );
      row.appendChild(varRow);
      area.appendChild(row);
    });
    root.appendChild(area);
  }

  private renderEffects(root: HTMLElement, node: DocNode): void {
    const add = iconButton("plus", "添加效果", () => {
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
    });
    const area = section("效果", add);
    if (!node.effects.length) area.appendChild(el("p", "fc-hint", "暂无效果"));
    for (const effect of node.effects) {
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
          value => this.editNode(node, "修改效果类型", () => {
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
      head.appendChild(iconButton("minus", "移除效果", () => {
        this.editNode(node, "移除效果", () => {
          node.effects = node.effects.filter(item => item.id !== effect.id);
        });
      }));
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
            numberInput(effect[key], value => this.editNode(node, "修改效果参数", () => {
              effect[key] = value;
            }), { suffix: "px", title: label })
          );
        }
        const alpha = numberInput(Math.round(effect.opacity * 100), value => this.editNode(node, "修改效果透明度", () => {
          effect.opacity = Math.min(1, Math.max(0, value / 100));
        }), { suffix: "%" });
        card.appendChild(grid);
        card.appendChild(field("透明度", alpha));
      } else {
        card.appendChild(
          field(
            "半径",
            numberInput(effect.blur, value => this.editNode(node, "修改模糊半径", () => {
              effect.blur = Math.max(0, value);
            }), { suffix: "px" })
          )
        );
      }
      area.appendChild(card);
    }
    root.appendChild(area);
  }

  private renderExport(root: HTMLElement, node: DocNode): void {
    const host = this.host;
    const area = section("导出");
    const frame = this.frameOf(node);
    const note = el("p", "fc-hint", frame && frame.id !== node.id ? `将导出所在画板「${frame.name}」` : "导出当前画板");
    area.appendChild(note);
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
    area.appendChild(row);
    root.appendChild(area);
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

  /* --------------------------- 原型检查器 --------------------------- */

  private renderPrototype(root: HTMLElement): void {
    const host = this.host;
    const node = host.selectedNode();
    const area = section("交互", iconButton("plus", "添加交互", () => {
      if (!node) return;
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
    }));

    if (!node) {
      area.appendChild(el("p", "fc-hint", "选择一个图层来添加点击、悬停等交互。"));
    } else {
      const targets = this.frameTargets();
      if (!node.interactions.length) {
        area.appendChild(el("p", "fc-hint", "这个图层还没有交互。点击 + 添加一条。"));
      }
      for (const interaction of node.interactions) {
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
            value => this.editNode(node, "修改触发方式", () => {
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
            value => this.editNode(node, "修改交互动作", () => {
              interaction.action = value;
              if (value === "back") interaction.targetId = undefined;
            })
          )
        );
        head.appendChild(iconButton("trash", "删除交互", () => {
          this.editNode(node, "删除交互", () => {
            node.interactions = node.interactions.filter(item => item.id !== interaction.id);
          });
        }));
        card.appendChild(head);
        if (interaction.action === "navigate") {
          card.appendChild(
            selectInput(
              [{ value: "", label: "选择目标画板" }, ...targets.map(target => ({ value: target.id, label: target.name }))],
              interaction.targetId ?? "",
              value => this.editNode(node, "设置交互目标", () => {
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
            value => this.editNode(node, "修改过渡动画", () => {
              interaction.transition = value;
            })
          )
        );
        transition.appendChild(
          numberInput(interaction.duration, value => this.editNode(node, "修改动画时长", () => {
            interaction.duration = Math.max(0, value);
          }), { suffix: "ms" })
        );
        card.appendChild(transition);
        area.appendChild(card);
      }
    }
    root.appendChild(area);

    const frameNode = node && this.frameOf(node);
    if (frameNode) {
      const scroll = section("滚动行为");
      const row = el("div", "fc-grid-2");
      row.append(
        field(
          "滚动",
          selectInput(
            [
              { value: "hidden", label: "不滚动" },
              { value: "visible", label: "随父级" },
              { value: "scroll", label: "垂直滚动" }
            ],
            frameNode.overflow ?? "hidden",
            value => this.editNode(frameNode, "修改滚动行为", () => {
              frameNode.overflow = value as DocNode["overflow"];
            })
          )
        )
      );
      scroll.appendChild(row);
      root.appendChild(scroll);
    }

    const flowSection = section("流程");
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
      flowSection.appendChild(el("p", "fc-hint", "还没有连线。给画板里的按钮添加「导航到」交互后，原型模式会在画布上绘制连线。"));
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
      flowSection.appendChild(list);
    }
    const play = el("button", "fc-button fc-button--primary fc-button--full");
    play.type = "button";
    play.innerHTML = `${icon("present", 13)}<span>播放原型</span>`;
    play.addEventListener("click", () => host.startPrototype());
    flowSection.appendChild(play);
    root.appendChild(flowSection);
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

  /* --------------------------- 开发检查器 --------------------------- */

  private renderDev(root: HTMLElement): void {
    const host = this.host;
    const node = host.selectedNode();
    if (!node) {
      const hint = section("开发模式");
      hint.appendChild(
        el("p", "fc-hint", "选择画板中的任意图层，查看为开发者准备的尺寸、样式和代码。画板上的粉色标注会显示它与父级容器的间距。")
      );
      root.appendChild(hint);
      this.renderDevStatus(root, null);
      return;
    }

    const head = section("Inspect");
    const info = el("div", "fc-component-info");
    info.innerHTML = `${icon(TYPE_ICON[node.type], 14)}<div><strong>${node.name}</strong><span>${TYPE_LABEL[node.type]} · ${Math.round(
      node.width
    )} × ${Math.round(node.height)}</span></div>`;
    head.appendChild(info);
    root.appendChild(head);

    this.renderDevStatus(root, node);

    const code = section("代码");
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
    code.appendChild(tabs);
    const pre = el("pre", "fc-code-block");
    pre.textContent = this.codeFor(node, host.ui.codeTab);
    code.appendChild(pre);
    root.appendChild(code);

    const inspect = section("尺寸与样式");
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
    inspect.appendChild(table);

    const colorList = el("div", "fc-inspect-colors");
    for (const fill of node.fills.filter(item => item.visible)) {
      const row = el("div", "fc-inspect-row");
      const preview = swatch(fill, host.doc);
      row.append(preview, el("span", "", fill.variable ? fillLabel(host.doc, fill) : fill.color.toUpperCase()));
      colorList.appendChild(row);
    }
    if (colorList.childElementCount) inspect.appendChild(colorList);
    root.appendChild(inspect);

    const frame = this.frameOf(node);
    const actions = section("交付");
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
    actions.appendChild(row);
    root.appendChild(actions);
  }

  private renderDevStatus(root: HTMLElement, node: DocNode | null): void {
    const status = section("开发状态");
    if (!node) {
      status.appendChild(el("p", "fc-hint", "选择一个画板来标记开发状态。"));
    } else {
      const frame = this.frameOf(node) ?? node;
      status.appendChild(
        segmented(
          [
            { value: "none" as const, label: "未标记" },
            { value: "in-progress" as const, label: "开发中" },
            { value: "ready" as const, label: "Ready for dev" }
          ],
          (frame.devStatus ?? "none") as "none" | "in-progress" | "ready",
          value => this.editNode(frame, "修改开发状态", () => {
            frame.devStatus = value;
          })
        )
      );
      const annotation = textArea(node.annotation ?? "", value => this.editNode(node, "编辑开发注释", () => {
        node.annotation = value;
      }), "添加交付注释，显示在画布上");
      status.appendChild(field("注释", annotation));
    }
    root.appendChild(status);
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

