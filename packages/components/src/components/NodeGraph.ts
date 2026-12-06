import { EventMitter } from "@gausszhou/litegui-core";

const SVG_NS = "http://www.w3.org/2000/svg";

/** 节点端口：`id` 用于连线，`name` 是显示文本。 */
export interface NodeGraphPort {
  id: string;
  name: string;
}

/** 节点：坐标是**世界坐标**（与缩放/平移无关）。 */
export interface NodeGraphNode {
  id: string;
  title: string;
  x: number;
  y: number;
  width?: number;
  /** 节点强调色，写入 `--lg-node-graph-node-color`。 */
  color?: string;
  inputs?: NodeGraphPort[];
  outputs?: NodeGraphPort[];
  /** 透传给 `renderBody` 的自定义数据。 */
  data?: Record<string, unknown>;
}

/** 连线：从某节点的输出端口连到另一节点的输入端口。 */
export interface NodeGraphLink {
  from: string;
  fromPort: string;
  to: string;
  toPort: string;
}

export interface NodeGraphContextMenuPayload {
  /** 命中的节点；在空白处触发时为 `null`。 */
  node: NodeGraphNode | null;
  /** 视口坐标（可直接用于 `position: fixed` 的菜单）。 */
  clientX: number;
  clientY: number;
  /** 世界坐标（换算 `event.clientX/Y` 之前的值）。 */
  worldX: number;
  worldY: number;
}

export interface NodeGraphOptions {
  id?: string;
  className?: string;
  nodes?: NodeGraphNode[];
  links?: NodeGraphLink[];
  /** 只读：不能拖动、连线、删除。 */
  readOnly?: boolean;
  /** 初始缩放，默认 1。 */
  zoom?: number;
  minZoom?: number;
  maxZoom?: number;
  /** 背景网格，默认 `dots`。 */
  grid?: "dots" | "lines" | "none";
  /** 网格间距（世界坐标），默认 24。 */
  gridSize?: number;
  /** `fitView()` 时四周留白（像素），默认 48。 */
  padding?: number;
  /** 是否允许滚轮缩放，默认 `true`。 */
  wheelZoom?: boolean;
  /** 底部提示文案；传 `null` 隐藏。默认「拖动节点 · 拖端口连线 · 滚轮缩放 · 空白处拖动平移」。 */
  hint?: string | null;
  /** 自定义节点正文；端口列仍由组件维护，追加在正文之后。 */
  renderBody?: (node: NodeGraphNode, body: HTMLElement, graph: NodeGraph) => void;
  onContextMenu?: (payload: NodeGraphContextMenuPayload) => void;
  onChange?: (graph: { nodes: NodeGraphNode[]; links: NodeGraphLink[] }) => void;
  onSelect?: (id: string | null) => void;
}

interface Point {
  x: number;
  y: number;
}

interface View {
  pan: Point;
  zoom: number;
}

interface LinkDrag {
  nodeId: string;
  portId: string;
  kind: "input" | "output";
  clientX: number;
  clientY: number;
}

interface NodeDrag {
  id: string;
  offsetX: number;
  offsetY: number;
  moved: boolean;
}

interface PanDrag {
  startPan: Point;
  startX: number;
  startY: number;
}

/** 屏幕坐标 → 世界坐标。 */
export function screenToWorld(point: Point, pan: Point, zoom: number): Point {
  return { x: (point.x - pan.x) / zoom, y: (point.y - pan.y) / zoom };
}

/** 世界坐标 → 屏幕坐标。 */
export function worldToScreen(point: Point, pan: Point, zoom: number): Point {
  return { x: point.x * zoom + pan.x, y: point.y * zoom + pan.y };
}

/** 以 `anchor`（屏幕坐标）为不动点缩放到 `nextZoom`，返回新的视图。 */
export function zoomAtPoint(view: View, nextZoom: number, anchor: Point): View {
  const world = screenToWorld(anchor, view.pan, view.zoom);
  return {
    zoom: nextZoom,
    pan: { x: anchor.x - world.x * nextZoom, y: anchor.y - world.y * nextZoom }
  };
}

function clampNumber(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * NodeGraph —— 节点图（`NodeEditor` v2）。
 *
 * 与 `NodeEditor` 的区别：平移 / 缩放 / 网格是内建的，节点正文可以自定义渲染，
 * 右键菜单与搜索只暴露数据，不绑定具体菜单实现。
 *
 * ```ts
 * const graph = new NodeGraph({ nodes, links, renderBody: (node, body) => { ... } });
 * graph.appendTo(container);
 * graph.on("contextmenu", (payload) => menu.showAt(payload.clientX, payload.clientY));
 * ```
 *
 * BEM：
 *   .lg-node-graph
 *   .lg-node-graph__grid | __stage | __links | __nodes | __hint
 *   .lg-node-graph__node | __node--selected | __node-header | __node-title | __node-dot
 *   .lg-node-graph__node-body | __ports | __port | __port--input | __port--output
 *   .lg-node-graph__port-name | __dot | __link | __link--temp | __badge
 */
export class NodeGraph extends EventMitter {
  public root: HTMLElement;
  public grid: HTMLElement;
  public stage: HTMLElement;
  public svg: SVGSVGElement;
  public nodesLayer: HTMLElement;

  public selectedId: string | null = null;

  private nodes: NodeGraphNode[] = [];
  private links: NodeGraphLink[] = [];
  private nodeElements = new Map<string, HTMLElement>();
  private portElements = new Map<string, HTMLElement>();
  private pan: Point = { x: 0, y: 0 };
  private zoom = 1;
  private readonly minZoom: number;
  private readonly maxZoom: number;
  private readonly gridSize: number;
  private readonly padding: number;
  private readonly gridMode: "dots" | "lines" | "none";
  private readonly wheelZoom: boolean;
  private readonly readOnly: boolean;
  private readonly renderBody?: NodeGraphOptions["renderBody"];
  private readonly onContextMenu?: NodeGraphOptions["onContextMenu"];
  private readonly onChange?: NodeGraphOptions["onChange"];
  private readonly onSelect?: NodeGraphOptions["onSelect"];

  private tempPath: SVGPathElement | null = null;
  private connecting: LinkDrag | null = null;
  private dragging: NodeDrag | null = null;
  private panning: PanDrag | null = null;
  private spaceDown = false;
  private raf = 0;
  private resizeObserver: ResizeObserver | null = null;
  private destroyed = false;

  constructor(options: NodeGraphOptions = {}) {
    super();
    this.readOnly = options.readOnly ?? false;
    this.minZoom = options.minZoom ?? 0.25;
    this.maxZoom = options.maxZoom ?? 2.5;
    this.gridSize = options.gridSize ?? 24;
    this.padding = options.padding ?? 48;
    this.gridMode = options.grid ?? "dots";
    this.wheelZoom = options.wheelZoom ?? true;
    this.renderBody = options.renderBody;
    this.onContextMenu = options.onContextMenu;
    this.onChange = options.onChange;
    this.onSelect = options.onSelect;
    this.zoom = clampNumber(options.zoom ?? 1, this.minZoom, this.maxZoom);

    this.root = document.createElement("div");
    this.root.className = ["lg-node-graph", options.className ?? ""].filter(Boolean).join(" ");
    if (options.id) this.root.id = options.id;
    this.root.tabIndex = 0;

    this.grid = document.createElement("div");
    this.grid.className = "lg-node-graph__grid";

    this.stage = document.createElement("div");
    this.stage.className = "lg-node-graph__stage";

    this.svg = document.createElementNS(SVG_NS, "svg") as SVGSVGElement;
    this.svg.classList.add("lg-node-graph__links");
    this.svg.setAttribute("width", "100%");
    this.svg.setAttribute("height", "100%");
    this.svg.setAttribute("overflow", "visible");

    this.nodesLayer = document.createElement("div");
    this.nodesLayer.className = "lg-node-graph__nodes";

    const hint = document.createElement("div");
    hint.className = "lg-node-graph__hint";
    const hintText =
      options.hint === undefined ? "拖动节点 · 拖端口连线 · 滚轮缩放 · 空白处拖动平移" : options.hint;
    if (hintText) hint.textContent = hintText;
    else hint.hidden = true;

    this.stage.append(this.svg, this.nodesLayer);
    this.root.append(this.grid, this.stage, hint);

    this.bindEvents();
    this.setGraph(options.nodes ?? [], options.links ?? []);
    this.applyView();

    if (typeof ResizeObserver !== "undefined") {
      this.resizeObserver = new ResizeObserver(() => this.scheduleLinks());
      this.resizeObserver.observe(this.root);
    }
  }

  // ------------------------------------------------------------------ 事件

  private bindEvents() {
    this.root.addEventListener("pointerdown", this.onRootPointerDown);
    this.root.addEventListener("wheel", this.onWheel, { passive: false });
    this.root.addEventListener("contextmenu", this.onContextMenuEvent);
    this.root.addEventListener("keydown", this.onKeyDown);
    this.root.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("pointermove", this.onPointerMove);
    window.addEventListener("pointerup", this.onPointerUp);
  }

  private onRootPointerDown = (event: PointerEvent) => {
    const target = event.target as HTMLElement;
    const nodeElement = target.closest<HTMLElement>(".lg-node-graph__node");
    const isPort = !!target.closest(".lg-node-graph__port");

    // 平移：中键 / 空格+左键 / 空白处左键拖动
    const wantsPan =
      event.button === 1 || (event.button === 0 && (this.spaceDown || !nodeElement));

    if (wantsPan) {
      event.preventDefault();
      this.root.focus({ preventScroll: true });
      this.panning = {
        startPan: { ...this.pan },
        startX: event.clientX,
        startY: event.clientY
      };
      this.root.classList.add("lg-node-graph--panning");
      return;
    }

    if (!nodeElement && !isPort) {
      this.select(null);
    }
  };

  private onWheel = (event: WheelEvent) => {
    if (!this.wheelZoom) return;
    event.preventDefault();
    const rect = this.root.getBoundingClientRect();
    const anchor = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    const factor = event.deltaY < 0 ? 1.1 : 1 / 1.1;
    this.setView(zoomAtPoint({ pan: this.pan, zoom: this.zoom }, clampNumber(this.zoom * factor, this.minZoom, this.maxZoom), anchor));
  };

  private onContextMenuEvent = (event: MouseEvent) => {
    event.preventDefault();
    const nodeElement = (event.target as HTMLElement).closest<HTMLElement>(".lg-node-graph__node");
    const node = nodeElement ? this.nodes.find((item) => item.id === nodeElement.dataset.nodeId) ?? null : null;
    const rect = this.root.getBoundingClientRect();
    const world = screenToWorld({ x: event.clientX - rect.left, y: event.clientY - rect.top }, this.pan, this.zoom);
    const payload: NodeGraphContextMenuPayload = {
      node,
      clientX: event.clientX,
      clientY: event.clientY,
      worldX: world.x,
      worldY: world.y
    };
    this.onContextMenu?.(payload);
    this.emit("contextmenu", payload);
  };

  private onKeyDown = (event: KeyboardEvent) => {
    if (event.code === "Space") {
      this.spaceDown = true;
      this.root.classList.add("lg-node-graph--space");
      event.preventDefault();
      return;
    }
    if (event.key === "Delete" || event.key === "Backspace") {
      if (!this.readOnly && this.selectedId) {
        event.preventDefault();
        this.removeNode(this.selectedId);
      }
      return;
    }
    if (event.key === "Escape") {
      this.cancelInteraction();
      return;
    }
    // 方向键微调选中节点（Shift 加速）
    if (this.selectedId && !this.readOnly && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
      const node = this.nodes.find((item) => item.id === this.selectedId);
      if (!node) return;
      const step = event.shiftKey ? 10 : 1;
      if (event.key === "ArrowLeft") node.x -= step;
      if (event.key === "ArrowRight") node.x += step;
      if (event.key === "ArrowUp") node.y -= step;
      if (event.key === "ArrowDown") node.y += step;
      this.placeNode(node);
      this.scheduleLinks();
      this.emitChange();
      event.preventDefault();
    }
  };

  private onKeyUp = (event: KeyboardEvent) => {
    if (event.code === "Space") {
      this.spaceDown = false;
      this.root.classList.remove("lg-node-graph--space");
    }
  };

  private onPointerMove = (event: PointerEvent) => {
    if (this.panning) {
      this.setPan({
        x: this.panning.startPan.x + (event.clientX - this.panning.startX),
        y: this.panning.startPan.y + (event.clientY - this.panning.startY)
      });
      return;
    }

    if (this.dragging) {
      const node = this.nodes.find((item) => item.id === this.dragging?.id);
      if (!node) return;
      // 指针的屏幕位置 → 节点左上角的屏幕位置 → 世界坐标
      const rect = this.root.getBoundingClientRect();
      const screenLeft = event.clientX - this.dragging.offsetX - rect.left;
      const screenTop = event.clientY - this.dragging.offsetY - rect.top;
      const world = screenToWorld({ x: screenLeft, y: screenTop }, this.pan, this.zoom);
      node.x = world.x;
      node.y = world.y;
      this.dragging.moved = true;
      this.placeNode(node);
      this.scheduleLinks();
      return;
    }

    if (this.connecting) {
      this.connecting.clientX = event.clientX;
      this.connecting.clientY = event.clientY;
      this.updateTempPath(event.clientX, event.clientY);
    }
  };

  private onPointerUp = (event: PointerEvent) => {
    if (this.panning) {
      this.panning = null;
      this.root.classList.remove("lg-node-graph--panning");
    }

    if (this.dragging) {
      const moved = this.dragging.moved;
      this.dragging = null;
      if (moved) this.emitChange();
    }

    if (this.connecting) {
      const source = this.connecting;
      this.connecting = null;
      this.removeTempPath();
      const target = document.elementFromPoint(event.clientX, event.clientY) as HTMLElement | null;
      const port = target?.closest<HTMLElement>(".lg-node-graph__port");
      if (port) {
        const nodeId = port.dataset.node;
        const portId = port.dataset.port;
        const kind = port.dataset.kind as "input" | "output" | undefined;
        if (nodeId && portId && kind && kind !== source.kind && nodeId !== source.nodeId) {
          const link: NodeGraphLink =
            source.kind === "output"
              ? { from: source.nodeId, fromPort: source.portId, to: nodeId, toPort: portId }
              : { from: nodeId, fromPort: portId, to: source.nodeId, toPort: source.portId };
          this.addLink(link, true);
        }
      }
    }
  };

  /** 取消进行中的拖动 / 连线 / 平移。 */
  cancelInteraction(): this {
    this.panning = null;
    this.dragging = null;
    this.connecting = null;
    this.removeTempPath();
    this.root.classList.remove("lg-node-graph--panning");
    return this;
  }

  // ------------------------------------------------------------------ 视图

  private applyView(): void {
    this.stage.style.transform = `translate(${this.pan.x}px, ${this.pan.y}px) scale(${this.zoom})`;
    this.root.dataset.zoom = this.zoom.toFixed(3);
    this.root.style.setProperty("--lg-node-graph-zoom", String(this.zoom));
    if (this.gridMode === "none") {
      this.grid.style.backgroundImage = "none";
    } else if (this.gridMode === "lines") {
      const size = this.gridSize * this.zoom;
      this.grid.style.backgroundImage =
        "linear-gradient(to right, var(--lg-node-graph-grid, rgba(255,255,255,0.08)) 1px, transparent 1px)," +
        "linear-gradient(to bottom, var(--lg-node-graph-grid, rgba(255,255,255,0.08)) 1px, transparent 1px)";
      this.grid.style.backgroundSize = `${size}px ${size}px`;
      this.grid.style.backgroundPosition = `${this.pan.x}px ${this.pan.y}px`;
    } else {
      const size = this.gridSize * this.zoom;
      this.grid.style.backgroundImage =
        "radial-gradient(circle, var(--lg-node-graph-grid, rgba(255,255,255,0.16)) 1px, transparent 1px)";
      this.grid.style.backgroundSize = `${size}px ${size}px`;
      this.grid.style.backgroundPosition = `${this.pan.x}px ${this.pan.y}px`;
    }
  }

  /** 设置视图；`pan` 是画布左上角对应的世界坐标偏移。 */
  setView(view: Partial<View>): this {
    if (view.zoom !== undefined) this.zoom = clampNumber(view.zoom, this.minZoom, this.maxZoom);
    if (view.pan) this.pan = { ...view.pan };
    this.applyView();
    this.scheduleLinks();
    this.emit("zoom", { pan: { ...this.pan }, zoom: this.zoom });
    return this;
  }

  getView(): View {
    return { pan: { ...this.pan }, zoom: this.zoom };
  }

  getZoom(): number {
    return this.zoom;
  }

  setPan(pan: Point): this {
    this.pan = { ...pan };
    this.applyView();
    this.scheduleLinks();
    this.emit("pan", { ...this.pan });
    return this;
  }

  getPan(): Point {
    return { ...this.pan };
  }

  /** 以画布中心为锚点缩放。 */
  zoomTo(zoom: number): this {
    const rect = this.root.getBoundingClientRect();
    const anchor = { x: (rect.width || this.root.clientWidth) / 2, y: (rect.height || this.root.clientHeight) / 2 };
    return this.setView(zoomAtPoint({ pan: this.pan, zoom: this.zoom }, clampNumber(zoom, this.minZoom, this.maxZoom), anchor));
  }

  zoomIn(step = 1.2): this {
    return this.zoomTo(this.zoom * step);
  }

  zoomOut(step = 1.2): this {
    return this.zoomTo(this.zoom / step);
  }

  /** 缩放并平移到能看全所有节点（无节点时复位）。 */
  fitView(): this {
    if (!this.nodes.length) {
      return this.setView({ pan: { x: 0, y: 0 }, zoom: 1 });
    }
    const box = this.nodeBounds(this.nodes);
    const rect = this.root.getBoundingClientRect();
    const width = rect.width || this.root.clientWidth || 640;
    const height = rect.height || this.root.clientHeight || 400;
    const zoom = clampNumber(
      Math.min((width - this.padding * 2) / Math.max(box.width, 1), (height - this.padding * 2) / Math.max(box.height, 1)),
      this.minZoom,
      this.maxZoom
    );
    const pan = {
      x: (width - box.width * zoom) / 2 - box.x * zoom,
      y: (height - box.height * zoom) / 2 - box.y * zoom
    };
    this.applyView();
    return this.setView({ pan, zoom });
  }

  /** 将节点（默认全部）缩放到视野内。 */
  fitToNodes(ids?: string[]): this {
    const targets = ids ? this.nodes.filter((node) => ids.includes(node.id)) : this.nodes;
    if (!targets.length) return this;
    const box = this.nodeBounds(targets);
    const rect = this.root.getBoundingClientRect();
    const width = rect.width || this.root.clientWidth || 640;
    const height = rect.height || this.root.clientHeight || 400;
    const zoom = clampNumber(
      Math.min((width - this.padding * 2) / Math.max(box.width, 1), (height - this.padding * 2) / Math.max(box.height, 1)),
      this.minZoom,
      this.maxZoom
    );
    const pan = {
      x: width / 2 - (box.x + box.width / 2) * zoom,
      y: height / 2 - (box.y + box.height / 2) * zoom
    };
    return this.setView({ pan, zoom });
  }

  /** 把视口中心移到某个节点。 */
  centerOn(id: string): this {
    const node = this.nodes.find((item) => item.id === id);
    if (!node) return this;
    const size = this.nodeSize(node);
    const rect = this.root.getBoundingClientRect();
    const width = rect.width || this.root.clientWidth || 640;
    const height = rect.height || this.root.clientHeight || 400;
    return this.setView({
      pan: {
        x: width / 2 - (node.x + size.width / 2) * this.zoom,
        y: height / 2 - (node.y + size.height / 2) * this.zoom
      }
    });
  }

  private nodeSize(node: NodeGraphNode): { width: number; height: number } {
    const element = this.nodeElements.get(node.id);
    const width = element?.offsetWidth || node.width || 220;
    const height = element?.offsetHeight || 120;
    return { width, height };
  }

  private nodeBounds(nodes: NodeGraphNode[]) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const node of nodes) {
      const size = this.nodeSize(node);
      minX = Math.min(minX, node.x);
      minY = Math.min(minY, node.y);
      maxX = Math.max(maxX, node.x + size.width);
      maxY = Math.max(maxY, node.y + size.height);
    }
    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
  }

  // ------------------------------------------------------------------ 数据

  setGraph(nodes: NodeGraphNode[], links: NodeGraphLink[]): this {
    this.nodes = nodes.map((node) => this.cloneNode(node));
    this.links = links.filter((link) => this.validLink(link)).map((link) => ({ ...link }));
    this.selectedId = null;
    this.render();
    return this;
  }

  getGraph(): { nodes: NodeGraphNode[]; links: NodeGraphLink[] } {
    return {
      nodes: this.nodes.map((node) => this.cloneNode(node)),
      links: this.links.map((link) => ({ ...link }))
    };
  }

  getNodes(): NodeGraphNode[] {
    return this.getGraph().nodes;
  }

  getLinks(): NodeGraphLink[] {
    return this.getGraph().links;
  }

  private cloneNode(node: NodeGraphNode): NodeGraphNode {
    return {
      ...node,
      inputs: node.inputs?.map((port) => ({ ...port })),
      outputs: node.outputs?.map((port) => ({ ...port })),
      data: node.data ? { ...node.data } : undefined
    };
  }

  addNode(node: NodeGraphNode): this {
    if (this.nodes.some((item) => item.id === node.id)) return this;
    this.nodes.push(this.cloneNode(node));
    this.render();
    this.emitChange();
    return this;
  }

  updateNode(id: string, patch: Partial<NodeGraphNode>): this {
    const node = this.nodes.find((item) => item.id === id);
    if (!node) return this;
    Object.assign(node, patch, { id });
    this.render();
    this.emitChange();
    return this;
  }

  removeNode(id: string): this {
    this.nodes = this.nodes.filter((node) => node.id !== id);
    this.links = this.links.filter((link) => link.from !== id && link.to !== id);
    if (this.selectedId === id) this.selectedId = null;
    this.render();
    this.emitChange();
    return this;
  }

  addLink(link: NodeGraphLink, emit = false): this {
    if (!this.validLink(link)) return this;
    const duplicate = this.links.some(
      (item) => item.from === link.from && item.fromPort === link.fromPort && item.to === link.to && item.toPort === link.toPort
    );
    if (duplicate) {
      this.emit("connect", { link, accepted: false });
      return this;
    }
    this.links.push({ ...link });
    this.renderLinks();
    this.renderPortStates();
    this.emit("connect", { link: { ...link }, accepted: true });
    if (emit) this.emitChange();
    return this;
  }

  removeLink(link: NodeGraphLink): this {
    const before = this.links.length;
    this.links = this.links.filter(
      (item) =>
        !(item.from === link.from && item.fromPort === link.fromPort && item.to === link.to && item.toPort === link.toPort)
    );
    if (this.links.length !== before) {
      this.renderLinks();
      this.renderPortStates();
      this.emitChange();
    }
    return this;
  }

  select(id: string | null): this {
    this.selectedId = id;
    for (const [nodeId, element] of this.nodeElements) {
      element.classList.toggle("lg-node-graph__node--selected", nodeId === id);
    }
    this.emit("select", id);
    this.onSelect?.(id);
    return this;
  }

  getSelected(): string | null {
    return this.selectedId;
  }

  /** 按标题 / 端口名做大小写不敏感的子串搜索，返回命中的节点。 */
  search(query: string): NodeGraphNode[] {
    const keyword = query.trim().toLowerCase();
    if (!keyword) return [];
    return this.getNodes().filter((node) => {
      if (node.title.toLowerCase().includes(keyword)) return true;
      return [...(node.inputs ?? []), ...(node.outputs ?? [])].some((port) =>
        port.name.toLowerCase().includes(keyword)
      );
    });
  }

  /** 高亮若干节点（传 `null` 清除），并把命中的节点缩放到视野内。 */
  highlight(ids: string[] | null, focus = false): this {
    const set = new Set(ids ?? []);
    for (const [id, element] of this.nodeElements) {
      element.classList.toggle("lg-node-graph__node--match", set.has(id));
    }
    this.root.classList.toggle("lg-node-graph--filtered", set.size > 0);
    if (focus && set.size) this.fitToNodes([...set]);
    return this;
  }

  private validLink(link: NodeGraphLink): boolean {
    const from = this.nodes.find((node) => node.id === link.from);
    const to = this.nodes.find((node) => node.id === link.to);
    if (!from || !to) return false;
    if (!from.outputs?.some((port) => port.id === link.fromPort)) return false;
    if (!to.inputs?.some((port) => port.id === link.toPort)) return false;
    return true;
  }

  private emitChange(): void {
    const graph = this.getGraph();
    this.emit("change", graph);
    this.onChange?.(graph);
  }

  // ------------------------------------------------------------------ 渲染

  private render(): void {
    this.nodesLayer.innerHTML = "";
    this.nodeElements.clear();
    this.portElements.clear();
    for (const node of this.nodes) this.nodesLayer.appendChild(this.createNodeElement(node));
    this.renderLinks();
  }

  private placeNode(node: NodeGraphNode): void {
    const element = this.nodeElements.get(node.id);
    if (!element) return;
    element.style.left = `${node.x}px`;
    element.style.top = `${node.y}px`;
  }

  private createNodeElement(node: NodeGraphNode): HTMLElement {
    const element = document.createElement("div");
    element.className = "lg-node-graph__node";
    element.dataset.nodeId = node.id;
    element.style.left = `${node.x}px`;
    element.style.top = `${node.y}px`;
    if (node.width) element.style.width = `${node.width}px`;
    if (node.color) element.style.setProperty("--lg-node-graph-node-color", node.color);
    if (node.id === this.selectedId) element.classList.add("lg-node-graph__node--selected");

    const header = document.createElement("div");
    header.className = "lg-node-graph__node-header";
    const title = document.createElement("span");
    title.className = "lg-node-graph__node-title";
    title.textContent = node.title;
    const badge = document.createElement("span");
    badge.className = "lg-node-graph__badge";
    badge.textContent = node.data?.badge ? String(node.data.badge) : "";
    if (!badge.textContent) badge.remove();
    const dot = document.createElement("span");
    dot.className = "lg-node-graph__node-dot";
    header.append(title, badge, dot);
    header.addEventListener("pointerdown", (event) => this.beginNodeDrag(event, node, element));

    const body = document.createElement("div");
    body.className = "lg-node-graph__node-body";

    this.renderBody?.(node, body, this);

    const ports = document.createElement("div");
    ports.className = "lg-node-graph__ports";
    const inputColumn = document.createElement("div");
    inputColumn.className = "lg-node-graph__port-col";
    for (const port of node.inputs ?? []) inputColumn.appendChild(this.createPortElement(node, port, "input"));
    const outputColumn = document.createElement("div");
    outputColumn.className = "lg-node-graph__port-col lg-node-graph__port-col--output";
    for (const port of node.outputs ?? []) outputColumn.appendChild(this.createPortElement(node, port, "output"));
    ports.append(inputColumn, outputColumn);
    body.appendChild(ports);

    element.append(header, body);
    element.addEventListener("click", () => this.select(node.id));
    element.addEventListener("pointerdown", () => this.select(node.id));
    this.nodeElements.set(node.id, element);
    return element;
  }

  private createPortElement(node: NodeGraphNode, port: NodeGraphPort, kind: "input" | "output"): HTMLElement {
    const element = document.createElement("div");
    element.className = `lg-node-graph__port lg-node-graph__port--${kind}`;
    element.dataset.node = node.id;
    element.dataset.port = port.id;
    element.dataset.kind = kind;
    this.portElements.set(`${node.id}:${port.id}:${kind}`, element);

    const dot = document.createElement("span");
    dot.className = "lg-node-graph__dot";
    const name = document.createElement("span");
    name.className = "lg-node-graph__port-name";
    name.textContent = port.name;
    if (kind === "input") element.append(dot, name);
    else element.append(name, dot);

    element.addEventListener("pointerdown", (event) => {
      if (this.readOnly || event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      this.select(node.id);
      this.connecting = { nodeId: node.id, portId: port.id, kind, clientX: event.clientX, clientY: event.clientY };
      this.createTempPath();
      this.updateTempPath(event.clientX, event.clientY);
    });
    return element;
  }

  private beginNodeDrag(event: PointerEvent, node: NodeGraphNode, element: HTMLElement): void {
    if (this.readOnly || event.button !== 0) return;
    if ((event.target as HTMLElement).closest(".lg-node-graph__port")) return;
    event.preventDefault();
    this.select(node.id);
    this.root.focus({ preventScroll: true });
    const rect = element.getBoundingClientRect();
    const rootRect = this.root.getBoundingClientRect();
    let offsetX = rect.width || rect.height ? event.clientX - rect.left : 0;
    let offsetY = rect.width || rect.height ? event.clientY - rect.top : 0;
    if (!rect.width && !rect.height) {
      // jsdom / 隐藏容器没有布局：用世界坐标还原节点的屏幕位置
      offsetX = event.clientX - (rootRect.left + this.pan.x + node.x * this.zoom);
      offsetY = event.clientY - (rootRect.top + this.pan.y + node.y * this.zoom);
    }
    this.dragging = { id: node.id, offsetX, offsetY, moved: false };
  }

  private renderPortStates(): void {
    for (const [key, element] of this.portElements) {
      const [nodeId, portId, kind] = key.split(":");
      const linked = this.links.some((link) =>
        kind === "input" ? link.to === nodeId && link.toPort === portId : link.from === nodeId && link.fromPort === portId
      );
      element.classList.toggle("lg-node-graph__port--linked", linked);
    }
  }

  private renderLinks(): void {
    while (this.svg.firstChild) this.svg.removeChild(this.svg.firstChild);
    for (const link of this.links) {
      const path = this.buildLinkPath(link);
      if (!path) continue;
      const element = document.createElementNS(SVG_NS, "path") as SVGPathElement;
      element.setAttribute("d", path);
      element.classList.add("lg-node-graph__link");
      element.dataset.from = link.from;
      element.dataset.to = link.to;
      this.svg.appendChild(element);
    }
    this.renderPortStates();
    if (this.tempPath) this.svg.appendChild(this.tempPath);
  }

  private buildLinkPath(link: NodeGraphLink): string {
    const from = this.portCenter(link.from, link.fromPort, "output");
    const to = this.portCenter(link.to, link.toPort, "input");
    if (!from || !to) return "";
    return this.curve(from, to);
  }

  /** 端口圆点的世界坐标；布局不可用时按节点世界坐标估算。 */
  private portCenter(nodeId: string, portId: string, kind: "input" | "output"): Point | null {
    const node = this.nodes.find((item) => item.id === nodeId);
    if (!node) return null;
    const element = this.portElements.get(`${nodeId}:${portId}:${kind}`);
    if (element) {
      // 取圆点本身，而不是整行 port（整行中心在「名字 + 圆点」之间）
      const anchor = element.querySelector<HTMLElement>(".lg-node-graph__dot") ?? element;
      const rect = anchor.getBoundingClientRect();
      const stageRect = this.stage.getBoundingClientRect();
      if (rect.width || rect.height) {
        return { x: (rect.left + rect.width / 2 - stageRect.left) / this.zoom, y: (rect.top + rect.height / 2 - stageRect.top) / this.zoom };
      }
    }
    // 未布局（jsdom / 隐藏）：按端口序号估算
    const ports = kind === "input" ? node.inputs ?? [] : node.outputs ?? [];
    const index = Math.max(0, ports.findIndex((port) => port.id === portId));
    const size = this.nodeSize(node);
    return {
      x: node.x + (kind === "input" ? 0 : size.width),
      y: node.y + 46 + index * 18
    };
  }

  private curve(from: Point, to: Point): string {
    const dx = Math.max(36, Math.abs(to.x - from.x) * 0.5);
    return `M ${from.x} ${from.y} C ${from.x + dx} ${from.y}, ${to.x - dx} ${to.y}, ${to.x} ${to.y}`;
  }

  private createTempPath(): void {
    this.tempPath = document.createElementNS(SVG_NS, "path") as SVGPathElement;
    this.tempPath.classList.add("lg-node-graph__link", "lg-node-graph__link--temp");
    this.svg.appendChild(this.tempPath);
  }

  private removeTempPath(): void {
    this.tempPath?.remove();
    this.tempPath = null;
  }

  private updateTempPath(clientX: number, clientY: number): void {
    if (!this.tempPath || !this.connecting) return;
    const stageRect = this.stage.getBoundingClientRect();
    const cursor = { x: (clientX - stageRect.left) / this.zoom, y: (clientY - stageRect.top) / this.zoom };
    const start = this.portCenter(this.connecting.nodeId, this.connecting.portId, this.connecting.kind);
    if (!start) return;
    this.tempPath.setAttribute("d", this.connecting.kind === "output" ? this.curve(start, cursor) : this.curve(cursor, start));
  }

  private scheduleLinks(): void {
    if (this.raf || this.destroyed) return;
    this.raf = requestAnimationFrame(() => {
      this.raf = 0;
      if (!this.destroyed) this.renderLinks();
    });
  }

  /** 重新计算连线几何（容器从隐藏变为可见、或尺寸变化后调用）。 */
  refresh(): this {
    this.applyView();
    this.renderLinks();
    return this;
  }

  appendTo(parent: HTMLElement): this {
    parent.appendChild(this.root);
    return this;
  }

  destroy(): void {
    this.destroyed = true;
    this.cancelInteraction();
    window.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("pointerup", this.onPointerUp);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.nodeElements.clear();
    this.portElements.clear();
    this.root.remove();
  }
}

export default NodeGraph;
