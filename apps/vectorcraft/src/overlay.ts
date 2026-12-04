import { PopupMenu, type PopupMenuItem } from "@gausszhou/litegui-components";

export interface MenuItem {
  label?: string;
  shortcut?: string;
  action?: () => void;
  separator?: boolean;
  disabled?: boolean;
  checked?: boolean;
  /** 稳定的测试/自动化选择器。 */
  command?: string;
}

/** 把 app 的 MenuItem 映射成组件条目（`command` 透传为 data-command 供 e2e 使用） */
export function toPopupItems(items: MenuItem[], onSelect: () => void): PopupMenuItem[] {
  return items.map(item => ({
    label: item.label,
    shortcut: item.shortcut,
    checked: item.checked,
    disabled: item.disabled,
    separator: item.separator,
    attrs: item.command ? { "data-command": item.command } : undefined,
    action: () => {
      onSelect();
      item.action?.();
    }
  }));
}

/** 创建一条菜单（调用方负责 open/close 与锚点状态） */
export function createMenu(items: MenuItem[], onSelect: () => void): PopupMenu {
  return new PopupMenu(toPopupItems(items, onSelect), {
    className: "vc-popup-menu",
    minWidth: 238,
    placement: "bottom-start"
  });
}

export interface ModalHandle {
  root: HTMLElement;
  close: () => void;
}

/** 统一的模态骨架：点击遮罩、关闭按钮或按 Esc 关闭。 */
export function openModal(html: string, onMount?: (handle: ModalHandle) => void): ModalHandle {
  const root = document.createElement("div");
  root.className = "vc-modal-backdrop";
  root.innerHTML = html;
  document.body.appendChild(root);
  const close = () => root.remove();
  root.tabIndex = -1;
  root.addEventListener("click", event => {
    const element = event.target as HTMLElement;
    if (element === root || element.closest("[data-modal]")) close();
  });
  root.addEventListener("keydown", event => {
    if (event.key === "Escape") close();
  });
  root.focus();
  onMount?.({ root, close });
  return { root, close };
}
