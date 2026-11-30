import { EventMitter } from "@gausszhou/litegui-core";

export type ToastTone = "info" | "success" | "warning" | "danger";

export interface ToastOptions {
  /** 语气，默认 `info` */
  tone?: ToastTone;
  /** 自动消失时长（毫秒），`0` 表示不自动消失 */
  duration?: number;
  /** 稳定 id；相同 id 会复用同一条 toast */
  id?: string;
  className?: string;
  /** 关闭按钮文案；不传则不显示关闭按钮 */
  closeLabel?: string;
}

export interface ToastHandle {
  id: string;
  element: HTMLElement;
  dismiss: () => void;
}

export interface ToastHostOptions {
  /** 出现位置，默认 `bottom` */
  placement?: "top" | "bottom";
  /** 同时可见的最大条数，默认 4 */
  max?: number;
  /** 默认自动消失时长，默认 2400ms */
  duration?: number;
  className?: string;
  /** 挂载容器，默认 `document.body` */
  container?: HTMLElement;
}

let uid = 0;

/**
 * ToastHost — 轻量消息条。
 *
 * ```ts
 * const host = new ToastHost({ placement: "top" });
 * host.show("已保存", { tone: "success" });
 * ```
 *
 * 默认单例可直接 `toast("...")`；同一 `id` 重复调用只更新内容并重置计时。
 * 行为（排队、去重、时长、语气）进库，颜色/圆角/字体由 app 覆写 `.lg-toast*` 类。
 *
 * BEM:
 *   .lg-toast-host [--top]
 *   .lg-toast [--info|--success|--warning|--danger] [--visible]
 *   .lg-toast__message | __close
 */
export class ToastHost extends EventMitter {
  public root: HTMLElement;
  public readonly placement: "top" | "bottom";
  private readonly max: number;
  private readonly defaultDuration: number;
  private readonly container?: HTMLElement;
  private readonly timers = new Map<string, number>();
  private readonly items = new Map<string, ToastHandle>();

  constructor(options: ToastHostOptions = {}) {
    super();
    this.placement = options.placement === "top" ? "top" : "bottom";
    this.max = Math.max(1, options.max ?? 4);
    this.defaultDuration = options.duration ?? 2400;
    this.container = options.container;

    this.root = document.createElement("div");
    this.root.className = [
      "lg-toast-host",
      this.placement === "top" ? "lg-toast-host--top" : "lg-toast-host--bottom",
      options.className || ""
    ]
      .filter(Boolean)
      .join(" ");
    this.root.setAttribute("role", "status");
    this.root.setAttribute("aria-live", "polite");
    this.root.setAttribute("aria-atomic", "false");
  }

  /** 挂载到容器（默认 document.body，首次 show 时懒挂载） */
  appendTo(parent?: HTMLElement): this {
    const target = parent ?? this.container ?? document.body;
    if (target && this.root.parentElement !== target) target.appendChild(this.root);
    return this;
  }

  /**
   * 显示一条消息。
   *
   * @returns 句柄，可手动 `dismiss()`
   */
  show(message: string | HTMLElement, options: ToastOptions = {}): ToastHandle {
    this.appendTo();
    const id = options.id ?? `toast-${++uid}`;
    const existing = this.items.get(id);
    if (existing) {
      this.setMessage(existing.element, message);
      existing.element.className = this.itemClassName(options.tone, options.className);
      this.restartTimer(id, options.duration);
      return existing;
    }

    const element = document.createElement("div");
    element.className = this.itemClassName(options.tone, options.className);
    element.dataset.toastId = id;
    this.setMessage(element, message);

    const handle: ToastHandle = {
      id,
      element,
      dismiss: () => this.dismiss(id)
    };
    this.items.set(id, handle);

    if (options.closeLabel) {
      const close = document.createElement("button");
      close.type = "button";
      close.className = "lg-toast__close";
      close.setAttribute("aria-label", options.closeLabel);
      close.textContent = "×";
      close.addEventListener("click", () => this.dismiss(id));
      element.appendChild(close);
    }

    this.root.appendChild(element);
    // 下一帧再加 visible，让 CSS transition 生效
    requestAnimationFrame(() => element.classList.add("lg-toast--visible"));
    element.animate?.([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], {
      duration: 160,
      easing: "ease-out"
    });

    this.enforceMax();
    this.restartTimer(id, options.duration);
    this.emit("show", { id, message: element.textContent });
    return handle;
  }

  /** 关闭指定 toast（id 或句柄） */
  dismiss(target: string | ToastHandle): this {
    const id = typeof target === "string" ? target : target.id;
    const handle = this.items.get(id);
    if (!handle) return this;
    this.clearTimer(id);
    this.items.delete(id);
    handle.element.classList.remove("lg-toast--visible");
    handle.element.remove();
    this.emit("dismiss", { id });
    return this;
  }

  /** 关闭全部 toast */
  dismissAll(): this {
    for (const id of [...this.items.keys()]) this.dismiss(id);
    return this;
  }

  /** 当前显示的 toast 数量 */
  get size(): number {
    return this.items.size;
  }

  private itemClassName(tone: ToastTone = "info", extra?: string): string {
    return ["lg-toast", `lg-toast--${tone}`, extra || ""].filter(Boolean).join(" ");
  }

  private setMessage(element: HTMLElement, message: string | HTMLElement): void {
    let body = element.querySelector<HTMLElement>(".lg-toast__message");
    if (!body) {
      body = document.createElement("span");
      body.className = "lg-toast__message";
      element.prepend(body);
    }
    if (typeof message === "string") body.textContent = message;
    else {
      body.textContent = "";
      body.appendChild(message);
    }
  }

  private restartTimer(id: string, duration?: number): void {
    this.clearTimer(id);
    const ms = duration ?? this.defaultDuration;
    if (ms <= 0) return;
    const timer = window.setTimeout(() => this.dismiss(id), ms);
    this.timers.set(id, timer);
  }

  private clearTimer(id: string): void {
    const timer = this.timers.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      this.timers.delete(id);
    }
  }

  private enforceMax(): void {
    const ids = [...this.items.keys()];
    while (ids.length > this.max) {
      const oldest = ids.shift()!;
      this.dismiss(oldest);
    }
  }
}

let defaultHost: ToastHost | null = null;

/** 取默认主机（单例），可自行 `appendTo` 或改配置 */
export function getToastHost(): ToastHost {
  if (!defaultHost) defaultHost = new ToastHost();
  return defaultHost;
}

/** 用新配置替换默认主机（旧主机上的消息会被清空） */
export function configureToast(options: ToastHostOptions = {}): ToastHost {
  defaultHost?.dismissAll();
  defaultHost = new ToastHost(options);
  return defaultHost;
}

/** 默认单例上显示一条消息 */
export function toast(message: string | HTMLElement, options: ToastOptions = {}): ToastHandle {
  return getToastHost().show(message, options);
}

/** 关闭默认主机上的指定 toast */
export function dismissToast(target: string | ToastHandle): void {
  getToastHost().dismiss(target);
}

/** 关闭默认主机上的全部 toast */
export function dismissAllToasts(): void {
  getToastHost().dismissAll();
}

export default ToastHost;