import type { AnimationDef, AnimationCategory, LayoutSpec, ShapeGroup, TextSpec, TransitionDef } from "./types";

/* ------------------------------------------------------------------ 版式 */

const title = (x: number, y: number, w: number, h: number): LayoutSpec["elements"][number] => ({
  kind: "text",
  name: "Title",
  placeholder: "title",
  x,
  y,
  w,
  h,
  text: { fontSize: 56, bold: false, lineHeight: 1.1, valign: "middle" }
});

const subtitle = (x: number, y: number, w: number, h: number): LayoutSpec["elements"][number] => ({
  kind: "text",
  name: "Subtitle",
  placeholder: "subtitle",
  x,
  y,
  w,
  h,
  text: { fontSize: 30, subdued: true, lineHeight: 1.25, valign: "top" }
});

const body = (x: number, y: number, w: number, h: number): LayoutSpec["elements"][number] => ({
  kind: "text",
  name: "Body",
  placeholder: "body",
  x,
  y,
  w,
  h,
  text: { fontSize: 24, lineHeight: 1.45, bullets: true, spaceAfter: 10, valign: "top" }
});

const heading = (x: number, y: number, w: number, h: number, name = "Heading"): LayoutSpec["elements"][number] => ({
  kind: "text",
  name,
  placeholder: "body",
  x,
  y,
  w,
  h,
  text: { fontSize: 28, bold: true, lineHeight: 1.2, valign: "bottom" }
});

const caption = (x: number, y: number, w: number, h: number): LayoutSpec["elements"][number] => ({
  kind: "text",
  name: "Caption",
  placeholder: "caption",
  x,
  y,
  w,
  h,
  text: { fontSize: 18, subdued: true, lineHeight: 1.4, valign: "top" }
});

export const LAYOUTS: LayoutSpec[] = [
  {
    id: "titleSlide",
    name: "Title Slide",
    hint: "Title and subtitle",
    elements: [title(0.09, 0.26, 0.82, 0.2), subtitle(0.12, 0.49, 0.76, 0.14)]
  },
  {
    id: "titleContent",
    name: "Title and Content",
    hint: "Title with a bulleted body",
    elements: [title(0.075, 0.06, 0.85, 0.16), body(0.085, 0.26, 0.83, 0.62)]
  },
  {
    id: "titleOnly",
    name: "Title Only",
    hint: "A title and nothing else",
    elements: [title(0.075, 0.06, 0.85, 0.16)]
  },
  {
    id: "sectionHeader",
    name: "Section Header",
    hint: "Big title to open a section",
    elements: [title(0.09, 0.32, 0.82, 0.18), subtitle(0.09, 0.52, 0.72, 0.1)]
  },
  {
    id: "twoContent",
    name: "Two Content",
    hint: "Two equal columns",
    elements: [title(0.075, 0.06, 0.85, 0.16), body(0.075, 0.26, 0.4, 0.62), body(0.525, 0.26, 0.4, 0.62)]
  },
  {
    id: "comparison",
    name: "Comparison",
    hint: "Two headings with two bodies",
    elements: [
      title(0.075, 0.06, 0.85, 0.14),
      heading(0.075, 0.22, 0.4, 0.08, "Heading Left"),
      heading(0.525, 0.22, 0.4, 0.08, "Heading Right"),
      body(0.075, 0.33, 0.4, 0.52),
      body(0.525, 0.33, 0.4, 0.52)
    ]
  },
  { id: "blank", name: "Blank", hint: "An empty slide", elements: [] },
  {
    id: "quote",
    name: "Quote",
    hint: "A pull quote and attribution",
    elements: [
      {
        kind: "text",
        name: "Quote",
        placeholder: "quote",
        x: 0.12,
        y: 0.26,
        w: 0.76,
        h: 0.36,
        text: { fontSize: 40, italic: true, lineHeight: 1.3, valign: "middle" }
      },
      {
        kind: "text",
        name: "Attribution",
        placeholder: "attribution",
        x: 0.12,
        y: 0.64,
        w: 0.76,
        h: 0.08,
        text: { fontSize: 20, subdued: true, lineHeight: 1.2, valign: "top" }
      }
    ]
  },
  {
    id: "contentCaption",
    name: "Content with Caption",
    hint: "Body text beside a caption",
    elements: [title(0.075, 0.06, 0.85, 0.14), body(0.075, 0.24, 0.56, 0.56), caption(0.655, 0.7, 0.27, 0.18)]
  },
  {
    id: "pictureCaption",
    name: "Picture with Caption",
    hint: "Image placeholder with a caption",
    elements: [
      {
        kind: "image",
        name: "Picture",
        placeholder: "picture",
        x: 0.1,
        y: 0.18,
        w: 0.5,
        h: 0.64,
        shape: "rect"
      },
      caption(0.64, 0.3, 0.28, 0.3)
    ]
  },
  {
    id: "agenda",
    name: "Agenda",
    hint: "Title with a roomy list",
    elements: [title(0.075, 0.06, 0.85, 0.14), body(0.085, 0.24, 0.83, 0.64)]
  }
];

export const LAYOUT_BY_ID: Record<string, LayoutSpec> = Object.fromEntries(LAYOUTS.map(layout => [layout.id, layout]));

/* ------------------------------------------------------------------ 形状目录 */

export const SHAPE_GROUPS: ShapeGroup[] = [
  {
    name: "Basic shapes",
    shapes: [
      { id: "rect", name: "Rectangle" },
      { id: "roundedRect", name: "Rounded rectangle" },
      { id: "ellipse", name: "Oval" },
      { id: "triangle", name: "Triangle" },
      { id: "rightTriangle", name: "Right triangle" },
      { id: "diamond", name: "Diamond" },
      { id: "pentagon", name: "Pentagon" },
      { id: "hexagon", name: "Hexagon" },
      { id: "octagon", name: "Octagon" },
      { id: "trapezoid", name: "Trapezoid" },
      { id: "parallelogram", name: "Parallelogram" }
    ]
  },
  {
    name: "Arrows",
    shapes: [
      { id: "arrowRight", name: "Right arrow" },
      { id: "arrowLeft", name: "Left arrow" },
      { id: "arrowUp", name: "Up arrow" },
      { id: "arrowDown", name: "Down arrow" },
      { id: "arrowLeftRight", name: "Left-right arrow" },
      { id: "arrowUpDown", name: "Up-down arrow" },
      { id: "chevron", name: "Chevron" },
      { id: "notchedRight", name: "Notched arrow" }
    ]
  },
  {
    name: "Stars and banners",
    shapes: [
      { id: "star4", name: "Four-point star" },
      { id: "star5", name: "Star" },
      { id: "star6", name: "Six-point star" },
      { id: "star8", name: "Eight-point star" },
      { id: "burst", name: "Explosion" },
      { id: "banner", name: "Banner" }
    ]
  },
  {
    name: "Symbols",
    shapes: [
      { id: "plus", name: "Plus" },
      { id: "cross", name: "Cross" },
      { id: "heart", name: "Heart" },
      { id: "moon", name: "Moon" },
      { id: "sun", name: "Sun" },
      { id: "cloud", name: "Cloud" },
      { id: "speech", name: "Speech bubble" },
      { id: "thought", name: "Thought bubble" },
      { id: "lightning", name: "Lightning bolt" },
      { id: "teardrop", name: "Teardrop" },
      { id: "donut", name: "Donut" },
      { id: "halfCircle", name: "Half circle" }
    ]
  }
];

export const SHAPE_BY_ID = Object.fromEntries(
  SHAPE_GROUPS.flatMap(group => group.shapes.map(shape => [shape.id, shape]))
);

/* ------------------------------------------------------------------ 切换与动画 */

export const TRANSITIONS: TransitionDef[] = [
  { id: "none", name: "None", icon: "minus" },
  { id: "fade", name: "Fade", icon: "fade" },
  { id: "push", name: "Push", icon: "push" },
  { id: "wipe", name: "Wipe", icon: "wipe" },
  { id: "morph", name: "Morph", icon: "morph" },
  { id: "split", name: "Split", icon: "split" },
  { id: "cover", name: "Cover", icon: "cover" },
  { id: "zoom", name: "Zoom", icon: "zoom" }
];

export const TRANSITION_BY_ID = Object.fromEntries(TRANSITIONS.map(transition => [transition.id, transition]));

export interface AnimationGroup {
  category: AnimationCategory;
  label: string;
  items: AnimationDef[];
}

export const ANIMATION_GROUPS: AnimationGroup[] = [
  {
    category: "entrance",
    label: "Entrance",
    items: [
      { name: "Appear", category: "entrance", icon: "star" },
      { name: "Fade", category: "entrance", icon: "fade" },
      { name: "Fly In", category: "entrance", icon: "push" },
      { name: "Float In", category: "entrance", icon: "motionPath" },
      { name: "Zoom", category: "entrance", icon: "zoom" },
      { name: "Wipe", category: "entrance", icon: "wipe" },
      { name: "Split", category: "entrance", icon: "split" },
      { name: "Wheel", category: "entrance", icon: "entrance" }
    ]
  },
  {
    category: "emphasis",
    label: "Emphasis",
    items: [
      { name: "Pulse", category: "emphasis", icon: "animation" },
      { name: "Spin", category: "emphasis", icon: "rotate" },
      { name: "Grow", category: "emphasis", icon: "fit" },
      { name: "Color Change", category: "emphasis", icon: "palette" },
      { name: "Teeter", category: "emphasis", icon: "emphasis" }
    ]
  },
  {
    category: "exit",
    label: "Exit",
    items: [
      { name: "Disappear", category: "exit", icon: "fade" },
      { name: "Fade Out", category: "exit", icon: "fade" },
      { name: "Fly Out", category: "exit", icon: "push" },
      { name: "Zoom Out", category: "exit", icon: "zoom" },
      { name: "Wipe Out", category: "exit", icon: "wipe" }
    ]
  },
  {
    category: "motion",
    label: "Motion paths",
    items: [
      { name: "Arc", category: "motion", icon: "motionPath" },
      { name: "Line", category: "motion", icon: "ruler" },
      { name: "Circle", category: "motion", icon: "circle" },
      { name: "Custom Path", category: "motion", icon: "pen" }
    ]
  }
];

export const ANIMATION_BY_NAME: Record<string, AnimationDef> = Object.fromEntries(
  ANIMATION_GROUPS.flatMap(group => group.items.map(item => [item.name, item]))
);

/* ------------------------------------------------------------------ 预设 */

export const SLIDE_SIZES = [
  { id: "16:9", label: "Widescreen 16:9", w: 1600, h: 900 },
  { id: "4:3", label: "Standard 4:3", w: 1200, h: 900 }
];

export const TEXT_DEFAULTS: TextSpec = {
  content: "",
  fontFamily: "",
  fontSize: 24,
  color: "",
  subdued: false,
  highlight: "",
  bold: false,
  italic: false,
  underline: false,
  strike: false,
  align: "left",
  valign: "top",
  lineHeight: 1.4,
  bullets: false,
  numbered: false,
  spaceAfter: 0
};

export const QUICK_STYLES: Array<{
  name: string;
  themeSlot?: number;
  fillKind: "theme" | "solid" | "none" | "gradient";
  stroke: boolean;
  shadow: boolean;
}> = [
  { name: "Accent 1", themeSlot: 0, fillKind: "theme", stroke: false, shadow: true },
  { name: "Accent 2", themeSlot: 1, fillKind: "theme", stroke: false, shadow: true },
  { name: "Accent 3", themeSlot: 2, fillKind: "theme", stroke: false, shadow: true },
  { name: "Accent 4", themeSlot: 3, fillKind: "theme", stroke: false, shadow: true },
  { name: "Accent 5", themeSlot: 4, fillKind: "theme", stroke: false, shadow: true },
  { name: "Accent 6", themeSlot: 5, fillKind: "theme", stroke: false, shadow: true },
  { name: "Soft fill", fillKind: "solid", stroke: false, shadow: false },
  { name: "Outline", fillKind: "none", stroke: true, shadow: false }
];
