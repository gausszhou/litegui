import { EventMitter } from "@gausszhou/litegui-core";

export type ModalActionTone = "default" | "primary" | "danger";

export interface ModalActionOptions {
  label: string;
  tone?: ModalActionTone;
  disabled?: boolean;
  /** 执行后是否关闭，默认 true */
  close?: boolean;
  /** 返回 `false` 可阻止关闭 */
  action?: () => boolean | void;
}

export interface ModalOptions {
  id?: string;
  title?: string;
  subtitle?: string;
  /** 标题左侧图标（SVG/HTML 字符串或元素） */
  icon?: string | HTMLElement;
  /** 正文：字符串按 HTML 处理；需要表单时传入元素 */
  body?: string | HTMLElement;
  /** 页脚按钮；与 `footer` 可共存，按钮排在自定义内容之后 */
  actions?: ModalActionOptions[];
  /** 自定义页脚内容：字符串按 HTML 处理；数组按顺序追加 */
  footer?: string | HTMLElement | HTMLElement[];
  /** 宽度，数字按 px，默认 420 */
  width?: number | string;
  /** 作用在遮罩层 `.lg-modal` 上的类名 */
  className?: string;
  /** 只作用在卡片 `.lg-modal__card` 上的类名（多数应用的皮肤落点） */
  cardClassName?: string;
  /** 是否显示右上角关闭按钮，默认 true */
  closable?: boolean;
  /** 点击遮罩关闭，默认 true */
  closeOnBackdrop?: boolean;
  /** Esc 关闭，默认 true */
  closeOnEscape?: boolean;
  /** 挂载容器，默认 document.body */
  container?: HTMLElement;
  /** 打开后聚焦的元素，默认第一个可聚焦控件 */
  initialFocus?: HTMLElement;
  /** 内容挂载完成后的回调（用于绑定表单事件），传入实例 */
  onMount?: (modal: Modal) => void;
  onClose?: (reason: string) => void;
}

const stack: Modal[] = [];
let keysBound = false;

function focusableElements(root: HTMLElement): HTMLElement[] {
  const nodes = root.querySelectorAll<HTMLElement>(
    'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
  );
  return [...nodes].filter(node => !node.hidden && !node.closest("[hidden]") && getComputedStyle(node).display !== "none");
}

function bindGlobalKeys(): void {
  if (keysBound) return;
  keysBound = true;
  document.addEventListener(
    "keydown",
    event => {
      const top = stack[stack.length - 1];
      if (!top) return;

      if (event.key === "Escape") {
        if (top.options.closeOnEscape === false) return;
        event.preventDefault();
        event.stopPropagation();
        top.close("escape");
        return;
      }

      if (event.key !== "Tab") return;
      const items = focusableElements(top.card);
      if (!items.length) {
        event.preventDefault();
        top.card.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (!active || !top.card.contains(active)) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    },
    true
  );
}

/**
 * Modal — 轻量模态框（区别于窗口式的 `Dialog`）。
 *
 * 提供：遮罩、栈式 Esc、焦点陷阱、页脚 actions、`confirm`/`prompt` 便捷函数。
 * 视觉由 `.lg-modal*` 覆写，无强制主题。
 *
 * ```ts
 * const modal = new Modal({
 *   title: "导出设置",
 *   body: formElement,
 *   actions: [{ label: "取消" }, { label: "导出", tone: "primary", action: () => doExport() }]
 * });
 * modal.open();
 * ```
 *
 * BEM:
 *   .lg-modal, __card, __header, __title, __subtitle, __close, __body, __footer, __action
 */
export class Modal extends EventMitter {
  public readonly root: HTMLElement;
  public readonly card: HTMLElement;
  public readonly headerElement: HTMLElement;
  public readonly bodyElement: HTMLElement;
  public readonly footerElement: HTMLElement;
  public titleElement: HTMLElement | null = null;
  public subtitleElement: HTMLElement | null = null;
  public iconElement: HTMLElement | null = null;
  public readonly options: ModalOptions;

  private openState = false;
  private previousFocus: HTMLElement | null = null;
  private closeReason = "manual";

  constructor(options: ModalOptions = {}) {
    super();
    this.options = options;

    this.root = document.createElement("div");
    this.root.className = ["lg-modal", options.className || ""].filter(Boolean).join(" ");
    this.root.setAttribute("role", "presentation");
    if (options.id) this.root.id = options.id;

    this.card = document.createElement("div");
    this.card.className = ["lg-modal__card", options.cardClassName || ""].filter(Boolean).join(" ");
    this.card.setAttribute("role", "dialog");
    this.card.setAttribute("aria-modal", "true");
    this.card.tabIndex = -1;
    if (options.width !== undefined) {
      this.card.style.width = typeof options.width === "number" ? `${options.width}px` : options.width;
    }

    this.headerElement = document.createElement("div");
    this.headerElement.className = "lg-modal__header";
    this.bodyElement = document.createElement("div");
    this.bodyElement.className = "lg-modal__body";
    this.footerElement = document.createElement("div");
    this.footerElement.className = "lg-modal__footer";

    this.card.append(this.headerElement, this.bodyElement, this.footerElement);
    this.root.appendChild(this.card);

    if (options.title) this.setTitle(options.title, options.subtitle);
    if (options.body !== undefined) this.setBody(options.body);
    if (options.footer !== undefined) this.setFooter(options.footer);
    for (const action of options.actions ?? []) this.addAction(action);
    if (!this.footerElement.childElementCount) this.footerElement.remove();

    this.root.addEventListener("pointerdown", event => {
      if (event.target === this.root && this.options.closeOnBackdrop !== false) {
        event.preventDefault();
        this.close("backdrop");
      }
    });

    this.options.onMount?.(this);
  }

  get isOpen(): boolean {
    return this.openState;
  }

  /** 打开模态框 */
  open(): this {
    if (this.openState) return this;
    const container = this.options.container ?? document.body;
    if (this.root.parentElement !== container) container.appendChild(this.root);
    this.openState = true;
    stack.push(this);
    this.previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    bindGlobalKeys();
    this.root.classList.add("lg-modal--open");

    const focusTarget = this.options.initialFocus ?? focusableElements(this.card)[0] ?? this.card;
    focusTarget.focus({ preventScroll: true });
    this.emit("open", this);
    return this;
  }

  /** 关闭模态框 */
  close(reason = "manual"): this {
    if (!this.openState) return this;
    this.openState = false;
    this.closeReason = reason;
    const index = stack.indexOf(this);
    if (index !== -1) stack.splice(index, 1);
    this.root.classList.remove("lg-modal--open");
    this.root.remove();

    if (this.previousFocus && this.previousFocus.isConnected) {
      this.previousFocus.focus({ preventScroll: true });
    }
    this.previousFocus = null;
    this.options.onClose?.(reason);
    this.emit("close", reason);
    return this;
  }

  /** 关闭原因（`escape` / `backdrop` / `action` / `manual`） */
  get reason(): string {
    return this.closeReason;
  }

  setTitle(title: string, subtitle?: string): this {
    if (this.options.icon !== undefined) this.setIcon(this.options.icon);
    if (!this.titleElement) {
      this.titleElement = document.createElement("h2");
      this.titleElement.className = "lg-modal__title";
      this.titleElement.id = `lg-modal-title-${Math.random().toString(36).slice(2)}`;
      this.card.setAttribute("aria-labelledby", this.titleElement.id);
      this.headerElement.appendChild(this.titleElement);
    }
    this.titleElement.textContent = title;

    if (subtitle) {
      if (!this.subtitleElement) {
        this.subtitleElement = document.createElement("p");
        this.subtitleElement.className = "lg-modal__subtitle";
        this.headerElement.appendChild(this.subtitleElement);
      }
      this.subtitleElement.textContent = subtitle;
    } else if (this.subtitleElement) {
      this.subtitleElement.remove();
      this.subtitleElement = null;
    }

    if (this.options.closable !== false && !this.headerElement.querySelector(".lg-modal__close")) {
      const close = document.createElement("button");
      close.type = "button";
      close.className = "lg-modal__close";
      close.setAttribute("aria-label", "Close");
      close.textContent = "×";
      close.addEventListener("click", () => this.close("close-button"));
      this.headerElement.appendChild(close);
    }
    return this;
  }

  /** 设置标题左侧图标（SVG/HTML 字符串或元素） */
  setIcon(icon: string | HTMLElement): this {
    if (!this.iconElement) {
      this.iconElement = document.createElement("span");
      this.iconElement.className = "lg-modal__icon";
      this.iconElement.setAttribute("aria-hidden", "true");
      this.headerElement.prepend(this.iconElement);
    }
    if (typeof icon === "string") {
      this.iconElement.innerHTML = icon;
    } else {
      this.iconElement.textContent = "";
      this.iconElement.appendChild(icon);
    }
    return this;
  }

  /** 追加自定义页脚内容；字符串按 HTML 处理，数组按顺序追加 */
  setFooter(content: string | HTMLElement | HTMLElement[]): this {
    const nodes = Array.isArray(content) ? content : [content];
    for (const node of nodes) {
      if (typeof node === "string") {
        const template = document.createElement("template");
        template.innerHTML = node;
        this.footerElement.appendChild(template.content);
      } else {
        this.footerElement.appendChild(node);
      }
    }
    if (!this.footerElement.parentElement) this.card.appendChild(this.footerElement);
    return this;
  }

  setBody(body: string | HTMLElement): this {
    this.bodyElement.textContent = "";
    if (typeof body === "string") this.bodyElement.innerHTML = body;
    else this.bodyElement.appendChild(body);
    return this;
  }

  addAction(action: ModalActionOptions): HTMLButtonElement {
    const button = document.createElement("button");
    button.type = "button";
    button.className = ["lg-modal__action", action.tone ? `lg-modal__action--${action.tone}` : ""].filter(Boolean).join(" ");
    button.textContent = action.label;
    button.disabled = Boolean(action.disabled);
    button.addEventListener("click", () => {
      if (button.disabled) return;
      const result = action.action?.();
      if (result === false) return;
      if (action.close !== false) this.close("action");
      this.emit("action", action);
    });
    if (!this.footerElement.parentElement) this.card.appendChild(this.footerElement);
    this.footerElement.appendChild(button);
    return button;
  }
}

/** 打开一个模态框 */
export function openModal(options: ModalOptions = {}): Modal {
  return new Modal(options).open();
}

/** 关闭栈顶模态框 */
export function closeTopModal(reason = "manual"): boolean {
  const top = stack[stack.length - 1];
  if (!top) return false;
  top.close(reason);
  return true;
}

/** 关闭全部模态框 */
export function closeAllModals(reason = "manual"): void {
  for (const modal of [...stack].reverse()) modal.close(reason);
}

export interface ConfirmOptions {
  title?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "primary" | "danger";
  width?: number;
}

/** 确认对话框（Promise 形式） */
export function confirm(message: string, options: ConfirmOptions = {}): Promise<boolean> {
  return new Promise(resolve => {
    let settled = false;
    const settle = (value: boolean) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    const modal = new Modal({
      title: options.title ?? "确认",
      body: `<p>${escapeHtml(message)}</p>`,
      width: options.width ?? 380,
      onClose: () => settle(false),
      actions: [
        { label: options.cancelLabel ?? "取消", action: () => settle(false) },
        {
          label: options.confirmLabel ?? "确定",
          tone: options.tone ?? "primary",
          action: () => settle(true)
        }
      ]
    });
    modal.open();
  });
}

export interface PromptOptions extends ConfirmOptions {
  value?: string;
  placeholder?: string;
  /** 多行文本 */
  multiline?: boolean;
}

/** 文本输入对话框（Promise 形式，取消返回 `null`） */
export function prompt(message: string, options: PromptOptions = {}): Promise<string | null> {
  return new Promise(resolve => {
    let settled = false;
    const settle = (value: string | null) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };

    const field = document.createElement(options.multiline ? "textarea" : "input");
    if (field instanceof HTMLTextAreaElement) {
      field.rows = 4;
    } else {
      field.type = "text";
    }
    field.className = "lg-modal__input";
    field.value = options.value ?? "";
    if (options.placeholder) field.placeholder = options.placeholder;
    field.addEventListener("keydown", event => {
      if ((event as KeyboardEvent).key === "Enter" && !(field instanceof HTMLTextAreaElement)) {
        event.preventDefault();
        settle(field.value);
        modal.close("action");
      }
    });

    const body = document.createElement("div");
    const text = document.createElement("p");
    text.textContent = message;
    body.append(text, field);

    const modal = new Modal({
      title: options.title ?? "请输入",
      body,
      width: options.width ?? 420,
      onClose: () => settle(null),
      initialFocus: field,
      actions: [
        { label: options.cancelLabel ?? "取消", action: () => settle(null) },
        {
          label: options.confirmLabel ?? "确定",
          tone: options.tone ?? "primary",
          action: () => settle(field.value)
        }
      ]
    });
    modal.open();
  });
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export default Modal;