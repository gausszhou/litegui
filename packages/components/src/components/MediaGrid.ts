import { EventMitter } from "@gausszhou/litegui-core";

/** 媒体网格的一项：图片 / 音频 / 视频 / 其他文件。 */
export interface MediaGridItem {
  id: string;
  /** 名称，显示在缩略图下方。 */
  label?: string;
  /** 缩略图地址。 */
  src?: string;
  /** 媒体类型，用于角标图标与默认配色。 */
  kind?: "image" | "audio" | "video" | "file" | (string & {});
  /** 时长（秒或已格式化字符串），显示在缩略图右下角。 */
  duration?: number | string;
  /** 自定义角标文本，优先于类型图标。 */
  badge?: string;
  /** 无图时的占位色。 */
  color?: string;
  disabled?: boolean;
}

export interface MediaGridContextMenuPayload {
  item: MediaGridItem | null;
  index: number;
  clientX: number;
  clientY: number;
}

export interface MediaGridOptions {
  id?: string;
  className?: string;
  items?: MediaGridItem[];
  /** 固定列数；不传则按 `minColumnWidth` 自适应。 */
  columns?: number;
  /** 自适应模式下的最小列宽（px），默认 132。 */
  minColumnWidth?: number;
  /** 缩略图高度（px），默认 96。 */
  itemHeight?: number;
  /** 选择模式，默认 `single`。 */
  selectable?: "single" | "multi" | "none";
  /** 初始选中项。 */
  selectedIds?: string[];
  showLabels?: boolean;
  /** 缩略图裁切方式，默认 `cover`。 */
  fit?: "cover" | "contain";
  emptyText?: string;
  /** 右键 / 空白处菜单。 */
  onContextMenu?: (payload: MediaGridContextMenuPayload) => void;
  /** 选中变化：`selection` 是全部选中项，`item` 是本次操作项（空白处为 `null`）。 */
  onSelect?: (selection: MediaGridItem[], item: MediaGridItem | null) => void;
  /** 双击或 `Enter` 打开。 */
  onOpen?: (item: MediaGridItem) => void;
}

const KIND_GLYPH: Record<string, string> = {
  image: "▣",
  audio: "♪",
  video: "▶",
  file: "▤"
};

function formatDuration(value: number | string | undefined): string {
  if (value === undefined) return "";
  if (typeof value === "string") return value;
  const total = Math.max(0, Math.round(value));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

/**
 * MediaGrid —— 媒体缩略图网格（素材箱 / 联系人表 / 帧浏览）。
 *
 * ```ts
 * const grid = new MediaGrid({
 *   items: media.map((item) => ({ id: item.id, label: item.name, src: item.thumb, kind: item.kind })),
 *   selectable: "multi",
 *   onOpen: (item) => openMedia(item.id)
 * });
 * grid.appendTo(bin);
 * ```
 *
 * BEM：
 *   .lg-media-grid | __items | __item | __item--selected | __thumb | __kind | __duration
 *   .lg-media-grid__label | __badge | __empty
 */
export class MediaGrid extends EventMitter {
  public root: HTMLElement;
  public itemsLayer: HTMLElement;

  private items: MediaGridItem[] = [];
  private selection = new Set<string>();
  private anchorIndex = -1;
  private focusIndex = -1;
  private itemElements = new Map<string, HTMLElement>();
  private readonly selectable: "single" | "multi" | "none";
  private readonly showLabels: boolean;
  private readonly fit: "cover" | "contain";
  private readonly emptyText: string;
  private readonly onContextMenu?: MediaGridOptions["onContextMenu"];
  private readonly onSelect?: MediaGridOptions["onSelect"];
  private readonly onOpen?: MediaGridOptions["onOpen"];

  constructor(options: MediaGridOptions = {}) {
    super();
    this.selectable = options.selectable ?? "single";
    this.showLabels = options.showLabels ?? true;
    this.fit = options.fit ?? "cover";
    this.emptyText = options.emptyText ?? "没有媒体";

    this.onContextMenu = options.onContextMenu;
    this.onSelect = options.onSelect;
    this.onOpen = options.onOpen;

    this.root = document.createElement("div");
    this.root.className = ["lg-media-grid", options.className ?? ""].filter(Boolean).join(" ");
    if (options.id) this.root.id = options.id;
    this.root.tabIndex = 0;

    if (options.columns) {
      this.root.style.setProperty("--lg-media-grid-columns", String(options.columns));
      this.root.dataset.fixedColumns = "true";
    }
    if (options.minColumnWidth) this.root.style.setProperty("--lg-media-grid-min", `${options.minColumnWidth}px`);
    if (options.itemHeight) this.root.style.setProperty("--lg-media-grid-item-height", `${options.itemHeight}px`);

    this.itemsLayer = document.createElement("div");
    this.itemsLayer.className = "lg-media-grid__items";
    this.root.appendChild(this.itemsLayer);

    this.bindEvents();
    this.setItems(options.items ?? [], options.selectedIds ?? []);
  }

  private bindEvents(): void {
    this.itemsLayer.addEventListener("click", (event) => {
      const element = (event.target as HTMLElement).closest<HTMLElement>(".lg-media-grid__item");
      const index = element ? this.indexFromElement(element) : -1;
      if (index < 0) {
        if (this.selectable !== "none") this.clearSelection(true);
        return;
      }
      const item = this.items[index];
      if (item.disabled) return;
      this.applySelection(index, event);
      this.onSelect?.(this.getSelection(), item);
      this.emit("select", { selection: this.getSelection(), item });
    });

    this.itemsLayer.addEventListener("dblclick", (event) => {
      const element = (event.target as HTMLElement).closest<HTMLElement>(".lg-media-grid__item");
      const index = element ? this.indexFromElement(element) : -1;
      if (index < 0) return;
      const item = this.items[index];
      if (item.disabled) return;
      this.onOpen?.(item);
      this.emit("open", item);
    });

    this.root.addEventListener("contextmenu", (event) => {
      event.preventDefault();
      const element = (event.target as HTMLElement).closest<HTMLElement>(".lg-media-grid__item");
      const index = element ? this.indexFromElement(element) : -1;
      const payload: MediaGridContextMenuPayload = {
        item: index >= 0 ? this.items[index] : null,
        index,
        clientX: event.clientX,
        clientY: event.clientY
      };
      this.onContextMenu?.(payload);
      this.emit("contextmenu", payload);
    });

    this.root.addEventListener("keydown", (event) => {
      if (!this.items.length) return;
      const columns = this.columnCount();
      const current = this.focusIndex >= 0 ? this.focusIndex : 0;
      let next: number;

      if (event.key === "ArrowRight") next = current + 1;
      else if (event.key === "ArrowLeft") next = current - 1;
      else if (event.key === "ArrowDown") next = current + columns;
      else if (event.key === "ArrowUp") next = current - columns;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = this.items.length - 1;
      else if (event.key === " " || event.key === "Enter") {
        const item = this.items[current];
        if (!item || item.disabled) return;
        if (event.key === "Enter") {
          this.onOpen?.(item);
          this.emit("open", item);
        } else if (this.selectable !== "none") {
          this.applySelection(current, { metaKey: true });
          this.onSelect?.(this.getSelection(), item);
          this.emit("select", { selection: this.getSelection(), item });
        }
        event.preventDefault();
        return;
      } else {
        return;
      }

      event.preventDefault();
      next = this.nextEnabled(next, next > current ? 1 : -1);
      if (next < 0) return;
      this.focusIndex = next;
      this.focusItem(next);
      if (this.selectable !== "none" && this.selection.size <= 1) {
        this.applySelection(next, event);
        const item = this.items[next];
        this.onSelect?.(this.getSelection(), item);
        this.emit("select", { selection: this.getSelection(), item });
      }
    });
  }

  private nextEnabled(from: number, step: 1 | -1): number {
    let index = from;
    while (index >= 0 && index < this.items.length) {
      if (!this.items[index].disabled) return index;
      index += step;
    }
    return -1;
  }

  private indexFromElement(element: HTMLElement): number {
    return this.items.findIndex((item) => item.id === element.dataset.itemId);
  }

  /** 当前布局的列数（按栅格项的实际位置推算）。 */
  columnCount(): number {
    const first = this.itemElements.get(this.items[0]?.id ?? "");
    if (!first) return 1;
    const firstTop = first.getBoundingClientRect().top;
    if (!firstTop) {
      // 没有布局时按样式推算
      return 1;
    }
    let count = 0;
    for (const item of this.items) {
      const element = this.itemElements.get(item.id);
      if (!element) continue;
      if (Math.abs(element.getBoundingClientRect().top - firstTop) < 1) count += 1;
      else break;
    }
    return Math.max(1, count);
  }

  private applySelection(
    index: number,
    event: { shiftKey?: boolean; metaKey?: boolean; ctrlKey?: boolean }
  ): void {
    const item = this.items[index];
    if (this.selectable === "single") {
      this.selection.clear();
      this.selection.add(item.id);
      this.anchorIndex = index;
    } else if (event.shiftKey && this.anchorIndex >= 0) {
      this.selection.clear();
      const [from, to] = [Math.min(this.anchorIndex, index), Math.max(this.anchorIndex, index)];
      for (let i = from; i <= to; i += 1) {
        if (!this.items[i].disabled) this.selection.add(this.items[i].id);
      }
    } else if (event.metaKey || event.ctrlKey) {
      if (this.selection.has(item.id)) this.selection.delete(item.id);
      else this.selection.add(item.id);
      this.anchorIndex = index;
    } else {
      this.selection.clear();
      this.selection.add(item.id);
      this.anchorIndex = index;
    }
    this.focusIndex = index;
    this.syncSelection();
    this.focusItem(index);
  }

  private syncSelection(): void {
    for (const [id, element] of this.itemElements) {
      const selected = this.selection.has(id);
      element.classList.toggle("lg-media-grid__item--selected", selected);
      element.setAttribute("aria-selected", selected ? "true" : "false");
    }
    if (this.selection.size === 1) {
      const id = [...this.selection][0];
      this.itemElements.get(id)?.setAttribute("aria-current", "true");
      for (const [otherId, element] of this.itemElements) {
        if (otherId !== id) element.removeAttribute("aria-current");
      }
    } else {
      for (const element of this.itemElements.values()) element.removeAttribute("aria-current");
    }
  }

  private focusItem(index: number): void {
    const item = this.items[index];
    if (!item) return;
    const element = this.itemElements.get(item.id);
    element?.focus?.({ preventScroll: true });
    element?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }

  setItems(items: MediaGridItem[], selectedIds: string[] = [...this.selection]): this {
    this.items = items.map((item) => ({ ...item }));
    const valid = new Set(this.items.map((item) => item.id));
    this.selection = new Set(selectedIds.filter((id) => valid.has(id)));
    this.anchorIndex = -1;
    this.focusIndex = -1;
    this.render();
    return this;
  }

  getItems(): MediaGridItem[] {
    return this.items.map((item) => ({ ...item }));
  }

  addItem(item: MediaGridItem, index?: number): this {
    if (this.items.some((candidate) => candidate.id === item.id)) return this;
    if (index === undefined || index < 0 || index > this.items.length) this.items.push({ ...item });
    else this.items.splice(index, 0, { ...item });
    this.render();
    return this;
  }

  updateItem(id: string, patch: Partial<MediaGridItem>): this {
    const index = this.items.findIndex((item) => item.id === id);
    if (index < 0) return this;
    this.items[index] = { ...this.items[index], ...patch, id };
    this.render();
    return this;
  }

  removeItem(id: string): this {
    const index = this.items.findIndex((item) => item.id === id);
    if (index < 0) return this;
    this.items.splice(index, 1);
    this.selection.delete(id);
    this.anchorIndex = -1;
    this.render();
    return this;
  }

  /** 选中若干项（不派发 `select`）。 */
  setSelection(ids: string[]): this {
    const valid = new Set(this.items.map((item) => item.id));
    this.selection = new Set(ids.filter((id) => valid.has(id)));
    this.syncSelection();
    return this;
  }

  getSelection(): MediaGridItem[] {
    return this.items.filter((item) => this.selection.has(item.id)).map((item) => ({ ...item }));
  }

  getSelectedIds(): string[] {
    return [...this.selection];
  }

  clearSelection(emit = false): this {
    this.selection.clear();
    this.syncSelection();
    if (emit) {
      this.onSelect?.([], null);
      this.emit("select", { selection: [], item: null });
    }
    return this;
  }

  scrollToItem(id: string): this {
    this.itemElements.get(id)?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    return this;
  }

  private render(): void {
    this.itemsLayer.innerHTML = "";
    this.itemElements.clear();
    if (!this.items.length) {
      const empty = document.createElement("p");
      empty.className = "lg-media-grid__empty";
      empty.textContent = this.emptyText;
      this.itemsLayer.appendChild(empty);
    }
    for (const item of this.items) {
      const element = this.createItemElement(item);
      this.itemElements.set(item.id, element);
      this.itemsLayer.appendChild(element);
    }
    this.syncSelection();
  }

  private createItemElement(item: MediaGridItem): HTMLElement {
    const element = document.createElement("div");
    element.className = "lg-media-grid__item";
    element.dataset.itemId = item.id;
    element.tabIndex = -1;
    element.setAttribute("role", "option");
    element.setAttribute("aria-selected", this.selection.has(item.id) ? "true" : "false");
    if (item.disabled) {
      element.classList.add("lg-media-grid__item--disabled");
      element.setAttribute("aria-disabled", "true");
    }
    const duration = formatDuration(item.duration);
    element.title = [item.label ?? item.id, duration].filter(Boolean).join(" · ");

    const thumb = document.createElement("span");
    thumb.className = "lg-media-grid__thumb";
    thumb.style.setProperty("--lg-media-grid-fit", this.fit);
    if (item.src) thumb.style.backgroundImage = `url("${item.src}")`;
    else {
      thumb.classList.add("lg-media-grid__thumb--empty");
      thumb.style.backgroundColor = item.color ?? "";
      const glyph = document.createElement("span");
      glyph.className = "lg-media-grid__kind";
      glyph.textContent = item.badge ?? KIND_GLYPH[item.kind ?? "file"] ?? KIND_GLYPH.file;
      thumb.appendChild(glyph);
    }
    if (item.badge && item.src) {
      const badge = document.createElement("span");
      badge.className = "lg-media-grid__badge";
      badge.textContent = item.badge;
      thumb.appendChild(badge);
    }
    if (duration) {
      const time = document.createElement("span");
      time.className = "lg-media-grid__duration";
      time.textContent = duration;
      thumb.appendChild(time);
    }
    element.appendChild(thumb);

    if (this.showLabels) {
      const label = document.createElement("span");
      label.className = "lg-media-grid__label";
      label.textContent = item.label ?? item.id;
      element.appendChild(label);
    }

    element.dataset.index = String(this.items.findIndex((candidate) => candidate.id === item.id));
    return element;
  }

  appendTo(parent: HTMLElement): this {
    parent.appendChild(this.root);
    return this;
  }

  destroy(): void {
    this.itemsLayer.innerHTML = "";
    this.itemElements.clear();
    this.selection.clear();
    this.items = [];
    this.root.remove();
  }
}

export default MediaGrid;
