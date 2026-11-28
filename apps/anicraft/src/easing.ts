/**
 * 缓动曲线：AniCraft 的补间使用三次贝塞尔缓动（8 个预设 + 自定义曲线）。
 * 预设与 CSS cubic-bezier 同源，因此曲线图、插值结果与前端直觉一致。
 */

export type EaseId =
  | "linear"
  | "in-quad"
  | "out-quad"
  | "in-out-quad"
  | "in-cubic"
  | "out-cubic"
  | "in-out-cubic"
  | "out-back"
  | "custom";

export interface EasePreset {
  id: EaseId;
  label: string;
  /** cubic-bezier 控制点 x1, y1, x2, y2 */
  curve: [number, number, number, number];
}

export const EASE_PRESETS: EasePreset[] = [
  { id: "linear", label: "Linear", curve: [0, 0, 1, 1] },
  { id: "in-quad", label: "Ease in (quad)", curve: [0.33, 0, 0.67, 0.33] },
  { id: "out-quad", label: "Ease out (quad)", curve: [0.33, 0.67, 0.67, 1] },
  { id: "in-out-quad", label: "Ease in-out (quad)", curve: [0.65, 0, 0.35, 1] },
  { id: "in-cubic", label: "Ease in (cubic)", curve: [0.33, 0, 0.67, 0] },
  { id: "out-cubic", label: "Ease out (cubic)", curve: [0.33, 1, 0.67, 1] },
  { id: "in-out-cubic", label: "Ease in-out (cubic)", curve: [0.85, 0, 0.15, 1] },
  { id: "out-back", label: "Ease out (back)", curve: [0.34, 1.56, 0.64, 1] }
];

export const DEFAULT_CURVE: [number, number, number, number] = EASE_PRESETS[1].curve;

export function presetCurve(id: EaseId): [number, number, number, number] {
  return EASE_PRESETS.find(preset => preset.id === id)?.curve ?? EASE_PRESETS[0].curve;
}

export function easeLabel(id: EaseId): string {
  if (id === "custom") return "Custom ease";
  return EASE_PRESETS.find(preset => preset.id === id)?.label ?? "Linear";
}

export function easeSelectOptions(): Array<{ value: string; label: string }> {
  return [
    ...EASE_PRESETS.map(preset => ({ value: preset.id, label: preset.label })),
    { value: "custom", label: "Custom ease" }
  ];
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function bezierAxis(t: number, a: number, b: number): number {
  // B(t) = 3(1-t)²t·a + 3(1-t)t²·b + t³（端点 0 与 1 固定）
  const inv = 1 - t;
  return 3 * inv * inv * t * a + 3 * inv * t * t * b + t * t * t;
}

function bezierSlope(t: number, a: number, b: number): number {
  const inv = 1 - t;
  return 3 * inv * inv * a + 6 * inv * t * (b - a) + 3 * t * t * (1 - b);
}

/** 解出 x(t) = x 的 t，再取 y(t)；x 控制点限制在 [0,1] 内生。 */
function solveCurve(x: number, curve: number[]): number {
  const x1 = clamp(curve[0] ?? 0, 0, 1);
  const y1 = curve[1] ?? 0;
  const x2 = clamp(curve[2] ?? 1, 0, 1);
  const y2 = curve[3] ?? 1;
  const target = clamp(x, 0, 1);
  let t = target;
  for (let i = 0; i < 8; i++) {
    const current = bezierAxis(t, x1, x2);
    const slope = bezierSlope(t, x1, x2);
    if (Math.abs(current - target) < 1e-5) break;
    if (Math.abs(slope) < 1e-6) break;
    t = clamp(t - (current - target) / slope, 0, 1);
  }
  // 牛顿法不收敛时退化为二分，确保曲线单调、无跳变
  if (Math.abs(bezierAxis(t, x1, x2) - target) > 1e-4) {
    let low = 0;
    let high = 1;
    for (let i = 0; i < 20; i++) {
      t = (low + high) / 2;
      if (bezierAxis(t, x1, x2) < target) low = t;
      else high = t;
    }
  }
  return bezierAxis(t, y1, y2);
}

/** 给定缓动 id 与自定义曲线，返回 0..1 的缓动进度。 */
export function easeAt(id: EaseId, progress: number, curve?: number[]): number {
  const t = clamp(progress, 0, 1);
  const points = id === "custom" && curve && curve.length === 4 ? curve : presetCurve(id);
  return solveCurve(t, points);
}

export interface CurveHandles {
  p1: { x: number; y: number };
  p2: { x: number; y: number };
}

export interface DrawCurveOptions {
  showHandles?: boolean;
  hoverHandle?: number;
  accent?: string;
}

/**
 * 在画布上绘制缓动曲线：浅色对角基准线 + 紫色缓动曲线 +（自定义时）控制点。
 * 返回控制点的像素坐标，供拖拽编辑命中使用。
 */
export function drawEaseCurve(
  canvas: HTMLCanvasElement,
  curve: number[],
  options: DrawCurveOptions = {}
): CurveHandles {
  const dpr = window.devicePixelRatio || 1;
  const width = canvas.clientWidth || 200;
  const height = canvas.clientHeight || 84;
  if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return { p1: { x: 0, y: 0 }, p2: { x: 0, y: 0 } };
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const padding = 10;
  const plotW = Math.max(1, width - padding * 2);
  const plotH = Math.max(1, height - padding * 2);
  const toX = (t: number) => padding + t * plotW;
  const toY = (v: number) => height - padding - v * plotH;

  ctx.strokeStyle = "rgba(255,255,255,0.05)";
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const x = toX(i / 4);
    const y = toY(i / 4);
    ctx.beginPath();
    ctx.moveTo(x, padding);
    ctx.lineTo(x, height - padding);
    ctx.moveTo(padding, y);
    ctx.lineTo(width - padding, y);
    ctx.stroke();
  }

  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.beginPath();
  ctx.moveTo(toX(0), toY(0));
  ctx.lineTo(toX(1), toY(1));
  ctx.stroke();

  const accent = options.accent ?? "#8a5ef9";
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  const steps = 64;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = toX(bezierAxis(t, clamp(curve[0] ?? 0, 0, 1), clamp(curve[2] ?? 1, 0, 1)));
    const y = toY(bezierAxis(t, curve[1] ?? 0, curve[3] ?? 1));
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  const p1 = { x: toX(clamp(curve[0] ?? 0, 0, 1)), y: toY(curve[1] ?? 0) };
  const p2 = { x: toX(clamp(curve[2] ?? 1, 0, 1)), y: toY(curve[3] ?? 1) };

  if (options.showHandles) {
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = "rgba(255,255,255,0.24)";
    ctx.lineWidth = 1;
    for (const point of [p1, p2]) {
      ctx.beginPath();
      ctx.moveTo(toX(0), toY(0));
      ctx.lineTo(point.x, point.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.fillStyle = "#fff";
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.5;
    for (const [index, point] of [p1, p2].entries()) {
      ctx.beginPath();
      ctx.arc(point.x, point.y, options.hoverHandle === index ? 5 : 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  return { p1, p2 };
}

/** 把像素坐标换算成 0..1 的曲线控制点；y 允许越界（回弹曲线）。 */
export function curvePointFromPixel(canvas: HTMLCanvasElement, x: number, y: number): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  const padding = 10;
  const plotW = Math.max(1, rect.width - padding * 2);
  const plotH = Math.max(1, rect.height - padding * 2);
  return {
    x: clamp((x - rect.left - padding) / plotW, 0, 1),
    y: clamp((rect.height - padding - (y - rect.top)) / plotH, -0.6, 1.6)
  };
}

export function curveHandleAt(handles: CurveHandles, x: number, y: number, radius = 9): number {
  if (Math.hypot(handles.p1.x - x, handles.p1.y - y) <= radius) return 0;
  if (Math.hypot(handles.p2.x - x, handles.p2.y - y) <= radius) return 1;
  return -1;
}
