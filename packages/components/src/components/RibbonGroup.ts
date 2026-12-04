import { EventMitter } from "@gausszhou/litegui-core";
import { iconMarkup } from "./Icons";
import { Popover } from "./Popover";

export type RibbonButtonSize = "large" | "small" | "tiny";

export interface RibbonButtonOptions {
  /** 按钮文字；`tiny` 只显示图标时也可以只给 `title` */
  label?: string;
  /**
   * 图标：已注册的图标名，或一段内联 SVG 字符串
   * （应用自己的 `icon()` 输出可直接传进来）。
   */
  icon?: string;
  /** 图标尺寸，默认 large 26 / small 16 / tiny 16 */
  iconSize?: number;
  size?: RibbonButtonSize;
  /** 命令名，写到 `data-command` 上，便于应用用事件委托统一分发 */
  command?: string;
  /** 弹层名，写到 `data-popup` 上（应用自己的弹层系统） */
  popup?: string;
  /** 显示下拉箭头（有弹层时通常同时置 true） */
  menu?: boolean;
  /** 初始按下态，同时写入 `.is-active` 与 `aria-pressed` */
  active?: boolean;
  disabled?: boolean;
  title?: string;
  /** 颜色小方块（填充 / 高亮色） */
  swatch?: string;
  className?: string;
  /**
   * 额外的 HTML 属性，例如应用自己的分发契约 `{ "data-action": "paste" }`。
   * 组件自己的 `command` / `popup` 写的是 `data-command` / `data-popup`，两者可以并存。
   */
  attrs?: Record<string, string>;
  onClick?: (button: RibbonButton, event: MouseEvent) => void;
}

export interface RibbonGalleryItem {
  id: string;
  label?: string;
  /** 缩略内容：HTML 字符串或现成元素 */
  preview?: string | HTMLElement;
  active?: boolean;
  disabled?: boolean;
  title?: string;
}

export interface RibbonGalleryOptions {
  label: string;
  icon?: string;
  iconSize?: number;
  size?: RibbonButtonSize;
  title?: string;
  /** 网格列数，默认 4 */
  columns?: number;
  /** 弹层宽度，默认按列数估算 */
  width?: number | string;
  /** 弹层挂载容器，默认 `document.body`；嵌在模态框 / 作用域样式里时传自己的容器 */
  container?: HTMLElement;
  items?: RibbonGalleryItem[];
  /** 完全自定义弹层内容（表格插入器、主题缩略图这类） */
  render?: (gallery: RibbonGallery) => HTMLElement;
  onSelect?: (item: RibbonGalleryItem, gallery: RibbonGallery) => void;
}

/**
 * 行 / 堆叠里的一项：按钮配置，或一个现成元素（字号框、下拉组合框这类应用自有控件）。
 */
export type RibbonGroupItem = RibbonButtonOptions | HTMLElement;

export interface RibbonGroupOptions {
  title?: string;
  className?: string;
  /** 内容区（`.lg-ribbon-group__body`）的附加类名，用来挂应用自己的多行 / 宽度规则 */
  bodyClassName?: string;
  /** 折叠成「标题 + 箭头」，点开用浮层列出组内内容 */
  collapsed?: boolean;
  /** 组内部的纵向排布方式：`top` 顶部对齐（默认）/ `center` 居中 */
  align?: "top" | "center";
  /** 组尾部的「更多」箭头，点击派发 `more` 事件 */
  more?: boolean;
  /** 折叠浮层的挂载容器，默认 `document.body` */
  container?: HTMLElement;
  onMore?: (group: RibbonGroup) => void;
}

function isSvgMarkup(value: string): boolean {
  return value.trimStart().startsWith("<");
}

function resolveIcon(icon: string | undefined, size: number): string {
  if (!icon) return "";
  return isSvgMarkup(icon) ? icon : iconMarkup(icon, { size });
}

/**
 * 只给没写尺寸的 `<svg>` 补 width/height（应用自己的 `icon()` 常常只给 viewBox，
 * 浏览器会按 300×150 渲染）。已有的属性不去动——`stroke-width` 里也有 `width=`，
 * 用正则替换会被改坏；尺寸最终由 CSS 的 100% 兜住。
 */
function withSvgSize(markup: string, size: number): string {
  return markup.replace(/<svg\b([^>]*)>/i, (_tag, attrs: string) => {
    let trimmed = attrs ?? "";
    if (!/(?:^|\s)width=/.test(trimmed)) trimmed += ` width="${size}"`;
    if (!/(?:^|\s)height=/.test(trimmed)) trimmed += ` height="${size}"`;
    return `<svg${trimmed}>`;
  });
}

const BUTTON_ICON_SIZE: Record<RibbonButtonSize, number> = { large: 26, small: 16, tiny: 16 };

/**
 * RibbonButton — 功能区里的一个命令按钮。
 *
 * 三种尺寸：`large`（图标在上、文字在下）、`small`（图标 + 文字并排）、`tiny`（只有图标）。
 * `command` / `popup` 会写到 `data-command` / `data-popup` 上，应用可以用事件委托统一分发，
 * 也可以直接用 `onClick`。
 *
 * BEM: `.lg-ribbon-button` [--large/--small/--tiny/is-active/--with-swatch]
 */
export class RibbonButton extends EventMitter {
  public readonly root: HTMLButtonElement;
  public readonly options: RibbonButtonOptions;
  public readonly iconElement: HTMLElement | null = null;
  public readonly labelElement: HTMLElement | null = null;

  private pressed: boolean;

  constructor(options: RibbonButtonOptions) {
    super();
    this.options = { ...options };
    this.pressed = Boolean(options.active);
    const size = options.size ?? "large";
    this.root = document.createElement("button");
    this.root.type = "button";
    this.root.className = `lg-ribbon-button lg-ribbon-button--${size}`;
    for (const name of (options.className ?? "").split(/\s+/).filter(Boolean)) this.root.classList.add(name);
    if (options.command) this.root.dataset.command = options.command;
    if (options.popup) this.root.dataset.popup = options.popup;
    if (options.disabled) this.root.disabled = true;
    for (const [name, value] of Object.entries(options.attrs ?? {})) this.root.setAttribute(name, value);

    const title = options.title ?? options.label ?? "";
    if (title) this.root.title = title;

    const iconSize = options.iconSize ?? BUTTON_ICON_SIZE[size];
    const markup = resolveIcon(options.icon, iconSize);
    if (markup) {
      this.iconElement = document.createElement("span");
      this.iconElement.className = "lg-ribbon-button__icon";
      this.iconElement.style.setProperty("--ribbon-icon-size", `${iconSize}px`);
      this.iconElement.innerHTML = withSvgSize(markup, iconSize);
      this.root.append(this.iconElement);
    }

    if (options.label && size !== "tiny") {
      this.labelElement = document.createElement("span");
      this.labelElement.className = "lg-ribbon-button__label";
      this.labelElement.textContent = options.label;
      this.root.append(this.labelElement);
    }

    if (options.swatch) {
      this.root.classList.add("lg-ribbon-button--with-swatch");
      const swatch = document.createElement("span");
      swatch.className = "lg-ribbon-button__swatch";
      swatch.style.setProperty("--ribbon-swatch", options.swatch);
      this.root.append(swatch);
    }

    if (options.menu) {
      const caret = document.createElement("span");
      caret.className = "lg-ribbon-button__caret";
      caret.innerHTML = iconMarkup("chevronDown", { size: 9 }) || "▾";
      // 大按钮的箭头跟文字排在一起（Fluent / Word 的形态），不要单独占一行
      if (size === "large" && this.labelElement) this.labelElement.append(caret);
      else this.root.append(caret);
    }

    this.applyPressed();
    this.root.addEventListener("click", event => {
      if (this.root.disabled) return;
      this.emit("click", { button: this, event });
      this.options.onClick?.(this, event);
    });
  }

  getActive(): boolean {
    return this.pressed;
  }

  setActive(active: boolean): this {
    this.pressed = active;
    this.applyPressed();
    return this;
  }

  setDisabled(disabled: boolean): this {
    this.root.disabled = disabled;
    return this;
  }

  setLabel(label: string): this {
    if (this.labelElement) this.labelElement.textContent = label;
    return this;
  }

  private applyPressed(): void {
    this.root.classList.toggle("is-active", this.pressed);
    this.root.classList.toggle("lg-ribbon-button--active", this.pressed);
    if (this.pressed) this.root.setAttribute("aria-pressed", "true");
    else this.root.removeAttribute("aria-pressed");
  }
}

/**
 * RibbonGallery — 「大按钮 + 网格弹层」的画廊（主题、形状、表格尺寸……）。
 *
 * 弹层内容可以是 `items` 网格，也可以用 `render()` 完全自定义；
 * 选中项派发 `select` 事件并关闭弹层。
 *
 * BEM: `.lg-ribbon-gallery`，弹层 `.lg-ribbon-gallery__panel` / `__grid` / `__item`
 */
export class RibbonGallery extends EventMitter {
  public readonly button: RibbonButton;
  public readonly options: RibbonGalleryOptions;

  private popover: Popover | null = null;
  private panel: HTMLElement | null = null;
  private grid: HTMLElement | null = null;

  constructor(options: RibbonGalleryOptions) {
    super();
    this.options = options;
    this.button = new RibbonButton({
      label: options.label,
      icon: options.icon,
      iconSize: options.iconSize,
      size: options.size ?? "large",
      title: options.title ?? options.label,
      menu: true,
      active: false,
      onClick: () => this.toggle()
    });
    this.button.root.classList.add("lg-ribbon-gallery__button");
  }

  get root(): HTMLElement {
    return this.button.root;
  }

  get isOpen(): boolean {
    return Boolean(this.popover);
  }

  /** 弹层根元素（打开后才有），方便应用追加「自定义尺寸」这类额外内容 */
  get panelElement(): HTMLElement | null {
    return this.panel;
  }

  /** `items` 网格元素（打开后才有）；用 `render()` 自定义时为 null */
  get gridElement(): HTMLElement | null {
    return this.grid;
  }

  open(): this {
    if (this.popover) return this;
    const panel = document.createElement("div");
    panel.className = "lg-ribbon-gallery__panel";
    if (this.options.width) panel.style.width = typeof this.options.width === "number" ? `${this.options.width}px` : this.options.width;

    if (this.options.render) {
      panel.append(this.options.render(this));
    } else {
      panel.append(this.buildGrid());
    }

    const popover = new Popover({
      anchor: this.button.root,
      placement: "bottom-start",
      className: "lg-ribbon-gallery__popover",
      content: panel,
      container: this.options.container,
      minWidth: this.options.width ?? 180,
      onClose: () => {
        this.popover = null;
        this.panel = null;
        this.grid = null;
        this.button.setActive(false);
        this.emit("close", { gallery: this });
      }
    });
    this.popover = popover;
    this.panel = panel;
    this.button.setActive(true);
    popover.open();
    this.emit("open", { gallery: this });
    return this;
  }

  close(): this {
    this.popover?.close();
    return this;
  }

  toggle(): this {
    return this.isOpen ? this.close() : this.open();
  }

  /** 选中某一项（点击或外部调用），派发 `select` 并关闭 */
  select(id: string): this {
    const item = this.options.items?.find(candidate => candidate.id === id);
    if (!item || item.disabled) return this;
    this.options.onSelect?.(item, this);
    this.emit("select", { item, gallery: this });
    this.close();
    return this;
  }

  private buildGrid(): HTMLElement {
    const grid = document.createElement("div");
    grid.className = "lg-ribbon-gallery__grid";
    grid.style.setProperty("--ribbon-gallery-columns", String(this.options.columns ?? 4));
    grid.setAttribute("role", "listbox");

    for (const item of this.options.items ?? []) {
      const tile = document.createElement("button");
      tile.type = "button";
      tile.className = "lg-ribbon-gallery__item";
      tile.dataset.id = item.id;
      tile.setAttribute("role", "option");
      if (item.title ?? item.label) tile.title = item.title ?? item.label ?? "";
      if (item.active) {
        tile.classList.add("is-active");
        tile.setAttribute("aria-selected", "true");
      }
      if (item.disabled) tile.disabled = true;
      if (typeof item.preview === "string") tile.innerHTML = item.preview;
      else if (item.preview) tile.append(item.preview);
      if (item.label) {
        const label = document.createElement("span");
        label.className = "lg-ribbon-gallery__label";
        label.textContent = item.label;
        tile.append(label);
      }
      tile.addEventListener("click", () => this.select(item.id));
      grid.append(tile);
    }
    this.grid = grid;
    return grid;
  }
}

/**
 * RibbonGroup — 功能区里的一个组（标题 + 内容区）。
 *
 * 内容区由若干「块」组成：单个按钮、竖排小按钮、横排一行、分隔线、自定义控件或画廊。
 * `collapsed` 时整组折成「标题 + 箭头」，点开在浮层里展示同样的内容（窗口变窄时的溢出形态）。
 *
 * ```ts
 * const group = new RibbonGroup({ title: "Clipboard" });
 * group.addButton({ label: "Paste", icon: "paste", command: "paste" });
 * group.addStack([
 *   { label: "Cut", icon: "cut", size: "small", command: "cut" },
 *   { label: "Copy", icon: "copy", size: "small", command: "copy" }
 * ]);
 * group.appendTo(ribbonBody);
 * ```
 *
 * BEM: `.lg-ribbon-group` [--collapsed]，`__body`、`__title`、`__stack`、`__row`、`__separator`、`__collapsed`
 */
export class RibbonGroup extends EventMitter {
  public readonly root: HTMLElement;
  public readonly body: HTMLElement;
  public readonly titleElement: HTMLElement | null = null;
  public options: RibbonGroupOptions;

  private collapsedButton: HTMLButtonElement | null = null;
  private popover: Popover | null = null;
  private moreButton: RibbonButton | null = null;

  constructor(options: RibbonGroupOptions = {}) {
    super();
    this.options = options;
    this.root = document.createElement("div");
    this.root.className = "lg-ribbon-group";
    for (const name of (options.className ?? "").split(/\s+/).filter(Boolean)) this.root.classList.add(name);
    if (options.title) this.root.setAttribute("aria-label", options.title);
    if (options.align === "center") this.root.classList.add("lg-ribbon-group--align-center");

    this.body = document.createElement("div");
    this.body.className = "lg-ribbon-group__body";
    for (const name of (options.bodyClassName ?? "").split(/\s+/).filter(Boolean)) this.body.classList.add(name);
    this.root.append(this.body);

    if (options.title) {
      this.titleElement = document.createElement("div");
      this.titleElement.className = "lg-ribbon-group__title";
      this.titleElement.textContent = options.title;

      const wrapper = document.createElement("div");
      wrapper.className = "lg-ribbon-group__label";
      wrapper.append(this.titleElement);
      this.root.append(wrapper);
    }

    this.collapsedButton = document.createElement("button");
    this.collapsedButton.type = "button";
    this.collapsedButton.className = "lg-ribbon-group__collapsed";
    this.collapsedButton.hidden = true;
    this.collapsedButton.innerHTML = `<span class="lg-ribbon-group__collapsed-label">${options.title ?? ""}</span>`;
    const caret = document.createElement("span");
    caret.className = "lg-ribbon-group__collapsed-caret";
    caret.innerHTML = iconMarkup("chevronDown", { size: 10 }) || "▾";
    this.collapsedButton.append(caret);
    this.collapsedButton.addEventListener("click", () => this.toggleCollapsedPopover());
    this.root.append(this.collapsedButton);

    if (options.more) {
      this.moreButton = new RibbonButton({
        size: "tiny",
        icon: "chevronDown",
        title: "More",
        className: "lg-ribbon-group__more",
        onClick: () => {
          this.options.onMore?.(this);
          this.emit("more", { group: this });
        }
      });
      this.root.append(this.moreButton.root);
    }

    if (options.collapsed) this.setCollapsed(true);
  }

  /* ---------------------------------------------------------------- 内容 */

  addButton(options: RibbonButtonOptions): RibbonButton {
    const button = new RibbonButton(options);
    this.body.append(button.root);
    return button;
  }

  /** 竖排一组小按钮（Fluent 里典型的 3 行小按钮块） */
  addStack(items: RibbonGroupItem[]): this {
    const stack = document.createElement("div");
    stack.className = "lg-ribbon-group__stack";
    for (const item of items) stack.append(this.toElement(item, "small"));
    this.body.append(stack);
    return this;
  }

  /** 横排一行按钮（多调用几次就是多行）；元素项原样放入，方便混排自定义控件 */
  addRow(items: RibbonGroupItem[], options: { className?: string } = {}): this {
    const row = document.createElement("div");
    row.className = `lg-ribbon-group__row${options.className ? ` ${options.className}` : ""}`;
    for (const item of items) row.append(this.toElement(item, "small"));
    this.body.append(row);
    return this;
  }

  private toElement(item: RibbonGroupItem, size: RibbonButtonSize): HTMLElement {
    return item instanceof HTMLElement ? item : new RibbonButton({ size, ...item }).root;
  }

  /** 放入自定义控件（字号框、下拉框、样式缩略图等） */
  addContent(element: HTMLElement, options: { className?: string } = {}): HTMLElement {
    if (options.className) element.classList.add(...options.className.split(/\s+/).filter(Boolean));
    this.body.append(element);
    return element;
  }

  addSeparator(): this {
    const separator = document.createElement("span");
    separator.className = "lg-ribbon-group__separator";
    separator.setAttribute("role", "separator");
    this.body.append(separator);
    return this;
  }

  addGallery(options: RibbonGalleryOptions): RibbonGallery {
    // 组内画廊默认继承组的弹层容器，避免嵌在作用域样式 / 模态框里时浮层跑到 body
    const gallery = new RibbonGallery({ container: this.options.container, ...options });
    this.body.append(gallery.root);
    return gallery;
  }

  /* ---------------------------------------------------------------- 折叠 */

  setCollapsed(collapsed: boolean): this {
    this.root.classList.toggle("lg-ribbon-group--collapsed", collapsed);
    if (this.collapsedButton) this.collapsedButton.hidden = !collapsed;
    if (this.popover) this.closeCollapsedPopover();
    this.emit("collapse", { group: this, collapsed });
    return this;
  }

  isCollapsed(): boolean {
    return this.root.classList.contains("lg-ribbon-group--collapsed");
  }

  toggleCollapsedPopover(): this {
    if (this.popover) {
      this.closeCollapsedPopover();
      return this;
    }
    if (!this.collapsedButton) return this;
    this.popover = new Popover({
      anchor: this.collapsedButton,
      placement: "bottom-start",
      className: "lg-ribbon-group__popover",
      content: this.body,
      container: this.options.container,
      minWidth: 220,
      onClose: () => this.closeCollapsedPopover()
    });
    this.root.classList.add("lg-ribbon-group--open");
    this.collapsedButton.setAttribute("aria-expanded", "true");
    this.popover.open();
    return this;
  }

  closeCollapsedPopover(): this {
    const popover = this.popover;
    if (!popover) return this;
    this.popover = null;
    this.root.classList.remove("lg-ribbon-group--open");
    this.collapsedButton?.setAttribute("aria-expanded", "false");
    if (this.body.parentElement !== this.root) this.root.insertBefore(this.body, this.collapsedButton ?? null);
    popover.close();
    return this;
  }

  appendTo(parent: HTMLElement): this {
    parent.appendChild(this.root);
    return this;
  }

  destroy(): void {
    this.closeCollapsedPopover();
    this.removeAllListeners();
  }
}

export default RibbonGroup;
