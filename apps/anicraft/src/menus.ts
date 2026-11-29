/**
 * 顶部菜单栏：File / Edit / View / Insert / Modify / Control / Window / Help。
 * 支持点击展开、展开后悬停切换、Esc/点击外部收起，条目由 App 每次打开时现算（含勾选态）。
 */
import { el } from "./ui";
import { icon } from "./icons";

export interface MenuEntry {
  label?: string;
  key?: string;
  checked?: boolean;
  disabled?: boolean;
  separator?: boolean;
  danger?: boolean;
  action?: () => void;
}

export interface MenuSpec {
  label: string;
  items: () => MenuEntry[];
}

export class MenuBar {
  public root: HTMLElement;
  private menus: MenuSpec[];
  private panel: HTMLElement | null = null;
  private openIndex = -1;
  private buttons: HTMLButtonElement[] = [];

  constructor(menus: MenuSpec[]) {
    this.menus = menus;
    this.root = el("nav", "ac-menubar");
    this.root.setAttribute("role", "menubar");
    for (const [index, menu] of menus.entries()) {
      const button = el("button", "ac-menubar__item", menu.label);
      button.type = "button";
      button.setAttribute("role", "menuitem");
      button.addEventListener("pointerdown", event => {
        event.preventDefault();
        if (this.openIndex === index) this.close();
        else this.open(index);
      });
      button.addEventListener("pointerenter", () => {
        if (this.openIndex >= 0 && this.openIndex !== index) this.open(index);
      });
      this.buttons.push(button);
      this.root.appendChild(button);
    }

    document.addEventListener("pointerdown", event => {
      if (!this.panel) return;
      if (this.panel.contains(event.target as Node) || this.root.contains(event.target as Node)) return;
      this.close();
    });
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && this.panel) {
        event.stopPropagation();
        this.close();
      }
    });
    window.addEventListener("blur", () => this.close());
  }

  open(index: number): void {
    this.close();
    const menu = this.menus[index];
    if (!menu) return;
    this.openIndex = index;
    this.buttons[index]?.classList.add("is-open");
    const panel = el("div", "ac-menubar__panel");
    panel.setAttribute("role", "menu");
    for (const entry of menu.items()) {
      if (entry.separator) {
        panel.appendChild(el("div", "ac-menubar__sep"));
        continue;
      }
      const row = el("button", "ac-menubar__entry");
      row.type = "button";
      if (entry.disabled) row.disabled = true;
      if (entry.danger) row.classList.add("is-danger");
      const mark = el("span", "ac-menubar__mark");
      mark.innerHTML = entry.checked ? icon("check", 11) : "";
      row.append(mark, el("span", "ac-menubar__label", entry.label ?? ""));
      if (entry.key) row.appendChild(el("span", "ac-menubar__key", entry.key));
      row.addEventListener("click", () => {
        this.close();
        entry.action?.();
      });
      panel.appendChild(row);
    }
    this.root.appendChild(panel);
    const rect = this.buttons[index].getBoundingClientRect();
    const rootRect = this.root.getBoundingClientRect();
    panel.style.left = `${Math.round(rect.left - rootRect.left)}px`;
    panel.style.top = `${Math.round(rect.bottom - rootRect.top)}px`;
    this.panel = panel;
  }

  close(): void {
    this.panel?.remove();
    this.panel = null;
    if (this.openIndex >= 0) this.buttons[this.openIndex]?.classList.remove("is-open");
    this.openIndex = -1;
  }

  isOpen(): boolean {
    return this.panel !== null;
  }
}
