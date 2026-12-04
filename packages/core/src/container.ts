/**
 * 容器（`.lg-container`）相关的共享常量与查找工具。
 *
 * 容器是应用的根：主题 token、排版基线、页面级 reset、交互态和模态遮罩都挂在它上面。
 * 组件本身不持有容器引用，需要时用 `findContainer()` 从自身 DOM 向上找，
 * 这样同一页里的多个容器互不干扰。
 */

export const CONTAINER_SELECTOR = ".lg-container";

/** 容器的标记属性；即使调用方改了 class，也仍然能被找到。 */
export const CONTAINER_ATTR = "data-lg-container";

/** 主题属性：只有显式设置时才覆盖子树，未设置则继承页面。 */
export const CONTAINER_THEME_ATTR = "data-lg-theme";

/** 交互态属性：拖拽/缩放进行中写在最近的容器上。 */
export const CONTAINER_STATE_ATTR = "data-lg-state";

/**
 * 从任意节点向上找最近的 LiteGUI 容器，会穿透 Shadow DOM。
 *
 * Web Components 里的组件根节点在 shadow root 内部，`parentNode` 到 shadow root 就断了，
 * 因此遇到 ShadowRoot 时要跳到它的 host 继续向上。
 */
export function findContainer(node: Node | null | undefined): HTMLElement | null {
  let current: Node | null = node ?? null;

  while (current) {
    if (typeof Element !== "undefined" && current instanceof Element && current.matches(CONTAINER_SELECTOR)) {
      return current as HTMLElement;
    }

    const root = typeof Node !== "undefined" ? current.getRootNode?.() : null;
    if (root && typeof ShadowRoot !== "undefined" && root instanceof ShadowRoot) {
      current = root.host;
      continue;
    }

    current = current.parentNode;
  }

  return null;
}

/**
 * 在最近的容器上写交互态；找不到容器时返回 false，调用方自行回退到旧的全局写法。
 * `state` 传 `null` 表示清除。
 */
export function setContainerState(node: Node | null | undefined, state: string | null): boolean {
  const container = findContainer(node);
  if (!container) return false;
  if (state === null) container.removeAttribute(CONTAINER_STATE_ATTR);
  else container.setAttribute(CONTAINER_STATE_ATTR, state);
  return true;
}
