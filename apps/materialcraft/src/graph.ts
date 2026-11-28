/**
 * MaterialCraft 节点图画布：节点卡片、端口、连线、平移缩放与编辑手势。
 *
 * 几何全部按模型坐标解析计算（`node.x/y` + 端口序号），不依赖
 * `getBoundingClientRect`，因此在缩放、平移与拖拽过程中连线始终贴合端口。
 * DOM 只在结构变化（切图 / 外部删节点）时整体重建，拖动节点只改一个卡片的
 * left/top 并以 rAF 节流重绘连线；`setThumbnails` 只做 drawImage。
 *
 * 交互约定：主入口是 `container`（应用里是 `.mc-graph-panel`），本类在其中
 * 插入 `.mc-graph` 根节点，符合 style.css 的 `.mc-graph-panel > .mc-graph` 规则。
 */
import {
  MATERIAL_CHANNELS,
  canConnect,
  categoryColor,
  connect as connectLink,
  createNode,
  incomingLink,
  nodeById,
  nodeDef,
  removeNode,
  uniqueTitle
} from "./project";
import type { GraphLink, GraphNode, MaterialChannel, MaterialGraph, NodeKind } from "./project";
import "./graph.css";

/* ------------------------------------------------------------------ 公开类型 */

export type GraphTool = "select" | "pan" | "zoom";
export type GraphChangeReason = "move" | "connect" | "disconnect" | "delete" | "add" | "duplicate" | "title";

export interface GraphViewCallbacks {
  onSelect(nodeId: string | null): void;
  onGraphChange(reason: GraphChangeReason): void;
  onNodeContextMenu(nodeId: string, clientX: number, clientY: number): void;
  onLinkContextMenu(linkId: string, clientX: number, clientY: number): void;
  onCanvasContextMenu(clientX: number, clientY: number, graphX: number, graphY: number): void;
  onNodeDoubleClick(nodeId: string): void;
  onRequestNodeSearch(clientX: number, clientY: number, graphX: number, graphY: number): void;
  onZoomChange(zoom: number): void;
}

/* ------------------------------------------------------------------ 几何常量 */

const NODE_W = 132;
const HEAD_H = 22;
const THUMB = 92;
const CAPTION_H = 16;
const NODE_PAD_BOTTOM = 4;
const NODE_H = HEAD_H + THUMB + CAPTION_H + NODE_PAD_BOTTOM;

const OUTPUT_W = 170;
const OUTPUT_H = 240;
const OUTPUT_HEAD_H = 24;
const OUTPUT_PAD = 6;
const OUTPUT_ROW_H = (OUTPUT_H - OUTPUT_HEAD_H - OUTPUT_PAD * 2) / MATERIAL_CHANNELS.length;

const COMMENT_W = 220;
const COMMENT_H = 140;
const REROUTE_SIZE = 30;

/** 端口在缩略图区域内至少间隔 16px。 */
const MIN_PORT_GAP = 16;
const MIN_ZOOM = 0.25;
const MAX_ZOOM = 2.5;
const MAX_FRAME_ZOOM = 1.15;
const FRAME_PADDING = 28;
const SVG_NS = "http://www.w3.org/2000/svg";

type PortDirection = "input" | "output";

interface NodeSize {
  width: number;
  height: number;
}

interface NodeView {
  node: GraphNode;
  el: HTMLDivElement;
  titleEl: HTMLElement | null;
  captionEl: HTMLElement | null;
  ctx: CanvasRenderingContext2D | null;
  thumbEmpty: HTMLElement | null;
  commentEl: HTMLElement | null;
  channelRows: ChannelRow[];
  portEls: HTMLElement[];
}

interface ChannelRow {
  el: HTMLElement;
  valueEl: HTMLElement;
  channel: MaterialChannel;
}

interface WireElements {
  visible: SVGPathElement;
  hit: SVGPathElement;
}

interface PanDrag {
  kind: "pan";
  pointerId: number;
  startClientX: number;
  startClientY: number;
  startPanX: number;
  startPanY: number;
  moved: boolean;
  deselectOnClick: boolean;
}

interface NodeDrag {
  kind: "node";
  pointerId: number;
  nodeId: string;
  startClientX: number;
  startClientY: number;
  startX: number;
  startY: number;
  grabX: number;
  grabY: number;
  moved: boolean;
}

interface ZoomDrag {
  kind: "zoom";
  pointerId: number;
  startClientY: number;
  startZoom: number;
}

interface ConnectDrag {
  kind: "connect";
  pointerId: number;
  nodeId: string;
  portId: string;
  direction: PortDirection;
}

type DragState = PanDrag | NodeDrag | ZoomDrag | ConnectDrag;

interface PortInfo {
  nodeId: string;
  portId: string;
  direction: PortDirection;
}

interface GraphPoint {
  x: number;
  y: number;
}

/* ------------------------------------------------------------------ 小工具 */

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function snapTo(value: number, step: number): number {
  return Math.round(value / step) * step;
}

function mk<K extends keyof HTMLElementTagNameMap>(tag: K, className: string): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  return element;
}

function nodeSize(kind: NodeKind): NodeSize {
  if (kind === "output") return { width: OUTPUT_W, height: OUTPUT_H };
  if (kind === "comment") return { width: COMMENT_W, height: COMMENT_H };
  if (kind === "reroute") return { width: REROUTE_SIZE, height: REROUTE_SIZE };
  return { width: NODE_W, height: NODE_H };
}

/** 在一条竖直带内均匀分布 count 个端口，并保证最小间距。 */
function portBand(count: number, top: number, height: number): number[] {
  if (count <= 0) return [];
  const gap = Math.max(MIN_PORT_GAP, height / (count + 1));
  const total = gap * (count - 1);
  const start = top + (height - total) / 2;
  const result: number[] = [];
  for (let index = 0; index < count; index += 1) result.push(start + index * gap);
  return result;
}

/** 端口中心相对节点左上角的高度。 */
function portTop(kind: NodeKind, direction: PortDirection, index: number, count: number): number {
  if (kind === "output") {
    if (direction === "output") return OUTPUT_HEAD_H / 2;
    return OUTPUT_HEAD_H + OUTPUT_PAD + OUTPUT_ROW_H * (index + 0.5);
  }
  if (kind === "reroute") return REROUTE_SIZE / 2;
  if (kind === "comment") return HEAD_H + THUMB / 2;
  const band = portBand(count, HEAD_H, THUMB);
  return band[index] ?? HEAD_H + THUMB / 2;
}

function bezierPath(x1: number, y1: number, x2: number, y2: number): string {
  const handle = Math.max(44, Math.abs(x2 - x1) * 0.5);
  return `M ${round2(x1)} ${round2(y1)} C ${round2(x1 + handle)} ${round2(y1)}, ${round2(x2 - handle)} ${round2(
    y2
  )}, ${round2(x2)} ${round2(y2)}`;
}

function formatFallback(value: number | string): string {
  if (typeof value === "number") return Number.isInteger(value) ? String(value) : value.toFixed(2);
  return value;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest("[contenteditable='true']"));
}

function emptyGraph(): MaterialGraph {
  return {
    id: "empty",
    name: "",
    width: 1024,
    height: 1024,
    outputFormat: "16",
    seed: 0,
    meta: { category: "", description: "", author: "", tags: "" },
    nodes: [],
    links: [],
    template: "empty"
  };
}

function commentText(node: GraphNode): string {
  const text = node.params.text;
  return typeof text === "string" ? text : "";
}

/* ------------------------------------------------------------------ GraphView */

export class GraphView {
  private readonly root: HTMLDivElement;
  private readonly callbacks: GraphViewCallbacks;
  private readonly listeners = new AbortController();

  private readonly worldEl: HTMLDivElement;
  private readonly wiresEl: SVGSVGElement;
  private readonly nodesEl: HTMLDivElement;
  private readonly zoomEl: HTMLElement;
  private readonly tempWire: SVGPathElement;

  private graph: MaterialGraph = emptyGraph();
  private views = new Map<string, NodeView>();
  private wireCache = new Map<string, WireElements>();
  private thumbnails = new Map<string, HTMLCanvasElement>();

  private selectedId: string | null = null;
  private selectedLinkId: string | null = null;
  private info = { size: 1024, outputFormat: "16" };

  private tool: GraphTool = "select";
  private zoom = 1;
  private panX = 0;
  private panY = 0;

  private drag: DragState | null = null;
  private tracking: AbortController | null = null;
  private connectionTarget: HTMLElement | null = null;
  private connectionSource: HTMLElement | null = null;
  private flashPort: HTMLElement | null = null;
  private invalidTimer = 0;
  private wireRaf = 0;
  private frameRaf = 0;
  private pendingFrame: number | null = null;
  private destroyed = false;

  private pointerInside = false;
  private lastPointer: { clientX: number; clientY: number } | null = null;
  private spaceDown = false;
  private spacePanUsed = false;

  constructor(container: HTMLElement, callbacks: GraphViewCallbacks) {
    this.callbacks = callbacks;

    this.root = document.createElement("div");
    this.root.className = "mc-graph mc-graph--tool-select";
    this.root.tabIndex = 0;
    this.root.setAttribute("aria-label", "Material graph");
    this.root.innerHTML = `
      <div class="mc-graph__grid" aria-hidden="true"></div>
      <div class="mc-graph__world">
        <svg class="mc-graph__wires" width="1" height="1" aria-hidden="true"></svg>
        <div class="mc-graph__nodes"></div>
      </div>
      <div class="mc-graph__hint" aria-hidden="true">Space: add node · Wheel: zoom · Drag empty: pan</div>
      <div class="mc-graph__zoom" aria-hidden="true">100%</div>`;
    container.append(this.root);

    this.worldEl = this.query<HTMLDivElement>(".mc-graph__world");
    this.wiresEl = this.query<SVGSVGElement>(".mc-graph__wires");
    this.nodesEl = this.query<HTMLDivElement>(".mc-graph__nodes");
    this.zoomEl = this.query<HTMLElement>(".mc-graph__zoom");

    this.tempWire = document.createElementNS(SVG_NS, "path");
    this.tempWire.setAttribute("class", "mc-wire mc-wire--temp");
    this.tempWire.style.display = "none";
    this.wiresEl.append(this.tempWire);

    this.bindEvents();
    this.applyView();
  }

  /* ---------------------------------------------------------------- 模型 */

  setGraph(graph: MaterialGraph): void {
    this.cancelInteraction();
    this.graph = graph;
    this.selectedLinkId = null;
    this.selectedId = this.selectedId && graph.nodes.some(node => node.id === this.selectedId) ? this.selectedId : null;

    this.views.clear();
    this.wireCache.clear();
    this.wiresEl.innerHTML = "";
    this.wiresEl.append(this.tempWire);
    this.rebuildNodes();
    this.syncWires();
    this.syncSelectionClasses();
    this.frameAll();
  }

  getGraph(): MaterialGraph {
    return this.graph;
  }

  setInfo(info: { size: number; outputFormat: string }): void {
    this.info = { ...info };
    for (const view of this.views.values()) {
      if (view.captionEl) view.captionEl.textContent = this.captionText();
    }
  }

  setThumbnails(previews: Map<string, HTMLCanvasElement>): void {
    this.thumbnails = previews;
    for (const view of this.views.values()) this.drawThumbnail(view);
  }

  setSelected(nodeId: string | null): void {
    if (nodeId === null) {
      this.selectedId = null;
      this.selectedLinkId = null;
      this.syncSelectionClasses();
      return;
    }
    if (!this.views.has(nodeId)) return;
    this.selectedId = nodeId;
    this.selectedLinkId = null;
    this.syncSelectionClasses();
  }

  getSelected(): string | null {
    return this.selectedId;
  }

  /* ---------------------------------------------------------------- 视图设置 */

  setTool(tool: GraphTool): void {
    this.tool = tool;
    this.cancelInteraction();
    this.root.classList.remove("mc-graph--tool-select", "mc-graph--tool-pan", "mc-graph--tool-zoom");
    this.root.classList.add(`mc-graph--tool-${tool}`);
  }

  setGridVisible(visible: boolean): void {
    this.root.classList.toggle("mc-graph--no-grid", !visible);
  }

  /* ---------------------------------------------------------------- 增删节点 */

  addNodeAtCenter(kind: NodeKind): GraphNode {
    const size = nodeSize(kind);
    const center = this.getCanvasCenterInGraph();
    return this.addNodeAt(kind, center.x - size.width / 2, center.y - size.height / 2);
  }

  addNodeAt(kind: NodeKind, graphX: number, graphY: number): GraphNode {
    const node = createNode(kind, graphX, graphY);
    node.title = uniqueTitle(this.graph, node.title);
    this.graph.nodes.push(node);
    this.createNodeView(node);
    this.selectNode(node.id, true);
    this.syncWires();
    this.callbacks.onGraphChange("add");
    return node;
  }

  /** 粘贴等由 main 负责创建节点的入口：不发送 onGraphChange（由调用方提交历史）。 */
  addExistingNode(node: GraphNode): void {
    const index = this.graph.nodes.findIndex(item => item.id === node.id);
    if (index >= 0) this.graph.nodes[index] = node;
    else this.graph.nodes.push(node);

    const existing = this.views.get(node.id);
    if (existing) {
      existing.node = node;
      this.applyNodePosition(existing);
      this.syncNodeChrome(existing);
    } else {
      this.createNodeView(node);
    }
    this.selectNode(node.id, true);
    this.syncWires();
  }

  deleteSelected(): void {
    if (this.selectedLinkId) {
      this.disconnectLink(this.selectedLinkId);
      return;
    }
    if (this.selectedId) this.removeNodeById(this.selectedId);
  }

  duplicateSelected(): void {
    const source = this.selectedId ? nodeById(this.graph, this.selectedId) : undefined;
    if (!source) return;
    const copy = createNode(source.kind, source.x + 24, source.y + 24, { ...source.params });
    copy.title = uniqueTitle(this.graph, source.title.replace(/\s+\d+$/, "").trim() || nodeDef(source.kind).title);
    this.graph.nodes.push(copy);
    this.createNodeView(copy);
    this.selectNode(copy.id, true);
    this.syncWires();
    this.callbacks.onGraphChange("duplicate");
  }

  removeNodeById(nodeId: string): void {
    if (!nodeById(this.graph, nodeId)) return;
    removeNode(this.graph, nodeId);
    const view = this.views.get(nodeId);
    if (view) {
      view.el.remove();
      this.views.delete(nodeId);
    }
    let selectionChanged = false;
    if (this.selectedId === nodeId) {
      this.selectedId = null;
      selectionChanged = true;
    }
    if (this.selectedLinkId && !this.graph.links.some(link => link.id === this.selectedLinkId)) {
      this.selectedLinkId = null;
    }
    this.syncSelectionClasses();
    this.syncWires();
    if (selectionChanged) this.callbacks.onSelect(null);
    this.callbacks.onGraphChange("delete");
  }

  disconnectLink(linkId: string): void {
    const before = this.graph.links.length;
    this.graph.links = this.graph.links.filter(link => link.id !== linkId);
    if (this.graph.links.length === before) return;
    if (this.selectedLinkId === linkId) this.selectedLinkId = null;
    this.syncSelectionClasses();
    this.syncWires();
    this.callbacks.onGraphChange("disconnect");
  }

  /* ---------------------------------------------------------------- 编辑 */

  updateNode(nodeId: string, patch: Partial<Pick<GraphNode, "title" | "params" | "x" | "y">>): void {
    const view = this.views.get(nodeId);
    const node = nodeById(this.graph, nodeId);
    if (!view || !node) return;
    if (patch.params) node.params = { ...node.params, ...patch.params };
    if (patch.title !== undefined) node.title = patch.title;
    if (patch.x !== undefined) node.x = patch.x;
    if (patch.y !== undefined) node.y = patch.y;
    this.applyNodePosition(view);
    this.syncNodeChrome(view);
    this.syncWires();
  }

  /** 只刷新标题 DOM；不发送 onGraphChange（属性面板自己提交历史）。 */
  setNodeTitle(nodeId: string, title: string): void {
    const node = nodeById(this.graph, nodeId);
    if (!node) return;
    node.title = title;
    const view = this.views.get(nodeId);
    if (view) this.syncNodeChrome(view);
    this.syncChannelRows();
  }

  connectNodes(from: string, fromPort: string, to: string, toPort: string): boolean {
    if (!canConnect(this.graph, from, fromPort, to, toPort)) return false;
    const link = connectLink(this.graph, from, fromPort, to, toPort);
    if (!link) return false;
    this.syncWires();
    this.syncSelectionClasses();
    this.callbacks.onGraphChange("connect");
    return true;
  }

  /* ---------------------------------------------------------------- 视图控制 */

  frameAll(padding = FRAME_PADDING): void {
    const width = this.root.clientWidth;
    const height = this.root.clientHeight;
    if (width < 8 || height < 8) {
      this.pendingFrame = padding;
      this.scheduleFrameRetry();
      return;
    }

    if (!this.graph.nodes.length) {
      const changed = Math.abs(this.zoom - 1) > 0.0001;
      this.zoom = 1;
      this.panX = padding;
      this.panY = padding;
      this.applyView();
      if (changed) this.callbacks.onZoomChange(this.zoom);
      return;
    }

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const node of this.graph.nodes) {
      const size = nodeSize(node.kind);
      minX = Math.min(minX, node.x);
      minY = Math.min(minY, node.y);
      maxX = Math.max(maxX, node.x + size.width);
      maxY = Math.max(maxY, node.y + size.height);
    }

    const boxWidth = Math.max(1, maxX - minX);
    const boxHeight = Math.max(1, maxY - minY);
    const scale = clamp(
      Math.min((width - padding * 2) / boxWidth, (height - padding * 2) / boxHeight),
      MIN_ZOOM,
      MAX_FRAME_ZOOM
    );
    const changed = Math.abs(this.zoom - scale) > 0.0001;
    this.zoom = scale;
    this.panX = (width - boxWidth * scale) / 2 - minX * scale;
    this.panY = (height - boxHeight * scale) / 2 - minY * scale;
    this.applyView();
    if (changed) this.callbacks.onZoomChange(this.zoom);
  }

  centerOn(nodeId: string): void {
    const view = this.views.get(nodeId);
    if (!view) return;
    const size = nodeSize(view.node.kind);
    const width = this.root.clientWidth;
    const height = this.root.clientHeight;
    this.panX = width / 2 - (view.node.x + size.width / 2) * this.zoom;
    this.panY = height / 2 - (view.node.y + size.height / 2) * this.zoom;
    this.applyView();
  }

  setZoom(zoom: number, anchor?: { x: number; y: number }): void {
    const next = clamp(zoom, MIN_ZOOM, MAX_ZOOM);
    if (Math.abs(next - this.zoom) < 0.0001) return;
    const rect = this.root.getBoundingClientRect();
    const anchorX = anchor ? anchor.x : rect.width / 2;
    const anchorY = anchor ? anchor.y : rect.height / 2;
    const graphX = (anchorX - this.panX) / this.zoom;
    const graphY = (anchorY - this.panY) / this.zoom;
    this.zoom = next;
    this.panX = anchorX - graphX * next;
    this.panY = anchorY - graphY * next;
    this.applyView();
    this.callbacks.onZoomChange(this.zoom);
  }

  zoomBy(factor: number): void {
    this.setZoom(this.zoom * factor);
  }

  getZoom(): number {
    return this.zoom;
  }

  screenToGraph(clientX: number, clientY: number): GraphPoint {
    const rect = this.root.getBoundingClientRect();
    return {
      x: (clientX - rect.left - this.panX) / this.zoom,
      y: (clientY - rect.top - this.panY) / this.zoom
    };
  }

  getCanvasCenterInGraph(): GraphPoint {
    const width = this.root.clientWidth;
    const height = this.root.clientHeight;
    return {
      x: (width / 2 - this.panX) / this.zoom,
      y: (height / 2 - this.panY) / this.zoom
    };
  }

  refresh(): void {
    const structural =
      this.graph.nodes.length !== this.views.size || this.graph.nodes.some(node => !this.views.has(node.id));
    if (structural) {
      this.rebuildNodes();
    } else {
      for (const view of this.views.values()) {
        this.applyNodePosition(view);
        this.syncNodeChrome(view);
      }
    }
    if (this.selectedId && !this.views.has(this.selectedId)) {
      this.selectedId = null;
      this.callbacks.onSelect(null);
    }
    this.syncSelectionClasses();
    this.syncWires();
  }

  focusGraph(): void {
    this.root.focus({ preventScroll: true });
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.cancelInteraction();
    this.cancelInvalidFlash();
    this.listeners.abort();
    this.endTracking();
    if (this.wireRaf) window.cancelAnimationFrame(this.wireRaf);
    if (this.frameRaf) window.cancelAnimationFrame(this.frameRaf);
    this.wireRaf = 0;
    this.frameRaf = 0;
    this.views.clear();
    this.wireCache.clear();
    this.root.remove();
  }

  /* ---------------------------------------------------------------- 事件绑定 */

  private query<T extends Element>(selector: string): T {
    const element = this.root.querySelector<T>(selector);
    if (!element) throw new Error(`GraphView: missing ${selector}`);
    return element;
  }

  private bindEvents(): void {
    const signal = this.listeners.signal;
    this.root.addEventListener("pointerdown", this.handlePointerDown, { signal });
    this.root.addEventListener("pointermove", this.handlePointerMove, { signal });
    this.root.addEventListener("pointerenter", this.handlePointerEnter, { signal });
    this.root.addEventListener("pointerleave", this.handlePointerLeave, { signal });
    this.root.addEventListener("wheel", this.handleWheel, { signal, passive: false });
    this.root.addEventListener("dblclick", this.handleDoubleClick, { signal });
    this.root.addEventListener("contextmenu", this.handleContextMenu, { signal });
    this.root.addEventListener("keydown", this.handleKeyDown, { signal });
    window.addEventListener("keydown", this.handleWindowKeyDown, { signal });
    window.addEventListener("keyup", this.handleWindowKeyUp, { signal });
    window.addEventListener("blur", this.handleWindowBlur, { signal });
  }

  private handlePointerEnter = (event: PointerEvent): void => {
    this.pointerInside = true;
    this.lastPointer = { clientX: event.clientX, clientY: event.clientY };
  };

  private handlePointerLeave = (): void => {
    this.pointerInside = false;
  };

  private handlePointerMove = (event: PointerEvent): void => {
    this.lastPointer = { clientX: event.clientX, clientY: event.clientY };
    this.pointerInside = true;
  };

  private handlePointerDown = (event: PointerEvent): void => {
    this.root.focus({ preventScroll: true });
    this.pointerInside = true;
    this.lastPointer = { clientX: event.clientX, clientY: event.clientY };

    if (event.button === 1) {
      // 阻止 Linux/Windows 浏览器的中键自动滚动。
      event.preventDefault();
    }
    if (event.button === 2) return;

    const target = event.target instanceof Element ? event.target : null;
    const wantsPan = event.button === 1 || (event.button === 0 && (this.spaceDown || this.tool === "pan"));
    if (wantsPan) {
      this.startPan(event, false);
      return;
    }
    if (event.button !== 0) return;
    if (this.tool === "zoom") {
      this.startZoomDrag(event);
      return;
    }

    const portEl = target?.closest<HTMLElement>(".mc-node__port") ?? null;
    if (portEl) {
      const nodeId = portEl.dataset.node;
      const portId = portEl.dataset.port;
      const direction = portEl.dataset.kind;
      if (nodeId && portId && (direction === "input" || direction === "output")) {
        this.startConnect(event, nodeId, portId, direction);
      }
      return;
    }

    const channelEl = target?.closest<HTMLElement>(".mc-node__channel");
    if (channelEl) {
      const nodeId = channelEl.closest<HTMLElement>(".mc-node")?.dataset.nodeId;
      if (nodeId) this.selectNode(nodeId, true);
      return;
    }

    const nodeEl = target?.closest<HTMLElement>(".mc-node");
    const nodeId = nodeEl?.dataset.nodeId;
    if (nodeId) {
      this.selectNode(nodeId, true);
      this.startNodeDrag(event, nodeId);
      return;
    }

    const wireEl = target?.closest(".mc-wire-hit");
    if (wireEl) {
      const linkId = wireEl.getAttribute("data-link-id");
      if (linkId) this.selectLink(linkId, true);
      return;
    }

    this.startPan(event, this.tool === "select");
  };

  private handleWheel = (event: WheelEvent): void => {
    event.preventDefault();
    if (this.drag) return;
    const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaMode === 2 ? event.deltaY * 100 : event.deltaY;
    if (!delta) return;
    const rect = this.root.getBoundingClientRect();
    const factor = Math.exp(-delta * (event.ctrlKey ? 0.005 : 0.0015));
    this.setZoom(this.zoom * factor, { x: event.clientX - rect.left, y: event.clientY - rect.top });
  };

  private handleDoubleClick = (event: MouseEvent): void => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target || target.closest(".mc-node__port")) return;
    const nodeEl = target.closest<HTMLElement>(".mc-node");
    const nodeId = nodeEl?.dataset.nodeId;
    if (nodeId) {
      if (!target.closest(".mc-node__channel")) this.callbacks.onNodeDoubleClick(nodeId);
      return;
    }
    this.frameAll();
  };

  private handleContextMenu = (event: MouseEvent): void => {
    event.preventDefault();
    const target = event.target instanceof Element ? event.target : null;
    const nodeId = target?.closest<HTMLElement>(".mc-node")?.dataset.nodeId;
    if (nodeId) {
      this.selectNode(nodeId, true);
      this.callbacks.onNodeContextMenu(nodeId, event.clientX, event.clientY);
      return;
    }
    const linkId = target?.closest(".mc-wire-hit")?.getAttribute("data-link-id");
    if (linkId) {
      this.selectLink(linkId, true);
      this.callbacks.onLinkContextMenu(linkId, event.clientX, event.clientY);
      return;
    }
    const point = this.screenToGraph(event.clientX, event.clientY);
    this.callbacks.onCanvasContextMenu(event.clientX, event.clientY, point.x, point.y);
  };

  private handleKeyDown = (event: KeyboardEvent): void => {
    if (isEditableTarget(event.target)) return;
    if (event.key === "Escape") {
      if (this.drag) {
        event.preventDefault();
        this.cancelInteraction();
      }
      return;
    }
    if (this.drag) return;
    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      this.deleteSelected();
      return;
    }
    if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "d") {
      event.preventDefault();
      this.duplicateSelected();
    }
  };

  private handleWindowKeyDown = (event: KeyboardEvent): void => {
    if (event.code !== "Space" || event.repeat) return;
    if (isEditableTarget(event.target)) return;
    if (!this.shouldHandleSpace()) return;
    event.preventDefault();
    this.spaceDown = true;
    this.spacePanUsed = false;
  };

  private handleWindowKeyUp = (event: KeyboardEvent): void => {
    if (event.code !== "Space") return;
    const search =
      this.spaceDown &&
      !this.spacePanUsed &&
      !isEditableTarget(event.target) &&
      (this.isFocusWithin() || this.pointerInside);
    this.spaceDown = false;
    this.spacePanUsed = false;
    if (!search) return;
    event.preventDefault();
    const point = this.requestPoint();
    this.callbacks.onRequestNodeSearch(point.clientX, point.clientY, point.graphX, point.graphY);
  };

  private handleWindowBlur = (): void => {
    this.spaceDown = false;
    this.spacePanUsed = false;
    if (this.drag) this.cancelInteraction();
  };

  private shouldHandleSpace(): boolean {
    if (this.isFocusWithin()) return true;
    if (!this.pointerInside) return false;
    const active = document.activeElement;
    if (!(active instanceof HTMLElement) || active === document.body) return true;
    return active.tagName !== "BUTTON" && active.tagName !== "A" && active.tagName !== "SELECT";
  }

  private isFocusWithin(): boolean {
    const active = document.activeElement;
    return active instanceof Node && this.root.contains(active);
  }

  private requestPoint(): { clientX: number; clientY: number; graphX: number; graphY: number } {
    const rect = this.root.getBoundingClientRect();
    const clientX = this.lastPointer ? this.lastPointer.clientX : rect.left + rect.width / 2;
    const clientY = this.lastPointer ? this.lastPointer.clientY : rect.top + rect.height / 2;
    const point = this.screenToGraph(clientX, clientY);
    return { clientX, clientY, graphX: point.x, graphY: point.y };
  }

  /* ---------------------------------------------------------------- 拖拽状态机 */

  private startPan(event: PointerEvent, deselectOnClick: boolean): void {
    this.cancelInteraction();
    this.drag = {
      kind: "pan",
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startPanX: this.panX,
      startPanY: this.panY,
      moved: false,
      deselectOnClick
    };
    if (this.spaceDown) this.spacePanUsed = true;
    this.root.classList.add("mc-graph--panning");
    this.trackPointer();
  }

  private startNodeDrag(event: PointerEvent, nodeId: string): void {
    const view = this.views.get(nodeId);
    if (!view) return;
    this.cancelInteraction();
    const start = this.screenToGraph(event.clientX, event.clientY);
    this.drag = {
      kind: "node",
      pointerId: event.pointerId,
      nodeId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startX: view.node.x,
      startY: view.node.y,
      grabX: start.x,
      grabY: start.y,
      moved: false
    };
    view.el.classList.add("mc-node--dragging");
    this.trackPointer();
  }

  private startZoomDrag(event: PointerEvent): void {
    this.cancelInteraction();
    this.drag = {
      kind: "zoom",
      pointerId: event.pointerId,
      startClientY: event.clientY,
      startZoom: this.zoom
    };
    this.trackPointer();
  }

  private startConnect(event: PointerEvent, nodeId: string, portId: string, direction: PortDirection): void {
    this.cancelInteraction();
    const sourceEl = this.findPortEl(nodeId, direction, portId);
    if (!sourceEl) return;
    this.connectionSource = sourceEl;
    sourceEl.classList.add("is-active");
    this.drag = { kind: "connect", pointerId: event.pointerId, nodeId, portId, direction };
    this.root.classList.add("mc-graph--connecting");
    const anchor = this.portAnchorFor(nodeId, direction, portId);
    if (anchor) {
      const point = this.screenToGraph(event.clientX, event.clientY);
      this.showTempWire(
        direction === "output"
          ? bezierPath(anchor.x, anchor.y, point.x, point.y)
          : bezierPath(point.x, point.y, anchor.x, anchor.y)
      );
    }
    this.trackPointer();
  }

  private trackPointer(): void {
    this.endTracking();
    const controller = new AbortController();
    this.tracking = controller;
    const options: AddEventListenerOptions = { signal: controller.signal };
    window.addEventListener("pointermove", this.handleDragMove, options);
    window.addEventListener("pointerup", this.handleDragEnd, options);
    window.addEventListener("pointercancel", this.handlePointerCancel, options);
  }

  private endTracking(): void {
    if (!this.tracking) return;
    this.tracking.abort();
    this.tracking = null;
  }

  private handleDragMove = (event: PointerEvent): void => {
    const drag = this.drag;
    if (!drag) return;
    this.lastPointer = { clientX: event.clientX, clientY: event.clientY };

    if (drag.kind === "pan") {
      const dx = event.clientX - drag.startClientX;
      const dy = event.clientY - drag.startClientY;
      if (Math.hypot(dx, dy) > 2) drag.moved = true;
      this.panX = drag.startPanX + dx;
      this.panY = drag.startPanY + dy;
      this.applyView();
      return;
    }

    if (drag.kind === "node") {
      const view = this.views.get(drag.nodeId);
      if (!view) return;
      const point = this.screenToGraph(event.clientX, event.clientY);
      let x = drag.startX + (point.x - drag.grabX);
      let y = drag.startY + (point.y - drag.grabY);
      if (event.shiftKey) {
        x = round2(x);
        y = round2(y);
      } else {
        x = snapTo(x, 4);
        y = snapTo(y, 4);
      }
      view.node.x = x;
      view.node.y = y;
      this.applyNodePosition(view);
      if (Math.hypot(event.clientX - drag.startClientX, event.clientY - drag.startClientY) > 3) {
        drag.moved = true;
      }
      this.scheduleWires();
      return;
    }

    if (drag.kind === "zoom") {
      const factor = Math.exp((drag.startClientY - event.clientY) * 0.006);
      const rect = this.root.getBoundingClientRect();
      this.setZoom(drag.startZoom * factor, { x: event.clientX - rect.left, y: event.clientY - rect.top });
      return;
    }

    const point = this.screenToGraph(event.clientX, event.clientY);
    const targetEl = this.portElementAt(event.clientX, event.clientY);
    let endpointX = point.x;
    let endpointY = point.y;
    if (targetEl) {
      const validity = this.connectionValidity(targetEl, drag);
      const anchor = this.portAnchor(targetEl);
      if (anchor) {
        endpointX = anchor.x;
        endpointY = anchor.y;
      }
      this.setConnectionTarget(targetEl, validity);
    } else {
      this.setConnectionTarget(null, false);
    }
    const source = this.portAnchorFor(drag.nodeId, drag.direction, drag.portId);
    if (!source) return;
    this.showTempWire(
      drag.direction === "output"
        ? bezierPath(source.x, source.y, endpointX, endpointY)
        : bezierPath(endpointX, endpointY, source.x, source.y)
    );
  };

  private handleDragEnd = (event: PointerEvent): void => {
    const drag = this.drag;
    if (!drag) return;
    this.endTracking();
    this.drag = null;

    if (drag.kind === "pan") {
      this.root.classList.remove("mc-graph--panning");
      if (!drag.moved && drag.deselectOnClick) this.clearSelection(true);
      return;
    }

    if (drag.kind === "node") {
      this.views.get(drag.nodeId)?.el.classList.remove("mc-node--dragging");
      this.syncWires();
      if (drag.moved) this.callbacks.onGraphChange("move");
      return;
    }

    if (drag.kind === "zoom") return;

    const targetEl = this.portElementAt(event.clientX, event.clientY);
    let connected = false;
    let invalid = false;
    if (targetEl) {
      const info = this.portInfo(targetEl);
      if (info) {
        if (drag.direction === "output" && info.direction === "input") {
          connected = this.connectNodes(drag.nodeId, drag.portId, info.nodeId, info.portId);
        } else if (drag.direction === "input" && info.direction === "output") {
          connected = this.connectNodes(info.nodeId, info.portId, drag.nodeId, drag.portId);
        }
        invalid = !connected && !(info.nodeId === drag.nodeId && info.portId === drag.portId);
      }
    }

    const sourceEl = this.connectionSource;
    this.clearConnectionHighlight();
    this.root.classList.remove("mc-graph--connecting");
    if (connected) this.hideTempWire();
    else if (invalid) this.flashInvalid(sourceEl);
    else this.hideTempWire();
  };

  private handlePointerCancel = (): void => {
    this.cancelInteraction();
  };

  private cancelInteraction(): void {
    const drag = this.drag;
    this.drag = null;
    this.endTracking();
    if (drag) {
      if (drag.kind === "node") {
        const view = this.views.get(drag.nodeId);
        if (view) {
          view.node.x = drag.startX;
          view.node.y = drag.startY;
          this.applyNodePosition(view);
          view.el.classList.remove("mc-node--dragging");
        }
        this.syncWires();
      }
      this.root.classList.remove("mc-graph--panning");
    }
    this.root.classList.remove("mc-graph--connecting");
    this.clearConnectionHighlight();
    this.cancelInvalidFlash();
    this.hideTempWire();
  }

  /* ---------------------------------------------------------------- 连线拖拽 */

  private portInfo(element: HTMLElement): PortInfo | null {
    const nodeId = element.dataset.node;
    const portId = element.dataset.port;
    const direction = element.dataset.kind;
    if (!nodeId || !portId || (direction !== "input" && direction !== "output")) return null;
    return { nodeId, portId, direction };
  }

  private findPortEl(nodeId: string, direction: PortDirection, portId: string): HTMLElement | null {
    const view = this.views.get(nodeId);
    if (!view) return null;
    for (const portEl of view.portEls) {
      if (portEl.dataset.kind === direction && portEl.dataset.port === portId) return portEl;
    }
    return null;
  }

  private portElementAt(clientX: number, clientY: number): HTMLElement | null {
    const element = document.elementFromPoint(clientX, clientY);
    if (!(element instanceof Element) || !this.root.contains(element)) return null;
    return element.closest<HTMLElement>(".mc-node__port");
  }

  private portAnchor(element: HTMLElement): GraphPoint | null {
    const info = this.portInfo(element);
    return info ? this.portAnchorFor(info.nodeId, info.direction, info.portId) : null;
  }

  private portAnchorFor(nodeId: string, direction: PortDirection, portId: string): GraphPoint | null {
    const view = this.views.get(nodeId);
    if (!view) return null;
    const def = nodeDef(view.node.kind);
    const ports = direction === "input" ? def.inputs : def.outputs;
    const index = ports.findIndex(port => port.id === portId);
    if (index < 0) return null;
    return this.portPointFor(view.node, direction, index);
  }

  private portPointFor(node: GraphNode, direction: PortDirection, index: number): GraphPoint {
    const size = nodeSize(node.kind);
    const def = nodeDef(node.kind);
    const count = direction === "input" ? def.inputs.length : def.outputs.length;
    return {
      x: node.x + (direction === "output" ? size.width : 0),
      y: node.y + portTop(node.kind, direction, index, count)
    };
  }

  private connectionValidity(target: HTMLElement, drag: ConnectDrag): boolean {
    const info = this.portInfo(target);
    if (!info) return false;
    if (info.nodeId === drag.nodeId && info.portId === drag.portId) return false;
    if (drag.direction === "output" && info.direction === "input") {
      return canConnect(this.graph, drag.nodeId, drag.portId, info.nodeId, info.portId);
    }
    if (drag.direction === "input" && info.direction === "output") {
      return canConnect(this.graph, info.nodeId, info.portId, drag.nodeId, drag.portId);
    }
    return false;
  }

  private setConnectionTarget(element: HTMLElement | null, valid: boolean): void {
    if (this.connectionTarget && this.connectionTarget !== element) {
      this.connectionTarget.classList.remove("is-valid", "is-invalid");
    }
    this.connectionTarget = element;
    if (!element) return;
    element.classList.toggle("is-valid", valid);
    element.classList.toggle("is-invalid", !valid);
  }

  private clearConnectionHighlight(): void {
    if (this.connectionTarget) {
      this.connectionTarget.classList.remove("is-valid", "is-invalid");
      this.connectionTarget = null;
    }
    if (this.connectionSource) {
      this.connectionSource.classList.remove("is-active");
      this.connectionSource = null;
    }
  }

  private showTempWire(d: string): void {
    this.tempWire.classList.remove("mc-wire--invalid");
    this.tempWire.style.display = "";
    this.tempWire.setAttribute("d", d);
  }

  private hideTempWire(): void {
    this.tempWire.style.display = "none";
    this.tempWire.removeAttribute("d");
    this.tempWire.classList.remove("mc-wire--invalid");
  }

  private flashInvalid(sourceEl: HTMLElement | null): void {
    this.cancelInvalidFlash();
    this.tempWire.classList.add("mc-wire--invalid");
    this.tempWire.style.display = "";
    this.flashPort = sourceEl;
    sourceEl?.classList.add("is-invalid");
    this.invalidTimer = window.setTimeout(() => {
      this.invalidTimer = 0;
      this.tempWire.classList.remove("mc-wire--invalid");
      this.tempWire.style.display = "none";
      if (this.flashPort) {
        this.flashPort.classList.remove("is-invalid");
        this.flashPort = null;
      }
    }, 280);
  }

  private cancelInvalidFlash(): void {
    if (this.invalidTimer) {
      window.clearTimeout(this.invalidTimer);
      this.invalidTimer = 0;
    }
    if (this.flashPort) {
      this.flashPort.classList.remove("is-invalid");
      this.flashPort = null;
    }
    this.tempWire.classList.remove("mc-wire--invalid");
  }

  /* ---------------------------------------------------------------- 选择 */

  private selectNode(nodeId: string, notify: boolean): void {
    const changed = this.selectedId !== nodeId;
    this.selectedId = nodeId;
    this.selectedLinkId = null;
    this.syncSelectionClasses();
    if (notify && changed) this.callbacks.onSelect(nodeId);
  }

  private selectLink(linkId: string, notify: boolean): void {
    const hadNode = this.selectedId !== null;
    this.selectedId = null;
    this.selectedLinkId = linkId;
    this.syncSelectionClasses();
    if (notify && hadNode) this.callbacks.onSelect(null);
  }

  private clearSelection(notify: boolean): void {
    const hadNode = this.selectedId !== null;
    this.selectedId = null;
    this.selectedLinkId = null;
    this.syncSelectionClasses();
    if (notify && hadNode) this.callbacks.onSelect(null);
  }

  private syncSelectionClasses(): void {
    for (const [id, view] of this.views) view.el.classList.toggle("mc-node--selected", id === this.selectedId);
    for (const [id, pair] of this.wireCache) {
      pair.visible.classList.toggle("mc-wire--selected", id === this.selectedLinkId);
    }
  }

  /* ---------------------------------------------------------------- 节点 DOM */

  private rebuildNodes(): void {
    this.views.clear();
    this.nodesEl.innerHTML = "";
    for (const node of this.graph.nodes) this.createNodeView(node);
    this.syncSelectionClasses();
  }

  private createNodeView(node: GraphNode): NodeView {
    const def = nodeDef(node.kind);
    const size = nodeSize(node.kind);
    const el = mk("div", "mc-node");
    if (node.kind === "output") el.classList.add("mc-node--output");
    if (node.kind === "comment") el.classList.add("mc-node--comment");
    if (node.kind === "reroute") el.classList.add("mc-node--reroute");
    el.dataset.nodeId = node.id;
    el.style.width = `${size.width}px`;
    el.style.height = `${size.height}px`;
    el.style.setProperty("--mc-node-accent", categoryColor(def.category));
    el.tabIndex = 0;
    el.setAttribute("role", "button");
    el.title = node.title;
    el.setAttribute("aria-label", `${node.title} node`);
    this.applyNodePositionTo(el, node);

    let titleEl: HTMLElement | null = null;
    let captionEl: HTMLElement | null = null;
    let ctx: CanvasRenderingContext2D | null = null;
    let thumbEmpty: HTMLElement | null = null;
    let commentEl: HTMLElement | null = null;
    const channelRows: ChannelRow[] = [];
    const portEls: HTMLElement[] = [];

    if (node.kind !== "reroute") {
      const head = mk("div", "mc-node__head");
      const dot = mk("span", "mc-node__dot");
      titleEl = mk("span", "mc-node__title");
      titleEl.textContent = node.title;
      head.append(dot, titleEl);
      el.append(head);
    }

    if (node.kind !== "output" && node.kind !== "comment" && node.kind !== "reroute") {
      const thumb = mk("div", "mc-node__thumb");
      const canvas = document.createElement("canvas");
      canvas.width = THUMB;
      canvas.height = THUMB;
      thumbEmpty = mk("div", "mc-node__thumb-empty");
      thumb.append(canvas, thumbEmpty);
      el.append(thumb);
      ctx = canvas.getContext("2d");

      captionEl = mk("div", "mc-node__caption");
      captionEl.textContent = this.captionText();
      el.append(captionEl);
    }

    if (node.kind === "comment") {
      commentEl = mk("div", "mc-node__comment-text");
      commentEl.textContent = commentText(node);
      el.append(commentEl);
    }

    if (node.kind === "output") {
      const channels = mk("div", "mc-node__channels");
      for (const channel of MATERIAL_CHANNELS) {
        const row = mk("div", "mc-node__channel");
        row.dataset.channel = channel.id;
        const label = mk("span", "mc-node__channel-label");
        label.textContent = channel.label;
        const value = mk("span", "mc-node__channel-value");
        row.append(label, value);
        channels.append(row);
        channelRows.push({ el: row, valueEl: value, channel });
      }
      el.append(channels);
    }

    if (def.inputs.length || def.outputs.length) {
      const ports = mk("div", "mc-node__ports");
      const addPort = (port: { id: string; name: string }, direction: PortDirection, index: number): void => {
        const count = direction === "input" ? def.inputs.length : def.outputs.length;
        const y = portTop(node.kind, direction, index, count);
        const portEl = mk("div", "mc-node__port");
        portEl.dataset.node = node.id;
        portEl.dataset.port = port.id;
        portEl.dataset.kind = direction;
        portEl.dataset.index = String(index);
        portEl.style.top = `${round2(y)}px`;
        portEl.style.left = `${direction === "input" ? 0 : size.width}px`;
        portEl.title = `${port.name} (${direction})`;
        const dot = mk("span", "mc-node__port-dot");
        portEl.append(dot);
        if (node.kind !== "output") {
          const name = mk("span", "mc-node__port-name");
          name.textContent = port.name;
          portEl.append(name);
        }
        ports.append(portEl);
        portEls.push(portEl);
      };
      def.inputs.forEach((port, index) => addPort(port, "input", index));
      def.outputs.forEach((port, index) => addPort(port, "output", index));
      el.append(ports);
    }

    const view: NodeView = {
      node,
      el,
      titleEl,
      captionEl,
      ctx,
      thumbEmpty,
      commentEl,
      channelRows,
      portEls
    };
    this.nodesEl.append(el);
    this.views.set(node.id, view);
    this.syncChannelRows(view);
    this.drawThumbnail(view);
    return view;
  }

  private applyNodePosition(view: NodeView): void {
    this.applyNodePositionTo(view.el, view.node);
  }

  private applyNodePositionTo(el: HTMLElement, node: GraphNode): void {
    el.style.left = `${round2(node.x)}px`;
    el.style.top = `${round2(node.y)}px`;
  }

  private syncNodeChrome(view: NodeView): void {
    view.el.title = view.node.title;
    view.el.setAttribute("aria-label", `${view.node.title} node`);
    if (view.titleEl) view.titleEl.textContent = view.node.title;
    if (view.captionEl) view.captionEl.textContent = this.captionText();
    if (view.commentEl) view.commentEl.textContent = commentText(view.node);
    this.syncChannelRows(view);
  }

  private syncChannelRows(view?: NodeView): void {
    if (view) {
      this.syncChannelRowsFor(view);
      return;
    }
    for (const item of this.views.values()) this.syncChannelRowsFor(item);
  }

  private syncChannelRowsFor(view: NodeView): void {
    if (!view.channelRows.length) return;
    for (const row of view.channelRows) {
      const link = incomingLink(this.graph, view.node.id, row.channel.id);
      const source = link ? nodeById(this.graph, link.from) : undefined;
      const fallback = formatFallback(row.channel.fallback);
      row.valueEl.textContent = source ? source.title : fallback;
      row.el.classList.toggle("is-linked", Boolean(source));
      row.el.title = source ? `${row.channel.label} ← ${source.title}` : `${row.channel.label}: ${fallback} (default)`;
    }
  }

  private drawThumbnail(view: NodeView): void {
    if (!view.ctx || !view.thumbEmpty) return;
    const canvas = view.ctx.canvas;
    view.ctx.clearRect(0, 0, canvas.width, canvas.height);
    const source = this.thumbnails.get(view.node.id);
    if (!source || source.width === 0 || source.height === 0) {
      view.thumbEmpty.hidden = false;
      return;
    }
    view.ctx.drawImage(source, 0, 0, source.width, source.height, 0, 0, canvas.width, canvas.height);
    view.thumbEmpty.hidden = true;
  }

  private captionText(): string {
    const format = /^\d+$/.test(this.info.outputFormat) ? `${this.info.outputFormat}b` : this.info.outputFormat;
    return `${this.info.size} × ${this.info.size} · ${format}`;
  }

  /* ---------------------------------------------------------------- 连线 DOM */

  private scheduleWires(): void {
    if (this.wireRaf) return;
    this.wireRaf = window.requestAnimationFrame(() => {
      this.wireRaf = 0;
      if (!this.destroyed) this.syncWires();
    });
  }

  private syncWires(): void {
    const seen = new Set<string>();
    for (const link of this.graph.links) {
      let pair = this.wireCache.get(link.id);
      if (!pair) {
        const visible = document.createElementNS(SVG_NS, "path");
        visible.setAttribute("class", "mc-wire");
        const hit = document.createElementNS(SVG_NS, "path");
        hit.setAttribute("class", "mc-wire-hit");
        hit.setAttribute("aria-hidden", "true");
        hit.setAttribute("data-link-id", link.id);
        this.wiresEl.append(visible, hit);
        pair = { visible, hit };
        this.wireCache.set(link.id, pair);
      }
      const d = this.linkGeometry(link);
      if (!d) {
        pair.visible.style.display = "none";
        pair.hit.style.display = "none";
      } else {
        pair.visible.style.display = "";
        pair.hit.style.display = "";
        if (pair.visible.getAttribute("d") !== d) {
          pair.visible.setAttribute("d", d);
          pair.hit.setAttribute("d", d);
        }
      }
      pair.visible.classList.toggle("mc-wire--selected", link.id === this.selectedLinkId);
      seen.add(link.id);
    }

    for (const [id, pair] of [...this.wireCache]) {
      if (seen.has(id)) continue;
      pair.visible.remove();
      pair.hit.remove();
      this.wireCache.delete(id);
      if (this.selectedLinkId === id) this.selectedLinkId = null;
    }

    // 临时连线始终保持在最上层（同层 SVG 内最后绘制）。
    this.wiresEl.append(this.tempWire);
  }

  private linkGeometry(link: GraphLink): string | null {
    const from = nodeById(this.graph, link.from);
    const to = nodeById(this.graph, link.to);
    if (!from || !to) return null;
    const fromIndex = nodeDef(from.kind).outputs.findIndex(port => port.id === link.fromPort);
    const toIndex = nodeDef(to.kind).inputs.findIndex(port => port.id === link.toPort);
    if (fromIndex < 0 || toIndex < 0) return null;
    const start = this.portPointFor(from, "output", fromIndex);
    const end = this.portPointFor(to, "input", toIndex);
    return bezierPath(start.x, start.y, end.x, end.y);
  }

  /* ---------------------------------------------------------------- 视图变换 */

  private applyView(): void {
    this.worldEl.style.transform = `translate(${round2(this.panX)}px, ${round2(this.panY)}px) scale(${round2(
      this.zoom
    )})`;
    this.root.style.setProperty("--mc-graph-zoom", String(round2(this.zoom)));
    this.root.style.setProperty("--mc-graph-pan-x", `${round2(this.panX)}px`);
    this.root.style.setProperty("--mc-graph-pan-y", `${round2(this.panY)}px`);
    this.zoomEl.textContent = `${Math.round(this.zoom * 100)}%`;
  }

  private scheduleFrameRetry(): void {
    if (this.frameRaf) return;
    this.frameRaf = window.requestAnimationFrame(() => {
      this.frameRaf = 0;
      const padding = this.pendingFrame;
      this.pendingFrame = null;
      if (padding !== null && !this.destroyed) this.frameAll(padding);
    });
  }
}
