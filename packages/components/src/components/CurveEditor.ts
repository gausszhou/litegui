import { EventMitter } from "@gausszhou/litegui-core";

export interface CurvePoint {
  x: number;
  y: number;
}

/** cubic-bezier 控制点：x1, y1, x2, y2（与 CSS / 动画缓动同源） */
export type BezierCurve = [number, number, number, number];

export type CurveMode = "points" | "bezier";

export interface CurveEditorState {
  mode: CurveMode;
  /** 映射曲线的控制点（0..1 归一化输入/输出），首尾固定 x = 0 / 1 */
  points: CurvePoint[];
  /** 缓动曲线的四个控制值 */
  bezier: BezierCurve;
  /** 当前选中的手柄：映射模式是点下标，缓动模式是 0 或 1 */
  activeIndex: number;
}

export interface CurveEditorOptions {
  /** `points` = 输入→输出映射曲线（影调曲线）；`bezier` = cubic-bezier 缓动，默认 `points` */
  mode?: CurveMode;
  points?: CurvePoint[];
  bezier?: BezierCurve;
  /** 缓动模式下允许 y 超出 0..1（back / elastic 这类过冲缓动需要），默认 false */
  allowOvershoot?: boolean;
  /** 背景直方图：每组 0..1，长度任意 */
  histogram?: number[] | null;
  /** 显示四等分网格，默认 true */
  grid?: boolean;
  /** 高度（px），默认 180；宽度跟随容器 */
  height?: number;
  /** 映射模式最多几个点，默认 16 */
  maxPoints?: number;
  /** 显示底部「In … · Out …」读数，默认 false（应用通常会自己渲染读数） */
  readout?: boolean;
  className?: string;
  label?: string;
  /** 拖动 / 键盘调整过程中的实时状态 */
  onChange?: (state: CurveEditorState) => void;
  /** 一次编辑结束（松开指针、键盘抬起、双击删点、回车） */
  onCommit?: (state: CurveEditorState) => void;
}

const SVG_NS = "http://www.w3.org/2000/svg";
const PADDING = 10;
/** 相邻控制点的最小间距，避免除零与手柄重叠 */
const MIN_GAP = 0.02;
const HIT_RADIUS = 12;
const DEFAULT_MAX_POINTS = 16;
const SAMPLES = 160;
const DEFAULT_HEIGHT = 180;

const clampTo = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

export const IDENTITY_POINTS: CurvePoint[] = [
  { x: 0, y: 0 },
  { x: 1, y: 1 }
];

export const LINEAR_BEZIER: BezierCurve = [0, 0, 1, 1];

/** 整理控制点：夹到 0..1、按 x 排序、首尾锁定在 0 / 1、相邻点留出最小间距。 */
export function normalizePoints(points: CurvePoint[]): CurvePoint[] {
  const sorted = points
    .filter(point => Number.isFinite(point.x) && Number.isFinite(point.y))
    .map(point => ({ x: clampTo(point.x, 0, 1), y: clampTo(point.y, 0, 1) }))
    .sort((a, b) => a.x - b.x);

  if (sorted.length === 0) return IDENTITY_POINTS.map(point => ({ ...point }));
  if (sorted.length === 1) return [{ x: 0, y: sorted[0].y }, { x: 1, y: sorted[0].y }];

  sorted[0].x = 0;
  sorted[sorted.length - 1].x = 1;
  for (let index = 1; index < sorted.length - 1; index += 1) {
    const min = sorted[index - 1].x + MIN_GAP;
    const max = sorted[index + 1].x - MIN_GAP;
    sorted[index].x = max > min ? clampTo(sorted[index].x, min, max) : (sorted[index - 1].x + sorted[index + 1].x) / 2;
  }
  return sorted;
}

/** 规范化 cubic-bezier：x 必须落在 0..1（保证曲线是函数），y 按需放开。 */
export function normalizeBezier(curve: BezierCurve, allowOvershoot = false): BezierCurve {
  const [x1, y1, x2, y2] = curve.map(value => (Number.isFinite(value) ? value : 0)) as BezierCurve;
  const limitY = (value: number): number => (allowOvershoot ? clampTo(value, -4, 5) : clampTo(value, 0, 1));
  return [clampTo(x1, 0, 1), limitY(y1), clampTo(x2, 0, 1), limitY(y2)];
}

/** Fritsch–Carlson 单调斜率：保证插值曲线不过冲，影调曲线不会出现回勾。 */
function monotoneSlopes(points: CurvePoint[]): number[] {
  const count = points.length;
  const delta: number[] = [];
  for (let index = 0; index < count - 1; index += 1) {
    delta.push((points[index + 1].y - points[index].y) / Math.max(1e-6, points[index + 1].x - points[index].x));
  }

  const slopes: number[] = [delta[0] ?? 0];
  for (let index = 1; index < count - 1; index += 1) {
    if (delta[index - 1] * delta[index] <= 0) slopes.push(0);
    else slopes.push((delta[index - 1] + delta[index]) / 2);
  }
  slopes.push(delta[count - 2] ?? 0);

  for (let index = 0; index < count - 1; index += 1) {
    if (Math.abs(delta[index]) < 1e-6) {
      slopes[index] = 0;
      slopes[index + 1] = 0;
      continue;
    }
    const alpha = slopes[index] / delta[index];
    const beta = slopes[index + 1] / delta[index];
    const total = alpha * alpha + beta * beta;
    if (total > 9) {
      const tau = 3 / Math.sqrt(total);
      slopes[index] = tau * alpha * delta[index];
      slopes[index + 1] = tau * beta * delta[index];
    }
  }
  return slopes;
}

/** 求映射曲线在 x 处的输出（0..1），即 y = f(x)。 */
export function sampleToneCurve(points: CurvePoint[], x: number): number {
  const curve = points.length >= 2 ? points : IDENTITY_POINTS;
  const value = clampTo(x, 0, 1);
  if (value <= curve[0].x) return curve[0].y;
  if (value >= curve[curve.length - 1].x) return curve[curve.length - 1].y;

  const slopes = monotoneSlopes(curve);
  let segment = curve.length - 2;
  for (let index = 0; index < curve.length - 1; index += 1) {
    if (value <= curve[index + 1].x) {
      segment = index;
      break;
    }
  }

  const start = curve[segment];
  const end = curve[segment + 1];
  const span = Math.max(1e-6, end.x - start.x);
  const t = clampTo((value - start.x) / span, 0, 1);
  const t2 = t * t;
  const t3 = t2 * t;
  const h00 = 2 * t3 - 3 * t2 + 1;
  const h10 = t3 - 2 * t2 + t;
  const h01 = -2 * t3 + 3 * t2;
  const h11 = t3 - t2;
  return clampTo(
    h00 * start.y + h10 * span * slopes[segment] + h01 * end.y + h11 * span * slopes[segment + 1],
    0,
    1
  );
}

/** 参数 t 上的贝塞尔坐标（x(t), y(t)）。 */
function bezierPoint(curve: BezierCurve, t: number): CurvePoint {
  const [x1, y1, x2, y2] = curve;
  const mt = 1 - t;
  const a = 3 * mt * mt * t;
  const b = 3 * mt * t * t;
  const c = t * t * t;
  return { x: a * x1 + b * x2 + c, y: a * y1 + b * y2 + c };
}

/** 缓动曲线的进度：给定时间 x（0..1）返回进度 y，等价于 CSS cubic-bezier 的求值。 */
export function bezierEasing(curve: BezierCurve, x: number): number {
  const target = clampTo(x, 0, 1);
  if (target <= 0) return 0;
  if (target >= 1) return 1;

  let t = target;
  for (let index = 0; index < 8; index += 1) {
    const error = bezierPoint(curve, t).x - target;
    if (Math.abs(error) < 1e-6) break;
    const slope = (bezierPoint(curve, Math.min(1, t + 1e-4)).x - bezierPoint(curve, Math.max(0, t - 1e-4)).x) / 2e-4;
    if (Math.abs(slope) < 1e-6) break;
    t = clampTo(t - error / slope, 0, 1);
  }

  if (Math.abs(bezierPoint(curve, t).x - target) > 1e-4) {
    let low = 0;
    let high = 1;
    for (let index = 0; index < 24; index += 1) {
      const mid = (low + high) / 2;
      if (bezierPoint(curve, mid).x < target) low = mid;
      else high = mid;
    }
    t = (low + high) / 2;
  }
  return bezierPoint(curve, t).y;
}

function createSvg<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attributes: Record<string, string | number> = {}
): SVGElementTagNameMap[K] {
  const element = document.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, String(value));
  return element;
}

/**
 * CurveEditor — 影调曲线 / 缓动曲线编辑器。
 *
 * 两种模式共用同一套坐标、拖拽与键盘逻辑：
 * - `points`：输入→输出映射曲线，Fritsch–Carlson 单调三次插值，点击空白处插点、拖动、
 *   双击删除，可选直方图背景。
 * - `bezier`：cubic-bezier 缓动（x1, y1, x2, y2），两个手柄 + 切线参考线，
 *   `allowOvershoot` 时 y 可以超出 0..1（back / elastic）。
 *
 * ```ts
 * const editor = new CurveEditor({
 *   points: [{ x: 0, y: 0 }, { x: 0.5, y: 0.6 }, { x: 1, y: 1 }],
 *   onChange: state => applyCurve(state.points),
 *   onCommit: state => pushHistory(state.points)
 * });
 * editor.appendTo(panel);
 * const lut = Array.from({ length: 256 }, (_, i) => editor.sample(i / 255) * 255);
 * ```
 *
 * BEM: `.lg-curve-editor` [--points/--bezier/--dragging], `__plot`, `__grid`, `__curve`,
 * `__identity`, `__histogram`, `__guide`, `__handle` [--active], `__readout`
 */
export class CurveEditor extends EventMitter {
  public readonly root: HTMLElement;
  public readonly plot: SVGSVGElement;
  public options: CurveEditorOptions;

  private readonly frame: SVGRectElement;
  private readonly grid: SVGGElement;
  private readonly histogramPath: SVGPathElement;
  private readonly identity: SVGLineElement;
  private readonly guides: SVGLineElement[];
  private readonly curvePath: SVGPathElement;
  private readonly handleGroup: SVGGElement;
  private readout: HTMLElement | null = null;
  private observer: ResizeObserver | null = null;

  private mode: CurveMode;
  private points: CurvePoint[];
  private bezier: BezierCurve;
  private histogram: number[] | null;
  private activeIndex = 0;
  private dragging: number | null = null;
  private pendingCommit = false;
  private width = 0;
  private height = 0;
  /** 纵向可视范围：缓动模式允许过冲时会跟着手柄扩大，避免手柄被画到画布外 */
  private rangeLow = 0;
  private rangeHigh = 1;

  constructor(options: CurveEditorOptions = {}) {
    super();
    this.options = { mode: "points", grid: true, maxPoints: DEFAULT_MAX_POINTS, ...options };
    this.mode = this.options.mode ?? "points";
    this.points = normalizePoints(this.options.points ?? IDENTITY_POINTS);
    this.bezier = normalizeBezier(this.options.bezier ?? LINEAR_BEZIER, this.options.allowOvershoot);
    this.histogram = this.options.histogram ?? null;
    this.updateRange();

    this.root = document.createElement("div");
    this.root.className = "lg-curve-editor";
    if (this.options.className) {
      for (const name of this.options.className.split(/\s+/).filter(Boolean)) this.root.classList.add(name);
    }
    this.root.tabIndex = 0;
    this.root.setAttribute("role", "application");
    this.root.setAttribute("aria-label", this.options.label ?? "曲线编辑器");
    if (this.options.height) this.root.style.height = `${this.options.height}px`;

    this.plot = createSvg("svg", { class: "lg-curve-editor__plot" });
    this.frame = createSvg("rect", { class: "lg-curve-editor__frame" });
    this.grid = createSvg("g", { class: "lg-curve-editor__grid" });
    this.histogramPath = createSvg("path", { class: "lg-curve-editor__histogram" });
    this.identity = createSvg("line", { class: "lg-curve-editor__identity" });
    this.guides = [
      createSvg("line", { class: "lg-curve-editor__guide" }),
      createSvg("line", { class: "lg-curve-editor__guide" })
    ];
    this.curvePath = createSvg("path", { class: "lg-curve-editor__curve" });
    this.handleGroup = createSvg("g", { class: "lg-curve-editor__handles" });

    this.plot.append(
      this.frame,
      this.grid,
      this.histogramPath,
      this.identity,
      ...this.guides,
      this.curvePath,
      this.handleGroup
    );
    this.root.append(this.plot);

    if (this.options.readout) {
      this.readout = document.createElement("div");
      this.readout.className = "lg-curve-editor__readout";
      this.root.append(this.readout);
    }

    this.syncDataset();
    this.bindEvents();
    if (typeof ResizeObserver === "function") {
      this.observer = new ResizeObserver(() => this.refresh());
      this.observer.observe(this.root);
    }
    this.refresh();
  }

  /* ------------------------------------------------------------------ 状态 */

  getMode(): CurveMode {
    return this.mode;
  }

  setMode(mode: CurveMode, emit = true): this {
    if (this.mode === mode) return this;
    this.mode = mode;
    this.activeIndex = 0;
    this.updateRange();
    this.syncDataset();
    this.render();
    if (emit) this.emitChange(false);
    return this;
  }

  getPoints(): CurvePoint[] {
    return this.points.map(point => ({ ...point }));
  }

  setPoints(points: CurvePoint[], emit = true): this {
    this.points = normalizePoints(points);
    this.activeIndex = Math.min(this.activeIndex, this.points.length - 1);
    this.syncDataset();
    this.render();
    if (emit) this.emitChange(false);
    return this;
  }

  /** 是否允许缓动曲线 y 超出 0..1（关掉时会把现有手柄夹回范围内） */
  setAllowOvershoot(allow: boolean, emit = true): this {
    this.options.allowOvershoot = allow;
    this.bezier = normalizeBezier(this.bezier, allow);
    this.updateRange();
    this.render();
    if (emit) this.emitChange(false);
    return this;
  }

  getBezier(): BezierCurve {
    return [...this.bezier];
  }

  setBezier(curve: BezierCurve, emit = true): this {
    this.bezier = normalizeBezier(curve, this.options.allowOvershoot);
    this.updateRange();
    this.syncDataset();
    this.render();
    if (emit) this.emitChange(false);
    return this;
  }

  getState(): CurveEditorState {
    return {
      mode: this.mode,
      points: this.getPoints(),
      bezier: this.getBezier(),
      activeIndex: this.activeIndex
    };
  }

  setState(state: Partial<CurveEditorState>, emit = true): this {
    if (state.mode) this.mode = state.mode;
    if (state.points) this.points = normalizePoints(state.points);
    if (state.bezier) this.bezier = normalizeBezier(state.bezier, this.options.allowOvershoot);
    if (typeof state.activeIndex === "number") this.activeIndex = state.activeIndex;
    this.activeIndex = Math.max(0, Math.min(this.activeIndex, this.handleCount() - 1));
    this.syncDataset();
    this.render();
    if (emit) this.emitChange(false);
    return this;
  }

  getActiveIndex(): number {
    return this.activeIndex;
  }

  /** 当前模式下的映射函数：映射曲线返回 f(x)，缓动曲线返回进度 */
  sample(x: number): number {
    return this.mode === "bezier" ? bezierEasing(this.bezier, x) : sampleToneCurve(this.points, x);
  }

  /** 按曲线插入一个点（y 默认取曲线当前值，插入时曲线不跳变），返回新点下标 */
  addPoint(x: number, y?: number): number {
    const index = this.insertPoint(x, y);
    if (index < 0) return -1;
    this.activeIndex = index;
    this.emitChange(true);
    return index;
  }

  /** 插入点但不发事件：拖拽新建点时由 beginDrag 统一派发 */
  private insertPoint(x: number, y?: number): number {
    if (this.mode !== "points") return -1;
    if (this.points.length >= (this.options.maxPoints ?? DEFAULT_MAX_POINTS)) return -1;
    const value = clampTo(x, MIN_GAP, 1 - MIN_GAP);
    const point = { x: value, y: y === undefined ? sampleToneCurve(this.points, value) : clampTo(y, 0, 1) };
    const at = this.points.findIndex(candidate => candidate.x > value);
    this.points.splice(at < 0 ? this.points.length : at, 0, point);
    this.points = normalizePoints(this.points);
    // 归一化会微调 x，按最接近的点回找下标
    let nearest = 0;
    let distance = Number.POSITIVE_INFINITY;
    this.points.forEach((candidate, index) => {
      const next = Math.abs(candidate.x - point.x);
      if (next < distance) {
        distance = next;
        nearest = index;
      }
    });
    return nearest;
  }

  /** 删除一个内部点（首尾点不可删），返回是否删除成功 */
  removePoint(index: number): boolean {
    if (index <= 0 || index >= this.points.length - 1) return false;
    this.points.splice(index, 1);
    this.activeIndex = Math.min(index, this.points.length - 1);
    this.emitChange(true);
    return true;
  }

  /** 回到恒等曲线（映射：y = x；缓动：linear） */
  reset(emit = true): this {
    this.points = IDENTITY_POINTS.map(point => ({ ...point }));
    this.bezier = normalizeBezier(LINEAR_BEZIER, this.options.allowOvershoot);
    this.activeIndex = 0;
    this.syncDataset();
    this.render();
    if (emit) this.emitChange(true);
    return this;
  }

  setHistogram(values: number[] | null): this {
    this.histogram = values && values.length > 0 ? values.map(value => clampTo(value, 0, 1)) : null;
    this.render();
    return this;
  }

  /* ---------------------------------------------------------------- 布局 */

  /** 手动指定尺寸（不依赖布局测量，便于测试与弹层里的预渲染） */
  setSize(width: number, height: number): this {
    this.width = Math.max(0, width);
    this.height = Math.max(0, height);
    this.render();
    return this;
  }

  /** 重新测量容器尺寸并重绘（内容或主题变化后调用） */
  refresh(): this {
    // 优先用布局矩形（可被测试桩替换），再回落到 clientWidth/Height
    const rect = this.root.getBoundingClientRect();
    const width = Math.round(rect.width) || this.root.clientWidth;
    const height = Math.round(rect.height) || this.root.clientHeight || this.options.height || DEFAULT_HEIGHT;
    if (width === this.width && height === this.height) {
      this.render();
      return this;
    }
    this.width = width;
    this.height = height;
    this.render();
    return this;
  }

  appendTo(parent: HTMLElement): this {
    parent.appendChild(this.root);
    this.refresh();
    return this;
  }

  destroy(): void {
    this.observer?.disconnect();
    this.observer = null;
    this.plot.removeEventListener("pointerdown", this.onPointerDown);
    this.plot.removeEventListener("pointermove", this.onPointerMove);
    this.plot.removeEventListener("pointerup", this.onPointerUp);
    this.plot.removeEventListener("pointercancel", this.onPointerUp);
    this.plot.removeEventListener("dblclick", this.onDoubleClick);
    this.root.removeEventListener("keydown", this.onKeyDown);
    this.root.removeEventListener("keyup", this.onKeyUp);
    this.removeAllListeners();
  }

  /* ---------------------------------------------------------------- 交互 */

  private bindEvents(): void {
    this.plot.addEventListener("pointerdown", this.onPointerDown);
    this.plot.addEventListener("pointermove", this.onPointerMove);
    this.plot.addEventListener("pointerup", this.onPointerUp);
    this.plot.addEventListener("pointercancel", this.onPointerUp);
    this.plot.addEventListener("dblclick", this.onDoubleClick);
    this.root.addEventListener("keydown", this.onKeyDown);
    this.root.addEventListener("keyup", this.onKeyUp);
  }

  private onPointerDown = (event: MouseEvent): void => {
    const point = this.localPoint(event);
    const hit = this.hitTest(point);

    if (hit >= 0) {
      this.beginDrag(hit, event);
      return;
    }
    if (this.mode === "bezier") return;
    if (this.points.length >= (this.options.maxPoints ?? DEFAULT_MAX_POINTS)) return;

    const value = this.toValue(point);
    const created = this.insertPoint(value.x);
    if (created >= 0) this.beginDrag(created, event);
  };

  private onPointerMove = (event: MouseEvent): void => {
    if (this.dragging === null) return;
    const value = this.toValue(this.localPoint(event));

    if (this.mode === "bezier") {
      const next = normalizeBezier(
        [
          this.dragging === 0 ? clampTo(value.x, 0, 1) : this.bezier[0],
          this.dragging === 0 ? value.y : this.bezier[1],
          this.dragging === 1 ? clampTo(value.x, 0, 1) : this.bezier[2],
          this.dragging === 1 ? value.y : this.bezier[3]
        ],
        this.options.allowOvershoot
      );
      this.bezier = next;
    } else {
      const point = this.points[this.dragging];
      point.y = clampTo(value.y, 0, 1);
      if (this.dragging === 0) point.x = 0;
      else if (this.dragging === this.points.length - 1) point.x = 1;
      else {
        point.x = clampTo(
          value.x,
          this.points[this.dragging - 1].x + MIN_GAP,
          this.points[this.dragging + 1].x - MIN_GAP
        );
      }
    }
    this.emitChange(false);
  };

  private onPointerUp = (): void => {
    if (this.dragging === null) return;
    this.dragging = null;
    this.root.classList.remove("lg-curve-editor--dragging");
    this.emitChange(true);
  };

  private onDoubleClick = (event: MouseEvent): void => {
    if (this.mode !== "points") return;
    const index = this.hitTest(this.localPoint(event));
    if (index > 0 && index < this.points.length - 1) {
      event.preventDefault();
      this.removePoint(index);
    }
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "Tab") {
      const count = this.handleCount();
      if (count <= 1) return;
      const direction = event.shiftKey ? -1 : 1;
      this.select((this.activeIndex + direction + count) % count);
      event.preventDefault();
      return;
    }

    if (event.key === "Delete" || event.key === "Backspace") {
      if (this.mode !== "points") return;
      if (this.removePoint(this.activeIndex)) event.preventDefault();
      return;
    }

    const step = event.shiftKey ? 8 / 128 : 1 / 128;
    const dx = event.key === "ArrowRight" ? step : event.key === "ArrowLeft" ? -step : 0;
    const dy = event.key === "ArrowUp" ? step : event.key === "ArrowDown" ? -step : 0;
    if (dx === 0 && dy === 0) return;

    event.preventDefault();
    if (!event.repeat) this.select(this.activeIndex);
    this.nudge(dx, dy);
    this.emitChange(false);
    this.pendingCommit = true;
  };

  private onKeyUp = (): void => {
    if (!this.pendingCommit) return;
    this.pendingCommit = false;
    this.emitChange(true);
  };

  private select(index: number): void {
    if (index === this.activeIndex) return;
    this.activeIndex = index;
    this.render();
    this.emit("select", { index, value: this.handleValue(index) });
  }

  private beginDrag(index: number, event: MouseEvent): void {
    event.preventDefault();
    this.dragging = index;
    this.root.classList.add("lg-curve-editor--dragging");
    this.root.focus({ preventScroll: true });
    const pointerId = (event as PointerEvent).pointerId;
    if (typeof this.plot.setPointerCapture === "function" && typeof pointerId === "number") {
      try {
        this.plot.setPointerCapture(pointerId);
      } catch {
        /* jsdom / 非指针环境 */
      }
    }
    this.activeIndex = index;
    this.emit("select", { index, value: this.handleValue(index) });
    this.emitChange(false);
  }

  private nudge(dx: number, dy: number): void {
    if (this.mode === "bezier") {
      const base = this.activeIndex * 2;
      this.bezier = normalizeBezier(
        [
          base === 0 ? clampTo(this.bezier[0] + dx, 0, 1) : this.bezier[0],
          base === 0 ? this.bezier[1] + dy : this.bezier[1],
          base === 2 ? clampTo(this.bezier[2] + dx, 0, 1) : this.bezier[2],
          base === 2 ? this.bezier[3] + dy : this.bezier[3]
        ],
        this.options.allowOvershoot
      );
      return;
    }

    const point = this.points[this.activeIndex];
    if (!point) return;
    point.y = clampTo(point.y + dy, 0, 1);
    if (this.activeIndex > 0 && this.activeIndex < this.points.length - 1) {
      point.x = clampTo(
        point.x + dx,
        this.points[this.activeIndex - 1].x + MIN_GAP,
        this.points[this.activeIndex + 1].x - MIN_GAP
      );
    }
  }

  private emitChange(commit: boolean): void {
    if (commit) this.updateRange();
    this.syncDataset();
    this.render();
    const state = this.getState();
    this.options.onChange?.(state);
    this.emit("change", state);
    if (commit) {
      this.options.onCommit?.(state);
      this.emit("commit", state);
    }
  }

  private syncDataset(): void {
    this.root.dataset.mode = this.mode;
    this.root.dataset.points = String(this.points.length);
    this.root.dataset.active = String(this.activeIndex);
    this.root.classList.toggle("lg-curve-editor--points", this.mode === "points");
    this.root.classList.toggle("lg-curve-editor--bezier", this.mode === "bezier");
  }

  /* ---------------------------------------------------------------- 几何 */

  private handleCount(): number {
    return this.mode === "bezier" ? 2 : this.points.length;
  }

  private handleValue(index: number): CurvePoint {
    if (this.mode !== "bezier") return { ...this.points[index] };
    const base = index * 2;
    return { x: this.bezier[base], y: this.bezier[base + 1] };
  }

  private handlePoints(): CurvePoint[] {
    if (this.mode !== "bezier") return this.points;
    return [
      { x: this.bezier[0], y: this.bezier[1] },
      { x: this.bezier[2], y: this.bezier[3] }
    ];
  }

  /** 缓动模式允许过冲时，纵向范围要跟着手柄走，否则手柄会被画到画布外 */
  private updateRange(): void {
    if (this.mode === "bezier" && this.options.allowOvershoot) {
      const low = Math.min(0, this.bezier[1], this.bezier[3]);
      const high = Math.max(1, this.bezier[1], this.bezier[3]);
      this.rangeLow = low - 0.06;
      this.rangeHigh = high + 0.06;
      return;
    }
    this.rangeLow = 0;
    this.rangeHigh = 1;
  }

  private yMin(): number {
    return this.rangeLow;
  }

  private yMax(): number {
    return this.rangeHigh;
  }

  private plotBox(): { x: number; y: number; width: number; height: number } {
    return {
      x: PADDING,
      y: PADDING,
      width: Math.max(1, this.width - PADDING * 2),
      height: Math.max(1, this.height - PADDING * 2)
    };
  }

  private toPlot(point: CurvePoint): { x: number; y: number } {
    const box = this.plotBox();
    return {
      x: box.x + point.x * box.width,
      y: box.y + ((this.yMax() - point.y) / (this.yMax() - this.yMin())) * box.height
    };
  }

  private toValue(position: { x: number; y: number }): CurvePoint {
    const box = this.plotBox();
    return {
      x: (position.x - box.x) / box.width,
      y: this.yMax() - ((position.y - box.y) / box.height) * (this.yMax() - this.yMin())
    };
  }

  private localPoint(event: MouseEvent): { x: number; y: number } {
    const rect = this.plot.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  private hitTest(position: { x: number; y: number }): number {
    let nearest = -1;
    let distance = HIT_RADIUS;
    this.handlePoints().forEach((point, index) => {
      const projected = this.toPlot(point);
      const next = Math.hypot(projected.x - position.x, projected.y - position.y);
      if (next < distance) {
        nearest = index;
        distance = next;
      }
    });
    return nearest;
  }

  /* ---------------------------------------------------------------- 渲染 */

  private render(): void {
    if (this.width <= 0 || this.height <= 0) return;

    this.plot.setAttribute("viewBox", `0 0 ${this.width} ${this.height}`);
    this.plot.setAttribute("width", String(this.width));
    this.plot.setAttribute("height", String(this.height));

    this.frame.setAttribute("x", "0.5");
    this.frame.setAttribute("y", "0.5");
    this.frame.setAttribute("width", String(Math.max(1, this.width - 1)));
    this.frame.setAttribute("height", String(Math.max(1, this.height - 1)));

    this.renderGrid();
    this.renderHistogram();

    const start = this.toPlot({ x: 0, y: 0 });
    const end = this.toPlot({ x: 1, y: 1 });
    this.identity.setAttribute("x1", String(start.x));
    this.identity.setAttribute("y1", String(start.y));
    this.identity.setAttribute("x2", String(end.x));
    this.identity.setAttribute("y2", String(end.y));

    this.renderGuides();
    this.renderCurve();
    this.renderHandles();
    this.renderReadout();
    this.syncDataset();
  }

  private renderGrid(): void {
    this.grid.textContent = "";
    if (!this.options.grid) return;
    const box = this.plotBox();
    for (let index = 1; index < 4; index += 1) {
      const x = box.x + (box.width / 4) * index;
      const y = box.y + (box.height / 4) * index;
      this.grid.append(
        createSvg("line", { class: "lg-curve-editor__grid-line", x1: x, y1: box.y, x2: x, y2: box.y + box.height }),
        createSvg("line", { class: "lg-curve-editor__grid-line", x1: box.x, y1: y, x2: box.x + box.width, y2: y })
      );
    }
  }

  private renderHistogram(): void {
    if (!this.histogram || this.histogram.length === 0) {
      this.histogramPath.removeAttribute("d");
      return;
    }
    const box = this.plotBox();
    const step = box.width / this.histogram.length;
    let path = "";
    this.histogram.forEach((value, index) => {
      const height = clampTo(value, 0, 1) * box.height;
      const x = box.x + index * step;
      path += `M${x.toFixed(2)},${(box.y + box.height - height).toFixed(2)}h${Math.max(1, step - 0.4).toFixed(2)}v${height.toFixed(2)}h${(-Math.max(1, step - 0.4)).toFixed(2)}z`;
    });
    this.histogramPath.setAttribute("d", path);
  }

  private renderGuides(): void {
    const bezier = this.mode === "bezier";
    this.guides.forEach(guide => {
      if (!bezier) {
        guide.removeAttribute("x1");
        guide.classList.remove("lg-curve-editor__guide--visible");
        return;
      }
      guide.classList.add("lg-curve-editor__guide--visible");
    });
    if (!bezier) return;

    const origin = this.toPlot({ x: 0, y: 0 });
    const finish = this.toPlot({ x: 1, y: 1 });
    const first = this.toPlot({ x: this.bezier[0], y: this.bezier[1] });
    const second = this.toPlot({ x: this.bezier[2], y: this.bezier[3] });
    const pairs: Array<[{ x: number; y: number }, { x: number; y: number }]> = [
      [origin, first],
      [finish, second]
    ];
    this.guides.forEach((guide, index) => {
      const [from, to] = pairs[index];
      guide.setAttribute("x1", String(from.x));
      guide.setAttribute("y1", String(from.y));
      guide.setAttribute("x2", String(to.x));
      guide.setAttribute("y2", String(to.y));
    });
  }

  private renderCurve(): void {
    let path = "";
    for (let index = 0; index <= SAMPLES; index += 1) {
      const ratio = index / SAMPLES;
      const value =
        this.mode === "bezier" ? bezierPoint(this.bezier, ratio) : { x: ratio, y: sampleToneCurve(this.points, ratio) };
      const projected = this.toPlot(value);
      path += `${index === 0 ? "M" : "L"}${projected.x.toFixed(2)},${projected.y.toFixed(2)}`;
    }
    this.curvePath.setAttribute("d", path);
  }

  private renderHandles(): void {
    const handles = this.handlePoints();
    while (this.handleGroup.children.length > handles.length) this.handleGroup.lastElementChild?.remove();
    while (this.handleGroup.children.length < handles.length) {
      this.handleGroup.append(createSvg("circle", { class: "lg-curve-editor__handle", r: 4.5 }));
    }
    handles.forEach((point, index) => {
      const circle = this.handleGroup.children[index] as SVGCircleElement;
      const projected = this.toPlot(point);
      circle.setAttribute("cx", projected.x.toFixed(2));
      circle.setAttribute("cy", projected.y.toFixed(2));
      circle.setAttribute("r", index === this.activeIndex ? "5.2" : "4.2");
      circle.classList.toggle("lg-curve-editor__handle--active", index === this.activeIndex);
      circle.dataset.index = String(index);
    });
  }

  private renderReadout(): void {
    if (!this.readout) return;
    if (this.mode === "bezier") {
      this.readout.textContent = `cubic-bezier(${this.bezier.map(value => value.toFixed(2)).join(", ")})`;
      return;
    }
    const active = this.points[this.activeIndex] ?? this.points[0];
    this.readout.textContent = `In ${Math.round(active.x * 255)} · Out ${Math.round(active.y * 255)}`;
  }
}

export default CurveEditor;
