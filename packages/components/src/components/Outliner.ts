import { EventMitter } from "@gausszhou/litegui-core";
import { icon } from "./Icons";

export interface OutlinerToggle {
  /** 数据键名，事件里回传 */
  key: string;
  /** 开/关两种状态的图标名（已注册到 Icons） */
  onIcon: string;
  offIcon: string;
  title?: string;
  /** 关闭态是否显示斜杠/淡化，默认 true */
  dimWhenOff?: boolean;
}

export interface OutlinerNode {
  id: string;
  label: string;
  /** 已注册图标名；也可用 `iconMarkup` */
  icon?: string;
  /** 右侧角标文字 */
  badge?: string;
  children?: OutlinerNode[];
  expanded?: boolean;
  /** 各开关状态，键名对应 `toggles[].key` */
  toggles?: Record<string, boolean>;
  disabled?: boolean;
  /** 附加 class，便于应用区分类型 */
  className?: string;
  /** 行内缩略图（画在 20×20 canvas 上） */
  paintThumb?: (canvas: HTMLCanvasElement) => void;
  /** 双击/回车时的行为参数，应用自行处理 */
  data?: unknown;
}

export interface OutlinerContextInfo {
  node: OutlinerNode;
  event: MouseEvent;
}

export interface OutlinerOptions {
  id?: string;
  className?: string;
  nodes?: OutlinerNode[];
  /** 选择模式，默认 single */
  selection?: "single" | "multiple" | "none";
  /** 行内开关（默认可见性 + 锁定） */
  toggles?: OutlinerToggle[];
  /** 是否允许双击重命名，默认 true */
  renamable?: boolean;
  /** 是否允许拖拽重排，默认 false */
  draggable?: boolean;
  /** 顶部过滤框 */
  showFilter?: boolean;
  filterPlaceholder?: string;
  /** 行高（px），默认 22 */
  rowHeight?: number;
  /** 无数据时的提示文案 */
  emptyText?: string;
  /** 行内缩略图是否启用（配合 node.paintThumb） */
  thumbnails?: boolean;
  onSelect?: (ids: string[], node: OutlinerNode | null) => void;
  onActivate?: (node: OutlinerNode) => void;
  onToggle?: (node: OutlinerNode, key: string, value: boolean) => void;
  onRename?: (node: OutlinerNode, label: string) => void;
  onContextMenu?: (info: OutlinerContextInfo) => void;
  onReorder?: (dragId: string, targetId: string, position: "before" | "after" | "inside") => void;
  onExpand?: (node: OutlinerNode, expanded: boolean) => void;
}

const DEFAULT_TOGGLES: OutlinerToggle[] = [
  { key: "visible", onIcon: "eye", offIcon: "eye-off", title: "可见" },
  { key: "locked", onIcon: "lock", offIcon: "unlock", title: "锁定" }
];

interface RowRecord {
  node: OutlinerNode;
  element: HTMLElement;
  depth: number;
  parentId: string | null;
}

/**
 * Outliner — 图层 / 对象树。
 *
 * 18 个 demo 应用里至少 10 个手写了同构的「缩进行 + 图标 + 名称 + 可见/锁定开关 + 缩略图」
 * 列表（texturecraft 的图层树、blender 的 Outliner、figcraft 的 Layers、pdfcraft 的书签…）。
 * 本组件把行结构、展开折叠、选择、重命名、拖拽与键盘导航收敛到一处，数据仍由应用持有。
 *
 * ```ts
 * const outliner = new Outliner({
 *   nodes: [
 *     { id: "bg", label: "背景", icon: "layers", toggles: { visible: true, locked: false } },
 *     { id: "hero", label: "角色", icon: "layers", children: [
 *       { id: "body", label: "身体", toggles: { visible: true } }
 *     ]}
 *   ],
 *   renamable: true,
 *   showFilter: true,
 *   onSelect: ids => select(ids[0] ?? null),
 *   onToggle: (node, key, value) => setFlag(node.id, key, value)
 * });
 * ```
 *
 * BEM:
 *   .lg-outliner, __filter, __body, __row [--selected/--disabled/--dragover],
 *   __indent, __twisty, __thumb, __icon, __label, __badge, __toggle [--off], __empty
 */
export class Outliner extends EventMitter {
  public readonly root: HTMLElement;
  public readonly body: HTMLElement;
  public readonly filterElement: HTMLInputElement | null;
  public options: OutlinerOptions;

  private nodes: OutlinerNode[] = [];
  private records = new Map<string, RowRecord>();
  private selected: string[] = [];
  private filterText = "";
  private dragId: string | null = null;
  private rowHeight: number;

  constructor(options: OutlinerOptions = {}) {
    super();
    this.options = options;
    this.rowHeight = options.rowHeight ?? 22;

    this.root = document.createElement("div");
    this.root.className = ["lg-outliner", options.className || ""].filter(Boolean).join(" ");
    if (options.id) this.root.id = options.id;
    this.root.style.setProperty("--lg-outliner-row-height", `${this.rowHeight}px`);
    if (options.selection === "multiple") this.root.classList.add("lg-outliner--multiple");

    this.body = document.createElement("div");
    this.body.className = "lg-outliner__body";
    this.body.setAttribute("role", "tree");
    this.body.tabIndex = 0;

    if (options.showFilter) {
      this.filterElement = document.createElement("input");
      this.filterElement.type = "search";
      this.filterElement.className = "lg-outliner__filter";
      this.filterElement.placeholder = options.filterPlaceholder ?? "Filter";
      this.filterElement.setAttribute("aria-label", "Filter");
      this.filterElement.addEventListener("input", () => this.filter(this.filterElement!.value));
      this.root.appendChild(this.filterElement);
    } else {
      this.filterElement = null;
    }

    this.root.appendChild(this.body);
    this.body.addEventListener("keydown", this.handleKeyDown);
    this.setNodes(options.nodes ?? []);
  }

  /* ------------------------------------------------------------------ 数据 */

  /** 替换整棵树 */
  setNodes(nodes: OutlinerNode[]): this {
    this.nodes = nodes;
    this.render();
    return this;
  }

  getNodes(): OutlinerNode[] {
    return this.nodes;
  }

  /** 按 id 查找节点 */
  findNode(id: string): OutlinerNode | null {
    const search = (list: OutlinerNode[]): OutlinerNode | null => {
      for (const node of list) {
        if (node.id === id) return node;
        const hit = node.children ? search(node.children) : null;
        if (hit) return hit;
      }
      return null;
    };
    return search(this.nodes);
  }

  /** 更新某个节点的字段（label/icon/badge/toggles/expanded/children…） */
  updateNode(id: string, patch: Partial<OutlinerNode>): this {
    const node = this.findNode(id);
    if (!node) return this;
    Object.assign(node, patch);
    this.render();
    return this;
  }

  /** 只刷新某一行（缩略图、角标等高频变化） */
  refreshNode(id: string): this {
    const record = this.records.get(id);
    if (!record) return this;
    this.paintRow(record);
    return this;
  }

  /* ------------------------------------------------------------------ 选择 */

  getSelected(): string[] {
    return [...this.selected];
  }

  setSelected(ids: string[], options: { emit?: boolean } = {}): this {
    if (this.options.selection === "none") return this;
    const valid = ids.filter(id => this.records.has(id));
    this.selected = this.options.selection === "multiple" ? valid : valid.slice(0, 1);
    for (const [id, record] of this.records) {
      record.element.classList.toggle("lg-outliner__row--selected", this.selected.includes(id));
      record.element.setAttribute("aria-selected", this.selected.includes(id) ? "true" : "false");
    }
    if (options.emit !== false) {
      const node = this.selected.length ? this.findNode(this.selected[0]) : null;
      this.options.onSelect?.(this.getSelected(), node);
      this.emit("select", { ids: this.getSelected(), node });
    }
    return this;
  }

  /* ------------------------------------------------------------------ 展开 */

  setExpanded(id: string, expanded: boolean, options: { emit?: boolean } = {}): this {
    const node = this.findNode(id);
    if (!node) return this;
    node.expanded = expanded;
    this.render();
    if (options.emit !== false) {
      this.options.onExpand?.(node, expanded);
      this.emit("expand", { node, expanded });
    }
    return this;
  }

  /* ------------------------------------------------------------------ 开关 */

  setToggle(id: string, key: string, value: boolean, options: { emit?: boolean } = {}): this {
    const node = this.findNode(id);
    if (!node) return this;
    node.toggles = { ...node.toggles, [key]: value };
    this.refreshNode(id);
    if (options.emit !== false) {
      this.options.onToggle?.(node, key, value);
      this.emit("toggle", { node, key, value });
    }
    return this;
  }

  /** 过滤：命中节点的祖先链保留 */
  filter(query: string): this {
    this.filterText = query.trim().toLowerCase();
    this.render();
    return this;
  }

  /* ------------------------------------------------------------------ 渲染 */

  private render(): void {
    this.records.clear();
    this.body.textContent = "";
    const visible = this.visibleNodes();
    if (!visible.length) {
      const empty = document.createElement("div");
      empty.className = "lg-outliner__empty";
      empty.textContent = this.options.emptyText ?? "No items";
      this.body.appendChild(empty);
      return;
    }
    for (const { node, depth, parentId } of visible) {
      this.body.appendChild(this.createRow(node, depth, parentId));
    }
  }

  /** 展平可见节点（考虑 expanded 与 filter） */
  private visibleNodes(): Array<{ node: OutlinerNode; depth: number; parentId: string | null }> {
    const result: Array<{ node: OutlinerNode; depth: number; parentId: string | null }> = [];
    const matches = (node: OutlinerNode): boolean =>
      !this.filterText ||
      node.label.toLowerCase().includes(this.filterText) ||
      node.id.toLowerCase().includes(this.filterText) ||
      Boolean(node.children?.some(matches));

    const walk = (list: OutlinerNode[], depth: number, parentId: string | null) => {
      for (const node of list) {
        if (this.filterText && !matches(node)) continue;
        result.push({ node, depth, parentId });
        const expanded = this.filterText ? true : node.expanded !== false;
        if (node.children?.length && expanded) walk(node.children, depth + 1, node.id);
      }
    };
    walk(this.nodes, 0, null);
    return result;
  }

  private createRow(node: OutlinerNode, depth: number, parentId: string | null): HTMLElement {
    const row = document.createElement("div");
    row.className = "lg-outliner__row";
    row.dataset.id = node.id;
    row.style.setProperty("--lg-outliner-depth", String(depth));
    row.setAttribute("role", "treeitem");
    row.setAttribute("aria-level", String(depth + 1));
    row.setAttribute("aria-selected", this.selected.includes(node.id) ? "true" : "false");
    if (node.disabled) row.classList.add("lg-outliner__row--disabled");
    if (node.className) row.classList.add(node.className);
    if (this.selected.includes(node.id)) row.classList.add("lg-outliner__row--selected");

    const record: RowRecord = { node, element: row, depth, parentId };
    this.records.set(node.id, record);
    this.paintRow(record);

    row.addEventListener("pointerdown", event => this.onRowPointerDown(event, node, row));
    row.addEventListener("click", event => {
      // 点击开关/折叠按钮时不触发选中
      if ((event.target as HTMLElement).closest("button")) return;
      this.handleClick(node, event);
    });
    row.addEventListener("dblclick", event => {
      if ((event.target as HTMLElement).closest("button")) return;
      this.startRename(node, row, event);
    });
    row.addEventListener("contextmenu", event => {
      event.preventDefault();
      this.setSelected([node.id]);
      this.options.onContextMenu?.({ node, event });
      this.emit("contextmenu", { node, event });
    });

    if (this.options.draggable) this.bindDrag(node, row);

    return row;
  }

  /** 填充/刷新行内容 */
  private paintRow(record: RowRecord): void {
    const { node, element, depth } = record;
    element.textContent = "";

    const indent = document.createElement("span");
    indent.className = "lg-outliner__indent";
    indent.style.width = `${depth * 12}px`;
    element.appendChild(indent);

    const hasChildren = Boolean(node.children?.length);
    const expanded = node.expanded !== false;
    if (hasChildren) {
      const twisty = document.createElement("button");
      twisty.type = "button";
      twisty.className = "lg-outliner__twisty";
      twisty.tabIndex = -1;
      twisty.setAttribute("aria-label", expanded ? "Collapse" : "Expand");
      twisty.innerHTML = icon(expanded ? "chevron-down" : "chevron-right", { size: 11 });
      twisty.addEventListener("click", event => {
        event.stopPropagation();
        this.setExpanded(node.id, !expanded);
      });
      element.appendChild(twisty);
    } else {
      const spacer = document.createElement("span");
      spacer.className = "lg-outliner__twisty lg-outliner__twisty--empty";
      element.appendChild(spacer);
    }

    if (this.options.thumbnails && node.paintThumb) {
      const canvas = document.createElement("canvas");
      canvas.className = "lg-outliner__thumb";
      canvas.width = 20;
      canvas.height = 20;
      element.appendChild(canvas);
      try {
        node.paintThumb(canvas);
      } catch {
        // 缩略图失败不影响行渲染
      }
    } else if (node.icon) {
      const iconElement = document.createElement("span");
      iconElement.className = "lg-outliner__icon";
      iconElement.innerHTML = icon(node.icon, { size: 13 });
      element.appendChild(iconElement);
    }

    const label = document.createElement("span");
    label.className = "lg-outliner__label";
    label.textContent = node.label;
    label.title = node.label;
    element.appendChild(label);

    if (node.badge) {
      const badge = document.createElement("span");
      badge.className = "lg-outliner__badge";
      badge.textContent = node.badge;
      element.appendChild(badge);
    }

    const toggles = this.options.toggles ?? DEFAULT_TOGGLES;
    if (toggles.length) {
      const group = document.createElement("span");
      group.className = "lg-outliner__toggles";
      for (const toggle of toggles) {
        const on = node.toggles?.[toggle.key] !== false;
        const button = document.createElement("button");
        button.type = "button";
        button.className = "lg-outliner__toggle";
        if (!on && toggle.dimWhenOff !== false) button.classList.add("lg-outliner__toggle--off");
        button.dataset.toggle = toggle.key;
        button.title = toggle.title ? `${toggle.title}` : toggle.key;
        button.setAttribute("aria-label", button.title);
        button.setAttribute("aria-pressed", on ? "true" : "false");
        button.innerHTML = icon(on ? toggle.onIcon : toggle.offIcon, { size: 12 });
        button.addEventListener("click", event => {
          event.stopPropagation();
          this.setToggle(node.id, toggle.key, !on);
        });
        group.appendChild(button);
      }
      element.appendChild(group);
    }
  }

  private handleClick(node: OutlinerNode, event: MouseEvent): void {
    if (node.disabled) return;
    if (this.options.selection === "none") {
      this.options.onActivate?.(node);
      this.emit("activate", node);
      return;
    }
    if (this.options.selection === "multiple" && (event.metaKey || event.ctrlKey)) {
      const next = this.selected.includes(node.id)
        ? this.selected.filter(id => id !== node.id)
        : [...this.selected, node.id];
      this.setSelected(next);
      return;
    }
    this.setSelected([node.id]);
    this.options.onActivate?.(node);
    this.emit("activate", node);
  }

  private onRowPointerDown(event: PointerEvent, node: OutlinerNode, row: HTMLElement): void {
    if (event.button !== 0) return;
    this.body.dataset.focused = node.id;
    row.focus({ preventScroll: true });
  }

  /* ------------------------------------------------------------------ 重命名 */

  private startRename(node: OutlinerNode, row: HTMLElement, event: MouseEvent): void {
    if (this.options.renamable === false || node.disabled) return;
    event.preventDefault();
    const label = row.querySelector<HTMLElement>(".lg-outliner__label");
    if (!label || row.querySelector(".lg-outliner__rename")) return;

    const input = document.createElement("input");
    input.type = "text";
    input.className = "lg-outliner__rename";
    input.value = node.label;
    input.setAttribute("aria-label", "Rename");
    label.replaceWith(input);
    input.focus();
    input.select();

    let settled = false;
    const finish = (commit: boolean) => {
      if (settled) return;
      settled = true;
      const next = input.value.trim();
      if (commit && next && next !== node.label) {
        node.label = next;
        this.options.onRename?.(node, next);
        this.emit("rename", { node, label: next });
      }
      this.render();
    };

    input.addEventListener("keydown", keyEvent => {
      if (keyEvent.key === "Enter") {
        keyEvent.preventDefault();
        finish(true);
      } else if (keyEvent.key === "Escape") {
        keyEvent.preventDefault();
        finish(false);
      }
      keyEvent.stopPropagation();
    });
    input.addEventListener("blur", () => finish(true));
  }

  /* ------------------------------------------------------------------ 拖拽 */

  private bindDrag(node: OutlinerNode, row: HTMLElement): void {
    row.draggable = true;
    row.addEventListener("dragstart", event => {
      this.dragId = node.id;
      event.dataTransfer?.setData("text/plain", node.id);
      if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
      row.classList.add("lg-outliner__row--dragging");
    });
    row.addEventListener("dragend", () => {
      this.dragId = null;
      row.classList.remove("lg-outliner__row--dragging");
      for (const target of this.body.querySelectorAll(".lg-outliner__row--dragover")) {
        target.classList.remove("lg-outliner__row--dragover");
      }
    });
    row.addEventListener("dragover", event => {
      if (!this.dragId || this.dragId === node.id) return;
      event.preventDefault();
      row.classList.add("lg-outliner__row--dragover");
    });
    row.addEventListener("dragleave", () => row.classList.remove("lg-outliner__row--dragover"));
    row.addEventListener("drop", event => {
      event.preventDefault();
      row.classList.remove("lg-outliner__row--dragover");
      const dragId = this.dragId ?? event.dataTransfer?.getData("text/plain");
      if (!dragId || dragId === node.id) return;
      const rect = row.getBoundingClientRect();
      const offset = event.clientY - rect.top;
      const position: "before" | "after" | "inside" =
        offset < rect.height * 0.25 ? "before" : offset > rect.height * 0.75 ? "after" : node.children ? "inside" : "after";
      this.options.onReorder?.(dragId, node.id, position);
      this.emit("reorder", { dragId, targetId: node.id, position });
      this.dragId = null;
    });
  }

  /* ------------------------------------------------------------------ 键盘 */

  private handleKeyDown = (event: KeyboardEvent): void => {
    const rows = [...this.body.querySelectorAll<HTMLElement>(".lg-outliner__row")];
    if (!rows.length) return;
    const focusedId = this.body.dataset.focused;
    const index = Math.max(0, rows.findIndex(row => row.dataset.id === focusedId));

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const next = rows[Math.min(rows.length - 1, Math.max(0, index + (event.key === "ArrowDown" ? 1 : -1)))];
      this.body.dataset.focused = next.dataset.id;
      next.focus({ preventScroll: true });
      this.setSelected([next.dataset.id!]);
      return;
    }

    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      const id = focusedId;
      if (!id) return;
      const node = this.findNode(id);
      if (!node?.children?.length) return;
      event.preventDefault();
      this.setExpanded(id, event.key === "ArrowRight");
      return;
    }

    if (event.key === "Enter" && focusedId) {
      const node = this.findNode(focusedId);
      if (!node) return;
      event.preventDefault();
      this.options.onActivate?.(node);
      this.emit("activate", node);
      const row = this.records.get(focusedId)?.element;
      if (row) this.startRename(node, row, event as unknown as MouseEvent);
      return;
    }

    if (event.key === " ") {
      const id = focusedId;
      if (!id) return;
      const node = this.findNode(id);
      if (!node) return;
      event.preventDefault();
      const toggles = this.options.toggles ?? DEFAULT_TOGGLES;
      if (!toggles.length) return;
      const key = toggles[0].key;
      this.setToggle(id, key, node.toggles?.[key] === false);
    }
  };

  appendTo(parent: HTMLElement) {
    parent.appendChild(this.root);
    return this;
  }
}

export default Outliner;