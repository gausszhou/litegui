/**
 * 轻量 UI 层：浮动菜单、弹出面板、模态框、提示条与取色器。
 * 与仓库里其他示例保持一致：不依赖框架，弹层统一挂在 body 上。
 */
import { icon } from "./icons";
import { PALETTE_ROWS, STANDARD_COLORS } from "./themes";

/* ------------------------------------------------------------------ DOM */

export function q<T extends Element>(selector: string, root: ParentNode = document): T {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error(`Missing element: ${selector}`);
  return element;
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
  const button = el("button", "dc-icon-btn");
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

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function formatPercent(value: number): string {
  return `${Math.round(value)}%`;
}

/* ------------------------------------------------------------------ 浮动层 */

let surface: HTMLElement | null = null;
let surfaceCleanup: (() => void) | null = null;

export type SurfaceAnchor = HTMLElement | { x: number; y: number };

function isElementAnchor(anchor: SurfaceAnchor): anchor is HTMLElement {
  return anchor instanceof HTMLElement;
}

export function closeSurface(): void {
  surfaceCleanup?.();
  surface?.remove();
  surface = null;

  surfaceCleanup = null;
}

export function isSurfaceOpen(): boolean {
  return surface !== null;
}

function positionSurface(node: HTMLElement, anchor: SurfaceAnchor): void {
  const margin = 8;
  if (isElementAnchor(anchor)) {
    const rect = anchor.getBoundingClientRect();
    node.style.left = `${rect.left}px`;
    node.style.top = `${rect.bottom + 5}px`;
    const bounds = node.getBoundingClientRect();
    if (bounds.right > window.innerWidth - margin) {
      node.style.left = `${Math.max(margin, window.innerWidth - margin - bounds.width)}px`;
    }
    if (bounds.left < margin) node.style.left = `${margin}px`;
    if (bounds.bottom > window.innerHeight - margin) {
      const above = rect.top - bounds.height - 5;
      node.style.top = `${above > margin ? above : Math.max(margin, window.innerHeight - margin - bounds.height)}px`;
    }
    return;
  }
  node.style.left = `${Math.min(Math.max(margin, anchor.x), window.innerWidth - node.offsetWidth - margin)}px`;
  node.style.top = `${Math.min(Math.max(margin, anchor.y), window.innerHeight - node.offsetHeight - margin)}px`;
}

function mountSurface(node: HTMLElement, className: string, anchor: SurfaceAnchor): HTMLElement {
  closeSurface();
  node.classList.add("dc-surface");
  for (const token of className.split(/\s+/)) if (token) node.classList.add(token);
  document.body.appendChild(node);
  positionSurface(node, anchor);
  surface = node;

  const onPointer = (event: PointerEvent) => {
    const target = event.target as Node | null;
    if (!target) return;
    if (node.contains(target) || (isElementAnchor(anchor) && anchor.contains(target))) return;
    closeSurface();
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      closeSurface();
    }
  };
  document.addEventListener("pointerdown", onPointer, true);
  document.addEventListener("keydown", onKey, true);
  surfaceCleanup = () => {
    document.removeEventListener("pointerdown", onPointer, true);
    document.removeEventListener("keydown", onKey, true);
  };
  // 面板内的点击不应让页面上的全局快捷键接管。
  node.addEventListener("pointerdown", event => event.stopPropagation());
  return node;
}

/* ------------------------------------------------------------------ 菜单 */

export interface MenuItemSpec {
  label?: string;
  icon?: string;
  key?: string;
  checked?: boolean;
  disabled?: boolean;
  danger?: boolean;
  separator?: boolean;
  sublabel?: string;
  action?: () => void;
  html?: string;
}

export interface MenuOptions {
  width?: number;
  className?: string;
  align?: "start" | "end";
}

export function openMenu(items: MenuItemSpec[], anchor: SurfaceAnchor, options: MenuOptions = {}): HTMLElement {
  const menu = el("div", "dc-menu");
  menu.setAttribute("role", "menu");
  if (options.width) menu.style.width = `${options.width}px`;
  for (const item of items) {
    if (item.separator) {
      menu.appendChild(el("div", "dc-menu__separator"));
      continue;
    }
    if (item.html) {
      const block = el("div", "dc-menu__block");
      block.innerHTML = item.html;
      menu.appendChild(block);
      continue;
    }
    const button = el("button", "dc-menu__item");
    button.type = "button";
    button.setAttribute("role", "menuitem");
    if (item.danger) button.classList.add("is-danger");
    if (item.disabled) button.disabled = true;
    if (item.checked) button.classList.add("is-checked");
    const iconSlot = el("span", "dc-menu__icon");
    iconSlot.innerHTML = item.checked ? icon("check", 14) : item.icon ? icon(item.icon, 14) : "";
    const label = el("span", "dc-menu__label", item.label ?? "");
    button.append(iconSlot, label);
    if (item.sublabel) button.appendChild(el("span", "dc-menu__sublabel", item.sublabel));
    if (item.key) button.appendChild(el("span", "dc-menu__key", item.key));
    button.addEventListener("click", () => {
      if (item.disabled) return;
      closeSurface();
      item.action?.();
    });
    menu.appendChild(button);
  }
  menu.classList.add("dc-menu");
  return mountSurface(menu, `dc-menu-surface ${options.className ?? ""}`.trim(), anchor);
}

/* ------------------------------------------------------------------ 弹出面板（形状库、主题库、取色器…） */

export interface PanelOptions {
  className?: string;
  width?: number;
  onMount?: (root: HTMLElement) => void;
}

export function openPanel(html: string, anchor: SurfaceAnchor, options: PanelOptions = {}): HTMLElement {
  const panel = el("div", "dc-popover");
  if (options.width) panel.style.width = `${options.width}px`;
  panel.innerHTML = html;
  panel.classList.add("dc-popover");
  const mounted = mountSurface(panel, `dc-popover-surface ${options.className ?? ""}`.trim(), anchor);
  options.onMount?.(mounted);
  return mounted;
}

/* ------------------------------------------------------------------ 模态框 */

export interface ModalOptions {
  title: string;
  body: string | HTMLElement;
  footer?: string | HTMLElement;
  width?: number;
  className?: string;
  onClose?: () => void;
}

let modalRoot: HTMLElement | null = null;

export function closeModal(): void {
  modalRoot?.remove();
  modalRoot = null;
}

export function openModal(options: ModalOptions): HTMLElement {
  closeModal();
  const backdrop = el("div", "dc-modal-backdrop");
  const dialog = el("div", `dc-modal ${options.className ?? ""}`.trim());
  dialog.style.width = `${options.width ?? 460}px`;
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-modal", "true");

  const header = el("div", "dc-modal__header");
  header.appendChild(el("span", "dc-modal__title", options.title));
  const close = iconButton("close", "Close", { id: "dc-modal-close" }, 14);
  close.classList.add("dc-modal__close");
  close.addEventListener("click", () => {
    closeModal();
    options.onClose?.();
  });
  header.appendChild(close);

  const body = el("div", "dc-modal__body");
  if (typeof options.body === "string") body.innerHTML = options.body;
  else body.appendChild(options.body);

  dialog.append(header, body);
  if (options.footer) {
    const footer = el("div", "dc-modal__footer");
    if (typeof options.footer === "string") footer.innerHTML = options.footer;
    else footer.appendChild(options.footer);
    dialog.appendChild(footer);
  }
  backdrop.appendChild(dialog);
  document.body.appendChild(backdrop);
  modalRoot = backdrop;

  backdrop.addEventListener("pointerdown", event => {
    if (event.target === backdrop) {
      closeModal();
      options.onClose?.();
    }
  });
  const onKey = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      closeModal();
      options.onClose?.();
      document.removeEventListener("keydown", onKey, true);
    }
  };
  document.addEventListener("keydown", onKey, true);
  return backdrop;
}

export function openPrompt(
  title: string,
  label: string,
  value: string,
  onSubmit: (value: string) => void,
  options: { placeholder?: string; multiline?: boolean; confirmLabel?: string } = {}
): HTMLElement {
  const wrapper = el("div", "dc-prompt");
  wrapper.appendChild(el("label", "dc-field-label", label));
  let field: HTMLInputElement | HTMLTextAreaElement;
  if (options.multiline) {
    const textarea = el("textarea", "dc-input dc-textarea");
    textarea.rows = 4;
    textarea.value = value;
    field = textarea;
  } else {
    const input = el("input", "dc-input");
    input.value = value;
    field = input;
  }
  field.placeholder = options.placeholder ?? "";
  wrapper.appendChild(field);

  const footer = el("div", "dc-inline-actions");
  const cancel = el("button", "dc-btn", "Cancel");
  cancel.type = "button";
  const submit = el("button", "dc-btn dc-btn--primary", options.confirmLabel ?? "OK");
  submit.type = "button";
  footer.append(cancel, submit);
  wrapper.appendChild(footer);

  const submitValue = () => {
    const next = field.value;
    closeModal();
    onSubmit(next);
  };
  cancel.addEventListener("click", () => closeModal());
  submit.addEventListener("click", submitValue);
  field.addEventListener("keydown", event => {
    if ((event as KeyboardEvent).key === "Enter" && !options.multiline) {
      event.preventDefault();
      submitValue();
    }
  });

  const modal = openModal({ title, body: wrapper, width: 420 });
  window.setTimeout(() => field.focus(), 0);
  return modal;
}

export function openConfirm(
  title: string,
  message: string,
  onConfirm: () => void,
  confirmLabel = "Delete"
): HTMLElement {
  const wrapper = el("div", "dc-confirm");
  wrapper.appendChild(el("p", "dc-confirm__text", message));
  const footer = el("div", "dc-inline-actions");
  const cancel = el("button", "dc-btn", "Cancel");
  cancel.type = "button";
  const confirm = el("button", "dc-btn dc-btn--danger", confirmLabel);
  confirm.type = "button";
  footer.append(cancel, confirm);
  wrapper.appendChild(footer);
  cancel.addEventListener("click", () => closeModal());
  confirm.addEventListener("click", () => {
    closeModal();
    onConfirm();
  });
  return openModal({ title, body: wrapper, width: 420 });
}

/* ------------------------------------------------------------------ 提示条 */

let toastTimer = 0;

export function toast(message: string, kind: "info" | "good" | "warn" = "info"): void {
  let host = document.getElementById("dc-toast-host");
  if (!host) {
    host = el("div", "dc-toast-host");
    host.id = "dc-toast-host";
    document.body.appendChild(host);
  }
  const node = el("div", `dc-toast dc-toast--${kind}`);
  const dot = el("span", "dc-toast__dot");
  node.append(dot, el("span", "dc-toast__text", message));
  host.appendChild(node);
  requestAnimationFrame(() => node.classList.add("is-visible"));
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    node.classList.remove("is-visible");
    window.setTimeout(() => node.remove(), 220);
  }, 2600);
}

/* ------------------------------------------------------------------ 取色器 */

export function openColorPicker(anchor: SurfaceAnchor, current: string, onPick: (color: string) => void): HTMLElement {
  const rows = PALETTE_ROWS.map(
    row =>
      `<div class="dc-swatch-row">${row
        .map(
          color =>
            `<button type="button" class="dc-swatch" style="--swatch:${color}" data-color="${color}" title="${color}"></button>`
        )
        .join("")}</div>`
  ).join("");
  const standard = STANDARD_COLORS.map(
    color =>
      `<button type="button" class="dc-swatch" style="--swatch:${color}" data-color="${color}" title="${color}"></button>`
  ).join("");
  const html = `
    <div class="dc-color-picker">
      <div class="dc-popover__title">Theme colors</div>
      ${rows}
      <div class="dc-popover__title">Standard colors</div>
      <div class="dc-swatch-row">${standard}</div>
      <div class="dc-color-custom">
        <label>Custom <input type="color" value="${
          /^#[0-9a-f]{6}$/i.test(current) ? current : "#e2711d"
        }" class="dc-color-input" /></label>
        <span class="dc-color-current" style="--swatch:${current || "#ffffff"}"></span>
      </div>
    </div>`;
  return openPanel(html, anchor, {
    className: "dc-color-surface",
    onMount: root => {
      root.querySelectorAll<HTMLElement>("[data-color]").forEach(swatch => {
        swatch.addEventListener("click", () => {
          const color = swatch.dataset["color"];
          if (color) {
            closeSurface();
            onPick(color);
          }
        });
      });
      const input = root.querySelector<HTMLInputElement>(".dc-color-input");
      input?.addEventListener("input", () => onPick(input.value));
    }
  });
}

/* ------------------------------------------------------------------ 小控件生成 */

export function colorSwatchMarkup(color: string, label = "Color"): string {
  return `<span class="dc-color-mark" style="--swatch:${color || "transparent"}" title="${escapeHtml(label)}"></span>`;
}

export function fieldRow(label: string, control: string, hint = ""): string {
  return `<label class="dc-field-row"><span class="dc-field-row__label">${escapeHtml(
    label
  )}</span><span class="dc-field-row__control">${control}</span>${
    hint ? `<span class="dc-field-row__hint">${escapeHtml(hint)}</span>` : ""
  }</label>`;
}
