import type {
  ChartSeries,
  ChartSpec,
  Deck,
  Fill,
  GradientFill,
  Shadow,
  ShapeKind,
  Slide,
  SlideElement,
  TableSpec,
  TextSpec,
  Theme
} from "./types";
import { themeById } from "./themes";

export type RenderMode = "editor" | "thumb" | "show" | "export";

export interface RenderContext {
  theme: Theme;
  mode: RenderMode;
  deck: Deck;
  /** 正在用 textarea 编辑的元素，渲染时跳过它的文字，避免和编辑框重影。 */
  editingTextId?: string;
}

/* ------------------------------------------------------------------ 入口 */

export function renderSlide(
  ctx: CanvasRenderingContext2D,
  slide: Slide,
  deck: Deck,
  options: { mode?: RenderMode; animationTime?: number; editingTextId?: string } = {}
): void {
  const theme = themeById(deck.themeId);
  const mode = options.mode ?? "editor";
  const { w, h } = deck.size;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.clip();
  paintBackground(ctx, slide, theme, w, h);
  const renderContext: RenderContext = { theme, mode, deck, editingTextId: options.editingTextId };
  const timeline = options.animationTime;
  const animated = timeline === undefined ? [] : slide.elements.filter(element => element.animation);
  for (const element of slide.elements) {
    let alpha = 1;
    let offsetX = 0;
    let scale = 1;
    if (animated.length && timeline !== undefined) {
      const order = animated.indexOf(element);
      if (order >= 0 && element.animation) {
        const animation = element.animation;
        const start = order * 0.22 + (animation.delay || 0);
        const duration = Math.max(0.1, animation.duration || 0.45);
        const progress = clamp((timeline - start) / duration, 0, 1);
        if (progress <= 0) continue;
        if (animation.category === "entrance") {
          alpha = progress;
          if (animation.name.includes("Fly")) offsetX = 70 * (1 - progress);
          if (animation.name.includes("Zoom")) scale = 0.82 + 0.18 * progress;
        }
      }
    }
    ctx.save();
    ctx.globalAlpha *= alpha;
    if (offsetX || scale !== 1) {
      const cx = element.x + element.w / 2;
      const cy = element.y + element.h / 2;
      ctx.translate(cx + offsetX, cy);
      ctx.scale(scale, scale);
      ctx.translate(-cx, -cy);
    }
    drawElement(ctx, element, renderContext);
    ctx.restore();
  }
  ctx.restore();
}

/** 把幻灯片画到独立 canvas，尺寸按 CSS 宽高 × dpr 设置。 */
export function paintSlideCanvas(
  canvas: HTMLCanvasElement,
  slide: Slide,
  deck: Deck,
  cssWidth: number,
  cssHeight: number,
  mode: RenderMode = "thumb",
  dpr = Math.min(window.devicePixelRatio || 1, 2),
  animationTime?: number
): void {
  const width = Math.max(1, Math.round(cssWidth * dpr));
  const height = Math.max(1, Math.round(cssHeight * dpr));
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(width / deck.size.w, 0, 0, height / deck.size.h, 0, 0);
  ctx.clearRect(0, 0, deck.size.w, deck.size.h);
  renderSlide(ctx, slide, deck, { mode, animationTime });
}

/** 渲染到给定尺寸的离屏 canvas（用于导出和放映切换动画）。 */
export function renderSlideOffscreen(
  slide: Slide,
  deck: Deck,
  width: number,
  height: number,
  mode: RenderMode = "export"
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.setTransform(width / deck.size.w, 0, 0, height / deck.size.h, 0, 0);
    renderSlide(ctx, slide, deck, { mode });
  }
  return canvas;
}

/* ------------------------------------------------------------------ 背景 */

function paintBackground(ctx: CanvasRenderingContext2D, slide: Slide, theme: Theme, w: number, h: number): void {
  if (slide.background.kind === "solid") {
    ctx.fillStyle = slide.background.color;
    ctx.fillRect(0, 0, w, h);
    return;
  }
  if (slide.background.kind === "gradient") {
    const gradient = makeGradient(ctx, slide.background.gradient, 0, 0, w, h);
    if (gradient) {
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, w, h);
    }
    return;
  }
  ctx.fillStyle = theme.background;
  ctx.fillRect(0, 0, w, h);
}

/* ------------------------------------------------------------------ 颜色与填充 */

export function resolveFillColor(fill: Fill, theme: Theme): string {
  if (fill.kind === "theme") return theme.accents[(fill.themeSlot ?? 0) % theme.accents.length];
  if (fill.kind === "gradient") return fill.gradient?.stops[0]?.color ?? theme.accents[0];
  return fill.color;
}

export function resolveTextColor(text: TextSpec, theme: Theme): string {
  if (text.color) return text.color;
  return text.subdued ? theme.muted : theme.text;
}

export function resolveSeriesColor(series: ChartSeries, theme: Theme): string {
  if (series.themeSlot !== undefined) return theme.accents[series.themeSlot % theme.accents.length];
  return series.color || theme.accents[0];
}

function makeGradient(
  ctx: CanvasRenderingContext2D,
  gradient: GradientFill,
  x: number,
  y: number,
  w: number,
  h: number
): CanvasGradient | null {
  const stops = [...gradient.stops].sort((a, b) => a.position - b.position);
  if (!stops.length) return null;
  const radians = (gradient.angle * Math.PI) / 180;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const length = Math.abs(w * Math.cos(radians)) + Math.abs(h * Math.sin(radians));
  const dx = (Math.cos(radians) * length) / 2;
  const dy = (Math.sin(radians) * length) / 2;
  const canvasGradient = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
  for (const stop of stops) {
    canvasGradient.addColorStop(clamp(stop.position / 100, 0, 1), stop.color);
  }
  return canvasGradient;
}

function paintForElement(
  ctx: CanvasRenderingContext2D,
  fill: Fill,
  theme: Theme,
  x: number,
  y: number,
  w: number,
  h: number
): string | CanvasGradient | null {
  if (fill.kind === "none") return null;
  if (fill.kind === "gradient" && fill.gradient) return makeGradient(ctx, fill.gradient, x, y, w, h);
  return resolveFillColor(fill, theme);
}

/* ------------------------------------------------------------------ 元素 */

function drawElement(ctx: CanvasRenderingContext2D, element: SlideElement, render: RenderContext): void {
  const { x, y, w, h } = element;
  ctx.save();
  if (element.rotation) {
    const cx = x + w / 2;
    const cy = y + h / 2;
    ctx.translate(cx, cy);
    ctx.rotate((element.rotation * Math.PI) / 180);
    ctx.translate(-cx, -cy);
  }

  if (element.kind === "chart" && element.chart) {
    drawChart(ctx, element.chart, element, render.theme);
  } else if (element.kind === "table" && element.table) {
    drawTable(ctx, element.table, element, render.theme);
  } else if (element.kind === "image") {
    drawImageElement(ctx, element, render);
  } else if (element.kind === "ink" && element.ink) {
    drawInk(ctx, element.ink);
  } else if (element.kind === "shape" && element.shape) {
    drawShadow(ctx, element.shadow);
    const fill = paintForElement(ctx, element.fill, render.theme, x, y, w, h);
    if (fill) {
      ctx.save();
      ctx.globalAlpha *= 1 - (element.fill.transparency ?? 0) / 100;
      ctx.fillStyle = fill;
      ctx.beginPath();
      traceShape(ctx, element.shape, x, y, w, h);
      ctx.fill(shapeFillRule(element.shape));
      ctx.restore();
    }
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    if (element.stroke.kind === "solid" && element.stroke.width > 0) {
      ctx.save();
      ctx.globalAlpha *= 1 - (element.stroke.transparency ?? 0) / 100;
      ctx.strokeStyle = element.stroke.color;
      ctx.lineWidth = element.stroke.width;
      applyDash(ctx, element.stroke.dash);
      ctx.beginPath();
      traceShape(ctx, element.shape, x, y, w, h);
      ctx.stroke();
      ctx.restore();
    }
    if (element.text && element.id !== render.editingTextId)
      drawTextElement(ctx, element.text, element, render, 16, 12);
  } else if (element.kind === "text" && element.text && element.id !== render.editingTextId) {
    drawTextElement(ctx, element.text, element, render, 4, 4);
  }

  ctx.restore();
}

function drawShadow(ctx: CanvasRenderingContext2D, shadow: Shadow): void {
  if (!shadow.enabled) return;
  ctx.shadowColor = shadow.color;
  ctx.shadowBlur = shadow.blur;
  ctx.shadowOffsetX = shadow.offsetX;
  ctx.shadowOffsetY = shadow.offsetY;
}

function applyDash(ctx: CanvasRenderingContext2D, dash: "solid" | "dash" | "dot"): void {
  if (dash === "dash") ctx.setLineDash([12, 8]);
  else if (dash === "dot") ctx.setLineDash([2, 7]);
  else ctx.setLineDash([]);
}

function drawImageElement(ctx: CanvasRenderingContext2D, element: SlideElement, render: RenderContext): void {
  const { x, y, w, h } = element;
  const image = element.src ? imageCache.get(element.src) : null;
  if (image) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    const scale = Math.max(w / image.width, h / image.height);
    const dw = image.width * scale;
    const dh = image.height * scale;
    ctx.drawImage(image, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    ctx.restore();
    return;
  }
  if (render.mode === "editor" || render.mode === "thumb") {
    ctx.save();
    ctx.fillStyle = "rgba(15, 23, 42, 0.035)";
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = render.theme.muted;
    ctx.globalAlpha = 0.55;
    ctx.setLineDash([10, 8]);
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    const label = "Click to add picture";
    const fontSize = Math.max(16, Math.min(24, w * 0.06));
    ctx.fillStyle = render.theme.muted;
    ctx.font = `400 ${fontSize}px ${fontStack(render.theme.bodyFont)}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x + w / 2, y + h / 2);
    ctx.restore();
  }
}

function drawInk(
  ctx: CanvasRenderingContext2D,
  ink: { points: Array<{ x: number; y: number }>; color: string; width: number; opacity: number }
): void {
  if (ink.points.length < 2) return;
  ctx.save();
  ctx.globalAlpha *= ink.opacity;
  ctx.strokeStyle = ink.color;
  ctx.lineWidth = ink.width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ink.points.forEach((point, index) => {
    if (index === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  });
  ctx.stroke();
  ctx.restore();
}

const imageCache = new Map<string, HTMLImageElement>();

export function warmImage(src: string, onReady?: () => void): void {
  if (!src || imageCache.has(src)) return;
  const image = new Image();
  image.onload = () => {
    imageCache.set(src, image);
    onReady?.();
  };
  image.src = src;
}

/* ------------------------------------------------------------------ 文本 */

const FONT_FALLBACK = `"Segoe UI", "Inter", system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif`;

function fontStack(family: string): string {
  if (!family) return FONT_FALLBACK;
  if (family.includes(",")) return family;
  return `"${family}", ${FONT_FALLBACK}`;
}

function textFontFamily(text: TextSpec, element: SlideElement, theme: Theme): string {
  if (text.fontFamily) return text.fontFamily;
  const heading = element.placeholder === "title" || element.placeholder === "quote";
  return heading ? theme.headingFont : theme.bodyFont;
}

function textFontSize(text: TextSpec, element: SlideElement): number {
  if (text.fontSize) return text.fontSize;
  switch (element.placeholder) {
    case "title":
      return 56;
    case "subtitle":
      return 28;
    case "caption":
      return 18;
    default:
      return 24;
  }
}

interface WrappedLine {
  text: string;
  bullet: boolean;
  numbered: boolean;
  number: number;
  paragraphEnd: boolean;
  indent: number;
}

function wrapParagraph(ctx: CanvasRenderingContext2D, paragraph: string, maxWidth: number, indent: number): string[] {
  if (!paragraph) return [""];
  const width = Math.max(40, maxWidth - indent);
  const words = paragraph.split(/(\s+)/).filter(token => token.length > 0);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current + word;
    if (ctx.measureText(candidate).width <= width || !current.trim()) {
      if (ctx.measureText(candidate).width > width && !current.trim()) {
        // 单个超长词（长链接、没有空格的中文）按字符拆分。
        let chunk = "";
        for (const char of Array.from(word)) {
          if (ctx.measureText(chunk + char).width > width && chunk) {
            lines.push(chunk);
            chunk = char;
          } else {
            chunk += char;
          }
        }
        current = chunk;
      } else {
        current = candidate;
      }
    } else {
      lines.push(current.replace(/\s+$/, ""));
      current = word.replace(/^\s+/, "");
    }
  }
  if (current.trim() || !lines.length) lines.push(current.replace(/\s+$/, ""));
  return lines;
}

function drawTextElement(
  ctx: CanvasRenderingContext2D,
  text: TextSpec,
  element: SlideElement,
  render: RenderContext,
  padX: number,
  padY: number
): void {
  const { theme, mode } = render;
  const { x, y, w, h } = element;
  const fontSize = textFontSize(text, element);
  const family = textFontFamily(text, element, theme);
  const color = resolveTextColor(text, theme);

  if (!text.content.trim()) {
    if ((mode === "editor" || mode === "thumb") && element.placeholder) {
      drawPlaceholder(ctx, element, render, fontSize);
    }
    return;
  }

  const font = `${text.italic ? "italic " : ""}${text.bold ? "700" : "400"} ${fontSize}px ${fontStack(family)}`;
  ctx.font = font;
  const inset = Math.min(padX, w * 0.08);
  const available = w - inset * 2;
  const lineHeight = fontSize * text.lineHeight;
  const bulletIndent = text.bullets || text.numbered ? Math.max(20, fontSize * 1.05) : 0;
  const lines: WrappedLine[] = [];
  let number = 0;
  const paragraphs = text.content.split("\n");
  paragraphs.forEach((paragraph, paragraphIndex) => {
    if (text.bullets || text.numbered) number += 1;
    const wrapped = wrapParagraph(ctx, paragraph, available, bulletIndent);
    wrapped.forEach((line, index) => {
      lines.push({
        text: line,
        bullet: (text.bullets || text.numbered) && index === 0 && Boolean(paragraph.trim()),
        numbered: text.numbered,
        number,
        paragraphEnd: index === wrapped.length - 1,
        indent: index === 0 ? 0 : bulletIndent
      });
    });
    if (paragraphIndex < paragraphs.length - 1 && wrapped.length === 0) {
      lines.push({ text: "", bullet: false, numbered: false, number: 0, paragraphEnd: true, indent: 0 });
    }
  });

  const spaceAfter = text.spaceAfter ?? 0;
  let totalHeight = 0;
  for (const line of lines) {
    totalHeight += lineHeight + (line.paragraphEnd ? spaceAfter : 0);
  }

  let cursorY = y + padY;
  if (text.valign === "middle") cursorY = y + (h - totalHeight) / 2;
  else if (text.valign === "bottom") cursorY = y + h - totalHeight - padY;
  cursorY = Math.max(y + padY * 0.5, cursorY);

  ctx.fillStyle = color;
  ctx.textBaseline = "top";
  // 位置在下面按每行实际宽度计算，这里固定左对齐避免二次偏移。
  ctx.textAlign = "left";

  const left = x + inset;
  const right = x + w - inset;
  const center = x + w / 2;

  for (const line of lines) {
    if (line.text) {
      let drawX = left + line.indent + (line.bullet ? bulletIndent : 0);
      if (text.align === "center") drawX = center + (line.bullet ? bulletIndent / 2 : 0);
      else if (text.align === "right") drawX = right;
      // 行内测量用于下划线 / 删除线 / 项目符号定位。
      const measured = ctx.measureText(line.text).width;
      if (text.align === "center") drawX -= measured / 2;
      else if (text.align === "right") drawX -= measured;

      if (line.bullet) {
        if (line.numbered) {
          ctx.fillText(`${line.number}.`, left + line.indent, cursorY);
        } else {
          ctx.beginPath();
          ctx.arc(
            left + line.indent + bulletIndent * 0.35,
            cursorY + fontSize * 0.56,
            Math.max(2.4, fontSize * 0.11),
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
      }
      ctx.fillText(line.text, drawX, cursorY);

      if (text.underline || text.strike) {
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(1, fontSize * 0.055);
        if (text.underline) {
          ctx.beginPath();
          ctx.moveTo(drawX, cursorY + fontSize * 1.12);
          ctx.lineTo(drawX + measured, cursorY + fontSize * 1.12);
          ctx.stroke();
        }
        if (text.strike) {
          ctx.beginPath();
          ctx.moveTo(drawX, cursorY + fontSize * 0.56);
          ctx.lineTo(drawX + measured, cursorY + fontSize * 0.56);
          ctx.stroke();
        }
      }
    }
    cursorY += lineHeight + (line.paragraphEnd ? spaceAfter : 0);
  }
}

function drawPlaceholder(
  ctx: CanvasRenderingContext2D,
  element: SlideElement,
  render: RenderContext,
  fontSize: number
): void {
  const { x, y, w, h } = element;
  const theme = render.theme;
  ctx.save();
  ctx.strokeStyle = theme.muted;
  ctx.globalAlpha = 0.45;
  ctx.setLineDash([12, 9]);
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
  ctx.setLineDash([]);
  ctx.globalAlpha = 0.72;
  ctx.fillStyle = theme.muted;
  const size = Math.max(18, Math.min(30, fontSize * 0.62));
  ctx.font = `400 ${size}px ${fontStack(theme.bodyFont)}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const hint =
    element.placeholder === "title"
      ? "Click to add title"
      : element.placeholder === "subtitle"
      ? "Click to add subtitle"
      : element.placeholder === "quote"
      ? "Click to add quote"
      : element.placeholder === "attribution"
      ? "Click to add attribution"
      : element.placeholder === "caption"
      ? "Click to add caption"
      : "Click to add text";
  ctx.fillText(hint, x + w / 2, y + h / 2);
  ctx.restore();
}

/* ------------------------------------------------------------------ 几何路径 */

function traceShape(ctx: CanvasRenderingContext2D, shape: ShapeKind, x: number, y: number, w: number, h: number): void {
  const cx = x + w / 2;
  const cy = y + h / 2;
  switch (shape) {
    case "rect":
      ctx.rect(x, y, w, h);
      return;
    case "roundedRect":
      roundRect(ctx, x, y, w, h, Math.min(w, h) * 0.16);
      return;
    case "ellipse":
      ctx.ellipse(cx, cy, w / 2, h / 2, 0, 0, Math.PI * 2);
      return;
    case "triangle":
      polygon(ctx, [
        [cx, y],
        [x + w, y + h],
        [x, y + h]
      ]);
      return;
    case "rightTriangle":
      polygon(ctx, [
        [x, y],
        [x, y + h],
        [x + w, y + h]
      ]);
      return;
    case "diamond":
      polygon(ctx, [
        [cx, y],
        [x + w, cy],
        [cx, y + h],
        [x, cy]
      ]);
      return;
    case "pentagon":
      regularPolygon(ctx, cx, cy, w / 2, h / 2, 5, -Math.PI / 2);
      return;
    case "hexagon":
      regularPolygon(ctx, cx, cy, w / 2, h / 2, 6, 0);
      return;
    case "octagon":
      regularPolygon(ctx, cx, cy, w / 2, h / 2, 8, Math.PI / 8);
      return;
    case "trapezoid":
      polygon(ctx, [
        [x + w * 0.22, y],
        [x + w * 0.78, y],
        [x + w, y + h],
        [x, y + h]
      ]);
      return;
    case "parallelogram":
      polygon(ctx, [
        [x + w * 0.24, y],
        [x + w, y],
        [x + w * 0.76, y + h],
        [x, y + h]
      ]);
      return;
    case "arrowRight":
      blockArrow(ctx, x, y, w, h, "right");
      return;
    case "arrowLeft":
      blockArrow(ctx, x, y, w, h, "left");
      return;
    case "arrowUp":
      blockArrow(ctx, x, y, w, h, "up");
      return;
    case "arrowDown":
      blockArrow(ctx, x, y, w, h, "down");
      return;
    case "arrowLeftRight":
      polygon(ctx, [
        [x, cy],
        [x + w * 0.22, y + h * 0.16],
        [x + w * 0.22, y + h * 0.36],
        [x + w * 0.78, y + h * 0.36],
        [x + w * 0.78, y + h * 0.16],
        [x + w, cy],
        [x + w * 0.78, y + h * 0.84],
        [x + w * 0.78, y + h * 0.64],
        [x + w * 0.22, y + h * 0.64],
        [x + w * 0.22, y + h * 0.84]
      ]);
      return;
    case "arrowUpDown":
      polygon(ctx, [
        [cx, y],
        [x + w * 0.84, y + h * 0.22],
        [x + w * 0.64, y + h * 0.22],
        [x + w * 0.64, y + h * 0.78],
        [x + w * 0.84, y + h * 0.78],
        [cx, y + h],
        [x + w * 0.16, y + h * 0.78],
        [x + w * 0.36, y + h * 0.78],
        [x + w * 0.36, y + h * 0.22],
        [x + w * 0.16, y + h * 0.22]
      ]);
      return;
    case "chevron":
      polygon(ctx, [
        [x, y],
        [x + w * 0.68, y],
        [x + w, cy],
        [x + w * 0.68, y + h],
        [x, y + h],
        [x + w * 0.3, cy]
      ]);
      return;
    case "notchedRight":
      polygon(ctx, [
        [x, y],
        [x + w * 0.62, y],
        [x + w, cy],
        [x + w * 0.62, y + h],
        [x, y + h],
        [x + w * 0.24, cy]
      ]);
      return;
    case "star4":
      star(ctx, cx, cy, w / 2, h / 2, 4, 0.38, -Math.PI / 2);
      return;
    case "star5":
      star(ctx, cx, cy, w / 2, h / 2, 5, 0.42, -Math.PI / 2);
      return;
    case "star6":
      star(ctx, cx, cy, w / 2, h / 2, 6, 0.52, -Math.PI / 2);
      return;
    case "star8":
      star(ctx, cx, cy, w / 2, h / 2, 8, 0.46, -Math.PI / 2);
      return;
    case "burst": {
      const points = 16;
      for (let i = 0; i < points; i += 1) {
        const angle = (Math.PI * 2 * i) / points - Math.PI / 2;
        const ratio = i % 2 === 0 ? 1 : 0.62 + (i % 4 === 1 ? 0.14 : 0);
        const px = cx + Math.cos(angle) * (w / 2) * ratio;
        const py = cy + Math.sin(angle) * (h / 2) * ratio;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      return;
    }
    case "banner":
      polygon(ctx, [
        [x, y],
        [x + w, y],
        [x + w * 0.92, y + h * 0.72],
        [cx, y + h],
        [x + w * 0.08, y + h * 0.72]
      ]);
      return;
    case "plus":
      polygon(ctx, [
        [x + w * 0.32, y],
        [x + w * 0.68, y],
        [x + w * 0.68, y + h * 0.32],
        [x + w, y + h * 0.32],
        [x + w, y + h * 0.68],
        [x + w * 0.68, y + h * 0.68],
        [x + w * 0.68, y + h],
        [x + w * 0.32, y + h],
        [x + w * 0.32, y + h * 0.68],
        [x, y + h * 0.68],
        [x, y + h * 0.32],
        [x + w * 0.32, y + h * 0.32]
      ]);
      return;
    case "cross": {
      const t = 0.2;
      polygon(ctx, [
        [x + w * t, y],
        [cx, y + h * 0.3],
        [x + w * (1 - t), y],
        [x + w, y + h * t],
        [x + w * 0.7, cy],
        [x + w, y + h * (1 - t)],
        [x + w * (1 - t), y + h],
        [cx, y + h * 0.7],
        [x + w * t, y + h],
        [x, y + h * (1 - t)],
        [x + w * 0.3, cy],
        [x, y + h * t]
      ]);
      return;
    }
    case "heart": {
      ctx.moveTo(cx, y + h * 0.92);
      ctx.bezierCurveTo(x - w * 0.04, y + h * 0.58, x + w * 0.04, y + h * 0.02, cx, y + h * 0.26);
      ctx.bezierCurveTo(x + w * 0.96, y + h * 0.02, x + w * 1.04, y + h * 0.58, cx, y + h * 0.92);
      ctx.closePath();
      return;
    }
    case "moon": {
      // 用两条贝塞尔曲线围出月牙：外侧走左缘，内侧收回来形成尖角。
      ctx.moveTo(x + w * 0.74, y + h * 0.08);
      ctx.bezierCurveTo(x + w * 0.04, y + h * 0.1, x + w * 0.04, y + h * 0.9, x + w * 0.74, y + h * 0.92);
      ctx.bezierCurveTo(x + w * 0.38, y + h * 0.72, x + w * 0.38, y + h * 0.28, x + w * 0.74, y + h * 0.08);
      ctx.closePath();
      return;
    }
    case "sun": {
      ctx.moveTo(cx + w * 0.24, cy);
      ctx.arc(cx, cy, Math.min(w, h) * 0.24, 0, Math.PI * 2);
      for (let i = 0; i < 8; i += 1) {
        const angle = (Math.PI * 2 * i) / 8;
        const inner = Math.min(w, h) * 0.32;
        ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
        ctx.lineTo(cx + Math.cos(angle) * (w / 2), cy + Math.sin(angle) * (h / 2));
      }
      return;
    }
    case "cloud": {
      ctx.moveTo(x + w * 0.24, y + h * 0.82);
      ctx.bezierCurveTo(x - w * 0.02, y + h * 0.82, x - w * 0.02, y + h * 0.42, x + w * 0.2, y + h * 0.4);
      ctx.bezierCurveTo(x + w * 0.22, y + h * 0.08, x + w * 0.6, y + h * 0.02, x + w * 0.66, y + h * 0.3);
      ctx.bezierCurveTo(x + w * 0.98, y + h * 0.24, x + w * 1.04, y + h * 0.72, x + w * 0.78, y + h * 0.82);
      ctx.closePath();
      return;
    }
    case "speech": {
      roundRect(ctx, x, y, w, h * 0.78, Math.min(w, h) * 0.14);
      polygon(ctx, [
        [x + w * 0.18, y + h * 0.72],
        [x + w * 0.18, y + h],
        [x + w * 0.42, y + h * 0.76]
      ]);
      return;
    }
    case "thought": {
      ctx.moveTo(x + w * 0.2, y + h * 0.62);
      ctx.bezierCurveTo(x + w * 0.04, y + h * 0.62, x + w * 0.04, y + h * 0.22, x + w * 0.26, y + h * 0.24);
      ctx.bezierCurveTo(x + w * 0.3, y + h * 0.02, x + w * 0.62, y + h * 0.04, x + w * 0.66, y + h * 0.24);
      ctx.bezierCurveTo(x + w * 0.92, y + h * 0.2, x + w * 0.98, y + h * 0.56, x + w * 0.76, y + h * 0.62);
      ctx.closePath();
      ctx.moveTo(x + w * 0.28, y + h * 0.74);
      ctx.ellipse(x + w * 0.24, y + h * 0.76, w * 0.06, h * 0.05, 0, 0, Math.PI * 2);
      ctx.moveTo(x + w * 0.12, y + h * 0.88);
      ctx.ellipse(x + w * 0.1, y + h * 0.9, w * 0.04, h * 0.035, 0, 0, Math.PI * 2);
      return;
    }
    case "lightning":
      polygon(ctx, [
        [x + w * 0.56, y],
        [x + w * 0.16, y + h * 0.56],
        [x + w * 0.44, y + h * 0.56],
        [x + w * 0.34, y + h],
        [x + w * 0.86, y + h * 0.4],
        [x + w * 0.56, y + h * 0.4]
      ]);
      return;
    case "teardrop":
      ctx.moveTo(cx, y);
      ctx.bezierCurveTo(x + w * 0.92, y + h * 0.36, x + w * 0.92, y + h * 0.62, x + w * 0.74, y + h * 0.8);
      ctx.bezierCurveTo(x + w * 0.5, y + h * 1.02, x + w * 0.16, y + h * 0.9, x + w * 0.12, y + h * 0.62);
      ctx.bezierCurveTo(x + w * 0.08, y + h * 0.38, x + w * 0.36, y + h * 0.18, cx, y);
      ctx.closePath();
      return;
    case "donut":
      ctx.ellipse(cx, cy, w / 2, h / 2, 0, 0, Math.PI * 2);
      ctx.moveTo(cx + w * 0.24, cy);
      ctx.ellipse(cx, cy, w * 0.24, h * 0.24, 0, 0, Math.PI * 2, true);
      return;
    case "halfCircle":
      ctx.moveTo(x, y + h);
      ctx.arc(cx, y + h, w / 2, Math.PI, Math.PI * 2, false);
      ctx.closePath();
      return;
    default:
      ctx.rect(x, y, w, h);
  }
}

function shapeFillRule(shape: ShapeKind): CanvasFillRule {
  return shape === "moon" || shape === "donut" || shape === "cross" || shape === "sun" ? "evenodd" : "nonzero";
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, radius: number): void {
  const r = Math.max(0, Math.min(radius, Math.min(w, h) / 2));
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function polygon(ctx: CanvasRenderingContext2D, points: Array<[number, number]>): void {
  points.forEach(([px, py], index) => {
    if (index === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
}

function regularPolygon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  sides: number,
  start: number
): void {
  for (let i = 0; i < sides; i += 1) {
    const angle = start + (Math.PI * 2 * i) / sides;
    const px = cx + Math.cos(angle) * rx;
    const py = cy + Math.sin(angle) * ry;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function star(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  points: number,
  innerRatio: number,
  start: number
): void {
  for (let i = 0; i < points * 2; i += 1) {
    const angle = start + (Math.PI * i) / points;
    const ratio = i % 2 === 0 ? 1 : innerRatio;
    const px = cx + Math.cos(angle) * rx * ratio;
    const py = cy + Math.sin(angle) * ry * ratio;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function blockArrow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  direction: "right" | "left" | "up" | "down"
): void {
  if (direction === "right") {
    polygon(ctx, [
      [x, y + h * 0.28],
      [x + w * 0.62, y + h * 0.28],
      [x + w * 0.62, y],
      [x + w, y + h / 2],
      [x + w * 0.62, y + h],
      [x + w * 0.62, y + h * 0.72],
      [x, y + h * 0.72]
    ]);
    return;
  }
  if (direction === "left") {
    polygon(ctx, [
      [x + w, y + h * 0.28],
      [x + w * 0.38, y + h * 0.28],
      [x + w * 0.38, y],
      [x, y + h / 2],
      [x + w * 0.38, y + h],
      [x + w * 0.38, y + h * 0.72],
      [x + w, y + h * 0.72]
    ]);
    return;
  }
  if (direction === "up") {
    polygon(ctx, [
      [x + w * 0.28, y + h],
      [x + w * 0.28, y + h * 0.38],
      [x, y + h * 0.38],
      [x + w / 2, y],
      [x + w, y + h * 0.38],
      [x + w * 0.72, y + h * 0.38],
      [x + w * 0.72, y + h]
    ]);
    return;
  }
  polygon(ctx, [
    [x + w * 0.28, y],
    [x + w * 0.28, y + h * 0.62],
    [x, y + h * 0.62],
    [x + w / 2, y + h],
    [x + w, y + h * 0.62],
    [x + w * 0.72, y + h * 0.62],
    [x + w * 0.72, y]
  ]);
}

/* ------------------------------------------------------------------ 图表 */

function drawChart(ctx: CanvasRenderingContext2D, chart: ChartSpec, element: SlideElement, theme: Theme): void {
  const { x, y, w, h } = element;
  const padTop = chart.title ? 54 : 24;
  const padBottom = chart.legend ? 92 : 28;
  const padLeft = 62;
  const padRight = 26;
  const plotX = x + padLeft;
  const plotY = y + padTop;
  const plotW = Math.max(40, w - padLeft - padRight);
  const plotH = Math.max(40, h - padTop - padBottom);

  if (chart.title) {
    ctx.fillStyle = theme.muted;
    ctx.font = `400 ${Math.max(16, Math.min(24, h * 0.055))}px ${fontStack(theme.bodyFont)}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(chart.title, x + w / 2, y + 16);
  }

  if (chart.type === "pie") {
    drawPie(ctx, chart, theme, plotX, plotY, plotW, plotH);
    if (chart.legend) drawLegend(ctx, chart, theme, x, y + h - 36, w);
    return;
  }

  const min = chart.min;
  const rawMax = chart.max > min ? chart.max : min + 1;
  const step = niceStep((rawMax - min) / 4);
  const ticks = Math.max(1, Math.ceil((rawMax - min) / step));
  const max = min + ticks * step;
  ctx.strokeStyle = withAlpha(theme.text, 0.14);
  ctx.lineWidth = 1.4;
  ctx.fillStyle = theme.muted;
  ctx.font = `400 16px ${fontStack(theme.bodyFont)}`;
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  for (let i = 0; i <= ticks; i += 1) {
    const value = min + step * i;
    const rowY = plotY + plotH - (plotH * i) / ticks;
    if (chart.gridlines) {
      ctx.beginPath();
      ctx.moveTo(plotX, rowY);
      ctx.lineTo(plotX + plotW, rowY);
      ctx.stroke();
    }
    ctx.fillText(formatNumber(value), plotX - 12, rowY);
  }
  ctx.strokeStyle = withAlpha(theme.text, 0.34);
  ctx.beginPath();
  ctx.moveTo(plotX, plotY);
  ctx.lineTo(plotX, plotY + plotH);
  ctx.lineTo(plotX + plotW, plotY + plotH);
  ctx.stroke();

  const categories = chart.categories;
  const categoryWidth = plotW / Math.max(1, categories.length);
  ctx.fillStyle = theme.muted;
  ctx.font = `400 17px ${fontStack(theme.bodyFont)}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  categories.forEach((category, index) => {
    ctx.fillText(category, plotX + categoryWidth * (index + 0.5), plotY + plotH + 12);
  });

  if (chart.type === "column") {
    const groupWidth = categoryWidth * 0.68;
    const barWidth = groupWidth / Math.max(1, chart.series.length);
    chart.series.forEach((series, seriesIndex) => {
      ctx.fillStyle = resolveSeriesColor(series, theme);
      categories.forEach((_, categoryIndex) => {
        const value = series.values[categoryIndex] ?? 0;
        const barHeight = ((value - min) / (max - min)) * plotH;
        const bx = plotX + categoryWidth * categoryIndex + (categoryWidth - groupWidth) / 2 + barWidth * seriesIndex;
        ctx.fillRect(bx, plotY + plotH - barHeight, Math.max(2, barWidth - 2), barHeight);
      });
    });
  } else if (chart.type === "bar") {
    const groupHeight = (plotH / Math.max(1, categories.length)) * 0.7;
    const barHeight = groupHeight / Math.max(1, chart.series.length);
    chart.series.forEach((series, seriesIndex) => {
      ctx.fillStyle = resolveSeriesColor(series, theme);
      categories.forEach((_, categoryIndex) => {
        const value = series.values[categoryIndex] ?? 0;
        const barWidth = ((value - min) / (max - min)) * plotW;
        const by =
          plotY +
          (plotH / categories.length) * categoryIndex +
          (plotH / categories.length - groupHeight) / 2 +
          barHeight * seriesIndex;
        ctx.fillRect(plotX, by, barWidth, Math.max(2, barHeight - 2));
      });
    });
  } else {
    chart.series.forEach(series => {
      ctx.strokeStyle = resolveSeriesColor(series, theme);
      ctx.fillStyle = resolveSeriesColor(series, theme);
      ctx.lineWidth = 4;
      ctx.beginPath();
      categories.forEach((_, index) => {
        const value = series.values[index] ?? 0;
        const px = plotX + categoryWidth * (index + 0.5);
        const py = plotY + plotH - ((value - min) / (max - min)) * plotH;
        if (index === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      categories.forEach((_, index) => {
        const value = series.values[index] ?? 0;
        const px = plotX + categoryWidth * (index + 0.5);
        const py = plotY + plotH - ((value - min) / (max - min)) * plotH;
        ctx.beginPath();
        ctx.arc(px, py, 5, 0, Math.PI * 2);
        ctx.fill();
      });
    });
  }

  if (chart.legend) drawLegend(ctx, chart, theme, x, y + h - 36, w);
}

function drawPie(
  ctx: CanvasRenderingContext2D,
  chart: ChartSpec,
  theme: Theme,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const values = chart.series.map(series => series.values[0] ?? 0);
  const total = values.reduce((sum, value) => sum + value, 0) || 1;
  const radius = Math.min(w, h) / 2 - 8;
  const cx = x + w / 2;
  const cy = y + h / 2;
  let angle = -Math.PI / 2;
  values.forEach((value, index) => {
    const slice = (value / total) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius, angle, angle + slice);
    ctx.closePath();
    ctx.fillStyle = resolveSeriesColor(chart.series[index], theme);
    ctx.fill();
    angle += slice;
  });
}

function drawLegend(
  ctx: CanvasRenderingContext2D,
  chart: ChartSpec,
  theme: Theme,
  x: number,
  y: number,
  w: number
): void {
  ctx.font = `400 16px ${fontStack(theme.bodyFont)}`;
  const entries = chart.series.map(series => ({
    label: series.name,
    color: resolveSeriesColor(series, theme),
    width: ctx.measureText(series.name).width + 34
  }));
  const totalWidth = entries.reduce((sum, entry) => sum + entry.width, 0);
  let cursor = x + (w - totalWidth) / 2;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  for (const entry of entries) {
    ctx.fillStyle = entry.color;
    ctx.fillRect(cursor, y - 6, 13, 13);
    ctx.fillStyle = theme.muted;
    ctx.fillText(entry.label, cursor + 20, y + 1);
    cursor += entry.width;
  }
}

function niceStep(raw: number): number {
  if (!Number.isFinite(raw) || raw <= 0) return 1;
  const magnitude = Math.pow(10, Math.floor(Math.log10(raw)));
  const normalized = raw / magnitude;
  if (normalized > 5) return 10 * magnitude;
  if (normalized > 2.5) return 5 * magnitude;
  if (normalized > 2) return 2.5 * magnitude;
  if (normalized > 1) return 2 * magnitude;
  return magnitude;
}

function formatNumber(value: number): string {
  if (Number.isInteger(value)) return String(value);
  return value.toFixed(1);
}

/* ------------------------------------------------------------------ 表格 */

function drawTable(ctx: CanvasRenderingContext2D, table: TableSpec, element: SlideElement, theme: Theme): void {
  const { x, y, w, h } = element;
  const rows = table.rows.length + 1;
  const columns = table.columns.length;
  const rowHeight = h / rows;
  const columnWidth = w / columns;
  const headerFill = table.headerFill || theme.accents[1];
  const headerText = table.headerText || "#ffffff";
  const fontSize = Math.max(12, Math.min(20, rowHeight * 0.32));

  ctx.fillStyle = theme.background;
  ctx.fillRect(x, y, w, h);
  ctx.font = `600 ${fontSize}px ${fontStack(theme.bodyFont)}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";

  for (let row = 0; row < rows; row += 1) {
    const rowY = y + row * rowHeight;
    if (row === 0) {
      ctx.fillStyle = headerFill;
      ctx.fillRect(x, rowY, w, rowHeight);
    } else if (table.banded && row % 2 === 0) {
      ctx.fillStyle = withAlpha(theme.text, 0.05);
      ctx.fillRect(x, rowY, w, rowHeight);
    }
    ctx.strokeStyle = withAlpha(theme.text, 0.18);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, rowY + rowHeight);
    ctx.lineTo(x + w, rowY + rowHeight);
    ctx.stroke();
  }
  ctx.strokeStyle = withAlpha(theme.text, 0.18);
  for (let column = 1; column < columns; column += 1) {
    ctx.beginPath();
    ctx.moveTo(x + column * columnWidth, y);
    ctx.lineTo(x + column * columnWidth, y + h);
    ctx.stroke();
  }

  for (let row = 0; row < rows; row += 1) {
    const rowY = y + row * rowHeight;
    for (let column = 0; column < columns; column += 1) {
      const cell = row === 0 ? table.columns[column] : table.rows[row - 1]?.[column] ?? "";
      const cellX = x + column * columnWidth + 14;
      const cellY = rowY + rowHeight / 2;
      ctx.fillStyle = row === 0 ? headerText : theme.text;
      ctx.font = `${row === 0 || column === 0 ? "700" : "400"} ${fontSize}px ${fontStack(theme.bodyFont)}`;
      ctx.fillText(cell, cellX, cellY, columnWidth - 24);
    }
  }
}

/* ------------------------------------------------------------------ 辅助 */

function withAlpha(color: string, alpha: number): string {
  if (color.startsWith("#")) {
    const hex = color.slice(1);
    const normalized =
      hex.length === 3
        ? hex
            .split("")
            .map(char => char + char)
            .join("")
        : hex;
    const value = Number.parseInt(normalized, 16);
    const r = (value >> 16) & 255;
    const g = (value >> 8) & 255;
    const b = value & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  if (color.startsWith("rgba(")) return color;
  return color;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/* ------------------------------------------------------------------ 编辑器辅助 */

export function drawGrid(ctx: CanvasRenderingContext2D, deck: Deck, scale: number): void {
  const { w, h } = deck.size;
  ctx.save();
  ctx.strokeStyle = "rgba(99, 102, 241, 0.14)";
  ctx.lineWidth = 1 / scale;
  const step = 80;
  for (let x = step; x < w; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = step; y < h; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.restore();
}

/** 形状预览：给形状库的小按钮画一个缩略图。 */
export function paintShapePreview(
  canvas: HTMLCanvasElement,
  shape: ShapeKind,
  color: string,
  background: string,
  size = 34
): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const css = size;
  canvas.width = Math.round(css * dpr);
  canvas.height = Math.round(css * dpr);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, css, css);
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, css, css);
  ctx.fillStyle = color;
  ctx.beginPath();
  const pad = css * 0.18;
  traceShape(ctx, shape, pad, pad, css - pad * 2, css - pad * 2);
  ctx.fill(shapeFillRule(shape));
}
