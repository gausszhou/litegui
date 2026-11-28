/**
 * DesignCraft text composition.
 *
 * Everything here is computed from the base-14 AFM metrics in fonts.ts so the
 * canvas renderer and the PDF writer receive identical x positions and
 * baselines. No DOM APIs and no canvas measurement are used; a line part's `x`
 * is always the exact left edge the renderer passes to fillText.
 */
import { clamp } from "./color";
import { FONT_METRICS, textWidth } from "./fonts";
import type { FontId } from "./fonts";
import type {
  CharacterStyle,
  ComposedFrame,
  ComposedLine,
  Composition,
  Document,
  Frame,
  LinePart,
  Paragraph,
  ParagraphStyle,
  PreflightIssue,
  Story,
  StoryFlowInfo
} from "./types";

export interface CompositionStats {
  characters: number;
  paragraphs: number;
  lines: number;
}

export interface CompositionResult {
  /** Composed lines keyed by frame id. */
  frames: Composition;
  flows: StoryFlowInfo[];
  issues: PreflightIssue[];
  stats: CompositionStats;
}

const EPSILON = 0.001;
const MAX_WORDS_PER_LINE = 20;
const MAX_DP_TRANSITIONS = 200_000;
const LAST_WORD_HYPHEN_PENALTY = 250;
const WIDOW_PENALTY = 400;

const FALLBACK_STYLE: ParagraphStyle = {
  id: "",
  name: "Default",
  font: "Times-Roman",
  size: 11,
  leading: 13.2,
  tracking: 0,
  fillId: "black",
  align: "left",
  spaceBefore: 0,
  spaceAfter: 0,
  firstLineIndent: 0,
  hyphenate: false,
  composer: "single",
  opticalMargin: false,
  keepWithNext: false,
  ruleBelow: false
};

/* ------------------------------------------------------------------ */
/* Styles and character runs                                           */
/* ------------------------------------------------------------------ */

/** A contiguous piece of a paragraph sharing one effective character style. */
interface Segment {
  start: number;
  end: number;
  font: FontId;
  size: number;
  tracking: number;
  fillId: string;
  /** Tracked for run segmentation; LinePart has no vertical offset field to emit it. */
  baselineShift: number;
}

function normalizeStyle(style: ParagraphStyle | undefined): ParagraphStyle {
  const base = style ?? FALLBACK_STYLE;
  const font: FontId = base.font in FONT_METRICS ? base.font : "Times-Roman";
  const size = Number.isFinite(base.size) && base.size > 0 ? base.size : FALLBACK_STYLE.size;
  const leading = Number.isFinite(base.leading) && base.leading > 0 ? base.leading : size * 1.2;
  return {
    ...base,
    font,
    size,
    leading,
    tracking: Number.isFinite(base.tracking) ? base.tracking : 0,
    fillId: base.fillId ?? "black",
    align: base.align ?? "left",
    spaceBefore: Math.max(0, Number.isFinite(base.spaceBefore) ? base.spaceBefore : 0),
    spaceAfter: Math.max(0, Number.isFinite(base.spaceAfter) ? base.spaceAfter : 0),
    firstLineIndent: Math.max(0, Number.isFinite(base.firstLineIndent) ? base.firstLineIndent : 0),
    hyphenate: base.hyphenate === true,
    composer: base.composer === "adobe" ? "adobe" : "single",
    opticalMargin: base.opticalMargin === true,
    keepWithNext: base.keepWithNext === true,
    ruleBelow: base.ruleBelow === true
  };
}

function segmentParagraph(
  paragraph: Paragraph,
  style: ParagraphStyle,
  charStyles: Map<string, CharacterStyle>
): Segment[] {
  const text = paragraph.text;
  const baseFill = style.fillId ?? "black";
  const runs = paragraph.runs
    .map(run => ({
      start: clamp(Math.round(run.start), 0, text.length),
      end: clamp(Math.round(run.end), 0, text.length),
      styleId: run.charStyleId
    }))
    .filter(run => run.end > run.start)
    .sort((a, b) => a.start - b.start);
  const stops = new Set<number>([0, text.length]);
  for (const run of runs) {
    stops.add(run.start);
    stops.add(run.end);
  }
  const ordered = [...stops].sort((a, b) => a - b);
  const segments: Segment[] = [];
  for (let index = 0; index < ordered.length - 1; index += 1) {
    const start = ordered[index];
    const end = ordered[index + 1];
    if (end <= start) continue;
    const run = runs.find(item => item.start <= start && item.end > start);
    const charStyle = run ? charStyles.get(run.styleId) : undefined;
    const size = charStyle && charStyle.size !== null && charStyle.size > 0 ? charStyle.size : style.size;
    const segment: Segment = {
      start,
      end,
      font: charStyle && charStyle.font in FONT_METRICS ? charStyle.font : style.font,
      size,
      tracking: charStyle && Number.isFinite(charStyle.tracking) ? charStyle.tracking : style.tracking,
      fillId: charStyle?.fillId ?? baseFill,
      baselineShift: charStyle?.baselineShift ?? 0
    };
    const previous = segments[segments.length - 1];
    if (
      previous &&
      previous.font === segment.font &&
      previous.size === segment.size &&
      previous.tracking === segment.tracking &&
      previous.fillId === segment.fillId &&
      previous.baselineShift === segment.baselineShift
    ) {
      previous.end = end;
    } else {
      segments.push(segment);
    }
  }
  if (segments.length === 0) {
    segments.push({
      start: 0,
      end: text.length,
      font: style.font,
      size: style.size,
      tracking: style.tracking,
      fillId: baseFill,
      baselineShift: 0
    });
  }
  return segments;
}

function segmentAt(segments: Segment[], position: number): Segment {
  for (const segment of segments) {
    if (position >= segment.start && position < segment.end) return segment;
  }
  return segments[segments.length - 1];
}

/* ------------------------------------------------------------------ */
/* Words and measurement                                               */
/* ------------------------------------------------------------------ */

interface Word {
  start: number;
  end: number;
  text: string;
}

function isBreakSpace(ch: string): boolean {
  return ch === " " || ch === "\t" || ch === "\n" || ch === "\r";
}

/** Non-breaking spaces and tabs are rendered as spaces but never split. */
function normalizeInline(text: string): string {
  return text.replace(/[\u00A0\t\r\n]/g, " ");
}

function splitWords(text: string): Word[] {
  const words: Word[] = [];
  let index = 0;
  while (index < text.length) {
    while (index < text.length && isBreakSpace(text[index])) index += 1;
    if (index >= text.length) break;
    const start = index;
    while (index < text.length && !isBreakSpace(text[index])) index += 1;
    words.push({ start, end: index, text: normalizeInline(text.slice(start, index)) });
  }
  return words;
}

/** Per-paragraph measurement tables: prefix sums make any range width O(1). */
interface ParagraphMetrics {
  segments: Segment[];
  text: string;
  prefix: number[];
  hyphen: number[];
}

function buildMetrics(
  paragraph: Paragraph,
  style: ParagraphStyle,
  charStyles: Map<string, CharacterStyle>
): ParagraphMetrics {
  const text = paragraph.text;
  const segments = segmentParagraph(paragraph, style, charStyles);
  const prefix = new Array<number>(text.length + 1);
  const hyphen = new Array<number>(text.length + 1);
  prefix[0] = 0;
  hyphen[0] = textWidth(segments[0].font, segments[0].size, "-", segments[0].tracking);
  let width = 0;
  let segmentIndex = 0;
  let index = 0;
  while (index < text.length) {
    while (segmentIndex < segments.length - 1 && index >= segments[segmentIndex].end) segmentIndex += 1;
    const segment = segments[segmentIndex];
    const code = text.codePointAt(index);
    const chunk = code === undefined ? text[index] : String.fromCodePoint(code);
    const advance = textWidth(segment.font, segment.size, normalizeInline(chunk), segment.tracking);
    const next = index + chunk.length;
    prefix[index] = width;
    for (let position = index + 1; position < next; position += 1) prefix[position] = width;
    width += advance;
    prefix[next] = width;
    const dash = textWidth(segment.font, segment.size, "-", segment.tracking);
    for (let position = index + 1; position <= next; position += 1) hyphen[position] = dash;
    index = next;
  }
  return { segments, text, prefix, hyphen };
}

function rangeWidth(metrics: ParagraphMetrics, from: number, to: number): number {
  return to <= from ? 0 : metrics.prefix[to] - metrics.prefix[from];
}

function skipSpaces(text: string, from: number, to: number): number {
  let index = from;
  while (index < to && isBreakSpace(text[index])) index += 1;
  return index;
}

/** A potential end of line: after a whole word, or after a soft hyphen point. */
interface Break {
  word: number;
  offset: number;
  hyphen: boolean;
}

const PARAGRAPH_START: Break = { word: 0, offset: 0, hyphen: false };

function measureLine(metrics: ParagraphMetrics, words: Word[], start: Break, end: Break): number {
  const to = words[end.word].start + end.offset;
  const from = skipSpaces(metrics.text, words[start.word].start + start.offset, to);
  let width = rangeWidth(metrics, from, to);
  if (end.offset > 0 && end.offset < words[end.word].text.length) width += metrics.hyphen[to];
  return width;
}

/* ------------------------------------------------------------------ */
/* Hyphenation                                                         */
/* ------------------------------------------------------------------ */

const HYPHEN_EXCEPTIONS: Record<string, number[]> = {
  baseline: [4],
  character: [3, 5],
  composition: [3, 5, 7],
  designcraft: [2, 6],
  document: [3, 5],
  editorial: [2, 4, 6],
  hyphenation: [6],
  illustration: [2, 5, 8],
  indesign: [2, 4],
  instrument: [2, 5],
  justification: [3, 5, 7, 9],
  kerning: [3],
  ligature: [2, 4],
  magazine: [3, 5],
  measurement: [3, 7],
  newspaper: [4, 6],
  paragraph: [3, 5],
  photography: [3, 6, 8],
  publisher: [4],
  typography: [2, 5, 7]
};

const HYPHEN_PREFIXES = ["inter", "pre", "con", "com", "dis", "sub", "ex", "in", "un", "re"];
const HYPHEN_SUFFIXES = ["tion", "sion", "ment", "ness", "ing", "ly", "ed"];
const DIGRAPHS = new Set(["ch", "sh", "th", "ph", "wh", "gh", "ck", "ng", "qu"]);
const VOWELS = new Set(["a", "e", "i", "o", "u", "y"]);

function isVowel(ch: string): boolean {
  return VOWELS.has(ch);
}

/**
 * Offsets after which a soft hyphen may be inserted. Offsets keep `minSide`
 * characters on both sides; only plain alphabetic words are considered.
 */
function hyphenOffsets(word: string, minSide: number): number[] {
  const lower = word.toLowerCase();
  if (lower.length < 6 || !/^[a-z]+$/.test(lower)) return [];
  const marks = new Set<number>();
  const exception = HYPHEN_EXCEPTIONS[lower];
  if (exception) {
    for (const offset of exception) marks.add(offset);
  } else {
    for (const prefix of HYPHEN_PREFIXES) {
      if (lower.startsWith(prefix)) {
        marks.add(prefix.length);
        break;
      }
    }
    for (const suffix of HYPHEN_SUFFIXES) {
      if (lower.endsWith(suffix)) {
        marks.add(lower.length - suffix.length);
        break;
      }
    }
    // Syllable heuristic: V C V breaks before the consonant, V C+ V before the
    // last consonant of the cluster, and digraphs stay together.
    let index = 0;
    while (index < lower.length) {
      if (!isVowel(lower[index])) {
        index += 1;
        continue;
      }
      let vowelEnd = index + 1;
      while (vowelEnd < lower.length && isVowel(lower[vowelEnd])) vowelEnd += 1;
      let clusterEnd = vowelEnd;
      while (clusterEnd < lower.length && !isVowel(lower[clusterEnd])) clusterEnd += 1;
      if (clusterEnd >= lower.length) break;
      const cluster = clusterEnd - vowelEnd;
      let candidate = -1;
      if (cluster === 1) candidate = vowelEnd;
      else if (cluster === 2) candidate = DIGRAPHS.has(lower.slice(vowelEnd, clusterEnd)) ? vowelEnd : clusterEnd - 1;
      else if (cluster >= 3) candidate = vowelEnd;
      if (candidate > 0) marks.add(candidate);
      index = clusterEnd;
    }
  }
  return [...marks]
    .filter(offset => Number.isInteger(offset) && offset >= minSide && lower.length - offset >= minSide)
    .sort((a, b) => a - b);
}

/** UTF-16 offsets in `word` where a soft hyphen may be inserted. */
export function hyphenPoints(word: string): number[] {
  return hyphenOffsets(word, 3);
}

/* ------------------------------------------------------------------ */
/* Text wrap                                                           */
/* ------------------------------------------------------------------ */

interface Obstacle {
  x: number;
  y: number;
  w: number;
  h: number;
  sides: "both" | "left" | "right";
  invert: boolean;
}

interface Span {
  left: number;
  width: number;
}

function collectObstacles(doc: Document, frame: Frame): Obstacle[] {
  const obstacles: Obstacle[] = [];
  for (const other of doc.frames) {
    if (other.id === frame.id || other.pageId !== frame.pageId || other.hidden) continue;
    const wrap = other.wrap;
    if (!wrap || wrap.mode === "none") continue;
    if (!Number.isFinite(other.x) || !Number.isFinite(other.y) || other.w <= 0 || other.h <= 0) continue;
    const offset = Math.max(0, Number.isFinite(wrap.offset) ? wrap.offset : 0);
    obstacles.push({
      x: other.x - offset,
      y: other.y - offset,
      w: other.w + offset * 2,
      h: other.h + offset * 2,
      sides: wrap.sides ?? "both",
      invert: wrap.mode === "invert" || wrap.invert === true
    });
  }
  return obstacles;
}

/** Usable x spans (frame-relative) for a line band inside one column. */
function bandSpans(box: FrameBox, column: number, lineTop: number, leading: number, minimumWidth: number): Span[] {
  // Obstacles live in page coordinates, so the band is resolved on the page
  // and converted back to frame-relative offsets when it is returned.
  const columnLeft = (Number.isFinite(box.frame.x) ? box.frame.x : 0) + box.contentX + column * (box.colW + box.gutter);
  let spans: Array<{ left: number; right: number }> = [{ left: columnLeft, right: columnLeft + box.colW }];
  const bandTop = (Number.isFinite(box.frame.y) ? box.frame.y : 0) + lineTop;
  const bandBottom = bandTop + leading;
  for (const obstacle of box.obstacles) {
    if (obstacle.w <= 0 || obstacle.h <= 0) continue;
    if (obstacle.y >= bandBottom - EPSILON || obstacle.y + obstacle.h <= bandTop + EPSILON) continue;
    const obstacleLeft = obstacle.x;
    const obstacleRight = obstacle.x + obstacle.w;
    if (obstacle.invert) {
      const inside: Array<{ left: number; right: number }> = [];
      for (const span of spans) {
        const left = Math.max(span.left, obstacleLeft);
        const right = Math.min(span.right, obstacleRight);
        if (right - left > EPSILON) inside.push({ left, right });
      }
      spans = inside;
    } else {
      const next: Array<{ left: number; right: number }> = [];
      for (const span of spans) {
        if (obstacleRight <= span.left + EPSILON || obstacleLeft >= span.right - EPSILON) {
          next.push(span);
          continue;
        }
        if (obstacle.sides !== "right") {
          const right = Math.min(span.right, obstacleLeft);
          if (right - span.left > EPSILON) next.push({ left: span.left, right });
        }
        if (obstacle.sides !== "left") {
          const left = Math.max(span.left, obstacleRight);
          if (span.right - left > EPSILON) next.push({ left, right: span.right });
        }
      }
      spans = next;
    }
    if (spans.length === 0) break;
  }
  return spans
    .map(span => ({ left: span.left - box.frame.x, width: span.right - span.left }))
    .filter(span => span.width >= minimumWidth - EPSILON);
}

function pickSpan(spans: Span[], columnWidth: number): Span | null {
  const preferred = columnWidth * 0.4;
  let best: Span | null = null;
  for (const span of spans) {
    if (span.width < preferred - EPSILON) continue;
    if (!best || span.width > best.width + EPSILON) best = span;
  }
  if (best) return best;
  for (const span of spans) {
    if (!best || span.width > best.width + EPSILON) best = span;
  }
  return best;
}

/* ------------------------------------------------------------------ */
/* Frame geometry and line slots                                       */
/* ------------------------------------------------------------------ */

interface FrameBox {
  frame: Frame;
  contentX: number;
  contentY: number;
  contentBottom: number;
  columns: number;
  colW: number;
  gutter: number;
  lines: ComposedLine[];
  lastY: number;
  lastColumn: number;
  obstacles: Obstacle[];
}

function buildFrameBox(frame: Frame, obstacles: Obstacle[]): FrameBox {
  const inset = frame.inset ?? [0, 0, 0, 0];
  const widths = [frame.w, inset[0], inset[1], inset[2], inset[3]].map(value => (Number.isFinite(value) ? value : 0));
  const height = Number.isFinite(frame.h) ? frame.h : 0;
  const contentX = widths[4];
  const contentY = widths[1];
  const contentW = Math.max(0, widths[0] - widths[2] - widths[4]);
  const contentBottom = height - widths[3];
  const rawColumns = frame.columns ?? 1;
  const columns = Number.isFinite(rawColumns) ? Math.max(1, Math.floor(rawColumns)) : 1;
  const rawGutter = frame.gutter ?? 0;
  const gutter = Number.isFinite(rawGutter) ? Math.max(0, rawGutter) : 0;
  const colW = columns > 1 ? Math.max(0, (contentW - gutter * (columns - 1)) / columns) : contentW;
  return {
    frame,
    contentX,
    contentY,
    contentBottom,
    columns,
    colW,
    gutter,
    lines: [],
    lastY: contentY,
    lastColumn: 0,
    obstacles
  };
}

interface Cursor {
  box: number;
  col: number;
  y: number;
}

interface Slot {
  box: number;
  col: number;
  y: number;
  left: number;
  width: number;
  columnLeft: number;
  columnRight: number;
  wrapped: boolean;
  baseline: number;
  advance: number;
  after: Cursor;
}

/**
 * Find the next usable line band, skipping bands hidden by wrap obstacles and
 * advancing to the next column when the current one is exhausted.
 */
function nextSlot(
  cursor: Cursor,
  boxes: FrameBox[],
  style: ParagraphStyle,
  doc: Document,
  firstLine: boolean
): Slot | null {
  let boxIndex = cursor.box;
  let column = cursor.col;
  let y = cursor.y;
  const leading = style.leading;
  // A band must accept at least one glyph, otherwise 210 pt display type in a
  // 280 pt column would never qualify for a line.
  const threeCharWidth = textWidth(style.font, style.size, "nnn");
  const singleGlyphWidth = textWidth(style.font, style.size, "n");
  const maxIndent = Math.max(0, style.firstLineIndent);
  const grid = Number.isFinite(doc.baselineGrid) ? doc.baselineGrid : 0;
  const gridOffset = Number.isFinite(doc.baselineOffset) ? doc.baselineOffset : 0;
  const metrics = FONT_METRICS[style.font];

  for (let guard = 0; guard < 20_000; guard += 1) {
    if (boxIndex >= boxes.length) return null;
    const box = boxes[boxIndex];
    if (box.colW <= EPSILON || box.contentBottom - box.contentY <= EPSILON) {
      boxIndex += 1;
      column = 0;
      y = boxIndex < boxes.length ? boxes[boxIndex].contentY : 0;
      continue;
    }
    if (y + leading > box.contentBottom + EPSILON) {
      column += 1;
      if (column >= box.columns) {
        boxIndex += 1;
        column = 0;
      }
      y = boxIndex < boxes.length ? boxes[boxIndex].contentY : 0;
      continue;
    }
    const minimumWidth = Math.max(singleGlyphWidth, Math.min(box.colW * 0.5, threeCharWidth));
    const spans = bandSpans(box, column, y, leading, minimumWidth);
    const chosen = pickSpan(spans, box.colW);
    if (!chosen) {
      y += leading;
      continue;
    }
    const indent = firstLine ? Math.min(maxIndent, Math.max(0, chosen.width - minimumWidth)) : 0;
    const width = chosen.width - indent;
    if (width < minimumWidth - EPSILON) {
      y += leading;
      continue;
    }
    const naturalBaseline =
      y + (leading - style.size * (metrics.ascent + metrics.descent)) / 2 + style.size * metrics.ascent;
    let baseline = naturalBaseline;
    if (grid > EPSILON && box.frame.alignBaseline === true) {
      const pageY = Number.isFinite(box.frame.y) ? box.frame.y : 0;
      const steps = (pageY + naturalBaseline - gridOffset) / grid;
      // The small bias keeps exact grid multiples from rounding up a whole
      // extra step because of binary floating point (e.g. 50.4 / 12.6).
      const snapped = Math.ceil(steps - 1e-6) * grid + gridOffset - pageY;
      baseline = Math.max(snapped, y);
    }
    // A snapped baseline below the natural one must push the next line down too,
    // otherwise the following line would overlap this one.
    const advance = leading + Math.max(0, baseline - naturalBaseline);
    const columnLeft = box.contentX + column * (box.colW + box.gutter);
    return {
      box: boxIndex,
      col: column,
      y,
      left: chosen.left + indent,
      width,
      columnLeft,
      columnRight: columnLeft + box.colW,
      wrapped: chosen.width < box.colW - 0.01 || Math.abs(chosen.left - columnLeft) > 0.01,
      baseline,
      advance,
      after: { box: boxIndex, col: column, y: y + advance }
    };
  }
  return null;
}

function placeLine(boxes: FrameBox[], slot: Slot, line: ComposedLine): void {
  const box = boxes[slot.box];
  box.lines.push(line);
  box.lastY = Math.max(box.lastY, slot.y + slot.advance);
  box.lastColumn = Math.max(box.lastColumn, slot.col);
}

/* ------------------------------------------------------------------ */
/* Line assembly                                                       */
/* ------------------------------------------------------------------ */

function opticalHang(ch: string, size: number): number {
  if (ch === "\u201C" || ch === "\u2018" || ch === '"' || ch === "'") return size * 0.55;
  if (ch === "C" || ch === "O" || ch === "G" || ch === "Q") return size * 0.12;
  if (ch === "T" || ch === "W" || ch === "Y" || ch === "V" || ch === "A") return size * 0.06;
  return 0;
}

const TRAILING_PUNCTUATION = "\u201D\u2019\"'.,;:-";

function partWidth(part: LinePart): number {
  return textWidth(part.font, part.size, part.text, part.tracking ?? 0);
}

/**
 * Turn a range of words into a positioned line. Alignment, justification and
 * optical margins are all expressed through part x positions.
 */
function layoutLine(
  metrics: ParagraphMetrics,
  words: Word[],
  start: Break,
  end: Break,
  style: ParagraphStyle,
  slot: Slot,
  paragraphIndex: number,
  styleId: string,
  lastInParagraph: boolean
): ComposedLine {
  const segments = metrics.segments;
  const text = metrics.text;
  interface Piece {
    text: string;
    font: FontId;
    size: number;
    fillId: string;
    tracking: number;
    width: number;
  }
  interface Fragment {
    start: number;
    end: number;
    parts: Piece[];
  }

  const fragments: Fragment[] = [];
  for (let wordIndex = start.word; wordIndex <= end.word; wordIndex += 1) {
    const word = words[wordIndex];
    const from = wordIndex === start.word ? start.offset : 0;
    const to = wordIndex === end.word ? end.offset : word.text.length;
    if (to <= from) continue;
    const fragmentStart = word.start + from;
    const fragmentEnd = word.start + to;
    const parts: Piece[] = [];
    for (const segment of segments) {
      const a = Math.max(fragmentStart, segment.start);
      const b = Math.min(fragmentEnd, segment.end);
      if (b <= a) continue;
      const pieceText = normalizeInline(text.slice(a, b));
      parts.push({
        text: pieceText,
        font: segment.font,
        size: segment.size,
        fillId: segment.fillId,
        tracking: segment.tracking,
        width: rangeWidth(metrics, a, b)
      });
    }
    // Append the soft hyphen to the fragment that ends the line.
    if (fragmentEnd < word.end) {
      const segment = segmentAt(segments, fragmentEnd - 1);
      const hyphenWidth = metrics.hyphen[fragmentEnd];
      const last = parts[parts.length - 1];
      if (last) {
        last.text += "-";
        last.width += hyphenWidth;
      } else {
        parts.push({
          text: "-",
          font: segment.font,
          size: segment.size,
          fillId: segment.fillId,
          tracking: segment.tracking,
          width: hyphenWidth
        });
      }
    }
    fragments.push({ start: fragmentStart, end: fragmentEnd, parts });
  }

  const gaps: number[] = [];
  for (let index = 1; index < fragments.length; index += 1) {
    gaps.push(rangeWidth(metrics, fragments[index - 1].end, fragments[index].start));
  }

  let natural = 0;
  for (const fragment of fragments) {
    for (const part of fragment.parts) natural += part.width;
  }
  for (const gap of gaps) natural += gap;

  const align = style.align === "justify" && lastInParagraph ? "left" : style.align;
  const extra = slot.width - natural;
  let offsetX = 0;
  let gapExtra = 0;
  if (align === "justify") {
    if (gaps.length > 0 && extra > 0) gapExtra = extra / gaps.length;
  } else if (align === "center") {
    offsetX = Math.max(0, extra) / 2;
  } else if (align === "right") {
    offsetX = Math.max(0, extra);
  }

  const parts: LinePart[] = [];
  let x = slot.left + offsetX;
  for (let index = 0; index < fragments.length; index += 1) {
    for (const piece of fragments[index].parts) {
      if (piece.text.trim().length > 0) {
        parts.push({
          text: piece.text,
          font: piece.font,
          size: piece.size,
          fillId: piece.fillId,
          tracking: piece.tracking,
          x
        });
      }
      x += piece.width;
    }
    if (index < fragments.length - 1) x += gaps[index] + gapExtra;
  }

  if (style.opticalMargin && parts.length > 0) {
    const hangLimit = 0.6 * style.size;
    const first = parts[0];
    const leftHang = opticalHang(first.text.charAt(0), style.size);
    if (leftHang > 0) {
      const room = first.x - (slot.columnLeft - hangLimit);
      const shift = clamp(Math.min(leftHang, hangLimit, room), 0, hangLimit);
      if (shift > 0) for (const part of parts) part.x -= shift;
    }
    const last = parts[parts.length - 1];
    // Only hang standalone punctuation. Moving a whole word that happens to end
    // in a period would open a hole before it and break the measure.
    const trailing =
      last.text.trim().length <= 2 && TRAILING_PUNCTUATION.includes(last.text.charAt(last.text.length - 1));
    if (trailing) {
      const lastEnd = last.x + partWidth(last);
      const room = slot.columnRight + hangLimit - lastEnd;
      last.x += clamp(Math.min(0.45 * style.size, hangLimit, room), 0, hangLimit);
    }
  }

  const first = parts[0];
  const last = parts[parts.length - 1];
  const width = first && last ? last.x + partWidth(last) - first.x : 0;
  const line: ComposedLine = {
    baseline: slot.baseline,
    parts,
    width,
    paragraphIndex,
    styleId,
    lastInParagraph
  };
  if (slot.wrapped) line.wrapped = true;
  return line;
}

/* ------------------------------------------------------------------ */
/* Single-line (greedy) composer                                       */
/* ------------------------------------------------------------------ */

interface ParagraphPlacement {
  cursor: Cursor;
  complete: boolean;
  lines: number;
}

function composeGreedy(
  doc: Document,
  style: ParagraphStyle,
  paragraph: Paragraph,
  paragraphIndex: number,
  metrics: ParagraphMetrics,
  words: Word[],
  boxes: FrameBox[],
  startCursor: Cursor
): ParagraphPlacement {
  let cursor = { ...startCursor };
  let word = 0;
  let offset = 0;
  let lineIndex = 0;
  let lines = 0;

  while (word < words.length) {
    const slot = nextSlot(cursor, boxes, style, doc, lineIndex === 0);
    if (!slot) return { cursor, complete: false, lines };
    const start: Break = { word, offset, hyphen: false };
    let bestEnd: Break | null = null;
    let stop = false;
    const limit = words.length - 1;
    for (let index = word; index <= limit && !stop; index += 1) {
      const current = words[index];
      const begin = index === word ? offset : 0;
      const candidates: number[] = [];
      const lastWord = index === words.length - 1;
      const avoidLastHyphen = style.align === "justify" && lastWord;
      if (begin === 0 && style.hyphenate && !avoidLastHyphen) {
        for (const point of hyphenPoints(current.text)) {
          if (point > begin && point < current.text.length) candidates.push(point);
        }
      }
      candidates.push(current.text.length);
      for (const point of candidates) {
        const end: Break = { word: index, offset: point, hyphen: point < current.text.length };
        if (measureLine(metrics, words, start, end) <= slot.width + EPSILON) {
          bestEnd = end;
        } else {
          stop = true;
          break;
        }
      }
    }

    if (!bestEnd) {
      // Nothing fits: try a two-character hyphen break before overflowing the word.
      if (style.hyphenate && offset === 0 && !(style.align === "justify" && word === words.length - 1)) {
        for (const point of hyphenOffsets(words[word].text, 2)) {
          const candidate: Break = { word, offset: point, hyphen: true };
          if (measureLine(metrics, words, start, candidate) <= slot.width + EPSILON) {
            bestEnd = candidate;
          } else {
            break;
          }
        }
      }
      if (!bestEnd) bestEnd = { word, offset: words[word].text.length, hyphen: false };
    }

    const end = bestEnd;
    const lastInParagraph = end.word === words.length - 1 && end.offset >= words[end.word].text.length;
    const line = layoutLine(
      metrics,
      words,
      start,
      end,
      style,
      slot,
      paragraphIndex,
      paragraph.styleId,
      lastInParagraph
    );
    placeLine(boxes, slot, line);
    lines += 1;
    lineIndex += 1;
    cursor = slot.after;
    if (lastInParagraph) return { cursor, complete: true, lines };

    let nextWord = end.word;
    let nextOffset = end.offset;
    if (nextOffset >= words[nextWord].text.length) {
      nextWord += 1;
      nextOffset = 0;
    }
    word = nextWord;
    offset = nextOffset;
  }
  return { cursor, complete: true, lines };
}

/* ------------------------------------------------------------------ */
/* Adobe paragraph composer                                            */
/* ------------------------------------------------------------------ */

function buildBreaks(words: Word[], style: ParagraphStyle): { breaks: Break[]; finalIndex: number } {
  const breaks: Break[] = [];
  for (let index = 0; index < words.length; index += 1) {
    const word = words[index];
    if (style.hyphenate) {
      for (const point of hyphenPoints(word.text)) {
        if (point > 0 && point < word.text.length) breaks.push({ word: index, offset: point, hyphen: true });
      }
    }
    breaks.push({ word: index, offset: word.text.length, hyphen: false });
  }
  return { breaks, finalIndex: breaks.length - 1 };
}

interface DpEntry {
  cost: number;
  prev: number;
}

function reconstructPath(layers: Array<Map<number, DpEntry>>, layer: number, node: number): number[] {
  const path: number[] = [];
  let current = node;
  for (let index = layer; index > 0; index -= 1) {
    const entry = layers[index]?.get(current);
    if (!entry) return [];
    path.push(current);
    current = entry.prev;
  }
  path.reverse();
  return path;
}

function composeAdobe(
  doc: Document,
  style: ParagraphStyle,
  paragraph: Paragraph,
  paragraphIndex: number,
  metrics: ParagraphMetrics,
  words: Word[],
  boxes: FrameBox[],
  startCursor: Cursor
): ParagraphPlacement | null {
  const { breaks, finalIndex } = buildBreaks(words, style);
  const justify = style.align === "justify";
  const layers: Array<Map<number, DpEntry>> = [new Map([[-1, { cost: 0, prev: -1 }]])];
  const slots: Slot[] = [];
  let cursor = { ...startCursor };
  let bestComplete: { layer: number; node: number; cost: number } | null = null;
  let bestPartial: { layer: number; node: number; cost: number } | null = null;
  let transitions = 0;
  let exhausted = false;
  const maxLines = Math.max(1, words.length * 4 + 8);

  for (let line = 0; line < maxLines && !exhausted; line += 1) {
    const previousLayer = layers[line];
    if (!previousLayer || previousLayer.size === 0) break;
    const slot = nextSlot(cursor, boxes, style, doc, line === 0);
    if (!slot) break;
    const layer = new Map<number, DpEntry>();
    for (const [node, entry] of previousLayer) {
      const start: Break = node < 0 ? PARAGRAPH_START : breaks[node];
      for (let nextIndex = Math.max(0, node + 1); nextIndex < breaks.length; nextIndex += 1) {
        const next = breaks[nextIndex];
        if (next.word - start.word >= MAX_WORDS_PER_LINE) break;
        // Never split an already-split word twice; the fragment is too short.
        if (next.hyphen && start.offset > 0 && next.word === start.word) continue;
        transitions += 1;
        if (transitions > MAX_DP_TRANSITIONS) {
          exhausted = true;
          break;
        }
        const natural = measureLine(metrics, words, start, next);
        const slack = slot.width - natural;
        if (slack < -EPSILON && !(justify && -slack <= slot.width * 0.08)) break;
        const isFinal = nextIndex === finalIndex;
        const ratio = Math.max(0, slack) / Math.max(slot.width, EPSILON);
        let demerits: number;
        if (isFinal) {
          demerits = 4 + 8 * ratio * ratio;
          if (node >= 0 && next.word === start.word) demerits += WIDOW_PENALTY;
          if (next.hyphen && justify) demerits += LAST_WORD_HYPHEN_PENALTY;
        } else {
          demerits = 100 * ratio * ratio * ratio;
        }
        if (next.hyphen) demerits += 60;
        if (node >= 0 && breaks[node].hyphen && next.hyphen) demerits += 30;
        if (slack < -EPSILON) {
          demerits += 800 + 2000 * Math.min(1, -slack / Math.max(slot.width, EPSILON));
        }
        const cost = entry.cost + demerits;
        const existing = layer.get(nextIndex);
        if (!existing || cost < existing.cost - 1e-9) layer.set(nextIndex, { cost, prev: node });
        if (isFinal && (!bestComplete || cost < bestComplete.cost - 1e-9)) {
          bestComplete = { layer: line + 1, node: nextIndex, cost };
        }
      }
      if (exhausted) break;
    }
    if (layer.size === 0) break;
    layers.push(layer);
    slots.push(slot);
    for (const [node, entry] of layer) {
      if (
        !bestPartial ||
        node > bestPartial.node ||
        (node === bestPartial.node && entry.cost < bestPartial.cost - 1e-9)
      ) {
        bestPartial = { layer: line + 1, node, cost: entry.cost };
      }
    }
    cursor = slot.after;
  }

  // Hitting the work cap must not look like overset: only replay a partial
  // path when the story genuinely ran out of space.
  const decision = exhausted ? bestComplete : bestComplete ?? bestPartial;
  if (!decision) return null;
  const path = reconstructPath(layers, decision.layer, decision.node);
  if (path.length === 0) return null;

  let resultCursor = { ...startCursor };
  for (let index = 0; index < path.length; index += 1) {
    const slot = slots[index];
    if (!slot) return null;
    const start: Break = index === 0 ? PARAGRAPH_START : breaks[path[index - 1]];
    const end = breaks[path[index]];
    const lastInParagraph = path[index] === finalIndex;
    placeLine(
      boxes,
      slot,
      layoutLine(metrics, words, start, end, style, slot, paragraphIndex, paragraph.styleId, lastInParagraph)
    );
    resultCursor = slot.after;
  }
  return { cursor: resultCursor, complete: path[path.length - 1] === finalIndex, lines: path.length };
}

/* ------------------------------------------------------------------ */
/* Story composition                                                   */
/* ------------------------------------------------------------------ */

type StyleLookup = (styleId: string) => ParagraphStyle;

function applySpaceBefore(cursor: Cursor, boxes: FrameBox[], amount: number, leading: number): void {
  if (amount <= 0 || cursor.box >= boxes.length) return;
  const box = boxes[cursor.box];
  if (cursor.y <= box.contentY + EPSILON) return;
  const target = cursor.y + amount;
  if (target + leading <= box.contentBottom + EPSILON) {
    cursor.y = target;
    return;
  }
  // Space before must not push the first line past the column: move on and
  // suppress the spacing at the top of the new column.
  let column = cursor.col + 1;
  let boxIndex = cursor.box;
  if (column >= box.columns) {
    boxIndex += 1;
    column = 0;
  }
  if (boxIndex >= boxes.length) return;
  cursor.box = boxIndex;
  cursor.col = column;
  cursor.y = boxes[boxIndex].contentY;
}

function applySpaceAfter(cursor: Cursor, boxes: FrameBox[], amount: number): void {
  if (amount <= 0 || cursor.box >= boxes.length) return;
  const box = boxes[cursor.box];
  cursor.y = Math.min(box.contentBottom, cursor.y + amount);
}

function applyVerticalAlign(boxes: FrameBox[]): void {
  let lastBoxIndex = -1;
  for (let index = boxes.length - 1; index >= 0; index -= 1) {
    if (boxes[index].lines.length > 0) {
      lastBoxIndex = index;
      break;
    }
  }
  if (lastBoxIndex < 0) return;
  const box = boxes[lastBoxIndex];
  const align = box.frame.verticalAlign ?? "top";
  if (align === "top") return;
  // Vertical justification only works when the frame's text still lives in its
  // first column; otherwise the first column is full and there is no leftover.
  if (box.lastColumn > 0) return;
  const leftover = Math.max(0, box.contentBottom - box.lastY);
  const shift = align === "center" ? leftover / 2 : leftover;
  if (shift <= 0) return;
  for (const line of box.lines) line.baseline += shift;
}

interface StoryComposition {
  frames: ComposedFrame[];
  overset: boolean;
  lastFrameId: string | null;
  lineCount: number;
  wordCount: number;
}

function composeStory(
  doc: Document,
  story: Story,
  storyFrames: Frame[],
  lookupStyle: StyleLookup,
  charStyles: Map<string, CharacterStyle>
): StoryComposition {
  const boxes = storyFrames.map(frame => buildFrameBox(frame, collectObstacles(doc, frame)));
  let cursor: Cursor = { box: 0, col: 0, y: boxes[0].contentY };
  let overset = false;
  let lineCount = 0;
  let wordCount = 0;

  for (let paragraphIndex = 0; paragraphIndex < story.paragraphs.length; paragraphIndex += 1) {
    const paragraph = story.paragraphs[paragraphIndex];
    const style = lookupStyle(paragraph.styleId);
    const metrics = buildMetrics(paragraph, style, charStyles);
    const words = splitWords(paragraph.text);
    wordCount += words.length;
    applySpaceBefore(cursor, boxes, style.spaceBefore, style.leading);

    let complete = true;
    if (words.length === 0) {
      const slot = nextSlot(cursor, boxes, style, doc, true);
      if (!slot) {
        overset = true;
        break;
      }
      const line: ComposedLine = {
        baseline: slot.baseline,
        parts: [],
        width: 0,
        paragraphIndex,
        styleId: paragraph.styleId,
        lastInParagraph: true
      };
      if (slot.wrapped) line.wrapped = true;
      placeLine(boxes, slot, line);
      lineCount += 1;
      cursor = slot.after;
    } else {
      let placement: ParagraphPlacement | null = null;
      if (style.composer === "adobe") {
        placement = composeAdobe(doc, style, paragraph, paragraphIndex, metrics, words, boxes, cursor);
      }
      if (!placement) {
        placement = composeGreedy(doc, style, paragraph, paragraphIndex, metrics, words, boxes, cursor);
      }
      cursor = placement.cursor;
      lineCount += placement.lines;
      complete = placement.complete;
    }
    if (!complete) {
      overset = true;
      break;
    }
    applySpaceAfter(cursor, boxes, style.spaceAfter);
  }

  // Vertical alignment only applies when the story is fully placed, otherwise
  // the last band is already full.
  if (!overset) applyVerticalAlign(boxes);

  const frames: ComposedFrame[] = boxes.map((box, index) => ({
    frameId: storyFrames[index].id,
    lines: box.lines,
    overset: overset && index === boxes.length - 1
  }));
  return {
    frames,
    overset,
    lastFrameId: storyFrames[storyFrames.length - 1]?.id ?? null,
    lineCount,
    wordCount
  };
}

/* ------------------------------------------------------------------ */
/* Document composition                                                */
/* ------------------------------------------------------------------ */

function storyHasText(story: Story): boolean {
  return story.paragraphs.some(paragraph => paragraph.text.trim().length > 0);
}

export function composeDocument(doc: Document): CompositionResult {
  const frames: Composition = {};
  const flows: StoryFlowInfo[] = [];
  const issues: PreflightIssue[] = [];
  const stats: CompositionStats = { characters: 0, paragraphs: 0, lines: 0 };

  const storyById = new Map<string, Story>();
  for (const story of doc.stories) storyById.set(story.id, story);
  const parentPageIds = new Set(doc.parentPages.map(page => page.id));
  const order = new Map<string, number>();
  doc.frames.forEach((frame, index) => order.set(frame.id, index));

  const styles = new Map<string, ParagraphStyle>();
  const lookupStyle: StyleLookup = styleId => {
    let style = styles.get(styleId);
    if (!style) {
      style = normalizeStyle(doc.paragraphStyles.find(item => item.id === styleId));
      styles.set(styleId, style);
    }
    return style;
  };
  const charStyles = new Map<string, CharacterStyle>();
  for (const style of doc.characterStyles) charStyles.set(style.id, style);

  // Group text frames by story, then thread order and finally frame order.
  const groups = new Map<string, Frame[]>();
  for (const frame of doc.frames) {
    if (frame.kind !== "text" || !frame.storyId) continue;
    if (parentPageIds.has(frame.pageId)) continue;
    if (!storyById.has(frame.storyId)) continue;
    const list = groups.get(frame.storyId);
    if (list) list.push(frame);
    else groups.set(frame.storyId, [frame]);
  }
  for (const list of groups.values()) {
    list.sort((a, b) => (a.threadIndex ?? 0) - (b.threadIndex ?? 0) || (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
  }

  for (const frame of doc.frames) {
    if (frame.kind !== "text" || parentPageIds.has(frame.pageId)) continue;
    const story = frame.storyId ? storyById.get(frame.storyId) : undefined;
    if (!story || !storyHasText(story)) {
      issues.push({ severity: "warning", message: "Empty text frame", frameId: frame.id });
    }
  }

  for (const [storyId, storyFrames] of groups) {
    const story = storyById.get(storyId);
    if (!story) continue;
    const composed = composeStory(doc, story, storyFrames, lookupStyle, charStyles);
    for (const item of composed.frames) frames[item.frameId] = item;
    flows.push({
      storyId,
      frameIds: composed.frames.map(item => item.frameId),
      lineCount: composed.lineCount,
      wordCount: composed.wordCount,
      overset: composed.overset
    });
    if (composed.overset) {
      issues.push({ severity: "error", message: "Text overset", frameId: composed.lastFrameId ?? undefined });
    }
    for (const paragraph of story.paragraphs) stats.characters += paragraph.text.length;
    stats.paragraphs += story.paragraphs.length;
    stats.lines += composed.lineCount;
  }

  return { frames, flows, issues, stats };
}
