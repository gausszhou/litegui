import { EventMitter } from "@gausszhou/litegui-core";
import { iconMarkup } from "./Icons";

export type DockSide = "left" | "right" | "bottom";

export interface DockPanelTab {
  id: string;
  label: string;
  /** 已注册的图标名（走 icons 注册表），可选 */
  icon?: string;
  /** 附加类名，用来保留应用自己的 BEM（如 `sc-dock-tab`） */
  className?: string;
  /** 额外的 HTML 属性，用来保留应用自己的分发契约（如 `data-action="dock-tab"`） */
  attrs?: Record<string, string>;
}

export interface DockPanelOptions {
  /** 停靠边：决定分隔条位置与拖拽方向，默认 `right` */
  side?: DockSide;
  tabs?: DockPanelTab[];
  activeTab?: string;
  /**
   * 初始尺寸（px）：`bottom` 是高度，`left` / `right` 是宽度。
   * 不传则由父布局决定（组件不写内联尺寸），拖拽时仍然可用。
   */
  size?: number;
  minSize?: number;
  maxSize?: number;
  /** 是否显示可拖拽的分隔条，默认 true */
  resizable?: boolean;
  /** 是否显示折叠按钮，默认 true */
  collapsible?: boolean;
  collapsed?: boolean;
  /** 折叠后保留的厚度，默认 30 */
  collapsedSize?: number;
  className?: string;
  /** 标签页内容按需渲染：切到该标签且没有缓存内容时调用 */
  renderTab?: (id: string) => string | HTMLElement;
  onTabChange?: (id: string, dock: DockPanel) => void;
  onResize?: (size: number, dock: DockPanel) => void;
  onCollapse?: (collapsed: boolean, dock: DockPanel) => void;
}

const DEFAULT_COLLAPSED_SIZE = 30;

/**
 * DockPanel — 停靠面板：标签栏 + 内容区 + 可拖拽尺寸 + 折叠。
 *
 * 应用只负责「当前标签要渲染什么」，标签切换、尺寸拖拽、折叠、键盘/ARIA 都由组件处理：
 *
 * ```ts
 * const dock = new DockPanel({
 *   side: "right",
 *   tabs: [{ id: "properties", label: "Properties" }, { id: "layers", label: "Layers" }],
 *   activeTab: "properties",
 *   onTabChange: id => renderPanelInto(dock, id)
 * });
 * dock.appendTo(stage);
 * dock.setContent(propertiesPanel());
 * ```
 *
 * BEM：`.lg-dock-panel` [--left/--right/--bottom/--collapsed/--resizing]、
 * `__splitter`、`__header`、`__tabs`、`__tab`、`__extra`、`__collapse`、`__body`
 */
export class DockPanel extends EventMitter {
  public readonly root: HTMLElement;
  /** 头部 + 内容区的容器（左右停靠时与分隔条并排） */
  public readonly inner: HTMLElement;
  public readonly header: HTMLElement;
  public readonly tabsBar: HTMLElement;
  public readonly extra: HTMLElement;
  public readonly body: HTMLElement;
  public readonly splitter: HTMLElement | null = null;
  public options: DockPanelOptions;

  private collapseButton: HTMLButtonElement | null = null;
  private tabs: DockPanelTab[] = [];
  private activeId: string | null = null;
  /** 缓存内容：字符串直接交给 innerHTML（应用的面板常是多根节点），元素则整块挂载 */
  private contentCache = new Map<string, string | HTMLElement>();
  private size: number | null;
  private readonly initialSize: number | null;
  private collapsed: boolean;
  private restoreSize = 0;

  constructor(options: DockPanelOptions = {}) {
    super();
    this.options = options;
    this.size = options.size ?? null;
    this.initialSize = this.size;
    this.collapsed = Boolean(options.collapsed);

    const side = options.side ?? "right";
    this.root = document.createElement("section");
    this.root.className = `lg-dock-panel lg-dock-panel--${side}`;
    for (const name of (options.className ?? "").split(/\s+/).filter(Boolean)) this.root.classList.add(name);
    if (this.size !== null) this.applySize(this.size);

    this.inner = document.createElement("div");
    this.inner.className = "lg-dock-panel__inner";

    if (options.resizable !== false) {
      this.splitter = document.createElement("div");
      this.splitter.className = "lg-dock-panel__splitter";
      this.splitter.setAttribute("role", "separator");
      this.splitter.setAttribute("aria-orientation", side === "bottom" ? "horizontal" : "vertical");
      this.splitter.title = "拖动调整尺寸";
      this.installResize(this.splitter, side);
      // 底部停靠：分隔条在顶部；左/右停靠：分隔条在内侧边缘（right 在左、left 在右）
      if (side === "left") this.root.append(this.inner, this.splitter);
      else this.root.append(this.splitter, this.inner);
    } else {
      this.root.append(this.inner);
    }

    this.header = document.createElement("header");
    this.header.className = "lg-dock-panel__header";

    this.tabsBar = document.createElement("div");
    this.tabsBar.className = "lg-dock-panel__tabs";
    this.tabsBar.setAttribute("role", "tablist");
    this.header.append(this.tabsBar);

    this.extra = document.createElement("div");
    this.extra.className = "lg-dock-panel__extra";
    this.header.append(this.extra);

    if (options.collapsible !== false) {
      this.collapseButton = document.createElement("button");
      this.collapseButton.type = "button";
      this.collapseButton.className = "lg-dock-panel__collapse";
      this.collapseButton.title = "折叠 / 展开";
      this.collapseButton.innerHTML = iconMarkup("chevronDown", { size: 12 }) || "▾";
      this.collapseButton.addEventListener("click", () => this.setCollapsed(!this.collapsed));
      this.header.append(this.collapseButton);
    }

    this.inner.append(this.header);

    this.body = document.createElement("div");
    this.body.className = "lg-dock-panel__body";
    this.inner.append(this.body);

    this.setTabs(options.tabs ?? [], options.activeTab);
    if (this.collapsed) this.setCollapsed(true);
  }

  /* ---------------------------------------------------------------- 标签 */

  setTabs(tabs: DockPanelTab[], activeTab?: string): this {
    this.tabs = tabs.map(tab => ({ ...tab }));
    this.tabsBar.replaceChildren();
    for (const tab of this.tabs) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `lg-dock-panel__tab ${tab.className ?? ""}`.trim();
      button.dataset.tab = tab.id;
      button.setAttribute("role", "tab");
      for (const [name, value] of Object.entries(tab.attrs ?? {})) button.setAttribute(name, value);
      if (tab.icon) {
        const icon = document.createElement("span");
        icon.className = "lg-dock-panel__tab-icon";
        icon.innerHTML = iconMarkup(tab.icon, { size: 13 });
        button.append(icon);
      }
      if (tab.label) {
        const label = document.createElement("span");
        label.className = "lg-dock-panel__tab-label";
        label.textContent = tab.label;
        button.append(label);
      }
      button.addEventListener("click", () => this.setActiveTab(tab.id));
      this.tabsBar.append(button);
    }

    const next = activeTab && this.tabs.some(tab => tab.id === activeTab) ? activeTab : this.tabs[0]?.id ?? null;
    if (next) this.setActiveTab(next);
    else {
      this.activeId = null;
      this.body.replaceChildren();
    }
    return this;
  }

  addTab(tab: DockPanelTab, content?: string | HTMLElement): this {
    this.tabs.push({ ...tab });
    this.setTabs(this.tabs, tab.id);
    if (content !== undefined) this.setTabContent(tab.id, content);
    return this;
  }

  setActiveTab(id: string): this {
    if (!this.tabs.some(tab => tab.id === id)) return this;
    const changed = this.activeId !== id;
    this.activeId = id;

    for (const button of this.tabsBar.querySelectorAll<HTMLElement>(".lg-dock-panel__tab")) {
      const active = button.dataset.tab === id;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", String(active));
      button.tabIndex = active ? 0 : -1;
    }

    const cached = this.contentCache.get(id);
    if (cached !== undefined) this.mount(cached);
    else if (this.options.renderTab) {
      const content = this.options.renderTab(id);
      this.contentCache.set(id, content);
      this.mount(content);
    } else {
      this.body.replaceChildren();
    }

    this.emit("tabchange", { id, dock: this });
    if (changed) this.options.onTabChange?.(id, this);
    return this;
  }

  getActiveTab(): string | null {
    return this.activeId;
  }

  /** 给指定标签设置内容（未指定标签时给当前标签） */
  setTabContent(id: string, content: string | HTMLElement): this {
    this.contentCache.set(id, content);
    if (id === this.activeId) this.mount(content);
    return this;
  }

  /** 设置当前标签的内容（`renderTab` 之外的手动渲染路径） */
  setContent(content: string | HTMLElement): this {
    if (!this.activeId) return this;
    return this.setTabContent(this.activeId, content);
  }

  /* ---------------------------------------------------------------- 尺寸 */

  setSize(size: number): this {
    this.size = this.clampSize(size);
    if (!this.collapsed) this.applySize(this.size);
    return this;
  }

  /** 当前尺寸：没有显式尺寸时按实际渲染尺寸量 */
  getSize(): number {
    if (this.size !== null) return this.size;
    const rect = this.root.getBoundingClientRect();
    return Math.round((this.options.side ?? "right") === "bottom" ? rect.height : rect.width);
  }

  /** 重置为构造时的尺寸（构造时没给尺寸则清掉内联尺寸，交还父布局） */
  resetSize(): this {
    if (this.initialSize === null) {
      this.size = null;
      this.root.style.width = "";
      this.root.style.height = "";
      return this;
    }
    return this.setSize(this.initialSize);
  }

  /* ---------------------------------------------------------------- 折叠 */

  setCollapsed(collapsed: boolean): this {
    if (collapsed === this.collapsed) return this;
    this.collapsed = collapsed;
    this.root.classList.toggle("lg-dock-panel--collapsed", collapsed);
    this.collapseButton?.setAttribute("aria-expanded", String(!collapsed));

    if (collapsed) {
      this.restoreSize = this.getSize();
      this.applySize(this.options.collapsedSize ?? DEFAULT_COLLAPSED_SIZE);
    } else if (this.initialSize === null && this.restoreSize) {
      // 由父布局决定尺寸的停靠面板：展开后把宽度/高度还给父布局
      this.size = null;
      this.root.style.width = "";
      this.root.style.height = "";
    } else {
      this.applySize(this.restoreSize || this.getSize());
    }

    this.emit("collapse", { collapsed, dock: this });
    this.options.onCollapse?.(collapsed, this);
    return this;
  }

  isCollapsed(): boolean {
    return this.collapsed;
  }

  toggleCollapsed(): this {
    return this.setCollapsed(!this.collapsed);
  }

  /* ---------------------------------------------------------------- 杂项 */

  appendTo(parent: HTMLElement): this {
    parent.appendChild(this.root);
    return this;
  }

  destroy(): void {
    this.root.remove();
    this.contentCache.clear();
    this.removeAllListeners();
  }

  private mount(content: string | HTMLElement): void {
    if (typeof content === "string") this.body.innerHTML = content;
    else this.body.replaceChildren(content);
  }

  private applySize(size: number): void {
    const side = this.options.side ?? "right";
    if (side === "bottom") this.root.style.height = `${Math.round(size)}px`;
    else this.root.style.width = `${Math.round(size)}px`;
  }

  private clampSize(size: number): number {
    const min = this.options.minSize ?? 120;
    const max = this.options.maxSize ?? 900;
    return Math.max(min, Math.min(max, Math.round(size)));
  }

  private installResize(splitter: HTMLElement, side: DockSide): void {
    splitter.addEventListener("pointerdown", event => {
      if (event.button !== 0) return;
      event.preventDefault();
      const start = side === "bottom" ? event.clientY : event.clientX;
      const startSize = this.getSize();
      splitter.setPointerCapture?.(event.pointerId);
      this.root.classList.add("lg-dock-panel--resizing");

      const move = (moveEvent: PointerEvent) => {
        const delta = side === "bottom" ? moveEvent.clientY - start : moveEvent.clientX - start;
        const next = this.clampSize(side === "left" ? startSize + delta : startSize - delta);
        this.size = next;
        this.applySize(next);
        this.emit("resize", { size: next, dock: this });
        this.options.onResize?.(next, this);
      };

      const up = () => {
        this.root.classList.remove("lg-dock-panel--resizing");
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
      };

      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
    });

    splitter.addEventListener("dblclick", () => this.resetSize());
  }
}

export default DockPanel;
