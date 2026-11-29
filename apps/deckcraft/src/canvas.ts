/**
 * 画布编辑器。幻灯片以 1600×900 的坐标系绘制，再按缩放比例映射到 canvas。
 * 选择、拖拽、缩放、旋转、对齐参考线、双击编辑文字、自由绘制都在这里处理。
 */
import { createInkElement, createTextElement, textSpec } from "./deck";
import { drawGrid, renderSlide } from "./render";
import type { Deck, DrawTool, Slide, SlideElement, Theme } from "./types";

export interface CanvasHooks {
  deck: () => Deck;
  slide: () => Slide;
  theme: () => Theme;
  selection: () => string[];
  zoom: () => number | "fit";
  gridlines: () => boolean;
  snap: () => boolean;
  tool: () => DrawTool;
  snapshot: () => void;
  select: (ids: string[]) => void;
  live: () => void;
  commit: () => void;
  toast: (message: string) => void;
  requestImage: (element: SlideElement | null) => void;
  dropImage: (dataUrl: string, x: number, y: number) => void;
  zoomStep: (delta: number) => void;
}

type HandleId = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "rotate";

interface DragState {
  mode: "move" | "resize" | "rotate" | "marquee" | "ink" | "erase";
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  handle?: HandleId;
  origin: Map<string, { x: number; y: number; w: number; h: number; rotation: number }>;
  moved: boolean;
  snapshotTaken?: boolean;
  inkId?: string;
  erased?: boolean;
}

const ACCENT = "#d9542b";

export class SlideCanvas {
  readonly root: HTMLElement;
  private stage: HTMLElement;
  private canvas: HTMLCanvasElement;
  private editor: HTMLTextAreaElement;
  private scale = 1;
  private drag: DragState | null = null;
  private editingId: string | null = null;
  private editingValue = "";
  private editingOriginal = "";
  private editingNew = false;
  private marquee: { x: number; y: number; w: number; h: number } | null = null;
  private guides: { x: number[]; y: number[] } = { x: [], y: [] };
  private resizeObserver: ResizeObserver;
  private editorCommitted = false;

  constructor(root: HTMLElement, private hooks: CanvasHooks) {
    this.root = root;
    this.root.innerHTML = `<div class="dc-canvas-stage">
      <canvas class="dc-canvas"></canvas>
      <textarea class="dc-canvas-editor" spellcheck="false" hidden></textarea>
    </div>`;
    this.stage = root.querySelector<HTMLElement>(".dc-canvas-stage")!;
    this.canvas = root.querySelector<HTMLCanvasElement>(".dc-canvas")!;
    this.editor = root.querySelector<HTMLTextAreaElement>(".dc-canvas-editor")!;
    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.render());
    this.resizeObserver.observe(root);
    this.render();
  }

  /* ---------------------------------------------------------------- 渲染 */

  render(): void {
    const deck = this.hooks.deck();
    const slide = this.hooks.slide();
    const scale = this.computeScale();
    this.scale = scale;
    const cssWidth = deck.size.w * scale;
    const cssHeight = deck.size.h * scale;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const backingWidth = Math.max(1, Math.round(cssWidth * dpr));
    const backingHeight = Math.max(1, Math.round(cssHeight * dpr));
    if (this.canvas.width !== backingWidth) this.canvas.width = backingWidth;
    if (this.canvas.height !== backingHeight) this.canvas.height = backingHeight;
    this.canvas.style.width = `${cssWidth}px`;
    this.canvas.style.height = `${cssHeight}px`;
    this.stage.style.width = `${cssWidth}px`;
    this.stage.style.height = `${cssHeight}px`;

    const ctx = this.canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(backingWidth / deck.size.w, 0, 0, backingHeight / deck.size.h, 0, 0);
    ctx.clearRect(0, 0, deck.size.w, deck.size.h);
    renderSlide(ctx, slide, deck, { mode: "editor", editingTextId: this.editingId ?? undefined });
    if (this.hooks.gridlines()) drawGrid(ctx, deck, scale);
    if (!this.editingId) this.drawSelection(ctx, slide);
    this.drawGuides(ctx, deck);
    this.drawMarquee(ctx);
    this.positionEditor();
    this.updateCursor(null);
  }

  private computeScale(): number {
    const deck = this.hooks.deck();
    const zoom = this.hooks.zoom();
    if (zoom !== "fit") return zoom / 100;
    const rect = this.root.getBoundingClientRect();
    const availableWidth = Math.max(120, rect.width - 96);
    const availableHeight = Math.max(80, rect.height - 72);
    return Math.min(availableWidth / deck.size.w, availableHeight / deck.size.h);
  }

  /* ---------------------------------------------------------------- 选择框 */

  private handlePoints(element: SlideElement): Array<{ id: HandleId; x: number; y: number }> {
    const cx = element.x + element.w / 2;
    const cy = element.y + element.h / 2;
    const halfW = element.w / 2;
    const halfH = element.h / 2;
    const local: Array<{ id: HandleId; x: number; y: number }> = [
      { id: "nw", x: -halfW, y: -halfH },
      { id: "n", x: 0, y: -halfH },
      { id: "ne", x: halfW, y: -halfH },
      { id: "e", x: halfW, y: 0 },
      { id: "se", x: halfW, y: halfH },
      { id: "s", x: 0, y: halfH },
      { id: "sw", x: -halfW, y: halfH },
      { id: "w", x: -halfW, y: 0 },
      { id: "rotate", x: 0, y: -halfH - 30 / this.scale }
    ];
    const radians = (element.rotation * Math.PI) / 180;
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);
    return local.map(point => ({
      id: point.id,
      x: cx + point.x * cos - point.y * sin,
      y: cy + point.x * sin + point.y * cos
    }));
  }

  private drawSelection(ctx: CanvasRenderingContext2D, slide: Slide): void {
    const selected = slide.elements.filter(element => this.hooks.selection().includes(element.id));
    if (!selected.length) return;
    const scale = this.scale;
    if (selected.length === 1) {
      const element = selected[0];
      const cx = element.x + element.w / 2;
      const cy = element.y + element.h / 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((element.rotation * Math.PI) / 180);
      ctx.strokeStyle = ACCENT;
      ctx.lineWidth = 1.5 / scale;
      ctx.strokeRect(-element.w / 2, -element.h / 2, element.w, element.h);
      if (!element.locked) {
        const size = 8 / scale;
        for (const point of this.handlePoints(element)) {
          ctx.fillStyle = "#ffffff";
          ctx.strokeStyle = ACCENT;
          ctx.lineWidth = 1.2 / scale;
          if (point.id === "rotate") {
            ctx.beginPath();
            ctx.arc(point.x - cx, point.y - cy, size * 0.62, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          } else {
            ctx.fillRect(point.x - cx - size / 2, point.y - cy - size / 2, size, size);
            ctx.strokeRect(point.x - cx - size / 2, point.y - cy - size / 2, size, size);
          }
        }
        ctx.beginPath();
        ctx.moveTo(0, -element.h / 2);
        ctx.lineTo(0, -element.h / 2 - 30 / scale);
        ctx.strokeStyle = ACCENT;
        ctx.lineWidth = 1.2 / scale;
        ctx.stroke();
      }
      ctx.restore();
      return;
    }
    const bounds = unionBounds(selected);
    ctx.strokeStyle = ACCENT;
    ctx.lineWidth = 1.5 / scale;
    ctx.setLineDash([6 / scale, 4 / scale]);
    ctx.strokeRect(bounds.x, bounds.y, bounds.w, bounds.h);
    ctx.setLineDash([]);
  }

  private drawGuides(ctx: CanvasRenderingContext2D, deck: Deck): void {
    if (!this.guides.x.length && !this.guides.y.length) return;
    ctx.save();
    ctx.strokeStyle = "#ff3d81";
    ctx.lineWidth = 1 / this.scale;
    for (const x of this.guides.x) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, deck.size.h);
      ctx.stroke();
    }
    for (const y of this.guides.y) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(deck.size.w, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawMarquee(ctx: CanvasRenderingContext2D): void {
    if (!this.marquee) return;
    ctx.save();
    ctx.fillStyle = "rgba(217, 84, 43, 0.08)";
    ctx.strokeStyle = ACCENT;
    ctx.lineWidth = 1 / this.scale;
    ctx.setLineDash([5 / this.scale, 4 / this.scale]);
    ctx.fillRect(this.marquee.x, this.marquee.y, this.marquee.w, this.marquee.h);
    ctx.strokeRect(this.marquee.x, this.marquee.y, this.marquee.w, this.marquee.h);
    ctx.restore();
  }

  /* ---------------------------------------------------------------- 坐标与命中 */

  private toSlide(event: { clientX: number; clientY: number }): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) / this.scale,
      y: (event.clientY - rect.top) / this.scale
    };
  }

  private hitElement(point: { x: number; y: number }, slide: Slide): SlideElement | null {
    for (let index = slide.elements.length - 1; index >= 0; index -= 1) {
      const element = slide.elements[index];
      if (this.containsPoint(element, point)) return element;
    }
    return null;
  }

  private containsPoint(element: SlideElement, point: { x: number; y: number }): boolean {
    const cx = element.x + element.w / 2;
    const cy = element.y + element.h / 2;
    const radians = (-element.rotation * Math.PI) / 180;
    const dx = point.x - cx;
    const dy = point.y - cy;
    const localX = dx * Math.cos(radians) - dy * Math.sin(radians);
    const localY = dx * Math.sin(radians) + dy * Math.cos(radians);
    const padding = element.kind === "ink" ? 12 : 0;
    return Math.abs(localX) <= element.w / 2 + padding && Math.abs(localY) <= element.h / 2 + padding;
  }

  private hitHandle(point: { x: number; y: number }, slide: Slide): HandleId | null {
    const selected = slide.elements.filter(element => this.hooks.selection().includes(element.id));
    if (selected.length !== 1 || selected[0].locked) return null;
    const threshold = 9 / this.scale;
    for (const handle of this.handlePoints(selected[0])) {
      if (Math.hypot(point.x - handle.x, point.y - handle.y) <= threshold) return handle.id;
    }
    return null;
  }

  /* ---------------------------------------------------------------- 事件 */

  private bindEvents(): void {
    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    this.canvas.addEventListener("pointermove", this.onPointerMove);
    this.canvas.addEventListener("pointerup", this.onPointerUp);
    this.canvas.addEventListener("pointercancel", this.onPointerUp);
    this.canvas.addEventListener("dblclick", this.onDoubleClick);
    this.canvas.addEventListener("wheel", this.onWheel, { passive: false });
    this.root.addEventListener("dragover", this.onDragOver);
    this.root.addEventListener("dragleave", this.onDragLeave);
    this.root.addEventListener("drop", this.onDrop);
    this.editor.addEventListener("blur", () => this.commitEditing());
    this.editor.addEventListener("keydown", this.onEditorKeyDown);
    this.editor.addEventListener("input", this.onEditorInput);
  }

  private onPointerDown = (event: PointerEvent): void => {
    if (event.button !== 0) return;
    const slide = this.hooks.slide();
    const point = this.toSlide(event);
    this.canvas.setPointerCapture(event.pointerId);

    if (this.editingId) {
      this.commitEditing();
      return;
    }

    const tool = this.hooks.tool();
    if (tool === "pen" || tool === "highlighter") {
      this.hooks.snapshot();
      const color = tool === "pen" ? this.hooks.theme().accents[0] : "#ffe066";
      const ink = createInkElement([point], color, tool === "pen" ? 4 : 18, tool === "pen" ? 1 : 0.4);
      slide.elements.push(ink);
      this.drag = {
        mode: "ink",
        startX: point.x,
        startY: point.y,
        lastX: point.x,
        lastY: point.y,
        origin: new Map(),
        moved: false,
        inkId: ink.id
      };
      this.hooks.select([ink.id]);
      this.hooks.live();
      return;
    }
    if (tool === "eraser") {
      const ink = this.findInk(slide, point);
      if (ink) {
        this.hooks.snapshot();
        slide.elements.splice(slide.elements.indexOf(ink), 1);
        this.hooks.commit();
      }
      this.drag = {
        mode: "erase",
        startX: point.x,
        startY: point.y,
        lastX: point.x,
        lastY: point.y,
        origin: new Map(),
        moved: true,
        erased: true
      };
      return;
    }

    const handle = this.hitHandle(point, slide);
    const selected = slide.elements.filter(element => this.hooks.selection().includes(element.id));
    if (handle && selected.length === 1) {
      this.drag = {
        mode: handle === "rotate" ? "rotate" : "resize",
        startX: point.x,
        startY: point.y,
        lastX: point.x,
        lastY: point.y,
        handle,
        origin: new Map([[selected[0].id, rectOf(selected[0])]]),
        moved: false
      };
      return;
    }

    const hit = this.hitElement(point, slide);
    if (hit) {
      let next: string[];
      if (event.shiftKey) {
        next = this.hooks.selection().includes(hit.id)
          ? this.hooks.selection().filter(id => id !== hit.id)
          : [...this.hooks.selection(), hit.id];
      } else if (!this.hooks.selection().includes(hit.id)) {
        next = [hit.id];
      } else {
        next = this.hooks.selection();
      }
      this.hooks.select(next);
      if (hit.locked) return;
      const origin = new Map<string, { x: number; y: number; w: number; h: number; rotation: number }>();
      for (const element of slide.elements)
        if (next.includes(element.id) && !element.locked) origin.set(element.id, rectOf(element));
      this.drag = {
        mode: "move",
        startX: point.x,
        startY: point.y,
        lastX: point.x,
        lastY: point.y,
        origin,
        moved: false
      };
      return;
    }

    if (!event.shiftKey) this.hooks.select([]);
    this.drag = {
      mode: "marquee",
      startX: point.x,
      startY: point.y,
      lastX: point.x,
      lastY: point.y,
      origin: new Map(),
      moved: false
    };
    this.marquee = { x: point.x, y: point.y, w: 0, h: 0 };
  };

  private onPointerMove = (event: PointerEvent): void => {
    const point = this.toSlide(event);
    if (!this.drag) {
      this.updateCursor(point);
      return;
    }
    const slide = this.hooks.slide();
    const drag = this.drag;
    const dx = point.x - drag.startX;
    const dy = point.y - drag.startY;
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1) drag.moved = true;

    const ensureSnapshot = () => {
      if (drag.snapshotTaken) return;
      this.hooks.snapshot();
      drag.snapshotTaken = true;
    };
    if (drag.mode === "move") {
      ensureSnapshot();
      const bounds = unionOf([...drag.origin.values()]);
      const snap = this.hooks.snap()
        ? this.computeSnap(bounds.x + dx, bounds.y + dy, bounds.w, bounds.h, new Set(drag.origin.keys()))
        : null;
      const moveX = dx + (snap?.dx ?? 0);
      const moveY = dy + (snap?.dy ?? 0);
      this.guides = { x: snap?.guidesX ?? [], y: snap?.guidesY ?? [] };
      for (const [id, origin] of drag.origin) {
        const element = slide.elements.find(item => item.id === id);
        if (!element) continue;
        element.x = Math.round(origin.x + moveX);
        element.y = Math.round(origin.y + moveY);
      }
      this.hooks.live();
    } else if (drag.mode === "resize") {
      ensureSnapshot();
      const entry = [...drag.origin.entries()][0];
      if (!entry) return;
      const [id, origin] = entry;
      const element = slide.elements.find(item => item.id === id);
      if (!element || !drag.handle) return;
      const rect = resizeRect(origin, drag.handle, dx, dy, event.shiftKey);
      if (this.hooks.snap()) {
        const snapped = this.snapResize(rect, drag.handle, id);
        this.guides = snapped.guides;
        element.x = Math.round(snapped.rect.x);
        element.y = Math.round(snapped.rect.y);
        element.w = Math.max(24, Math.round(snapped.rect.w));
        element.h = Math.max(24, Math.round(snapped.rect.h));
      } else {
        this.guides = { x: [], y: [] };
        element.x = Math.round(rect.x);
        element.y = Math.round(rect.y);
        element.w = Math.max(24, Math.round(rect.w));
        element.h = Math.max(24, Math.round(rect.h));
      }
      this.hooks.live();
    } else if (drag.mode === "rotate") {
      ensureSnapshot();
      const entry = [...drag.origin.entries()][0];
      if (!entry) return;
      const [id, origin] = entry;
      const element = slide.elements.find(item => item.id === id);
      if (!element) return;
      const cx = origin.x + origin.w / 2;
      const cy = origin.y + origin.h / 2;
      let angle = (Math.atan2(point.y - cy, point.x - cx) * 180) / Math.PI + 90;
      if (event.shiftKey) angle = Math.round(angle / 15) * 15;
      element.rotation = Math.round(angle);
      this.hooks.live();
    } else if (drag.mode === "marquee") {
      this.marquee = {
        x: Math.min(drag.startX, point.x),
        y: Math.min(drag.startY, point.y),
        w: Math.abs(point.x - drag.startX),
        h: Math.abs(point.y - drag.startY)
      };
      this.render();
    } else if (drag.mode === "ink" && drag.inkId) {
      const ink = slide.elements.find(item => item.id === drag.inkId);
      if (ink?.ink) {
        ink.ink.points.push(point);
        const xs = ink.ink.points.map(item => item.x);
        const ys = ink.ink.points.map(item => item.y);
        ink.x = Math.min(...xs);
        ink.y = Math.min(...ys);
        ink.w = Math.max(1, Math.max(...xs) - ink.x);
        ink.h = Math.max(1, Math.max(...ys) - ink.y);
        this.hooks.live();
      }
    } else if (drag.mode === "erase") {
      const ink = this.findInk(slide, point);
      if (ink) {
        ensureSnapshot();
        slide.elements.splice(slide.elements.indexOf(ink), 1);
        this.hooks.live();
      }
    }
    drag.lastX = point.x;
    drag.lastY = point.y;
  };

  private onPointerUp = (event: PointerEvent): void => {
    const drag = this.drag;
    this.drag = null;
    if (!drag) return;
    if (this.canvas.hasPointerCapture(event.pointerId)) this.canvas.releasePointerCapture(event.pointerId);

    if (drag.mode === "marquee") {
      const slide = this.hooks.slide();
      const rect = this.marquee;
      if (rect && (rect.w > 4 || rect.h > 4)) {
        const ids = slide.elements.filter(element => intersects(rect, rectOf(element))).map(element => element.id);
        this.hooks.select(ids);
      }
      this.marquee = null;
      this.render();
      return;
    }
    if (drag.mode === "ink" && drag.inkId) {
      const slide = this.hooks.slide();
      const ink = slide.elements.find(item => item.id === drag.inkId);
      if (ink?.ink && ink.ink.points.length < 2) {
        slide.elements.splice(slide.elements.indexOf(ink), 1);
        this.hooks.select([]);
      }
      this.guides = { x: [], y: [] };
      this.hooks.commit();
      return;
    }
    if (drag.mode === "erase") {
      this.hooks.commit();
      return;
    }
    if (drag.moved) this.hooks.commit();
    this.guides = { x: [], y: [] };
    this.render();
  };

  private onDoubleClick = (event: MouseEvent): void => {
    const point = this.toSlide(event);
    const slide = this.hooks.slide();
    const hit = this.hitElement(point, slide);
    if (hit) {
      if (hit.locked) return;
      if (hit.kind === "image") {
        if (!hit.src) this.hooks.requestImage(hit);
        else this.hooks.toast("Replace the picture from Insert › Pictures.");
        return;
      }
      if (hit.kind === "chart" || hit.kind === "table") {
        this.hooks.toast("Chart and table data are not editable in this demo.");
        return;
      }
      this.startEditing(hit);
      return;
    }
    this.hooks.snapshot();
    const text = createTextElement(Math.round(point.x - 180), Math.round(point.y - 44), 360, 88, "", {
      name: "Text Box",
      text: { fontSize: 24 }
    });
    slide.elements.push(text);
    this.hooks.select([text.id]);
    this.startEditing(text, true);
    this.hooks.commit();
  };

  private onWheel = (event: WheelEvent): void => {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    this.hooks.zoomStep(event.deltaY > 0 ? -1 : 1);
  };

  /* ---------------------------------------------------------------- 吸附 */

  private computeSnap(
    x: number,
    y: number,
    w: number,
    h: number,
    exclude: Set<string>
  ): { dx: number; dy: number; guidesX: number[]; guidesY: number[] } | null {
    const slide = this.hooks.slide();
    const deck = this.hooks.deck();
    const threshold = 7 / this.scale;
    const targetsX = [0, deck.size.w / 2, deck.size.w];
    const targetsY = [0, deck.size.h / 2, deck.size.h];
    for (const element of slide.elements) {
      if (exclude.has(element.id)) continue;
      targetsX.push(element.x, element.x + element.w / 2, element.x + element.w);
      targetsY.push(element.y, element.y + element.h / 2, element.y + element.h);
    }
    let bestX: { delta: number; guide: number } | null = null;
    let bestY: { delta: number; guide: number } | null = null;
    for (const edge of [x, x + w / 2, x + w]) {
      for (const target of targetsX) {
        const delta = target - edge;
        if (Math.abs(delta) <= threshold && (!bestX || Math.abs(delta) < Math.abs(bestX.delta))) {
          bestX = { delta, guide: target };
        }
      }
    }
    for (const edge of [y, y + h / 2, y + h]) {
      for (const target of targetsY) {
        const delta = target - edge;
        if (Math.abs(delta) <= threshold && (!bestY || Math.abs(delta) < Math.abs(bestY.delta))) {
          bestY = { delta, guide: target };
        }
      }
    }
    if (!bestX && !bestY) return null;
    return {
      dx: bestX?.delta ?? 0,
      dy: bestY?.delta ?? 0,
      guidesX: bestX ? [bestX.guide] : [],
      guidesY: bestY ? [bestY.guide] : []
    };
  }

  private snapResize(
    rect: { x: number; y: number; w: number; h: number },
    handle: HandleId,
    excludeId: string
  ): { rect: { x: number; y: number; w: number; h: number }; guides: { x: number[]; y: number[] } } {
    const slide = this.hooks.slide();
    const deck = this.hooks.deck();
    const threshold = 7 / this.scale;
    const targetsX = [0, deck.size.w / 2, deck.size.w];
    const targetsY = [0, deck.size.h / 2, deck.size.h];
    for (const element of slide.elements) {
      if (element.id === excludeId) continue;
      targetsX.push(element.x, element.x + element.w / 2, element.x + element.w);
      targetsY.push(element.y, element.y + element.h / 2, element.y + element.h);
    }
    const next = { ...rect };
    const guides = { x: [] as number[], y: [] as number[] };
    const movesWest = handle.includes("w");
    const movesEast = handle.includes("e");
    const movesNorth = handle.includes("n");
    const movesSouth = handle.includes("s");
    if (movesWest) {
      const edge = next.x;
      const target = nearest(edge, targetsX, threshold);
      if (target !== null) {
        next.w += edge - target;
        next.x = target;
        guides.x.push(target);
      }
    } else if (movesEast) {
      const edge = next.x + next.w;
      const target = nearest(edge, targetsX, threshold);
      if (target !== null) {
        next.w = target - next.x;
        guides.x.push(target);
      }
    }
    if (movesNorth) {
      const edge = next.y;
      const target = nearest(edge, targetsY, threshold);
      if (target !== null) {
        next.h += edge - target;
        next.y = target;
        guides.y.push(target);
      }
    } else if (movesSouth) {
      const edge = next.y + next.h;
      const target = nearest(edge, targetsY, threshold);
      if (target !== null) {
        next.h = target - next.y;
        guides.y.push(target);
      }
    }
    return { rect: next, guides };
  }

  /* ---------------------------------------------------------------- 文字编辑 */

  startEditing(element: SlideElement, fresh = false): void {
    if (!element.text) {
      element.text = textSpec({ content: "", fontSize: 24 });
    }
    if (!fresh) this.hooks.snapshot();
    this.editingId = element.id;
    this.editingValue = element.text.content;
    this.editingOriginal = element.text.content;
    this.editingNew = fresh || !element.text.content.trim();
    this.editorCommitted = false;
    element.text.content = "";
    this.editor.hidden = false;
    this.editor.value = this.editingValue;
    this.editor.spellcheck = false;
    this.stage.classList.add("is-editing");
    this.positionEditor();
    this.render();
    this.editor.focus();
    const length = this.editor.value.length;
    this.editor.setSelectionRange(length, length);
  }

  private positionEditor(): void {
    if (!this.editingId) {
      this.editor.hidden = true;
      return;
    }
    const slide = this.hooks.slide();
    const element = slide.elements.find(item => item.id === this.editingId);
    if (!element) return;
    const text = element.text;
    const theme = this.hooks.theme();
    const scale = this.scale;
    const fontSize = (text?.fontSize ?? 24) * scale;
    const family = text?.fontFamily || (element.placeholder === "title" ? theme.headingFont : theme.bodyFont);
    this.editor.style.left = `${element.x * scale}px`;
    this.editor.style.top = `${element.y * scale}px`;
    this.editor.style.width = `${Math.max(40, element.w * scale)}px`;
    this.editor.style.height = `${Math.max(28, element.h * scale)}px`;
    this.editor.style.fontSize = `${fontSize}px`;
    this.editor.style.lineHeight = `${text?.lineHeight ?? 1.4}`;
    this.editor.style.fontFamily = `"${family}", "Segoe UI", system-ui, sans-serif`;
    this.editor.style.fontWeight = text?.bold ? "700" : "400";
    this.editor.style.fontStyle = text?.italic ? "italic" : "normal";
    this.editor.style.textAlign = text?.align === "justify" ? "left" : text?.align ?? "left";
    // 编辑时统一用浅色底 + 深色字，避免白字白底看不见（形状文字常是白色）。
    this.editor.style.color = "#15171c";
    this.editor.style.caretColor = "#15171c";
    this.editor.style.padding = `${Math.max(2, 12 * scale)}px ${Math.max(4, 16 * scale)}px`;
    this.editor.style.background = "rgba(255, 255, 255, 0.93)";
  }

  private onEditorInput = (): void => {
    this.editingValue = this.editor.value;
  };

  private onEditorKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "Escape") {
      event.preventDefault();
      this.cancelEditing();
      return;
    }
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      this.commitEditing();
    }
  };

  commitEditing(): void {
    if (!this.editingId || this.editorCommitted) return;
    this.editorCommitted = true;
    const slide = this.hooks.slide();
    const element = slide.elements.find(item => item.id === this.editingId);
    const value = this.editingValue;
    if (element) {
      if (element.text) element.text.content = value;
      if (!value.trim() && this.editingNew) {
        const index = slide.elements.indexOf(element);
        if (index >= 0) slide.elements.splice(index, 1);
        this.hooks.select([]);
      }
    }
    this.editingId = null;
    this.editor.hidden = true;
    this.stage.classList.remove("is-editing");
    this.hooks.commit();
  }

  cancelEditing(): void {
    if (!this.editingId) return;
    const slide = this.hooks.slide();
    const element = slide.elements.find(item => item.id === this.editingId);
    if (element) {
      if (element.text) element.text.content = this.editingOriginal;
      if (!this.editingOriginal.trim() && this.editingNew) {
        const index = slide.elements.indexOf(element);
        if (index >= 0) slide.elements.splice(index, 1);
        this.hooks.select([]);
      }
    }
    this.editingId = null;
    this.editorCommitted = true;
    this.editor.hidden = true;
    this.stage.classList.remove("is-editing");
    this.hooks.commit();
  }

  isEditing(): boolean {
    return this.editingId !== null;
  }

  /* ---------------------------------------------------------------- 图片拖放 */

  private onDragOver = (event: DragEvent): void => {
    if (!event.dataTransfer?.types.includes("Files")) return;
    event.preventDefault();
    this.root.classList.add("is-drop-target");
  };

  private onDragLeave = (): void => {
    this.root.classList.remove("is-drop-target");
  };

  private onDrop = (event: DragEvent): void => {
    event.preventDefault();
    this.root.classList.remove("is-drop-target");
    const file = event.dataTransfer?.files?.[0];
    if (!file || !file.type.startsWith("image/")) return;
    const point = this.toSlide(event);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") this.hooks.dropImage(reader.result, point.x, point.y);
    };
    reader.readAsDataURL(file);
  };

  /* ---------------------------------------------------------------- 光标 */

  private updateCursor(point: { x: number; y: number } | null): void {
    const tool = this.hooks.tool();
    if (tool !== "select") {
      this.canvas.style.cursor = tool === "eraser" ? "pointer" : "crosshair";
      return;
    }
    if (this.drag) return;
    if (!point) {
      this.canvas.style.cursor = "default";
      return;
    }
    const handle = this.hitHandle(point, this.hooks.slide());
    if (handle) {
      const cursors: Record<HandleId, string> = {
        nw: "nwse-resize",
        se: "nwse-resize",
        ne: "nesw-resize",
        sw: "nesw-resize",
        n: "ns-resize",
        s: "ns-resize",
        e: "ew-resize",
        w: "ew-resize",
        rotate: "grab"
      };
      this.canvas.style.cursor = cursors[handle];
      return;
    }
    this.canvas.style.cursor = this.hitElement(point, this.hooks.slide()) ? "move" : "default";
  }

  private findInk(slide: Slide, point: { x: number; y: number }): SlideElement | null {
    for (let index = slide.elements.length - 1; index >= 0; index -= 1) {
      const element = slide.elements[index];
      if (element.kind !== "ink") continue;
      if (this.containsPoint(element, point)) return element;
    }
    return null;
  }
}

/* ------------------------------------------------------------------ 几何工具 */

function rectOf(element: SlideElement): { x: number; y: number; w: number; h: number; rotation: number } {
  return { x: element.x, y: element.y, w: element.w, h: element.h, rotation: element.rotation };
}

function unionBounds(elements: SlideElement[]): { x: number; y: number; w: number; h: number } {
  return unionOf(elements.map(rectOf));
}

function unionOf(rects: Array<{ x: number; y: number; w: number; h: number }>): {
  x: number;
  y: number;
  w: number;
  h: number;
} {
  const minX = Math.min(...rects.map(rect => rect.x));
  const minY = Math.min(...rects.map(rect => rect.y));
  const maxX = Math.max(...rects.map(rect => rect.x + rect.w));
  const maxY = Math.max(...rects.map(rect => rect.y + rect.h));
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

function intersects(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number }
): boolean {
  return !(a.x + a.w < b.x || b.x + b.w < a.x || a.y + a.h < b.y || b.y + b.h < a.y);
}

function nearest(value: number, targets: number[], threshold: number): number | null {
  let best: number | null = null;
  for (const target of targets) {
    const delta = Math.abs(target - value);
    if (delta <= threshold && (best === null || delta < Math.abs(best - value))) best = target;
  }
  return best;
}

function resizeRect(
  origin: { x: number; y: number; w: number; h: number },
  handle: HandleId,
  dx: number,
  dy: number,
  keepAspect: boolean
): { x: number; y: number; w: number; h: number } {
  let { x, y, w, h } = origin;
  if (handle.includes("e")) w = origin.w + dx;
  if (handle.includes("s")) h = origin.h + dy;
  if (handle.includes("w")) {
    x = origin.x + dx;
    w = origin.w - dx;
  }
  if (handle.includes("n")) {
    y = origin.y + dy;
    h = origin.h - dy;
  }
  if (w < 24) {
    w = 24;
    if (handle.includes("w")) x = origin.x + origin.w - 24;
  }
  if (h < 24) {
    h = 24;
    if (handle.includes("n")) y = origin.y + origin.h - 24;
  }
  if (keepAspect && handle !== "n" && handle !== "s" && handle !== "e" && handle !== "w") {
    const ratio = origin.w / Math.max(1, origin.h);
    if (Math.abs(dx) > Math.abs(dy)) {
      h = w / ratio;
      if (handle.includes("n")) y = origin.y + origin.h - h;
    } else {
      w = h * ratio;
      if (handle.includes("w")) x = origin.x + origin.w - w;
    }
  }
  return { x, y, w, h };
}
