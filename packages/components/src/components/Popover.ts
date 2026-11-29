import { EventMitter } from "@gausszhou/litegui-core";

export type PopoverPlacement =
  | "auto"
  | "bottom"
  | "bottom-start"
  | "bottom-end"
  | "top"
  | "top-start"
  | "top-end"
  | "right"
  | "right-start"
  | "left"
  | "left-start";

export interface PopoverPoint {
  x: number;
  y: number;
}

export type PopoverAnchor = HTMLElement | PopoverPoint;

export interface PopoverOptions {
  id?: string;
  className?: string;
  anchor?: PopoverAnchor;
  content?: string | HTMLElement;
  placement?: PopoverPlacement;
  /** 与锚点的间距，默认 4px */
  offset?: number;
  /** 宽度；数字按 px */
  width?: number | string;
  minWidth?: number | string;
  /** 点击浮层外部关闭，默认 true */
  closeOnOutside?: boolean;
  /** Esc 关闭，默认 true */
  closeOnEscape?: boolean;
  /** 挂载容器，默认 document.body */
  container?: HTMLElement;
  role?: string;
  ariaLabel?: string;
  /** 每次打开/关闭时回调 */
  onOpen?: () => void;
  onClose?: () => void;
}

const VIEWPORT_MARGIN = 8;

/**
 * Popover — 锚定浮层基础件。
 *
 * 负责：定位（碰撞翻转 + 视口夹取）、外点关闭、Esc 关闭、滚动/缩放跟随。
 * 不负责内容与视觉：内容通过 `content` 或 `contentElement` 填充，皮肤由 `.lg-popover` 覆写。
 *
 * ```ts
 * const pop = new Popover({ anchor: button, placement: "bottom-start", width: 220 });
 * pop.contentElement.appendChild(myPanel);
 * pop.open();
 * pop.on("close", () => ...);
 * ```
 *
 * BEM:
 *   .lg-popover [--bottom|--top|--right|--left]
 *   .lg-popover__content
 */
export class Popover extends EventMitter {
  public root: HTMLElement;
  public contentElement: HTMLElement;
  public placement: PopoverPlacement;
  private options: PopoverOptions;
  private anchor: PopoverAnchor | undefined;
  private openState = false;
  private cleanup: Array<() => void> = [];

  constructor(options: PopoverOptions = {}) {
    super();
    this.options = options;
    this.placement = options.placement ?? "auto";

    this.root = document.createElement("div");
    this.root.className = ["lg-popover", "lg-popover--bottom", options.className || ""].filter(Boolean).join(" ");
    if (options.id) this.root.id = options.id;
    if (options.width !== undefined) this.root.style.width = typeof options.width === "number" ? `${options.width}px` : options.width;
    if (options.minWidth !== undefined) {
      this.root.style.minWidth = typeof options.minWidth === "number" ? `${options.minWidth}px` : options.minWidth;
    }
    else this.root.style.minWidth = "120px";

    if (options.role) this.root.setAttribute("role", options.role);
    if (options.ariaLabel) this.root.setAttribute("aria-label", options.ariaLabel);

    this.contentElement = document.createElement("div");
    this.contentElement.className = "lg-popover__content";
    this.root.appendChild(this.contentElement);

    this.anchor = options.anchor;
    if (options.content !== undefined) this.setContent(options.content);
  }

  /** 是否已打开 */
  get isOpen(): boolean {
    return this.openState;
  }

  /** 打开（可传入/替换锚点） */
  open(anchor?: PopoverAnchor): this {
    if (anchor) this.anchor = anchor;
    const container = this.options.container ?? document.body;
    if (this.root.parentElement !== container) container.appendChild(this.root);
    this.openState = true;

    this.root.style.visibility = "hidden";
    this.root.style.display = "block";
    this.reposition();
    this.root.style.visibility = "";
    this.root.classList.add("lg-popover--open");

    this.bindDismiss();
    this.options.onOpen?.();
    this.emit("open", this);
    return this;
  }

  /** 关闭 */
  close(reason = "manual"): this {
    if (!this.openState) return this;
    this.openState = false;
    this.root.classList.remove("lg-popover--open");
    this.root.style.display = "none";
    for (const dispose of this.cleanup) dispose();
    this.cleanup = [];
    this.options.onClose?.();
    this.emit("close", reason);
    return this;
  }

  toggle(anchor?: PopoverAnchor): this {
    return this.openState ? this.close() : this.open(anchor);
  }

  /** 替换内容 */
  setContent(content: string | HTMLElement): this {
    if (typeof content === "string") this.contentElement.innerHTML = content;
    else {
      this.contentElement.textContent = "";
      this.contentElement.appendChild(content);
    }
    if (this.openState) this.reposition();
    return this;
  }

  /** 更新锚点 */
  setAnchor(anchor: PopoverAnchor): this {
    this.anchor = anchor;
    if (this.openState) this.reposition();
    return this;
  }

  /** 重新计算位置（内容变化后调用） */
  reposition(): this {
    if (!this.openState || !this.anchor) return this;
    const resolved = this.resolvePlacement();
    this.root.classList.remove("lg-popover--bottom", "lg-popover--top", "lg-popover--right", "lg-popover--left");
    this.root.classList.add(`lg-popover--${resolved.split("-")[0]}`);

    const rect = this.measureAnchor();
    const width = this.root.offsetWidth;
    const height = this.root.offsetHeight;
    const offset = this.options.offset ?? 4;
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    let x = rect.left;
    let y = rect.bottom + offset;

    if (resolved === "bottom") x = rect.left + rect.width / 2 - width / 2;
    else if (resolved === "bottom-end") x = rect.right - width;
    else if (resolved === "top") {
      x = rect.left + rect.width / 2 - width / 2;
      y = rect.top - height - offset;
    } else if (resolved === "top-start") y = rect.top - height - offset;
    else if (resolved === "top-end") {
      x = rect.right - width;
      y = rect.top - height - offset;
    } else if (resolved === "right" || resolved === "right-start") {
      x = rect.right + offset;
      y = rect.top + rect.height / 2 - height / 2;
      if (resolved === "right-start") y = rect.top;
    } else if (resolved === "left" || resolved === "left-start") {
      x = rect.left - width - offset;
      y = rect.top + rect.height / 2 - height / 2;
      if (resolved === "left-start") y = rect.top;
    }

    x = clamp(x, VIEWPORT_MARGIN, Math.max(VIEWPORT_MARGIN, viewportWidth - width - VIEWPORT_MARGIN));
    y = clamp(y, VIEWPORT_MARGIN, Math.max(VIEWPORT_MARGIN, viewportHeight - height - VIEWPORT_MARGIN));

    this.root.style.left = `${Math.round(x)}px`;
    this.root.style.top = `${Math.round(y)}px`;
    return this;
  }

  /** 锚点矩形（点锚点视为零尺寸矩形） */
  private measureAnchor(): DOMRectLike {
    const anchor = this.anchor;
    if (!anchor) return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
    if (anchor instanceof HTMLElement) {
      const rect = anchor.getBoundingClientRect();
      return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom, width: rect.width, height: rect.height };
    }
    return { left: anchor.x, top: anchor.y, right: anchor.x, bottom: anchor.y, width: 0, height: 0 };
  }

  /** 解析 final placement（auto + 空间不足时翻转） */
  private resolvePlacement(): PopoverPlacement {
    const requested = this.placement === "auto" ? "bottom-start" : this.placement;
    if (this.placement === "auto" && this.anchor) {
      const rect = this.measureAnchor();
      const roomBelow = window.innerHeight - rect.bottom;
      const needed = this.root.offsetHeight + (this.options.offset ?? 4);
      if (roomBelow < needed && rect.top > roomBelow) {
        return requested.replace(/^bottom/, "top") as PopoverPlacement;
      }
    }
    return requested;
  }

  private bindDismiss(): void {
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (this.root.contains(target)) return;
      if (this.anchor instanceof HTMLElement && this.anchor.contains(target)) return;
      this.close("outside");
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && this.options.closeOnEscape !== false) {
        event.stopPropagation();
        this.close("escape");
      }
    };
    const onReflow = () => {
      if (this.openState) this.reposition();
    };

    if (this.options.closeOnOutside !== false) {
      document.addEventListener("pointerdown", onPointerDown, true);
      this.cleanup.push(() => document.removeEventListener("pointerdown", onPointerDown, true));
    }
    if (this.options.closeOnEscape !== false) {
      document.addEventListener("keydown", onKeyDown, true);
      this.cleanup.push(() => document.removeEventListener("keydown", onKeyDown, true));
    }
    window.addEventListener("resize", onReflow);
    window.addEventListener("scroll", onReflow, true);
    this.cleanup.push(() => window.removeEventListener("resize", onReflow));
    this.cleanup.push(() => window.removeEventListener("scroll", onReflow, true));
  }
}

interface DOMRectLike {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export default Popover;