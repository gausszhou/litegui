/**
 * FigCraft 浮层：菜单、命令面板、对话框、Toast。
 * 全部挂到 body，避免被画布/面板的 overflow 裁切。
 */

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

let activeMenu: HTMLElement | null = null;
let activeMenuCleanup: (() => void) | null = null;

export function closeMenus(): void {
  if (activeMenuCleanup) activeMenuCleanup();
  activeMenu?.remove();
  activeMenu = null;
  activeMenuCleanup = null;
}

export function openMenu(anchor: HTMLElement | { x: number; y: number }, items: MenuItem[], options: MenuOptions = {}): void {
  closeMenus();
  const menu = document.createElement("div");
  menu.className = "fc-menu";
  menu.setAttribute("role", "menu");

  for (const item of items) {
    if (item.separator) {
      const separator = document.createElement("div");
      separator.className = "fc-menu__separator";
      menu.appendChild(separator);
      continue;
    }
    if (item.header) {
      const header = document.createElement("div");
      header.className = "fc-menu__header";
      header.textContent = item.header;
      menu.appendChild(header);
      continue;
    }
    const button = document.createElement("button");
    button.type = "button";
    button.className = `fc-menu__item${item.checked ? " is-checked" : ""}${item.danger ? " is-danger" : ""}`;
    button.disabled = !!item.disabled;
    button.setAttribute("role", "menuitem");

    const check = document.createElement("span");
    check.className = "fc-menu__check";
    if (item.checked) check.innerHTML = icon("check", 12);
    button.appendChild(check);

    if (item.icon) {
      const glyph = document.createElement("span");
      glyph.className = "fc-menu__icon";
      glyph.innerHTML = icon(item.icon, 14);
      button.appendChild(glyph);
    }

    const label = document.createElement("span");
    label.className = "fc-menu__label";
    label.textContent = item.label ?? "";
    button.appendChild(label);

    if (item.shortcut) {
      const shortcut = document.createElement("span");
      shortcut.className = "fc-menu__shortcut";
      shortcut.textContent = item.shortcut;
      button.appendChild(shortcut);
    }

    button.addEventListener("click", event => {
      event.stopPropagation();
      if (item.disabled) return;
      closeMenus();
      item.action?.();
    });
    menu.appendChild(button);
  }

  const rect = anchor instanceof HTMLElement ? anchor.getBoundingClientRect() : null;
  const x = rect ? (options.align === "right" ? rect.right : rect.left) : (anchor as { x: number; y: number }).x;
  const y = rect ? rect.bottom + 6 : (anchor as { x: number; y: number }).y;
  menu.style.left = `${x}px`;
  menu.style.top = `${y}px`;
  if (options.width) menu.style.width = `${options.width}px`;

  document.body.appendChild(menu);
  const menuRect = menu.getBoundingClientRect();
  if (menuRect.right > window.innerWidth - 8) {
    menu.style.left = `${Math.max(8, (rect ? rect.right : x) - menuRect.width)}px`;
  }
  if (menuRect.bottom > window.innerHeight - 8) {
    menu.style.top = `${Math.max(8, (rect ? rect.top : y) - menuRect.height - 6)}px`;
  }

  activeMenu = menu;
  const onPointerDown = (event: PointerEvent) => {
    if (!menu.contains(event.target as Node)) closeMenus();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      closeMenus();
    }
  };
  window.addEventListener("pointerdown", onPointerDown, true);
  window.addEventListener("keydown", onKeyDown, true);
  activeMenuCleanup = () => {
    window.removeEventListener("pointerdown", onPointerDown, true);
    window.removeEventListener("keydown", onKeyDown, true);
  };
  requestAnimationFrame(() => menu.classList.add("is-open"));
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

let toastStack: HTMLElement | null = null;

export function showToast(message: string, tone: "info" | "success" | "error" = "info"): void {
  if (!toastStack) {
    toastStack = document.createElement("div");
    toastStack.className = "fc-toasts";
    document.body.appendChild(toastStack);
  }
  const toast = document.createElement("div");
  toast.className = `fc-toast is-${tone}`;
  const glyph = tone === "success" ? "checkCircle" : tone === "error" ? "alert" : "info";
  toast.innerHTML = `${icon(glyph, 14)}<span>${message}</span>`;
  toastStack.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add("is-visible"));
  window.setTimeout(() => {
    toast.classList.remove("is-visible");
    window.setTimeout(() => toast.remove(), 220);
  }, 2600);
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
