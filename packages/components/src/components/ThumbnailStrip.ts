import { EventMitter } from "@gausszhou/litegui-core";

/** 缩略图条的一项。`src` 为空时用 `color` 铺一个占位块。 */
export interface ThumbnailStripItem {
  id: string;
  /** 缩略图地址。 */
  src?: string;
  /** 下方标签文本。 */
  label?: string;
  /** 标签右侧的小字（时长、尺寸等）。 */
  meta?: string;
  /** 缩略图右上角的角标文本。 */
  badge?: string;
  /** 无图时的占位色。 */
  color?: string;
  /** 禁用项不可选中。 */
  disabled?: boolean;
}

export interface ThumbnailStripContextMenuPayload {
  item: ThumbnailStripItem | null;
  index: number;
  clientX: number;
  clientY: number;
}

export interface ThumbnailStripOptions {
  id?: string;
  className?: string;
  items?: ThumbnailStripItem[];
  activeId?: string | null;
  /** 单项宽度（px），默认 96。 */
  itemWidth?: number;
  /** 是否显示下方标签，默认 `true`。 */
  showLabels?: boolean;
  /** 缩略图裁切方式，默认 `cover`。 */
  fit?: "cover" | "contain";
  /** 点击选中回调。 */
  onSelect?: (item: ThumbnailStripItem, index: number) => void;
  /** 双击 / `Enter` 打开回调。 */
  onActivate?: (item: ThumbnailStripItem, index: number) => void;
  onContextMenu?: (payload: ThumbnailStripContextMenuPayload) => void;
}

/**
 * ThumbnailStrip —— 横向缩略图条（胶片条 / 素材条）。
 *
 * ```ts
 * const strip = new ThumbnailStrip({
 *   items: photos.map((photo) => ({ id: photo.id, src: photo.thumb, label: photo.name })),
 *   onSelect: (item) => open(photoById(item.id))
 * });
 * strip.appendTo(footer);
 * ```
 *
 * BEM：
 *   .lg-thumbnail-strip
 *   .lg-thumbnail-strip__track | __item | __item--active | __thumb | __label | __meta | __badge
 */
export class ThumbnailStrip extends EventMitter {
  public root: HTMLElement;
  public track: HTMLElement;

  private items: ThumbnailStripItem[] = [];
  private activeId: string | null = null;
  private itemElements = new Map<string, HTMLElement>();
  private readonly itemWidth: number;
  private readonly showLabels: boolean;
  private readonly fit: "cover" | "contain";
  private readonly onSelect?: ThumbnailStripOptions["onSelect"];
  private readonly onActivate?: ThumbnailStripOptions["onActivate"];
  private readonly onContextMenu?: ThumbnailStripOptions["onContextMenu"];

  constructor(options: ThumbnailStripOptions = {}) {
    super();
    this.itemWidth = options.itemWidth ?? 96;
    this.showLabels = options.showLabels ?? true;
    this.fit = options.fit ?? "cover";
    this.onSelect = options.onSelect;
    this.onActivate = options.onActivate;
    this.onContextMenu = options.onContextMenu;

    this.root = document.createElement("div");
    this.root.className = ["lg-thumbnail-strip", options.className ?? ""].filter(Boolean).join(" ");
    if (options.id) this.root.id = options.id;
    this.root.tabIndex = 0;
    this.root.style.setProperty("--lg-thumbnail-strip-item-width", `${this.itemWidth}px`);

    this.track = document.createElement("div");
    this.track.className = "lg-thumbnail-strip__track";
    this.root.appendChild(this.track);

    this.bindEvents();
    this.setItems(options.items ?? [], options.activeId ?? null);
  }

  private bindEvents(): void {
    this.track.addEventListener("click", (event) => {
      const element = (event.target as HTMLElement).closest<HTMLElement>(".lg-thumbnail-strip__item");
      const index = element ? this.indexOf(element.dataset.itemId ?? "") : -1;
      if (index < 0) return;
      const item = this.items[index];
      if (item.disabled) return;
      this.setActive(item.id);
      this.onSelect?.(item, index);
      this.emit("select", { item, index });
    });

    this.track.addEventListener("dblclick", (event) => {
      const element = (event.target as HTMLElement).closest<HTMLElement>(".lg-thumbnail-strip__item");
      const index = element ? this.indexOf(element.dataset.itemId ?? "") : -1;
      if (index < 0) return;
      const item = this.items[index];
      if (item.disabled) return;
      this.onActivate?.(item, index);
      this.emit("activate", { item, index });
    });

    this.root.addEventListener("contextmenu", (event) => {
      event.preventDefault();
      const element = (event.target as HTMLElement).closest<HTMLElement>(".lg-thumbnail-strip__item");
      const index = element ? this.indexOf(element.dataset.itemId ?? "") : -1;
      const payload: ThumbnailStripContextMenuPayload = {
        item: index >= 0 ? this.items[index] : null,
        index,
        clientX: event.clientX,
        clientY: event.clientY
      };
      this.onContextMenu?.(payload);
      this.emit("contextmenu", payload);
    });

    this.root.addEventListener("keydown", (event) => {
      const current = this.activeId ? this.indexOf(this.activeId) : -1;
      let next: number;
      if (event.key === "ArrowRight") next = this.nextEnabled(current, 1);
      else if (event.key === "ArrowLeft") next = this.nextEnabled(current, -1);
      else if (event.key === "Home") next = this.nextEnabled(-1, 1);
      else if (event.key === "End") next = this.nextEnabled(this.items.length, -1);
      else if (event.key === "Enter" || event.key === " ") {
        const item = current >= 0 ? this.items[current] : null;
        if (item) {
          this.onActivate?.(item, current);
          this.emit("activate", { item, index: current });
        }
        event.preventDefault();
        return;
      } else {
        return;
      }
      event.preventDefault();
      if (next >= 0) {
        const item = this.items[next];
        this.setActive(item.id);
        this.onSelect?.(item, next);
        this.emit("select", { item, index: next });
      }
    });
  }

  private nextEnabled(from: number, step: 1 | -1): number {
    let index = from + step;
    while (index >= 0 && index < this.items.length) {
      if (!this.items[index].disabled) return index;
      index += step;
    }
    return -1;
  }

  private indexOf(id: string): number {
    return this.items.findIndex((item) => item.id === id);
  }

  /** 整体替换条目；`activeId` 不传时保留原选中项（不存在则清空）。 */
  setItems(items: ThumbnailStripItem[], activeId: string | null = this.activeId): this {
    this.items = items.map((item) => ({ ...item }));
    const keep = activeId !== null && items.some((item) => item.id === activeId);
    this.activeId = keep ? activeId : null;
    this.render();
    return this;
  }

  getItems(): ThumbnailStripItem[] {
    return this.items.map((item) => ({ ...item }));
  }

  getActive(): ThumbnailStripItem | null {
    const index = this.activeId ? this.indexOf(this.activeId) : -1;
    return index >= 0 ? { ...this.items[index] } : null;
  }

  addItem(item: ThumbnailStripItem, index?: number): this {
    if (this.indexOf(item.id) >= 0) return this;
    if (index === undefined || index < 0 || index > this.items.length) this.items.push({ ...item });
    else this.items.splice(index, 0, { ...item });
    this.render();
    return this;
  }

  updateItem(id: string, patch: Partial<ThumbnailStripItem>): this {
    const index = this.indexOf(id);
    if (index < 0) return this;
    this.items[index] = { ...this.items[index], ...patch, id };
    this.render();
    return this;
  }

  removeItem(id: string): this {
    const index = this.indexOf(id);
    if (index < 0) return this;
    this.items.splice(index, 1);
    if (this.activeId === id) this.activeId = null;
    this.render();
    return this;
  }

  /** 选中某项；`scroll` 为真时滚动到可视区域。 */
  setActive(id: string | null, scroll = true): this {
    if (id !== null && this.indexOf(id) < 0) return this;
    this.activeId = id;
    for (const [itemId, element] of this.itemElements) {
      const active = itemId === id;
      element.classList.toggle("lg-thumbnail-strip__item--active", active);
      element.setAttribute("aria-current", active ? "true" : "false");
    }
    if (scroll && id) this.scrollToItem(id);
    return this;
  }

  scrollToItem(id: string, inline: "nearest" | "center" = "nearest"): this {
    const element = this.itemElements.get(id);
    // jsdom 等环境没有 scrollIntoView
    element?.scrollIntoView?.({ block: "nearest", inline });
    return this;
  }

  private render(): void {
    this.track.innerHTML = "";
    this.itemElements.clear();
    for (const item of this.items) {
      const element = this.createItemElement(item);
      this.itemElements.set(item.id, element);
      this.track.appendChild(element);
    }
    this.setActive(this.activeId, false);
  }

  private createItemElement(item: ThumbnailStripItem): HTMLElement {
    const element = document.createElement("button");
    element.type = "button";
    element.className = "lg-thumbnail-strip__item";
    element.dataset.itemId = item.id;
    if (item.disabled) element.disabled = true;
    const index = this.indexOf(item.id);
    element.title = item.label ? `${item.label}${item.meta ? ` · ${item.meta}` : ""}` : item.id;

    const thumb = document.createElement("span");
    thumb.className = "lg-thumbnail-strip__thumb";
    thumb.style.setProperty("--lg-thumbnail-strip-fit", this.fit);
    if (item.src) thumb.style.backgroundImage = `url("${item.src}")`;
    if (item.color) thumb.style.backgroundColor = item.color;
    if (!item.src && !item.color) thumb.classList.add("lg-thumbnail-strip__thumb--empty");

    if (item.badge) {
      const badge = document.createElement("span");
      badge.className = "lg-thumbnail-strip__badge";
      badge.textContent = item.badge;
      thumb.appendChild(badge);
    }

    element.appendChild(thumb);

    if (this.showLabels && (item.label || item.meta)) {
      const label = document.createElement("span");
      label.className = "lg-thumbnail-strip__label";
      const name = document.createElement("span");
      name.className = "lg-thumbnail-strip__name";
      name.textContent = item.label ?? "";
      label.appendChild(name);
      if (item.meta) {
        const meta = document.createElement("span");
        meta.className = "lg-thumbnail-strip__meta";
        meta.textContent = item.meta;
        label.appendChild(meta);
      }
      element.appendChild(label);
    }

    element.setAttribute("role", "option");
    element.setAttribute("aria-current", item.id === this.activeId ? "true" : "false");
    element.dataset.index = String(index);
    return element;
  }

  appendTo(parent: HTMLElement): this {
    parent.appendChild(this.root);
    return this;
  }

  destroy(): void {
    this.track.innerHTML = "";
    this.itemElements.clear();
    this.items = [];
    this.root.remove();
  }
}

export default ThumbnailStrip;
