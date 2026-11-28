/**
 * FigCraft 画布舞台。
 *
 * 负责画布这块「工作区」：世界坐标与屏幕坐标的换算、平移缩放、命中测试、
 * 选择框与手柄、拖拽/缩放/旋转、画板标题、原型连线、开发模式测量、评论图钉。
 *
 * 设计稿本身的绘制在 render.ts；这里只叠加「编辑器 UI」。
 */

import {
  clamp,
  createFrame,
  createNode,
  createText,
  findNode,
  findParent,
  fmt,
  isContainer,
  pathToNode,
  round,
  uid,
  unionRects,
  type DocNode,
  type FigDocument,
  type FigPage,
  type Interaction,
  type Rect,
  type Tool,
  type Vec2
} from "./model";
import { esc, renderPage, renderNode } from "./render";
import { icon } from "./icons";

export interface StageHost {
  doc: FigDocument;
  page: FigPage;
  selection: string[];
  tool: Tool;
  mode: "design" | "prototype" | "dev";
  theme: "dark" | "light";
  setSelection(ids: string[]): void;
  setTool(tool: Tool): void;
  beginTransaction(label: string): void;
  endTransaction(changed: boolean): void;
  notifyPanels(): void;
  notifyChrome(): void;
  toast(message: string): void;
  addComment(text: string, x: number, y: number): void;
  resolveComment(id: string): void;
  deleteComment(id: string): void;
  openCommentThread(id: string): void;
  present(frameId: string): void;
}

interface ScreenBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface DragMove {
  kind: "move";
  start: Vec2;
  nodes: Array<{ id: string; x: number; y: number }>;
  moved: boolean;
}

interface DragResize {
  kind: "resize";
  handle: string;
  nodeId: string;
  start: Vec2;
  startBox: Rect;
  parentBox: Rect;
  startWidth: number;
  startHeight: number;
  startX: number;
  startY: number;
  moved: boolean;
}

interface DragRotate {
  kind: "rotate";
  nodeId: string;
  center: Vec2;
  startAngle: number;
  startRotation: number;
  moved: boolean;
}

interface DragPan {
  kind: "pan";
  start: Vec2;
  clientStart: Vec2;
  panStart: Vec2;
  moved: boolean;
}

interface DragCreate {
  kind: "create";
  tool: Tool;
  start: Vec2;
  current: Vec2;
  moved: boolean;
  parentId: string | null;
}

interface DragMarquee {
  kind: "marquee";
  start: Vec2;
  current: Vec2;
  additive: boolean;
  scopeId: string | null;
}

type DragState = DragMove | DragResize | DragRotate | DragPan | DragCreate | DragMarquee;

interface PenState {
  points: Vec2[];
  cursor: Vec2 | null;
  parentId: string | null;
}

interface TextEditState {
  id: string;
  element: HTMLElement;
  content: HTMLElement;
  changed: boolean;
  original: string;
}

const HANDLES: Array<{ id: string; cursor: string; x: number; y: number }> = [
  { id: "nw", cursor: "nwse-resize", x: 0, y: 0 },
  { id: "n", cursor: "ns-resize", x: 0.5, y: 0 },
  { id: "ne", cursor: "nesw-resize", x: 1, y: 0 },
  { id: "e", cursor: "ew-resize", x: 1, y: 0.5 },
  { id: "se", cursor: "nwse-resize", x: 1, y: 1 },
  { id: "s", cursor: "ns-resize", x: 0.5, y: 1 },
  { id: "sw", cursor: "nesw-resize", x: 0, y: 1 },
  { id: "w", cursor: "ew-resize", x: 0, y: 0.5 }
];

const SELECTION_COLOR = "#8b5cf6";
const BLUE = "#0d99ff";
const PINK = "#f24e8e";

function hitBoundary(node: DocNode): boolean {
  return node.type === "group" || node.type === "instance" || node.type === "componentSet";
}

export class CanvasStage {
  public zoom = 0.7;
  public pan: Vec2 = { x: 0, y: 0 };

  private host: StageHost;
  private canvas: HTMLElement;
  private viewport: HTMLElement;
  private world: HTMLElement;
  private overlay: HTMLElement;
  private guidesLayer: HTMLElement;
  private marqueeLayer: HTMLElement;
  private penLayer: HTMLElement;
  private composer: HTMLElement | null = null;
  private threadLayer: HTMLElement;
  private drag: DragState | null = null;
  private pen: PenState | null = null;
  private editing: TextEditState | null = null;
  private editingCleanup: (() => void) | null = null;
  private hoveredId: string | null = null;
  private spaceDown = false;
  private listeners: Array<() => void> = [];
  private snapGuides: Array<{ axis: "x" | "y"; value: number }> = [];

  constructor(container: HTMLElement, host: StageHost) {
    this.host = host;
    this.canvas = document.createElement("div");
    this.canvas.className = "fc-canvas";
    this.canvas.dataset.tool = host.tool;
    this.canvas.tabIndex = 0;

    this.viewport = document.createElement("div");
    this.viewport.className = "fc-canvas__viewport";
    this.world = document.createElement("div");
    this.world.className = "fc-world";

    this.overlay = document.createElement("div");
    this.overlay.className = "fc-overlay";
    this.guidesLayer = document.createElement("div");
    this.guidesLayer.className = "fc-guides";
    this.marqueeLayer = document.createElement("div");
    this.marqueeLayer.className = "fc-marquee";
    this.penLayer = document.createElement("div");
    this.penLayer.className = "fc-pen-layer";
    this.threadLayer = document.createElement("div");
    this.threadLayer.className = "fc-thread-layer";

    this.viewport.appendChild(this.world);
    this.canvas.append(this.viewport, this.overlay, this.marqueeLayer, this.penLayer, this.guidesLayer, this.threadLayer);
    container.appendChild(this.canvas);

    this.bind();
    this.render();
  }

  /* ------------------------------------------------------------------ */
  /* 生命周期与对外 API                                                   */
  /* ------------------------------------------------------------------ */

  destroy(): void {
    for (const off of this.listeners) off();
    this.listeners = [];
    this.canvas.remove();
  }

  getCanvasElement(): HTMLElement {
    return this.canvas;
  }

  isEditingText(): boolean {
    return !!this.editing;
  }

  getHoveredId(): string | null {
    return this.hoveredId;
  }

  screenToDoc(clientX: number, clientY: number): Vec2 {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - this.pan.x) / this.zoom,
      y: (clientY - rect.top - this.pan.y) / this.zoom
    };
  }

  docToScreen(point: Vec2): Vec2 {
    return { x: point.x * this.zoom + this.pan.x, y: point.y * this.zoom + this.pan.y };
  }

  nodeElement(id: string): HTMLElement | null {
    return this.world.querySelector<HTMLElement>(`[data-node-id="${id.replace(/"/g, '\\"')}"]`);
  }

  /** 相对父节点的盒子（读取浏览器实际布局，自动布局也适用）。 */
  localRect(id: string): Rect {
    const element = this.nodeElement(id);
    if (!element) return { x: 0, y: 0, width: 0, height: 0 };
    return { x: element.offsetLeft, y: element.offsetTop, width: element.offsetWidth, height: element.offsetHeight };
  }

  /** 相对页面原点的盒子。 */
  pageRect(id: string): Rect {
    const element = this.nodeElement(id);
    if (!element) return { x: 0, y: 0, width: 0, height: 0 };
    let x = 0;
    let y = 0;
    let current: HTMLElement | null = element;
    while (current && current !== this.world) {
      x += current.offsetLeft;
      y += current.offsetTop;
      current = current.offsetParent as HTMLElement | null;
    }
    return { x, y, width: element.offsetWidth, height: element.offsetHeight };
  }

  /** 屏幕坐标（画布容器内）。 */
  screenRect(id: string): ScreenBox {
    const element = this.nodeElement(id);
    if (!element) return { left: 0, top: 0, width: 0, height: 0 };
    const canvasRect = this.canvas.getBoundingClientRect();
    const rect = element.getBoundingClientRect();
    return { left: rect.left - canvasRect.left, top: rect.top - canvasRect.top, width: rect.width, height: rect.height };
  }

  selectionScreenBox(): ScreenBox | null {
    const elements = this.host.selection.map(id => this.nodeElement(id)).filter((element): element is HTMLElement => !!element);
    if (!elements.length) return null;
    const canvasRect = this.canvas.getBoundingClientRect();
    const boxes = elements.map(element => element.getBoundingClientRect());
    const left = Math.min(...boxes.map(box => box.left)) - canvasRect.left;
    const top = Math.min(...boxes.map(box => box.top)) - canvasRect.top;
    const right = Math.max(...boxes.map(box => box.right)) - canvasRect.left;
    const bottom = Math.max(...boxes.map(box => box.bottom)) - canvasRect.top;
    return { left, top, width: right - left, height: bottom - top };
  }

  render(): void {
    const editingId = this.editing?.id ?? null;
    if (editingId) {
      // 编辑文本时不重建画布，避免输入焦点与光标丢失。
      return;
    }
    this.world.innerHTML = "";
    this.world.appendChild(renderPage(this.host.doc, this.host.page.children, { mode: "canvas" }));
    this.world.style.transform = `translate(${this.pan.x}px, ${this.pan.y}px) scale(${this.zoom})`;
    this.syncGeometry();
    this.renderOverlay();
    this.canvas.dataset.tool = this.host.tool;
  }

  refreshToolCursor(): void {
    this.canvas.dataset.tool = this.host.tool;
  }

  renderOverlay(): void {
    this.overlay.innerHTML = "";
    this.drawFrameLabels();
    if (this.host.mode === "prototype") this.drawFlows();
    this.drawCommentPins();
    this.drawSelection();
    this.drawAnnotations();
    this.drawHover();
    this.drawGuides();
    this.drawPenPreview();
  }

  setZoom(next: number, anchor?: Vec2): void {
    const value = clamp(round(next, 4), 0.02, 32);
    const rect = this.canvas.getBoundingClientRect();
    const point = anchor ?? { x: rect.width / 2, y: rect.height / 2 };
    const before = this.screenToDoc(rect.left + point.x, rect.top + point.y);
    this.zoom = value;
    const after = this.screenToDoc(rect.left + point.x, rect.top + point.y);
    this.pan.x += (after.x - before.x) * this.zoom;
    this.pan.y += (after.y - before.y) * this.zoom;
    this.applyViewport();
  }

  zoomIn(): void {
    this.setZoom(this.zoom * 1.25);
  }

  zoomOut(): void {
    this.setZoom(this.zoom / 1.25);
  }

  private applyViewport(): void {
    this.world.style.transform = `translate(${this.pan.x}px, ${this.pan.y}px) scale(${this.zoom})`;
    this.renderOverlay();
    this.host.notifyChrome();
  }

  zoomToFit(padding = 72): void {
    const boxes = this.host.page.children.map(node => this.pageRect(node.id)).filter(box => box.width > 0 && box.height > 0);
    if (!boxes.length) {
      this.zoom = 1;
      this.pan = { x: 120, y: 80 };
      this.applyViewport();
      return;
    }
    const bounds = unionRects(boxes);
    const rect = this.canvas.getBoundingClientRect();
    const zoom = Math.min((rect.width - padding * 2) / Math.max(bounds.width, 1), (rect.height - padding * 2) / Math.max(bounds.height, 1));
    this.zoom = clamp(round(zoom, 3), 0.05, 4);
    this.pan = {
      x: (rect.width - bounds.width * this.zoom) / 2 - bounds.x * this.zoom,
      y: (rect.height - bounds.height * this.zoom) / 2 - bounds.y * this.zoom
    };
    this.applyViewport();
  }

  zoomToSelection(): void {
    if (!this.host.selection.length) {
      this.zoomToFit();
      return;
    }
    const bounds = unionRects(this.host.selection.map(id => this.pageRect(id)));
    const rect = this.canvas.getBoundingClientRect();
    const zoom = Math.min((rect.width - 160) / Math.max(bounds.width, 1), (rect.height - 160) / Math.max(bounds.height, 1));
    this.zoom = clamp(round(zoom, 3), 0.05, 4);
    this.pan = {
      x: rect.width / 2 - (bounds.x + bounds.width / 2) * this.zoom,
      y: rect.height / 2 - (bounds.y + bounds.height / 2) * this.zoom
    };
    this.applyViewport();
  }

  centerOn(id: string): void {
    const box = this.pageRect(id);
    const rect = this.canvas.getBoundingClientRect();
    this.pan = {
      x: rect.width / 2 - (box.x + box.width / 2) * this.zoom,
      y: rect.height / 2 - (box.y + box.height / 2) * this.zoom
    };
    this.applyViewport();
  }

  /* ------------------------------------------------------------------ */
  /* 文本编辑                                                             */
  /* ------------------------------------------------------------------ */

  entryTextEdit(nodeId: string): void {
    const node = findNode(this.host.page.children, nodeId);
    if (!node || node.type !== "text") return;
    const element = this.nodeElement(nodeId);
    const content = element?.querySelector<HTMLElement>(".fc-text-content") ?? null;
    if (!element || !content) return;
    this.host.beginTransaction("编辑文本");
    const state: TextEditState = { id: nodeId, element, content, changed: false, original: node.text ?? "" };
    this.editing = state;
    content.contentEditable = "plaintext-only";
    content.spellcheck = false;
    content.classList.add("is-editing");
    element.classList.add("is-editing");
    content.focus({ preventScroll: true });
    const range = document.createRange();
    range.selectNodeContents(content);
    range.collapse(false);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);

    const onInput = () => {
      const text = content.innerText.replace(/\n$/, "");
      node.text = text;
      state.changed = state.changed || text !== state.original;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        this.endTextEdit(true);
      }
      if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        this.endTextEdit(true);
      }
      event.stopPropagation();
    };
    const onBlur = () => this.endTextEdit(true);
    content.addEventListener("input", onInput);
    content.addEventListener("keydown", onKeyDown);
    content.addEventListener("blur", onBlur);
    this.editingCleanup = () => {
      content.removeEventListener("input", onInput);
      content.removeEventListener("keydown", onKeyDown);
      content.removeEventListener("blur", onBlur);
    };
    this.host.notifyPanels();
  }

  private endTextEdit(commit: boolean): void {
    const state = this.editing;
    if (!state) return;
    this.editing = null;
    this.editingCleanup?.();
    this.editingCleanup = null;
    const node = findNode(this.host.page.children, state.id);
    state.content.removeAttribute("contenteditable");
    state.content.classList.remove("is-editing");
    state.element.classList.remove("is-editing");
    state.content.blur();
    window.getSelection()?.removeAllRanges();
    if (!commit) {
      if (node) node.text = state.original;
    } else if (node && !(node.text ?? "").trim()) {
      // 空文本等同于删除（Figma 行为）。
      const parent = findParent(this.host.page.children, node.id);
      const list = parent ? parent.children : this.host.page.children;
      const index = list.findIndex(item => item.id === node.id);
      if (index >= 0) list.splice(index, 1);
    }
    if (state.changed) this.host.endTransaction(true);
    else this.host.endTransaction(false);
    this.render();
    this.host.notifyPanels();
  }

  /* ------------------------------------------------------------------ */
  /* 事件绑定                                                             */
  /* ------------------------------------------------------------------ */

  private bind(): void {
    const onPointerDown = (event: PointerEvent) => this.onPointerDown(event);
    const onPointerMove = (event: PointerEvent) => this.onPointerMove(event);
    const onPointerUp = (event: PointerEvent) => this.onPointerUp(event);
    const onWheel = (event: WheelEvent) => this.onWheel(event);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code === "Space" && !this.isTypingTarget(event.target)) {
        this.spaceDown = true;
        this.canvas.classList.add("is-panning");
      }
      if (event.key === "Enter" && this.pen) {
        event.preventDefault();
        this.finishPen(false);
      }
      if (event.key === "Escape" && this.pen) {
        this.cancelPen();
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === "Space") {
        this.spaceDown = false;
        this.canvas.classList.remove("is-panning");
      }
    };
    const onDoubleClick = (event: MouseEvent) => this.onDoubleClick(event);
    const onContextMenu = (event: MouseEvent) => {
      event.preventDefault();
      const element = (event.target as HTMLElement | null)?.closest<HTMLElement>("[data-node-id]");
      if (!element) return;
      const node = findNode(this.host.page.children, element.dataset.nodeId ?? "");
      if (node) this.host.setSelection([node.id]);
    };

    this.canvas.addEventListener("pointerdown", onPointerDown);
    this.canvas.addEventListener("wheel", onWheel, { passive: false });
    this.canvas.addEventListener("dblclick", onDoubleClick);
    this.canvas.addEventListener("contextmenu", onContextMenu);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    this.listeners.push(() => {
      this.canvas.removeEventListener("pointerdown", onPointerDown);
      this.canvas.removeEventListener("wheel", onWheel);
      this.canvas.removeEventListener("dblclick", onDoubleClick);
      this.canvas.removeEventListener("contextmenu", onContextMenu);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    });

    // 画布容器大小变化时重绘叠加层（标签/连线要跟着走）。
    const observer = new ResizeObserver(() => this.renderOverlay());
    observer.observe(this.canvas);
    this.listeners.push(() => observer.disconnect());
  }

  private isTypingTarget(target: EventTarget | null): boolean {
    const element = target as HTMLElement | null;
    return !!element && (element.tagName === "INPUT" || element.tagName === "TEXTAREA" || element.isContentEditable);
  }

  /* ------------------------------------------------------------------ */
  /* 指针交互                                                             */
  /* ------------------------------------------------------------------ */

  private onPointerDown(event: PointerEvent): void {
    if (event.button === 2) return;
    this.canvas.focus({ preventScroll: true });
    const point = this.screenToDoc(event.clientX, event.clientY);

    if (this.editing) {
      const target = event.target as HTMLElement | null;
      if (target?.closest(".is-editing")) return;
      this.endTextEdit(true);
    }

    const handle = (event.target as HTMLElement | null)?.closest<HTMLElement>("[data-handle]");
    if (handle) {
      this.startResize(handle.dataset.handle ?? "se", point);
      event.preventDefault();
      return;
    }
    if ((event.target as HTMLElement | null)?.closest("[data-rotate]")) {
      this.startRotate(point);
      event.preventDefault();
      return;
    }

    // 平移：空格、手型工具、中键
    if (this.spaceDown || this.host.tool === "hand" || event.button === 1) {
      this.drag = {
        kind: "pan",
        start: point,
        clientStart: { x: event.clientX, y: event.clientY },
        panStart: { ...this.pan },
        moved: false
      };
      this.canvas.classList.add("is-grabbing");
      event.preventDefault();
      return;
    }

    const targetElement = (event.target as HTMLElement | null)?.closest<HTMLElement>("[data-node-id]") ?? null;

    if (this.host.tool === "pen") {
      this.onPenClick(point);
      event.preventDefault();
      return;
    }

    if (this.host.tool === "comment") {
      this.openCommentComposer(point);
      event.preventDefault();
      return;
    }

    if (this.host.tool === "zoom") {
      this.setZoom(event.altKey ? this.zoom / 1.4 : this.zoom * 1.4, { x: event.clientX - this.canvas.getBoundingClientRect().left, y: event.clientY - this.canvas.getBoundingClientRect().top });
      event.preventDefault();
      return;
    }

    if (this.host.tool === "text") {
      this.createTextNode(point);
      event.preventDefault();
      return;
    }

    if (this.host.tool === "frame" || this.host.tool === "rect" || this.host.tool === "ellipse" || this.host.tool === "line") {
      const parentId = this.topFrameAt(point)?.id ?? null;
      this.drag = { kind: "create", tool: this.host.tool, start: point, current: point, moved: false, parentId };
      event.preventDefault();
      return;
    }

    // 移动工具
    if (targetElement && this.host.tool === "move") {
      const clicked = this.resolveSelectable(targetElement, event.metaKey || event.ctrlKey);
      if (!clicked) return;
      const additive = event.shiftKey;
      if (additive) {
        const next = this.host.selection.includes(clicked.id)
          ? this.host.selection.filter(id => id !== clicked.id)
          : [...this.host.selection, clicked.id];
        this.host.setSelection(next);
      } else if (!this.host.selection.includes(clicked.id)) {
        this.host.setSelection([clicked.id]);
      }
      const movable = this.host.selection
        .map(id => findNode(this.host.page.children, id))
        .filter((node): node is DocNode => !!node && !node.locked && !findParent(this.host.page.children, node.id)?.autoLayout);
      if (movable.length) {
        this.drag = {
          kind: "move",
          start: point,
          nodes: movable.map(node => ({ id: node.id, x: node.x, y: node.y })),
          moved: false
        };
      }
      event.preventDefault();
      return;
    }

    // 空白处 → 框选
    if (this.host.tool === "move") {
      if (!event.shiftKey) this.host.setSelection([]);
      this.drag = {
        kind: "marquee",
        start: point,
        current: point,
        additive: event.shiftKey,
        scopeId: this.topFrameAt(point)?.id ?? null
      };
    }
  }

  private onPointerMove(event: PointerEvent): void {
    const point = this.screenToDoc(event.clientX, event.clientY);

    if (!this.drag) {
      if (this.pen) {
        this.pen.cursor = point;
        this.drawPenPreview();
        this.drawPenOverlay();
      }
      this.updateHover(point, event);
      return;
    }

    const drag = this.drag;
    switch (drag.kind) {
      case "pan": {
        this.pan = {
          x: drag.panStart.x + (event.clientX - drag.clientStart.x),
          y: drag.panStart.y + (event.clientY - drag.clientStart.y)
        };
        this.applyViewport();
        drag.moved = true;
        break;
      }
      case "move":
        this.updateMove(drag, point);
        break;
      case "resize":
        this.updateResize(drag, point, event.shiftKey);
        break;
      case "rotate":
        this.updateRotate(drag, point, event.shiftKey);
        break;
      case "create":
        drag.current = point;
        drag.moved = Math.abs(point.x - drag.start.x) > 2 || Math.abs(point.y - drag.start.y) > 2;
        this.drawCreatePreview(drag);
        break;
      case "marquee": {
        drag.current = point;
        this.drawMarquee(drag);
        break;
      }
      default:
        break;
    }
  }

  private onPointerUp(event: PointerEvent): void {
    const drag = this.drag;
    this.drag = null;
    this.canvas.classList.remove("is-grabbing");
    if (!drag) return;

    switch (drag.kind) {
      case "pan":
        break;
      case "move":
        if (drag.moved) {
          this.host.endTransaction(true);
          this.host.notifyPanels();
          this.render();
        }
        break;
      case "resize":
        if (drag.moved) {
          this.applyConstraints(drag);
          this.host.endTransaction(true);
          this.host.notifyPanels();
          this.render();
        } else {
          this.host.endTransaction(false);
        }
        break;
      case "rotate":
        if (drag.moved) {
          this.host.endTransaction(true);
          this.host.notifyPanels();
          this.render();
        } else {
          this.host.endTransaction(false);
        }
        break;
      case "create":
        this.finishCreate(drag);
        break;
      case "marquee":
        this.finishMarquee(drag, event.shiftKey);
        break;
      default:
        break;
    }
    this.snapGuides = [];
    this.guidesLayer.innerHTML = "";
  }

  private onDoubleClick(event: MouseEvent): void {
    const element = (event.target as HTMLElement | null)?.closest<HTMLElement>("[data-node-id]");
    if (!element) return;
    const node = findNode(this.host.page.children, element.dataset.nodeId ?? "");
    if (!node) return;
    if (node.type === "text") {
      event.preventDefault();
      this.host.setSelection([node.id]);
      this.entryTextEdit(node.id);
      return;
    }
    const deep = this.resolveSelectable(element, true);
    if (deep) {
      this.host.setSelection([deep.id]);
      this.drawSelection();
    }
  }

  private onWheel(event: WheelEvent): void {
    event.preventDefault();
    const rect = this.canvas.getBoundingClientRect();
    if (event.ctrlKey || event.metaKey) {
      const anchor = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      const factor = Math.exp(-event.deltaY * 0.0022);
      this.setZoom(this.zoom * factor, anchor);
      return;
    }
    this.pan.x -= event.deltaX;
    this.pan.y -= event.deltaY;
    if (event.shiftKey) this.pan.x -= event.deltaY;
    this.applyViewport();
  }

  /* ------------------------------------------------------------------ */
  /* 命中与选择                                                           */
  /* ------------------------------------------------------------------ */

  private resolveSelectable(element: HTMLElement, deep: boolean): DocNode | null {
    const node = findNode(this.host.page.children, element.dataset.nodeId ?? "");
    if (!node) return null;
    if (deep) return node;
    const path = pathToNode(this.host.page.children, node.id) ?? [node];
    for (let index = path.length - 1; index >= 0; index -= 1) {
      const candidate = path[index];
      if (hitBoundary(candidate)) return candidate;
      if (index === path.length - 1) return candidate;
    }
    return node;
  }

  private topFrameAt(point: Vec2): DocNode | null {
    for (let index = this.host.page.children.length - 1; index >= 0; index -= 1) {
      const node = this.host.page.children[index];
      if (node.visible === false) continue;
      const box = this.pageRect(node.id);
      if (point.x >= box.x && point.x <= box.x + box.width && point.y >= box.y && point.y <= box.y + box.height) {
        return node;
      }
    }
    return null;
  }

  private parentBoxOf(id: string): Rect {
    const parent = findParent(this.host.page.children, id);
    if (!parent) return { x: 0, y: 0, width: 0, height: 0 };
    return this.pageRect(parent.id);
  }

  private updateHover(point: Vec2, event: PointerEvent): void {
    if (this.host.tool !== "move" || this.editing) {
      if (this.hoveredId) {
        this.hoveredId = null;
        this.drawHover();
      }
      return;
    }
    void point;
    const element = (event.target as HTMLElement | null)?.closest<HTMLElement>("[data-node-id]");
    const node = element ? findNode(this.host.page.children, element.dataset.nodeId ?? "") : null;
    const next = node?.id ?? null;
    if (next !== this.hoveredId) {
      this.hoveredId = next;
      this.drawHover();
    }
  }

  /* ------------------------------------------------------------------ */
  /* 拖动                                                                */
  /* ------------------------------------------------------------------ */

  private updateMove(drag: DragMove, point: Vec2): void {
    let dx = point.x - drag.start.x;
    let dy = point.y - drag.start.y;
    if (!drag.moved && Math.abs(dx) < 1.5 && Math.abs(dy) < 1.5) return;
    if (!drag.moved) {
      drag.moved = true;
      this.host.beginTransaction("移动对象");
    }
    const boxes = drag.nodes.map(item => this.pageRect(item.id));
    const bounds = unionRects(boxes);
    const snap = this.computeSnap(bounds, dx, dy, drag.nodes.map(item => item.id));
    dx = snap.dx;
    dy = snap.dy;
    this.snapGuides = snap.guides;

    for (const item of drag.nodes) {
      const node = findNode(this.host.page.children, item.id);
      if (!node) continue;
      node.x = round(item.x + dx, 2);
      node.y = round(item.y + dy, 2);
      const element = this.nodeElement(item.id);
      if (element) {
        element.style.left = `${node.x}px`;
        element.style.top = `${node.y}px`;
      }
    }
    this.drawSelection();
    this.drawGuides();
  }

  private computeSnap(bounds: Rect, dx: number, dy: number, exclude: string[]): { dx: number; dy: number; guides: Array<{ axis: "x" | "y"; value: number }> } {
    const threshold = 6 / this.zoom;
    const xTargets: number[] = [];
    const yTargets: number[] = [];
    for (const node of this.host.page.children) {
      if (exclude.includes(node.id)) continue;
      if (node.visible === false) continue;
      const box = this.pageRect(node.id);
      xTargets.push(box.x, box.x + box.width, box.x + box.width / 2);
      yTargets.push(box.y, box.y + box.height, box.y + box.height / 2);
    }
    const parentIds = new Set(this.host.selection.map(id => findParent(this.host.page.children, id)?.id).filter(Boolean));
    for (const parentId of parentIds) {
      if (!parentId) continue;
      const box = this.pageRect(parentId);
      xTargets.push(box.x, box.x + box.width, box.x + box.width / 2);
      yTargets.push(box.y, box.y + box.height, box.y + box.height / 2);
    }
    void this.pageRect;
    const edgesX = [bounds.x + dx, bounds.x + bounds.width + dx, bounds.x + bounds.width / 2 + dx];
    const edgesY = [bounds.y + dy, bounds.y + bounds.height + dy, bounds.y + bounds.height / 2 + dy];
    let bestX = 0;
    let bestY = 0;
    let diffX = threshold + 1;
    let diffY = threshold + 1;
    const guides: Array<{ axis: "x" | "y"; value: number }> = [];
    for (const target of xTargets) {
      for (const edge of edgesX) {
        const diff = target - edge;
        if (Math.abs(diff) < Math.abs(diffX) && Math.abs(diff) <= threshold) {
          diffX = diff;
          bestX = diff;
        }
      }
    }
    for (const target of yTargets) {
      for (const edge of edgesY) {
        const diff = target - edge;
        if (Math.abs(diff) < Math.abs(diffY) && Math.abs(diff) <= threshold) {
          diffY = diff;
          bestY = diff;
        }
      }
    }
    if (Math.abs(diffX) <= threshold) guides.push({ axis: "x", value: (bounds.x + dx + bestX) });
    if (Math.abs(diffY) <= threshold) guides.push({ axis: "y", value: bounds.y + dy + bestY });
    return { dx: dx + (Math.abs(diffX) <= threshold ? bestX : 0), dy: dy + (Math.abs(diffY) <= threshold ? bestY : 0), guides };
  }

  private startResize(handle: string, point: Vec2): void {
    const id = this.host.selection[0];
    if (!id) return;
    const node = findNode(this.host.page.children, id);
    if (!node) return;
    this.host.beginTransaction("缩放对象");
    const box = this.pageRect(id);
    const parent = this.parentBoxOf(id);
    this.drag = {
      kind: "resize",
      handle,
      nodeId: id,
      start: point,
      startBox: box,
      parentBox: parent,
      startWidth: node.width,
      startHeight: node.height,
      startX: node.x,
      startY: node.y,
      moved: false
    };
  }

  private updateResize(drag: DragResize, point: Vec2, keepRatio: boolean): void {
    const node = findNode(this.host.page.children, drag.nodeId);
    if (!node) return;
    drag.moved = true;
    const dx = point.x - drag.start.x;
    const dy = point.y - drag.start.y;
    let left = drag.startBox.x;
    let top = drag.startBox.y;
    let right = drag.startBox.x + drag.startBox.width;
    let bottom = drag.startBox.y + drag.startBox.height;

    if (drag.handle.includes("w")) left = Math.min(right - 1, left + dx);
    if (drag.handle.includes("e")) right = Math.max(left + 1, right + dx);
    if (drag.handle.includes("n")) top = Math.min(bottom - 1, top + dy);
    if (drag.handle.includes("s")) bottom = Math.max(top + 1, bottom + dy);

    let width = Math.max(1, right - left);
    let height = Math.max(1, bottom - top);
    if (keepRatio && drag.startBox.width > 0 && drag.startBox.height > 0) {
      const ratio = drag.startBox.width / drag.startBox.height;
      if (drag.handle.length === 2) {
        if (width / height > ratio) width = height * ratio;
        else height = width / ratio;
        if (drag.handle.includes("w")) left = right - width;
        if (drag.handle.includes("n")) top = bottom - height;
      }
    }
    if (drag.handle === "e" || drag.handle === "w") height = drag.startBox.height;
    if (drag.handle === "n" || drag.handle === "s") width = drag.startBox.width;

    node.x = round(left - drag.parentBox.x, 2);
    node.y = round(top - drag.parentBox.y, 2);
    node.width = round(width, 2);
    node.height = round(height, 2);
    if (node.autoLayout) {
      node.widthMode = "fixed";
      node.heightMode = "fixed";
    }
    const element = this.nodeElement(drag.nodeId);
    if (element) {
      element.style.left = `${node.x}px`;
      element.style.top = `${node.y}px`;
      element.style.width = `${node.width}px`;
      element.style.height = `${node.height}px`;
    }
    this.drawSelection();
    void drag.startWidth;
    void drag.startHeight;
    void drag.startX;
    void drag.startY;
  }

  private applyConstraints(drag: DragResize): void {
    const node = findNode(this.host.page.children, drag.nodeId);
    if (!node || !isContainer(node) || node.autoLayout) return;
    const dw = node.width - drag.startBox.width;
    const dh = node.height - drag.startBox.height;
    if (!dw && !dh) return;
    for (const child of node.children) {
      if (child.autoLayout) continue;
      const horizontal = child.constraints.horizontal;
      if (horizontal === "right") child.x += dw;
      else if (horizontal === "center") child.x += dw / 2;
      else if (horizontal === "scale" && drag.startBox.width) {
        const factor = node.width / drag.startBox.width;
        child.x *= factor;
        child.width *= factor;
      }
      const vertical = child.constraints.vertical;
      if (vertical === "bottom") child.y += dh;
      else if (vertical === "center") child.y += dh / 2;
      else if (vertical === "scale" && drag.startBox.height) {
        const factor = node.height / drag.startBox.height;
        child.y *= factor;
        child.height *= factor;
      }
    }
  }

  private startRotate(point: Vec2): void {
    const id = this.host.selection[0];
    if (!id) return;
    const node = findNode(this.host.page.children, id);
    if (!node) return;
    this.host.beginTransaction("旋转对象");
    const box = this.pageRect(id);
    const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    this.drag = {
      kind: "rotate",
      nodeId: id,
      center,
      startAngle: Math.atan2(point.y - center.y, point.x - center.x),
      startRotation: node.rotation,
      moved: false
    };
  }

  private updateRotate(drag: DragRotate, point: Vec2, snap: boolean): void {
    const node = findNode(this.host.page.children, drag.nodeId);
    if (!node) return;
    drag.moved = true;
    const angle = Math.atan2(point.y - drag.center.y, point.x - drag.center.x);
    let degrees = drag.startRotation + ((angle - drag.startAngle) * 180) / Math.PI;
    if (snap) degrees = Math.round(degrees / 15) * 15;
    node.rotation = round(degrees, 1);
    const element = this.nodeElement(drag.nodeId);
    if (element) element.style.transform = `rotate(${node.rotation}deg)`;
    this.drawSelection();
  }

  /* ------------------------------------------------------------------ */
  /* 创建、框选、钢笔                                                     */
  /* ------------------------------------------------------------------ */

  private drawCreatePreview(drag: DragCreate): void {
    this.marqueeLayer.innerHTML = "";
    const box = this.normalizedBox(drag.start, drag.current);
    const element = document.createElement("div");
    element.className = "fc-create-preview";
    element.style.left = `${this.docToScreen({ x: box.x, y: box.y }).x}px`;
    element.style.top = `${this.docToScreen({ x: box.x, y: box.y }).y}px`;
    element.style.width = `${box.width * this.zoom}px`;
    element.style.height = `${Math.max(1, box.height * this.zoom)}px`;
    this.marqueeLayer.appendChild(element);
    const label = document.createElement("div");
    label.className = "fc-size-badge";
    label.style.left = `${this.docToScreen({ x: box.x, y: box.y }).x}px`;
    label.style.top = `${this.docToScreen({ x: box.x, y: box.y }).y + box.height * this.zoom + 8}px`;
    label.textContent = `${fmt(box.width)} × ${fmt(box.height)}`;
    this.marqueeLayer.appendChild(label);
  }

  private finishCreate(drag: DragCreate): void {
    this.marqueeLayer.innerHTML = "";
    const box = this.normalizedBox(drag.start, drag.current);
    if (box.width < 2 && box.height < 2) {
      // 单击：画板/矩形给默认尺寸，直线给默认长度。
      box.width = drag.tool === "frame" ? 390 : 160;
      box.height = drag.tool === "frame" ? 844 : 120;
    }
    this.host.beginTransaction("创建图层");
    let parentOffset = { x: 0, y: 0 };
    let parentId: string | null = null;
    if (drag.parentId) {
      parentId = drag.parentId;
      const parentBox = this.pageRect(drag.parentId);
      parentOffset = { x: parentBox.x, y: parentBox.y };
    }
    let node: DocNode;
    if (drag.tool === "frame") {
      node = createFrame(`画板 ${this.host.page.children.length + 1}`, Math.max(1, box.width), Math.max(1, box.height), round(box.x - parentOffset.x, 2), round(box.y - parentOffset.y, 2));
    } else if (drag.tool === "line") {
      const rawDx = drag.current.x - drag.start.x;
      const rawDy = drag.current.y - drag.start.y;
      const length = Math.max(4, Math.hypot(rawDx, rawDy));
      const angle = (Math.atan2(rawDy, rawDx) * 180) / Math.PI;
      node = createNode("line", {
        name: "直线",
        x: round(drag.start.x - parentOffset.x, 2),
        y: round(drag.start.y - parentOffset.y, 2),
        width: round(length, 2),
        height: 1,
        rotation: round(angle, 1)
      });
    } else {
      node = createNode(drag.tool === "ellipse" ? "ellipse" : "rect", {
        name: drag.tool === "ellipse" ? "椭圆" : "矩形",
        x: round(box.x - parentOffset.x, 2),
        y: round(box.y - parentOffset.y, 2),
        width: Math.max(1, round(box.width, 2)),
        height: Math.max(1, round(box.height, 2)),
        fills: [this.defaultFill()]
      });
    }
    const parent = parentId ? findNode(this.host.page.children, parentId) : null;
    (parent ? parent.children : this.host.page.children).push(node);
    this.host.setSelection([node.id]);
    this.host.endTransaction(true);
    this.host.setTool("move");
    this.render();
    this.host.notifyPanels();
  }

  private defaultFill(): ReturnType<typeof createNode>["fills"][number] {
    return { id: uid("f"), type: "solid", color: "#d9d9d9", opacity: 1, visible: true };
  }

  private createTextNode(point: Vec2): void {
    const parent = this.topFrameAt(point);
    const offset = parent ? this.pageRect(parent.id) : { x: 0, y: 0, width: 0, height: 0 };
    this.host.beginTransaction("创建文本");
    const node = createText("", {
      name: "文本",
      x: round(point.x - offset.x, 2),
      y: round(point.y - offset.y, 2),
      width: 200,
      heightMode: "hug",
      fontSize: 16,
      fills: [{ ...this.defaultFill(), color: this.host.theme === "dark" ? "#F5F5F5" : "#111111" }]
    });
    (parent ? parent.children : this.host.page.children).push(node);
    this.host.setSelection([node.id]);
    this.host.endTransaction(true);
    this.host.setTool("move");
    this.render();
    this.host.notifyPanels();
    requestAnimationFrame(() => this.entryTextEdit(node.id));
  }

  private normalizedBox(a: Vec2, b: Vec2): Rect {
    return {
      x: Math.min(a.x, b.x),
      y: Math.min(a.y, b.y),
      width: Math.abs(b.x - a.x),
      height: Math.abs(b.y - a.y)
    };
  }

  private drawMarquee(drag: DragMarquee): void {
    const box = this.normalizedBox(drag.start, drag.current);
    const start = this.docToScreen({ x: box.x, y: box.y });
    this.marqueeLayer.innerHTML = "";
    const element = document.createElement("div");
    element.className = "fc-marquee-box";
    element.style.left = `${start.x}px`;
    element.style.top = `${start.y}px`;
    element.style.width = `${box.width * this.zoom}px`;
    element.style.height = `${box.height * this.zoom}px`;
    this.marqueeLayer.appendChild(element);
  }

  private finishMarquee(drag: DragMarquee, additive: boolean): void {
    this.marqueeLayer.innerHTML = "";
    const box = this.normalizedBox(drag.start, drag.current);
    if (box.width < 2 && box.height < 2) return;
    const pool = drag.scopeId ? findNode(this.host.page.children, drag.scopeId)?.children ?? this.host.page.children : this.host.page.children;
    const selected = pool
      .filter(node => node.visible !== false && node.locked !== true)
      .filter(node => {
        const target = this.pageRect(node.id);
        return target.x < box.x + box.width && target.x + target.width > box.x && target.y < box.y + box.height && target.y + target.height > box.y;
      })
      .map(node => node.id);
    const next = additive ? Array.from(new Set([...this.host.selection, ...selected])) : selected;
    this.host.setSelection(next);
    this.drawSelection();
  }

  private onPenClick(point: Vec2): void {
    if (!this.pen) {
      const parent = this.topFrameAt(point);
      this.pen = { points: [point], cursor: point, parentId: parent?.id ?? null };
      this.drawPenPreview();
      this.drawPenOverlay();
      return;
    }
    const first = this.pen.points[0];
    if (this.pen.points.length > 2 && Math.hypot(point.x - first.x, point.y - first.y) < 8 / this.zoom) {
      this.finishPen(true);
      return;
    }
    this.pen.points.push(point);
    this.pen.cursor = point;
    this.drawPenPreview();
    this.drawPenOverlay();
  }

  private drawPenPreview(): void {
    if (!this.pen) {
      this.penLayer.innerHTML = "";
      return;
    }
    this.penLayer.innerHTML = "";
    const points = [...this.pen.points];
    if (this.pen.cursor) points.push(this.pen.cursor);
    if (points.length < 2) return;
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "fc-pen-svg");
    const screen = points.map(point => this.docToScreen(point));
    const path = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
    path.setAttribute("points", screen.map(point => `${point.x},${point.y}`).join(" "));
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", SELECTION_COLOR);
    path.setAttribute("stroke-width", "1.5");
    path.setAttribute("stroke-dasharray", "4 3");
    svg.appendChild(path);
    for (const point of screen) {
      const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      dot.setAttribute("cx", `${point.x}`);
      dot.setAttribute("cy", `${point.y}`);
      dot.setAttribute("r", "3");
      dot.setAttribute("fill", "#fff");
      dot.setAttribute("stroke", SELECTION_COLOR);
      svg.appendChild(dot);
    }
    this.penLayer.appendChild(svg);
  }

  private drawPenOverlay(): void {
    if (!this.pen) return;
    const hint = document.createElement("div");
    hint.className = "fc-pen-hint";
    hint.textContent = this.pen.points.length > 1 ? "单击添加锚点 · 回车结束 · Esc 取消" : "单击放置第一个锚点";
    this.penLayer.appendChild(hint);
  }

  private finishPen(closed: boolean): void {
    const pen = this.pen;
    if (!pen) return;
    this.pen = null;
    this.penLayer.innerHTML = "";
    if (pen.points.length < 2) {
      this.renderOverlay();
      return;
    }
    const box = unionRects(pen.points.map(point => ({ x: point.x, y: point.y, width: 0, height: 0 })));
    const points = pen.points.map(point => ({ x: round(point.x - box.x, 2), y: round(point.y - box.y, 2) }));
    this.host.beginTransaction("创建矢量");
    const node = createNode("vector", {
      name: "矢量",
      x: round(box.x, 2),
      y: round(box.y, 2),
      width: Math.max(1, round(box.width, 2)),
      height: Math.max(1, round(box.height, 2)),
      points,
      closed,
      vectorStroke: !closed,
      fills: closed ? [{ ...this.defaultFill(), color: "#111111" }] : [],
      strokes: closed ? [] : [{ id: uid("s"), color: "#111111", opacity: 1, visible: true, width: 2 }]
    });
    const parent = pen.parentId ? findNode(this.host.page.children, pen.parentId) : null;
    if (parent) {
      const parentBox = this.pageRect(parent.id);
      node.x = round(box.x - parentBox.x, 2);
      node.y = round(box.y - parentBox.y, 2);
      parent.children.push(node);
    } else {
      this.host.page.children.push(node);
    }
    this.host.setSelection([node.id]);
    this.host.endTransaction(true);
    this.host.setTool("move");
    this.render();
    this.host.notifyPanels();
  }

  private cancelPen(): void {
    this.pen = null;
    this.penLayer.innerHTML = "";
    this.host.setTool("move");
    this.renderOverlay();
  }

  /* ------------------------------------------------------------------ */
  /* 覆盖层：画板标题、选择框、原型连线、评论、开发测量                   */
  /* ------------------------------------------------------------------ */

  private drawFrameLabels(): void {
    for (const node of this.host.page.children) {
      if (!isContainer(node) || node.visible === false) continue;
      const box = this.screenRect(node.id);
      if (box.width <= 0) continue;
      const label = document.createElement("button");
      label.type = "button";
      label.className = `fc-frame-label${this.host.selection.includes(node.id) ? " is-selected" : ""}${
        node.type === "component" ? " is-component" : ""
      }`;
      label.style.left = `${box.left}px`;
      label.style.top = `${box.top - 22}px`;
      label.dataset.frameId = node.id;
      const name = document.createElement("span");
      name.className = "fc-frame-label__name";
      name.textContent = node.name;
      label.appendChild(name);
      if (node.devStatus === "ready") {
        const badge = document.createElement("span");
        badge.className = "fc-dev-badge";
        badge.textContent = "Ready for dev";
        label.appendChild(badge);
      } else if (node.devStatus === "in-progress") {
        const badge = document.createElement("span");
        badge.className = "fc-dev-badge is-progress";
        badge.textContent = "开发中";
        label.appendChild(badge);
      }
      if ((node.interactions ?? []).length) {
        const flow = document.createElement("span");
        flow.className = "fc-frame-label__flow";
        flow.innerHTML = icon("prototype", 11);
        label.appendChild(flow);
      }
      label.addEventListener("pointerdown", event => {
        event.stopPropagation();
        this.host.setSelection([node.id]);
        this.drawSelection();
      });
      label.addEventListener("dblclick", event => {
        event.stopPropagation();
        this.centerOn(node.id);
      });
      this.overlay.appendChild(label);
    }
  }

  private drawSelection(): void {
    const selected = this.host.selection;
    if (!selected.length) return;
    const box = this.selectionScreenBox();
    if (!box) return;
    const frames = new Set(selected.map(id => findNode(this.host.page.children, id)?.type));
    const single = selected.length === 1;
    const container = document.createElement("div");
    container.className = `fc-selection${single ? " is-single" : " is-multi"}${frames.has("instance") ? " is-instance" : ""}`;
    container.style.left = `${box.left}px`;
    container.style.top = `${box.top}px`;
    container.style.width = `${box.width}px`;
    container.style.height = `${box.height}px`;

    if (single) {
      for (const handle of HANDLES) {
        const element = document.createElement("div");
        element.className = `fc-handle fc-handle--${handle.id}`;
        element.style.left = `${handle.x * 100}%`;
        element.style.top = `${handle.y * 100}%`;
        element.style.cursor = handle.cursor;
        element.dataset.handle = handle.id;
        container.appendChild(element);
      }
      const rotate = document.createElement("div");
      rotate.className = "fc-rotate-handle";
      rotate.dataset.rotate = "true";
      rotate.innerHTML = icon("rotate", 11);
      container.appendChild(rotate);

      const node = findNode(this.host.page.children, selected[0]);
      if (node) {
        const badge = document.createElement("div");
        badge.className = "fc-size-badge";
        badge.textContent = `${fmt(node.width)} × ${fmt(node.height)}`;
        badge.style.left = "50%";
        badge.style.top = `calc(100% + 10px)`;
        badge.style.transform = "translateX(-50%)";
        container.appendChild(badge);
        if (node.type === "text") {
          const name = document.createElement("div");
          name.className = "fc-selection-name";
          name.textContent = node.name;
          container.appendChild(name);
          const radius = document.createElement("div");
          radius.className = "fc-text-edit-hint";
          radius.textContent = "双击编辑文本";
          container.appendChild(radius);
        }
      }
    }
    this.overlay.appendChild(container);
  }

  private drawHover(): void {
    if (!this.hoveredId || this.host.selection.includes(this.hoveredId)) return;
    const element = this.nodeElement(this.hoveredId);
    const node = findNode(this.host.page.children, this.hoveredId);
    if (!element || !node) return;
    const box = this.screenRect(this.hoveredId);
    const outline = document.createElement("div");
    outline.className = "fc-hover-outline";
    outline.style.left = `${box.left}px`;
    outline.style.top = `${box.top}px`;
    outline.style.width = `${box.width}px`;
    outline.style.height = `${box.height}px`;
    this.overlay.appendChild(outline);
    const badge = document.createElement("div");
    badge.className = "fc-hover-badge";
    badge.style.left = `${box.left}px`;
    badge.style.top = `${box.top + box.height + 6}px`;
    badge.textContent = `${node.name} · ${fmt(node.width)} × ${fmt(node.height)}`;
    this.overlay.appendChild(badge);
  }

  private drawFlows(): void {
    const flows: Array<{ source: DocNode; target: DocNode; interaction: Interaction }> = [];
    for (const node of this.host.page.children) {
      const collect = (candidate: DocNode) => {
        for (const interaction of candidate.interactions ?? []) {
          if (interaction.action !== "navigate" || !interaction.targetId) continue;
          const target = findNode(this.host.page.children, interaction.targetId);
          if (target) flows.push({ source: candidate, target, interaction });
        }
        for (const child of candidate.children) collect(child);
      };
      collect(node);
    }
    if (!flows.length) return;
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "fc-flow-layer");
    const rect = this.canvas.getBoundingClientRect();
    svg.setAttribute("width", `${rect.width}`);
    svg.setAttribute("height", `${rect.height}`);
    for (const flow of flows) {
      const source = this.screenRect(flow.source.id);
      const target = this.screenRect(flow.target.id);
      const targetIsRight = target.left + target.width / 2 >= source.left + source.width / 2;
      const sx = targetIsRight ? source.left + source.width : source.left;
      const sy = source.top + source.height / 2;
      const tx = targetIsRight ? target.left - 10 : target.left + target.width + 10;
      const ty = target.top + Math.min(target.height / 2, 160);
      const bend = Math.max(48, Math.abs(tx - sx) * 0.42);
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", `M${sx} ${sy} C${sx + bend} ${sy}, ${tx - bend} ${ty}, ${tx} ${ty}`);
      path.setAttribute("fill", "none");
      path.setAttribute("stroke", BLUE);
      path.setAttribute("stroke-width", "1.6");
      path.setAttribute("marker-end", "url(#fc-flow-arrow)");
      svg.appendChild(path);
      const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      dot.setAttribute("cx", `${sx}`);
      dot.setAttribute("cy", `${sy}`);
      dot.setAttribute("r", "4");
      dot.setAttribute("fill", "#fff");
      dot.setAttribute("stroke", BLUE);
      dot.setAttribute("stroke-width", "1.5");
      svg.appendChild(dot);
      const hotspot = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      hotspot.setAttribute("x", `${source.left}`);
      hotspot.setAttribute("y", `${source.top}`);
      hotspot.setAttribute("width", `${source.width}`);
      hotspot.setAttribute("height", `${source.height}`);
      hotspot.setAttribute("fill", "none");
      hotspot.setAttribute("stroke", BLUE);
      hotspot.setAttribute("stroke-width", "1.2");
      hotspot.setAttribute("stroke-dasharray", "4 3");
      hotspot.setAttribute("opacity", "0.9");
      svg.appendChild(hotspot);
    }
    const defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");
    defs.innerHTML = `<marker id="fc-flow-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 10 5 0 10Z" fill="${BLUE}"/></marker>`;
    svg.prepend(defs);
    this.overlay.appendChild(svg);
  }

  private drawCommentPins(): void {
    const comments = this.host.doc.comments.filter(comment => comment.pageId === this.host.page.id);
    for (const comment of comments) {
      const point = this.docToScreen({ x: comment.x, y: comment.y });
      const pin = document.createElement("button");
      pin.type = "button";
      pin.className = `fc-comment-pin${comment.resolved ? " is-resolved" : ""}`;
      pin.style.left = `${point.x}px`;
      pin.style.top = `${point.y}px`;
      pin.dataset.commentId = comment.id;
      pin.innerHTML = icon("chat", 13);
      pin.title = comment.text;
      pin.addEventListener("pointerdown", event => event.stopPropagation());
      pin.addEventListener("click", event => {
        event.stopPropagation();
        this.host.openCommentThread(comment.id);
      });
      this.overlay.appendChild(pin);
    }
  }

  private drawAnnotations(): void {
    if (this.host.mode !== "dev") return;
    const selected = this.host.selection.map(id => findNode(this.host.page.children, id)).find((node): node is DocNode => !!node);
    if (!selected) return;
    const box = this.selectionScreenBox();
    if (!box) return;
    // 间距标注：到父容器的四边距离
    const parent = findParent(this.host.page.children, selected.id);
    if (parent) {
      const parentBox = this.screenRect(parent.id);
      const lines = [
        { left: parentBox.left, top: box.top + box.height / 2, width: Math.max(0, box.left - parentBox.left), height: 0, text: fmt(selected.x) },
        { left: box.left + box.width, top: box.top + box.height / 2, width: Math.max(0, parentBox.left + parentBox.width - box.left - box.width), height: 0, text: fmt(parent.width - selected.x - selected.width) },
        { left: box.left + box.width / 2, top: parentBox.top, width: 0, height: Math.max(0, box.top - parentBox.top), text: fmt(selected.y) },
        { left: box.left + box.width / 2, top: box.top + box.height, width: 0, height: Math.max(0, parentBox.top + parentBox.height - box.top - box.height), text: fmt(parent.height - selected.y - selected.height) }
      ];
      for (const line of lines) {
        const element = document.createElement("div");
        element.className = "fc-measure";
        element.style.left = `${line.left}px`;
        element.style.top = `${line.top}px`;
        element.style.width = `${line.width}px`;
        element.style.height = `${line.height}px`;
        if (line.width) element.style.borderTop = `1px solid ${PINK}`;
        else element.style.borderLeft = `1px solid ${PINK}`;
        const label = document.createElement("span");
        label.className = "fc-measure-label";
        label.textContent = line.text;
        element.appendChild(label);
        this.overlay.appendChild(element);
      }
    }
    if (selected.annotation) {
      const note = document.createElement("div");
      note.className = "fc-annotation-note";
      note.style.left = `${box.left + box.width + 14}px`;
      note.style.top = `${box.top}px`;
      note.innerHTML = `<span class="fc-annotation-note__head">${icon("annotate", 12)} 注释</span><p>${esc(selected.annotation)}</p>`;
      this.overlay.appendChild(note);
    }
    if (selected.devStatus === "ready") {
      const status = document.createElement("div");
      status.className = "fc-dev-status";
      status.style.left = `${box.left}px`;
      status.style.top = `${box.top - 26}px`;
      status.innerHTML = `${icon("checkCircle", 12)} Ready for dev`;
      this.overlay.appendChild(status);
    }
  }

  private drawGuides(): void {
    this.guidesLayer.innerHTML = "";
    for (const guide of this.snapGuides) {
      const line = document.createElement("div");
      line.className = "fc-snap-guide";
      if (guide.axis === "x") {
        const x = this.docToScreen({ x: guide.value, y: 0 }).x;
        line.style.left = `${x}px`;
        line.style.top = "0";
        line.style.width = "1px";
        line.style.height = "100%";
      } else {
        const y = this.docToScreen({ x: 0, y: guide.value }).y;
        line.style.top = `${y}px`;
        line.style.left = "0";
        line.style.height = "1px";
        line.style.width = "100%";
      }
      this.guidesLayer.appendChild(line);
    }
  }

  /* ------------------------------------------------------------------ */
  /* 评论                                                                 */
  /* ------------------------------------------------------------------ */

  private openCommentComposer(point: Vec2): void {
    this.composer?.remove();
    const screen = this.docToScreen(point);
    const composer = document.createElement("div");
    composer.className = "fc-comment-composer";
    composer.style.left = `${screen.x}px`;
    composer.style.top = `${screen.y}px`;
    const input = document.createElement("input");
    input.type = "text";
    input.placeholder = "写下评论，回车发送";
    const send = document.createElement("button");
    send.type = "button";
    send.textContent = "发送";
    composer.append(input, send);
    this.overlay.appendChild(composer);
    this.composer = composer;
    input.focus();
    const submit = () => {
      const text = input.value.trim();
      if (text) this.host.addComment(text, point.x, point.y);
      composer.remove();
      this.composer = null;
    };
    input.addEventListener("keydown", event => {
      event.stopPropagation();
      if (event.key === "Enter") submit();
      if (event.key === "Escape") {
        composer.remove();
        this.composer = null;
      }
    });
    send.addEventListener("click", submit);
    composer.addEventListener("pointerdown", event => event.stopPropagation());
  }

  showCommentThread(id: string): void {
    this.threadLayer.innerHTML = "";
    const comment = this.host.doc.comments.find(item => item.id === id);
    if (!comment) return;
    const point = this.docToScreen({ x: comment.x, y: comment.y });
    const thread = document.createElement("div");
    thread.className = "fc-comment-thread";
    thread.style.left = `${point.x + 16}px`;
    thread.style.top = `${point.y - 8}px`;
    thread.innerHTML = `
      <header><span class="fc-avatar fc-avatar--tiny">M</span><strong>${esc(comment.author)}</strong></header>
      <p>${esc(comment.text)}</p>
      <footer>
        <button type="button" data-action="resolve">${comment.resolved ? "重新打开" : "标记已解决"}</button>
        <button type="button" data-action="delete">删除</button>
        <button type="button" data-action="close">关闭</button>
      </footer>`;
    thread.addEventListener("pointerdown", event => event.stopPropagation());
    thread.querySelector('[data-action="resolve"]')?.addEventListener("click", () => {
      this.host.resolveComment(id);
      thread.remove();
    });
    thread.querySelector('[data-action="delete"]')?.addEventListener("click", () => {
      this.host.deleteComment(id);
      thread.remove();
    });
    thread.querySelector('[data-action="close"]')?.addEventListener("click", () => thread.remove());
    this.threadLayer.appendChild(thread);
  }

  /* ------------------------------------------------------------------ */
  /* 几何同步                                                             */
  /* ------------------------------------------------------------------ */

  /**
   * 把浏览器计算出的盒子写回模型。
   * 自动布局、Hug 高度、文本换行之后的真实尺寸都在这里生效，
   * 面板、导出和序列化拿到的是「看到的尺寸」。
   */
  private syncGeometry(): void {
    const elements = this.world.querySelectorAll<HTMLElement>("[data-node-id]");
    for (const element of elements) {
      const id = element.dataset.nodeId;
      if (!id || id.includes(":")) continue;
      const node = findNode(this.host.page.children, id);
      if (!node || node.visible === false) continue;
      if (!element.offsetParent && element !== this.world) continue;
      const width = element.offsetWidth;
      const height = element.offsetHeight;
      if (!width && !height) continue;
      node.x = round(element.offsetLeft, 2);
      node.y = round(element.offsetTop, 2);
      node.width = round(width, 2);
      node.height = round(height, 2);
    }
  }

  /* ------------------------------------------------------------------ */
  /* 开发辅助                                                             */
  /* ------------------------------------------------------------------ */

  getViewport(): { zoom: number; pan: Vec2 } {
    return { zoom: this.zoom, pan: { ...this.pan } };
  }

  setViewport(zoom: number, pan: Vec2): void {
    this.zoom = clamp(zoom, 0.02, 32);
    this.pan = { ...pan };
    this.world.style.transform = `translate(${this.pan.x}px, ${this.pan.y}px) scale(${this.zoom})`;
    this.renderOverlay();
  }

  /** 命中测试（供面板里「滚动到节点」使用）。 */
  hitTest(clientX: number, clientY: number): DocNode | null {
    const element = document.elementFromPoint(clientX, clientY)?.closest<HTMLElement>("[data-node-id]") ?? null;
    return element ? findNode(this.host.page.children, element.dataset.nodeId ?? "") : null;
  }

  /** 为演示文稿渲染一个干净画板。 */
  renderPresentationFrame(frame: DocNode): HTMLElement {
    return renderNode(this.host.doc, frame, { mode: "presentation", identify: true });
  }

}

