import { clamp, cmykToHex, swatchById, swatchCss } from "./color";
import { framesForPage } from "./document";
import { cssFont } from "./fonts";
import type { ArtId, Composition, Document, Frame, Page, RasterImage } from "./types";

const UI = {
  workspace: "#232323",
  page: "#ffffff",
  pageEdge: "#3a3a3a",
  frame: "rgba(88, 148, 238, 0.72)",
  frameSoft: "rgba(88, 148, 238, 0.32)",
  selected: "#5b9cff",
  guide: "rgba(255, 75, 216, 0.7)",
  guideSoft: "rgba(255, 75, 216, 0.32)",
  baseline: "rgba(122, 186, 255, 0.26)",
  bleed: "rgba(255, 92, 92, 0.65)",
  thread: "rgba(126, 178, 255, 0.85)",
  label: "rgba(20, 20, 20, 0.86)",
  labelText: "#e7eefc",
  handle: "#eef4ff",
  pageLabel: "#8b8b8b"
};

export interface SpreadView {
  /** Document points to CSS pixels. */
  scale: number;
  /** Screen offset of the spread origin, in CSS pixels. */
  offsetX: number;
  offsetY: number;
  dpr: number;
}

export interface SpreadRenderOptions {
  doc: Document;
  composition: Composition;
  spread: Page[];
  view: SpreadView;
  showGuides: boolean;
  showMargins: boolean;
  showBaseline: boolean;
  showFrames: boolean;
  preview: boolean;
  selection: string[];
  activeId: string | null;
  hoverId?: string | null;
  linkSourceId?: string | null;
  showBleed: boolean;
}

/* ------------------------------------------------------------------ */
/* Generated artwork                                                   */
/* ------------------------------------------------------------------ */

function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function hillPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  base: number,
  amplitude: number,
  seed: number,
  steps = 7
): void {
  const random = seeded(seed);
  const points: Array<[number, number]> = [];
  for (let i = 0; i <= steps; i += 1) {
    const px = x + (i / steps) * w;
    const wave = Math.sin(i * 0.9 + seed * 0.7) * 0.5 + (random() - 0.5) * 0.4;
    const py = y + base * h + wave * amplitude * h;
    points.push([px, py]);
  }
  ctx.moveTo(x, y + h);
  ctx.lineTo(points[0][0], points[0][1]);
  for (let i = 0; i < points.length - 1; i += 1) {
    const [x1, y1] = points[i];
    const [x2, y2] = points[i + 1];
    const cx = (x1 + x2) / 2;
    ctx.bezierCurveTo(cx, y1, cx, y2, x2, y2);
  }
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
}

function drawDusk(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const sky = ctx.createLinearGradient(0, y, 0, y + h * 0.7);
  sky.addColorStop(0, "#251a3b");
  sky.addColorStop(0.42, "#5d3157");
  sky.addColorStop(0.68, "#b8605a");
  sky.addColorStop(0.82, "#e79a5c");
  sky.addColorStop(1, "#f3c98b");
  ctx.fillStyle = sky;
  ctx.fillRect(x, y, w, h);

  const sunX = x + w * 0.64;
  const sunY = y + h * 0.49;
  const sunR = h * 0.085;
  const glow = ctx.createRadialGradient(sunX, sunY, sunR * 0.25, sunX, sunY, sunR * 5.2);
  glow.addColorStop(0, "rgba(255, 243, 205, 0.95)");
  glow.addColorStop(0.16, "rgba(255, 224, 158, 0.55)");
  glow.addColorStop(0.55, "rgba(240, 169, 115, 0.16)");
  glow.addColorStop(1, "rgba(240, 169, 115, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(x, y, w, h * 0.86);
  ctx.fillStyle = "#fbefc9";
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.fill();

  const layers: Array<[number, number, string, number]> = [
    [0.56, 0.035, "#8f5c72", 3],
    [0.62, 0.05, "#6f405f", 7],
    [0.7, 0.06, "#54304f", 11],
    [0.78, 0.05, "#3a2140", 17],
    [0.86, 0.04, "#291630", 23]
  ];
  for (const [base, amp, color, seed] of layers) {
    ctx.fillStyle = color;
    ctx.beginPath();
    hillPath(ctx, x, y, w, h, base, amp, seed, 8);
    ctx.fill();
  }

  // A thin field of vertical light on the water-like foreground.
  const random = seeded(404);
  ctx.globalAlpha = 0.16;
  for (let i = 0; i < 60; i += 1) {
    const px = x + random() * w;
    const py = y + h * (0.8 + random() * 0.18);
    ctx.strokeStyle = "#f3c98b";
    ctx.lineWidth = w * 0.0012;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + w * 0.02, py);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawHills(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const sky = ctx.createLinearGradient(0, y, 0, y + h);
  sky.addColorStop(0, "#7d5f83");
  sky.addColorStop(0.3, "#c98679");
  sky.addColorStop(0.55, "#eeb279");
  sky.addColorStop(0.72, "#f6cf9c");
  sky.addColorStop(1, "#f2b877");
  ctx.fillStyle = sky;
  ctx.fillRect(x, y, w, h);

  const sunX = x + w * 0.66;
  const sunY = y + h * 0.42;
  const sunR = h * 0.13;
  const glow = ctx.createRadialGradient(sunX, sunY, sunR * 0.2, sunX, sunY, sunR * 3.9);
  glow.addColorStop(0, "rgba(255, 251, 232, 1)");
  glow.addColorStop(0.22, "rgba(255, 238, 194, 0.72)");
  glow.addColorStop(0.65, "rgba(255, 212, 154, 0.18)");
  glow.addColorStop(1, "rgba(255, 212, 154, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = "#fdf3d0";
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.fill();

  const layers: Array<[number, number, string, number]> = [
    [0.52, 0.03, "#b1746f", 5],
    [0.6, 0.045, "#8a5169", 9],
    [0.69, 0.05, "#643c5c", 13],
    [0.78, 0.045, "#472c4c", 19],
    [0.88, 0.035, "#301f3a", 29]
  ];
  for (const [base, amp, color, seed] of layers) {
    ctx.fillStyle = color;
    ctx.beginPath();
    hillPath(ctx, x, y, w, h, base, amp, seed, 9);
    ctx.fill();
  }

  // Warm haze between the ridges.
  const haze = ctx.createLinearGradient(0, y + h * 0.5, 0, y + h * 0.78);
  haze.addColorStop(0, "rgba(255, 219, 172, 0.2)");
  haze.addColorStop(1, "rgba(255, 219, 172, 0)");
  ctx.fillStyle = haze;
  ctx.fillRect(x, y + h * 0.5, w, h * 0.3);

  const random = seeded(909);
  ctx.globalAlpha = 0.12;
  for (let i = 0; i < 40; i += 1) {
    const px = x + random() * w;
    const py = y + h * (0.82 + random() * 0.16);
    ctx.strokeStyle = "#ffe3b0";
    ctx.lineWidth = Math.max(0.4, w * 0.001);
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + w * 0.016, py);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawSwatchesArt(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const colors = ["#ce4e43", "#eee0c9", "#0047a0", "#e98a3c", "#4b0885"];
  colors.forEach((color, index) => {
    ctx.fillStyle = color;
    ctx.fillRect(x + (w / colors.length) * index, y, w / colors.length + 1, h);
  });
}

function drawSpecimenArt(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = "#f7f1e4";
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = "rgba(75, 8, 133, 0.16)";
  ctx.lineWidth = 0.6;
  for (let i = 1; i < 8; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x + (w / 8) * i, y);
    ctx.lineTo(x + (w / 8) * i, y + h);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y + (h / 6) * i);
    ctx.lineTo(x + w, y + (h / 6) * i);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(75, 8, 133, 0.7)";
  ctx.font = `700 ${h * 0.62}px "Times New Roman", "Nimbus Roman", Times, serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("Aa", x + w / 2, y + h / 2 + h * 0.06);
}

function drawGridArt(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = "#f4f6f8";
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = "rgba(40, 80, 120, 0.35)";
  ctx.lineWidth = 0.6;
  const step = Math.max(8, w / 18);
  for (let px = x; px <= x + w; px += step) {
    ctx.beginPath();
    ctx.moveTo(px, y);
    ctx.lineTo(px, y + h);
    ctx.stroke();
  }
  for (let py = y; py <= y + h; py += step) {
    ctx.beginPath();
    ctx.moveTo(x, py);
    ctx.lineTo(x + w, py);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(75, 8, 133, 0.08)";
  ctx.fillRect(x, y + h * 0.3, w, h * 0.4);
}

export function drawArt(ctx: CanvasRenderingContext2D, art: ArtId, x: number, y: number, w: number, h: number): void {
  switch (art) {
    case "dusk":
      drawDusk(ctx, x, y, w, h);
      break;
    case "hills":
      drawHills(ctx, x, y, w, h);
      break;
    case "swatches":
      drawSwatchesArt(ctx, x, y, w, h);
      break;
    case "specimen":
      drawSpecimenArt(ctx, x, y, w, h);
      break;
    case "grid":
      drawGridArt(ctx, x, y, w, h);
      break;
  }
}

/* ------------------------------------------------------------------ */
/* Frame painting                                                      */
/* ------------------------------------------------------------------ */

interface PaintOptions {
  guides: boolean;
  margins: boolean;
  baseline: boolean;
  frames: boolean;
  showBleed: boolean;
}

function roundedPath(ctx: CanvasRenderingContext2D, w: number, h: number, radius: number): void {
  const r = Math.max(0, Math.min(radius, Math.min(w, h) / 2));
  ctx.beginPath();
  if (r <= 0) {
    ctx.rect(0, 0, w, h);
    return;
  }
  ctx.moveTo(r, 0);
  ctx.lineTo(w - r, 0);
  ctx.quadraticCurveTo(w, 0, w, r);
  ctx.lineTo(w, h - r);
  ctx.quadraticCurveTo(w, h, w - r, h);
  ctx.lineTo(r, h);
  ctx.quadraticCurveTo(0, h, 0, h - r);
  ctx.lineTo(0, r);
  ctx.quadraticCurveTo(0, 0, r, 0);
  ctx.closePath();
}

function paintFrame(
  ctx: CanvasRenderingContext2D,
  doc: Document,
  composition: Composition,
  frame: Frame,
  pageOriginX: number
): void {
  const layer = doc.layers.find(item => item.id === frame.layerId);
  if (frame.hidden || (layer && !layer.visible)) return;
  const fill = frame.fillId ? swatchById(doc, frame.fillId) : null;
  ctx.save();
  ctx.translate(pageOriginX + frame.x, frame.y);
  ctx.globalAlpha = clamp(frame.opacity, 0, 1);
  if (frame.rotation) {
    ctx.translate(frame.w / 2, frame.h / 2);
    ctx.rotate((frame.rotation * Math.PI) / 180);
    ctx.translate(-frame.w / 2, -frame.h / 2);
  }

  if (frame.kind === "image") {
    if (fill) {
      ctx.fillStyle = swatchCss(doc, frame.fillId);
      ctx.fillRect(0, 0, frame.w, frame.h);
    }
    if (frame.art) {
      ctx.save();
      if (frame.corner !== "none") {
        roundedPath(ctx, frame.w, frame.h, frame.corner === "rounded" ? 10 : frame.corner === "bevel" ? 6 : 4);
        ctx.clip();
      }
      drawArt(ctx, frame.art, 0, 0, frame.w, frame.h);
      ctx.restore();
    }
    if (frame.strokeId) {
      ctx.strokeStyle = swatchCss(doc, frame.strokeId);
      ctx.lineWidth = frame.strokeWeight;
      ctx.strokeRect(0, 0, frame.w, frame.h);
    }
    ctx.restore();
    return;
  }

  if (frame.kind === "line") {
    if (frame.strokeId) {
      ctx.strokeStyle = swatchCss(doc, frame.strokeId);
      ctx.lineWidth = Math.max(0.3, frame.strokeWeight);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(frame.w, 0);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (fill) {
    ctx.fillStyle = swatchCss(doc, frame.fillId);
    ctx.beginPath();
    if (frame.kind === "ellipse") {
      ctx.ellipse(frame.w / 2, frame.h / 2, frame.w / 2, frame.h / 2, 0, 0, Math.PI * 2);
    } else {
      roundedPath(ctx, frame.w, frame.h, frame.corner === "rounded" ? 8 : 0);
    }
    ctx.fill();
  }
  if (frame.strokeId) {
    ctx.strokeStyle = swatchCss(doc, frame.strokeId);
    ctx.lineWidth = Math.max(0.3, frame.strokeWeight);
    if (frame.kind === "ellipse") {
      ctx.beginPath();
      ctx.ellipse(frame.w / 2, frame.h / 2, frame.w / 2, frame.h / 2, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      roundedPath(ctx, frame.w, frame.h, frame.corner === "rounded" ? 8 : 0);
      ctx.stroke();
    }
  }

  if (frame.kind === "text") {
    const composed = composition[frame.id];
    if (composed) {
      let currentFont = "";
      let currentFill = "";
      for (const line of composed.lines) {
        for (const part of line.parts) {
          const font = cssFont(part.font, part.size);
          if (font !== currentFont) {
            ctx.font = font;
            currentFont = font;
            const spacing = ((part.tracking ?? 0) / 1000) * part.size;
            const canvas = ctx as CanvasRenderingContext2D & { letterSpacing?: string };
            if ("letterSpacing" in canvas) canvas.letterSpacing = `${spacing}px`;
          }
          const fillColor = swatchCss(doc, part.fillId, "#111111");
          if (fillColor !== currentFill) {
            ctx.fillStyle = fillColor;
            currentFill = fillColor;
          }
          ctx.textBaseline = "alphabetic";
          ctx.fillText(part.text, part.x, line.baseline);
        }
      }
      const canvas = ctx as CanvasRenderingContext2D & { letterSpacing?: string };
      if ("letterSpacing" in canvas) canvas.letterSpacing = "0px";
    }
  }
  ctx.restore();
}

function paintPageGuides(ctx: CanvasRenderingContext2D, doc: Document, originX: number): void {
  const { pageWidth, pageHeight, margins } = doc;
  ctx.save();
  ctx.translate(originX, 0);
  ctx.beginPath();
  ctx.rect(0, 0, pageWidth, pageHeight);
  ctx.clip();

  ctx.lineWidth = 0.5;
  ctx.strokeStyle = UI.guide;
  ctx.setLineDash([]);
  ctx.strokeRect(
    margins.left,
    margins.top,
    pageWidth - margins.left - margins.right,
    pageHeight - margins.top - margins.bottom
  );

  const contentW = pageWidth - margins.left - margins.right;
  const columnW = (contentW - doc.gutter * (doc.columns - 1)) / doc.columns;
  ctx.strokeStyle = UI.guideSoft;
  for (let i = 1; i < doc.columns; i += 1) {
    const x = margins.left + i * (columnW + doc.gutter) - doc.gutter / 2;
    ctx.beginPath();
    ctx.moveTo(x, margins.top);
    ctx.lineTo(x, pageHeight - margins.bottom);
    ctx.stroke();
  }
  ctx.restore();
}

function paintBaselineGrid(ctx: CanvasRenderingContext2D, doc: Document, originX: number): void {
  ctx.save();
  ctx.translate(originX, 0);
  ctx.beginPath();
  ctx.rect(0, 0, doc.pageWidth, doc.pageHeight);
  ctx.clip();
  ctx.strokeStyle = UI.baseline;
  ctx.lineWidth = 0.4;
  const start = doc.baselineOffset;
  for (let y = start; y <= doc.pageHeight; y += doc.baselineGrid) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(doc.pageWidth, y);
    ctx.stroke();
  }
  ctx.restore();
}

function paintBleed(ctx: CanvasRenderingContext2D, doc: Document, originX: number): void {
  ctx.save();
  ctx.translate(originX, 0);
  ctx.strokeStyle = UI.bleed;
  ctx.setLineDash([5, 4]);
  ctx.lineWidth = 0.6;
  ctx.strokeRect(-doc.bleed, -doc.bleed, doc.pageWidth + doc.bleed * 2, doc.pageHeight + doc.bleed * 2);
  ctx.restore();
}

function paintPage(
  ctx: CanvasRenderingContext2D,
  doc: Document,
  composition: Composition,
  page: Page,
  originX: number,
  options: PaintOptions
): void {
  ctx.save();
  ctx.fillStyle = UI.page;
  ctx.shadowColor = "rgba(0, 0, 0, 0.5)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 4;
  ctx.fillRect(originX, 0, doc.pageWidth, doc.pageHeight);
  ctx.restore();

  const frames = framesForPage(doc, page);
  for (const frame of frames) {
    paintFrame(ctx, doc, composition, frame, originX);
  }

  if (options.margins) paintPageGuides(ctx, doc, originX);
  if (options.baseline) paintBaselineGrid(ctx, doc, originX);
  if (options.showBleed) paintBleed(ctx, doc, originX);
}

function paintPageMarks(ctx: CanvasRenderingContext2D, page: Page, screenX: number, screenY: number): void {
  ctx.save();
  ctx.font = '500 11px Inter, "Segoe UI", sans-serif';
  ctx.fillStyle = UI.pageLabel;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText(`${page.number}`, screenX, screenY + 10);
  ctx.restore();
}

function pageOrigin(doc: Document, spread: Page[], page: Page): number {
  const index = spread.findIndex(item => item.id === page.id);
  return Math.max(0, index) * doc.pageWidth;
}

function frameScreenRect(
  doc: Document,
  spread: Page[],
  frame: Frame,
  view: SpreadView
): { x: number; y: number; w: number; h: number } | null {
  const page = doc.pages.find(item => item.id === frame.pageId);
  if (!page) return null;
  if (!spread.some(item => item.id === page.id)) return null;
  const origin = pageOrigin(doc, spread, page);
  return {
    x: view.offsetX + (origin + frame.x) * view.scale,
    y: view.offsetY + frame.y * view.scale,
    w: frame.w * view.scale,
    h: frame.h * view.scale
  };
}

function drawPorts(
  ctx: CanvasRenderingContext2D,
  rect: { x: number; y: number; w: number; h: number },
  scale: number
): void {
  const size = Math.max(6, Math.min(9, 8 / Math.max(scale, 0.4)));
  const inset = 11;
  const squares: Array<[number, number]> = [
    [rect.x + inset, rect.y + inset],
    [rect.x + rect.w - inset, rect.y + rect.h - inset]
  ];
  ctx.fillStyle = "#dce9ff";
  ctx.strokeStyle = UI.selected;
  ctx.lineWidth = 1;
  for (const [x, y] of squares) {
    ctx.fillRect(x - size / 2, y - size / 2, size, size);
    ctx.strokeRect(x - size / 2, y - size / 2, size, size);
  }
}

function drawSelection(ctx: CanvasRenderingContext2D, options: SpreadRenderOptions): void {
  const { doc, spread, view } = options;
  const selected = options.selection
    .map(id => doc.frames.find(frame => frame.id === id))
    .filter((frame): frame is Frame => Boolean(frame));
  for (const frame of selected) {
    const rect = frameScreenRect(doc, spread, frame, view);
    if (!rect) continue;
    ctx.save();
    ctx.strokeStyle = UI.selected;
    ctx.lineWidth = frame.id === options.activeId ? 1.6 : 1;
    ctx.setLineDash([]);
    ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);

    if (frame.id === options.activeId) {
      const handle = 7;
      ctx.fillStyle = UI.handle;
      ctx.strokeStyle = UI.selected;
      ctx.lineWidth = 1;
      for (let i = 0; i <= 2; i += 1) {
        for (let j = 0; j <= 2; j += 1) {
          if (i === 1 && j === 1) continue;
          const x = rect.x + (rect.w / 2) * i;
          const y = rect.y + (rect.h / 2) * j;
          ctx.fillRect(x - handle / 2, y - handle / 2, handle, handle);
          ctx.strokeRect(x - handle / 2, y - handle / 2, handle, handle);
        }
      }
      drawPorts(ctx, rect, view.scale);
    }
    ctx.restore();
  }

  const active = options.activeId ? doc.frames.find(frame => frame.id === options.activeId) : null;
  if (active?.storyId && options.selection.length === 1) {
    const thread = doc.frames
      .filter(frame => frame.storyId === active.storyId)
      .sort((a, b) => (a.threadIndex ?? 0) - (b.threadIndex ?? 0));
    ctx.save();
    ctx.strokeStyle = UI.thread;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([]);
    for (let i = 0; i < thread.length - 1; i += 1) {
      const from = frameScreenRect(doc, spread, thread[i], view);
      const to = frameScreenRect(doc, spread, thread[i + 1], view);
      if (!from || !to) continue;
      const x1 = from.x + from.w;
      const y1 = from.y + from.h * 0.86;
      const x2 = to.x;
      const y2 = to.y + to.h * 0.14;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.bezierCurveTo(x1 + 40, y1 + 46, x2 - 46, y2 - 52, x2, y2);
      ctx.stroke();
      ctx.fillStyle = UI.thread;
      ctx.beginPath();
      ctx.arc(x2, y2, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawHover(ctx: CanvasRenderingContext2D, options: SpreadRenderOptions): void {
  if (!options.hoverId || options.selection.includes(options.hoverId)) return;
  const frame = options.doc.frames.find(item => item.id === options.hoverId);
  if (!frame) return;
  const rect = frameScreenRect(options.doc, options.spread, frame, options.view);
  if (!rect) return;
  ctx.save();
  ctx.strokeStyle = UI.frameSoft;
  ctx.lineWidth = 1;
  ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
  ctx.restore();
}

/** Full interactive spread render, including page shadows and editing chrome. */
export function renderSpread(canvas: HTMLCanvasElement, options: SpreadRenderOptions): void {
  const { doc, composition, spread, view } = options;
  const dpr = view.dpr;
  const width = Math.max(1, Math.round(canvas.clientWidth * dpr));
  const height = Math.max(1, Math.round(canvas.clientHeight * dpr));
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = UI.workspace;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.translate(view.offsetX, view.offsetY);
  ctx.scale(view.scale, view.scale);

  let pen = 0;
  for (const page of spread) {
    paintPage(ctx, doc, composition, page, pen, {
      guides: options.showGuides,
      margins: options.showGuides && options.showMargins,
      baseline: options.showGuides && options.showBaseline,
      frames: options.showFrames,
      showBleed: options.showBleed
    });
    pen += doc.pageWidth;
  }

  if (options.showFrames) {
    for (const page of spread) {
      const origin = pageOrigin(doc, spread, page);
      for (const frame of framesForPage(doc, page)) {
        const layer = doc.layers.find(item => item.id === frame.layerId);
        if (frame.hidden || (layer && !layer.visible)) continue;
        ctx.save();
        ctx.strokeStyle = options.selection.includes(frame.id) ? "transparent" : UI.frame;
        ctx.lineWidth = Math.max(0.5, 0.6 / view.scale);
        ctx.strokeRect(origin + frame.x, frame.y, frame.w, frame.h);
        ctx.restore();
      }
    }
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (!options.preview) {
    for (const page of spread) {
      const origin = pageOrigin(doc, spread, page);
      paintPageMarks(
        ctx,
        page,
        view.offsetX + (origin + doc.pageWidth / 2) * view.scale,
        view.offsetY + doc.pageHeight * view.scale
      );
    }
    drawHover(ctx, options);
    drawSelection(ctx, options);
    if (options.linkSourceId) {
      const frame = doc.frames.find(item => item.id === options.linkSourceId);
      const rect = frame ? frameScreenRect(doc, spread, frame, view) : null;
      if (rect) {
        ctx.save();
        ctx.strokeStyle = UI.thread;
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1;
        ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
        ctx.restore();
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* Export / thumbnails                                                 */
/* ------------------------------------------------------------------ */

export interface ArtworkOptions {
  bleed?: boolean;
  marks?: boolean;
}

/** Render a spread to an offscreen canvas for PNG export and export previews. */
export function renderSpreadToCanvas(
  doc: Document,
  composition: Composition,
  spread: Page[],
  scale = 2,
  options: ArtworkOptions = {}
): HTMLCanvasElement {
  const bleed = options.bleed ? doc.bleed : 0;
  const margin = options.marks ? 24 : 0;
  const width = spread.length * doc.pageWidth + bleed * 2 + margin * 2;
  const height = doc.pageHeight + bleed * 2 + margin * 2;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  ctx.scale(scale, scale);
  ctx.fillStyle = options.bleed ? "#fbfaf4" : "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.translate(bleed + margin, bleed + margin);
  let pen = 0;
  for (const page of spread) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(pen, 0, doc.pageWidth, doc.pageHeight);
    for (const frame of framesForPage(doc, page)) {
      const layer = doc.layers.find(item => item.id === frame.layerId);
      if (frame.hidden || (layer && !layer.visible)) continue;
      paintFrame(ctx, doc, composition, frame, pen);
    }
    pen += doc.pageWidth;
  }
  return canvas;
}

export function pageThumbnail(doc: Document, composition: Composition, page: Page, width = 126): string {
  const canvas = document.createElement("canvas");
  const scale = width / doc.pageWidth;
  canvas.width = Math.round(width);
  canvas.height = Math.round(doc.pageHeight * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  ctx.scale(scale, scale);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, doc.pageWidth, doc.pageHeight);
  for (const frame of framesForPage(doc, page)) {
    const layer = doc.layers.find(item => item.id === frame.layerId);
    if (frame.hidden || (layer && !layer.visible)) continue;
    paintFrame(ctx, doc, composition, frame, 0);
  }
  return canvas.toDataURL("image/png");
}

export function artSwatchPreview(doc: Document, id: string | null): string {
  const swatch = swatchById(doc, id);
  if (!swatch || swatch.kind === "none") return "transparent";
  if (swatch.kind === "paper") return "#fbfaf4";
  return cmykToHex(swatch.cmyk);
}

/* ------------------------------------------------------------------ */
/* PDF rasterisation                                                   */
/* ------------------------------------------------------------------ */

export async function rasterizeArt(
  art: ArtId,
  widthPt: number,
  heightPt: number,
  dpi = 150
): Promise<RasterImage | null> {
  const pixelWidth = Math.max(8, Math.round((widthPt / 72) * dpi));
  const pixelHeight = Math.max(8, Math.round((heightPt / 72) * dpi));
  const canvas = document.createElement("canvas");
  canvas.width = pixelWidth;
  canvas.height = pixelHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  drawArt(ctx, art, 0, 0, pixelWidth, pixelHeight);
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(result => resolve(result), "image/jpeg", 0.9));
  if (!blob) return null;
  return {
    bytes: new Uint8Array(await blob.arrayBuffer()),
    width: pixelWidth,
    height: pixelHeight
  };
}
