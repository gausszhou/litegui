/**
 * MaterialCraft 轻量交互层：DOM 小工具、弹出菜单、模态框、消息条。
 * 与 vectorcraft / lightcraft 的写法保持一致：不依赖框架，弹层统一挂在 body 上。
 */
import { PopupMenu, ToastHost, type PopupMenuItem } from "@gausszhou/litegui-components";
import { icon } from "./icons";

/* ------------------------------------------------------------------ DOM 小工具 */

export function q<T extends Element>(selector: string, root: ParentNode = document): T {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error(`Missing element: ${selector}`);
  return element;
}

export function qa<T extends Element>(selector: string, root: ParentNode = document): T[] {
  return Array.from(root.querySelectorAll<T>(selector));
}

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = "",
  text?: string
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function iconButton(
  name: string,
  title: string,
  dataset: Record<string, string> = {},
  size = 16
): HTMLButtonElement {
  const button = el("button", "mc-icon-btn");
  button.type = "button";
  button.title = title;
  button.setAttribute("aria-label", title);
  button.innerHTML = icon(name, size);
  for (const [key, value] of Object.entries(dataset)) {
    if (key === "id") button.id = value;
    else button.dataset[key] = value;
  }
  return button;
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/* ------------------------------------------------------------------ 弹出菜单 */

export interface MenuItemSpec {
  label?: string;
  /** 右侧快捷键提示 */
  key?: string;
  checked?: boolean;
  disabled?: boolean;
  separator?: boolean;
  danger?: boolean;
  action?: () => void;
}

let activeMenu: PopupMenu | null = null;

export function closeMenu(): void {
  activeMenu?.close();
  activeMenu = null;
}

export function isMenuOpen(): boolean {
  return Boolean(activeMenu?.isOpen);
}

/**
 * 弹出菜单：委托组件的 PopupMenu。保留 app 侧 `MenuItemSpec` 签名。
 */
export function openMenu(items: MenuItemSpec[], anchor: { x: number; y: number } | HTMLElement): void {
  closeMenu();
  const mapped: PopupMenuItem[] = items.map(item => ({
    label: item.label,
    shortcut: item.key,
    checked: item.checked,
    disabled: item.disabled,
    separator: item.separator,
    danger: item.danger,
    action: item.action
  }));
  const menu = new PopupMenu(mapped, { className: "mc-popup-menu" });
  menu.on("close", () => {
    if (activeMenu === menu) activeMenu = null;
  });
  menu.open(anchor);
  activeMenu = menu;
}

/* ------------------------------------------------------------------ 模态框 */

export interface ModalOptions {
  title: string;
  /** 左上角图标名 */
  icon?: string;
  width?: number;
  body: HTMLElement | string;
  footer?: HTMLElement | string;
  className?: string;
  onClose?: () => void;
}

let activeModal: { root: HTMLElement; close: () => void } | null = null;

export function closeModal(): void {
  activeModal?.close();
}

export function openModal(options: ModalOptions): { root: HTMLElement; close: () => void; body: HTMLElement } {
  closeModal();
  const overlay = el("div", "mc-modal-overlay");
  const dialog = el("div", `mc-modal ${options.className ?? ""}`.trim());
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-modal", "true");
  dialog.setAttribute("aria-label", options.title);
  if (options.width) dialog.style.width = `${options.width}px`;

  const head = el("header", "mc-modal__head");
  head.innerHTML = `${
    options.icon ? `<span class="mc-modal__icon">${icon(options.icon, 15)}</span>` : ""
  }<span class="mc-modal__title">${escapeHtml(options.title)}</span>`;
  const close = iconButton("close", "Close", {}, 14);
  close.classList.add("mc-modal__close");
  head.appendChild(close);

  const body = el("div", "mc-modal__body");
  if (typeof options.body === "string") body.innerHTML = options.body;
  else body.appendChild(options.body);

  dialog.append(head, body);
  if (options.footer) {
    const footer = el("footer", "mc-modal__footer");
    if (typeof options.footer === "string") footer.innerHTML = options.footer;
    else footer.appendChild(options.footer);
    dialog.appendChild(footer);
  }
  overlay.appendChild(dialog);
  document.body.appendChild(overlay);

  const closeFn = () => {
    overlay.remove();
    document.removeEventListener("keydown", onKey, true);
    if (activeModal?.root === overlay) activeModal = null;
    options.onClose?.();
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      closeFn();
    }
  };
  close.addEventListener("click", closeFn);
  overlay.addEventListener("pointerdown", event => {
    if (event.target === overlay) closeFn();
  });
  document.addEventListener("keydown", onKey, true);

  activeModal = { root: overlay, close: closeFn };
  requestAnimationFrame(() => dialog.classList.add("is-open"));
  return { root: overlay, close: closeFn, body };
}

/* ------------------------------------------------------------------ 消息条 */

const mcToasts = new ToastHost({ placement: "bottom", duration: 2600, className: "mc-toast-host" });

export function toast(message: string, tone: "info" | "success" | "error" = "info", ms = 2600): void {
  const mapped = tone === "success" ? "success" : tone === "error" ? "danger" : "info";
  mcToasts.show(message, { id: "mc-toast", tone: mapped, duration: ms, className: "mc-toast" });
}

/* ------------------------------------------------------------------ 表单控件 */

export function sectionHeader(label: string, collapsed = false): HTMLElement {
  const header = el("button", "mc-section-head");
  header.type = "button";
  header.innerHTML = `<span class="mc-section-head__arrow">${icon(
    collapsed ? "chevronRight" : "chevronDown",
    12
  )}</span><span>${escapeHtml(label).toUpperCase()}</span>`;
  return header;
}
