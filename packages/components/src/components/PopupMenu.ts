import { EventMitter } from "@gausszhou/litegui-core";
import { Popover, type PopoverAnchor, type PopoverPlacement } from "./Popover";
import { icon } from "./Icons";

export interface PopupMenuItem {
  id?: string;
  label?: string;
  /** 已注册的图标名（见 `registerIcons`） */
  icon?: string;
  /** 右侧快捷键提示，例如 `Ctrl+C` */
  shortcut?: string;
  /** 标签后的次要说明（短文本，单行省略） */
  hint?: string;
  /** 附加到菜单行元素上的属性，便于测试钩子或自动化标记 */
  attrs?: Record<string, string>;
  /** 行首色块（CSS 颜色），与 icon 互斥时可同时显示 */
  swatch?: string;
  /** 勾选标记位置，默认 start */
  checkPosition?: "start" | "end";
  /** 色板块（颜色菜单用），渲染成多列色块网格；与 label 互斥 */
  swatchGrid?: {
    colors: string[];
    columns?: number;
    onSelect?: (color: string) => void;
  };
  checked?: boolean;
  disabled?: boolean;
  danger?: boolean;
  separator?: boolean;
  /** 分组标题（不可点击） */
  header?: string;
  submenu?: PopupMenuItem[];
  /** 点击回调；`this` 为所属菜单 */
  action?: (item: PopupMenuItem) => void;
  /** 点击后保持菜单打开（例如切换类条目） */
  keepOpen?: boolean;
}

export interface PopupMenuOptions {
  id?: string;
  className?: string;
  width?: number | string;
  minWidth?: number | string;
  placement?: PopoverPlacement;
  container?: HTMLElement;
  ariaLabel?: string;
  /** 点击任意可执行条目后关闭，默认 true */
  closeOnSelect?: boolean;
  /** 子菜单展开方式：`click`（默认）或 `hover`（桌面应用惯例，带 120ms 延迟） */
  submenuTrigger?: "click" | "hover";
  onSelect?: (item: PopupMenuItem) => void;
}

const DEFAULT_OPTIONS: Required<Pick<PopupMenuOptions, "closeOnSelect">> = { closeOnSelect: true };

/** 当前打开的所有菜单（用于统一处理 Esc / 外点） */
const openMenus: PopupMenu[] = [];
let globalBound = false;

function closeAllMenus(): void {
  for (const menu of [...openMenus].reverse()) menu.close();
}

function bindGlobalListeners(): void {
  if (globalBound) return;
  globalBound = true;

  document.addEventListener(
    "pointerdown",
    event => {
      if (!openMenus.length) return;
      const target = event.target as Node | null;
      if (!target) return;
      for (const menu of openMenus) {
        if (menu.root.contains(target) || menu.anchor?.contains?.(target)) return;
      }
      closeAllMenus();
    },
    true
  );

  document.addEventListener(
    "keydown",
    event => {
      if (!openMenus.length) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        closeAllMenus();
      }
    },
    true
  );

  window.addEventListener("resize", closeAllMenus);
  window.addEventListener("scroll", closeAllMenus, true);
}

/**
 * PopupMenu — 声明式弹出菜单。
 *
 * 条目模型覆盖应用里 15 份手写菜单的全部能力：图标、勾选、快捷键、禁用、危险项、
 * 分组标题、分隔线与子菜单，并自带键盘导航（↑↓/Home/End/Enter/Esc/→）。
 *
 * ```ts
 * const menu = new PopupMenu([
 *   { label: "重命名", icon: "text", shortcut: "F2", action: () => rename() },
 *   { separator: true },
 *   { label: "删除", icon: "trash", danger: true, action: () => remove() }
 * ]);
 * menu.open(button);
 * ```
 *
 * BEM:
 *   .lg-popup-menu, __item [--active/--checked/--disabled/--danger], __icon,
 *   __label, __shortcut, __submenu-arrow, __header, __separator
 */
export class PopupMenu extends EventMitter {
  public readonly popover: Popover;
  public readonly root: HTMLElement;
  public items: PopupMenuItem[];
  public anchor: HTMLElement | null = null;

  private readonly options: PopupMenuOptions;
  private activeIndex = -1;
  private submenu: PopupMenu | null = null;
  private submenuFor: HTMLElement | null = null;

  constructor(items: PopupMenuItem[] = [], options: PopupMenuOptions = {}) {
    super();
    this.items = items;
    this.options = { ...DEFAULT_OPTIONS, ...options };
    this.root = document.createElement("div");
    this.root.className = ["lg-popup-menu", options.className || ""].filter(Boolean).join(" ");
    this.root.setAttribute("role", "menu");
    this.root.setAttribute("aria-label", options.ariaLabel ?? "Menu");
    this.root.tabIndex = -1;

    this.popover = new Popover({
      id: options.id,
      // 应用传入的 className 同时作用于浮层与菜单根，便于一次性接管外框与条目皮肤
      className: ["lg-popup-menu-popover", options.className || ""].filter(Boolean).join(" "),
      content: this.root,
      width: options.width,
      minWidth: options.minWidth,
      placement: options.placement ?? "bottom-start",
      container: options.container,
      role: "presentation",
      // 菜单自管 Esc/外点，保证嵌套菜单先关最深层
      closeOnEscape: false,
      closeOnOutside: false
    });

    this.root.addEventListener("keydown", this.handleKeyDown);
    this.render();
  }

  get isOpen(): boolean {
    return this.popover.isOpen;
  }

  /** 打开菜单；可同时替换条目与锚点 */
  open(anchor: HTMLElement | PopoverAnchor, items?: PopupMenuItem[]): this {
    if (items) this.items = items;
    if (anchor instanceof HTMLElement) this.anchor = anchor;
    this.render();
    bindGlobalListeners();
    this.popover.open(anchor);
    if (!openMenus.includes(this)) openMenus.push(this);
    const first = this.enabledIndexes()[0];
    if (first !== undefined) this.setActive(first);
    // 用鼠标点开时，浏览器会在 click 的默认动作里把焦点还给触发按钮，
    // 导致方向键失效；下一轮事件循环再把焦点抢回菜单。
    if (first !== undefined) {
      this.focusTimer = window.setTimeout(() => {
        if (this.isOpen && !this.root.contains(document.activeElement)) this.setActive(this.activeIndex);
      }, 0);
    }
    this.emit("open", this);
    return this;
  }

  /** 关闭菜单（含子菜单） */
  close(): this {
    if (this.focusTimer) window.clearTimeout(this.focusTimer);
    this.focusTimer = 0;
    if (!this.popover.isOpen && !openMenus.includes(this)) return this;
    this.closeSubmenu();
    this.popover.close("menu");
    // 菜单是一次性浮层：关闭后从 DOM 移除，避免应用反复打开时残留隐藏节点
    this.popover.root.remove();
    this.anchor = null;
    const index = openMenus.indexOf(this);
    if (index !== -1) openMenus.splice(index, 1);
    const active = document.activeElement;
    if (active instanceof HTMLElement && this.root.contains(active)) active.blur();
    this.emit("close", this);
    return this;
  }

  setItems(items: PopupMenuItem[]): this {
    this.items = items;
    this.render();
    return this;
  }

  private render(): void {
    this.root.textContent = "";
    this.activeIndex = -1;

    this.items.forEach((item, index) => {
      if (item.separator) {
        const separator = document.createElement("div");
        separator.className = "lg-popup-menu__separator";
        separator.setAttribute("role", "separator");
        this.root.appendChild(separator);
        return;
      }
      if (item.header) {
        const header = document.createElement("div");
        header.className = "lg-popup-menu__header";
        header.textContent = item.header;
        this.root.appendChild(header);
        return;
      }
      if (item.swatchGrid) {
        const grid = document.createElement("div");
        grid.className = "lg-popup-menu__swatches";
        grid.style.setProperty("--lg-swatch-grid-columns", String(item.swatchGrid.columns ?? 8));
        for (const color of item.swatchGrid.colors) {
          const swatch = document.createElement("button");
          swatch.type = "button";
          swatch.className = "lg-popup-menu__swatch-cell";
          swatch.style.background = color === "transparent" ? "#ffffff" : color;
          swatch.title = color === "transparent" ? "No fill" : color;
          swatch.setAttribute("aria-label", swatch.title);
          swatch.addEventListener("click", () => {
            item.swatchGrid?.onSelect?.(color);
            item.action?.(item);
            if (!item.keepOpen) closeAllMenus();
          });
          grid.appendChild(swatch);
        }
        this.root.appendChild(grid);
        return;
      }

      const row = document.createElement("button");
      row.type = "button";
      row.className = "lg-popup-menu__item";
      row.dataset.index = String(index);
      row.setAttribute("role", "menuitem");
      if (item.id) row.dataset.id = item.id;
      if (item.attrs) {
        for (const [name, value] of Object.entries(item.attrs)) row.setAttribute(name, value);
      }
      if (item.checked !== undefined) {
        row.classList.toggle("lg-popup-menu__item--checked", item.checked);
        row.setAttribute("role", "menuitemcheckbox");
        row.setAttribute("aria-checked", String(Boolean(item.checked)));
      }
      if (item.disabled) {
        row.classList.add("lg-popup-menu__item--disabled");
        row.disabled = true;
        row.setAttribute("aria-disabled", "true");
      }
      if (item.danger) row.classList.add("lg-popup-menu__item--danger");
      if (item.submenu?.length) {
        row.classList.add("lg-popup-menu__item--has-submenu");
        row.setAttribute("aria-haspopup", "menu");
        row.setAttribute("aria-expanded", "false");
      }

      const checkAtEnd = item.checkPosition === "end";
      const check = document.createElement("span");
      check.className = "lg-popup-menu__check";
      if (item.checked) check.innerHTML = icon("check", { size: 12 });
      if (!checkAtEnd) row.appendChild(check);

      if (item.swatch) {
        const swatch = document.createElement("span");
        swatch.className = "lg-popup-menu__swatch";
        swatch.style.background = item.swatch;
        swatch.setAttribute("aria-hidden", "true");
        row.appendChild(swatch);
      }

      if (item.icon && icon(item.icon)) {
        const iconEl = document.createElement("span");
        iconEl.className = "lg-popup-menu__icon";
        iconEl.innerHTML = icon(item.icon, { size: 14 });
        row.appendChild(iconEl);
      }

      const label = document.createElement("span");
      label.className = "lg-popup-menu__label";
      label.textContent = item.label ?? "";
      row.appendChild(label);

      if (item.hint) {
        const hint = document.createElement("span");
        hint.className = "lg-popup-menu__hint";
        hint.textContent = item.hint;
        row.appendChild(hint);
      }

      if (item.shortcut) {
        const shortcut = document.createElement("span");
        shortcut.className = "lg-popup-menu__shortcut";
        shortcut.textContent = item.shortcut;
        row.appendChild(shortcut);
      }

      if (checkAtEnd) row.appendChild(check);

      if (item.submenu?.length) {
        const arrow = document.createElement("span");
        arrow.className = "lg-popup-menu__submenu-arrow";
        arrow.innerHTML = icon("chevron-right", { size: 12 });
        row.appendChild(arrow);
      }

      row.addEventListener("pointerenter", () => {
        this.setActive(index);
        if (this.options.submenuTrigger === "hover") this.scheduleHoverSubmenu(item, index);
      });
      row.addEventListener("pointerleave", () => this.cancelHoverSubmenu());
      row.addEventListener("click", () => this.activate(index));
      this.root.appendChild(row);
    });
  }

  private enabledIndexes(): number[] {
    const indexes: number[] = [];
    this.items.forEach((item, index) => {
      if (!item.separator && !item.header && !item.disabled) indexes.push(index);
    });
    return indexes;
  }

  private setActive(index: number): void {
    this.activeIndex = index;
    for (const row of this.rowElements()) {
      row.classList.toggle("lg-popup-menu__item--active", Number(row.dataset.index) === index);
    }
    const row = this.rowFor(index);
    if (row && this.popover.isOpen) row.focus({ preventScroll: true });
    this.emit("active", this.items[index]);
  }

  private rowElements(): HTMLElement[] {
    return [...this.root.querySelectorAll<HTMLElement>(".lg-popup-menu__item")];
  }

  private rowFor(index: number): HTMLElement | null {
    return this.root.querySelector<HTMLElement>(`.lg-popup-menu__item[data-index="${index}"]`);
  }

  private moveActive(delta: number): void {
    const indexes = this.enabledIndexes();
    if (!indexes.length) return;
    const current = indexes.indexOf(this.activeIndex);
    const next = current === -1 ? (delta > 0 ? 0 : indexes.length - 1) : (current + delta + indexes.length) % indexes.length;
    this.setActive(indexes[next]);
  }

  private hoverTimer = 0;
  private focusTimer = 0;

  private scheduleHoverSubmenu(item: PopupMenuItem, index: number): void {
    this.cancelHoverSubmenu();
    if (!item.submenu?.length) {
      // 悬停到无子菜单的行时收起已展开的子菜单，避免残留在旁边
      this.closeSubmenu();
      return;
    }
    this.hoverTimer = window.setTimeout(() => this.openSubmenu(item, index), 120);
  }

  private cancelHoverSubmenu(): void {
    if (this.hoverTimer) window.clearTimeout(this.hoverTimer);
    this.hoverTimer = 0;
  }

  private activate(index: number): void {
    const item = this.items[index];
    if (!item || item.disabled) return;

    if (item.submenu?.length) {
      this.openSubmenu(item, index);
      return;
    }

    item.action?.(item);
    this.options.onSelect?.(item);
    this.emit("select", item);

    if (item.keepOpen) return;
    if (this.options.closeOnSelect !== false) closeAllMenus();
  }

  private openSubmenu(item: PopupMenuItem, index: number): void {
    const row = this.rowFor(index);
    if (!row) return;
    if (this.submenu && this.submenuFor === row) return;

    this.closeSubmenu();
    // 子菜单继承父菜单的皮肤与交互配置，避免与父菜单样式不一致
    this.submenu = new PopupMenu(item.submenu!, {
      container: this.options.container,
      className: this.options.className,
      minWidth: this.options.minWidth,
      submenuTrigger: this.options.submenuTrigger,
      closeOnSelect: this.options.closeOnSelect,
      onSelect: selected => {
        this.options.onSelect?.(selected);
        this.emit("select", selected);
      }
    });
    this.submenuFor = row;
    row.setAttribute("aria-expanded", "true");
    row.classList.add("lg-popup-menu__item--submenu-open");
    this.submenu.open(row, item.submenu!);
    const popoverRoot = this.submenu.popover.root;
    popoverRoot.classList.add("lg-popover--submenu");
    popoverRoot.style.zIndex = String(9000 + openMenus.length);
    this.emit("submenu-open", item);
  }

  private closeSubmenu(): void {
    this.cancelHoverSubmenu();
    if (!this.submenu) return;
    this.submenu.close();
    this.submenu = null;
    if (this.submenuFor) {
      this.submenuFor.setAttribute("aria-expanded", "false");
      this.submenuFor.classList.remove("lg-popup-menu__item--submenu-open");
      this.submenuFor = null;
    }
  }

  private handleKeyDown = (event: KeyboardEvent): void => {
    switch (event.key) {
      case "ArrowDown":
        this.moveActive(1);
        event.preventDefault();
        break;
      case "ArrowUp":
        this.moveActive(-1);
        event.preventDefault();
        break;
      case "Home": {
        const first = this.enabledIndexes()[0];
        if (first !== undefined) this.setActive(first);
        event.preventDefault();
        break;
      }
      case "End": {
        const indexes = this.enabledIndexes();
        const last = indexes[indexes.length - 1];
        if (last !== undefined) this.setActive(last);
        event.preventDefault();
        break;
      }
      case "ArrowRight": {
        const item = this.items[this.activeIndex];
        if (item?.submenu?.length) {
          this.openSubmenu(item, this.activeIndex);
          const first = this.submenu?.enabledIndexes()[0];
          if (first !== undefined) this.submenu?.setActive(first);
        }
        event.preventDefault();
        break;
      }
      case "ArrowLeft":
        this.closeSubmenu();
        event.preventDefault();
        break;
      case "Enter":
      case " ": {
        const item = this.items[this.activeIndex];
        if (item && !item.disabled) this.activate(this.activeIndex);
        event.preventDefault();
        break;
      }
    }
  };
}

/**
 * 一次性打开菜单的便捷函数。
 *
 * @returns 已打开的 `PopupMenu`，调用方可用 `close()` 提前关闭
 */
export function openPopupMenu(
  items: PopupMenuItem[],
  anchor: HTMLElement | PopoverAnchor,
  options: PopupMenuOptions = {}
): PopupMenu {
  const menu = new PopupMenu(items, options);
  menu.open(anchor);
  return menu;
}

export default PopupMenu;