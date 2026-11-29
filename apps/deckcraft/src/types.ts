/**
 * DeckCraft 数据模型：主题、版式、形状、元素、幻灯片与演示文稿。
 *
 * 所有几何尺寸都使用幻灯片坐标系（默认 1600×900，即 16:9），
 * 渲染层再按画布缩放绘制，这样编辑器、缩略图、放映和导出可以共用同一份数据。
 */

export type ThemeId = "northern" | "ember" | "ocean" | "editorial" | "forest" | "mono" | "sunset" | "slate";

export type LayoutId =
  | "titleSlide"
  | "titleContent"
  | "titleOnly"
  | "sectionHeader"
  | "twoContent"
  | "comparison"
  | "blank"
  | "quote"
  | "contentCaption"
  | "pictureCaption"
  | "agenda";

export type TransitionId = "none" | "fade" | "push" | "wipe" | "morph" | "split" | "cover" | "zoom";

export type AnimationCategory = "entrance" | "emphasis" | "exit" | "motion";

export type ShapeKind =
  | "rect"
  | "roundedRect"
  | "ellipse"
  | "triangle"
  | "rightTriangle"
  | "diamond"
  | "pentagon"
  | "hexagon"
  | "octagon"
  | "trapezoid"
  | "parallelogram"
  | "arrowRight"
  | "arrowLeft"
  | "arrowUp"
  | "arrowDown"
  | "arrowLeftRight"
  | "arrowUpDown"
  | "chevron"
  | "notchedRight"
  | "star4"
  | "star5"
  | "star6"
  | "star8"
  | "burst"
  | "banner"
  | "plus"
  | "cross"
  | "heart"
  | "moon"
  | "sun"
  | "cloud"
  | "speech"
  | "thought"
  | "lightning"
  | "teardrop"
  | "donut"
  | "halfCircle";

export type PlaceholderKind = "title" | "subtitle" | "body" | "caption" | "quote" | "attribution" | "picture";

export type ElementKind = "text" | "shape" | "image" | "chart" | "table" | "ink";

export interface GradientStop {
  color: string;
  position: number;
}

export interface GradientFill {
  angle: number;
  stops: GradientStop[];
}

export type FillKind = "none" | "solid" | "gradient" | "theme";

export interface Fill {
  kind: FillKind;
  color: string;
  /** 使用主题强调色时的槽位（0-5）。 */
  themeSlot?: number;
  gradient?: GradientFill;
  /** 0-100，渲染时换算为 alpha。 */
  transparency: number;
}

export interface Stroke {
  kind: "none" | "solid";
  color: string;
  width: number;
  dash: "solid" | "dash" | "dot";
  transparency: number;
}

export interface Shadow {
  enabled: boolean;
  color: string;
  blur: number;
  offsetX: number;
  offsetY: number;
}

export interface TextSpec {
  content: string;
  /** 空字符串表示跟随主题（标题用 headingFont，其余用 bodyFont）。 */
  fontFamily: string;
  fontSize: number;
  /** 空字符串表示跟随主题正文色。 */
  color: string;
  /** 颜色留空时使用主题的次要文字色，常用于副标题 / 说明。 */
  subdued: boolean;
  /** 文本高亮色；空字符串表示无。 */
  highlight: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  align: "left" | "center" | "right" | "justify";
  valign: "top" | "middle" | "bottom";
  lineHeight: number;
  bullets: boolean;
  numbered: boolean;
  spaceAfter: number;
}

export interface ChartSeries {
  name: string;
  color: string;
  /** 使用主题强调色时的槽位；设置后忽略 color。 */
  themeSlot?: number;
  values: number[];
}

export type ChartType = "column" | "bar" | "line" | "pie";

export interface ChartSpec {
  type: ChartType;
  title: string;
  categories: string[];
  series: ChartSeries[];
  legend: boolean;
  gridlines: boolean;
  min: number;
  max: number;
}

export interface TableSpec {
  columns: string[];
  rows: string[][];
  /** 表头填充色；空字符串表示使用主题强调色。 */
  headerFill: string;
  banded: boolean;
  headerText: string;
}

export interface AnimationSpec {
  name: string;
  category: AnimationCategory;
  icon: string;
  duration: number;
  delay: number;
}

export interface InkSpec {
  points: Array<{ x: number; y: number }>;
  color: string;
  width: number;
  opacity: number;
}

export interface SlideElement {
  id: string;
  kind: ElementKind;
  shape?: ShapeKind;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  fill: Fill;
  stroke: Stroke;
  shadow: Shadow;
  text?: TextSpec;
  src?: string;
  chart?: ChartSpec;
  table?: TableSpec;
  ink?: InkSpec;
  name: string;
  placeholder?: PlaceholderKind;
  animation?: AnimationSpec;
  locked: boolean;
}

export type SlideBackground =
  | { kind: "theme" }
  | { kind: "solid"; color: string }
  | { kind: "gradient"; gradient: GradientFill };

export interface SlideComment {
  id: string;
  author: string;
  text: string;
  time: string;
}

export interface Slide {
  id: string;
  layout: LayoutId;
  section: string;
  background: SlideBackground;
  elements: SlideElement[];
  notes: string;
  transition: TransitionId;
  transitionDuration: number;
  hidden: boolean;
  comments: SlideComment[];
}

export interface DeckSize {
  w: number;
  h: number;
}

export interface Deck {
  title: string;
  themeId: ThemeId;
  size: DeckSize;
  slides: Slide[];
}

export type TabId =
  | "home"
  | "insert"
  | "draw"
  | "design"
  | "transitions"
  | "animations"
  | "slideshow"
  | "record"
  | "review"
  | "view"
  | "shapeFormat";

export type ViewMode = "normal" | "sorter" | "reading";

export type DrawTool = "select" | "pen" | "highlighter" | "eraser";

export interface Theme {
  id: ThemeId;
  name: string;
  mood: string;
  background: string;
  surface: string;
  text: string;
  muted: string;
  accents: [string, string, string, string, string, string];
  headingFont: string;
  bodyFont: string;
}

export interface LayoutElementSpec {
  kind: ElementKind;
  name: string;
  placeholder: PlaceholderKind;
  /** 归一化坐标（0-1），乘以幻灯片宽高即得绝对坐标。 */
  x: number;
  y: number;
  w: number;
  h: number;
  text?: Partial<TextSpec>;
  shape?: ShapeKind;
}

export interface LayoutSpec {
  id: LayoutId;
  name: string;
  hint: string;
  elements: LayoutElementSpec[];
}

export interface ShapeDef {
  id: ShapeKind;
  name: string;
}

export interface ShapeGroup {
  name: string;
  shapes: ShapeDef[];
}

export interface TransitionDef {
  id: TransitionId;
  name: string;
  icon: string;
}

export interface AnimationDef {
  name: string;
  category: AnimationCategory;
  icon: string;
}

export interface EditorState {
  deck: Deck;
  slideIndex: number;
  selection: string[];
  tab: TabId;
  view: ViewMode;
  zoom: number | "fit";
  dark: boolean;
  inspectorOpen: boolean;
  notesOpen: boolean;
  gridlines: boolean;
  snap: boolean;
  search: string;
  tool: DrawTool;
}
