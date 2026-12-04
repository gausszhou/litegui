import { EventMitter } from "@gausszhou/litegui-core";
import { PopupMenu, type PopupMenuItem, type PopupMenuOptions } from "./PopupMenu";

export interface MenuBarMenu {
  id: string;
  /** 栏上显示的文字，例如 `File` */
  label: string;
  /** 条目：数组或「每次打开现算」的函数 */
  items: PopupMenuItem[] | (() => PopupMenuItem[]);
  /** 这个菜单的弹层选项（宽度、皮肤类名……） */
  menuOptions?: PopupMenuOptions;
  disabled?: boolean;
}

export interface MenuBarOptions {
  menus?: MenuBarMenu[];
  className?: string;
  /** 加在每个菜单标题上的类名，用来保留应用自己的 BEM（如 `sc-menu-btn`） */
  itemClassName?: string;
  /** 弹层挂载容器；默认 document.body */
  container?: HTMLElement;
  /** 统一的弹层选项，可被单个菜单的 menuOptions 覆盖 */
  menuOptions?: PopupMenuOptions;
  /** 菜单打开 / 关闭 */
  onOpen?: (id: string, bar: MenuBar) => void;
  onClose?: (id: string, bar: MenuBar) => void;
  /** 任意条目被点击（条目自己的 action 仍会执行） */
  onSelect?: (item: PopupMenuItem, id: string, bar: MenuBar) => void;
}

/**
 * MenuBar — 桌面式菜单栏。
 *
 * 一行菜单标题（File / Edit / View…），点开后是 `PopupMenu`；打开状态下把鼠标移到下一个标题会直接切换，
 * 这是桌面应用（Blender、VS Code、Windows 菜单）的惯例。条目既可以传数组，也可以传函数按需现算。
 *
 * ```ts
 * const bar = new MenuBar({
 *   menus: [
 *     { id: "file", label: "File", items: () => fileMenuItems(this) },
 *     { id: "edit", label: "Edit", items: () => editMenuItems(this) }
 *   ]
 * });
 * bar.appendTo(header.left);
 * ```
 *
 * BEM：`.lg-menu-bar`、`__item` [--active/--disabled]、`__label`
 */
export class MenuBar extends EventMitter {
  public readonly root: HTMLElement;
  public options: MenuBarOptions;

  private menus: MenuBarMenu[] = [];
  private buttons = new Map<string, HTMLButtonElement>();
  private popup: PopupMenu | null = null;
  private openId: string | null = null;
  private hovering = 0;

  constructor(options: MenuBarOptions = {}) {
    super();
    this.options = options;
    this.root = document.createElement("nav");
    this.root.className = `lg-menu-bar ${options.className ?? ""}`.trim();
    this.root.setAttribute("role", "menubar");
    this.setMenus(options.menus ?? []);
  }

  /* ---------------------------------------------------------------- 菜单 */

  setMenus(menus: MenuBarMenu[]): this {
    this.close();
    this.menus = menus.map(menu => ({ ...menu }));
    this.buttons.clear();
    this.root.replaceChildren();

    for (const menu of this.menus) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `lg-menu-bar__item ${this.options.itemClassName ?? ""}`.trim();
      button.dataset.menu = menu.id;
      button.setAttribute("role", "menuitem");
      button.setAttribute("aria-haspopup", "menu");
      button.setAttribute("aria-expanded", "false");
      button.disabled = Boolean(menu.disabled);

      const label = document.createElement("span");
      label.className = "lg-menu-bar__label";
      label.textContent = menu.label;
      button.append(label);

      button.addEventListener("click", event => {
        event.stopPropagation();
        if (menu.disabled) return;
        if (this.openId === menu.id) this.close();
        else this.open(menu.id);
      });
      // 已经打开一个菜单时，移到别的标题上直接切过去（桌面惯例）
      button.addEventListener("pointerenter", () => {
        if (!this.openId || this.openId === menu.id || menu.disabled) return;
        window.clearTimeout(this.hovering);
        this.hovering = window.setTimeout(() => this.open(menu.id), 60);
      });

      this.buttons.set(menu.id, button);
      this.root.append(button);
    }
    return this;
  }

  open(id: string): this {
    const menu = this.menus.find(entry => entry.id === id);
    const button = this.buttons.get(id);
    if (!menu || !button || menu.disabled) return this;

    const items = typeof menu.items === "function" ? menu.items() : menu.items;
    const options: PopupMenuOptions = {
      ...this.options.menuOptions,
      ...menu.menuOptions,
      container: menu.menuOptions?.container ?? this.options.container ?? this.options.menuOptions?.container,
      onSelect: item => {
        menu.menuOptions?.onSelect?.(item);
        this.options.menuOptions?.onSelect?.(item);
        this.options.onSelect?.(item, id, this);
      }
    };

    this.closeCurrent();
    this.popup = new PopupMenu(items, options);
    this.popup.on("close", () => {
      if (this.openId === id) this.setOpenId(null);
    });
    this.popup.open(button);
    this.setOpenId(id);
    this.emit("open", { id, bar: this });
    this.options.onOpen?.(id, this);
    return this;
  }

  close(): this {
    this.closeCurrent();
    return this;
  }

  get isOpen(): boolean {
    return this.openId !== null;
  }

  get activeId(): string | null {
    return this.openId;
  }

  /** 菜单标题元素（应用要挂自己的类名/测试钩子时用） */
  getButton(id: string): HTMLButtonElement | undefined {
    return this.buttons.get(id);
  }

  appendTo(parent: HTMLElement): this {
    parent.appendChild(this.root);
    return this;
  }

  destroy(): void {
    this.closeCurrent();
    this.root.remove();
    this.buttons.clear();
    this.menus = [];
    this.removeAllListeners();
  }

  /* ---------------------------------------------------------------- 内部 */

  private closeCurrent(): void {
    window.clearTimeout(this.hovering);
    if (this.popup) {
      const popup = this.popup;
      this.popup = null;
      popup.close();
    }
    this.setOpenId(null);
  }

  private setOpenId(id: string | null): void {
    const previous = this.openId;
    if (previous === id) return;
    this.openId = id;
    for (const [menuId, button] of this.buttons) {
      const active = menuId === id;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-expanded", String(active));
    }
    if (previous && id === null) {
      this.emit("close", { id: previous, bar: this });
      this.options.onClose?.(previous, this);
    }
  }
}

export default MenuBar;
