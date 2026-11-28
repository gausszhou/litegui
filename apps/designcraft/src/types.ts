/**
 * The DesignCraft document model.
 *
 * All geometry is stored in PostScript points (1 pt = 1/72 inch), which makes
 * pica formatting lossless and keeps canvas, PDF and HTML export in step.
 */
import type { FontId } from "./fonts";

export interface Cmyk {
  c: number;
  m: number;
  y: number;
  k: number;
}

export type SwatchKind = "none" | "paper" | "registration" | "process" | "spot";

export interface Swatch {
  id: string;
  name: string;
  cmyk: Cmyk;
  kind: SwatchKind;
}

export interface Layer {
  id: string;
  name: string;
  color: string;
  visible: boolean;
  locked: boolean;
  print: boolean;
}

export type Align = "left" | "center" | "right" | "justify";
export type Composer = "adobe" | "single";
export type VerticalAlign = "top" | "center" | "bottom";

export interface ParagraphStyle {
  id: string;
  name: string;
  font: FontId;
  size: number;
  leading: number;
  tracking: number;
  fillId: string | null;
  align: Align;
  spaceBefore: number;
  spaceAfter: number;
  firstLineIndent: number;
  hyphenate: boolean;
  composer: Composer;
  /** Optical margin alignment: hang punctuation and round letters into the margin. */
  opticalMargin: boolean;
  keepWithNext: boolean;
  /** Optional rule below the paragraph, used by the kicker styles. */
  ruleBelow: boolean;
}

export interface CharacterStyle {
  id: string;
  name: string;
  font: FontId;
  fillId: string | null;
  tracking: number;
  size: number | null;
  baselineShift: number;
}

/** A character-style run inside a paragraph. Offsets are UTF-16 code units. */
export interface RunOverride {
  start: number;
  end: number;
  charStyleId: string;
}

export interface Paragraph {
  id: string;
  styleId: string;
  text: string;
  runs: RunOverride[];
}

export interface Story {
  id: string;
  name: string;
  paragraphs: Paragraph[];
}

export type WrapMode = "none" | "box" | "shape" | "jump" | "invert";
export type WrapSides = "both" | "left" | "right";

export interface WrapSettings {
  mode: WrapMode;
  /** Uniform offset from the frame edge in points. */
  offset: number;
  invert: boolean;
  sides: WrapSides;
}

export type FrameKind = "text" | "image" | "rect" | "ellipse" | "line";
export type CornerStyle = "none" | "rounded" | "bevel" | "inset";
export type ArtId = "hills" | "dusk" | "swatches" | "specimen" | "grid";
export type ImageFit = "fill" | "fit";

export interface Frame {
  id: string;
  /** Owning page id, or a parent-page id. */
  pageId: string;
  kind: FrameKind;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  layerId: string;
  fillId: string | null;
  strokeId: string | null;
  strokeWeight: number;
  opacity: number;
  rotation: number;
  corner: CornerStyle;
  wrap: WrapSettings;
  locked: boolean;
  hidden: boolean;
  /* text frames */
  storyId?: string;
  /** Order in the story thread; lower frames receive the text first. */
  threadIndex?: number;
  columns?: number;
  gutter?: number;
  /** Clockwise inset: top, right, bottom, left. */
  inset?: [number, number, number, number];
  verticalAlign?: VerticalAlign;
  alignBaseline?: boolean;
  /* image frames */
  art?: ArtId;
  fit?: ImageFit;
}

export interface Page {
  id: string;
  /** Absolute page number, starting at 1. */
  number: number;
  parentId: string | null;
}

export interface ParentPage {
  id: string;
  name: string;
  frames: Frame[];
}

export interface DocMargins {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface Document {
  name: string;
  title: string;
  pageWidth: number;
  pageHeight: number;
  margins: DocMargins;
  columns: number;
  gutter: number;
  bleed: number;
  facing: boolean;
  baselineGrid: number;
  /** Distance from the top of the page to the first baseline grid line. */
  baselineOffset: number;
  pages: Page[];
  parentPages: ParentPage[];
  frames: Frame[];
  stories: Story[];
  layers: Layer[];
  swatches: Swatch[];
  paragraphStyles: ParagraphStyle[];
  characterStyles: CharacterStyle[];
  activeLayerId: string;
}

/* ------------------------------------------------------------------ */
/* Composition                                                         */
/* ------------------------------------------------------------------ */

export interface LinePart {
  text: string;
  font: FontId;
  size: number;
  fillId: string | null;
  /** Offset from the frame's left edge, in points. */
  x: number;
  /** Tracking in 1/1000 em, so canvas can match the composed advance width. */
  tracking?: number;
}

export interface ComposedLine {
  /** Baseline offset from the frame's top edge, in points. */
  baseline: number;
  parts: LinePart[];
  width: number;
  paragraphIndex: number;
  styleId: string;
  lastInParagraph: boolean;
  /** Set when the line is pushed out by a text-wrap obstacle. */
  wrapped?: boolean;
}

export interface ComposedFrame {
  frameId: string;
  lines: ComposedLine[];
  overset: boolean;
}

export type Composition = Record<string, ComposedFrame>;

export interface StoryFlowInfo {
  storyId: string;
  frameIds: string[];
  lineCount: number;
  wordCount: number;
  overset: boolean;
}

export interface PreflightIssue {
  severity: "info" | "warning" | "error";
  message: string;
  frameId?: string;
}

/* ------------------------------------------------------------------ */
/* Export                                                              */
/* ------------------------------------------------------------------ */

export interface RasterImage {
  bytes: Uint8Array;
  width: number;
  height: number;
}

export type ArtRasterizer = (artId: ArtId, widthPt: number, heightPt: number) => Promise<RasterImage | null>;

export type PdfPreset = "print" | "x4" | "a2b";

export interface PdfOptions {
  preset: PdfPreset;
  pages: "all" | "spread";
  spreadPageIds?: string[];
  bleed: boolean;
  cropMarks: boolean;
  title: string;
}
