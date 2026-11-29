import type { Cmyk, Document, Swatch } from "./types";

export const PT_PER_MM = 72 / 25.4;
export const PT_PER_CM = 72 / 2.54;
export const PT_PER_INCH = 72;
export const PT_PER_PICA = 12;

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

export function cmykToRgb(cmyk: Cmyk): Rgb {
  const c = clamp(cmyk.c, 0, 100) / 100;
  const m = clamp(cmyk.m, 0, 100) / 100;
  const y = clamp(cmyk.y, 0, 100) / 100;
  const k = clamp(cmyk.k, 0, 100) / 100;
  return {
    r: Math.round(255 * (1 - c) * (1 - k)),
    g: Math.round(255 * (1 - m) * (1 - k)),
    b: Math.round(255 * (1 - y) * (1 - k))
  };
}

export function rgbToHex({ r, g, b }: Rgb): string {
  const part = (value: number) => clamp(Math.round(value), 0, 255).toString(16).padStart(2, "0");
  return `#${part(r)}${part(g)}${part(b)}`;
}

export function cmykToHex(cmyk: Cmyk): string {
  return rgbToHex(cmykToRgb(cmyk));
}

export function cmykToCss(cmyk: Cmyk, alpha = 1): string {
  const { r, g, b } = cmykToRgb(cmyk);
  return alpha >= 1 ? `rgb(${r} ${g} ${b})` : `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function cmykLabel(cmyk: Cmyk): string {
  const round = (value: number) => `${Math.round(value)}`;
  return `C${round(cmyk.c)} M${round(cmyk.m)} Y${round(cmyk.y)} K${round(cmyk.k)}`;
}

export function swatchById(doc: Document, id: string | null | undefined): Swatch | null {
  if (!id) return null;
  return doc.swatches.find(item => item.id === id) ?? null;
}

export function swatchCss(doc: Document, id: string | null | undefined, fallback = "transparent"): string {
  const swatch = swatchById(doc, id);
  if (!swatch || swatch.kind === "none") return fallback;
  if (swatch.kind === "paper") return "#fbfaf4";
  return cmykToCss(swatch.cmyk);
}

export function swatchHex(doc: Document, id: string | null | undefined, fallback = "#fbfaf4"): string {
  const swatch = swatchById(doc, id);
  if (!swatch || swatch.kind === "none") return fallback;
  if (swatch.kind === "paper") return "#fbfaf4";
  return cmykToHex(swatch.cmyk);
}

export function isDarkSwatch(doc: Document, id: string | null | undefined): boolean {
  const swatch = swatchById(doc, id);
  if (!swatch || swatch.kind === "none") return false;
  const { r, g, b } = cmykToRgb(swatch.cmyk);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 128;
}

/* ------------------------------------------------------------------ */
/* Units                                                               */
/* ------------------------------------------------------------------ */

function trimNumber(value: number, decimals = 2): string {
  const rounded = Math.round(value * 10 ** decimals) / 10 ** decimals;
  return `${Object.is(rounded, -0) ? 0 : rounded}`;
}

/** 54 pt → "4p6"; 48 pt → "4p0". */
export function formatPica(points: number): string {
  const sign = points < 0 ? "-" : "";
  const total = Math.abs(points);
  const picas = Math.floor(total / PT_PER_PICA + 1e-6);
  const pointsPart = total - picas * PT_PER_PICA;
  const rounded = Math.round(pointsPart * 10) / 10;
  if (rounded >= PT_PER_PICA) return `${sign}${picas + 1}p0`;
  return `${sign}${picas}p${trimNumber(rounded, 1)}`;
}

export function parsePica(input: string): number | null {
  const text = input.trim().toLowerCase().replace(",", ".");
  if (!text) return null;
  const mm = text.match(/^(-?[\d.]+)\s*mm$/);
  if (mm) return Number(mm[1]) * PT_PER_MM;
  const cm = text.match(/^(-?[\d.]+)\s*cm$/);
  if (cm) return Number(cm[1]) * PT_PER_CM;
  const inch = text.match(/^(-?[\d.]+)\s*(in|")$/);
  if (inch) return Number(inch[1]) * PT_PER_INCH;
  const pt = text.match(/^(-?[\d.]+)\s*(pt|p)$/);
  if (pt) return Number(pt[1]);
  if (text.includes("p")) {
    const [picas, points] = text.split("p");
    const p = Number(picas || 0);
    const q = Number(points || 0);
    if (!Number.isFinite(p) || !Number.isFinite(q)) return null;
    return p * PT_PER_PICA + (p < 0 ? -q : q);
  }
  const bare = Number(text);
  return Number.isFinite(bare) ? bare * PT_PER_PICA : null;
}

/** Font sizes and leading are shown in points, as in InDesign. */
export function formatPt(points: number, decimals = 1): string {
  return trimNumber(points, decimals);
}

export function formatMm(points: number): string {
  return `${trimNumber(points / PT_PER_MM, 1)} mm`;
}

export function formatPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

/** Millimetre helper for the sample document and dialogs. */
export function mm(value: number): number {
  return value * PT_PER_MM;
}
