import type { Document, Frame, Swatch } from "./types";
import { cmykLabel, swatchById, swatchHex } from "./color";
import { icon } from "./icons";

export function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function field(label: string, input: string, className = ""): string {
  return `<label class="dc-field${
    className ? ` ${className}` : ""
  }"><span class="dc-field-label">${label}</span>${input}</label>`;
}

export function picaField(label: string, prop: string, value: string, opts: { baseline?: string } = {}): string {
  return field(
    label,
    `<input class="dc-input dc-input--num" data-prop="${prop}" data-baseline="${
      opts.baseline ?? ""
    }" value="${value}" spellcheck="false" />`
  );
}

export function numField(
  label: string,
  attr: string,
  value: string | number,
  opts: { step?: string; min?: string; max?: string; suffix?: string; className?: string } = {}
): string {
  return field(
    label,
    `<span class="dc-input-wrap"><input class="dc-input dc-input--num ${
      opts.className ?? ""
    }" data-prop="${attr}" value="${value}" ${opts.step ? `step="${opts.step}"` : ""} ${
      opts.min ? `min="${opts.min}"` : ""
    } ${opts.max ? `max="${opts.max}"` : ""} spellcheck="false" />${
      opts.suffix ? `<span class="dc-input-suffix">${opts.suffix}</span>` : ""
    }</span>`
  );
}

export function section(title: string, body: string, extra = ""): string {
  return `<section class="dc-section">
    <div class="dc-section-head"><span>${title}</span>${extra}</div>
    <div class="dc-section-body">${body}</div>
  </section>`;
}

export function iconButton(name: string, action: string, title: string, extra = ""): string {
  return `<button class="dc-icon-btn" data-action="${action}" title="${title}" ${extra}>${icon(name, 14)}</button>`;
}

export function swatchChip(doc: Document, id: string | null, size = 16): string {
  const swatch = swatchById(doc, id);
  const color = swatchHex(doc, id, "#fbfaf4");
  const none = !swatch || swatch.kind === "none";
  return `<span class="dc-swatch-chip${
    none ? " is-none" : ""
  }" style="--chip-color:${color};width:${size}px;height:${size}px" title="${
    swatch ? escapeHtml(swatch.name) : "[None]"
  }"></span>`;
}

export function swatchInline(doc: Document, id: string | null): string {
  return `<span class="dc-swatch-inline">${swatchChip(doc, id, 12)}${escapeHtml(
    swatchById(doc, id)?.name ?? "[None]"
  )}</span>`;
}

export function swatchMeta(swatch: Swatch): string {
  if (swatch.kind === "none") return "[None]";
  if (swatch.kind === "paper") return "Paper · 0/0/0/0";
  if (swatch.kind === "registration") return "Registration · all 100%";
  return `${swatch.kind === "spot" ? "Spot · " : ""}${cmykLabel(swatch.cmyk)}`;
}

const FONT_LABELS: Record<string, string> = {
  "Times-Roman": "Times Roman",
  "Times-Bold": "Times Bold",
  "Times-Italic": "Times Italic",
  "Times-BoldItalic": "Times Bold Italic",
  Helvetica: "Helvetica",
  "Helvetica-Bold": "Helvetica Bold",
  "Helvetica-Oblique": "Helvetica Oblique",
  "Helvetica-BoldOblique": "Helvetica Bold Oblique"
};

export function fontLabel(font: string): string {
  return FONT_LABELS[font] ?? font;
}

export function frameIconName(frame: Frame): string {
  switch (frame.kind) {
    case "image":
      return "image";
    case "rect":
      return "rectangle";
    case "ellipse":
      return "ellipse";
    case "line":
      return "line";
    default:
      return "type";
  }
}

export function px(value: number): string {
  return `${Math.round(value * 10) / 10}px`;
}

/* ------------------------------------------------------------------ */
/* Popup menus                                                         */
/* ------------------------------------------------------------------ */

export interface MenuItem {
  label?: string;
  shortcut?: string;
  checked?: boolean;
  disabled?: boolean;
  separator?: boolean;
  action?: () => void;
}

export function openPopover(
  x: number,
  y: number,
  items: MenuItem[],
  options: { alignRight?: boolean; minWidth?: number } = {}
): void {
  document.querySelectorAll(".dc-menu").forEach(menu => menu.remove());
  const menu = document.createElement("div");
  menu.className = "dc-menu";
  menu.style.minWidth = `${options.minWidth ?? 208}px`;
  menu.innerHTML = items
    .map((item, index) => {
      if (item.separator) return '<div class="dc-menu-separator"></div>';
      return `<button class="dc-menu-item${item.disabled ? " is-disabled" : ""}" data-menu-index="${index}" ${
        item.disabled ? "disabled" : ""
      }><span class="dc-menu-check">${item.checked ? "✓" : ""}</span><span class="dc-menu-label">${escapeHtml(
        item.label ?? ""
      )}</span>${item.shortcut ? `<span class="dc-menu-shortcut">${escapeHtml(item.shortcut)}</span>` : ""}</button>`;
    })
    .join("");
  menu.addEventListener("click", event => {
    if ((event.target as HTMLElement).closest(".dc-menu-item")) return;
    event.stopPropagation();
  });
  document.body.appendChild(menu);
  const rect = menu.getBoundingClientRect();
  const left = options.alignRight ? Math.max(8, x - rect.width) : x;
  const top = Math.min(y, window.innerHeight - rect.height - 8);
  menu.style.left = `${Math.min(left, window.innerWidth - rect.width - 8)}px`;
  menu.style.top = `${Math.max(8, top)}px`;
  menu.querySelectorAll<HTMLElement>("[data-menu-index]").forEach(item => {
    item.addEventListener("click", () => {
      const index = Number(item.dataset.menuIndex);
      const entry = items[index];
      menu.remove();
      if (entry && !entry.disabled) entry.action?.();
    });
  });
  const cleanup = () => {
    document.removeEventListener("pointerdown", close, true);
    document.removeEventListener("keydown", onKey, true);
  };
  const close = (event: PointerEvent) => {
    if (!menu.contains(event.target as Node)) {
      cleanup();
      menu.remove();
    }
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      cleanup();
      menu.remove();
    }
  };
  document.addEventListener("pointerdown", close, true);
  document.addEventListener("keydown", onKey, true);
}

/* ------------------------------------------------------------------ */
/* Modal dialogs                                                       */
/* ------------------------------------------------------------------ */

export interface ModalOptions {
  title: string;
  subtitle?: string;
  body: string;
  footer?: string;
  width?: number;
  className?: string;
  onMount?: (root: HTMLElement, close: () => void) => void;
  onClose?: () => void;
}

export function openModal(options: ModalOptions): { root: HTMLElement; close: () => void } {
  const root = document.querySelector<HTMLElement>("#dc-modal-root");
  if (!root) return { root: document.body, close: () => undefined };
  root.innerHTML = "";
  const backdrop = document.createElement("div");
  backdrop.className = "dc-modal-backdrop";
  backdrop.innerHTML = `<div class="dc-modal ${options.className ?? ""}" style="width:${
    options.width ?? 560
  }px" role="dialog" aria-modal="true">
    <header class="dc-modal-head">
      <div><h2>${escapeHtml(options.title)}</h2>${
    options.subtitle ? `<p>${escapeHtml(options.subtitle)}</p>` : ""
  }</div>
      <button class="dc-modal-close" data-modal-close title="Close">${icon("close", 16)}</button>
    </header>
    <div class="dc-modal-body">${options.body}</div>
    ${options.footer ? `<footer class="dc-modal-foot">${options.footer}</footer>` : ""}
  </div>`;
  root.appendChild(backdrop);

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    root.innerHTML = "";
    document.removeEventListener("keydown", onKey, true);
    options.onClose?.();
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      close();
    }
  };
  document.addEventListener("keydown", onKey, true);
  backdrop.addEventListener("pointerdown", event => {
    if (event.target === backdrop) close();
  });
  backdrop.querySelector("[data-modal-close]")?.addEventListener("click", close);
  options.onMount?.(backdrop, close);
  return { root: backdrop, close };
}

export function closeModals(): void {
  const root = document.querySelector<HTMLElement>("#dc-modal-root");
  if (root) root.innerHTML = "";
}

/* ------------------------------------------------------------------ */
/* Toast                                                               */
/* ------------------------------------------------------------------ */

let toastTimer = 0;

export function toast(message: string): void {
  let element = document.querySelector<HTMLElement>(".dc-toast");
  if (!element) {
    element = document.createElement("div");
    element.className = "dc-toast";
    document.body.appendChild(element);
  }
  element.textContent = message;
  element.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => element?.classList.remove("is-visible"), 2200);
}
