/**
 * Hand-written PDF writer for DesignCraft.
 *
 * The writer is byte oriented and dependency free: it runs in the browser,
 * needs no canvas or PDF library, and emits a self-contained PDF 1.7 file with
 * a classic xref table. Text is never re-flowed here — the composed line
 * positions from `Composition` are written verbatim, so the PDF matches the
 * canvas line for line (including justification and hyphenation).
 *
 * Frames are painted in `framesForPage` order (back to front). Pages carry
 * explicit MediaBox / TrimBox / BleedBox / CropBox entries, and crop marks are
 * drawn in the mark margin outside the bleed area.
 */

import { clamp, swatchById } from "./color";
import { framesForPage } from "./document";
import { WIN_ANSI, type FontId } from "./fonts";
import type { ArtId, Composition, Document, Frame, Page, PdfOptions, PdfPreset, RasterImage, Swatch } from "./types";

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

const CREATOR = "DesignCraft 0.21 (web)";
const PRODUCER = "DesignCraft PDF writer";

/** Width of the area reserved outside the bleed for crop marks, in points. */
const CROP_MARK_MARGIN = 18;
/** Distance between the bleed/trim edge and a crop mark, in points. */
const CROP_MARK_GAP = 3;
const CROP_MARK_LENGTH = 12;
const CROP_MARK_WEIGHT = 0.25;
/** Control point ratio for approximating a quarter circle with one cubic. */
const KAPPA = 0.5522847498;

/* ------------------------------------------------------------------ */
/* Small PDF syntax helpers                                            */
/* ------------------------------------------------------------------ */

/** PDF numbers may not use exponent notation, so render fixed decimals only. */
function num(value: number): string {
  if (!Number.isFinite(value)) return "0";
  const rounded = Math.round(value * 10000) / 10000;
  const safe = Object.is(rounded, -0) ? 0 : rounded;
  return safe.toFixed(4).replace(/\.?0+$/, "");
}

function padOffset(offset: number): string {
  return String(offset).padStart(10, "0");
}

/**
 * Encode a text run for a base-14 font using WinAnsiEncoding.
 * Everything outside ASCII + WIN_ANSI becomes "?"; high bytes are octal
 * escaped so the content stream stays pure 7-bit.
 */
function winAnsiString(text: string): string {
  let out = "(";
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    let byte = -1;
    if (code >= 0x20 && code <= 0x7e) {
      byte = code;
    } else if (code === 0x09 || code === 0x0a || code === 0x0d) {
      // Control characters cannot appear inside a literal string; keep spacing.
      byte = 0x20;
    } else {
      const mapped: number | undefined = WIN_ANSI[ch];
      if (mapped !== undefined) byte = mapped;
    }
    if (byte < 0) {
      out += "?";
    } else if (byte === 0x28 || byte === 0x29 || byte === 0x5c) {
      out += "\\" + String.fromCharCode(byte);
    } else if (byte < 0x20 || byte > 0x7e) {
      out += "\\" + byte.toString(8).padStart(3, "0");
    } else {
      out += String.fromCharCode(byte);
    }
  }
  return out + ")";
}

/** ASCII-only literal for metadata values that must stay readable. */
function asciiLiteral(text: string): string {
  let out = "(";
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    if (code < 0x20 || code > 0x7e) {
      out += "?";
    } else if (ch === "(" || ch === ")" || ch === "\\") {
      out += "\\" + ch;
    } else {
      out += ch;
    }
  }
  return out + ")";
}

/** UTF-16BE hex string (with BOM) so non-ASCII document titles survive. */
function utf16String(text: string): string {
  let hex = "FEFF";
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    if (code > 0xffff) {
      const body = code - 0x10000;
      hex += (0xd800 + (body >> 10)).toString(16).padStart(4, "0");
      hex += (0xdc00 + (body & 0x3ff)).toString(16).padStart(4, "0");
    } else {
      hex += code.toString(16).padStart(4, "0");
    }
  }
  return `<${hex.toUpperCase()}>`;
}

/** Escape a PDF name (colourant names may contain spaces or punctuation). */
function pdfName(text: string, fallback: string): string {
  const source = text.trim() || fallback;
  let out = "/";
  for (const ch of source) {
    const code = ch.codePointAt(0) ?? 0;
    if (code > 0xff) {
      out += "?";
    } else if (code < 0x21 || code > 0x7e || "#()<>[]{}/%".includes(ch)) {
      out += `#${code.toString(16).padStart(2, "0")}`;
    } else {
      out += ch;
    }
  }
  return out;
}

/**
 * PDF date strings use the local clock plus an explicit offset, e.g.
 * `D:20260101120000+08'00'`. XMP wants the same instant in ISO 8601.
 */
function dateStamp(now: Date): { pdf: string; iso: string } {
  const pad = (value: number): string => String(value).padStart(2, "0");
  const offsetMinutes = -now.getTimezoneOffset();
  const sign = offsetMinutes < 0 ? "-" : "+";
  const absolute = Math.abs(offsetMinutes);
  const hours = pad(Math.floor(absolute / 60));
  const minutes = pad(absolute % 60);
  const year = now.getFullYear();
  const month = pad(now.getMonth() + 1);
  const day = pad(now.getDate());
  const hour = pad(now.getHours());
  const minute = pad(now.getMinutes());
  const second = pad(now.getSeconds());
  return {
    pdf: `D:${year}${month}${day}${hour}${minute}${second}${sign}${hours}'${minutes}'`,
    iso: `${year}-${month}-${day}T${hour}:${minute}:${second}${sign}${hours}:${minutes}`
  };
}

/** JPEG data can be embedded verbatim with /DCTDecode. */
function isJpeg(bytes: Uint8Array): boolean {
  return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8;
}

function safeTextSize(size: number): number {
  return Math.max(0.5, Number.isFinite(size) ? size : 10);
}

/**
 * Build the file as a list of latin1 strings and raw byte chunks. Offsets are
 * tracked in bytes (latin1 strings are one byte per char), which keeps the
 * xref table exact without re-encoding PDF syntax.
 */
class ByteWriter {
  private chunks: Array<string | Uint8Array> = [];
  private total = 0;

  get length(): number {
    return this.total;
  }

  add(text: string): void {
    if (text.length === 0) return;
    this.chunks.push(text);
    this.total += text.length;
  }

  addBytes(bytes: Uint8Array): void {
    if (bytes.byteLength === 0) return;
    this.chunks.push(bytes);
    this.total += bytes.byteLength;
  }

  toBytes(): Uint8Array {
    const output = new Uint8Array(this.total);
    let offset = 0;
    for (const chunk of this.chunks) {
      if (typeof chunk === "string") {
        for (let i = 0; i < chunk.length; i += 1) output[offset + i] = chunk.charCodeAt(i) & 0xff;
        offset += chunk.length;
      } else {
        output.set(chunk, offset);
        offset += chunk.byteLength;
      }
    }
    return output;
  }
}

/* ------------------------------------------------------------------ */
/* Resources and paint                                                 */
/* ------------------------------------------------------------------ */

interface FontResource {
  readonly resource: string;
  readonly font: FontId;
  id: number;
}

interface SpotResource {
  readonly resource: string;
  readonly swatch: Swatch;
  id: number;
  fnId: number;
}

interface ImageResource {
  readonly resource: string;
  readonly bytes: Uint8Array;
  readonly width: number;
  readonly height: number;
  id: number;
}

interface GStateResource {
  readonly resource: string;
  readonly alpha: number;
  id: number;
}

type Paint = { kind: "cmyk"; values: readonly number[] } | { kind: "separation"; resource: string; tint: number };

function blackPaint(alpha: number): Paint {
  return { kind: "cmyk", values: [0, 0, 0, clamp(alpha, 0, 1)] };
}

function paintOp(paint: Paint, stroking: boolean): string {
  if (paint.kind === "separation") {
    const tint = num(clamp(paint.tint, 0, 1));
    return stroking ? `/${paint.resource} CS ${tint} SCN` : `/${paint.resource} cs ${tint} scn`;
  }
  const [c, m, y, k] = paint.values;
  return `${num(c)} ${num(m)} ${num(y)} ${num(k)} ${stroking ? "K" : "k"}`;
}

interface PageBuild {
  ops: string[];
  fonts: Set<string>;
  colors: Set<string>;
  images: Set<string>;
  gstates: Set<string>;
}

interface PdfObject {
  readonly id: number;
  readonly emit: () => void;
}

/* ------------------------------------------------------------------ */
/* Page selection and paths                                            */
/* ------------------------------------------------------------------ */

function selectPages(doc: Document, options: PdfOptions): Page[] {
  if (options.pages !== "spread") return doc.pages.slice();
  const ids = new Set(options.spreadPageIds ?? []);
  const selected = doc.pages.filter(page => ids.has(page.id));
  /* Viewers refuse to open a zero-page PDF, so a spread selection that
     matches nothing degrades to the whole document instead of an empty file. */
  return selected.length > 0 ? selected : doc.pages.slice();
}

function roundedRectPath(x: number, y: number, w: number, h: number): string {
  if (w <= 0 || h <= 0) return `${num(x)} ${num(y)} ${num(w)} ${num(h)} re`;
  const r = Math.min(w, h) * 0.125;
  if (r <= 0.001) return `${num(x)} ${num(y)} ${num(w)} ${num(h)} re`;
  const c = r * KAPPA;
  const x2 = x + w;
  const y2 = y + h;
  return [
    `${num(x + r)} ${num(y)} m`,
    `${num(x2 - r)} ${num(y)} l`,
    `${num(x2 - r + c)} ${num(y)} ${num(x2)} ${num(y + r - c)} ${num(x2)} ${num(y + r)} c`,
    `${num(x2)} ${num(y2 - r)} l`,
    `${num(x2)} ${num(y2 - r + c)} ${num(x2 - r + c)} ${num(y2)} ${num(x2 - r)} ${num(y2)} c`,
    `${num(x + r)} ${num(y2)} l`,
    `${num(x + r - c)} ${num(y2)} ${num(x)} ${num(y2 - r + c)} ${num(x)} ${num(y2 - r)} c`,
    `${num(x)} ${num(y + r)} l`,
    `${num(x)} ${num(y + r - c)} ${num(x + r - c)} ${num(y)} ${num(x + r)} ${num(y)} c`,
    "h"
  ].join("\n");
}

function ellipsePath(x: number, y: number, w: number, h: number): string {
  const rx = Math.max(0, w) / 2;
  const ry = Math.max(0, h) / 2;
  const cx = x + rx;
  const cy = y + ry;
  const ox = rx * KAPPA;
  const oy = ry * KAPPA;
  return [
    `${num(cx + rx)} ${num(cy)} m`,
    `${num(cx + rx)} ${num(cy + oy)} ${num(cx + ox)} ${num(cy + ry)} ${num(cx)} ${num(cy + ry)} c`,
    `${num(cx - ox)} ${num(cy + ry)} ${num(cx - rx)} ${num(cy + oy)} ${num(cx - rx)} ${num(cy)} c`,
    `${num(cx - rx)} ${num(cy - oy)} ${num(cx - ox)} ${num(cy - ry)} ${num(cx)} ${num(cy - ry)} c`,
    `${num(cx + ox)} ${num(cy - ry)} ${num(cx + rx)} ${num(cy - oy)} ${num(cx + rx)} ${num(cy)} c`,
    "h"
  ].join("\n");
}

/* ------------------------------------------------------------------ */
/* XMP metadata                                                        */
/* ------------------------------------------------------------------ */

function buildXmp(preset: PdfPreset, title: string, subject: string, isoDate: string): Uint8Array {
  const escape = (value: string): string =>
    value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const lines: string[] = [
    '<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>',
    '<x:xmpmeta xmlns:x="adobe:ns:meta/" x:xmptk="DesignCraft 0.21">',
    ' <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">',
    '  <rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/">',
    `   <dc:title><rdf:Alt><rdf:li xml:lang="x-default">${escape(title)}</rdf:li></rdf:Alt></dc:title>`,
    `   <dc:description><rdf:Alt><rdf:li xml:lang="x-default">${escape(subject)}</rdf:li></rdf:Alt></dc:description>`,
    "   <dc:creator><rdf:Seq><rdf:li>DesignCraft</rdf:li></rdf:Seq></dc:creator>",
    "  </rdf:Description>",
    '  <rdf:Description rdf:about="" xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmlns:pdf="http://ns.adobe.com/pdf/1.3/">',
    "   <xmp:CreatorTool>DesignCraft 0.21 (web)</xmp:CreatorTool>",
    `   <xmp:CreateDate>${isoDate}</xmp:CreateDate>`,
    `   <xmp:ModifyDate>${isoDate}</xmp:ModifyDate>`,
    `   <xmp:MetadataDate>${isoDate}</xmp:MetadataDate>`,
    "   <pdf:Producer>DesignCraft PDF writer</pdf:Producer>",
    "   <pdf:PDFVersion>1.7</pdf:PDFVersion>",
    "  </rdf:Description>"
  ];
  if (preset === "x4") {
    lines.push(
      '  <rdf:Description rdf:about="" xmlns:pdfx="http://ns.adobe.com/pdfx/1.3/" xmlns:pdfxid="http://www.npes.org/pdfx/ns/id/">',
      "   <pdfx:GTS_PDFXVersion>PDF/X-4</pdfx:GTS_PDFXVersion>",
      "   <pdfxid:GTS_PDFXConformance>PDF/X-4</pdfxid:GTS_PDFXConformance>",
      "  </rdf:Description>"
    );
  }
  if (preset === "a2b") {
    lines.push(
      '  <rdf:Description rdf:about="" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/">',
      "   <pdfaid:part>2</pdfaid:part>",
      "   <pdfaid:conformance>B</pdfaid:conformance>",
      "  </rdf:Description>"
    );
  }
  lines.push(" </rdf:RDF>", "</x:xmpmeta>", '<?xpacket end="w"?>');
  return new TextEncoder().encode(lines.join("\n"));
}

/* ------------------------------------------------------------------ */
/* Main entry point                                                    */
/* ------------------------------------------------------------------ */

export async function buildPdf(
  doc: Document,
  composition: Composition,
  options: PdfOptions,
  rasterize: (artId: ArtId, widthPt: number, heightPt: number) => Promise<RasterImage | null>
): Promise<Uint8Array> {
  const preset = options.preset;
  const flattenTransparency = preset === "a2b";
  const pageWidth = Math.max(1, Number.isFinite(doc.pageWidth) ? doc.pageWidth : 612);
  const pageHeight = Math.max(1, Number.isFinite(doc.pageHeight) ? doc.pageHeight : 792);
  const bleed = options.bleed ? Math.max(0, Number.isFinite(doc.bleed) ? doc.bleed : 0) : 0;
  const markMargin = options.cropMarks ? CROP_MARK_MARGIN : 0;
  const originX = bleed + markMargin;
  const originY = bleed + markMargin;
  const mediaWidth = pageWidth + bleed * 2 + markMargin * 2;
  const mediaHeight = pageHeight + bleed * 2 + markMargin * 2;
  const pages = selectPages(doc, options);
  if (pages.length === 0) {
    /* A pageless document still gets one blank page so the file stays openable. */
    pages.push({ id: "__designcraft-empty__", number: 1, parentId: null });
  }

  const layerVisible = new Map<string, boolean>();
  for (const layer of doc.layers) layerVisible.set(layer.id, layer.visible !== false);

  /* Registries are filled while the content streams are generated. Object
     numbers are assigned afterwards, in deterministic insertion order. */
  const fontResources: FontResource[] = [];
  const fontByFont = new Map<FontId, FontResource>();
  const spotResources: SpotResource[] = [];
  const spotById = new Map<string, SpotResource>();
  const imageResources: ImageResource[] = [];
  const gstateResources: GStateResource[] = [];
  const gstateByAlpha = new Map<number, GStateResource>();

  /* Document coordinates are top-left based; PDF is bottom-left based. */
  const toX = (x: number): number => originX + x;
  const toY = (topDownY: number): number => originY + pageHeight - topDownY;

  const registerFont = (font: FontId): string => {
    const existing = fontByFont.get(font);
    if (existing) return existing.resource;
    const entry: FontResource = { resource: `F${fontResources.length + 1}`, font, id: 0 };
    fontResources.push(entry);
    fontByFont.set(font, entry);
    return entry.resource;
  };

  const registerSpot = (swatch: Swatch): string => {
    const existing = spotById.get(swatch.id);
    if (existing) return existing.resource;
    const entry: SpotResource = { resource: `CS${spotResources.length + 1}`, swatch, id: 0, fnId: 0 };
    spotResources.push(entry);
    spotById.set(swatch.id, entry);
    return entry.resource;
  };

  const registerGState = (alpha: number, build: PageBuild): string => {
    let entry = gstateByAlpha.get(alpha);
    if (!entry) {
      entry = { resource: `GS${gstateResources.length + 1}`, alpha, id: 0 };
      gstateResources.push(entry);
      gstateByAlpha.set(alpha, entry);
    }
    build.gstates.add(entry.resource);
    return entry.resource;
  };

  const registerImage = (image: RasterImage, build: PageBuild): string => {
    const entry: ImageResource = {
      resource: `Im${imageResources.length + 1}`,
      bytes: image.bytes,
      width: image.width,
      height: image.height,
      id: 0
    };
    imageResources.push(entry);
    build.images.add(entry.resource);
    return entry.resource;
  };

  /**
   * Resolve a swatch id to paint. `alpha` is used to flatten opacity onto the
   * paper for PDF/A (no transparency allowed); otherwise it is 1 and opacity
   * goes through an /ExtGState.
   */
  const paintFor = (id: string | null | undefined, alpha: number, build: PageBuild): Paint | null => {
    if (!id) return null;
    const safeAlpha = clamp(alpha, 0, 1);
    const swatch = swatchById(doc, id);
    if (!swatch) return { kind: "cmyk", values: [0, 0, 0, safeAlpha] };
    switch (swatch.kind) {
      case "none":
        return null;
      case "paper":
        return { kind: "cmyk", values: [0, 0, 0, 0] };
      case "registration":
        return { kind: "cmyk", values: [1, 1, 1, 1] };
      case "spot": {
        const resource = registerSpot(swatch);
        build.colors.add(resource);
        return { kind: "separation", resource, tint: safeAlpha };
      }
      default: {
        const cmyk = swatch.cmyk;
        return {
          kind: "cmyk",
          values: [
            (clamp(cmyk.c, 0, 100) / 100) * safeAlpha,
            (clamp(cmyk.m, 0, 100) / 100) * safeAlpha,
            (clamp(cmyk.y, 0, 100) / 100) * safeAlpha,
            (clamp(cmyk.k, 0, 100) / 100) * safeAlpha
          ]
        };
      }
    }
  };

  /** Path for a frame rectangle, honouring ellipse/rounded corner styles. */
  const framePath = (frame: Frame): string => {
    const x = toX(frame.x);
    const y = toY(frame.y + frame.h);
    const w = Math.max(0, frame.w);
    const h = Math.max(0, frame.h);
    if (frame.kind === "ellipse") return ellipsePath(x, y, w, h);
    if (frame.corner === "rounded") return roundedRectPath(x, y, w, h);
    return `${num(x)} ${num(y)} ${num(w)} ${num(h)} re`;
  };

  const pushCropMarks = (build: PageBuild): void => {
    const left = originX;
    const right = originX + pageWidth;
    const bottom = originY;
    const top = originY + pageHeight;
    const offset = bleed + CROP_MARK_GAP;
    const length = CROP_MARK_LENGTH;
    /* Two marks per corner: one aligned with each trim edge, starting just
       outside the bleed area. Registration colour keeps them on every plate. */
    const segments: ReadonlyArray<readonly [number, number, number, number]> = [
      [left - offset - length, top, left - offset, top],
      [right + offset, top, right + offset + length, top],
      [left - offset - length, bottom, left - offset, bottom],
      [right + offset, bottom, right + offset + length, bottom],
      [left, top + offset, left, top + offset + length],
      [right, top + offset, right, top + offset + length],
      [left, bottom - offset - length, left, bottom - offset],
      [right, bottom - offset - length, right, bottom - offset]
    ];
    build.ops.push("q", "1 1 1 1 K", `${num(CROP_MARK_WEIGHT)} w`);
    for (const [x1, y1, x2, y2] of segments) {
      build.ops.push(`${num(x1)} ${num(y1)} m`, `${num(x2)} ${num(y2)} l`);
    }
    build.ops.push("S", "Q");
  };

  const drawFrame = async (build: PageBuild, frame: Frame): Promise<void> => {
    const opacity = clamp(Number.isFinite(frame.opacity) ? frame.opacity : 1, 0, 1);
    const alpha = flattenTransparency ? opacity : 1;
    const fill = paintFor(frame.fillId, alpha, build);
    const stroke = paintFor(frame.strokeId, alpha, build);
    const weight = Number.isFinite(frame.strokeWeight) ? Math.max(0, frame.strokeWeight) : 0;
    const border = stroke !== null && weight > 0 ? stroke : null;
    const ops: string[] = [];

    if (frame.kind === "line") {
      /* Line frames are horizontal rules. As on screen they only appear when a
         stroke swatch is set; sub-0.3pt weights are drawn at the screen floor. */
      if (!stroke) return;
      const ruleWeight = weight > 0 ? weight : 0.3;
      const y = toY(frame.y);
      ops.push(paintOp(stroke, true));
      ops.push(`${num(ruleWeight)} w`);
      ops.push(`${num(toX(frame.x))} ${num(y)} m`);
      ops.push(`${num(toX(frame.x + frame.w))} ${num(y)} l`);
      ops.push("S");
    } else if (frame.kind === "image") {
      if (fill) ops.push(paintOp(fill, false), framePath(frame), "f");

      /* A frame matching the trim page bleeds: draw and clip to the bleed box. */
      const fullPage =
        bleed > 0 &&
        Math.abs(frame.x) <= 0.5 &&
        Math.abs(frame.y) <= 0.5 &&
        frame.w >= pageWidth - 0.5 &&
        frame.h >= pageHeight - 0.5;
      const area = fullPage
        ? { x: -bleed, y: -bleed, w: pageWidth + bleed * 2, h: pageHeight + bleed * 2 }
        : { x: frame.x, y: frame.y, w: frame.w, h: frame.h };

      let raster: RasterImage | null;
      try {
        const art: ArtId = frame.art ?? "hills";
        raster = await rasterize(art, frame.w, frame.h);
      } catch {
        // A failed rasterizer must not take the whole export down.
        raster = null;
      }

      if (raster && raster.width > 0 && raster.height > 0 && isJpeg(raster.bytes)) {
        const resource = registerImage(raster, build);
        /* Cover-crop: scale so the image fills the area, then centre it. */
        const scale = Math.max(area.w / raster.width, area.h / raster.height);
        const drawWidth = raster.width * scale;
        const drawHeight = raster.height * scale;
        const drawX = area.x + (area.w - drawWidth) / 2;
        const drawTop = area.y + (area.h - drawHeight) / 2;
        ops.push("q");
        ops.push(`${num(toX(area.x))} ${num(toY(area.y + area.h))} ${num(area.w)} ${num(area.h)} re`);
        ops.push("W", "n");
        ops.push(`${num(drawWidth)} 0 0 ${num(drawHeight)} ${num(toX(drawX))} ${num(toY(drawTop + drawHeight))} cm`);
        ops.push(`/${resource} Do`);
        ops.push("Q");
      }

      if (border) ops.push(paintOp(border, true), `${num(weight)} w`, framePath(frame), "S");
    } else if (frame.kind === "text") {
      if (fill && border)
        ops.push(paintOp(fill, false), paintOp(border, true), `${num(weight)} w`, framePath(frame), "B");
      else if (fill) ops.push(paintOp(fill, false), framePath(frame), "f");
      else if (border) ops.push(paintOp(border, true), `${num(weight)} w`, framePath(frame), "S");

      const composed = composition[frame.id];
      if (composed) {
        for (const line of composed.lines) {
          if (line.parts.length === 0) continue;
          const baseline = toY(frame.y + line.baseline);
          ops.push("BT");
          for (const part of line.parts) {
            if (!part.text) continue;
            const paint = part.fillId ? paintFor(part.fillId, alpha, build) : blackPaint(alpha);
            if (!paint) continue;
            const font = registerFont(part.font);
            build.fonts.add(font);
            ops.push(paintOp(paint, false));
            ops.push(`/${font} ${num(safeTextSize(part.size))} Tf`);
            /* Absolute text matrix: composition positions are already final. */
            ops.push(`1 0 0 1 ${num(toX(frame.x + part.x))} ${num(baseline)} Tm`);
            ops.push(`${winAnsiString(part.text)} Tj`);
          }
          ops.push("ET");
        }
      }
    } else {
      const path = framePath(frame);
      if (fill && border) ops.push(paintOp(fill, false), paintOp(border, true), `${num(weight)} w`, path, "B");
      else if (fill) ops.push(paintOp(fill, false), path, "f");
      else if (border) ops.push(paintOp(border, true), `${num(weight)} w`, path, "S");
    }

    if (ops.length === 0) return;
    build.ops.push("q");
    if (!flattenTransparency && opacity < 1) build.ops.push(`/${registerGState(opacity, build)} gs`);
    build.ops.push(...ops);
    build.ops.push("Q");
  };

  /* ---------------------------------------------------------------- */
  /* Page content                                                      */
  /* ---------------------------------------------------------------- */

  const builds: PageBuild[] = [];
  for (const page of pages) {
    const build: PageBuild = {
      ops: [],
      fonts: new Set(),
      colors: new Set(),
      images: new Set(),
      gstates: new Set()
    };
    /* Paper background across the bleed box keeps ink coverage predictable. */
    build.ops.push("q", "0 0 0 0 k");
    build.ops.push(
      `${num(originX - bleed)} ${num(originY - bleed)} ${num(pageWidth + bleed * 2)} ${num(pageHeight + bleed * 2)} re`
    );
    build.ops.push("f", "Q");

    for (const frame of framesForPage(doc, page)) {
      if (frame.hidden) continue;
      if (layerVisible.get(frame.layerId) === false) continue;
      await drawFrame(build, frame);
    }

    if (options.cropMarks) pushCropMarks(build);
    builds.push(build);
  }

  const contents = builds.map(build => build.ops.join("\n"));

  /* ---------------------------------------------------------------- */
  /* Metadata                                                          */
  /* ---------------------------------------------------------------- */

  /* One timestamp per build keeps the Info dictionary and the XMP identical. */
  const stamps = dateStamp(new Date());
  const titleText = options.title.trim() || doc.title.trim() || doc.name.trim() || "Untitled";
  const subjectText = doc.name.trim() || titleText;
  const xmp = buildXmp(preset, titleText, subjectText, stamps.iso);

  /* ---------------------------------------------------------------- */
  /* Object numbering and emission                                     */
  /* ---------------------------------------------------------------- */

  let nextObjectId = 1;
  const catalogId = nextObjectId++;
  const pagesId = nextObjectId++;
  const pageObjectIds = pages.map(() => nextObjectId++);
  const contentObjectIds = pages.map(() => nextObjectId++);
  for (const entry of fontResources) entry.id = nextObjectId++;
  for (const entry of spotResources) {
    entry.id = nextObjectId++;
    entry.fnId = nextObjectId++;
  }
  for (const entry of imageResources) entry.id = nextObjectId++;
  for (const entry of gstateResources) entry.id = nextObjectId++;
  const needsOutputIntent = preset === "x4" || preset === "a2b";
  const outputIntentId = needsOutputIntent ? nextObjectId++ : 0;
  const metadataId = nextObjectId++;
  const infoId = nextObjectId++;
  const objectCount = nextObjectId;

  const boxString = (box: readonly number[]): string => `[${box.map(value => num(value)).join(" ")}]`;
  const mediaBox: readonly number[] = [0, 0, mediaWidth, mediaHeight];
  const trimBox: readonly number[] = [originX, originY, originX + pageWidth, originY + pageHeight];
  const bleedBox: readonly number[] = [
    originX - bleed,
    originY - bleed,
    originX + pageWidth + bleed,
    originY + pageHeight + bleed
  ];

  const resourcesFor = (build: PageBuild): string => {
    const sections: string[] = [];
    const fonts = fontResources.filter(entry => build.fonts.has(entry.resource));
    if (fonts.length > 0) {
      sections.push(`/Font << ${fonts.map(entry => `/${entry.resource} ${entry.id} 0 R`).join(" ")} >>`);
    }
    const spaces = spotResources.filter(entry => build.colors.has(entry.resource));
    if (spaces.length > 0) {
      sections.push(`/ColorSpace << ${spaces.map(entry => `/${entry.resource} ${entry.id} 0 R`).join(" ")} >>`);
    }
    const images = imageResources.filter(entry => build.images.has(entry.resource));
    if (images.length > 0) {
      sections.push(`/XObject << ${images.map(entry => `/${entry.resource} ${entry.id} 0 R`).join(" ")} >>`);
    }
    const states = gstateResources.filter(entry => build.gstates.has(entry.resource));
    if (states.length > 0) {
      sections.push(`/ExtGState << ${states.map(entry => `/${entry.resource} ${entry.id} 0 R`).join(" ")} >>`);
    }
    return `<< ${sections.join(" ")} >>`;
  };

  const file = new ByteWriter();
  const objects: PdfObject[] = [];
  const addObject = (id: number, emit: () => void): void => {
    objects.push({ id, emit });
  };

  pageObjectIds.forEach((id, index) => {
    const build = builds[index];
    addObject(id, () => {
      file.add(`<< /Type /Page /Parent ${pagesId} 0 R`);
      file.add(` /MediaBox ${boxString(mediaBox)} /CropBox ${boxString(mediaBox)}`);
      file.add(` /TrimBox ${boxString(trimBox)} /BleedBox ${boxString(bleedBox)}`);
      file.add(` /Resources ${resourcesFor(build)} /Contents ${contentObjectIds[index]} 0 R >>`);
    });
  });

  contentObjectIds.forEach((id, index) => {
    const stream = contents[index];
    addObject(id, () => {
      file.add(`<< /Length ${stream.length} >>\nstream\n`);
      file.add(stream);
      file.add("\nendstream");
    });
  });

  for (const entry of fontResources) {
    addObject(entry.id, () => {
      file.add(`<< /Type /Font /Subtype /Type1 /BaseFont /${entry.font} /Encoding /WinAnsiEncoding >>`);
    });
  }

  for (const entry of spotResources) {
    /* Spot colours use a Separation space whose tint transform is a type 4
       (PostScript calculator) function: output = tint * full-strength CMYK. */
    const c = num(clamp(entry.swatch.cmyk.c, 0, 100) / 100);
    const m = num(clamp(entry.swatch.cmyk.m, 0, 100) / 100);
    const y = num(clamp(entry.swatch.cmyk.y, 0, 100) / 100);
    const k = num(clamp(entry.swatch.cmyk.k, 0, 100) / 100);
    const program = `{ dup ${c} mul exch dup ${m} mul exch dup ${y} mul exch ${k} mul }`;
    addObject(entry.id, () => {
      file.add(`[/Separation ${pdfName(entry.swatch.name, entry.swatch.id)} /DeviceCMYK ${entry.fnId} 0 R]`);
    });
    addObject(entry.fnId, () => {
      file.add(
        `<< /FunctionType 4 /Domain [0 1] /Range [0 1 0 1 0 1 0 1] /Length ${program.length} >>\nstream\n${program}\nendstream`
      );
    });
  }

  for (const entry of imageResources) {
    addObject(entry.id, () => {
      /* Canvas rasterizes to RGB JPEG, so /DeviceRGB + /DCTDecode is exact. */
      file.add(
        `<< /Type /XObject /Subtype /Image /Width ${entry.width} /Height ${entry.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${entry.bytes.byteLength} >>\nstream\n`
      );
      file.addBytes(entry.bytes);
      file.add("\nendstream");
    });
  }

  for (const entry of gstateResources) {
    addObject(entry.id, () => {
      file.add(`<< /Type /ExtGState /ca ${num(entry.alpha)} /CA ${num(entry.alpha)} >>`);
    });
  }

  if (needsOutputIntent) {
    addObject(outputIntentId, () => {
      file.add("<< /Type /OutputIntent");
      if (preset === "a2b") {
        file.add(` /S /GTS_PDFA1 /OutputConditionIdentifier ${asciiLiteral("sRGB IEC61966-2.1")}`);
        file.add(` /OutputCondition ${asciiLiteral("sRGB IEC61966-2.1")}`);
        file.add(` /Info ${asciiLiteral("DesignCraft PDF/A-2b export")}`);
      } else {
        file.add(` /S /GTS_PDFX /OutputConditionIdentifier ${asciiLiteral("Coated FOGRA39")}`);
        file.add(` /OutputCondition ${asciiLiteral("Coated FOGRA39 (ISO 12647-2:2004)")}`);
        file.add(` /Info ${asciiLiteral("DesignCraft PDF/X-4 export")}`);
      }
      file.add(` /RegistryName ${asciiLiteral("http://www.color.org")} >>`);
      /* The intent is descriptive only: no DestOutputProfile stream is
         embedded, so this is a structural marker, not a validated profile. */
    });
  }

  addObject(metadataId, () => {
    file.add(`<< /Type /Metadata /Subtype /XML /Length ${xmp.byteLength} >>\nstream\n`);
    file.addBytes(xmp);
    file.add("\nendstream");
  });

  addObject(infoId, () => {
    file.add(`<< /Title ${utf16String(titleText)} /Author ${utf16String("DesignCraft")}`);
    file.add(` /Subject ${utf16String(subjectText)}`);
    file.add(` /Creator ${asciiLiteral(CREATOR)} /Producer ${asciiLiteral(PRODUCER)}`);
    file.add(` /CreationDate ${asciiLiteral(stamps.pdf)} /ModDate ${asciiLiteral(stamps.pdf)} >>`);
  });

  addObject(pagesId, () => {
    file.add(`<< /Type /Pages /Count ${pages.length} /Kids [${pageObjectIds.map(id => `${id} 0 R`).join(" ")}] >>`);
  });

  addObject(catalogId, () => {
    file.add(`<< /Type /Catalog /Pages ${pagesId} 0 R /Metadata ${metadataId} 0 R`);
    if (needsOutputIntent) file.add(` /OutputIntents [${outputIntentId} 0 R]`);
    file.add(" >>");
  });

  /* ---------------------------------------------------------------- */
  /* Serialization                                                     */
  /* ---------------------------------------------------------------- */

  objects.sort((a, b) => a.id - b.id);

  file.add("%PDF-1.7\n");
  file.add(`%${String.fromCharCode(0xe2, 0xe3, 0xcf, 0xd3)}\n`);

  const offsets = new Array<number>(objectCount).fill(0);
  for (const object of objects) {
    offsets[object.id] = file.length;
    file.add(`${object.id} 0 obj\n`);
    object.emit();
    file.add("\nendobj\n");
  }
  for (let id = 1; id < objectCount; id += 1) {
    if (offsets[id] === 0) throw new Error(`PDF object ${id} was never written`);
  }

  const xrefOffset = file.length;
  file.add(`xref\n0 ${objectCount}\n`);
  file.add("0000000000 65535 f \n");
  for (let id = 1; id < objectCount; id += 1) {
    file.add(`${padOffset(offsets[id])} 00000 n \n`);
  }
  file.add("trailer\n");
  file.add(`<< /Size ${objectCount} /Root ${catalogId} 0 R /Info ${infoId} 0 R >>\n`);
  file.add(`startxref\n${xrefOffset}\n%%EOF\n`);

  return file.toBytes();
}

/* ------------------------------------------------------------------ */
/* File name                                                           */
/* ------------------------------------------------------------------ */

/** Suggest a safe download name such as `Annual-Report-x4.pdf`. */
export function suggestPdfFileName(doc: Document, preset: PdfPreset): string {
  const raw = doc.title.trim() || doc.name.trim() || "designcraft";
  const slug = raw
    .split("")
    .filter(character => {
      const code = character.charCodeAt(0);
      return code >= 0x20 && code !== 0x7f;
    })
    .join("")
    .replace(/[\\/:*?"<>|]/g, "-")
    .replace(/\s+/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "")
    .slice(0, 64)
    .replace(/[-.]+$/g, "");
  return `${slug || "designcraft"}-${preset}.pdf`;
}
