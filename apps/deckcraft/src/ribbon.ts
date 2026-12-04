import { RibbonButton, RibbonGroup, type RibbonButtonOptions } from "@gausszhou/litegui-components";
import { icon } from "./icons";
import { ANIMATION_GROUPS, LAYOUTS, SHAPE_GROUPS, TRANSITIONS, SLIDE_SIZES } from "./layouts";
import { paintShapePreview } from "./render";
import { FONT_CHOICES, THEMES, themeById } from "./themes";
import type { EditorState, SlideElement, Theme } from "./types";

/* ------------------------------------------------------------------ 基础控件 */

interface ButtonOptions {
  active?: boolean;
  disabled?: boolean;
  menu?: boolean;
  title?: string;
  className?: string;
  swatch?: string;
}

/** 应用自己的分发契约：菜单走 `data-menu`，普通命令走 `data-action` */
function actionAttrs(action: string, menu?: boolean): Record<string, string> {
  return menu ? { "data-menu": action } : { "data-action": action };
}

function buttonOptions(
  size: "large" | "small" | "tiny",
  action: string,
  iconName: string,
  label: string,
  options: ButtonOptions = {}
): RibbonButtonOptions {
  const px = size === "large" ? 26 : size === "small" ? 15 : 16;
  const classes = ["dc-rb-btn", `dc-rb-btn--${size}`];
  if (options.className) classes.push(options.className);
  return {
    label,
    size,
    title: options.title ?? label,
    icon: icon(iconName, px),
    iconSize: px,
    menu: options.menu,
    active: options.active,
    disabled: options.disabled,
    swatch: options.swatch,
    className: classes.join(" "),
    attrs: actionAttrs(action, options.menu)
  };
}

const large = (action: string, iconName: string, label: string, options: ButtonOptions = {}) =>
  buttonOptions("large", action, iconName, label, options);

const small = (action: string, iconName: string, label: string, options: ButtonOptions = {}) =>
  buttonOptions("small", action, iconName, label, options);

/** 只有图标的方形开关（原来是 `.dc-rb-toggle`），`menu` 时会带箭头和色块 */
function toggle(
  action: string,
  iconName: string,
  label: string,
  active: boolean,
  size = 16,
  options: { menu?: boolean; swatch?: string } = {}
): RibbonButtonOptions {
  return {
    label,
    size: "tiny",
    title: label,
    icon: icon(iconName, size),
    iconSize: size,
    active,
    menu: options.menu,
    swatch: options.swatch,
    className: `dc-rb-toggle${options.menu ? " dc-rb-toggle--menu" : ""}`,
    attrs: actionAttrs(action, options.menu)
  };
}

/** 行内分隔线（占位元素，和按钮混排在同一行里） */
function sep(): HTMLElement {
  const element = document.createElement("span");
  element.className = "lg-ribbon-group__separator";
  element.setAttribute("role", "separator");
  return element;
}

/** 把一段画廊 / 复合控件的 HTML 变成元素，交给 RibbonGroup 的内容区 */
function el(html: string): HTMLElement {
  const template = document.createElement("template");
  template.innerHTML = html.trim();
  return (template.content.firstElementChild as HTMLElement) ?? document.createElement("span");
}

function group(
  label: string,
  build: (group: RibbonGroup) => void,
  options: { className?: string; bodyClassName?: string } = {}
): RibbonGroup {
  const ribbonGroup = new RibbonGroup({
    title: label,
    className: `dc-rb-group ${options.className ?? ""}`.trim(),
    bodyClassName: options.bodyClassName
  });
  build(ribbonGroup);
  return ribbonGroup;
}

/** 组内容是一段现成 HTML（画廊、计时控件、尺寸输入框……）时用这个 */
function groupHtml(
  label: string,
  html: string,
  options: { className?: string; bodyClassName?: string } = {}
): RibbonGroup {
  return group(label, g => g.addContent(el(html)), options);
}

function fontSelect(value: string): string {
  const current = value || "";
  const options = FONT_CHOICES.map(
    font => `<option value="${font}" ${font === current ? "selected" : ""}>${font}</option>`
  ).join("");
  return `<select class="dc-rb-select" data-field="fontFamily" title="Font">
    <option value="" ${current === "" ? "selected" : ""}>Theme font</option>
    ${options}
  </select>`;
}

function fontSizeBox(value: number | ""): string {
  return `<input class="dc-rb-size" data-field="fontSize" type="number" min="6" max="400" step="1" value="${
    value === "" ? "" : Math.round(value)
  }" title="Font size" />`;
}

/* ------------------------------------------------------------------ 画廊 */

export function themeGalleryWeb(activeThemeId: string): string {
  return `<div class="dc-theme-gallery">${THEMES.map(theme => {
    const active = theme.id === activeThemeId;
    const bars = theme.accents
      .slice(0, 4)
      .map(color => `<span style="background:${color}"></span>`)
      .join("");
    return `<button type="button" class="dc-theme-tile ${active ? "is-active" : ""}" data-theme="${theme.id}" title="${
      theme.name
    }">
      <span class="dc-theme-tile__preview" style="background:${theme.background}">
        <span class="dc-theme-tile__lines">
          <span style="background:${theme.text};width:72%"></span>
          <span style="background:${theme.muted};width:52%"></span>
        </span>
        <span class="dc-theme-tile__bars">${bars}</span>
      </span>
      <span class="dc-theme-tile__name">${theme.name}</span>
    </button>`;
  }).join("")}</div>`;
}

export function layoutGallery(): string {
  const tile = (layoutId: string, name: string, hint: string): string => {
    const layout = LAYOUTS.find(item => item.id === layoutId);
    const elements = (layout?.elements ?? [])
      .map(
        element =>
          `<span class="dc-layout-tile__bar" style="left:${element.x * 100}%;top:${element.y * 100}%;width:${
            element.w * 100
          }%;height:${element.h * 100}%;background:${element.placeholder === "title" ? "#8a94a6" : "#c8cedb"}"></span>`
      )
      .join("");
    return `<button type="button" class="dc-layout-tile" data-layout="${layoutId}" title="${hint}">
      <span class="dc-layout-tile__preview">${elements}</span>
      <span class="dc-layout-tile__name">${name}</span>
    </button>`;
  };
  return `<div class="dc-layout-gallery">${LAYOUTS.map(layout => tile(layout.id, layout.name, layout.hint)).join(
    ""
  )}</div>`;
}

export function shapeGallery(onlyGroup?: string): string {
  return SHAPE_GROUPS.filter(gallery => !onlyGroup || gallery.name === onlyGroup)
    .map(
      gallery => `<div class="dc-shape-group">
        <div class="dc-shape-group__title">${gallery.name}</div>
        <div class="dc-shape-grid">
          ${gallery.shapes
            .map(
              shape =>
                `<button type="button" class="dc-shape-tile" data-shape="${shape.id}" title="${shape.name}">
                  <canvas class="dc-shape-canvas" data-shape="${shape.id}" width="34" height="34"></canvas>
                  <span class="dc-shape-tile__name">${shape.name}</span>
                </button>`
            )
            .join("")}
        </div>
      </div>`
    )
    .join("");
}

export function decorateShapeTiles(root: ParentNode, theme: Theme): void {
  root.querySelectorAll<HTMLCanvasElement>(".dc-shape-canvas").forEach(canvas => {
    const shape = canvas.dataset["shape"];
    if (!shape) return;
    paintShapePreview(
      canvas,
      shape as never,
      theme.accents[1],
      theme.background === "#ffffff" ? "#f4f5f7" : theme.surface,
      34
    );
  });
}

export function transitionGallery(current: string): string {
  return `<div class="dc-transition-gallery">${TRANSITIONS.map(
    transition =>
      `<button type="button" class="dc-transition-tile ${
        transition.id === current ? "is-active" : ""
      }" data-transition="${transition.id}" title="${transition.name}">
        <span class="dc-transition-tile__icon">${icon(transition.icon, 22)}</span>
        <span class="dc-transition-tile__name">${transition.name}</span>
      </button>`
  ).join("")}</div>`;
}

export function animationGallery(activeName?: string): string {
  return `<div class="dc-animation-gallery">${ANIMATION_GROUPS.map(
    gallery => `<div class="dc-animation-group">
      <div class="dc-animation-group__title">${gallery.label}</div>
      <div class="dc-animation-grid">
        ${gallery.items
          .map(
            animation =>
              `<button type="button" class="dc-animation-tile ${
                animation.name === activeName ? "is-active" : ""
              }" data-animation="${animation.name}" title="${animation.name}">
                <span class="dc-animation-tile__icon">${icon(animation.icon, 18)}</span>
                <span class="dc-animation-tile__name">${animation.name}</span>
              </button>`
          )
          .join("")}
      </div>
    </div>`
  ).join("")}</div>`;
}

export function quickStyleGallery(theme: Theme): string {
  const styles = [
    { name: "Accent 1", fill: theme.accents[0], shadow: true },
    { name: "Accent 2", fill: theme.accents[1], shadow: true },
    { name: "Accent 3", fill: theme.accents[2], shadow: true },
    { name: "Accent 4", fill: theme.accents[3], shadow: true },
    { name: "Accent 5", fill: theme.accents[4], shadow: true },
    { name: "Accent 6", fill: theme.accents[5], shadow: true },
    { name: "Subtle", fill: theme.surface, shadow: false },
    { name: "Outline", fill: "transparent", shadow: false }
  ];
  return `<div class="dc-quick-styles">${styles
    .map(
      (style, index) =>
        `<button type="button" class="dc-quick-style" data-quick-style="${index}" title="${style.name}">
          <span class="dc-quick-style__box" style="background:${style.fill};${
          style.fill === "transparent" ? `border:2px solid ${theme.accents[1]}` : ""
        };${style.shadow ? "box-shadow:0 6px 14px rgba(15,23,42,.22)" : ""}"></span>
          <span class="dc-quick-style__name">${style.name}</span>
        </button>`
    )
    .join("")}</div>`;
}

export function smartArtGallery(): string {
  const tiles = [
    {
      id: "process",
      name: "Process",
      html: `<span class="dc-sa-bar" style="left:6%"></span><span class="dc-sa-arrow">›</span><span class="dc-sa-bar" style="left:42%"></span><span class="dc-sa-arrow">›</span><span class="dc-sa-bar" style="left:78%"></span>`
    },
    {
      id: "cycle",
      name: "Cycle",
      html: `<span class="dc-sa-circle" style="left:10%"></span><span class="dc-sa-circle" style="left:42%"></span><span class="dc-sa-circle" style="left:74%"></span>`
    },
    {
      id: "list",
      name: "List",
      html: `<span class="dc-sa-line"></span><span class="dc-sa-line"></span><span class="dc-sa-line"></span>`
    },
    {
      id: "pyramid",
      name: "Pyramid",
      html: `<span class="dc-sa-tri" style="width:44%"></span><span class="dc-sa-tri" style="width:66%"></span><span class="dc-sa-tri" style="width:88%"></span>`
    }
  ];
  return `<div class="dc-smartart-gallery">${tiles
    .map(
      tile =>
        `<button type="button" class="dc-smartart-tile" data-smartart="${tile.id}" title="${tile.name}">
          <span class="dc-smartart-tile__preview">${tile.html}</span>
          <span class="dc-smartart-tile__name">${tile.name}</span>
        </button>`
    )
    .join("")}</div>`;
}

export function tableSizePicker(): string {
  let cells = "";
  for (let row = 1; row <= 8; row += 1) {
    for (let column = 1; column <= 8; column += 1) {
      cells += `<button type="button" class="dc-table-cell" data-table-size="${column}x${row}" title="${column} × ${row}"></button>`;
    }
  }
  return `<div class="dc-table-picker"><div class="dc-table-picker__grid">${cells}</div><div class="dc-table-picker__hint">Insert table</div></div>`;
}

/* ------------------------------------------------------------------ Tabs */

interface TabDef {
  id: string;
  label: string;
}

const BASE_TABS: TabDef[] = [
  { id: "home", label: "Home" },
  { id: "insert", label: "Insert" },
  { id: "draw", label: "Draw" },
  { id: "design", label: "Design" },
  { id: "transitions", label: "Transitions" },
  { id: "animations", label: "Animations" },
  { id: "slideshow", label: "Slide Show" },
  { id: "record", label: "Record" },
  { id: "review", label: "Review" },
  { id: "view", label: "View" }
];

/* ------------------------------------------------------------------ 面板内容 */

function homeTab(state: EditorState, elements: SlideElement[]): RibbonGroup[] {
  const first = elements[0];
  const text = first?.text;
  const theme = themeById(state.deck.themeId);
  const fillSwatch = first
    ? first.fill.kind === "theme"
      ? theme.accents[(first.fill.themeSlot ?? 0) % 6]
      : first.fill.color
    : theme.accents[1];
  const textColor = text?.color || theme.text;

  return [
    group("Clipboard", g => {
      g.addButton(large("paste", "paste", "Paste"));
      g.addStack([
        small("cut", "cut", "Cut", { title: "Cut (Ctrl+X)" }),
        small("copy", "copy", "Copy", { title: "Copy (Ctrl+C)" }),
        small("formatPainter", "formatPainter", "Format Painter")
      ]);
    }),
    group("Slides", g => {
      g.addButton(large("newSlide", "newSlide", "New Slide"));
      g.addStack([
        small("layout", "layout", "Layout", { menu: true }),
        small("reset", "reset", "Reset"),
        small("section", "section", "Section", { menu: true })
      ]);
    }),
    group(
      "Font",
      g => {
        g.addRow(
          [
            el(fontSelect(text?.fontFamily ?? "")),
            el(fontSizeBox(text?.fontSize ?? "")),
            toggle("growFont", "plus", "Increase font size", false, 13),
            toggle("shrinkFont", "minus", "Decrease font size", false, 13)
          ],
          { className: "dc-rb-row" }
        );
        g.addRow(
          [
            toggle("bold", "bold", "Bold (Ctrl+B)", Boolean(text?.bold)),
            toggle("italic", "italic", "Italic (Ctrl+I)", Boolean(text?.italic)),
            toggle("underline", "underline", "Underline (Ctrl+U)", Boolean(text?.underline)),
            toggle("strike", "strike", "Strikethrough", Boolean(text?.strike)),
            sep(),
            toggle("fontColor", "fontColor", "Font Color", false, 16, { menu: true, swatch: textColor }),
            toggle("highlight", "highlight", "Text Highlight", false, 16, {
              menu: true,
              swatch: text?.highlight || "#fff3a3"
            }),
            sep(),
            toggle("superscript", "superscript", "Superscript", false, 14),
            toggle("subscript", "subscript", "Subscript", false, 14)
          ],
          { className: "dc-rb-row" }
        );
      },
      { bodyClassName: "dc-rb-font" }
    ),
    group(
      "Paragraph",
      g => {
        g.addRow(
          [
            toggle("alignLeft", "alignLeft", "Align Left", text?.align === "left"),
            toggle("alignCenter", "alignCenter", "Center", text?.align === "center"),
            toggle("alignRight", "alignRight", "Align Right", text?.align === "right"),
            toggle("alignJustify", "alignJustify", "Justify", text?.align === "justify"),
            sep(),
            toggle("bullets", "bullets", "Bullets", Boolean(text?.bullets)),
            toggle("numbering", "numbering", "Numbering", Boolean(text?.numbered)),
            toggle("lineSpacing", "lineSpacing", "Line Spacing", false, 16, { menu: true })
          ],
          { className: "dc-rb-row" }
        );
        g.addRow(
          [
            toggle("textDirection", "textDirection", "Text Direction", false, 16, { menu: true }),
            toggle("textAlignTop", "chevronDown", "Align Top", text?.valign === "top", 13),
            toggle("textAlignMiddle", "minus", "Align Middle", text?.valign === "middle", 13),
            toggle("textAlignBottom", "chevronRight", "Align Bottom", text?.valign === "bottom", 13)
          ],
          { className: "dc-rb-row" }
        );
      },
      { bodyClassName: "dc-rb-font" }
    ),
    group("Insert", g => {
      g.addButton(large("picture", "picture", "Picture"));
      g.addButton(large("shapes", "shapes", "Shapes", { menu: true }));
      g.addButton(large("textBox", "textBox", "Text Box"));
    }),
    group("Drawing", g => {
      g.addButton(large("arrange", "arrange", "Arrange", { menu: true }));
      g.addButton(large("quickStyles", "quickStyles", "Quick Styles", { menu: true }));
      g.addStack([
        small("shapeFill", "shapeFill", "Shape Fill", { menu: true, swatch: fillSwatch }),
        small("shapeOutline", "shapeOutline", "Shape Outline", { menu: true }),
        small("shapeEffects", "shapeEffects", "Shape Effects", { menu: true })
      ]);
    }),
    group("Ideas", g => g.addButton(large("designIdeas", "designIdeas", "Design Ideas")))
  ];
}

function insertTab(): RibbonGroup[] {
  return [
    group("Tables", g => g.addButton(large("insertTable", "table", "Table", { menu: true }))),
    group("Images", g => {
      g.addButton(large("insertPicture", "picture", "Pictures"));
      g.addButton(large("insertShapes", "shapes", "Shapes", { menu: true }));
    }),
    group("Illustrations", g => {
      g.addButton(large("insertIcons", "icons", "Icons", { menu: true }));
      g.addButton(large("insertChart", "chart", "Chart"));
      g.addButton(large("insertSmartArt", "smartart", "SmartArt", { menu: true }));
    }),
    group("Text", g => {
      g.addButton(large("insertTextBox", "textBox", "Text Box"));
      g.addButton(large("insertWordArt", "wordart", "WordArt"));
      g.addStack([
        small("insertHeaderFooter", "headerFooter", "Header & Footer"),
        small("insertDate", "date", "Date & Time"),
        small("insertLink", "link", "Link")
      ]);
    }),
    group("Media & more", g =>
      g.addStack([
        small("insertComment", "comment", "Comment"),
        small("insertEquation", "equation", "Equation"),
        small(
          "insertVideo",
          "video",
          "Video",
          { disabled: true, title: "Video is not available in this demo" }
        ),
        small("insertAudio", "audio", "Audio", { disabled: true, title: "Audio is not available in this demo" })
      ])
    )
  ];
}

function drawTab(state: EditorState): RibbonGroup[] {
  return [
    group("Drawing tools", g => {
      g.addButton(large("toolSelect", "cursor", "Select", { active: state.tool === "select" }));
      g.addButton(large("toolPen", "pen", "Pen", { active: state.tool === "pen" }));
      g.addButton(large("toolHighlighter", "highlighter", "Highlighter", { active: state.tool === "highlighter" }));
      g.addButton(large("toolEraser", "eraser", "Eraser", { active: state.tool === "eraser" }));
    }),
    group("Convert", g => {
      g.addButton(large("drawToShapes", "shapes", "Ink to Shapes", { disabled: true }));
      g.addButton(large("clearInk", "trash", "Clear Ink", { title: "Clear ink on this slide" }));
    }),
    group("Assist", g => {
      g.addButton(large("toolLasso", "lasso", "Lasso", { disabled: true }));
      g.addButton(large("ruler", "ruler", "Ruler", { disabled: true }));
    })
  ];
}

function variantGallery(theme: Theme): string {
  return `<div class="dc-variant-gallery">${["Auto", "Light", "Dark", "Contrast"]
    .map(
      (name, index) =>
        `<button type="button" class="dc-variant-tile" data-variant="${index}" title="${name}">
          <span class="dc-variant-tile__preview" style="background:${
            index === 0 ? theme.background : index === 1 ? "#ffffff" : index === 2 ? "#1a1f27" : "#0b1120"
          }"><span style="background:${theme.accents[index % 6]}"></span></span>
          <span class="dc-variant-tile__name">${name}</span>
        </button>`
    )
    .join("")}</div>`;
}

function designTab(state: EditorState): RibbonGroup[] {
  const theme = themeById(state.deck.themeId);
  return [
    groupHtml("Themes", themeGalleryWeb(state.deck.themeId), { className: "dc-rb-group--wide" }),
    groupHtml("Variants", variantGallery(theme), { className: "dc-rb-group--wide" }),
    group("Customize", g => {
      g.addButton(large("slideSize", "slideSize", "Slide Size", { menu: true }));
      g.addButton(large("background", "background", "Background", { menu: true }));
    }),
    group("Ideas", g => g.addButton(large("designIdeas", "designIdeas", "Design Ideas")))
  ];
}

function transitionsTab(state: EditorState): RibbonGroup[] {
  const slide = state.deck.slides[state.slideIndex];
  const timing = `<div class="dc-rb-column">
    <label class="dc-rb-field">Duration
      <input class="dc-rb-number" type="number" data-field="transitionDuration" min="0.1" max="5" step="0.1" value="${
        slide?.transitionDuration ?? 0.7
      }" /> s
    </label>
    <div class="dc-rb-row">
      <button type="button" class="dc-btn dc-btn--small" data-action="applyTransitionAll">Apply To All</button>
      <label class="dc-rb-check"><input type="checkbox" checked disabled /> On Click</label>
    </div>
  </div>`;
  return [
    groupHtml("Transition", transitionGallery(slide?.transition ?? "none"), { className: "dc-rb-group--wide" }),
    groupHtml("Timing", timing),
    group("Preview", g => {
      g.addButton(large("previewTransition", "play", "Preview"));
      g.addButton(small("transitionOptions", "settings", "Options", { menu: true }));
    })
  ];
}

function animationsTab(state: EditorState): RibbonGroup[] {
  const elements = state.deck.slides[state.slideIndex]?.elements ?? [];
  const activeName = elements.flatMap(element => (element.animation ? [element.animation.name] : [])).find(Boolean);
  const timing = `<div class="dc-rb-column">
    <label class="dc-rb-field">Duration
      <input class="dc-rb-number" type="number" data-field="animationDuration" min="0.1" max="5" step="0.1" value="${
        elements.find(element => element.animation)?.animation?.duration ?? 0.5
      }" /> s
    </label>
    <div class="dc-rb-row">
      <button type="button" class="dc-btn dc-btn--small" data-action="animationPane">Pane</button>
      <button type="button" class="dc-btn dc-btn--small" data-action="removeAnimation">Remove</button>
    </div>
  </div>`;
  return [
    groupHtml("Animation", animationGallery(activeName), { className: "dc-rb-group--wide" }),
    groupHtml("Timing", timing),
    group("Preview", g => g.addButton(large("previewAnimation", "play", "Preview")))
  ];
}

function slideshowTab(state: EditorState, presenter: boolean): RibbonGroup[] {
  return [
    group("Start Slide Show", g => {
      g.addButton(large("showStart", "playStart", "From Beginning"));
      g.addButton(large("showCurrent", "playCurrent", "From Current Slide"));
      g.addButton(large("showPresenter", "presenter", "Presenter View", { active: presenter }));
    }),
    group("Set Up", g => {
      g.addButton(large("rehearse", "rehearse", "Rehearse Timings"));
      g.addButton(
        large("hideSlide", "hideSlide", state.deck.slides[state.slideIndex]?.hidden ? "Unhide Slide" : "Hide Slide")
      );
      g.addButton(large("setupShow", "setupShow", "Set Up Slide Show"));
    }),
    group("Monitors", g => {
      g.addContent(
        el(`<label class="dc-rb-check"><input type="checkbox" data-field="usePresenter" ${
          presenter ? "checked" : ""
        } /> Use Presenter View</label>`)
      );
      g.addContent(el(`<label class="dc-rb-check"><input type="checkbox" data-field="showLoop" /> Loop until Esc</label>`));
    })
  ];
}

function recordTab(): RibbonGroup[] {
  return [
    group("Record", g => {
      g.addButton(large("recordStart", "record", "From Beginning", { disabled: true }));
      g.addButton(large("recordCurrent", "playCurrent", "From Current", { disabled: true }));
      g.addButton(large("recordPresenter", "presenter", "Presenter", { disabled: true }));
    }),
    group("Options", g => {
      g.addButton(large("recordNarration", "audio", "Narrations", { disabled: true }));
      g.addButton(large("recordCameo", "video", "Cameo", { disabled: true }));
    }),
    groupHtml(
      "Info",
      `<p class="dc-rb-note">Recording is not part of this demo. Use Rehearse Timings to track slide durations.</p>`
    )
  ];
}

function reviewTab(state: EditorState): RibbonGroup[] {
  const comments = state.deck.slides.reduce((sum, slide) => sum + slide.comments.length, 0);
  return [
    group("Comments", g => {
      g.addButton(large("newComment", "comment", "New Comment"));
      g.addButton(large("showComments", "comments", `Comments (${comments})`));
    }),
    group("Proofing", g => {
      g.addButton(large("spellcheck", "spellcheck", "Spelling"));
      g.addButton(large("thesaurus", "thesaurus", "Thesaurus"));
    }),
    group("Accessibility", g => {
      g.addButton(large("accessibility", "accessibility", "Check Accessibility"));
      g.addButton(large("compare", "compare", "Compare"));
    })
  ];
}

function viewTab(state: EditorState, actions: { toggleDark: string; formatPane: boolean }): RibbonGroup[] {
  return [
    group("Presentation Views", g => {
      g.addButton(large("viewNormal", "normalView", "Normal", { active: state.view === "normal" }));
      g.addButton(large("viewSorter", "sorterView", "Slide Sorter", { active: state.view === "sorter" }));
      g.addButton(large("viewReading", "readingView", "Reading View", { active: state.view === "reading" }));
    }),
    group("Show", g => {
      g.addButton(large("toggleNotes", "notes", "Notes", { active: state.notesOpen }));
      g.addButton(large("toggleGridlines", "gridlines", "Gridlines", { active: state.gridlines }));
    }),
    group("Zoom", g => {
      g.addButton(large("zoomMenu", "zoomIn", "Zoom", { menu: true }));
      g.addButton(large("zoomFit", "fit", "Fit to Window"));
    }),
    group("Window", g => {
      g.addButton(large(actions.toggleDark, state.dark ? "light" : "dark", state.dark ? "Light Mode" : "Dark Mode"));
      g.addButton(large("toggleInspector", "formatPane", "Format Pane", { active: actions.formatPane }));
    })
  ];
}

function shapeFormatTab(state: EditorState, elements: SlideElement[]): RibbonGroup[] {
  const first = elements[0];
  const width = first ? (first.w / 120).toFixed(2) : "";
  const height = first ? (first.h / 120).toFixed(2) : "";
  const size = `<div class="dc-rb-col-pair">
    <label class="dc-rb-field">Height <input class="dc-rb-number" data-field="heightIn" type="number" step="0.01" value="${height}" /> in</label>
    <label class="dc-rb-field">Width <input class="dc-rb-number" data-field="widthIn" type="number" step="0.01" value="${width}" /> in</label>
  </div>`;
  return [
    group("Shape Styles", g => {
      g.addButton(large("shapeFill", "shapeFill", "Shape Fill", { menu: true }));
      g.addButton(large("shapeOutline", "shapeOutline", "Shape Outline", { menu: true }));
      g.addButton(large("shapeEffects", "shapeEffects", "Shape Effects", { menu: true }));
      g.addButton(large("quickStyles", "quickStyles", "Quick Styles", { menu: true }));
    }),
    group("Arrange", g => {
      g.addButton(large("arrange", "arrange", "Arrange", { menu: true }));
      g.addButton(large("selectionPane", "selectionPane", "Selection Pane"));
      g.addButton(large("align", "align", "Align", { menu: true }));
      g.addButton(large("rotate", "rotate", "Rotate", { menu: true }));
    }),
    groupHtml("Size", size),
    group("Format", g =>
      g.addButton(large("toggleInspector", "formatPane", "Format Pane", { active: state.inspectorOpen }))
    )
  ];
}

function bodyForTab(state: EditorState, elements: SlideElement[], presenter: boolean): RibbonGroup[] {
  switch (state.tab) {
    case "home":
      return homeTab(state, elements);
    case "insert":
      return insertTab();
    case "draw":
      return drawTab(state);
    case "design":
      return designTab(state);
    case "transitions":
      return transitionsTab(state);
    case "animations":
      return animationsTab(state);
    case "slideshow":
      return slideshowTab(state, presenter);
    case "record":
      return recordTab();
    case "review":
      return reviewTab(state);
    case "view":
      return viewTab(state, { toggleDark: "toggleDark", formatPane: state.inspectorOpen });
    case "shapeFormat":
      return shapeFormatTab(state, elements);
    default:
      return homeTab(state, elements);
  }
}

/* ------------------------------------------------------------------ 入口 */

export interface RenderedRibbon {
  /** 标签栏 `<nav class="dc-tabs">` */
  tabs: HTMLElement;
  /** 一条 ribbon `<div class="dc-ribbon-body">` */
  body: HTMLElement;
  /** 这一页的组，窄窗口溢出时可按需折叠 */
  groups: RibbonGroup[];
}

export function renderRibbon(
  state: EditorState,
  elements: SlideElement[],
  options: { presenter: boolean }
): RenderedRibbon {
  const tabs = [...BASE_TABS];
  if (elements.length) tabs.push({ id: "shapeFormat", label: "Shape Format" });

  const nav = document.createElement("nav");
  nav.className = "dc-tabs";
  nav.setAttribute("role", "tablist");
  for (const tab of tabs) {
    const active = tab.id === state.tab;
    const button = new RibbonButton({
      label: tab.label,
      size: "small",
      className: `dc-tab${tab.id === "shapeFormat" ? " dc-tab--contextual" : ""}`,
      active,
      attrs: { "data-tab": tab.id, role: "tab", "aria-selected": String(active) }
    });
    nav.append(button.root);
  }

  const groups = bodyForTab(state, elements, options.presenter);
  const body = document.createElement("div");
  body.className = "dc-ribbon-body";
  for (const ribbonGroup of groups) body.append(ribbonGroup.root);

  return { tabs: nav, body, groups };
}

export { SLIDE_SIZES };
