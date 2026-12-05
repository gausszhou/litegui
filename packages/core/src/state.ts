import EventMitter from "./EventMitter";

export const coreState = {
  root: null as HTMLElement | null,
  content: null as HTMLElement | null,
  modalbg: null as HTMLDivElement | null,
  windows: [] as Window[],
  events: new EventMitter(),
  specialCodes: {
    close: "&#10005;",
    navicon: "&#9776;",
    refresh: "&#8634;",
    gear: "&#9881;",
    open_folder: "&#128194;",
    download: "&#11123;",
    tick: "&#10003;",
    trash: "&#128465;"
  }
};

export function getRoot(): HTMLElement {
  return coreState.root || document.body;
}

export interface RootScope {
  root: HTMLElement;
  content?: HTMLElement;
  /** 显式传 `null` 表示本次作用域没有模态遮罩；不传则保持原值。 */
  modalbg?: HTMLDivElement | null;
}

/**
 * 把一组根节点登记为全局根（供 `getRoot()` / `getContent()` / `getModalBackground()` 使用），
 * 返回撤销函数。
 *
 * 撤销时只还原“仍然指向本次作用域”的值，避免后来登记的容器被前一个容器的 dispose 冲掉；
 * 因此多个容器按 A → B 顺序 activate、再按 B → A 撤销时，状态能正确回到 A。
 */
export function activateRootScope(scope: RootScope): () => void {
  const previous = { root: coreState.root, content: coreState.content, modalbg: coreState.modalbg };
  const content = scope.content ?? scope.root;
  const ownsModal = scope.modalbg !== undefined;

  coreState.root = scope.root;
  coreState.content = content;
  if (ownsModal) coreState.modalbg = scope.modalbg ?? null;

  let active = true;
  return () => {
    if (!active) return;
    active = false;
    if (coreState.root === scope.root) coreState.root = previous.root;
    if (coreState.content === content) coreState.content = previous.content;
    if (ownsModal && coreState.modalbg === (scope.modalbg ?? null)) coreState.modalbg = previous.modalbg;
  };
}

export function getContent(): HTMLElement {
  return coreState.content || getRoot();
}

export function getModalBackground(): HTMLDivElement | null {
  return coreState.modalbg;
}

export function showModalBackground(show: boolean) {
  if (coreState.modalbg) {
    coreState.modalbg.style.display = show ? "block" : "none";
  }
}

export type LiteTheme = "dark" | "light";

let currentTheme: LiteTheme = "dark";

export function setTheme(theme: LiteTheme): LiteTheme {
  currentTheme = theme;
  document.documentElement.dataset.lgTheme = theme;
  return currentTheme;
}

export function getTheme(): LiteTheme {
  return currentTheme;
}
