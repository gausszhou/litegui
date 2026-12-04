import type { LiteComponent } from "@gausszhou/litegui-core";
import { activateRootScope, CONTAINER_ATTR, CONTAINER_THEME_ATTR } from "@gausszhou/litegui-core";

export type ContainerTheme = "dark" | "light" | null;

export interface ContainerOptions {
  /** 显式主题；不传（或传 null）表示继承页面主题。 */
  theme?: ContainerTheme;
  /** 挂载父元素；传了就自动 append，否则由调用方自行挂载。 */
  parent?: HTMLElement | string;
  /** 追加到 `.lg-container` 上的自定义 class。 */
  className?: string;
}

function resolveParent(parent: HTMLElement | string | undefined): HTMLElement | null {
  if (!parent) return null;
  if (typeof parent === "string") return document.querySelector<HTMLElement>(parent);
  return parent;
}

/**
 * 应用根容器。
 *
 * 职责（与 legacy 的 `.lg-app` 区分开）：
 * - 主题作用域：带 `data-lg-theme` 时在自己的子树里覆盖整套 token，不带则继承页面；
 * - 排版基线：字体、字号、显式行高、前景/背景色都落在容器上，不再依赖 `<body>`；
 * - 页面级样式：`box-sizing`、`user-select`、滚动条，以及拖拽态（`data-lg-state`）；
 * - 浮层宿主：`activate()` 后成为 `getRoot()` / `getContent()` / `getModalBackground()` 的默认目标，
 *   模态遮罩是容器自己的 `.lg-modal-backdrop`。
 *
 * 容器本身不设尺寸、不裁剪（`overflow` 由调用方决定），也不生成内部 content 包裹层。
 */
export class Container implements LiteComponent {
  readonly root: HTMLDivElement;
  readonly backdrop: HTMLDivElement;

  private deactivateRoot: (() => void) | null = null;

  constructor(options: ContainerOptions = {}) {
    this.root = document.createElement("div");
    this.root.className = ["lg-container", options.className].filter(Boolean).join(" ");
    this.root.setAttribute(CONTAINER_ATTR, "");

    this.backdrop = document.createElement("div");
    this.backdrop.className = "lg-modal-backdrop";
    this.backdrop.style.display = "none";
    this.root.appendChild(this.backdrop);

    this.setTheme(options.theme ?? null);

    const parent = resolveParent(options.parent);
    parent?.appendChild(this.root);
  }

  /** 添加应用内容；始终插在模态遮罩之前，保证遮罩位于内容之上。 */
  append(...nodes: Array<Node | string>): this {
    for (const node of nodes) {
      const child = typeof node === "string" ? document.createTextNode(node) : node;
      this.root.insertBefore(child, this.backdrop);
    }
    return this;
  }

  /** 把容器挂到指定父元素上（`selector` 或元素）。 */
  mountInto(parent: HTMLElement | string): this {
    const target = resolveParent(parent);
    target?.appendChild(this.root);
    return this;
  }

  setTheme(theme: ContainerTheme): this {
    if (theme === "dark" || theme === "light") this.root.setAttribute(CONTAINER_THEME_ATTR, theme);
    else this.root.removeAttribute(CONTAINER_THEME_ATTR);
    return this;
  }

  getTheme(): ContainerTheme {
    const value = this.root.getAttribute(CONTAINER_THEME_ATTR);
    return value === "dark" || value === "light" ? value : null;
  }

  get active(): boolean {
    return this.deactivateRoot !== null;
  }

  /**
   * 登记为全局根，返回撤销函数。
   *
   * 幂等：重复调用不会重复登记，返回的撤销函数都指向同一次登记。
   * 不做自动登记是刻意为之：文档站同页多个 demo 各自持有容器，谁都不能悄悄抢走全局根。
   */
  activate(): () => void {
    if (!this.deactivateRoot) {
      this.deactivateRoot = activateRootScope({
        root: this.root,
        content: this.root,
        modalbg: this.backdrop
      });
    }
    const deactivate = this.deactivateRoot;
    return () => {
      deactivate();
      if (this.deactivateRoot === deactivate) this.deactivateRoot = null;
    };
  }

  /** 撤销全局根登记并把容器从 DOM 移除。 */
  dispose(): void {
    this.deactivateRoot?.();
    this.deactivateRoot = null;
    this.root.remove();
  }
}
