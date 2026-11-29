import { EventMitter } from "@gausszhou/litegui-core";
import { icon } from "./Icons";

export interface StatusBarItemOptions {
  /** 稳定 id，用于 updateItem/removeItem */
  id?: string;
  label?: string;
  /** 已注册的图标名（见 `registerIcons`） */
  icon?: string;
  title?: string;
  /** 放在左侧还是右侧，默认 right */
  align?: "left" | "right";
  /** 同一侧内的排序，小的靠左（右对齐时靠前） */
  order?: number;
  /** 使用强调色 */
  accent?: boolean;
  className?: string;
  onClick?: (event: MouseEvent) => void;
}

interface StatusBarItemRecord {
  options: StatusBarItemOptions;
  element: HTMLElement;
}

export interface StatusBarOptions {
  id?: string;
  className?: string;
  left?: string;
  right?: Array<string | HTMLElement>;
  /** Render right-side items with the accent color (version label). */
  accent?: string;
}

/**
 * StatusBar — bottom status line.
 *
 * BEM:
 *   .lg-status-bar
 *   .lg-status-bar__left | __right | __item | __accent
 */
export class StatusBar extends EventMitter {
  public root: HTMLElement;
  public leftElement: HTMLElement;
  public rightElement: HTMLElement;
  private readonly items = new Map<string, StatusBarItemRecord>();
  private itemSeq = 0;

  constructor(options: StatusBarOptions = {}) {
    super();
    this.root = document.createElement("footer");
    this.root.className = ["lg-status-bar", options.className || ""].filter(Boolean).join(" ");
    if (options.id) this.root.id = options.id;

    this.leftElement = document.createElement("div");
    this.leftElement.className = "lg-status-bar__left";
    this.rightElement = document.createElement("div");
    this.rightElement.className = "lg-status-bar__right";
    this.root.append(this.leftElement, this.rightElement);

    if (options.left) this.setLeft(options.left);
    if (options.right) options.right.forEach((item) => this.addRight(item));
    if (options.accent) this.addAccent(options.accent);
  }

  setLeft(text: string) {
    this.leftElement.textContent = text;
    return this;
  }

  getLeft() {
    return this.leftElement.textContent || "";
  }

  setRight(items: Array<string | HTMLElement>) {
    this.rightElement.innerHTML = "";
    items.forEach((item) => this.addRight(item));
    return this;
  }

  addRight(item: string | HTMLElement) {
    if (typeof item === "string") {
      const span = document.createElement("span");
      span.className = "lg-status-bar__item";
      span.textContent = item;
      this.rightElement.appendChild(span);
      return this;
    }
    this.rightElement.appendChild(item);
    return this;
  }

  setRightText(text: string) {
    this.rightElement.innerHTML = "";
    return this.addRight(text);
  }

  addAccent(text: string) {
    const span = document.createElement("span");
    span.className = "lg-status-bar__item lg-status-bar__accent";
    span.textContent = text;
    this.rightElement.appendChild(span);
    return this;
  }


  /**
   * 新增一个状态栏条目（图标/文本/可点击/排序）。
   *
   * 这是对旧 `setLeft` / `setRight` 的增量扩展：旧用法保持原样，
   * 新代码用 item 管理频繁更新的字段，避免每次重建 innerHTML 丢焦点。
   */
  addItem(options: StatusBarItemOptions): HTMLElement {
    const id = options.id ?? `status-item-${++this.itemSeq}`;
    const existing = this.items.get(id);
    if (existing) {
      this.updateItem(id, options);
      return existing.element;
    }

    const element = this.createElementForItem({ ...options, id });
    const record: StatusBarItemRecord = { options: { ...options, id }, element };
    this.items.set(id, record);
    this.insertItem(record);
    return element;
  }

  /** 更新条目（只传需要变化的字段） */
  updateItem(id: string, patch: Partial<StatusBarItemOptions>): this {
    const record = this.items.get(id);
    if (!record) return this;
    record.options = { ...record.options, ...patch };
    this.renderItem(record);
    this.insertItem(record);
    return this;
  }

  /** 移除条目 */
  removeItem(id: string): this {
    const record = this.items.get(id);
    if (!record) return this;
    record.element.remove();
    this.items.delete(id);
    return this;
  }

  /** 取条目元素（用于挂自定义内容） */
  getItem(id: string): HTMLElement | null {
    return this.items.get(id)?.element ?? null;
  }

  /** 已注册条目 id */
  itemIds(): string[] {
    return [...this.items.keys()];
  }

  private createElementForItem(options: StatusBarItemOptions): HTMLElement {
    const element = document.createElement("span");
    element.className = "lg-status-bar__item";
    element.dataset.statusItemId = options.id ?? "";
    element.addEventListener("click", event => {
      const record = this.items.get(element.dataset.statusItemId ?? "");
      record?.options.onClick?.(event);
    });
    element.addEventListener("keydown", event => {
      if (event.key !== "Enter" && event.key !== " ") return;
      if (!element.classList.contains("lg-status-bar__item--action")) return;
      event.preventDefault();
      const record = this.items.get(element.dataset.statusItemId ?? "");
      record?.options.onClick?.(event as unknown as MouseEvent);
    });
    return element;
  }

  private renderItem(record: StatusBarItemRecord): void {
    const { options, element } = record;
    element.className = ["lg-status-bar__item", options.accent ? "lg-status-bar__accent" : "", options.className || ""]
      .filter(Boolean)
      .join(" ");
    element.textContent = "";

    if (options.icon) {
      const iconElement = document.createElement("span");
      iconElement.className = "lg-status-bar__icon";
      iconElement.innerHTML = icon(options.icon, { size: 12 });
      element.appendChild(iconElement);
    }
    if (options.label !== undefined) {
      const label = document.createElement("span");
      label.className = "lg-status-bar__label";
      label.textContent = options.label;
      element.appendChild(label);
    }
    if (options.title) element.title = options.title;
    if (options.onClick) {
      element.classList.add("lg-status-bar__item--action");
      element.setAttribute("role", "button");
      element.tabIndex = 0;
    }
  }

  private insertItem(record: StatusBarItemRecord): void {
    const { options, element } = record;
    if (!element.firstChild) this.renderItem(record);

    const target = options.align === "left" ? this.leftElement : this.rightElement;
    const order = options.order ?? 0;
    const siblings = [...target.querySelectorAll<HTMLElement>("[data-status-item-id]")];
    const next = siblings.find(sibling => {
      if (sibling === element) return false;
      const id = sibling.dataset.statusItemId ?? "";
      const siblingOrder = this.items.get(id)?.options.order ?? 0;
      return siblingOrder > order;
    });

    if (next) {
      target.insertBefore(element, next);
    } else if (target.lastElementChild !== element) {
      target.appendChild(element);
    }
  }

  appendTo(parent: HTMLElement) {
    parent.appendChild(this.root);
    return this;
  }
}

export default StatusBar;
