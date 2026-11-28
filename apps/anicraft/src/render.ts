/**
 * 舞台栅格化：把文档在某一帧的矢量元素画到 Canvas 上，
 * 并提供同源 SVG 导出（导出与屏幕显示共用同一套图层/符号解析逻辑）。
 */
import {
  activeScene,
  clamp,
  localHalfExtents,
  resolvedElements,
  starPolygon,
  symbolById,
  symbolFrame,
  type Doc,
  type Element,
  type Gradient,
  type Layer
} from "./model";

export type Ctx2D = CanvasRenderingContext2D;

/* ------------------------------------------------------------------ 画布 */

export function gradientOnCanvas(ctx: Ctx2D, element: Element, gradient: Gradient): CanvasGradient | string {
  const { hw, hh } = localHalfExtents(element);
  const stops = [...gradient.stops].sort((a, b) => a.offset - b.offset);
  if (gradient.type === "linear") {
    const radians = (gradient.angle * Math.PI) / 180;
    const dx = Math.cos(radians);
    const dy = Math.sin(radians);
    const length = Math.abs(hw * dx) + Math.abs(hh * dy);
    const canvasGradient = ctx.createLinearGradient(-dx * length, -dy * length, dx * length, dy * length);
    for (const stop of stops) canvasGradient.addColorStop(clamp(stop.offset, 0, 1), stop.color);
    return canvasGradient;
  }
  const radius = Math.max(hw, hh);
  const canvasGradient = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
  for (const stop of stops) canvasGradient.addColorStop(clamp(stop.offset, 0, 1), stop.color);
  return canvasGradient;
}

function paintPath(ctx: Ctx2D, points: { x: number; y: number }[], closed: boolean): void {
  if (points.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  if (closed) ctx.closePath();
}

/** 绘制单个元素（含符号实例的递归展开）。调用方负责 translate/rotate/scale。 */
export function paintElement(ctx: Ctx2D, element: Element, doc: Doc, frame: number, depth = 0): void {
  if (element.alpha <= 0.001) return;
  ctx.save();
  ctx.globalAlpha *= element.alpha;
  ctx.translate(element.x, element.y);
  ctx.rotate((element.rotation * Math.PI) / 180);
  ctx.scale(element.scaleX, element.scaleY);

  const fill = () => (element.gradient ? gradientOnCanvas(ctx, element, element.gradient) : element.fill);
  const strokeEnabled =
    element.strokeWidth > 0 && element.stroke !== "transparent" && element.stroke !== "rgba(0,0,0,0)";

  switch (element.kind) {
    case "ellipse": {
      ctx.beginPath();
      ctx.ellipse(0, 0, Math.max(0.1, element.w / 2), Math.max(0.1, element.h / 2), 0, 0, Math.PI * 2);
      ctx.fillStyle = fill();
      ctx.fill();
      if (strokeEnabled) {
        ctx.strokeStyle = element.stroke;
        ctx.lineWidth = element.strokeWidth;
        ctx.stroke();
      }
      break;
    }
    case "rect": {
      ctx.beginPath();
      ctx.rect(-element.w / 2, -element.h / 2, element.w, element.h);
      ctx.fillStyle = fill();
      ctx.fill();
      if (strokeEnabled) {
        ctx.strokeStyle = element.stroke;
        ctx.lineWidth = element.strokeWidth;
        ctx.stroke();
      }
      break;
    }
    case "star": {
      const polygon = starPolygon(element.w, element.h);
      paintPath(ctx, polygon, true);
      ctx.fillStyle = fill();
      ctx.fill();
      if (strokeEnabled) {
        ctx.strokeStyle = element.stroke;
        ctx.lineWidth = element.strokeWidth;
        ctx.stroke();
      }
      break;
    }
    case "path": {
      if (!element.points || element.points.length === 0) break;
      paintPath(ctx, element.points, element.closed);
      if (element.closed) {
        ctx.fillStyle = fill();
        ctx.fill();
      }
      if (strokeEnabled) {
        ctx.strokeStyle = element.stroke;
        ctx.lineWidth = element.strokeWidth;
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        ctx.stroke();
      }
      break;
    }
    case "text": {
      ctx.font = `${element.fontSize}px ${element.fontFamily}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const width = ctx.measureText(element.text).width;
      if (element.gradient) {
        const boxElement = { ...element, w: Math.max(element.w, width + 8) };
        ctx.fillStyle = gradientOnCanvas(ctx, boxElement, element.gradient);
      } else {
        ctx.fillStyle = element.fill;
      }
      ctx.fillText(element.text, 0, 0);
      if (strokeEnabled) {
        ctx.strokeStyle = element.stroke;
        ctx.lineWidth = element.strokeWidth;
        ctx.strokeText(element.text, 0, 0);
      }
      break;
    }
    case "symbol": {
      if (depth > 4) break;
      const symbol = symbolById(doc, element.symbolId);
      if (!symbol) break;
      const innerFrame = symbolFrame(symbol, element, frame);
      const layers = [...symbol.layers].reverse().filter(layer => layer.visible);
      for (const layer of layers) {
        const { elements } = resolvedElements(doc, layer, innerFrame);
        for (const child of elements) paintElement(ctx, child, doc, innerFrame, depth + 1);
      }
      break;
    }
  }
  ctx.restore();
}

/** 绘制一个图层的元素（按数组顺序，先画的在下）。 */
export function paintLayer(ctx: Ctx2D, doc: Doc, layer: Layer, frame: number, alpha = 1): void {
  const { elements } = resolvedElements(doc, layer, frame);
  if (elements.length === 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  for (const element of elements) paintElement(ctx, element, doc, frame);
  ctx.restore();
}

export interface PaintSceneOptions {
  /** 只画某一帧（默认） */
  frame: number;
  /** 整场景统一透明度，用于洋葱皮 */
  alpha?: number;
  /** 只画指定图层（省略=全部可见图层） */
  layers?: Layer[];
}

/** 绘制舞台内容（舞台左上角为 0,0，调用方负责裁剪）。 */
export function paintScene(ctx: Ctx2D, doc: Doc, options: PaintSceneOptions): void {
  const layers = options.layers ?? [...activeScene(doc).layers].reverse();
  const alpha = options.alpha ?? 1;
  for (const layer of layers) {
    if (!layer.visible) continue;
    paintLayer(ctx, doc, layer, options.frame, alpha);
  }
}

/** 把当前帧渲染成独立画布，供 PNG 导出与缩略图使用。 */
export function renderFrame(doc: Doc, frame: number, scale = 1): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(doc.width * scale));
  canvas.height = Math.max(1, Math.round(doc.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  ctx.fillStyle = doc.background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.beginPath();
  ctx.rect(0, 0, doc.width, doc.height);
  ctx.clip();
  paintScene(ctx, doc, { frame });
  return canvas;
}

/* ------------------------------------------------------------------ SVG 导出 */

function round(value: number, digits = 2): number {
  return Number(value.toFixed(digits));
}

function escapeXml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function svgGradientDef(gradient: Gradient, id: string, element: Element): string {
  const { hw, hh } = localHalfExtents(element);
  const stops = [...gradient.stops]
    .sort((a, b) => a.offset - b.offset)
    .map(stop => `<stop offset="${clamp(stop.offset, 0, 1)}" stop-color="${stop.color}" />`)
    .join("");
  if (gradient.type === "linear") {
    const radians = (gradient.angle * Math.PI) / 180;
    const dx = Math.cos(radians);
    const dy = Math.sin(radians);
    const length = Math.abs(hw * dx) + Math.abs(hh * dy);
    return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${round(-dx * length)}" y1="${round(
      -dy * length
    )}" x2="${round(dx * length)}" y2="${round(dy * length)}">${stops}</linearGradient>`;
  }
  return `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="${Math.max(
    hw,
    hh
  )}">${stops}</radialGradient>`;
}

interface SvgContext {
  defs: string[];
  counter: number;
}

function elementToSvg(element: Element, doc: Doc, frame: number, svg: SvgContext, depth = 0): string {
  if (element.alpha <= 0.001 || depth > 4) return "";
  const transform = `translate(${element.x} ${element.y}) rotate(${element.rotation}) scale(${element.scaleX} ${element.scaleY})`;
  let fill = element.fill;
  if (element.gradient) {
    const id = `grad-${svg.counter++}`;
    svg.defs.push(svgGradientDef(element.gradient, id, element));
    fill = `url(#${id})`;
  }
  const stroke = element.strokeWidth > 0 ? element.stroke : "none";
  const strokeAttrs = `stroke="${stroke}" stroke-width="${element.strokeWidth}" stroke-linejoin="round" stroke-linecap="round"`;
  const opacity = element.alpha < 1 ? ` opacity="${element.alpha}"` : "";
  const common = `fill="${fill}" ${strokeAttrs}${opacity}`;

  switch (element.kind) {
    case "ellipse":
      return `<ellipse transform="${transform}" rx="${element.w / 2}" ry="${element.h / 2}" ${common} />`;
    case "rect":
      return `<rect transform="${transform}" x="${-element.w / 2}" y="${-element.h / 2}" width="${element.w}" height="${
        element.h
      }" ${common} />`;
    case "star": {
      const points = starPolygon(element.w, element.h)
        .map(point => `${point.x.toFixed(2)},${point.y.toFixed(2)}`)
        .join(" ");
      return `<polygon transform="${transform}" points="${points}" ${common} />`;
    }
    case "path": {
      if (!element.points || element.points.length === 0) return "";
      const points = element.points.map(point => `${point.x.toFixed(2)},${point.y.toFixed(2)}`).join(" ");
      const tag = element.closed ? "polygon" : "polyline";
      return `<${tag} transform="${transform}" points="${points}" ${common} />`;
    }
    case "text":
      return `<text transform="${transform}" font-family="${escapeXml(element.fontFamily)}" font-size="${
        element.fontSize
      }" text-anchor="middle" dominant-baseline="central" fill="${fill}" opacity="${element.alpha}">${escapeXml(
        element.text
      )}</text>`;
    case "symbol": {
      const symbol = symbolById(doc, element.symbolId);
      if (!symbol) return "";
      const innerFrame = symbolFrame(symbol, element, frame);
      const children = [...symbol.layers]
        .reverse()
        .filter(layer => layer.visible)
        .map(layer => {
          const { elements } = resolvedElements(doc, layer, innerFrame);
          return elements.map(child => elementToSvg(child, doc, innerFrame, svg, depth + 1)).join("");
        })
        .join("");
      return `<g transform="${transform}"${opacity}>${children}</g>`;
    }
  }
}

/** 导出某一帧为 SVG 文档字符串（渐变以内联 defs 表示）。 */
export function frameToSvg(doc: Doc, frame: number): string {
  const svg: SvgContext = { defs: [], counter: 0 };
  const layers = [...activeScene(doc).layers].reverse().filter(layer => layer.visible);
  const body = layers
    .map(layer => {
      const { elements } = resolvedElements(doc, layer, frame);
      return elements.map(element => elementToSvg(element, doc, frame, svg)).join("");
    })
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${doc.width}" height="${doc.height}" viewBox="0 0 ${
    doc.width
  } ${doc.height}"><defs>${svg.defs.join("")}</defs><rect width="${doc.width}" height="${doc.height}" fill="${
    doc.background
  }"/>${body}</svg>`;
}

/* ------------------------------------------------------------------ 缩略图与统计 */

/** 符号在库面板里的缩略图。 */
export function symbolThumbnail(doc: Doc, symbolId: string, size = 18): string {
  const symbol = symbolById(doc, symbolId);
  if (!symbol) return "";
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  ctx.fillStyle = "#232228";
  ctx.fillRect(0, 0, size, size);
  const frame = 1;
  const scale = size / Math.max(doc.width / 6, 140);
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.scale(scale, scale);
  for (const layer of [...symbol.layers].reverse()) {
    if (!layer.visible) continue;
    const { elements } = resolvedElements(doc, layer, frame);
    for (const element of elements) paintElement(ctx, element, doc, frame);
  }
  ctx.restore();
  return canvas.toDataURL("image/png");
}

/** 估算文档体积，用于状态栏内存读数（与参考 UI 的 "2 MB" 对应）。 */
export function estimateDocBytes(doc: Doc): number {
  return new TextEncoder().encode(JSON.stringify(doc)).length;
}
