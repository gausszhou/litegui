import { EventMitter } from "@gausszhou/litegui-core";

export type CanvasViewportBackground = "grid" | "checker" | "plain";

export interface CanvasViewportPoint {
  x: number;
  y: number;
}

export interface CanvasViewportSize {
  width: number;
  height: number;
}

/**
 * 视口状态快照。
 * `x` / `y` 是内容中心相对视口中心的屏幕像素偏移（0 表示居中）。
 */
export interface CanvasViewportState {
  zoom: number;
  x: number;
  y: number;
  contentWidth: number;
  contentHeight: number;
  viewportWidth: number;
  viewportHeight: number;
}

export interface CanvasViewportZoomOptions {
  /** 缩放锚点，相对视口左上角的屏幕坐标；默认视口中心 */
  anchor?: CanvasViewportPoint;
  /** 是否派发 `zoom` / `view` 事件，默认 true */
  emit?: boolean;
}

export interface CanvasViewportOptions {
  id?: string;
  className?: string;
  /** 内容尺寸（内容坐标系）。省略时从 `content` 元素测量 */
  width?: number;
  height?: number;
  /** 放进缩放舞台的内容元素 */
  content?: HTMLElement;
  /** 初始缩放，默认 1 */
  zoom?: number;
  minZoom?: number;
  maxZoom?: number;
  /** 滚轮每档缩放系数，默认 1.15 */
  zoomStep?: number;
  /** 初始视图，默认 `"actual"`（100%）；`"fit"` 会等尺寸可测后自适应 */
  initialView?: "fit" | "actual";
  /** 滚轮行为，默认 `"zoom"`；按住 Ctrl/⌘ 时始终缩放 */
  wheel?: "zoom" | "pan";
  /** 始终用于平移的鼠标键（0 左 / 1 中 / 2 右），默认 `[1]`（中键） */
  panButtons?: number[];
  /**
   * 自定义平移判定（例如「放大后才允许左键拖拽」）。
   * 设置后它取代默认的左键拖拽 / 空格拖拽启发式，只对不在 `panButtons` 里的键生效。
   */
  canStartPan?: (event: PointerEvent, viewport: CanvasViewport) => boolean;
  /** 左键拖拽平移（交互元素上除外），默认 true */
  panWithLeftDrag?: boolean;
  /** 空格 + 左键拖拽平移，默认 true */
  spaceToPan?: boolean;
  /** 双击在「适合窗口 / 100%」间切换，默认 true */
  doubleClickToToggle?: boolean;
  /** 自适应时四周留白（px），默认 24 */
  fitPadding?: number;
  /** 背景样式，默认 `"grid"` */
  background?: CanvasViewportBackground;
  /** 无障碍名称，默认 `"Canvas viewport"` */
  label?: string;
  onViewChange?: (state: CanvasViewportState) => void;
  onZoom?: (zoom: number) => void;
  onPan?: (point: CanvasViewportPoint) => void;
  onResize?: (size: CanvasViewportSize) => void;
}

/** 这些元素上的指针操作不触发平移，避免抢掉内容里的按钮/输入框 */
const INTERACTIVE_SELECTOR =
  "button, input, textarea, select, a[href], [contenteditable], [data-lg-viewport-no-pan]";

const GRID_CELL = 24;

/**
 * CanvasViewport — 2D 画布视口原语。
 *
 * 18 个 demo 应用里 lightcraft 的 `viewer.ts`（401 行）与 photocraft 的 `workspace.ts`（362 行）
 * 各写了一份「滚轮缩放 + 拖拽平移 + 适合窗口 / 100%」；库里的 `ImageEditor` 也是同一套逻辑的第三份。
 * 本组件把这套视图数学（平移、以光标为锚点缩放、自适应、坐标换算、overlay 插槽）收敛到一处，
 * 内容（图片、canvas、DOM 图层）由应用放入 `stage`，领域逻辑仍留在应用。
 *
 * ```ts
 * const viewport = new CanvasViewport({
 *   width: 1920, height: 1080, initialView: "fit", background: "checker"
 * });
 * viewport.setContent(canvas);
 * viewport.on("view", (state) => setZoomLabel(state.zoom));
 * viewport.appendTo(document.querySelector("#stage")!);
 * ```
 *
 * BEM:
 *   .lg-canvas-viewport [--grid/--checker/--plain/--panning]
 *   .lg-canvas-viewport__backdrop | __stage | __overlays
 */
export class CanvasViewport extends EventMitter {
  public root: HTMLElement;
  /** 背景层：网格 / 棋盘格 */
  public backdrop: HTMLElement;
  /** 缩放舞台：内容坐标系，`transform` 由组件维护 */
  public stage: HTMLElement;
  /** 屏幕坐标 overlay 层，不随缩放变化 */
  public overlays: HTMLElement;

  private options: CanvasViewportOptions;
  private contentElement: HTMLElement | null = null;

  private zoomValue: number;
  private minZoom: number;
  private maxZoom: number;
  private zoomStep: number;
  private panButtons: number[];
  private panWithLeftDrag: boolean;
  private spaceToPan: boolean;
  private doubleClickToToggle: boolean;
  private fitPadding: number;
  private wheelMode: "zoom" | "pan";
  private background: CanvasViewportBackground;

  private panX = 0;
  private panY = 0;
  private contentWidth = 0;
  private contentHeight = 0;
  private viewWidth = 0;
  private viewHeight = 0;

  /** 已进入「适合窗口」模式：视口尺寸变化后保持自适应 */
  private fitted = false;

  /** 内容尺寸是显式给定的（options 或 setContentSize），不再从 DOM 反测 */
  private explicitSize = false;

  private dragging = false;
  private movedSincePointerDown = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragOriginX = 0;
  private dragOriginY = 0;
  private spaceHeld = false;

  private resizeObserver: ResizeObserver | null = null;
  private windowListeners: Array<{ type: string; handler: EventListener }> = [];
  private destroyed = false;

  constructor(options: CanvasViewportOptions = {}) {
    super();
    this.options = options;
    this.zoomValue = options.zoom ?? 1;
    this.minZoom = options.minZoom ?? 0.05;
    this.maxZoom = options.maxZoom ?? 32;
    this.zoomStep = options.zoomStep ?? 1.15;
    this.panButtons = options.panButtons ?? [1];
    this.panWithLeftDrag = options.panWithLeftDrag !== false;
    this.spaceToPan = options.spaceToPan !== false;
    this.doubleClickToToggle = options.doubleClickToToggle !== false;
    this.fitPadding = options.fitPadding ?? 24;
    this.wheelMode = options.wheel ?? "zoom";
    this.background = options.background ?? "grid";
    this.contentWidth = options.width ?? 0;
    this.contentHeight = options.height ?? 0;
    this.explicitSize = typeof options.width === "number" && typeof options.height === "number";

    this.root = document.createElement("div");
    this.root.className = ["lg-canvas-viewport", options.className || ""].filter(Boolean).join(" ");
    if (options.id) this.root.id = options.id;
    this.root.tabIndex = 0;
    this.root.setAttribute("role", "group");
    this.root.setAttribute("aria-label", options.label ?? "Canvas viewport");
    this.root.dataset.background = this.background;

    this.backdrop = document.createElement("div");
    this.backdrop.className = "lg-canvas-viewport__backdrop";
    this.stage = document.createElement("div");
    this.stage.className = "lg-canvas-viewport__stage";
    this.overlays = document.createElement("div");
    this.overlays.className = "lg-canvas-viewport__overlays";
    this.root.append(this.backdrop, this.stage, this.overlays);

    if (options.content) this.setContent(options.content);
    else this.applyContentSize();

    this.bindEvents();
    this.measure();

    if (options.initialView === "fit") {
      this.refreshContentSize();
      this.fitted = true;
      this.applyFit(false);
    } else {
      this.applyTransform();
    }
  }

  /* ------------------------------------------------------------------ */
  /* 公共状态                                                            */
  /* ------------------------------------------------------------------ */

  getZoom(): number {
    return this.zoomValue;
  }

  getPan(): CanvasViewportPoint {
    return { x: this.panX, y: this.panY };
  }

  getContentSize(): CanvasViewportSize {
    return { width: this.contentWidth, height: this.contentHeight };
  }

  getViewportSize(): CanvasViewportSize {
    return { width: this.viewWidth, height: this.viewHeight };
  }

  getState(): CanvasViewportState {
    return {
      zoom: this.zoomValue,
      x: this.panX,
      y: this.panY,
      contentWidth: this.contentWidth,
      contentHeight: this.contentHeight,
      viewportWidth: this.viewWidth,
      viewportHeight: this.viewHeight
    };
  }

  /** 当前「适合窗口」对应的缩放值；尺寸未知时返回当前缩放 */
  getFitZoom(): number {
    return this.computeFitZoom();
  }

  isFitted(): boolean {
    return this.fitted;
  }

  /* ------------------------------------------------------------------ */
  /* 视图操作                                                            */
  /* ------------------------------------------------------------------ */

  /** 以锚点（默认视口中心）缩放，保持锚点下的内容点不动 */
  setZoom(value: number, options: CanvasViewportZoomOptions = {}): this {
    const next = this.clampZoom(value);
    const emit = options.emit !== false;
    if (Math.abs(next - this.zoomValue) < 1e-6) return this;

    const previous = this.zoomValue;
    const ratio = next / previous;
    const anchor = options.anchor ?? { x: this.viewWidth / 2, y: this.viewHeight / 2 };
    const origin = this.contentOrigin();

    const nextOriginX = anchor.x - (anchor.x - origin.x) * ratio;
    const nextOriginY = anchor.y - (anchor.y - origin.y) * ratio;

    this.zoomValue = next;
    this.panX = nextOriginX + (this.contentWidth * next) / 2 - this.viewWidth / 2;
    this.panY = nextOriginY + (this.contentHeight * next) / 2 - this.viewHeight / 2;
    this.fitted = false;
    this.applyTransform();

    if (emit) {
      this.emit("zoom", this.zoomValue);
      this.options.onZoom?.(this.zoomValue);
      this.emitView();
    }
    return this;
  }

  zoomIn(factor = this.zoomStep, anchor?: CanvasViewportPoint): this {
    return this.setZoom(this.zoomValue * factor, { anchor });
  }

  zoomOut(factor = this.zoomStep, anchor?: CanvasViewportPoint): this {
    return this.setZoom(this.zoomValue / factor, { anchor });
  }

  /** 调整缩放范围（应用按自适应比例动态收紧时使用） */
  setZoomRange(minZoom: number, maxZoom: number): this {
    this.minZoom = Math.max(1e-4, minZoom);
    this.maxZoom = Math.max(this.minZoom, maxZoom);
    if (this.zoomValue < this.minZoom || this.zoomValue > this.maxZoom) this.setZoom(this.zoomValue);
    return this;
  }

  setPan(point: CanvasViewportPoint, emit = true): this {
    this.panX = point.x;
    this.panY = point.y;
    this.fitted = false;
    this.applyTransform();
    if (emit) {
      this.emit("pan", { x: this.panX, y: this.panY });
      this.options.onPan?.({ x: this.panX, y: this.panY });
      this.emitView();
    }
    return this;
  }

  /** 适合窗口，并记住该模式（视口尺寸变化后继续自适应） */
  fit(emit = true): this {
    // 尺寸还没测到（例如视图仍隐藏）时保留原来的 fitted 状态，
    // 等能测到尺寸时（resize 回调）再自适应，否则会静默丢掉「适合」模式。
    const wasFitted = this.fitted;
    this.fitted = false;
    this.measure();
    this.refreshContentSize();
    if (!this.canFit()) {
      this.fitted = wasFitted;
      return this;
    }
    this.fitted = true;
    this.applyFit(emit);
    return this;
  }

  /** 100% 且居中 */
  reset(emit = true): this {
    this.zoomValue = this.clampZoom(1);
    this.panX = 0;
    this.panY = 0;
    this.fitted = false;
    this.applyTransform();
    if (emit) {
      this.emit("zoom", this.zoomValue);
      this.options.onZoom?.(this.zoomValue);
      this.emitView();
    }
    return this;
  }

  /** 恢复某个状态快照（`getState()` 的返回值） */
  setState(state: Partial<CanvasViewportState>, emit = true): this {
    if (typeof state.contentWidth === "number" && typeof state.contentHeight === "number") {
      this.setContentSize(state.contentWidth, state.contentHeight, false);
    }
    if (typeof state.zoom === "number") this.zoomValue = this.clampZoom(state.zoom);
    if (typeof state.x === "number") this.panX = state.x;
    if (typeof state.y === "number") this.panY = state.y;
    this.fitted = false;
    this.applyTransform();
    if (emit) this.emitView();
    return this;
  }

  /* ------------------------------------------------------------------ */
  /* 内容                                                                */
  /* ------------------------------------------------------------------ */

  setContent(element: HTMLElement): this {
    if (this.contentElement && this.contentElement.parentElement === this.stage) {
      this.stage.removeChild(this.contentElement);
    }
    this.contentElement = element;
    this.stage.appendChild(element);
    this.refreshContentSize();
    return this;
  }

  getContent(): HTMLElement | null {
    return this.contentElement;
  }

  setContentSize(width: number, height: number, emit = true): this {
    this.explicitSize = true;
    this.contentWidth = Math.max(0, width);
    this.contentHeight = Math.max(0, height);
    this.applyContentSize();
    if (this.fitted && this.canFit()) {
      this.applyFit(emit);
    } else {
      this.applyTransform();
      if (emit) this.emitView();
    }
    return this;
  }

  /**
   * 重新测量内容尺寸；内容异步加载完成后调用。
   *
   * 尺寸一旦由 `options.width/height` 或 `setContentSize()` 显式给出就不再反测——
   * 内容放在被缩放的舞台里，`getBoundingClientRect()` 会返回缩放后的尺寸，
   * 反测会把「适合」算成 100% 并越缩越小（传 `force` 可以强制重测）。
   */
  refreshContentSize(force = false): this {
    const hasOptionSize = typeof this.options.width === "number" && typeof this.options.height === "number";
    if (hasOptionSize) {
      this.contentWidth = this.options.width as number;
      this.contentHeight = this.options.height as number;
    } else if ((force || !this.explicitSize) && this.contentElement) {
      // offsetWidth/offsetHeight 是布局尺寸，不受舞台 transform 影响
      const width = this.contentElement.offsetWidth || this.contentElement.getBoundingClientRect().width;
      const height = this.contentElement.offsetHeight || this.contentElement.getBoundingClientRect().height;
      if (width > 0) this.contentWidth = width;
      if (height > 0) this.contentHeight = height;
    }
    this.applyContentSize();
    if (this.fitted && this.canFit()) this.applyFit(false);
    return this;
  }

  /* ------------------------------------------------------------------ */
  /* 坐标换算                                                            */
  /* ------------------------------------------------------------------ */

  /** 屏幕坐标（相对视口左上角）→ 内容坐标 */
  screenToContent(point: CanvasViewportPoint): CanvasViewportPoint {
    const origin = this.contentOrigin();
    return {
      x: (point.x - origin.x) / this.zoomValue,
      y: (point.y - origin.y) / this.zoomValue
    };
  }

  /** 内容坐标 → 屏幕坐标（相对视口左上角） */
  contentToScreen(point: CanvasViewportPoint): CanvasViewportPoint {
    const origin = this.contentOrigin();
    return {
      x: origin.x + point.x * this.zoomValue,
      y: origin.y + point.y * this.zoomValue
    };
  }

  /** 视口尺寸（宿主布局完成后或测试里手动告知） */
  setViewportSize(width: number, height: number): this {
    if (width === this.viewWidth && height === this.viewHeight) return this;
    this.viewWidth = Math.max(0, width);
    this.viewHeight = Math.max(0, height);
    this.emit("resize", { width: this.viewWidth, height: this.viewHeight });
    this.options.onResize?.({ width: this.viewWidth, height: this.viewHeight });
    if (this.fitted && this.canFit()) {
      this.applyFit(true);
    } else {
      this.applyTransform();
    }
    return this;
  }

  /* ------------------------------------------------------------------ */
  /* 其他                                                                */
  /* ------------------------------------------------------------------ */

  setBackground(background: CanvasViewportBackground): this {
    this.background = background;
    this.root.dataset.background = background;
    this.applyTransform();
    return this;
  }

  /**
   * 添加 overlay。`viewport`：屏幕坐标、不随缩放；`content`：随内容缩放。
   */
  addOverlay(element: HTMLElement, anchor: "viewport" | "content" = "viewport"): this {
    (anchor === "content" ? this.stage : this.overlays).appendChild(element);
    return this;
  }

  removeOverlay(element: HTMLElement): this {
    element.parentElement?.removeChild(element);
    return this;
  }

  appendTo(parent: HTMLElement): this {
    parent.appendChild(this.root);
    this.measure();
    return this;
  }

  destroy(): this {
    if (this.destroyed) return this;
    this.destroyed = true;
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    for (const { type, handler } of this.windowListeners) window.removeEventListener(type, handler);
    this.windowListeners = [];
    this.root.removeEventListener("pointerdown", this.onPointerDown);
    this.root.removeEventListener("wheel", this.onWheel);
    this.root.removeEventListener("dblclick", this.onDoubleClick);
    this.root.removeEventListener("keydown", this.onKeyDown);
    this.root.removeEventListener("keyup", this.onKeyUp);
    this.root.removeEventListener("click", this.onClickCapture, true);
    this.root.parentElement?.removeChild(this.root);
    this.removeAllListeners();
    return this;
  }

  /* ------------------------------------------------------------------ */
  /* 内部                                                                */
  /* ------------------------------------------------------------------ */

  private clampZoom(value: number): number {
    if (!Number.isFinite(value)) return this.zoomValue;
    return Math.max(this.minZoom, Math.min(this.maxZoom, value));
  }

  private computeFitZoom(): number {
    if (!this.contentWidth || !this.contentHeight || !this.viewWidth || !this.viewHeight) return this.zoomValue;
    const padding = Math.max(0, this.fitPadding) * 2;
    const scaleX = (this.viewWidth - padding) / this.contentWidth;
    const scaleY = (this.viewHeight - padding) / this.contentHeight;
    const scale = Math.min(scaleX, scaleY);
    if (!Number.isFinite(scale) || scale <= 0) return this.zoomValue;
    return Math.max(this.minZoom, Math.min(this.maxZoom, scale));
  }

  private canFit(): boolean {
    return this.contentWidth > 0 && this.contentHeight > 0 && this.viewWidth > 0 && this.viewHeight > 0;
  }

  private applyFit(emit: boolean): this {
    this.zoomValue = this.clampZoom(this.computeFitZoom());
    this.panX = 0;
    this.panY = 0;
    this.applyTransform();
    if (emit) {
      this.emit("zoom", this.zoomValue);
      this.options.onZoom?.(this.zoomValue);
      this.emitView();
    }
    return this;
  }

  private emitView(): this {
    const state = this.getState();
    this.emit("view", state);
    this.options.onViewChange?.(state);
    return this;
  }

  /** 内容左上角在当前视口中的屏幕坐标 */
  private contentOrigin(): CanvasViewportPoint {
    return {
      x: this.viewWidth / 2 + this.panX - (this.contentWidth * this.zoomValue) / 2,
      y: this.viewHeight / 2 + this.panY - (this.contentHeight * this.zoomValue) / 2
    };
  }

  private applyContentSize(): void {
    if (this.contentWidth > 0) this.stage.style.width = `${this.contentWidth}px`;
    else this.stage.style.removeProperty("width");
    if (this.contentHeight > 0) this.stage.style.height = `${this.contentHeight}px`;
    else this.stage.style.removeProperty("height");
  }

  private applyTransform(): void {
    const origin = this.contentOrigin();
    const zoom = this.zoomValue;
    this.stage.style.transform = `translate(${origin.x}px, ${origin.y}px) scale(${zoom})`;

    if (this.background === "grid") {
      const cell = GRID_CELL * zoom;
      const wrap = (value: number) => ((value % cell) + cell) % cell;
      this.backdrop.style.backgroundSize = `${cell}px ${cell}px`;
      this.backdrop.style.backgroundPosition = `${wrap(origin.x)}px ${wrap(origin.y)}px`;
    }
  }

  private measure(): void {
    const rect = this.root.getBoundingClientRect();
    const width = rect.width || this.root.clientWidth || 0;
    const height = rect.height || this.root.clientHeight || 0;
    this.setViewportSize(width, height);
  }

  private bindEvents(): void {
    if (typeof ResizeObserver !== "undefined") {
      this.resizeObserver = new ResizeObserver(() => this.measure());
      this.resizeObserver.observe(this.root);
    }

    this.root.addEventListener("pointerdown", this.onPointerDown);
    this.root.addEventListener("wheel", this.onWheel, { passive: false });
    this.root.addEventListener("dblclick", this.onDoubleClick);
    this.root.addEventListener("keydown", this.onKeyDown);
    this.root.addEventListener("keyup", this.onKeyUp);
    this.root.addEventListener("click", this.onClickCapture, true);

    this.addWindowListener("pointermove", this.onPointerMove);
    this.addWindowListener("pointerup", this.onPointerUp);
    this.addWindowListener("pointercancel", this.onPointerUp);
  }

  private addWindowListener(type: string, handler: EventListener): void {
    window.addEventListener(type, handler);
    this.windowListeners.push({ type, handler });
  }

  private localPoint(event: MouseEvent): CanvasViewportPoint {
    const rect = this.root.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  private canStartPan(event: PointerEvent): boolean {
    if (this.panButtons.includes(event.button)) return true;
    if (this.options.canStartPan) return this.options.canStartPan(event, this);
    if (event.button !== 0 || !this.panWithLeftDrag) return false;
    if (this.dragging) return false;
    if (event.ctrlKey || event.metaKey || event.altKey) return false;
    if (this.spaceHeld) return this.spaceToPan;
    const target = event.target as Element | null;
    if (target && typeof target.closest === "function" && target.closest(INTERACTIVE_SELECTOR)) return false;
    return true;
  }

  private onPointerDown = (event: PointerEvent) => {
    this.movedSincePointerDown = false;
    if (!this.canStartPan(event)) return;
    event.preventDefault();
    this.dragging = true;
    this.dragStartX = event.clientX;
    this.dragStartY = event.clientY;
    this.dragOriginX = this.panX;
    this.dragOriginY = this.panY;
    this.root.classList.add("lg-canvas-viewport--panning");
    if (typeof this.root.setPointerCapture === "function" && event.pointerId !== undefined) {
      try {
        this.root.setPointerCapture(event.pointerId);
      } catch {
        /* jsdom / 老浏览器没有 pointer capture */
      }
    }
  };

  private onPointerMove = (event: Event) => {
    if (!this.dragging) return;
    const pointer = event as PointerEvent;
    const dx = pointer.clientX - this.dragStartX;
    const dy = pointer.clientY - this.dragStartY;
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) this.movedSincePointerDown = true;
    this.panX = this.dragOriginX + dx;
    this.panY = this.dragOriginY + dy;
    this.fitted = false;
    this.applyTransform();
    this.emit("pan", { x: this.panX, y: this.panY });
    this.options.onPan?.({ x: this.panX, y: this.panY });
  };

  private onPointerUp = () => {
    if (!this.dragging) return;
    this.dragging = false;
    this.root.classList.remove("lg-canvas-viewport--panning");
    this.emitView();
  };

  private onClickCapture = (event: MouseEvent) => {
    if (!this.movedSincePointerDown) return;
    this.movedSincePointerDown = false;
    event.preventDefault();
    event.stopPropagation();
  };

  private onWheel = (event: WheelEvent) => {
    event.preventDefault();
    if (this.wheelMode === "pan" && !event.ctrlKey && !event.metaKey) {
      this.setPan({
        x: this.panX - event.deltaX,
        y: this.panY - event.deltaY
      });
      return;
    }
    const anchor = this.localPoint(event);
    const factor = Math.pow(this.zoomStep, -event.deltaY / 100);
    this.setZoom(this.zoomValue * factor, { anchor });
  };

  private onDoubleClick = () => {
    if (!this.doubleClickToToggle) return;
    const fitZoom = this.computeFitZoom();
    if (this.fitted || Math.abs(this.zoomValue - fitZoom) < 0.01) {
      this.reset();
    } else {
      this.fit();
    }
  };

  private onKeyDown = (event: KeyboardEvent) => {
    if (event.key === " " || event.key === "Spacebar") {
      if (!this.spaceToPan) return;
      event.preventDefault();
      this.spaceHeld = true;
      this.root.classList.add("lg-canvas-viewport--space");
      return;
    }
    const anchor = { x: this.viewWidth / 2, y: this.viewHeight / 2 };
    switch (event.key) {
      case "+":
      case "=":
        event.preventDefault();
        this.zoomIn(this.zoomStep, anchor);
        break;
      case "-":
      case "_":
        event.preventDefault();
        this.zoomOut(this.zoomStep, anchor);
        break;
      case "0":
        event.preventDefault();
        this.fit();
        break;
      case "1":
        event.preventDefault();
        this.reset();
        break;
      default:
        break;
    }
  };

  private onKeyUp = (event: KeyboardEvent) => {
    if (event.key !== " " && event.key !== "Spacebar") return;
    this.spaceHeld = false;
    this.root.classList.remove("lg-canvas-viewport--space");
  };
}

export default CanvasViewport;
