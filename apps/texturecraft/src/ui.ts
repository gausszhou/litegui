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

let activeMenu: { root: HTMLElement; cleanup: () => void } | null = null;

export function closeMenus(): void {
  activeMenu?.cleanup();
  activeMenu = null;
}

export function openMenu(anchor: HTMLElement, entries: MenuEntry[], align: "left" | "right" = "left"): void {
  closeMenus();
  const root = el("div", "tc-menu-pop");
  root.setAttribute("role", "menu");
  for (const entry of entries) {
    if (entry.separator) {
      root.appendChild(el("div", "tc-menu-pop__sep"));
      continue;
    }
    const item = el("button", "tc-menu-pop__item");
    item.type = "button";
    item.setAttribute("role", "menuitem");
    if (entry.disabled) item.disabled = true;
    item.innerHTML = `
      <span class="tc-menu-pop__check">${entry.checked ? icon("check", 12) : ""}</span>
      ${entry.icon ? icon(entry.icon, 14) : '<span class="tc-menu-pop__icon-gap"></span>'}
      <span class="tc-menu-pop__label">${entry.label ?? ""}</span>
      ${entry.shortcut ? `<span class="tc-menu-pop__shortcut">${entry.shortcut}</span>` : ""}`;
    item.addEventListener("click", () => {
      closeMenus();
      entry.action?.();
    });
    root.appendChild(item);
  }
  document.body.appendChild(root);
  const rect = anchor.getBoundingClientRect();
  root.style.top = `${Math.round(rect.bottom + 3)}px`;
  if (align === "right") root.style.left = `${Math.round(rect.right - root.offsetWidth)}px`;
  else root.style.left = `${Math.round(rect.left)}px`;
  // keep the popup on screen
  const bounds = root.getBoundingClientRect();
  if (bounds.right > window.innerWidth - 8) {
    root.style.left = `${Math.max(8, window.innerWidth - bounds.width - 8)}px`;
  }

  const onPointerDown = (event: PointerEvent) => {
    if (!root.contains(event.target as Node) && event.target !== anchor) closeMenus();
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      closeMenus();
    }
  };
  document.addEventListener("pointerdown", onPointerDown, true);
  document.addEventListener("keydown", onKey);
  const cleanup = () => {
    document.removeEventListener("pointerdown", onPointerDown, true);
    document.removeEventListener("keydown", onKey);
    root.remove();
  };
  activeMenu = { root, cleanup };
}

export function contextMenu(x: number, y: number, entries: MenuEntry[]): void {
  closeMenus();
  const root = el("div", "tc-menu-pop tc-menu-pop--context");
  root.setAttribute("role", "menu");
  for (const entry of entries) {
    if (entry.separator) {
      root.appendChild(el("div", "tc-menu-pop__sep"));
      continue;
    }
    const item = el("button", "tc-menu-pop__item");
    item.type = "button";
    item.disabled = Boolean(entry.disabled);
    item.innerHTML = `
      <span class="tc-menu-pop__check">${entry.checked ? icon("check", 12) : ""}</span>
      ${entry.icon ? icon(entry.icon, 14) : '<span class="tc-menu-pop__icon-gap"></span>'}
      <span class="tc-menu-pop__label">${entry.label ?? ""}</span>
      ${entry.shortcut ? `<span class="tc-menu-pop__shortcut">${entry.shortcut}</span>` : ""}`;
    item.addEventListener("click", () => {
      closeMenus();
      entry.action?.();
    });
    root.appendChild(item);
  }
  document.body.appendChild(root);
  const bounds = root.getBoundingClientRect();
  root.style.top = `${Math.min(y, window.innerHeight - bounds.height - 8)}px`;
  root.style.left = `${Math.min(x, window.innerWidth - bounds.width - 8)}px`;
  const onPointerDown = (event: PointerEvent) => {
    if (!root.contains(event.target as Node)) closeMenus();
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.key === "Escape") closeMenus();
  };
  document.addEventListener("pointerdown", onPointerDown, true);
  document.addEventListener("keydown", onKey);
  activeMenu = {
    root,
    cleanup: () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKey);
      root.remove();
    }
  };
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

export function toast(message: string, timeout = 2800): void {
  const container = document.querySelector<HTMLElement>("#tc-toasts");
  if (!container) return;
  const item = el("div", "tc-toast", `<span class="tc-toast__dot"></span><span>${message}</span>`);
  container.appendChild(item);
  requestAnimationFrame(() => item.classList.add("is-visible"));
  window.setTimeout(() => {
    item.classList.remove("is-visible");
    window.setTimeout(() => item.remove(), 240);
  }, timeout);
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
