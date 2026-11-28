import { mm } from "./color";
import type {
  ArtId,
  CharacterStyle,
  Document,
  Frame,
  Layer,
  Page,
  Paragraph,
  ParagraphStyle,
  ParentPage,
  Story,
  Swatch
} from "./types";

export const PAGE_WIDTH = 595.28;
export const PAGE_HEIGHT = 841.89;
export const MARGIN = 56;
export const TEXT_WIDTH = PAGE_WIDTH - MARGIN * 2;

let idCounter = 0;

export function newId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${idCounter.toString(36)}`;
}

export function slugId(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/* ------------------------------------------------------------------ */
/* Swatches, styles, layers                                            */
/* ------------------------------------------------------------------ */

function swatch(id: string, name: string, cmyk: Swatch["cmyk"], kind: Swatch["kind"] = "process"): Swatch {
  return { id, name, cmyk, kind };
}

const SWATCHES: Swatch[] = [
  swatch("sw-none", "[None]", { c: 0, m: 0, y: 0, k: 0 }, "none"),
  swatch("sw-paper", "[Paper]", { c: 0, m: 0, y: 0, k: 0 }, "paper"),
  swatch("sw-registration", "[Registration]", { c: 100, m: 100, y: 100, k: 100 }, "registration"),
  swatch("sw-black", "Black", { c: 0, m: 0, y: 0, k: 100 }),
  swatch("sw-plum", "Plum", { c: 60, m: 85, y: 35, k: 50 }, "spot"),
  swatch("sw-terracotta", "Terracotta", { c: 8, m: 65, y: 70, k: 12 }),
  swatch("sw-sand", "Sand", { c: 5, m: 12, y: 22, k: 0 }),
  swatch("sw-ink", "Ink Blue", { c: 100, m: 60, y: 10, k: 30 }),
  swatch("sw-warmgray", "Warm Grey", { c: 0, m: 4, y: 8, k: 30 }),
  swatch("sw-sunset", "Sunset", { c: 0, m: 52, y: 88, k: 0 })
];

function pStyle(
  id: string,
  name: string,
  patch: Partial<ParagraphStyle> & Pick<ParagraphStyle, "font" | "size" | "leading">
): ParagraphStyle {
  return {
    id,
    name,
    tracking: 0,
    fillId: "sw-black",
    align: "left",
    spaceBefore: 0,
    spaceAfter: 0,
    firstLineIndent: 0,
    hyphenate: false,
    composer: "adobe",
    opticalMargin: false,
    keepWithNext: false,
    ruleBelow: false,
    ...patch
  };
}

const PARAGRAPH_STYLES: ParagraphStyle[] = [
  pStyle("style-basic", "[Basic Paragraph]", { font: "Times-Roman", size: 11, leading: 13.2 }),
  pStyle("style-headline", "Headline", {
    font: "Times-Bold",
    size: 43,
    leading: 45,
    tracking: -12,
    fillId: "sw-plum",
    opticalMargin: true
  }),
  pStyle("style-deck", "Deck", {
    font: "Times-Italic",
    size: 15,
    leading: 21,
    fillId: "sw-ink",
    opticalMargin: true
  }),
  pStyle("style-kicker", "Kicker", {
    font: "Helvetica-Bold",
    size: 8,
    leading: 10,
    tracking: 150,
    fillId: "sw-terracotta",
    spaceAfter: 8
  }),
  pStyle("style-body", "Body", {
    font: "Times-Roman",
    size: 10.2,
    leading: 12.6,
    align: "justify",
    hyphenate: true,
    composer: "adobe",
    opticalMargin: true,
    firstLineIndent: 11,
    spaceBefore: 0
  }),
  pStyle("style-caption", "Caption", {
    font: "Helvetica",
    size: 7.5,
    leading: 9.5,
    tracking: 30,
    fillId: "sw-warmgray"
  }),
  pStyle("style-pullquote", "Pull Quote", {
    font: "Times-Italic",
    size: 18,
    leading: 24,
    fillId: "sw-plum",
    align: "center",
    opticalMargin: true
  }),
  pStyle("style-colour-quote", "Colour Quote", {
    font: "Times-Italic",
    size: 21,
    leading: 28,
    fillId: "sw-paper",
    align: "center",
    opticalMargin: true
  }),
  pStyle("style-folio", "Page Number", {
    font: "Helvetica",
    size: 7.5,
    leading: 9,
    tracking: 70,
    fillId: "sw-warmgray",
    align: "center"
  }),
  pStyle("style-cover-kicker", "Cover Kicker", {
    font: "Helvetica-Bold",
    size: 8.5,
    leading: 11,
    tracking: 220,
    fillId: "sw-paper"
  }),
  pStyle("style-cover-title", "Cover Title", {
    font: "Times-Bold",
    size: 46,
    leading: 50,
    tracking: -14,
    fillId: "sw-paper",
    opticalMargin: true
  }),
  pStyle("style-cover-deck", "Cover Deck", {
    font: "Helvetica",
    size: 10.5,
    leading: 16,
    tracking: 25,
    fillId: "sw-paper"
  }),
  pStyle("style-color-title", "Colour Title", {
    font: "Times-Bold",
    size: 38,
    leading: 42,
    tracking: -10,
    fillId: "sw-paper"
  }),
  pStyle("style-color-body", "Colour Body", {
    font: "Times-Roman",
    size: 10.5,
    leading: 16,
    fillId: "sw-paper"
  }),
  pStyle("style-label", "Swatch Label", {
    font: "Helvetica-Bold",
    size: 8,
    leading: 10,
    tracking: 80,
    fillId: "sw-paper"
  }),
  pStyle("style-specimen", "Specimen", {
    font: "Times-Bold",
    size: 210,
    leading: 210,
    tracking: -40,
    fillId: "sw-plum"
  }),
  pStyle("style-subhead", "Subhead", {
    font: "Times-Bold",
    size: 25,
    leading: 29,
    fillId: "sw-ink"
  }),
  pStyle("style-back-title", "Back Title", {
    font: "Times-Italic",
    size: 68,
    leading: 76,
    fillId: "sw-plum",
    align: "center"
  }),
  pStyle("style-back-note", "Back Note", {
    font: "Times-Roman",
    size: 13,
    leading: 20,
    fillId: "sw-warmgray",
    align: "center"
  })
];

const CHARACTER_STYLES: CharacterStyle[] = [
  {
    id: "char-none",
    name: "[None]",
    font: "Times-Roman",
    fillId: null,
    tracking: 0,
    size: null,
    baselineShift: 0
  },
  { id: "char-italic", name: "Italic", font: "Times-Italic", fillId: null, tracking: 0, size: null, baselineShift: 0 },
  { id: "char-bold", name: "Bold", font: "Times-Bold", fillId: null, tracking: 0, size: null, baselineShift: 0 },
  { id: "char-plum", name: "Plum", font: "Times-Roman", fillId: "sw-plum", tracking: 0, size: null, baselineShift: 0 },
  {
    id: "char-terracotta",
    name: "Terracotta",
    font: "Times-Roman",
    fillId: "sw-terracotta",
    tracking: 0,
    size: null,
    baselineShift: 0
  },
  { id: "char-smallcaps", name: "Small Caps", font: "Helvetica", fillId: null, tracking: 90, size: 8, baselineShift: 0 }
];

const LAYERS: Layer[] = [
  { id: "layer-bg", name: "Backgrounds", color: "#4b9ad1", visible: true, locked: false, print: true },
  { id: "layer-art", name: "Images", color: "#c48b4a", visible: true, locked: false, print: true },
  { id: "layer-type", name: "Type", color: "#e0b04a", visible: true, locked: false, print: true },
  { id: "layer-frames", name: "Frames", color: "#8a7bd8", visible: true, locked: false, print: true },
  { id: "layer-guides", name: "Guides", color: "#6fbf8b", visible: false, locked: true, print: false }
];

/* ------------------------------------------------------------------ */
/* Sample stories                                                      */
/* ------------------------------------------------------------------ */

interface RunSpec {
  start: number;
  end: number;
  charStyleId: string;
}

function runs(text: string, specs: Array<[string, string]>): RunSpec[] {
  const result: RunSpec[] = [];
  let from = 0;
  for (const [phrase, style] of specs) {
    const start = text.indexOf(phrase, from);
    if (start === -1) continue;
    result.push({ start, end: start + phrase.length, charStyleId: style });
    from = start + phrase.length;
  }
  return result;
}

function paragraph(id: string, styleId: string, text: string, characterRuns: RunSpec[] = []): Paragraph {
  return { id, styleId, text, runs: characterRuns };
}

function story(id: string, name: string, paragraphs: Paragraph[]): Story {
  return { id, name, paragraphs };
}

const BODY_TEXT: Array<[string, Array<[string, string]>]> = [
  [
    "Behind the scenes, styles are the secret to working fast. Paragraph styles define the voice of each element, character styles pick out emphasis, and object styles keep frames consistent. Change a style once and the whole document follows, from the cover to the very last page.",
    [["emphasis", "char-italic"]]
  ],
  [
    "And when the layout is done, the document must travel: to a printer as a press-ready PDF with bleed and crop marks, to a colleague as an open interchange file, or to a screen as a crisp image. A layout tool earns its keep by making every one of those journeys effortless.",
    [["journeys", "char-italic"]]
  ],
  [
    "Every page begins as an empty field of possibility. The grid arrives first: margins that frame the reading area, columns that set the rhythm, and a baseline grid that keeps every line in step from one column to the next. Good layout is quiet. It lets the reader move through a story without noticing the machinery that carries them.",
    []
  ],
  [
    "Typography does the heavy lifting. A paragraph composer weighs every possible line break at once, trading a slightly loose line here for a much better one three lines later. The result is an even texture of type, free of rivers and ragged gaps, where hyphens appear only when they truly help.",
    [
      ["paragraph composer", "char-italic"],
      ["truly", "char-italic"]
    ]
  ],
  [
    "Images give a spread its pulse. A strong photograph bleeds off the edge of the page, while smaller pictures sit inside the grid and let the text wrap around them. Captions, pull quotes and running heads add layers that a careful reader can explore at their own pace.",
    []
  ],
  [
    "Colour holds it all together. A restrained palette of two or three swatches, applied consistently to headlines, rules and backgrounds, gives a publication its voice. Spot inks, tints and gradients are all just named swatches, so a single change ripples through every page.",
    [["voice", "char-italic"]]
  ],
  [
    "Rhythm is not decoration. Space before a headline, the extra leading after a deck, the ragged edge of a caption — these small decisions tell the eye where to rest. Set them once in a style and the whole issue inherits the same cadence.",
    []
  ],
  [
    "Finally, the page has to leave the screen. A print-ready PDF keeps the type selectable, embeds its fonts, and carries the crop marks and colour bars the press needs. On screen the same layout becomes a crisp image or a clean HTML page, still faithful to the grid.",
    []
  ],
  [
    "None of this is visible to the reader, and that is the point. A good layout is a quiet machine: the grid, the styles and the composer do the work, while the story simply arrives.",
    []
  ],
  [
    "Margins are not empty space. They are the frame that tells the eye where the page begins and ends, and how much air the story is allowed. A generous margin reads as confidence; a tight one reads as haste.",
    []
  ],
  [
    "A grid does not have to be visible to be felt. The reader never counts the columns, but the eye registers the rhythm of the text block, the alignment of captions and the consistent depth of the page.",
    [["rhythm", "char-italic"]]
  ],
  [
    "Every publication needs a hierarchy before it needs decoration. A kicker names the section, a headline states the idea, a deck explains it, and the body earns it. Remove any of those layers and the page begins to mumble.",
    []
  ],
  [
    "Keep the palette small. Two inks and paper can carry an entire issue if the values are chosen carefully; a dozen bright colours will fight for the same attention, and none of them will win.",
    [["two inks and paper", "char-italic"]]
  ],
  [
    "The best captions are not labels; they are a second voice. They can be dry, wry or quietly informative, but they should never simply repeat what the picture already says.",
    []
  ],
  [
    "Print and screen ask different things of the same page. Print rewards detail at arm’s length; a screen rewards rhythm at a glance. A layout that understands both will survive the trip between them.",
    []
  ],
  [
    "Leave room for chance. A picture may arrive late, a headline may run long, a colour may print warmer than it looked on screen. The grid should absorb those accidents without breaking.",
    []
  ],
  [
    "A table of contents is a promise. Page numbers, section names and a little white space tell the reader that someone has thought about the journey as well as the destination.",
    []
  ],
  [
    "Restraint is a material. It is the pause before a headline, the single rule under a section, the ink that was not used. Used well, it is the loudest thing on the page.",
    []
  ],
  [
    "A headline is a promise the page has to keep. If it announces a quiet argument, the type should not shout; if it promises a jolt, the deck had better deliver one. Scale is only half of tone.",
    []
  ],
  [
    "The most useful page is not the loudest one. It is the page a reader can enter from three directions — a caption, a subhead, the first sentence — and still find a way through.",
    []
  ],
  [
    "Grids are a form of grammar. They decide where a sentence may start, how long a measure can run, and when a picture is allowed to break the rules. Break them on purpose, never by accident.",
    [["grammar", "char-italic"]]
  ],
  [
    "When a spread is working, the eye moves in a gentle diagonal: from the headline, across the picture, down into the body, and out through the folio. Nothing has to point; the layout already does.",
    []
  ],
  [
    "Set the folio small and let it sit in the margin. It is a wayfinding device, not a design element. The page should feel complete before the reader notices the number.",
    []
  ],
  [
    "A good editor knows which stories deserve the big type and which deserve the quiet corner. Hierarchy is an editorial decision before it is a typographic one.",
    []
  ],
  [
    "There is no single correct measure. There is only the measure that suits this typeface, at this size, for this reader, in this light. Test it on the page, not in the abstract.",
    []
  ],
  [
    "White space is not leftover space. It is the pause that makes the sentence legible, the breath between sections, the signal that the reader has arrived somewhere new.",
    []
  ],
  [
    "Finish the page before you decorate it. If the structure is sound, ornament has somewhere to live; if it is not, no flourish will save it.",
    []
  ],
  [
    "A section opener has one job: to make the reader want the next page. That means a clear title, a generous picture and a sentence that promises something specific.",
    []
  ],
  [
    "Rules are useful because they are quiet. A hairline under a running head, a short rule above a caption, a fine box around a sidebar — each one says “this belongs together” without raising its voice.",
    []
  ],
  [
    "The picture editor and the type setter are solving the same problem from opposite ends: how much can be removed before the meaning goes? A good crop and a good measure are both acts of subtraction.",
    []
  ],
  [
    "Numbers deserve their own attention. Old-style figures sit inside a paragraph; lining figures stand to attention in a table. Choose per context, not per house style.",
    []
  ]
];

function bodyParagraphs(prefix: string): Paragraph[] {
  return BODY_TEXT.map(([text, specs], index) =>
    paragraph(`${prefix}-${index + 1}`, "style-body", text, runs(text, specs))
  );
}

const STORIES: Story[] = [
  story("story-kicker", "Feature kicker", [paragraph("p-kicker", "style-kicker", "FEATURE · DESIGN", [])]),
  story("story-headline", "Headline", [paragraph("p-headline", "style-headline", "Notes on the Grid", [])]),
  story("story-deck", "Deck", [
    paragraph(
      "p-deck",
      "style-deck",
      "A good layout is invisible. Here is what is going on underneath the page — from the baseline grid to the paragraph composer.",
      []
    )
  ]),
  story("story-body", "Feature story", bodyParagraphs("p-body")),
  story("story-caption", "Image caption", [
    paragraph("p-caption", "style-caption", "Evening light over layered hills — generated in code for this sample.", [])
  ]),
  story("story-pullquote", "Pull quote", [
    paragraph("p-pullquote", "style-pullquote", "“The best layouts disappear. What remains is the story.”", [])
  ]),
  story("story-cover-kicker", "Cover kicker", [
    paragraph("p-cover-kicker", "style-cover-kicker", "QUARTERLY · ISSUE 04 · SPRING 2026", [])
  ]),
  story("story-cover-title", "Cover title", [
    paragraph("p-cover-title", "style-cover-title", "The Quiet Art of Layout", [])
  ]),
  story("story-cover-deck", "Cover deck", [
    paragraph("p-cover-deck", "style-cover-deck", "Notes on grids, type, colour and the craft of the page.", [])
  ]),
  story("story-cover-foot", "Cover imprint", [paragraph("p-cover-foot", "style-folio", "DESIGNCRAFT QUARTERLY", [])]),
  story("story-color-title", "Colour feature title", [
    paragraph("p-color-title", "style-color-title", "Colour, Ink and Paper", [])
  ]),
  story("story-color-body", "Colour feature body", [
    paragraph(
      "p-color-1",
      "style-color-body",
      "A publication has a voice before a single word is read. It comes from the paper stock, the ink limit and the two or three colours that recur on every spread. Set those colours once as named swatches, and they stay honest from cover to colophon.",
      []
    ),
    paragraph(
      "p-color-2",
      "style-color-body",
      "Plum carries the headlines, terracotta marks the section, sand warms the pull quotes. Process builds the photographs; a single spot ink adds the accent that a four-colour build cannot quite reach.",
      []
    ),
    paragraph(
      "p-color-3",
      "style-color-body",
      "Because every swatch is global, changing a tint here re-inks the whole issue — a small mercy when the press proof arrives at five in the afternoon.",
      []
    )
  ]),
  story("story-colour-quote", "Colour quote", [
    paragraph("p-colour-quote", "style-colour-quote", "Two inks, one grid, and a little silence.", [])
  ]),
  story("story-label-1", "Swatch label 1", [paragraph("p-label-1", "style-label", "TERRACOTTA", [])]),
  story("story-label-2", "Swatch label 2", [paragraph("p-label-2", "style-label", "SAND", [])]),
  story("story-label-3", "Swatch label 3", [paragraph("p-label-3", "style-label", "INK BLUE", [])]),
  story("story-label-4", "Swatch label 4", [paragraph("p-label-4", "style-label", "SUNSET", [])]),
  story("story-specimen", "Specimen", [paragraph("p-specimen", "style-specimen", "Aa", [])]),
  story("story-specimen-note", "Specimen note", [
    paragraph("p-specimen-note", "style-subhead", "Two alphabets, one grid.", [])
  ]),
  story("story-specimen-body", "Specimen body", [
    paragraph(
      "p-spec-1",
      "style-body",
      "A serif carries the reading voice; a sans carries the labels. Between them, the page finds its rhythm: the serif sets a generous measure and lets the sans step in for captions, folios and kickers.",
      []
    ),
    paragraph(
      "p-spec-2",
      "style-body",
      "The grid underneath is unchanged, so a change of typeface does not change the page. That is the quiet contract between type and layout: one decides the tone, the other keeps time.",
      []
    ),
    paragraph(
      "p-spec-3",
      "style-body",
      "Pull a single line out of the flow and set it large — a pull quote does not interrupt the argument, it repeats it. Optical margins hang the quotation mark into the gutter so the first letter sits on the same line as every other first letter.",
      []
    ),
    paragraph(
      "p-spec-4",
      "style-body",
      "Set the same paragraph twice, once with a paragraph composer and once line by line, and the difference is quiet but real: fewer rivers, fewer hyphens, and a last line that arrives without strain.",
      []
    ),
    paragraph(
      "p-spec-5",
      "style-body",
      "Leading is the breath of the page. Too little and the text tightens into a grey block; too much and the paragraphs drift apart. The reader should feel the measure before noticing the line spacing.",
      []
    ),
    paragraph(
      "p-spec-6",
      "style-body",
      "A specimen page is a laboratory. It puts the type through its paces — small caps, italics, figures, parentheses — so the rest of the issue can be set with confidence.",
      []
    ),
    paragraph(
      "p-spec-7",
      "style-body",
      "When the specimen is right, it disappears. The reader sees only the article, moving down the page at a comfortable pace, never once wondering how the grid was built.",
      []
    )
  ]),
  story("story-back-title", "Back title", [paragraph("p-back-title", "style-back-title", "Quarterly", [])]),
  story("story-back-note", "Back note", [
    paragraph(
      "p-back-note",
      "style-back-note",
      "Subscriptions, stockists and the archive\nat quarterly.example — printed on FSC stock.",
      []
    )
  ]),
  ...["1", "2", "3", "4", "5", "6"].map(number =>
    story(`story-folio-${number}`, `Folio ${number}`, [
      paragraph(`p-folio-${number}`, "style-folio", `SPRING ISSUE · ${number}`, [])
    ])
  )
];

/* ------------------------------------------------------------------ */
/* Sample frames                                                       */
/* ------------------------------------------------------------------ */

interface FrameSpec {
  name: string;
  page: string;
  kind: Frame["kind"];
  x: number;
  y: number;
  w: number;
  h: number;
  layer?: string;
  story?: string;
  art?: ArtId;
  fill?: string | null;
  stroke?: string | null;
  weight?: number;
  columns?: number;
  gutter?: number;
  inset?: [number, number, number, number];
  wrap?: { mode: Frame["wrap"]["mode"]; offset?: number };
  vertical?: Frame["verticalAlign"];
  alignBaseline?: boolean;
  corner?: Frame["corner"];
}

function makeFrame(spec: FrameSpec): Frame {
  const frame: Frame = {
    id: newId("frame"),
    pageId: spec.page,
    kind: spec.kind,
    name: spec.name,
    x: spec.x,
    y: spec.y,
    w: spec.w,
    h: spec.h,
    layerId: spec.layer ?? (spec.kind === "image" ? "layer-art" : spec.kind === "text" ? "layer-type" : "layer-frames"),
    fillId: spec.fill ?? null,
    strokeId: spec.stroke ?? null,
    strokeWeight: spec.weight ?? 0.5,
    opacity: 1,
    rotation: 0,
    corner: spec.corner ?? "none",
    wrap: { mode: spec.wrap?.mode ?? "none", offset: spec.wrap?.offset ?? 9, invert: false, sides: "both" },
    locked: false,
    hidden: false
  };
  if (spec.kind === "text") {
    frame.storyId = spec.story;
    frame.columns = spec.columns ?? 1;
    frame.gutter = spec.gutter ?? 12;
    frame.inset = spec.inset ?? [0, 0, 0, 0];
    frame.verticalAlign = spec.vertical ?? "top";
    frame.alignBaseline = spec.alignBaseline ?? false;
  }
  if (spec.kind === "image") {
    frame.art = spec.art;
    frame.fit = "fill";
    frame.fillId = spec.fill ?? null;
  }
  return frame;
}

const FRAME_SPECS: FrameSpec[] = [
  /* cover */
  { name: "Cover image", page: "page-1", kind: "image", x: 0, y: 0, w: PAGE_WIDTH, h: PAGE_HEIGHT, art: "dusk" },
  {
    name: "Cover kicker",
    page: "page-1",
    kind: "text",
    x: MARGIN,
    y: 66,
    w: 360,
    h: 18,
    story: "story-cover-kicker"
  },
  {
    name: "Cover title",
    page: "page-1",
    kind: "text",
    x: MARGIN,
    y: 556,
    w: 430,
    h: 130,
    story: "story-cover-title"
  },
  {
    name: "Cover deck",
    page: "page-1",
    kind: "text",
    x: MARGIN,
    y: 704,
    w: 340,
    h: 52,
    story: "story-cover-deck"
  },
  {
    name: "Cover imprint",
    page: "page-1",
    kind: "text",
    x: MARGIN,
    y: 786,
    w: 300,
    h: 14,
    story: "story-cover-foot"
  },

  /* feature, left page */
  { name: "Kicker", page: "page-2", kind: "text", x: MARGIN, y: 62, w: 240, h: 18, story: "story-kicker" },
  { name: "Headline", page: "page-2", kind: "text", x: MARGIN, y: 86, w: 400, h: 104, story: "story-headline" },
  { name: "Deck", page: "page-2", kind: "text", x: MARGIN, y: 200, w: 360, h: 72, story: "story-deck" },
  {
    name: "Feature image",
    page: "page-2",
    kind: "image",
    x: MARGIN,
    y: 284,
    w: TEXT_WIDTH,
    h: 252,
    art: "hills"
  },
  {
    name: "Caption",
    page: "page-2",
    kind: "text",
    x: MARGIN,
    y: 544,
    w: TEXT_WIDTH,
    h: 18,
    story: "story-caption"
  },
  {
    name: "Body page 2",
    page: "page-2",
    kind: "text",
    x: MARGIN,
    y: 596,
    w: TEXT_WIDTH,
    h: 190,
    story: "story-body",
    columns: 3,
    gutter: 12
  },
  {
    name: "Folio 2",
    page: "page-2",
    kind: "text",
    x: MARGIN,
    y: 800,
    w: TEXT_WIDTH,
    h: 14,
    story: "story-folio-2"
  },

  /* feature, right page */
  {
    name: "Body page 3",
    page: "page-3",
    kind: "text",
    x: MARGIN,
    y: MARGIN,
    w: TEXT_WIDTH,
    h: 730,
    story: "story-body",
    columns: 3,
    gutter: 12,
    alignBaseline: true
  },
  {
    name: "Pull quote",
    page: "page-3",
    kind: "text",
    x: 306,
    y: 356,
    w: 233,
    h: 124,
    story: "story-pullquote",
    fill: "sw-sand",
    inset: [12, 16, 12, 16],
    vertical: "center",
    wrap: { mode: "box", offset: 10 }
  },
  {
    name: "Folio 3",
    page: "page-3",
    kind: "text",
    x: MARGIN,
    y: 800,
    w: TEXT_WIDTH,
    h: 14,
    story: "story-folio-3"
  },

  /* colour spread */
  {
    name: "Colour background",
    page: "page-4",
    kind: "rect",
    x: 0,
    y: 0,
    w: PAGE_WIDTH,
    h: PAGE_HEIGHT,
    fill: "sw-plum",
    layer: "layer-bg"
  },
  {
    name: "Colour title",
    page: "page-4",
    kind: "text",
    x: MARGIN,
    y: 96,
    w: 430,
    h: 104,
    story: "story-color-title"
  },
  {
    name: "Colour body",
    page: "page-4",
    kind: "text",
    x: MARGIN,
    y: 218,
    w: 330,
    h: 220,
    story: "story-color-body"
  },
  {
    name: "Terracotta swatch",
    page: "page-4",
    kind: "rect",
    x: MARGIN,
    y: 486,
    w: 104,
    h: 104,
    fill: "sw-terracotta"
  },
  {
    name: "Sand swatch",
    page: "page-4",
    kind: "rect",
    x: MARGIN + 122,
    y: 486,
    w: 104,
    h: 104,
    fill: "sw-sand"
  },
  {
    name: "Ink swatch",
    page: "page-4",
    kind: "rect",
    x: MARGIN + 244,
    y: 486,
    w: 104,
    h: 104,
    fill: "sw-ink"
  },
  {
    name: "Sunset swatch",
    page: "page-4",
    kind: "rect",
    x: MARGIN + 366,
    y: 486,
    w: 104,
    h: 104,
    fill: "sw-sunset"
  },
  {
    name: "Label 1",
    page: "page-4",
    kind: "text",
    x: MARGIN,
    y: 600,
    w: 104,
    h: 14,
    story: "story-label-1"
  },
  {
    name: "Label 2",
    page: "page-4",
    kind: "text",
    x: MARGIN + 122,
    y: 600,
    w: 104,
    h: 14,
    story: "story-label-2"
  },
  {
    name: "Label 3",
    page: "page-4",
    kind: "text",
    x: MARGIN + 244,
    y: 600,
    w: 104,
    h: 14,
    story: "story-label-3"
  },
  {
    name: "Label 4",
    page: "page-4",
    kind: "text",
    x: MARGIN + 366,
    y: 600,
    w: 104,
    h: 14,
    story: "story-label-4"
  },
  {
    name: "Colour quote",
    page: "page-4",
    kind: "text",
    x: MARGIN,
    y: 676,
    w: 470,
    h: 96,
    story: "story-colour-quote"
  },
  {
    name: "Folio 4",
    page: "page-4",
    kind: "text",
    x: MARGIN,
    y: 800,
    w: TEXT_WIDTH,
    h: 14,
    story: "story-folio-4"
  },

  /* specimen spread */
  {
    name: "Specimen",
    page: "page-5",
    kind: "text",
    x: MARGIN,
    y: 48,
    w: 280,
    h: 240,
    story: "story-specimen",
    alignBaseline: false
  },
  {
    name: "Specimen note",
    page: "page-5",
    kind: "text",
    x: 340,
    y: 150,
    w: 200,
    h: 80,
    story: "story-specimen-note"
  },
  {
    name: "Specimen body",
    page: "page-5",
    kind: "text",
    x: MARGIN,
    y: 340,
    w: TEXT_WIDTH,
    h: 350,
    story: "story-specimen-body",
    columns: 2,
    gutter: 20
  },
  {
    name: "Folio 5",
    page: "page-5",
    kind: "text",
    x: MARGIN,
    y: 800,
    w: TEXT_WIDTH,
    h: 14,
    story: "story-folio-5"
  },

  /* back cover */
  {
    name: "Back title",
    page: "page-6",
    kind: "text",
    x: 80,
    y: 250,
    w: 435,
    h: 100,
    story: "story-back-title"
  },
  {
    name: "Back rule",
    page: "page-6",
    kind: "line",
    x: 200,
    y: 380,
    w: 195,
    h: 0,
    stroke: "sw-plum",
    weight: 1.2
  },
  {
    name: "Back note",
    page: "page-6",
    kind: "text",
    x: 100,
    y: 402,
    w: 395,
    h: 60,
    story: "story-back-note"
  },
  {
    name: "Back mark",
    page: "page-6",
    kind: "ellipse",
    x: 270,
    y: 540,
    w: 56,
    h: 56,
    fill: "sw-plum"
  },
  {
    name: "Folio 6",
    page: "page-6",
    kind: "text",
    x: MARGIN,
    y: 800,
    w: TEXT_WIDTH,
    h: 14,
    story: "story-folio-6"
  }
];

const PARENT_PAGES: ParentPage[] = [
  {
    id: "parent-a",
    name: "A-Master",
    frames: [
      {
        id: "parent-a-header",
        pageId: "parent-a",
        kind: "line",
        name: "Header rule",
        x: MARGIN,
        y: 44,
        w: TEXT_WIDTH,
        h: 0,
        layerId: "layer-frames",
        fillId: null,
        strokeId: "sw-plum",
        strokeWeight: 0.5,
        opacity: 1,
        rotation: 0,
        corner: "none",
        wrap: { mode: "none", offset: 0, invert: false, sides: "both" },
        locked: false,
        hidden: false
      }
    ]
  },
  {
    id: "parent-b",
    name: "B-Text",
    frames: [
      {
        id: "parent-b-header",
        pageId: "parent-b",
        kind: "line",
        name: "Top rule",
        x: MARGIN,
        y: 36,
        w: TEXT_WIDTH,
        h: 0,
        layerId: "layer-frames",
        fillId: null,
        strokeId: "sw-warmgray",
        strokeWeight: 0.4,
        opacity: 1,
        rotation: 0,
        corner: "none",
        wrap: { mode: "none", offset: 0, invert: false, sides: "both" },
        locked: false,
        hidden: false
      }
    ]
  }
];

/* ------------------------------------------------------------------ */
/* Document assembly and queries                                       */
/* ------------------------------------------------------------------ */

export function createSampleDocument(): Document {
  return {
    name: "Quarterly — Spring Issue",
    title: "Quarterly — Spring Issue",
    pageWidth: PAGE_WIDTH,
    pageHeight: PAGE_HEIGHT,
    margins: { top: MARGIN, right: 56, bottom: 56, left: 56 },
    columns: 3,
    gutter: 12,
    bleed: mm(3),
    facing: true,
    baselineGrid: 12.6,
    baselineOffset: 50,
    pages: Array.from({ length: 6 }, (_, index) => ({
      id: `page-${index + 1}`,
      number: index + 1,
      parentId: index === 0 || index === 5 ? null : "parent-a"
    })),
    parentPages: PARENT_PAGES,
    frames: FRAME_SPECS.map(makeFrame).map((frame, index) => ({
      ...frame,
      id: `frame-${slugId(frame.name) || `object-${index + 1}`}`
    })),
    stories: STORIES,
    layers: LAYERS,
    swatches: SWATCHES,
    paragraphStyles: PARAGRAPH_STYLES,
    characterStyles: CHARACTER_STYLES,
    activeLayerId: "layer-type"
  };
}

export function cloneDocument(doc: Document): Document {
  return JSON.parse(JSON.stringify(doc)) as Document;
}

export function pageById(doc: Document, id: string | null | undefined): Page | null {
  if (!id) return null;
  return doc.pages.find(page => page.id === id) ?? null;
}

export function pageOfFrame(doc: Document, frame: Frame): Page | null {
  return pageById(doc, frame.pageId);
}

export function frameById(doc: Document, id: string): Frame | null {
  return doc.frames.find(frame => frame.id === id) ?? null;
}

export function storyById(doc: Document, id: string | null | undefined): Story | null {
  if (!id) return null;
  return doc.stories.find(story => story.id === id) ?? null;
}

export function layerById(doc: Document, id: string): Layer | null {
  return doc.layers.find(layer => layer.id === id) ?? null;
}

export function paragraphStyleOf(doc: Document, paragraph: Paragraph): ParagraphStyle {
  return doc.paragraphStyles.find(style => style.id === paragraph.styleId) ?? doc.paragraphStyles[0];
}

export function paragraphStyleById(doc: Document, id: string): ParagraphStyle | null {
  return doc.paragraphStyles.find(style => style.id === id) ?? null;
}

export function characterStyleById(doc: Document, id: string): CharacterStyle | null {
  return doc.characterStyles.find(style => style.id === id) ?? null;
}

export function storyParagraphs(doc: Document, frame: Frame): Paragraph[] {
  return storyById(doc, frame.storyId)?.paragraphs ?? [];
}

export function storyText(doc: Document, frame: Frame): string {
  return storyParagraphs(doc, frame)
    .map(paragraph => paragraph.text)
    .join("\n");
}

export function countWords(text: string): number {
  const matches = text.trim().match(/[\p{L}\p{N}’'-]+/gu);
  return matches ? matches.length : 0;
}

/** Pages grouped into spreads; with facing pages the first page stands alone. */
export function spreadPages(doc: Document): Page[][] {
  if (!doc.facing) return doc.pages.map(page => [page]);
  const spreads: Page[][] = [];
  let index = 0;
  if (doc.pages.length > 0) {
    spreads.push([doc.pages[0]]);
    index = 1;
  }
  while (index < doc.pages.length) {
    const pair = doc.pages.slice(index, index + 2);
    spreads.push(pair);
    index += 2;
  }
  return spreads;
}

export function spreadIndexForPage(doc: Document, pageId: string): number {
  return spreadPages(doc).findIndex(spread => spread.some(page => page.id === pageId));
}

export function spreadOfPage(doc: Document, pageId: string): Page[] {
  return spreadPages(doc).find(spread => spread.some(page => page.id === pageId)) ?? [];
}

export function parentPageById(doc: Document, id: string | null | undefined): ParentPage | null {
  if (!id) return null;
  return doc.parentPages.find(parent => parent.id === id) ?? null;
}

/**
 * Frames drawn for a page: the applied parent page's furniture first, then the
 * page's own frames, ordered by layer from back to front.
 *
 * Parent-page frames keep their ids but are re-homed to the page so renderers
 * and the PDF writer can treat every page independently.
 */
export function framesForPage(doc: Document, page: Page): Frame[] {
  const layerOrder = new Map(doc.layers.map((layer, index) => [layer.id, index]));
  const parent = parentPageById(doc, page.parentId);
  const parentFrames = (parent?.frames ?? []).map(frame => ({ ...frame, pageId: page.id }));
  const ownFrames = doc.frames.filter(frame => frame.pageId === page.id);
  return [...parentFrames, ...ownFrames].sort(
    (a, b) => (layerOrder.get(a.layerId) ?? 0) - (layerOrder.get(b.layerId) ?? 0)
  );
}

export function spreadWidth(doc: Document): number {
  return doc.facing ? doc.pageWidth * 2 : doc.pageWidth;
}

export function pageOffsetInSpread(doc: Document, page: Page, spread: Page[]): number {
  void doc;
  return (
    Math.max(
      0,
      spread.findIndex(item => item.id === page.id)
    ) * PAGE_WIDTH
  );
}

export function spreadLabel(spread: Page[]): string {
  if (spread.length === 0) return "—";
  if (spread.length === 1) return `${spread[0].number}`;
  return `${spread[0].number}–${spread[spread.length - 1].number}`;
}

export function nextPageNumber(doc: Document): number {
  return doc.pages.reduce((max, page) => Math.max(max, page.number), 0) + 1;
}

export function textFramesOfStory(doc: Document, storyId: string): Frame[] {
  return doc.frames
    .filter(frame => frame.storyId === storyId)
    .sort((a, b) => (a.threadIndex ?? 0) - (b.threadIndex ?? 0));
}

export function linkedFrames(doc: Document, frame: Frame): Frame[] {
  if (!frame.storyId) return [frame];
  return textFramesOfStory(doc, frame.storyId);
}

export function pageNumberLabel(doc: Document, pageId: string): string {
  const page = pageById(doc, pageId);
  return page ? `${page.number}` : "—";
}

/** Compact document summary used by the agent channel and the Info panel. */
export function documentSummary(doc: Document): Record<string, unknown> {
  return {
    name: doc.name,
    pages: doc.pages.length,
    spreads: spreadPages(doc).length,
    frames: doc.frames.length,
    stories: doc.stories.length,
    styles: doc.paragraphStyles.length,
    swatches: doc.swatches.length,
    pageSize: "A4 (210 × 297 mm)",
    baselineGrid: doc.baselineGrid
  };
}
