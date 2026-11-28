/**
 * AniCraft 轻量交互层：DOM 助手、浮层菜单、模态框、消息条与面板表单控件。
 * 与 vectorcraft / lightcraft 的做法一致：不依赖框架，直接操作 DOM。
 */
import { icon } from "./icons";

/* ------------------------------------------------------------------ DOM 小工具 */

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
  const button = el("button", "ac-icon-btn");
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

export function button(label: string, onClick: () => void, primary = false): HTMLButtonElement {
  const node = el("button", `ac-btn${primary ? " ac-btn--primary" : ""}`, label);
  node.type = "button";
  node.addEventListener("click", onClick);
  return node;
}

/* ------------------------------------------------------------------ 浮层菜单 */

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
  node.style.left = `${x}px`;
  node.style.top = `${y}px`;
  const rect = node.getBoundingClientRect();
  const maxX = window.innerWidth - rect.width - 8;
  const maxY = window.innerHeight - rect.height - 8;
  if (rect.left > maxX) node.style.left = `${Math.max(8, maxX)}px`;
  if (rect.top > maxY) node.style.top = `${Math.max(8, maxY - 4)}px`;
}

export function openMenu(items: MenuItemSpec[], anchor: { x: number; y: number } | HTMLElement): void {
  closeMenu();
  const menu = el("div", "ac-menu");
  menu.setAttribute("role", "menu");

  for (const item of items) {
    if (item.separator) {
      menu.appendChild(el("div", "ac-menu__sep"));
      continue;
    }
    const row = el("button", "ac-menu__item");
    row.type = "button";
    row.setAttribute("role", "menuitem");
    if (item.disabled) row.disabled = true;
    if (item.danger) row.classList.add("is-danger");
    if (item.checked) row.classList.add("is-checked");

    const mark = el("span", "ac-menu__mark");
    mark.innerHTML = item.checked ? icon("check", 12) : "";
    const label = el("span", "ac-menu__label", item.label ?? "");
    row.append(mark, label);
    if (item.key) row.appendChild(el("span", "ac-menu__key", item.key));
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
    if (event.key === "Escape") {
      event.stopPropagation();
      closeMenu();
    }
  };
  const timer = window.setTimeout(() => {
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown, true);
  }, 0);
  popupCleanup = () => {
    window.clearTimeout(timer);
    document.removeEventListener("pointerdown", onPointerDown, true);
    document.removeEventListener("keydown", onKeyDown, true);
  };
}

/* ------------------------------------------------------------------ 模态框 */

export interface ModalAction {
  label: string;
  primary?: boolean;
  /** 返回 false 可阻止关闭 */
  action?: () => boolean | void;
  close?: boolean;
}

export interface ModalOptions {
  title: string;
  subtitle?: string;
  body: HTMLElement | string;
  actions?: ModalAction[];
  width?: number;
  className?: string;
}

let activeModal: HTMLElement | null = null;

export function closeModal(): void {
  activeModal?.remove();
  activeModal = null;
}

export function openModal(options: ModalOptions): HTMLElement {
  closeModal();
  const backdrop = el("div", "ac-modal-backdrop");
  const card = el("div", `ac-modal ${options.className ?? ""}`.trim());
  card.style.width = `${options.width ?? 420}px`;
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-modal", "true");

  const header = el("div", "ac-modal__head");
  const titles = el("div", "ac-modal__titles");
  titles.appendChild(el("h2", "ac-modal__title", options.title));
  if (options.subtitle) titles.appendChild(el("p", "ac-modal__subtitle", options.subtitle));
  header.appendChild(titles);

  const close = el("button", "ac-icon-btn ac-modal__close");
  close.type = "button";
  close.title = "Close";
  close.setAttribute("aria-label", "Close");
  close.innerHTML = icon("close", 15);
  close.addEventListener("click", () => closeModal());
  header.appendChild(close);

  const body = el("div", "ac-modal__body");
  if (typeof options.body === "string") body.innerHTML = options.body;
  else body.appendChild(options.body);

  const footer = el("div", "ac-modal__foot");
  for (const action of options.actions ?? []) {
    const node = button(
      action.label,
      () => {
        const result = action.action?.();
        if (result === false) return;
        if (action.close !== false) closeModal();
      },
      action.primary
    );
    footer.appendChild(node);
  }

  card.append(header, body);
  if (footer.childElementCount > 0) card.appendChild(footer);
  backdrop.appendChild(card);
  document.body.appendChild(backdrop);
  activeModal = backdrop;

  backdrop.addEventListener("pointerdown", event => {
    if (event.target === backdrop) closeModal();
  });
  document.addEventListener(
    "keydown",
    event => {
      if (event.key === "Escape" && activeModal === backdrop) {
        event.stopPropagation();
        closeModal();
      }
    },
    true
  );
  return card;
}

/* ------------------------------------------------------------------ 消息条 */

let toastNode: HTMLElement | null = null;
let toastTimer = 0;

export function toast(message: string, kind: "info" | "good" | "warn" = "info"): void {
  if (!toastNode) {
    toastNode = el("div", "ac-toast");
    toastNode.setAttribute("role", "status");
    toastNode.setAttribute("aria-live", "polite");
    document.body.appendChild(toastNode);
  }
  toastNode.textContent = message;
  toastNode.dataset.kind = kind;
  toastNode.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastNode?.classList.remove("is-visible"), 2200);
}

/* ------------------------------------------------------------------ 表单控件 */

export interface NumberInputOptions {
  min?: number;
  max?: number;
  step?: number;
  digits?: number;
  width?: string;
  title?: string;
}

/** 数值输入框：回车或失焦提交，上下箭头步进，支持 Shift 精细步进。 */
export function numberInput(
  value: number,
  onCommit: (next: number) => void,
  options: NumberInputOptions = {}
): HTMLInputElement {
  const { min = -100000, max = 100000, step = 1, digits = 0, width = "58px" } = options;
  const input = el("input", "ac-input ac-input--num");
  input.type = "number";
  input.value = digits > 0 ? String(Number(value.toFixed(digits))) : String(Math.round(value));
  input.step = String(step);
  input.min = String(min);
  input.max = String(max);
  input.style.width = width;
  if (options.title) input.title = options.title;

  const commit = () => {
    const raw = Number(input.value);
    const next = Number.isFinite(raw) ? Math.min(max, Math.max(min, raw)) : value;
    input.value = digits > 0 ? String(Number(next.toFixed(digits))) : String(Math.round(next));
    if (next !== value) onCommit(next);
  };
  input.addEventListener("change", commit);
  input.addEventListener("keydown", event => {
    if (event.key === "Enter") {
      event.preventDefault();
      input.blur();
    }
  });
  input.addEventListener("pointerdown", event => event.stopPropagation());
  return input;
}

export function textInput(value: string, onCommit: (next: string) => void, placeholder = ""): HTMLInputElement {
  const input = el("input", "ac-input");
  input.type = "text";
  input.value = value;
  input.placeholder = placeholder;
  input.addEventListener("change", () => onCommit(input.value));
  input.addEventListener("keydown", event => {
    if (event.key === "Enter") {
      event.preventDefault();
      input.blur();
    }
  });
  input.addEventListener("pointerdown", event => event.stopPropagation());
  return input;
}

export interface SelectOption {
  value: string;
  label: string;
}

export function selectInput(
  value: string,
  options: SelectOption[],
  onChange: (next: string) => void
): HTMLSelectElement {
  const select = el("select", "ac-input ac-select");
  for (const option of options) {
    const node = el("option", "", option.label);
    node.value = option.value;
    select.appendChild(node);
  }
  select.value = value;
  select.addEventListener("change", () => onChange(select.value));
  select.addEventListener("pointerdown", event => event.stopPropagation());
  return select;
}

export function colorInput(value: string, onChange: (next: string) => void, title = ""): HTMLInputElement {
  const input = el("input", "ac-color");
  input.type = "color";
  input.value = normalizeColor(value);
  if (title) input.title = title;
  input.addEventListener("input", () => onChange(input.value));
  input.addEventListener("pointerdown", event => event.stopPropagation());
  return input;
}

export function checkboxInput(checked: boolean, onChange: (next: boolean) => void, label = ""): HTMLLabelElement {
  const wrap = el("label", "ac-check");
  const input = el("input");
  input.type = "checkbox";
  input.checked = checked;
  input.addEventListener("change", () => onChange(input.checked));
  wrap.append(input);
  if (label) wrap.appendChild(el("span", "", label));
  return wrap;
}

export function sliderInput(
  value: number,
  onChange: (next: number) => void,
  onCommit?: (next: number) => void,
  min = 0,
  max = 100
): HTMLInputElement {
  const input = el("input", "ac-range");
  input.type = "range";
  input.min = String(min);
  input.max = String(max);
  input.value = String(value);
  input.addEventListener("input", () => onChange(Number(input.value)));
  if (onCommit) input.addEventListener("change", () => onCommit(Number(input.value)));
  input.addEventListener("pointerdown", event => event.stopPropagation());
  return input;
}

/** 属性行：左标签、右控件，可附加固定后缀（px、%、fps）。 */
export function field(label: string, control: HTMLElement, suffix?: string): HTMLElement {
  const row = el("div", "ac-field");
  row.appendChild(el("span", "ac-field__label", label));
  const box = el("span", "ac-field__control");
  box.appendChild(control);
  if (suffix) box.appendChild(el("span", "ac-field__suffix", suffix));
  row.appendChild(box);
  return row;
}

export function normalizeColor(color: string): string {
  const hex = color.trim();
  if (/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  if (/^#[0-9a-f]{3}$/i.test(hex)) {
    return `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`;
  }
  const match = /^rgba?\(([^)]+)\)$/i.exec(hex);
  if (match) {
    const parts = match[1].split(",").map(part => part.trim());
    const [r, g, b] = parts.slice(0, 3).map(part => Math.max(0, Math.min(255, Math.round(Number(part)))));
    return `#${[r, g, b].map(channel => channel.toString(16).padStart(2, "0")).join("")}`;
  }
  return "#ffffff";
}

export function withAlpha(hex: string, alpha: number): string {
  const color = normalizeColor(hex);
  return `rgba(${parseInt(color.slice(1, 3), 16)}, ${parseInt(color.slice(3, 5), 16)}, ${parseInt(
    color.slice(5, 7),
    16
  )}, ${alpha})`;
}
