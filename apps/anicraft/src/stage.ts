/**
 * 舞台视图：把当前帧渲染到 Canvas，并承担选择、移动、缩放、旋转、钢笔/铅笔/形状绘制、
 * 吸管、油漆桶、橡皮擦、抓手、缩放等工具交互。
 *
 * 坐标约定：舞台坐标以画板左上角为 0,0；Canvas 里通过 scale/offset 映射到屏幕。
 */
import { paintScene } from "./render";
import {
  clamp,
  createElement,
  elementCorners,
  keyframeAt,
  layerById,
  localHalfExtents,
  resolvedElements,
  stagePointToLocal,
  starPolygon,
  type Doc,
  type Element,
  type Vec2
} from "./model";

export type ToolId =
  | "select"
  | "subselect"
  | "transform"
  | "lasso"
  | "pen"
  | "text"
  | "line"
  | "rect"
  | "oval"
  | "star"
  | "pencil"
  | "brush"
  | "bucket"
  | "eyedropper"
  | "eraser"
  | "hand"
  | "zoom";

export interface Selection {
  layerId: string;
  keyframeStart: number;
  elementId: string;
}

export interface StageState {
  doc: Doc;
  frame: number;
  tool: ToolId;
  selection: Selection | null;
  selectedLayerId: string;
  zoom: number;
  onion: boolean;
}

export interface StageHooks {
  state(): StageState;
  setZoom(zoom: number): void;
  setSelection(selection: Selection | null): void;
  setSelectedLayer(layerId: string): void;
  beginEdit(label: string): void;
  mutateElement(selection: Selection, mutate: (element: Element) => void, live?: boolean): void;
  addElement(layerId: string, element: Element, label: string): Selection | null;
  removeElement(selection: Selection, label: string): void;
  fillColor(): string;
  strokeColor(): string;
  strokeWidth(): number;
  setFill(color: string): void;
  setStroke(color: string, width?: number): void;
  commitEdit(): void;
  setFrame(frame: number): void;
  refresh(): void;
  status(message: string): void;
  toast(message: string): void;
  requestFitZoom(): void;
}

interface DragState {
  kind: "move" | "scale" | "rotate" | "pan" | "draw" | "pencil" | "anchor" | "lasso";
  start: Vec2;
  last: Vec2;
  selection: Selection | null;
  original: Element | null;
  handle: string;
  moved: boolean;
  points: Vec2[];
  startPan: Vec2;
  startClient: Vec2;
  line: boolean;
  anchorIndex: number;
  drawKind: Element["kind"] | null;
}

const HANDLE_SIZE = 8;
const MIN_ZOOM = 10;
const MAX_ZOOM = 400;

function cloneDragBase(): DragState {
  return {
    kind: "move",
    start: { x: 0, y: 0 },
    last: { x: 0, y: 0 },
    selection: null,
    original: null,
    handle: "",
    moved: false,
    points: [],
    startPan: { x: 0, y: 0 },
    startClient: { x: 0, y: 0 },
    line: false,
    anchorIndex: -1,
    drawKind: null
  };
}

/** Chaikin 平滑，用于铅笔工具的曲线拟合。 */
function smoothPolyline(points: Vec2[], iterations = 2): Vec2[] {
  let result = points;
  for (let pass = 0; pass < iterations; pass++) {
    if (result.length < 3) break;
    const next: Vec2[] = [result[0]];
    for (let i = 0; i < result.length - 1; i++) {
      const a = result[i];
      const b = result[i + 1];
      next.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 });
      next.push({ x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 });
    }
    next.push(result[result.length - 1]);
    result = next;
  }
  return result;
}

export class StageView {
  public root: HTMLElement;
  public canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private hooks: StageHooks;
  private zoomLabel: HTMLElement;
  private pan: Vec2 = { x: 0, y: 0 };
  private drag: DragState | null = null;
  private preview: Element | null = null;
  private penPoints: Vec2[] = [];
  private penHover: Vec2 | null = null;
  private lassoPoints: Vec2[] = [];
  private pointer: Vec2 = { x: 0, y: 0 };
  private raf = 0;
  private renderedAt = 0;

  constructor(container: HTMLElement, hooks: StageHooks) {
    this.hooks = hooks;
    this.root = document.createElement("div");
    this.root.className = "ac-stage";
    this.root.innerHTML = `<canvas class="ac-stage__canvas" aria-label="Stage"></canvas><span class="ac-stage__zoom" id="ac-zoom">68%</span>`;
    container.appendChild(this.root);
    this.canvas = this.root.querySelector<HTMLCanvasElement>(".ac-stage__canvas")!;
    this.ctx = this.canvas.getContext("2d")!;
    this.zoomLabel = this.root.querySelector<HTMLElement>(".ac-stage__zoom")!;

    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    this.canvas.addEventListener("pointermove", this.onPointerMove);
    this.canvas.addEventListener("pointerup", this.onPointerUp);
    this.canvas.addEventListener("pointercancel", this.onPointerUp);
    this.canvas.addEventListener("pointerleave", this.onPointerLeave);
    this.canvas.addEventListener("wheel", this.onWheel, { passive: false });
    this.canvas.addEventListener("contextmenu", event => event.preventDefault());
    this.canvas.addEventListener("dblclick", () => {
      if (this.hooks.state().tool === "pen") this.finishPen();
    });

    const observer = new ResizeObserver(() => {
      this.resize();
      this.render();
    });
    observer.observe(this.root);
    window.addEventListener("resize", () => {
      this.resize();
      this.render();
    });
    this.resize();
  }

  get stageWidth(): number {
    return this.root.clientWidth;
  }

  get stageHeight(): number {
    return this.root.clientHeight;
  }

  get lastRenderMs(): number {
    return this.renderedAt;
  }

  /** 适应窗口所需的百分比比例（由 App 用于「Fit in window」）。 */
  fitZoom(): number {
    const { doc } = this.hooks.state();
    const availableW = Math.max(120, this.root.clientWidth - 120);
    const availableH = Math.max(80, this.root.clientHeight - 120);
    return Math.max(
      MIN_ZOOM,
      Math.min(MAX_ZOOM, Math.floor(Math.min(availableW / doc.width, availableH / doc.height) * 100))
    );
  }

  resetPan(): void {
    this.pan = { x: 0, y: 0 };
    this.render();
  }

  hasPendingPen(): boolean {
    return this.penPoints.length > 0;
  }

  /** Esc：取消正在进行的钢笔/套索/绘制。 */
  cancelPending(): boolean {
    const pending = this.penPoints.length > 0 || this.preview !== null || this.lassoPoints.length > 0;
    this.penPoints = [];
    this.lassoPoints = [];
    this.preview = null;
    this.drag = null;
    this.render();
    return pending;
  }

  finishPen(): void {
    if (this.penPoints.length < 2) {
      this.penPoints = [];
      this.render();
      return;
    }
    const points = [...this.penPoints];
    this.penPoints = [];
    this.commitPath(points, false);
    this.render();
  }

  /* ------------------------------------------------------------------ 视图 */

  private resize(): void {
    const dpr = window.devicePixelRatio || 1;
    const width = Math.max(1, this.root.clientWidth);
    const height = Math.max(1, this.root.clientHeight);
    if (this.canvas.width !== Math.round(width * dpr) || this.canvas.height !== Math.round(height * dpr)) {
      this.canvas.width = Math.round(width * dpr);
      this.canvas.height = Math.round(height * dpr);
    }
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
  }

  private viewScale(): number {
    return this.hooks.state().zoom / 100;
  }

  private offsets(): Vec2 {
    const { doc } = this.hooks.state();
    const scale = this.viewScale();
    return {
      x: Math.round((this.root.clientWidth - doc.width * scale) / 2 + this.pan.x),
      y: Math.round((this.root.clientHeight - doc.height * scale) / 2 + this.pan.y)
    };
  }

  private toStage(clientX: number, clientY: number): Vec2 {
    const rect = this.canvas.getBoundingClientRect();
    const offset = this.offsets();
    const scale = this.viewScale();
    return { x: (clientX - rect.left - offset.x) / scale, y: (clientY - rect.top - offset.y) / scale };
  }

  private toScreen(point: Vec2): Vec2 {
    const offset = this.offsets();
    const scale = this.viewScale();
    return { x: point.x * scale + offset.x, y: point.y * scale + offset.y };
  }

  private selectedResolved(): Element | null {
    const { doc, frame, selection } = this.hooks.state();
    if (!selection) return null;
    const layer = layerById(doc, selection.layerId);
    if (!layer) return null;
    const { elements } = resolvedElements(doc, layer, frame);
    return elements.find(element => element.id === selection.elementId) ?? null;
  }

  private activeKeyframe(layerId: string): ReturnType<typeof keyframeAt> {
    const { doc, frame } = this.hooks.state();
    const layer = layerById(doc, layerId);
    if (!layer || layer.locked) return null;
    return keyframeAt(layer, frame);
  }

  /* ------------------------------------------------------------------ 渲染 */

  schedule(): void {
    if (this.raf) return;
    this.raf = requestAnimationFrame(() => {
      this.raf = 0;
      this.render();
    });
  }

  render(): void {
    const started = performance.now();
    const { doc, frame, zoom, onion, tool, selection } = this.hooks.state();
    const dpr = window.devicePixelRatio || 1;
    const width = this.root.clientWidth;
    const height = this.root.clientHeight;
    const ctx = this.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#2b2a31";
    ctx.fillRect(0, 0, width, height);

    const scale = zoom / 100;
    const offset = this.offsets();

    ctx.save();
    ctx.translate(offset.x, offset.y);
    ctx.scale(scale, scale);

    // 画板阴影 + 底色
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.55)";
    ctx.shadowBlur = 18 / scale;
    ctx.shadowOffsetY = 4 / scale;
    ctx.fillStyle = doc.background;
    ctx.fillRect(0, 0, doc.width, doc.height);
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, doc.width, doc.height);
    ctx.clip();
    if (onion) {
      const { selectedLayerId } = this.hooks.state();
      const scene = doc.scenes[doc.activeScene];
      const duration = Math.max(
        1,
        ...scene.layers.map(layer =>
          layer.keyframes.reduce((end, keyframe) => Math.max(end, keyframe.start + keyframe.length - 1), 0)
        )
      );
      const layer = scene.layers.find(candidate => candidate.id === selectedLayerId);
      if (layer) {
        for (const delta of [-2, -1, 1, 2]) {
          const ghostFrame = frame + delta;
          if (ghostFrame < 1 || ghostFrame > duration) continue;
          paintScene(ctx, doc, { frame: ghostFrame, alpha: delta < 0 ? 0.28 : 0.2, layers: [layer] });
        }
      }
    }
    paintScene(ctx, doc, { frame });
    ctx.restore();

    // 画板描边
    ctx.strokeStyle = "rgba(0,0,0,0.6)";
    ctx.lineWidth = 1 / scale;
    ctx.strokeRect(0, 0, doc.width, doc.height);

    if (selection) this.drawSelection(ctx, scale, tool);
    if (this.preview) this.drawPreview(ctx, scale);
    this.drawPen(ctx, scale);
    this.drawLasso(ctx, scale);
    ctx.restore();

    this.zoomLabel.textContent = `${Math.round(zoom)}%`;
    this.renderedAt = performance.now() - started;
  }

  private drawSelection(ctx: CanvasRenderingContext2D, scale: number, tool: ToolId): void {
    const element = this.selectedResolved();
    if (!element) return;
    const corners = elementCorners(element);
    const line = 1 / scale;

    ctx.save();
    ctx.lineWidth = line * 1.25;
    ctx.strokeStyle = "rgba(64,140,255,0.95)";
    ctx.beginPath();
    ctx.moveTo(corners[0].x, corners[0].y);
    for (let i = 1; i < corners.length; i++) ctx.lineTo(corners[i].x, corners[i].y);
    ctx.closePath();
    ctx.stroke();

    if (tool === "subselect" && element.kind === "path" && element.points) {
      ctx.strokeStyle = "rgba(64,140,255,0.35)";
      ctx.lineWidth = line;
      ctx.beginPath();
      for (let i = 0; i < element.points.length; i++) {
        const point = element.points[i];
        const stageX =
          element.x +
          (point.x * element.scaleX * Math.cos((element.rotation * Math.PI) / 180) -
            point.y * element.scaleY * Math.sin((element.rotation * Math.PI) / 180));
        const stageY =
          element.y +
          (point.x * element.scaleX * Math.sin((element.rotation * Math.PI) / 180) +
            point.y * element.scaleY * Math.cos((element.rotation * Math.PI) / 180));
        if (i === 0) ctx.moveTo(stageX, stageY);
        else ctx.lineTo(stageX, stageY);
      }
      if (element.closed) ctx.closePath();
      ctx.stroke();
      for (let i = 0; i < element.points.length; i++) {
        const point = this.localToStage(element, element.points[i]);
        this.squareHandle(ctx, point, 5 * line, "#ffffff", "rgba(64,140,255,0.95)");
      }
    }

    if (tool === "transform") {
      for (const corner of corners)
        this.squareHandle(ctx, corner, HANDLE_SIZE * line, "#ffffff", "rgba(64,140,255,0.95)");
      for (let i = 0; i < 4; i++) {
        const a = corners[i];
        const b = corners[(i + 1) % 4];
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        this.squareHandle(ctx, mid, (HANDLE_SIZE - 1) * line, "#ffffff", "rgba(64,140,255,0.95)");
      }
      const rotatePoint = this.rotateHandlePoint(element);
      ctx.strokeStyle = "rgba(64,140,255,0.8)";
      ctx.lineWidth = line;
      ctx.beginPath();
      ctx.moveTo((corners[0].x + corners[1].x) / 2, (corners[0].y + corners[1].y) / 2);
      ctx.lineTo(rotatePoint.x, rotatePoint.y);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rotatePoint.x, rotatePoint.y, 4.5 * line, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.strokeStyle = "rgba(64,140,255,0.95)";
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(element.x, element.y, 3 * line, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(64,140,255,0.95)";
      ctx.stroke();
    }
    ctx.restore();
  }

  private localToStage(element: Element, point: Vec2): Vec2 {
    const radians = (element.rotation * Math.PI) / 180;
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);
    const sx = point.x * element.scaleX;
    const sy = point.y * element.scaleY;
    return { x: element.x + sx * cos - sy * sin, y: element.y + sx * sin + sy * cos };
  }

  private rotateHandlePoint(element: Element): Vec2 {
    const corners = elementCorners(element);
    const topMid = { x: (corners[0].x + corners[1].x) / 2, y: (corners[0].y + corners[1].y) / 2 };
    const center = { x: element.x, y: element.y };
    const dx = topMid.x - center.x;
    const dy = topMid.y - center.y;
    const length = Math.hypot(dx, dy) || 1;
    const offset = 20 / this.viewScale();
    return { x: topMid.x + (dx / length) * offset, y: topMid.y + (dy / length) * offset };
  }

  private squareHandle(ctx: CanvasRenderingContext2D, point: Vec2, size: number, fill: string, stroke: string): void {
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1 / this.viewScale();
    ctx.beginPath();
    ctx.rect(point.x - size / 2, point.y - size / 2, size, size);
    ctx.fill();
    ctx.stroke();
  }

  private drawPreview(ctx: CanvasRenderingContext2D, scale: number): void {
    const preview = this.preview;
    if (!preview) return;
    ctx.save();
    ctx.strokeStyle = "rgba(138,94,249,0.95)";
    ctx.lineWidth = 1 / scale;
    ctx.setLineDash([4 / scale, 3 / scale]);
    const corners = elementCorners(preview);
    if (preview.kind === "path" && preview.points && preview.points.length > 1) {
      ctx.beginPath();
      preview.points.forEach((point, index) => {
        const stage = this.localToStage(preview, point);
        if (index === 0) ctx.moveTo(stage.x, stage.y);
        else ctx.lineTo(stage.x, stage.y);
      });
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(corners[0].x, corners[0].y);
      for (let i = 1; i < corners.length; i++) ctx.lineTo(corners[i].x, corners[i].y);
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawPen(ctx: CanvasRenderingContext2D, scale: number): void {
    if (this.penPoints.length === 0) return;
    ctx.save();
    ctx.strokeStyle = "rgba(138,94,249,0.95)";
    ctx.lineWidth = 1.4 / scale;
    ctx.beginPath();
    this.penPoints.forEach((point, index) => {
      if (index === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    if (this.penHover) ctx.lineTo(this.penHover.x, this.penHover.y);
    ctx.stroke();
    for (const point of this.penPoints) this.squareHandle(ctx, point, 5 / scale, "#ffffff", "rgba(138,94,249,0.95)");
    ctx.restore();
  }

  private drawLasso(ctx: CanvasRenderingContext2D, scale: number): void {
    if (this.lassoPoints.length < 2) return;
    ctx.save();
    ctx.strokeStyle = "rgba(138,94,249,0.9)";
    ctx.fillStyle = "rgba(138,94,249,0.08)";
    ctx.lineWidth = 1 / scale;
    ctx.beginPath();
    this.lassoPoints.forEach((point, index) => {
      if (index === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  /* ------------------------------------------------------------------ 指针交互 */

  private onPointerDown = (event: PointerEvent) => {
    if (event.button === 1 || (event.button === 0 && this.hooks.state().tool === "hand")) {
      event.preventDefault();
      this.canvas.setPointerCapture(event.pointerId);
      this.drag = {
        ...cloneDragBase(),
        kind: "pan",
        start: this.toStage(event.clientX, event.clientY),
        last: this.toStage(event.clientX, event.clientY),
        startClient: { x: event.clientX, y: event.clientY },
        startPan: { ...this.pan }
      };
      return;
    }
    if (event.button !== 0) return;
    const state = this.hooks.state();
    const point = this.toStage(event.clientX, event.clientY);
    this.canvas.setPointerCapture(event.pointerId);

    if (state.tool === "zoom") {
      const next = clamp(event.altKey ? state.zoom - 25 : state.zoom + 25, MIN_ZOOM, MAX_ZOOM);
      this.hooks.setZoom(next);
      return;
    }

    if (state.tool === "transform" && state.selection) {
      const handle = this.hitHandle(event);
      if (handle) {
        const element = this.selectedResolved();
        if (element) {
          this.hooks.beginEdit(handle === "rotate" ? "Rotate element" : "Scale element");
          this.drag = {
            ...cloneDragBase(),
            kind: handle === "rotate" ? "rotate" : "scale",
            start: point,
            last: point,
            handle,
            selection: { ...state.selection },
            original: { ...element }
          };
          return;
        }
      }
    }

    if (state.tool === "subselect" && state.selection) {
      const element = this.selectedResolved();
      if (element?.kind === "path" && element.points) {
        for (let i = 0; i < element.points.length; i++) {
          const stage = this.localToStage(element, element.points[i]);
          const screen = this.toScreen(stage);
          if (Math.hypot(screen.x - event.clientX, screen.y - event.clientY) <= 8) {
            this.hooks.beginEdit("Move anchor");
            this.drag = {
              ...cloneDragBase(),
              kind: "anchor",
              start: point,
              last: point,
              anchorIndex: i,
              selection: { ...state.selection },
              original: { ...element, points: element.points.map(p => ({ ...p })) }
            };
            return;
          }
        }
      }
    }

    if (state.tool === "pen") {
      this.penPoints.push(point);
      this.penHover = point;
      this.hooks.status("Click to add points · Double-click or Enter to finish · Esc to cancel");
      this.render();
      return;
    }

    if (state.tool === "lasso") {
      this.lassoPoints = [point];
      this.drag = { ...cloneDragBase(), kind: "lasso", start: point, last: point, points: [point] };
      return;
    }

    if (state.tool === "text") {
      this.addTextAt(point);
      return;
    }

    if (["rect", "oval", "line", "star", "pencil", "brush"].includes(state.tool)) {
      this.beginDraw(state.tool, point);
      return;
    }

    if (state.tool === "bucket" || state.tool === "eyedropper" || state.tool === "eraser") {
      this.applyPaintTool(state.tool, point);
      return;
    }

    // 选择 / 子选择 / 变换：先命中元素，再决定拖动
    const hit = this.hitElement(point);
    if (hit) {
      const selection: Selection = {
        layerId: hit.layerId,
        keyframeStart: hit.keyframeStart,
        elementId: hit.elementId
      };
      this.hooks.setSelection(selection);
      this.hooks.setSelectedLayer(hit.layerId);
      this.drag = {
        ...cloneDragBase(),
        kind: "move",
        start: point,
        last: point,
        selection,
        original: { ...hit.element }
      };
      return;
    }
    this.hooks.setSelection(null);
  };

  private onPointerMove = (event: PointerEvent) => {
    this.pointer = this.toStage(event.clientX, event.clientY);
    const state = this.hooks.state();

    if (state.tool === "pen" && this.penPoints.length > 0) {
      this.penHover = this.pointer;
      this.render();
      return;
    }

    const drag = this.drag;
    if (!drag) return;

    const point = this.pointer;
    if (drag.kind === "pan") {
      this.pan = {
        x: drag.startPan.x + (event.clientX - drag.startClient.x),
        y: drag.startPan.y + (event.clientY - drag.startClient.y)
      };
      this.render();
      return;
    }
    if (drag.kind === "lasso") {
      drag.points.push(point);
      this.lassoPoints = drag.points;
      this.render();
      return;
    }
    if (drag.kind === "draw") {
      this.updateDraw(drag, point, event.shiftKey);
      this.render();
      return;
    }
    if (drag.kind === "pencil") {
      const last = drag.points[drag.points.length - 1];
      if (!last || Math.hypot(point.x - last.x, point.y - last.y) > 2 / this.viewScale())
        drag.points.push({ ...point });
      this.preview = this.pencilPreview(drag.points);
      this.render();
      return;
    }
    if (drag.kind === "move" && drag.selection && drag.original) {
      const dx = point.x - drag.start.x;
      const dy = point.y - drag.start.y;
      if (!drag.moved && Math.hypot(dx, dy) * this.viewScale() < 3) return;
      if (!drag.moved) {
        drag.moved = true;
        this.hooks.beginEdit("Move element");
      }
      const original = drag.original;
      this.hooks.mutateElement(drag.selection, element => {
        element.x = original.x + dx;
        element.y = original.y + dy;
      });
      this.render();
      return;
    }
    if (drag.kind === "scale" && drag.selection && drag.original) {
      this.applyScale(drag, point, event.shiftKey);
      this.render();
      return;
    }
    if (drag.kind === "rotate" && drag.selection && drag.original) {
      const original = drag.original;
      const startAngle = Math.atan2(drag.start.y - original.y, drag.start.x - original.x);
      const angle = Math.atan2(point.y - original.y, point.x - original.x);
      let rotation = original.rotation + ((angle - startAngle) * 180) / Math.PI;
      if (event.shiftKey) rotation = Math.round(rotation / 15) * 15;
      this.hooks.mutateElement(drag.selection, element => {
        element.rotation = Number(rotation.toFixed(1));
      });
      this.render();
      return;
    }
    if (drag.kind === "anchor" && drag.selection && drag.original?.points) {
      const original = drag.original;
      const local = stagePointToLocal(original, point);
      this.hooks.mutateElement(drag.selection, element => {
        if (!element.points) return;
        element.points[drag.anchorIndex] = { x: Number(local.x.toFixed(2)), y: Number(local.y.toFixed(2)) };
      });
      this.render();
    }
  };

  private onPointerUp = (_event: PointerEvent) => {
    const drag = this.drag;
    this.drag = null;
    if (!drag) return;

    if (drag.kind === "lasso") {
      this.lassoPoints = [];
      const polygon = drag.points;
      if (polygon.length > 2) {
        const hit = this.hitElementInPolygon(polygon);
        if (hit) {
          this.hooks.setSelection({ layerId: hit.layerId, keyframeStart: hit.keyframeStart, elementId: hit.elementId });
          this.hooks.setSelectedLayer(hit.layerId);
        } else {
          this.hooks.toast("Nothing inside the lasso");
        }
      }
      this.render();
      return;
    }
    if (drag.kind === "draw" && this.preview) {
      const preview = this.preview;
      this.preview = null;
      const layerId = this.targetLayerId();
      if (drag.line || preview.w > 2 || preview.h > 2 || preview.kind === "path") {
        const selection = this.hooks.addElement(layerId, preview, `Draw ${preview.name.toLowerCase()}`);
        if (selection) this.hooks.setSelection(selection);
        this.hooks.refresh();
      }
      return;
    }
    if (drag.kind === "pencil" && drag.points.length > 2) {
      this.preview = null;
      this.commitPath(drag.points, false);
      return;
    }
    if (drag.kind === "move" && drag.moved) {
      this.hooks.commitEdit();
      this.hooks.refresh();
    }
    if (drag.kind === "scale" || drag.kind === "rotate" || drag.kind === "anchor") {
      this.hooks.commitEdit();
      this.hooks.refresh();
    }
    this.preview = null;
    this.render();
  };

  private onPointerLeave = () => {
    if (this.drag?.kind === "pan") return;
    this.penHover = null;
    this.render();
  };

  private onWheel = (event: WheelEvent) => {
    event.preventDefault();
    const state = this.hooks.state();
    if (event.ctrlKey || event.metaKey) {
      const next = clamp(state.zoom + (event.deltaY < 0 ? 5 : -5), MIN_ZOOM, MAX_ZOOM);
      this.hooks.setZoom(next);
      return;
    }
    this.pan = { x: this.pan.x - event.deltaX, y: this.pan.y - event.deltaY };
    this.render();
  };

  /* ------------------------------------------------------------------ 命中测试 */

  private hitElement(point: Vec2) {
    const { doc, frame } = this.hooks.state();
    for (const layer of doc.scenes[doc.activeScene].layers) {
      if (!layer.visible || layer.locked) continue;
      const { keyframe, elements } = resolvedElements(doc, layer, frame);
      if (!keyframe) continue;
      for (let i = elements.length - 1; i >= 0; i--) {
        const element = elements[i];
        if (this.contains(element, point)) {
          return { layerId: layer.id, keyframeStart: keyframe.start, elementId: element.id, element };
        }
      }
    }
    return null;
  }

  private hitElementInPolygon(polygon: Vec2[]) {
    const { doc, frame } = this.hooks.state();
    for (const layer of doc.scenes[doc.activeScene].layers) {
      if (!layer.visible || layer.locked) continue;
      const { keyframe, elements } = resolvedElements(doc, layer, frame);
      if (!keyframe) continue;
      for (let i = elements.length - 1; i >= 0; i--) {
        const element = elements[i];
        if (pointInPolygonArray({ x: element.x, y: element.y }, polygon)) {
          return { layerId: layer.id, keyframeStart: keyframe.start, elementId: element.id, element };
        }
      }
    }
    return null;
  }

  private contains(element: Element, point: Vec2): boolean {
    const local = stagePointToLocal(element, point);
    if (element.kind === "ellipse") {
      const hw = element.w / 2;
      const hh = element.h / 2;
      return (local.x * local.x) / (hw * hw) + (local.y * local.y) / (hh * hh) <= 1;
    }
    if (element.kind === "path" && element.points) {
      if (element.closed && pointInPolygonArray(local, element.points)) return true;
      const tolerance = Math.max(8, element.strokeWidth * 2);
      for (let i = 1; i < element.points.length; i++) {
        if (distanceToSegment(local, element.points[i - 1], element.points[i]) <= tolerance) return true;
      }
      return false;
    }
    if (element.kind === "star") {
      return pointInPolygonArray(local, starPolygon(element.w, element.h));
    }
    return Math.abs(local.x) <= element.w / 2 && Math.abs(local.y) <= element.h / 2;
  }

  private hitHandle(event: PointerEvent): string {
    const element = this.selectedResolved();
    if (!element) return "";
    const corners = elementCorners(element);
    const handles: Array<[string, Vec2]> = [
      ["nw", corners[0]],
      ["ne", corners[1]],
      ["se", corners[2]],
      ["sw", corners[3]],
      ["n", midpoint(corners[0], corners[1])],
      ["e", midpoint(corners[1], corners[2])],
      ["s", midpoint(corners[2], corners[3])],
      ["w", midpoint(corners[3], corners[0])],
      ["rotate", this.rotateHandlePoint(element)]
    ];
    for (const [name, point] of handles) {
      const screen = this.toScreen(point);
      if (Math.hypot(screen.x - event.clientX, screen.y - event.clientY) <= HANDLE_SIZE + 3) return name;
    }
    return "";
  }

  /* ------------------------------------------------------------------ 变换 */

  private applyScale(drag: DragState, point: Vec2, uniform: boolean): void {
    const original = drag.original;
    if (!original || !drag.selection) return;
    const { hw, hh } = localHalfExtents(original);
    const radians = (-original.rotation * Math.PI) / 180;
    const dx = point.x - original.x;
    const dy = point.y - original.y;
    const rx = dx * Math.cos(radians) - dy * Math.sin(radians);
    const ry = dx * Math.sin(radians) + dy * Math.cos(radians);
    const horizontal = drag.handle.includes("e") || drag.handle.includes("w");
    const vertical = drag.handle.includes("n") || drag.handle.includes("s");
    let scaleX = original.scaleX;
    let scaleY = original.scaleY;
    if (horizontal) scaleX = Math.max(0.02, Math.abs(rx) / hw);
    if (vertical) scaleY = Math.max(0.02, Math.abs(ry) / hh);
    if (uniform && horizontal && vertical) {
      const ratio = Math.max(Math.max(0.02, Math.abs(rx) / hw), Math.max(0.02, Math.abs(ry) / hh));
      scaleX = ratio;
      scaleY = ratio;
    }
    this.hooks.mutateElement(drag.selection, element => {
      element.scaleX = Number(scaleX.toFixed(3));
      element.scaleY = Number(scaleY.toFixed(3));
    });
  }

  /* ------------------------------------------------------------------ 绘制工具 */

  private targetLayerId(): string {
    const state = this.hooks.state();
    return state.selection?.layerId ?? state.doc.scenes[state.doc.activeScene].layers[0]?.id ?? "";
  }

  private beginDraw(tool: ToolId, point: Vec2): void {
    const layerId = this.targetLayerId();
    if (!this.activeKeyframe(layerId)) {
      this.hooks.toast("Select a layer with a keyframe at this frame");
      return;
    }
    if (tool === "pencil" || tool === "brush") {
      this.drag = { ...cloneDragBase(), kind: "pencil", start: point, last: point, points: [point] };
      this.preview = this.pencilPreview(this.drag.points);
      return;
    }
    const kind: Element["kind"] =
      tool === "rect" ? "rect" : tool === "oval" ? "ellipse" : tool === "star" ? "star" : "path";
    const element =
      tool === "line"
        ? createElement("path", {
            points: [
              { x: 0, y: 0 },
              { x: 0, y: 0 }
            ],
            closed: false,
            fill: "transparent",
            stroke: this.hooks.strokeColor(),
            strokeWidth: Math.max(1, this.hooks.strokeWidth()),
            x: point.x,
            y: point.y
          })
        : createElement(kind, {
            x: point.x,
            y: point.y,
            w: 0,
            h: 0,
            fill: this.hooks.fillColor(),
            stroke: this.hooks.strokeColor(),
            strokeWidth: this.hooks.strokeWidth()
          });
    this.preview = element;
    this.drag = {
      ...cloneDragBase(),
      kind: "draw",
      start: point,
      last: point,
      drawKind: element.kind,
      original: element,
      line: tool === "line"
    };
  }

  private updateDraw(drag: DragState, point: Vec2, shift: boolean): void {
    const element = this.preview;
    if (!element || !drag.original) return;
    if (drag.line) {
      element.x = (drag.start.x + point.x) / 2;
      element.y = (drag.start.y + point.y) / 2;
      element.w = Math.abs(point.x - drag.start.x);
      element.h = Math.abs(point.y - drag.start.y);
      const end = shift ? this.constrainLine(drag.start, point) : point;
      element.points = [
        { x: drag.start.x - element.x, y: drag.start.y - element.y },
        { x: end.x - element.x, y: end.y - element.y }
      ];
      return;
    }
    let width = Math.abs(point.x - drag.start.x);
    let height = Math.abs(point.y - drag.start.y);
    if (shift) {
      const size = Math.max(width, height);
      width = size;
      height = size;
    }
    element.x = shift
      ? drag.start.x + Math.sign(point.x - drag.start.x || 1) * (width / 2)
      : drag.start.x + (point.x - drag.start.x) / 2;
    element.y = shift
      ? drag.start.y + Math.sign(point.y - drag.start.y || 1) * (height / 2)
      : drag.start.y + (point.y - drag.start.y) / 2;
    element.w = Math.max(2, width);
    element.h = Math.max(2, height);
  }

  /** Shift：把线段吸附到 45° 方向。 */
  private constrainLine(start: Vec2, point: Vec2): Vec2 {
    const dx = point.x - start.x;
    const dy = point.y - start.y;
    const angle = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
    const length = Math.hypot(dx, dy);
    return { x: start.x + Math.cos(angle) * length, y: start.y + Math.sin(angle) * length };
  }

  private pencilPreview(points: Vec2[]): Element {
    const smoothed = smoothPolyline(points);
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const point of smoothed) {
      minX = Math.min(minX, point.x);
      minY = Math.min(minY, point.y);
      maxX = Math.max(maxX, point.x);
      maxY = Math.max(maxY, point.y);
    }
    const center = { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };
    return createElement("path", {
      name: "Pencil line",
      x: center.x,
      y: center.y,
      points: smoothed.map(point => ({ x: point.x - center.x, y: point.y - center.y })),
      closed: false,
      fill: "transparent",
      stroke: this.hooks.strokeColor(),
      strokeWidth: Math.max(1, this.hooks.strokeWidth())
    });
  }

  private commitPath(points: Vec2[], closed: boolean): void {
    const layerId = this.targetLayerId();
    if (!this.activeKeyframe(layerId)) {
      this.hooks.toast("Select a layer with a keyframe at this frame");
      return;
    }
    const smoothed = smoothPolyline(points);
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const point of smoothed) {
      minX = Math.min(minX, point.x);
      minY = Math.min(minY, point.y);
      maxX = Math.max(maxX, point.x);
      maxY = Math.max(maxY, point.y);
    }
    const center = { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };
    const element = createElement("path", {
      name: "Path",
      x: center.x,
      y: center.y,
      points: smoothed.map(point => ({ x: point.x - center.x, y: point.y - center.y })),
      closed,
      fill: closed ? this.hooks.fillColor() : "transparent",
      stroke: this.hooks.strokeColor(),
      strokeWidth: Math.max(1, this.hooks.strokeWidth())
    });
    const selection = this.hooks.addElement(layerId, element, "Draw path");
    if (selection) this.hooks.setSelection(selection);
    this.hooks.refresh();
  }

  private addTextAt(point: Vec2): void {
    const layerId = this.targetLayerId();
    if (!this.activeKeyframe(layerId)) {
      this.hooks.toast("Select a layer with a keyframe at this frame");
      return;
    }
    const element = createElement("text", {
      name: "Text",
      x: point.x,
      y: point.y,
      w: 200,
      h: 60,
      fill: this.hooks.fillColor(),
      stroke: "rgba(0,0,0,0)",
      strokeWidth: 0,
      text: "Text",
      fontSize: 56
    });
    const selection = this.hooks.addElement(layerId, element, "Add text");
    if (selection) this.hooks.setSelection(selection);
    this.hooks.refresh();
  }

  private applyPaintTool(tool: ToolId, point: Vec2): void {
    const hit = this.hitElement(point);
    if (!hit) {
      this.hooks.toast(tool === "bucket" ? "Nothing to fill here" : "No object under the cursor");
      return;
    }
    if (tool === "eyedropper") {
      const color = hit.element.gradient?.stops[hit.element.gradient.stops.length - 1]?.color ?? hit.element.fill;
      this.hooks.setFill(color);
      this.hooks.toast(`Picked ${color}`);
      return;
    }
    const selection: Selection = { layerId: hit.layerId, keyframeStart: hit.keyframeStart, elementId: hit.elementId };
    if (tool === "bucket") {
      this.hooks.beginEdit("Fill");
      this.hooks.mutateElement(selection, element => {
        element.fill = this.hooks.fillColor();
        element.gradient = null;
      });
      this.hooks.commitEdit();
      this.hooks.refresh();
      return;
    }
    this.hooks.removeElement(selection, "Erase");
    this.hooks.refresh();
  }

  /** 由 App 在切换工具/点击空白时调用，用于提交钢笔路径。 */
  commitPenIfNeeded(): boolean {
    if (this.penPoints.length >= 2) {
      this.finishPen();
      return true;
    }
    this.penPoints = [];
    return false;
  }

  /** 元素被删除后清理可能悬空的选择。 */
  clearSelectionIfMissing(): void {
    const state = this.hooks.state();
    if (!state.selection) return;
    const layer = layerById(state.doc, state.selection.layerId);
    if (!layer) {
      this.hooks.setSelection(null);
      return;
    }
    const { elements } = resolvedElements(state.doc, layer, state.frame);
    if (!elements.some(element => element.id === state.selection?.elementId)) this.hooks.setSelection(null);
  }
}

function midpoint(a: Vec2, b: Vec2): Vec2 {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function pointInPolygonArray(point: Vec2, polygon: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;
    const intersect = yi > point.y !== yj > point.y && point.x < ((xj - xi) * (point.y - yi)) / (yj - yi || 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function distanceToSegment(point: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0) return Math.hypot(point.x - a.x, point.y - a.y);
  let t = ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(point.x - (a.x + t * dx), point.y - (a.y + t * dy));
}
