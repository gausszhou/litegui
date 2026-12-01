/** Lightweight popup menus used by the ribbon, context menus and dropdowns. */

import { PopupMenu, type PopupMenuItem } from "@gausszhou/litegui-components";

export interface MenuItem {
  label?: string;
  icon?: string;
  shortcut?: string;
  checked?: boolean;
  disabled?: boolean;
  danger?: boolean;
  separator?: boolean;
  header?: boolean;
  hint?: string;
  swatches?: string[];
  swatchColumns?: number;
  onSwatch?: (color: string) => void;
  action?: () => void;
  submenu?: MenuItem[];
  /** Keep the root menu open after the action (used for toggles). */
  sticky?: boolean;
}

export type MenuSection = MenuItem[];

let activeMenu: PopupMenu | null = null;

export function isMenuOpen(): boolean {
  return Boolean(activeMenu?.isOpen);
}

export function closeMenus(): void {
  activeMenu?.close();
  activeMenu = null;
}

/** 深拷贝 app 菜单项为组件条目（swatches→swatchGrid、sticky→keepOpen） */
function toPopupItems(items: MenuSection): PopupMenuItem[] {
  return items.filter(Boolean).map(item => ({
    label: item.header ? undefined : item.label,
    header: item.header ? item.label : undefined,
    icon: item.icon,
    shortcut: item.shortcut,
    hint: item.hint,
    checked: item.checked,
    disabled: item.disabled,
    danger: item.danger,
    separator: item.separator,
    keepOpen: item.sticky,
    submenu: item.submenu ? toPopupItems(item.submenu) : undefined,
    swatchGrid: item.swatches
      ? {
          colors: item.swatches,
          columns: item.swatchColumns ?? 8,
          onSelect: color => item.onSwatch?.(color)
        }
      : undefined,
    action: item.action
  }));
}

function show(items: MenuSection, anchor: HTMLElement | { x: number; y: number }, align: "left" | "right", className?: string): void {
  closeMenus();
  const menu = new PopupMenu(toPopupItems(items), {
    className: ["gc-popup-menu", className ?? ""].filter(Boolean).join(" "),
    minWidth: 190,
    placement: align === "right" ? "bottom-end" : "bottom-start"
  });
  menu.on("close", () => {
    if (activeMenu !== menu) return;
    activeMenu = null;
    if (anchor instanceof HTMLElement) anchor.classList.remove("gc-menu-anchor--open");
  });
  menu.open(anchor);
  activeMenu = menu;
  if (anchor instanceof HTMLElement) anchor.classList.add("gc-menu-anchor--open");
}

export function openMenuAt(
  anchor: HTMLElement | null,
  items: MenuSection,
  options: { x?: number; y?: number; align?: "left" | "right"; className?: string } = {}
): void {
  const target = anchor ?? { x: options.x ?? 0, y: options.y ?? 0 };
  show(items, target, options.align ?? "left", options.className);
}

export function openMenu(x: number, y: number, items: MenuSection): void {
  show(items, { x, y }, "left");
}

/**
 * 组件的 PopupMenu 已内置外点/Esc/resize 关闭，这里保留空实现以兼容既有调用点。
 */
export function initMenus(): void {
  /* no-op：由 PopupMenu 统一处理 */
}
