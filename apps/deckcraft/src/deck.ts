import { LAYOUT_BY_ID, TEXT_DEFAULTS } from "./layouts";
import { themeById } from "./themes";
import type {
  ChartSpec,
  Deck,
  DeckSize,
  Fill,
  GradientFill,
  LayoutId,
  PlaceholderKind,
  Shadow,
  ShapeKind,
  Slide,
  SlideComment,
  SlideElement,
  Stroke,
  TableSpec,
  TextSpec,
  ThemeId
} from "./types";

/* ------------------------------------------------------------------ id 与默认值 */

let idCounter = 0;

export function uid(prefix = "el"): string {
  idCounter += 1;
  return `${prefix}_${idCounter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export const DEFAULT_SIZE: DeckSize = { w: 1600, h: 900 };

export function solidFill(color: string, transparency = 0): Fill {
  return { kind: "solid", color, transparency };
}

export function themeFill(themeSlot: number, transparency = 0): Fill {
  return { kind: "theme", color: "", themeSlot, transparency };
}

export function gradientFill(gradient: GradientFill, transparency = 0): Fill {
  return { kind: "gradient", color: "", gradient, transparency };
}

export function noFill(): Fill {
  return { kind: "none", color: "#ffffff", transparency: 0 };
}

export function noStroke(): Stroke {
  return { kind: "none", color: "#1f1f1f", width: 1, dash: "solid", transparency: 0 };
}

export function solidStroke(color: string, width = 2, dash: Stroke["dash"] = "solid", transparency = 0): Stroke {
  return { kind: "solid", color, width, dash, transparency };
}

export function noShadow(): Shadow {
  return { enabled: false, color: "#000000", blur: 18, offsetX: 0, offsetY: 6 };
}

export function softShadow(): Shadow {
  return { enabled: true, color: "rgba(15, 23, 42, 0.28)", blur: 18, offsetX: 0, offsetY: 6 };
}

export function textSpec(overrides: Partial<TextSpec> = {}): TextSpec {
  return { ...TEXT_DEFAULTS, ...overrides };
}

/* ------------------------------------------------------------------ 元素工厂 */

export interface ElementInit {
  name?: string;
  placeholder?: PlaceholderKind;
  fill?: Fill;
  stroke?: Stroke;
  shadow?: Shadow;
  text?: Partial<TextSpec>;
  animation?: SlideElement["animation"];
}

export function createTextElement(
  x: number,
  y: number,
  w: number,
  h: number,
  content: string,
  init: ElementInit = {}
): SlideElement {
  return {
    id: uid("text"),
    kind: "text",
    x,
    y,
    w,
    h,
    rotation: 0,
    fill: init.fill ?? noFill(),
    stroke: init.stroke ?? noStroke(),
    shadow: init.shadow ?? noShadow(),
    text: textSpec({ ...init.text, content }),
    name: init.name ?? "Text Box",
    placeholder: init.placeholder,
    animation: init.animation,
    locked: false
  };
}

export function createShapeElement(
  shape: ShapeKind,
  x: number,
  y: number,
  w: number,
  h: number,
  init: ElementInit = {}
): SlideElement {
  return {
    id: uid("shape"),
    kind: "shape",
    shape,
    x,
    y,
    w,
    h,
    rotation: 0,
    fill: init.fill ?? themeFill(1),
    stroke: init.stroke ?? noStroke(),
    shadow: init.shadow ?? softShadow(),
    text: init.text ? textSpec(init.text) : undefined,
    name: init.name ?? "Shape",
    placeholder: init.placeholder,
    animation: init.animation,
    locked: false
  };
}

export function createImageElement(
  x: number,
  y: number,
  w: number,
  h: number,
  src = "",
  init: ElementInit = {}
): SlideElement {
  return {
    id: uid("image"),
    kind: "image",
    shape: "rect",
    x,
    y,
    w,
    h,
    rotation: 0,
    fill: { kind: "solid", color: "#e9edf2", transparency: 0 },
    stroke: init.stroke ?? noStroke(),
    shadow: init.shadow ?? noShadow(),
    src,
    name: init.name ?? "Picture",
    placeholder: init.placeholder ?? "picture",
    animation: init.animation,
    locked: false
  };
}

export function createInkElement(
  points: Array<{ x: number; y: number }>,
  color: string,
  width: number,
  opacity: number
): SlideElement {
  const xs = points.map(point => point.x);
  const ys = points.map(point => point.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const maxX = Math.max(...xs);
  const maxY = Math.max(...ys);
  return {
    id: uid("ink"),
    kind: "ink",
    x: minX,
    y: minY,
    w: Math.max(1, maxX - minX),
    h: Math.max(1, maxY - minY),
    rotation: 0,
    fill: noFill(),
    stroke: noStroke(),
    shadow: noShadow(),
    ink: { points: points.map(point => ({ ...point })), color, width, opacity },
    name: "Ink",
    locked: false
  };
}

export function createChartElement(x: number, y: number, w: number, h: number, chart: ChartSpec): SlideElement {
  return {
    id: uid("chart"),
    kind: "chart",
    x,
    y,
    w,
    h,
    rotation: 0,
    fill: noFill(),
    stroke: noStroke(),
    shadow: noShadow(),
    chart,
    name: "Chart",
    locked: false
  };
}

export function createTableElement(x: number, y: number, w: number, h: number, table: TableSpec): SlideElement {
  return {
    id: uid("table"),
    kind: "table",
    x,
    y,
    w,
    h,
    rotation: 0,
    fill: noFill(),
    stroke: noStroke(),
    shadow: noShadow(),
    table,
    name: "Table",
    locked: false
  };
}

/* ------------------------------------------------------------------ 幻灯片 */

export function createSlide(
  layoutId: LayoutId,
  _themeId: ThemeId,
  size: DeckSize = DEFAULT_SIZE,
  section = "Default Section"
): Slide {
  const layout = LAYOUT_BY_ID[layoutId] ?? LAYOUT_BY_ID["titleContent"];
  const elements: SlideElement[] = layout.elements.map(spec => {
    const x = Math.round(spec.x * size.w);
    const y = Math.round(spec.y * size.h);
    const w = Math.round(spec.w * size.w);
    const h = Math.round(spec.h * size.h);
    if (spec.kind === "image") {
      return createImageElement(x, y, w, h, "", { name: spec.name, placeholder: spec.placeholder });
    }
    return createTextElement(x, y, w, h, "", {
      name: spec.name,
      placeholder: spec.placeholder,
      text: { ...spec.text }
    });
  });
  return {
    id: uid("slide"),
    layout: layoutId,
    section,
    background: { kind: "theme" },
    elements,
    notes: "",
    transition: "none",
    transitionDuration: 0.7,
    hidden: false,
    comments: []
  };
}

export function cloneElement(element: SlideElement): SlideElement {
  return {
    ...element,
    id: uid(element.kind),
    fill: { ...element.fill, gradient: element.fill.gradient ? cloneGradient(element.fill.gradient) : undefined },
    stroke: { ...element.stroke },
    shadow: { ...element.shadow },
    text: element.text ? { ...element.text } : undefined,
    chart: element.chart ? cloneChart(element.chart) : undefined,
    table: element.table ? cloneTable(element.table) : undefined,
    animation: element.animation ? { ...element.animation } : undefined
  };
}

export function cloneSlide(slide: Slide): Slide {
  return {
    ...slide,
    id: uid("slide"),
    background:
      slide.background.kind === "gradient"
        ? { kind: "gradient", gradient: cloneGradient(slide.background.gradient) }
        : { ...slide.background },
    elements: slide.elements.map(cloneElement),
    comments: slide.comments.map(comment => ({ ...comment, id: uid("comment") }))
  };
}

function cloneGradient(gradient: GradientFill): GradientFill {
  return { angle: gradient.angle, stops: gradient.stops.map(stop => ({ ...stop })) };
}

function cloneChart(chart: ChartSpec): ChartSpec {
  return {
    ...chart,
    categories: [...chart.categories],
    series: chart.series.map(series => ({ ...series, values: [...series.values] }))
  };
}

function cloneTable(table: TableSpec): TableSpec {
  return { ...table, columns: [...table.columns], rows: table.rows.map(row => [...row]) };
}

export function moveSlide(deck: Deck, from: number, to: number): void {
  if (from === to || from < 0 || to < 0 || from >= deck.slides.length) return;
  const [slide] = deck.slides.splice(from, 1);
  deck.slides.splice(Math.min(to, deck.slides.length), 0, slide);
}

export function duplicateSlide(deck: Deck, index: number): Slide {
  const copy = cloneSlide(deck.slides[index]);
  deck.slides.splice(index + 1, 0, copy);
  return copy;
}

export function findSlide(deck: Deck, slideId: string): Slide | undefined {
  return deck.slides.find(slide => slide.id === slideId);
}

export function slideTitle(slide: Slide, index: number): string {
  const titleElement = slide.elements.find(element => element.placeholder === "title" && element.text?.content.trim());
  const anyText = slide.elements.find(element => element.text?.content.trim());
  const raw = titleElement?.text?.content ?? anyText?.text?.content ?? "";
  const firstLine = raw.split("\n")[0].trim();
  return firstLine || `Slide ${index + 1}`;
}

export function sectionNames(deck: Deck): string[] {
  const names: string[] = [];
  for (const slide of deck.slides) {
    if (!names.includes(slide.section)) names.push(slide.section);
  }
  return names;
}

export function slideHasAnimation(slide: Slide): boolean {
  return slide.elements.some(element => element.animation);
}

export function outlineText(deck: Deck): string {
  const lines: string[] = [deck.title, ""];
  let section = "";
  deck.slides.forEach((slide, index) => {
    if (slide.section !== section) {
      section = slide.section;
      if (section) lines.push(`# ${section}`, "");
    }
    lines.push(`${index + 1}. ${slideTitle(slide, index)}`);
    const body = slide.elements.find(element => element.placeholder === "body" && element.text?.content.trim());
    if (body?.text) {
      for (const line of body.text.content.split("\n")) {
        if (line.trim()) lines.push(`    - ${line.trim()}`);
      }
    }
    if (slide.notes.trim()) lines.push(`    Notes: ${slide.notes.trim().split("\n")[0]}`);
    lines.push("");
  });
  return lines.join("\n");
}

/* ------------------------------------------------------------------ 序列化 */

export interface DeckFile {
  app: "deckcraft";
  version: 1;
  savedAt: string;
  deck: Deck;
}

export function serializeDeck(deck: Deck): string {
  const file: DeckFile = { app: "deckcraft", version: 1, savedAt: new Date().toISOString(), deck };
  return JSON.stringify(file, null, 2);
}

export function parseDeck(source: string): Deck | null {
  try {
    const data: unknown = JSON.parse(source);
    if (!data || typeof data !== "object") return null;
    const record = data as Record<string, unknown>;
    const deckRecord = ("deck" in record ? record.deck : record) as Deck | undefined;
    if (!deckRecord || !Array.isArray(deckRecord.slides) || deckRecord.slides.length === 0) return null;
    return normalizeDeck(deckRecord);
  } catch {
    return null;
  }
}

function normalizeDeck(deck: Deck): Deck {
  const size = deck.size && deck.size.w > 0 ? deck.size : DEFAULT_SIZE;
  const slides = deck.slides.map(slide => ({
    ...slide,
    id: slide.id || uid("slide"),
    layout: slide.layout ?? "blank",
    section: slide.section || "Default Section",
    background: slide.background ?? { kind: "theme" },
    elements: (slide.elements ?? []).map(element => ({
      ...element,
      id: element.id || uid(element.kind ?? "el"),
      rotation: element.rotation ?? 0,
      fill: element.fill ?? noFill(),
      stroke: element.stroke ?? noStroke(),
      shadow: element.shadow ?? noShadow(),
      locked: Boolean(element.locked),
      name: element.name || "Element"
    })),
    notes: slide.notes ?? "",
    transition: slide.transition ?? "none",
    transitionDuration: slide.transitionDuration ?? 0.7,
    hidden: Boolean(slide.hidden),
    comments: slide.comments ?? []
  }));
  return {
    title: deck.title || "Untitled Presentation",
    themeId: deck.themeId ?? "northern",
    size,
    slides
  };
}

/* ------------------------------------------------------------------ 示例 deck */

function note(...lines: string[]): string {
  return lines.join("\n");
}

export function createDemoDeck(themeId: ThemeId = "northern"): Deck {
  const W = 1600;
  const H = 900;
  const theme = themeById(themeId);

  const slides: Slide[] = [];

  /* 1 · 封面 */
  {
    const slide = createSlide("titleSlide", themeId, { w: W, h: H }, "Introduction");
    const [titleEl, subtitleEl] = slide.elements;
    if (titleEl?.text) {
      titleEl.text.content = "Northern Lights";
      titleEl.text.fontSize = 46;
      titleEl.text.align = "center";
      titleEl.text.valign = "middle";
      titleEl.x = Math.round(W * 0.08);
      titleEl.y = Math.round(H * 0.27);
      titleEl.w = Math.round(W * 0.84);
      titleEl.h = Math.round(H * 0.16);
    }
    if (subtitleEl?.text) {
      subtitleEl.text.content =
        "A short tour of the aurora — where it comes from, when to look, and how to photograph it.";
      subtitleEl.text.fontSize = 17;
      subtitleEl.text.align = "center";
      subtitleEl.text.valign = "top";
      subtitleEl.text.lineHeight = 1.5;
      subtitleEl.x = Math.round(W * 0.18);
      subtitleEl.y = Math.round(H * 0.46);
      subtitleEl.w = Math.round(W * 0.64);
      subtitleEl.h = Math.round(H * 0.1);
    }
    slide.elements.push(
      createShapeElement(
        "rect",
        Math.round(W * 0.05),
        Math.round(H * 0.88),
        Math.round(W * 0.9),
        Math.round(H * 0.022),
        {
          name: "Aurora bar",
          fill: gradientFill({
            angle: 0,
            stops: [
              { color: theme.accents[0], position: 0 },
              { color: theme.accents[2], position: 52 },
              { color: theme.accents[1], position: 100 }
            ]
          }),
          shadow: noShadow()
        }
      )
    );
    slide.notes = note(
      "Welcome. This deck is a short tour of the northern lights: the physics, when to go, and how to shoot them.",
      "Press F5 to present, or Shift+F5 to start from this slide. The deck is fully editable — try the ribbon."
    );
    slide.transition = "fade";
    slides.push(slide);
  }

  /* 2 · 概览 */
  {
    const slide = createSlide("titleContent", themeId, { w: W, h: H }, "Introduction");
    const [titleEl, bodyEl] = slide.elements;
    if (titleEl?.text) titleEl.text.content = "What we'll cover";
    if (bodyEl?.text) {
      bodyEl.text.content = [
        "The science: solar wind meets the magnetosphere",
        "Where and when to see it",
        "High latitudes, dark skies, long winter nights",
        "Apps, indices and space-weather forecasts",
        "Photographing the aurora",
        "Safety and etiquette in the field"
      ].join("\n");
      bodyEl.text.fontSize = 22;
      bodyEl.text.lineHeight = 1.9;
      bodyEl.text.spaceAfter = 4;
    }
    slide.notes = note(
      "Six quick stops. The science first, then the practical bits: where to stand, what to check, and how to expose.",
      "Ask the room who has seen the aurora before — it changes how much time to spend on the basics."
    );
    slide.transition = "push";
    slides.push(slide);
  }

  /* 3 · 章节页 */
  {
    const slide = createSlide("sectionHeader", themeId, { w: W, h: H }, "Science");
    slide.background = { kind: "solid", color: "#132437" };
    const [titleEl, subtitleEl] = slide.elements;
    if (titleEl?.text) {
      titleEl.text.content = "The Science";
      titleEl.text.color = "#ffffff";
      titleEl.text.fontSize = 50;
      titleEl.text.valign = "bottom";
      titleEl.y = Math.round(H * 0.34);
      titleEl.h = Math.round(H * 0.16);
    }
    if (subtitleEl?.text) {
      subtitleEl.text.content = "Charged particles, magnetic fields and glowing gases.";
      subtitleEl.text.color = "#9fb3c8";
      subtitleEl.text.fontSize = 19;
      subtitleEl.y = Math.round(H * 0.53);
    }
    slide.notes = note(
      "Part one: why the sky lights up. Keep this light — one sentence on the solar wind, one on the magnetosphere."
    );
    slide.transition = "wipe";
    slides.push(slide);
  }

  /* 4 · 过程图 */
  {
    const slide = createSlide("titleOnly", themeId, { w: W, h: H }, "Science");
    const [titleEl] = slide.elements;
    if (titleEl?.text) {
      titleEl.text.content = "From the Sun to your sky";
      titleEl.text.fontSize = 58;
      titleEl.x = Math.round(W * 0.07);
      titleEl.y = Math.round(H * 0.07);
      titleEl.w = Math.round(W * 0.86);
      titleEl.h = Math.round(H * 0.14);
    }
    const boxY = Math.round(H * 0.4);
    const boxW = Math.round(W * 0.178);
    const boxH = Math.round(H * 0.22);
    const labels: Array<[string, number, number]> = [
      ["Solar wind", 0, 0.072],
      ["Magnetosphere", 1, 0.317],
      ["Particles collide", 2, 0.562]
    ];
    for (const [label, slot, x] of labels) {
      slide.elements.push(
        createShapeElement("roundedRect", Math.round(W * x), boxY, boxW, boxH, {
          name: label,
          fill: themeFill(slot),
          text: {
            content: label,
            fontSize: 20,
            bold: true,
            color: "#ffffff",
            align: "center",
            valign: "middle",
            lineHeight: 1.2
          },
          animation: {
            name: label === "Solar wind" ? "Fade" : label === "Magnetosphere" ? "Fly In" : "Zoom",
            category: "entrance",
            icon: "fade",
            duration: 0.5,
            delay: 0
          }
        })
      );
    }
    slide.elements.push(
      createShapeElement(
        "star5",
        Math.round(W * 0.792),
        Math.round(H * 0.385),
        Math.round(W * 0.16),
        Math.round(H * 0.245),
        {
          name: "Light",
          fill: themeFill(3),
          text: {
            content: "Light!",
            fontSize: 20,
            bold: true,
            color: "#ffffff",
            align: "center",
            valign: "middle",
            lineHeight: 1.1
          },
          animation: { name: "Zoom", category: "entrance", icon: "zoom", duration: 0.5, delay: 0 }
        }
      )
    );
    const arrowY = Math.round(H * 0.487);
    for (const x of [0.256, 0.501, 0.746]) {
      slide.elements.push(
        createShapeElement("arrowRight", Math.round(W * x), arrowY, Math.round(W * 0.055), Math.round(H * 0.05), {
          name: "Arrow",
          fill: solidFill("#1b2a41"),
          shadow: noShadow()
        })
      );
    }
    slide.elements.push(
      createTextElement(
        Math.round(W * 0.12),
        Math.round(H * 0.72),
        Math.round(W * 0.76),
        Math.round(H * 0.11),
        "Oxygen glows green and red; nitrogen adds blue and purple fringes.",
        {
          name: "Caption",
          text: { fontSize: 24, italic: true, align: "center", valign: "middle", lineHeight: 1.3 },
          animation: { name: "Wipe", category: "entrance", icon: "wipe", duration: 0.6, delay: 0 }
        }
      )
    );
    slide.notes = note(
      "Solar wind hits the magnetosphere, particles get funnelled toward the poles and collide with oxygen and nitrogen.",
      "Green is the most common colour; red appears higher up; purple fringes show up in strong storms."
    );
    slide.transition = "morph";
    slides.push(slide);
  }

  /* 5 · 图表 */
  {
    const slide = createSlide("titleOnly", themeId, { w: W, h: H }, "Science");
    const [titleEl] = slide.elements;
    if (titleEl?.text) {
      titleEl.text.content = "Best months to look (clear nights)";
      titleEl.text.fontSize = 50;
      titleEl.x = Math.round(W * 0.07);
      titleEl.y = Math.round(H * 0.06);
      titleEl.w = Math.round(W * 0.86);
      titleEl.h = Math.round(H * 0.13);
    }
    slide.elements.push(
      createChartElement(Math.round(W * 0.1), Math.round(H * 0.235), Math.round(W * 0.8), Math.round(H * 0.66), {
        type: "column",
        title: "Average clear, dark nights per month",
        categories: ["Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar"],
        series: [
          { name: "Tromsø", color: "", themeSlot: 1, values: [6, 8, 7, 6, 7, 9, 11] },
          { name: "Fairbanks", color: "", themeSlot: 0, values: [9, 10, 8, 9, 11, 12, 13] },
          { name: "Yellowknife", color: "", themeSlot: 3, values: [8, 11, 9, 10, 12, 13, 14] }
        ],
        legend: true,
        gridlines: true,
        min: 0,
        max: 15
      })
    );
    slide.notes = note(
      "Statistically, late winter is the best window: long nights, clearer skies, and strong solar activity around the equinoxes."
    );
    slide.transition = "fade";
    slides.push(slide);
  }

  /* 6 · 表格 */
  {
    const slide = createSlide("titleOnly", themeId, { w: W, h: H }, "Fieldwork");
    const [titleEl] = slide.elements;
    if (titleEl?.text) {
      titleEl.text.content = "Camera settings that work";
      titleEl.text.fontSize = 50;
      titleEl.x = Math.round(W * 0.07);
      titleEl.y = Math.round(H * 0.06);
      titleEl.w = Math.round(W * 0.86);
      titleEl.h = Math.round(H * 0.13);
    }
    slide.elements.push(
      createTableElement(Math.round(W * 0.12), Math.round(H * 0.25), Math.round(W * 0.76), Math.round(H * 0.44), {
        columns: ["Condition", "Shutter", "Aperture", "ISO"],
        rows: [
          ["Bright moonlight", "8–15 s", "f/8–11", "200"],
          ["Standard aurora", "8–12 s", "f/4–5.6", "400–1600"],
          ["Aurora storm", "2–5 s", "f/2.8", "1600–3200"],
          ["Faint glow", "10–20 s", "f/2.8", "3200"]
        ],
        headerFill: "",
        headerText: "#ffffff",
        banded: true
      })
    );
    slide.elements.push(
      createTextElement(
        Math.round(W * 0.12),
        Math.round(H * 0.73),
        Math.round(W * 0.76),
        Math.round(H * 0.1),
        "Adjust to taste — protect the highlights and keep the stars round.",
        { name: "Caption", text: { fontSize: 16, subdued: true, italic: true, lineHeight: 1.3 } }
      )
    );
    slide.notes = note(
      "Start wide open, ISO 1600, 5 seconds, and adjust from there. The moon is a light source: expose for it, not the aurora."
    );
    slide.transition = "cover";
    slides.push(slide);
  }

  /* 7 · 清单 */
  {
    const slide = createSlide("titleOnly", themeId, { w: W, h: H }, "Fieldwork");
    const [titleEl] = slide.elements;
    if (titleEl?.text) {
      titleEl.text.content = "Field checklist";
      titleEl.text.fontSize = 50;
      titleEl.x = Math.round(W * 0.07);
      titleEl.y = Math.round(H * 0.06);
      titleEl.w = Math.round(W * 0.86);
      titleEl.h = Math.round(H * 0.13);
    }
    slide.elements.push(
      createTextElement(
        Math.round(W * 0.09),
        Math.round(H * 0.24),
        Math.round(W * 0.3),
        Math.round(H * 0.07),
        "Bring",
        {
          name: "Heading Left",
          text: { fontSize: 24, bold: true, lineHeight: 1.2, valign: "bottom" }
        }
      ),
      createTextElement(
        Math.round(W * 0.09),
        Math.round(H * 0.33),
        Math.round(W * 0.36),
        Math.round(H * 0.5),
        [
          "Tripod and spare batteries",
          "Red headlamp and a thermos",
          "Warm layers, hat and gloves",
          "Memory cards and a power bank"
        ].join("\n"),
        { name: "List Left", text: { fontSize: 20, lineHeight: 1.75, bullets: true, spaceAfter: 6 } }
      ),
      createTextElement(
        Math.round(W * 0.55),
        Math.round(H * 0.24),
        Math.round(W * 0.3),
        Math.round(H * 0.07),
        "Remember",
        {
          name: "Heading Right",
          text: { fontSize: 24, bold: true, lineHeight: 1.2, valign: "bottom" }
        }
      ),
      createTextElement(
        Math.round(W * 0.55),
        Math.round(H * 0.33),
        Math.round(W * 0.36),
        Math.round(H * 0.5),
        [
          "Check the forecast and cloud cover",
          "Let your eyes adapt for 20 minutes",
          "Keep the red light on after dark",
          "Leave no trace"
        ].join("\n"),
        { name: "List Right", text: { fontSize: 20, lineHeight: 1.75, bullets: true, spaceAfter: 6 } }
      )
    );
    slide.notes = note(
      "A short field checklist. The red headlamp matters more than people expect — white light ruins dark adaptation for minutes."
    );
    slide.transition = "split";
    slides.push(slide);
  }

  /* 8 · 结尾 */
  {
    const slide = createSlide("titleOnly", themeId, { w: W, h: H }, "Closing");
    const [titleEl] = slide.elements;
    if (titleEl?.text) {
      titleEl.text.content = "Clear skies!";
      titleEl.text.fontSize = 52;
      titleEl.text.align = "center";
      titleEl.text.valign = "middle";
      titleEl.x = Math.round(W * 0.1);
      titleEl.y = Math.round(H * 0.34);
      titleEl.w = Math.round(W * 0.8);
      titleEl.h = Math.round(H * 0.16);
    }
    slide.elements.push(
      createTextElement(
        Math.round(W * 0.2),
        Math.round(H * 0.52),
        Math.round(W * 0.6),
        Math.round(H * 0.08),
        "Made with DeckCraft — free and open source",
        { name: "Footer", text: { fontSize: 16, align: "center", subdued: true, lineHeight: 1.3 } }
      ),
      createShapeElement(
        "moon",
        Math.round(W * 0.79),
        Math.round(H * 0.13),
        Math.round(W * 0.1),
        Math.round(H * 0.14),
        {
          name: "Moon",
          fill: solidFill("#f2c14e"),
          shadow: {
            enabled: true,
            color: "rgba(242, 193, 78, 0.35)",
            blur: 45,
            offsetX: 0,
            offsetY: 0
          }
        }
      ),
      createShapeElement(
        "star4",
        Math.round(W * 0.14),
        Math.round(H * 0.18),
        Math.round(W * 0.03),
        Math.round(H * 0.05),
        {
          name: "Star",
          fill: solidFill("#a9c1e0"),
          shadow: noShadow()
        }
      ),
      createShapeElement(
        "star4",
        Math.round(W * 0.68),
        Math.round(H * 0.24),
        Math.round(W * 0.022),
        Math.round(H * 0.038),
        {
          name: "Star",
          fill: solidFill("#a9c1e0"),
          shadow: noShadow()
        }
      )
    );
    slide.notes = note("Thanks for coming. Questions — and if you get a clear night, go outside.");
    slide.transition = "fade";
    slides.push(slide);
  }

  return {
    title: "Northern Lights",
    themeId,
    size: { w: W, h: H },
    slides
  };
}

/* ------------------------------------------------------------------ 主题切换 */

/**
 * 切换主题只需要改 themeId：元素的填充 / 文字颜色在渲染时按主题槽位解析，
 * 字体留空时也会跟随主题，所以旧幻灯片会自动换上新配色。
 */
export function applyTheme(deck: Deck, themeId: ThemeId): void {
  deck.themeId = themeId;
}

export function setDeckSize(deck: Deck, w: number, h: number): void {
  if (w === deck.size.w && h === deck.size.h) return;
  const scaleX = w / deck.size.w;
  const scaleY = h / deck.size.h;
  for (const slide of deck.slides) {
    for (const element of slide.elements) {
      element.x = Math.round(element.x * scaleX);
      element.y = Math.round(element.y * scaleY);
      element.w = Math.round(element.w * scaleX);
      element.h = Math.round(element.h * scaleY);
    }
  }
  deck.size = { w, h };
}

export function addComment(slide: Slide, text: string, author = "You"): SlideComment {
  const comment: SlideComment = {
    id: uid("comment"),
    author,
    text,
    time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  };
  slide.comments.push(comment);
  return comment;
}

export { themeById };
