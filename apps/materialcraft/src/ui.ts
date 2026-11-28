/**
 * MaterialCraft 轻量交互层：DOM 小工具、弹出菜单、模态框、消息条。
 * 与 vectorcraft / lightcraft 的写法保持一致：不依赖框架，弹层统一挂在 body 上。
 */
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

let openPopup: HTMLElement | null = null;
let popupCleanup: (() => void) | null = null;

export function closeMenu(): void {
  popupCleanup?.();
  openPopup?.remove();
  openPopup = null;
  popupCleanup = null;
}

export function isMenuOpen(): boolean {
  return openPopup !== null;
}

function positionFloating(node: HTMLElement, x: number, y: number): void {
  node.style.left = "0px";
  node.style.top = "0px";
  const rect = node.getBoundingClientRect();
  const maxX = window.innerWidth - rect.width - 8;
  const maxY = window.innerHeight - rect.height - 8;
  node.style.left = `${Math.min(Math.max(8, x), Math.max(8, maxX))}px`;
  node.style.top = `${Math.min(Math.max(8, y), Math.max(8, maxY))}px`;
}

export function openMenu(items: MenuItemSpec[], anchor: { x: number; y: number } | HTMLElement): void {
  closeMenu();
  const menu = el("div", "mc-menu");
  menu.setAttribute("role", "menu");

  for (const item of items) {
    if (item.separator) {
      menu.appendChild(el("div", "mc-menu__sep"));
      continue;
    }
    const row = el("button", "mc-menu__item");
    row.type = "button";
    row.setAttribute("role", "menuitem");
    if (item.disabled) row.disabled = true;
    if (item.danger) row.classList.add("is-danger");
    if (item.checked) row.classList.add("is-checked");

    const mark = el("span", "mc-menu__mark");
    mark.innerHTML = item.checked ? icon("check", 13) : "";
    const label = el("span", "mc-menu__label", item.label ?? "");
    row.append(mark, label);
    if (item.key) row.appendChild(el("span", "mc-menu__key", item.key));
    row.addEventListener("click", () => {
      if (item.disabled) return;
      closeMenu();
      item.action?.();
    });
    menu.appendChild(row);
  }

  document.body.appendChild(menu);
  openPopup = menu;

  if (anchor instanceof HTMLElement) {
    const rect = anchor.getBoundingClientRect();
    positionFloating(menu, rect.left, rect.bottom + 4);
  } else {
    positionFloating(menu, anchor.x, anchor.y);
  }

  const onPointerDown = (event: PointerEvent) => {
    if (!menu.contains(event.target as Node)) closeMenu();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") closeMenu();
  };
  const onResize = () => closeMenu();
  window.addEventListener("pointerdown", onPointerDown, true);
  window.addEventListener("keydown", onKeyDown, true);
  window.addEventListener("resize", onResize);
  popupCleanup = () => {
    window.removeEventListener("pointerdown", onPointerDown, true);
    window.removeEventListener("keydown", onKeyDown, true);
    window.removeEventListener("resize", onResize);
  };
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

let toastTimer = 0;

export function toast(message: string, tone: "info" | "success" | "error" = "info", ms = 2600): void {
  let host = document.querySelector<HTMLElement>(".mc-toast-host");
  if (!host) {
    host = el("div", "mc-toast-host");
    document.body.appendChild(host);
  }
  host.innerHTML = "";
  const item = el("div", `mc-toast mc-toast--${tone}`);
  item.innerHTML = `<span class="mc-toast__mark">${icon(
    tone === "error" ? "info" : tone === "success" ? "check" : "info",
    13
  )}</span><span class="mc-toast__text">${escapeHtml(message)}</span>`;
  host.appendChild(item);
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    item.classList.add("is-leaving");
    window.setTimeout(() => item.remove(), 180);
  }, ms);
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
