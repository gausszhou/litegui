/**
 * FigCraft 浮层：菜单、命令面板、对话框、Toast。
 * 全部挂到 body，避免被画布/面板的 overflow 裁切。
 */

import { PopupMenu, ToastHost, type PopupMenuItem } from "@gausszhou/litegui-components";
import { icon } from "./icons";

export interface MenuItem {
  label?: string;
  shortcut?: string;
  icon?: string;
  checked?: boolean;
  disabled?: boolean;
  danger?: boolean;
  separator?: boolean;
  header?: string;
  action?: () => void;
}

export interface MenuOptions {
  align?: "left" | "right";
  width?: number;
}

let activeMenu: PopupMenu | null = null;

export function closeMenus(): void {
  activeMenu?.close();
  activeMenu = null;
}

export function isMenuOpen(): boolean {
  return Boolean(activeMenu?.isOpen);
}

/** 把 app 的 MenuItem 映射成组件条目（菜单栏与临时菜单共用） */
export function toPopupItems(items: MenuItem[]): PopupMenuItem[] {
  return items.map(item => ({
    label: item.label,
    shortcut: item.shortcut,
    icon: item.icon,
    checked: item.checked,
    disabled: item.disabled,
    danger: item.danger,
    separator: item.separator,
    header: item.header,
    action: item.action
  }));
}

/** 弹出菜单：委托组件的 PopupMenu（保留 app 侧 MenuItem / MenuOptions 签名） */
export function openMenu(anchor: HTMLElement | { x: number; y: number }, items: MenuItem[], options: MenuOptions = {}): void {
  closeMenus();
  const mapped: PopupMenuItem[] = items.map(item => ({
    label: item.label,
    shortcut: item.shortcut,
    icon: item.icon,
    checked: item.checked,
    disabled: item.disabled,
    danger: item.danger,
    separator: item.separator,
    header: item.header,
    action: item.action
  }));
  const menu = new PopupMenu(mapped, {
    className: "fc-popup-menu",
    width: options.width,
    minWidth: 210,
    placement: options.align === "right" ? "bottom-end" : "bottom-start"
  });
  menu.on("close", () => {
    if (activeMenu === menu) activeMenu = null;
  });
  menu.open(anchor);
  activeMenu = menu;
}

/* ------------------------------------------------------------------ */
/* 对话框                                                               */
/* ------------------------------------------------------------------ */

export interface DialogAction {
  label: string;
  primary?: boolean;
  danger?: boolean;
  onClick?: (close: () => void) => void;
}

export interface DialogOptions {
  title: string;
  icon?: string;
  body: string | HTMLElement;
  width?: number;
  actions?: DialogAction[];
  dismissible?: boolean;
  className?: string;
}

export interface DialogHandle {
  root: HTMLElement;
  body: HTMLElement;
  close: () => void;
}

export function openDialog(options: DialogOptions): DialogHandle {
  const backdrop = document.createElement("div");
  backdrop.className = "fc-dialog-backdrop";

  const dialog = document.createElement("div");
  dialog.className = `fc-dialog${options.className ? ` ${options.className}` : ""}`;
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-modal", "true");
  if (options.width) dialog.style.width = `${options.width}px`;

  const header = document.createElement("header");
  header.className = "fc-dialog__header";
  if (options.icon) {
    const glyph = document.createElement("span");
    glyph.className = "fc-dialog__icon";
    glyph.innerHTML = icon(options.icon, 16);
    header.appendChild(glyph);
  }
  const title = document.createElement("h2");
  title.textContent = options.title;
  header.appendChild(title);

  const closeButton = document.createElement("button");
  closeButton.type = "button";
  closeButton.className = "fc-icon-button";
  closeButton.innerHTML = icon("close", 14);
  closeButton.title = "关闭 (Esc)";
  header.appendChild(closeButton);

  const body = document.createElement("div");
  body.className = "fc-dialog__body";
  if (typeof options.body === "string") body.innerHTML = options.body;
  else body.appendChild(options.body);

  dialog.append(header, body);

  const close = () => {
    backdrop.classList.remove("is-open");
    window.setTimeout(() => {
      backdrop.remove();
      document.removeEventListener("keydown", onKeyDown);
    }, 140);
  };

  if (options.actions?.length) {
    const footer = document.createElement("footer");
    footer.className = "fc-dialog__footer";
    for (const action of options.actions) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `fc-button${action.primary ? " fc-button--primary" : ""}${action.danger ? " fc-button--danger" : ""}`;
      button.textContent = action.label;
      button.addEventListener("click", () => {
        if (action.onClick) action.onClick(close);
        else close();
      });
      footer.appendChild(button);
    }
    dialog.appendChild(footer);
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape" && options.dismissible !== false) {
      event.preventDefault();
      event.stopPropagation();
      close();
    }
  };
  document.addEventListener("keydown", onKeyDown);
  closeButton.addEventListener("click", close);
  if (options.dismissible !== false) {
    backdrop.addEventListener("pointerdown", event => {
      if (event.target === backdrop) close();
    });
  }

  backdrop.appendChild(dialog);
  document.body.appendChild(backdrop);
  requestAnimationFrame(() => backdrop.classList.add("is-open"));
  return { root: dialog, body, close };
}

export function promptText(options: {
  title: string;
  value?: string;
  label?: string;
  placeholder?: string;
  confirmLabel?: string;
}): Promise<string | null> {
  return new Promise(resolve => {
    const body = document.createElement("div");
    body.className = "fc-form";
    if (options.label) {
      const label = document.createElement("label");
      label.className = "fc-form__label";
      label.textContent = options.label;
      body.appendChild(label);
    }
    const input = document.createElement("input");
    input.className = "fc-input";
    input.value = options.value ?? "";
    input.placeholder = options.placeholder ?? "";
    body.appendChild(input);

    const handle = openDialog({
      title: options.title,
      width: 380,
      body,
      actions: [
        { label: "取消", onClick: close => close() },
        {
          label: options.confirmLabel ?? "确定",
          primary: true,
          onClick: close => {
            const value = input.value.trim();
            close();
            resolve(value || null);
          }
        }
      ]
    });
    input.addEventListener("keydown", event => {
      if (event.key === "Enter") {
        event.preventDefault();
        const value = input.value.trim();
        handle.close();
        resolve(value || null);
      }
    });
    requestAnimationFrame(() => {
      input.focus();
      input.select();
    });
  });
}

/* ------------------------------------------------------------------ */
/* Toast                                                               */
/* ------------------------------------------------------------------ */

const fcToasts = new ToastHost({ placement: "bottom", duration: 2600, className: "fc-toasts" });

export function showToast(message: string, tone: "info" | "success" | "error" = "info"): void {
  const glyphName = tone === "success" ? "checkCircle" : tone === "error" ? "alert" : "info";
  const row = document.createElement("span");
  row.className = "fc-toast-body";
  const glyph = document.createElement("span");
  glyph.className = "fc-icon";
  glyph.innerHTML = icon(glyphName, 14);
  const text = document.createElement("span");
  text.textContent = message;
  row.append(glyph, text);
  fcToasts.show(row, {
    tone: tone === "success" ? "success" : tone === "error" ? "danger" : "info",
    duration: 2600,
    className: "fc-toast"
  });
}

/* ------------------------------------------------------------------ */
/* 命令面板                                                             */
/* ------------------------------------------------------------------ */

export interface PaletteCommand {
  id: string;
  title: string;
  category: string;
  shortcut?: string;
  keywords?: string;
  run: () => void;
}

export function openCommandPalette(commands: PaletteCommand[]): void {
  let filtered = commands;
  let activeIndex = 0;

  const backdrop = document.createElement("div");
  backdrop.className = "fc-palette-backdrop";
  const palette = document.createElement("div");
  palette.className = "fc-palette";
  palette.setAttribute("role", "dialog");

  const search = document.createElement("div");
  search.className = "fc-palette__search";
  search.innerHTML = icon("search", 15);
  const input = document.createElement("input");
  input.type = "text";
  input.placeholder = "搜索命令、工具和动作…";
  input.spellcheck = false;
  search.appendChild(input);

  const list = document.createElement("div");
  list.className = "fc-palette__list";
  const footer = document.createElement("footer");
  footer.className = "fc-palette__footer";
  footer.innerHTML = `<span><kbd>↑</kbd><kbd>↓</kbd> 选择</span><span><kbd>↵</kbd> 运行</span><span><kbd>esc</kbd> 关闭</span>`;
  palette.append(search, list, footer);
  backdrop.appendChild(palette);
  document.body.appendChild(backdrop);

  const close = () => {
    backdrop.remove();
    document.removeEventListener("keydown", onKeyDown, true);
  };
  const render = () => {
    list.innerHTML = "";
    if (!filtered.length) {
      const empty = document.createElement("div");
      empty.className = "fc-palette__empty";
      empty.textContent = "没有匹配的命令";
      list.appendChild(empty);
      return;
    }
    activeIndex = Math.min(activeIndex, filtered.length - 1);
    filtered.forEach((command, index) => {
      const row = document.createElement("button");
      row.type = "button";
      row.className = `fc-palette__row${index === activeIndex ? " is-active" : ""}`;
      row.innerHTML = `<span class="fc-palette__category">${command.category}</span><span class="fc-palette__title">${command.title}</span>${
        command.shortcut ? `<span class="fc-palette__key">${command.shortcut}</span>` : ""
      }`;
      row.addEventListener("pointermove", () => {
        activeIndex = index;
        render();
      });
      row.addEventListener("click", () => {
        close();
        command.run();
      });
      list.appendChild(row);
      if (index === activeIndex) requestAnimationFrame(() => row.scrollIntoView({ block: "nearest" }));
    });
  };
  const runActive = () => {
    const command = filtered[activeIndex];
    if (!command) return;
    close();
    command.run();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      activeIndex = Math.min(activeIndex + 1, filtered.length - 1);
      render();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      activeIndex = Math.max(activeIndex - 1, 0);
      render();
    } else if (event.key === "Enter") {
      event.preventDefault();
      runActive();
    }
  };
  input.addEventListener("input", () => {
    const query = input.value.trim().toLowerCase();
    filtered = query
      ? commands.filter(command =>
          `${command.title} ${command.category} ${command.keywords ?? ""}`.toLowerCase().includes(query)
        )
      : commands;
    activeIndex = 0;
    render();
  });
  input.addEventListener("keydown", event => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Enter" || event.key === "Escape") {
      onKeyDown(event);
    }
  });
  backdrop.addEventListener("pointerdown", event => {
    if (event.target === backdrop) close();
  });
  document.addEventListener("keydown", onKeyDown, true);
  render();
  input.focus();
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    showToast("已复制到剪贴板", "success");
    return true;
  } catch {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    textarea.remove();
    showToast(ok ? "已复制到剪贴板" : "复制失败", ok ? "success" : "error");
    return ok;
  }
}

/** 在光标附近放置一个悬浮层（用于颜色选择器等）。 */
export function anchorPopup(element: HTMLElement, anchor: HTMLElement, align: "left" | "right" = "left"): void {
  const rect = anchor.getBoundingClientRect();
  element.style.position = "fixed";
  element.style.left = `${align === "left" ? rect.left : rect.right}px`;
  element.style.top = `${rect.bottom + 6}px`;
  document.body.appendChild(element);
  const popupRect = element.getBoundingClientRect();
  if (popupRect.right > window.innerWidth - 8) element.style.left = `${rect.right - popupRect.width}px`;
  if (popupRect.bottom > window.innerHeight - 8) element.style.top = `${rect.top - popupRect.height - 6}px`;
}
