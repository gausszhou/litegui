import { PopupMenu, ToastHost, type PopupMenuItem } from "@gausszhou/litegui-components";
import { icon } from "./icons";

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  html?: string
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (html !== undefined) element.innerHTML = html;
  return element;
}

export function iconButton(name: string, title: string, size = 14, className = ""): HTMLButtonElement {
  const button = el("button", `tc-icon-btn ${className}`.trim());
  button.type = "button";
  button.title = title;
  button.setAttribute("aria-label", title);
  button.innerHTML = icon(name, size);
  return button;
}

export interface SliderOptions {
  label: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  digits?: number;
  suffix?: string;
  compact?: boolean;
  onInput: (value: number) => void;
  onCommit?: (value: number) => void;
}

export interface SliderHandle {
  root: HTMLElement;
  range: HTMLInputElement;
  number: HTMLInputElement;
  set: (value: number) => void;
  value: () => number;
  setLabel: (label: string) => void;
}

export function slider(options: SliderOptions): SliderHandle {
  const root = el("div", `tc-slider${options.compact ? " tc-slider--compact" : ""}`);
  const label = el("span", "tc-slider__label", options.label);
  const range = el("input", "tc-slider__range");
  range.type = "range";
  range.min = String(options.min);
  range.max = String(options.max);
  range.step = String(options.step ?? 1);
  range.value = String(options.value);
  range.setAttribute("aria-label", options.label);
  const number = el("input", "tc-slider__num");
  number.type = "number";
  number.min = String(options.min);
  number.max = String(options.max);
  number.step = String(options.step ?? 1);
  number.value = String(options.value);
  number.setAttribute("aria-label", `${options.label} value`);
  root.append(label, range, number);

  const digits = options.digits ?? 0;
  const format = (value: number) => (digits > 0 ? value.toFixed(digits) : String(Math.round(value)));
  const commit = (raw: number, fireInput = true) => {
    const clamped = Math.max(options.min, Math.min(options.max, Number.isFinite(raw) ? raw : options.value));
    range.value = String(clamped);
    number.value = format(clamped);
    if (fireInput) options.onInput(clamped);
  };

  range.addEventListener("input", () => commit(Number(range.value)));
  range.addEventListener("change", () => options.onCommit?.(Number(range.value)));
  number.addEventListener("change", () => {
    commit(Number(number.value));
    options.onCommit?.(Number(range.value));
  });
  number.addEventListener("keydown", event => {
    if (event.key === "Enter") {
      (event.target as HTMLInputElement).blur();
    }
  });

  return {
    root,
    range,
    number,
    set: value => commit(value, false),
    value: () => Number(range.value),
    setLabel: text => {
      label.textContent = text;
    }
  };
}

export function selectBox(
  values: Array<{ value: string; label: string }>,
  current: string,
  onChange: (value: string) => void,
  className = "tc-select"
): HTMLSelectElement {
  const select = el("select", className);
  for (const option of values) {
    const item = el("option");
    item.value = option.value;
    item.textContent = option.label;
    select.appendChild(item);
  }
  select.value = current;
  select.addEventListener("change", () => onChange(select.value));
  return select;
}

export interface MenuEntry {
  label?: string;
  shortcut?: string;
  icon?: string;
  checked?: boolean;
  disabled?: boolean;
  separator?: boolean;
  action?: () => void;
}

let activeMenu: PopupMenu | null = null;

export function closeMenus(): void {
  activeMenu?.close();
  activeMenu = null;
}

export function isMenuOpen(): boolean {
  return Boolean(activeMenu?.isOpen);
}

/** 把 app 的 MenuEntry 映射成组件条目 */
function toPopupItems(entries: MenuEntry[]): PopupMenuItem[] {
  return entries.map(entry => ({
    label: entry.label,
    shortcut: entry.shortcut,
    icon: entry.icon,
    checked: entry.checked,
    disabled: entry.disabled,
    separator: entry.separator,
    action: entry.action
  }));
}

function showMenu(anchor: { x: number; y: number } | HTMLElement, entries: MenuEntry[], placement: "bottom-start" | "bottom-end", extraClass = ""): void {
  closeMenus();
  const menu = new PopupMenu(toPopupItems(entries), {
    className: ["tc-popup-menu", extraClass].filter(Boolean).join(" "),
    placement
  });
  menu.on("close", () => {
    if (activeMenu === menu) activeMenu = null;
  });
  menu.open(anchor);
  activeMenu = menu;
}

export function openMenu(anchor: HTMLElement, entries: MenuEntry[], align: "left" | "right" = "left"): void {
  showMenu(anchor, entries, align === "right" ? "bottom-end" : "bottom-start");
}

export function contextMenu(x: number, y: number, entries: MenuEntry[]): void {
  showMenu({ x, y }, entries, "bottom-start", "tc-popup-menu--context");
}

export interface ModalOptions {
  title: string;
  subtitle?: string;
  icon?: string;
  body: HTMLElement | string;
  width?: number;
  footer?: HTMLElement | Array<HTMLElement>;
  onClose?: () => void;
}

export interface ModalHandle {
  root: HTMLElement;
  body: HTMLElement;
  footer: HTMLElement;
  close: () => void;
}

export function openModal(options: ModalOptions): ModalHandle {
  const layer = document.querySelector<HTMLElement>("#tc-modal-layer");
  if (!layer) throw new Error("modal layer missing");
  const backdrop = el("div", "tc-modal-backdrop");
  const dialog = el("div", "tc-modal");
  if (options.width) dialog.style.width = `${options.width}px`;
  const head = el("header", "tc-modal__head");
  head.innerHTML = `
    ${options.icon ? icon(options.icon, 15) : ""}
    <span class="tc-modal__title">${options.title}</span>
    ${options.subtitle ? `<span class="tc-modal__subtitle">${options.subtitle}</span>` : ""}`;
  const closeButton = iconButton("close", "Close", 13, "tc-modal__close");
  head.appendChild(closeButton);
  const body = el("div", "tc-modal__body");
  if (typeof options.body === "string") body.innerHTML = options.body;
  else body.appendChild(options.body);
  const footer = el("footer", "tc-modal__foot");
  if (options.footer) {
    const items = Array.isArray(options.footer) ? options.footer : [options.footer];
    for (const item of items) footer.appendChild(item);
  }
  dialog.append(head, body, footer);
  backdrop.appendChild(dialog);
  layer.appendChild(backdrop);
  layer.hidden = false;

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    backdrop.remove();
    if (!layer.querySelector(".tc-modal-backdrop")) layer.hidden = true;
    document.removeEventListener("keydown", onKey);
    options.onClose?.();
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      close();
    }
  };
  closeButton.addEventListener("click", close);
  backdrop.addEventListener("pointerdown", event => {
    if (event.target === backdrop) close();
  });
  document.addEventListener("keydown", onKey);
  return { root: dialog, body, footer, close };
}

export function button(label: string, className = "tc-btn", action?: () => void): HTMLButtonElement {
  const element = el("button", className);
  element.type = "button";
  element.textContent = label;
  if (action) element.addEventListener("click", action);
  return element;
}

const tcToasts = new ToastHost({ placement: "bottom", duration: 2800, className: "tc-toast-host" });

export function toast(message: string, timeout = 2800): void {
  const body = el("span", "tc-toast__body");
  body.append(el("span", "tc-toast__dot"), el("span", "", message));
  tcToasts.show(body, { tone: "info", duration: timeout, className: "tc-toast" });
}

export function section(title: string, content: HTMLElement | string, collapsed = false): HTMLElement {
  const root = el("section", "tc-section");
  const head = el("button", "tc-section__head");
  head.type = "button";
  head.innerHTML = `<span class="tc-section__chevron">${icon(
    collapsed ? "chevronRight" : "chevronDown",
    11
  )}</span><span>${title}</span>`;
  const body = el("div", "tc-section__body");
  if (typeof content === "string") body.innerHTML = content;
  else body.appendChild(content);
  head.addEventListener("click", () => {
    const next = !body.hidden;
    body.hidden = next;
    head.querySelector(".tc-section__chevron")!.innerHTML = icon(next ? "chevronRight" : "chevronDown", 11);
  });
  root.append(head, body);
  return root;
}

export function swatch(color: string, onChange: (color: string) => void): HTMLElement {
  const root = el("label", "tc-swatch");
  const input = el("input", "tc-swatch__input");
  input.type = "color";
  input.value = normalizeColor(color);
  const preview = el("span", "tc-swatch__preview");
  preview.style.background = color;
  const value = el("span", "tc-swatch__value", color.toUpperCase());
  input.addEventListener("input", () => {
    preview.style.background = input.value;
    value.textContent = input.value.toUpperCase();
    onChange(input.value);
  });
  root.append(input, preview, value);
  return root;
}

export function normalizeColor(color: string): string {
  if (/^#[0-9a-f]{6}$/i.test(color)) return color;
  if (/^#[0-9a-f]{3}$/i.test(color)) {
    return `#${color[1]}${color[1]}${color[2]}${color[2]}${color[3]}${color[3]}`;
  }
  return "#ffffff";
}
