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
}

function largeButton(action: string, iconName: string, label: string, options: ButtonOptions = {}): string {
  const classes = ["dc-rb-btn", "dc-rb-btn--large"];
  if (options.active) classes.push("is-active");
  if (options.disabled) classes.push("is-disabled");
  if (options.className) classes.push(options.className);
  const attribute = options.menu ? `data-menu="${action}"` : `data-action="${action}"`;
  return `<button type="button" class="${classes.join(" ")}" ${attribute} title="${options.title ?? label}" ${
    options.disabled ? "disabled" : ""
  }>
    <span class="dc-rb-btn__icon">${icon(iconName, 26)}</span>
    <span class="dc-rb-btn__label">${label}</span>
    ${options.menu ? `<span class="dc-rb-caret">${icon("chevronDown", 9)}</span>` : ""}
  </button>`;
}

function smallButton(action: string, iconName: string, label: string, options: ButtonOptions = {}): string {
  const classes = ["dc-rb-btn", "dc-rb-btn--small"];
  if (options.active) classes.push("is-active");
  if (options.disabled) classes.push("is-disabled");
  const attribute = options.menu ? `data-menu="${action}"` : `data-action="${action}"`;
  return `<button type="button" class="${classes.join(" ")}" ${attribute} title="${options.title ?? label}" ${
    options.disabled ? "disabled" : ""
  }>
    <span class="dc-rb-btn__icon">${icon(iconName, 15)}</span>
    <span class="dc-rb-btn__text">${label}</span>
    ${options.menu ? `<span class="dc-rb-caret">${icon("chevronDown", 8)}</span>` : ""}
  </button>`;
}

function toggleButton(action: string, iconName: string, label: string, active: boolean, size = 16): string {
  return `<button type="button" class="dc-rb-toggle ${
    active ? "is-active" : ""
  }" data-action="${action}" title="${label}" aria-pressed="${active}">
    ${icon(iconName, size)}
  </button>`;
}

function menuToggle(action: string, iconName: string, label: string, active: boolean, swatch = ""): string {
  return `<button type="button" class="dc-rb-toggle dc-rb-toggle--menu ${
    active ? "is-active" : ""
  }" data-menu="${action}" title="${label}">
    ${icon(iconName, 16)}
    ${swatch ? `<span class="dc-rb-toggle__swatch" style="--swatch:${swatch}"></span>` : ""}
    <span class="dc-rb-caret">${icon("chevronDown", 8)}</span>
  </button>`;
}

function group(label: string, body: string, extraClass = ""): string {
  return `<div class="dc-rb-group ${extraClass}"><div class="dc-rb-group__body">${body}</div><div class="dc-rb-group__label">${label}</div></div>`;
}

function stack(...items: string[]): string {
  return `<div class="dc-rb-stack">${items.join("")}</div>`;
}

function separator(): string {
  return `<span class="dc-rb-sep"></span>`;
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

function homeTab(state: EditorState, elements: SlideElement[]): string {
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
    group(
      "Clipboard",
      stack(
        `<div class="dc-rb-stack-row">${largeButton("paste", "paste", "Paste")}${stack(
          smallButton("cut", "cut", "Cut", { title: "Cut (Ctrl+X)" }),
          smallButton("copy", "copy", "Copy", { title: "Copy (Ctrl+C)" }),
          smallButton("formatPainter", "formatPainter", "Format Painter")
        )}</div>`
      )
    ),
    group(
      "Slides",
      `<div class="dc-rb-stack-row">${largeButton("newSlide", "newSlide", "New Slide")}${stack(
        smallButton("layout", "layout", "Layout", { menu: true }),
        smallButton("reset", "reset", "Reset"),
        smallButton("section", "section", "Section", { menu: true })
      )}</div>`
    ),
    group(
      "Font",
      `<div class="dc-rb-font">
        <div class="dc-rb-row">
          ${fontSelect(text?.fontFamily ?? "")}
          ${fontSizeBox(text?.fontSize ?? "")}
          ${toggleButton("growFont", "plus", "Increase font size", false, 13)}
          ${toggleButton("shrinkFont", "minus", "Decrease font size", false, 13)}
        </div>
        <div class="dc-rb-row">
          ${toggleButton("bold", "bold", "Bold (Ctrl+B)", Boolean(text?.bold))}
          ${toggleButton("italic", "italic", "Italic (Ctrl+I)", Boolean(text?.italic))}
          ${toggleButton("underline", "underline", "Underline (Ctrl+U)", Boolean(text?.underline))}
          ${toggleButton("strike", "strike", "Strikethrough", Boolean(text?.strike))}
          ${separator()}
          ${menuToggle("fontColor", "fontColor", "Font Color", false, textColor)}
          ${menuToggle("highlight", "highlight", "Text Highlight", false, text?.highlight || "#fff3a3")}
          ${separator()}
          ${toggleButton("superscript", "superscript", "Superscript", false, 14)}
          ${toggleButton("subscript", "subscript", "Subscript", false, 14)}
        </div>
      </div>`
    ),
    group(
      "Paragraph",
      `<div class="dc-rb-font">
        <div class="dc-rb-row">
          ${toggleButton("alignLeft", "alignLeft", "Align Left", text?.align === "left")}
          ${toggleButton("alignCenter", "alignCenter", "Center", text?.align === "center")}
          ${toggleButton("alignRight", "alignRight", "Align Right", text?.align === "right")}
          ${toggleButton("alignJustify", "alignJustify", "Justify", text?.align === "justify")}
          ${separator()}
          ${toggleButton("bullets", "bullets", "Bullets", Boolean(text?.bullets))}
          ${toggleButton("numbering", "numbering", "Numbering", Boolean(text?.numbered))}
          ${menuToggle("lineSpacing", "lineSpacing", "Line Spacing", false)}
        </div>
        <div class="dc-rb-row">
          ${menuToggle("textDirection", "textDirection", "Text Direction", false)}
          ${toggleButton("textAlignTop", "chevronDown", "Align Top", text?.valign === "top", 13)}
          ${toggleButton("textAlignMiddle", "minus", "Align Middle", text?.valign === "middle", 13)}
          ${toggleButton("textAlignBottom", "chevronRight", "Align Bottom", text?.valign === "bottom", 13)}
        </div>
      </div>`
    ),
    group(
      "Insert",
      `${largeButton("picture", "picture", "Picture")}${largeButton("shapes", "shapes", "Shapes", {
        menu: true
      })}${largeButton("textBox", "textBox", "Text Box")}`
    ),
    group(
      "Drawing",
      `${largeButton("arrange", "arrange", "Arrange", { menu: true })}${largeButton(
        "quickStyles",
        "quickStyles",
        "Quick Styles",
        {
          menu: true
        }
      )}${stack(
        menuButtonSmall("shapeFill", "shapeFill", "Shape Fill", fillSwatch),
        menuButtonSmall("shapeOutline", "shapeOutline", "Shape Outline"),
        menuButtonSmall("shapeEffects", "shapeEffects", "Shape Effects")
      )}`
    ),
    group("Ideas", largeButton("designIdeas", "designIdeas", "Design Ideas"))
  ].join("");
}

function menuButtonSmall(action: string, iconName: string, label: string, swatch = ""): string {
  return `<button type="button" class="dc-rb-btn dc-rb-btn--small" data-menu="${action}" title="${label}">
    <span class="dc-rb-btn__icon">${icon(iconName, 15)}</span>
    <span class="dc-rb-btn__text">${label}</span>
    ${swatch ? `<span class="dc-rb-swatch" style="--swatch:${swatch}"></span>` : ""}
    <span class="dc-rb-caret">${icon("chevronDown", 8)}</span>
  </button>`;
}

function insertTab(): string {
  return [
    group("Tables", largeButton("insertTable", "table", "Table", { menu: true })),
    group(
      "Images",
      `${largeButton("insertPicture", "picture", "Pictures")}${largeButton("insertShapes", "shapes", "Shapes", {
        menu: true
      })}`
    ),
    group(
      "Illustrations",
      `${largeButton("insertIcons", "icons", "Icons", { menu: true })}${largeButton(
        "insertChart",
        "chart",
        "Chart"
      )}${largeButton("insertSmartArt", "smartart", "SmartArt", { menu: true })}`
    ),
    group(
      "Text",
      `${largeButton("insertTextBox", "textBox", "Text Box")}${largeButton(
        "insertWordArt",
        "wordart",
        "WordArt"
      )}${stack(
        smallButton("insertHeaderFooter", "headerFooter", "Header & Footer"),
        smallButton("insertDate", "date", "Date & Time"),
        smallButton("insertLink", "link", "Link")
      )}`
    ),
    group(
      "Media & more",
      `${stack(
        smallButton("insertComment", "comment", "Comment"),
        smallButton("insertEquation", "equation", "Equation"),
        smallButton("insertVideo", "video", "Video", { disabled: true, title: "Video is not available in this demo" }),
        smallButton("insertAudio", "audio", "Audio", { disabled: true, title: "Audio is not available in this demo" })
      )}`
    )
  ].join("");
}

function drawTab(state: EditorState): string {
  return [
    group(
      "Drawing tools",
      `${largeButton("toolSelect", "cursor", "Select", { active: state.tool === "select" })}${largeButton(
        "toolPen",
        "pen",
        "Pen",
        {
          active: state.tool === "pen"
        }
      )}${largeButton("toolHighlighter", "highlighter", "Highlighter", {
        active: state.tool === "highlighter"
      })}${largeButton("toolEraser", "eraser", "Eraser", { active: state.tool === "eraser" })}`
    ),
    group(
      "Convert",
      `${largeButton("drawToShapes", "shapes", "Ink to Shapes", { disabled: true })}${largeButton(
        "clearInk",
        "trash",
        "Clear Ink",
        { title: "Clear ink on this slide" }
      )}`
    ),
    group(
      "Assist",
      `${largeButton("toolLasso", "lasso", "Lasso", { disabled: true })}${largeButton("ruler", "ruler", "Ruler", {
        disabled: true
      })}`
    )
  ].join("");
}

function designTab(state: EditorState): string {
  const theme = themeById(state.deck.themeId);
  return [
    group("Themes", themeGalleryWeb(state.deck.themeId), "dc-rb-group--wide"),
    group(
      "Variants",
      `<div class="dc-variant-gallery">${["Auto", "Light", "Dark", "Contrast"]
        .map(
          (name, index) =>
            `<button type="button" class="dc-variant-tile" data-variant="${index}" title="${name}">
              <span class="dc-variant-tile__preview" style="background:${
                index === 0 ? theme.background : index === 1 ? "#ffffff" : index === 2 ? "#1a1f27" : "#0b1120"
              }"><span style="background:${theme.accents[index % 6]}"></span></span>
              <span class="dc-variant-tile__name">${name}</span>
            </button>`
        )
        .join("")}</div>`
    ),
    group(
      "Customize",
      `${largeButton("slideSize", "slideSize", "Slide Size", { menu: true })}${largeButton(
        "background",
        "background",
        "Background",
        {
          menu: true
        }
      )}`
    ),
    group("Ideas", largeButton("designIdeas", "designIdeas", "Design Ideas"))
  ].join("");
}

function transitionsTab(state: EditorState): string {
  const slide = state.deck.slides[state.slideIndex];
  return [
    group("Transition", transitionGallery(slide?.transition ?? "none"), "dc-rb-group--wide"),
    group(
      "Timing",
      `<div class="dc-rb-column">
        <label class="dc-rb-field">Duration
          <input class="dc-rb-number" type="number" data-field="transitionDuration" min="0.1" max="5" step="0.1" value="${
            slide?.transitionDuration ?? 0.7
          }" /> s
        </label>
        <div class="dc-rb-row">
          <button type="button" class="dc-btn dc-btn--small" data-action="applyTransitionAll">Apply To All</button>
          <label class="dc-rb-check"><input type="checkbox" checked disabled /> On Click</label>
        </div>
      </div>`
    ),
    group(
      "Preview",
      `${largeButton("previewTransition", "play", "Preview")}${smallButton("transitionOptions", "settings", "Options", {
        menu: true
      })}`
    )
  ].join("");
}

function animationsTab(state: EditorState): string {
  const elements = state.deck.slides[state.slideIndex]?.elements ?? [];
  const activeName = elements.flatMap(element => (element.animation ? [element.animation.name] : [])).find(Boolean);
  return [
    group("Animation", animationGallery(activeName), "dc-rb-group--wide"),
    group(
      "Timing",
      `<div class="dc-rb-column">
        <label class="dc-rb-field">Duration
          <input class="dc-rb-number" type="number" data-field="animationDuration" min="0.1" max="5" step="0.1" value="${
            elements.find(element => element.animation)?.animation?.duration ?? 0.5
          }" /> s
        </label>
        <div class="dc-rb-row">
          <button type="button" class="dc-btn dc-btn--small" data-action="animationPane">Pane</button>
          <button type="button" class="dc-btn dc-btn--small" data-action="removeAnimation">Remove</button>
        </div>
      </div>`
    ),
    group("Preview", largeButton("previewAnimation", "play", "Preview"))
  ].join("");
}

function slideshowTab(state: EditorState, presenter: boolean): string {
  return [
    group(
      "Start Slide Show",
      `${largeButton("showStart", "playStart", "From Beginning")}${largeButton(
        "showCurrent",
        "playCurrent",
        "From Current Slide"
      )}${largeButton("showPresenter", "presenter", "Presenter View", { active: presenter })}`
    ),
    group(
      "Set Up",
      `${largeButton("rehearse", "rehearse", "Rehearse Timings")}${largeButton(
        "hideSlide",
        "hideSlide",
        state.deck.slides[state.slideIndex]?.hidden ? "Unhide Slide" : "Hide Slide"
      )}${largeButton("setupShow", "setupShow", "Set Up Slide Show")}`
    ),
    group(
      "Monitors",
      `<label class="dc-rb-check"><input type="checkbox" data-field="usePresenter" ${
        presenter ? "checked" : ""
      } /> Use Presenter View</label>
       <label class="dc-rb-check"><input type="checkbox" data-field="showLoop" /> Loop until Esc</label>`
    )
  ].join("");
}

function recordTab(): string {
  return [
    group(
      "Record",
      `${largeButton("recordStart", "record", "From Beginning", { disabled: true })}${largeButton(
        "recordCurrent",
        "playCurrent",
        "From Current",
        {
          disabled: true
        }
      )}${largeButton("recordPresenter", "presenter", "Presenter", { disabled: true })}`
    ),
    group(
      "Options",
      `${largeButton("recordNarration", "audio", "Narrations", { disabled: true })}${largeButton(
        "recordCameo",
        "video",
        "Cameo",
        { disabled: true }
      )}`
    ),
    group(
      "Info",
      `<p class="dc-rb-note">Recording is not part of this demo. Use Rehearse Timings to track slide durations.</p>`
    )
  ].join("");
}

function reviewTab(state: EditorState): string {
  const comments = state.deck.slides.reduce((sum, slide) => sum + slide.comments.length, 0);
  return [
    group(
      "Comments",
      `${largeButton("newComment", "comment", "New Comment")}${largeButton(
        "showComments",
        "comments",
        `Comments (${comments})`
      )}`
    ),
    group(
      "Proofing",
      `${largeButton("spellcheck", "spellcheck", "Spelling")}${largeButton("thesaurus", "thesaurus", "Thesaurus")}`
    ),
    group(
      "Accessibility",
      `${largeButton("accessibility", "accessibility", "Check Accessibility")}${largeButton(
        "compare",
        "compare",
        "Compare"
      )}`
    )
  ].join("");
}

function viewTab(state: EditorState, actions: { toggleDark: string; formatPane: boolean }): string {
  return [
    group(
      "Presentation Views",
      `${largeButton("viewNormal", "normalView", "Normal", { active: state.view === "normal" })}${largeButton(
        "viewSorter",
        "sorterView",
        "Slide Sorter",
        { active: state.view === "sorter" }
      )}${largeButton("viewReading", "readingView", "Reading View", { active: state.view === "reading" })}`
    ),
    group(
      "Show",
      `${largeButton("toggleNotes", "notes", "Notes", { active: state.notesOpen })}${largeButton(
        "toggleGridlines",
        "gridlines",
        "Gridlines",
        {
          active: state.gridlines
        }
      )}`
    ),
    group(
      "Zoom",
      `${largeButton("zoomMenu", "zoomIn", "Zoom", { menu: true })}${largeButton("zoomFit", "fit", "Fit to Window")}`
    ),
    group(
      "Window",
      `${largeButton(
        actions.toggleDark,
        state.dark ? "light" : "dark",
        state.dark ? "Light Mode" : "Dark Mode"
      )}${largeButton("toggleInspector", "formatPane", "Format Pane", { active: actions.formatPane })}`
    )
  ].join("");
}

function shapeFormatTab(state: EditorState, elements: SlideElement[]): string {
  const first = elements[0];
  const width = first ? (first.w / 120).toFixed(2) : "";
  const height = first ? (first.h / 120).toFixed(2) : "";
  return [
    group(
      "Shape Styles",
      `${largeButton("shapeFill", "shapeFill", "Shape Fill", { menu: true })}${largeButton(
        "shapeOutline",
        "shapeOutline",
        "Shape Outline",
        {
          menu: true
        }
      )}${largeButton("shapeEffects", "shapeEffects", "Shape Effects", { menu: true })}${largeButton(
        "quickStyles",
        "quickStyles",
        "Quick Styles",
        {
          menu: true
        }
      )}`
    ),
    group(
      "Arrange",
      `${largeButton("arrange", "arrange", "Arrange", { menu: true })}${largeButton(
        "selectionPane",
        "selectionPane",
        "Selection Pane"
      )}${largeButton("align", "align", "Align", { menu: true })}${largeButton("rotate", "rotate", "Rotate", {
        menu: true
      })}`
    ),
    group(
      "Size",
      `<div class="dc-rb-col-pair">
        <label class="dc-rb-field">Height <input class="dc-rb-number" data-field="heightIn" type="number" step="0.01" value="${height}" /> in</label>
        <label class="dc-rb-field">Width <input class="dc-rb-number" data-field="widthIn" type="number" step="0.01" value="${width}" /> in</label>
      </div>`
    ),
    group("Format", largeButton("toggleInspector", "formatPane", "Format Pane", { active: state.inspectorOpen }))
  ].join("");
}

function bodyForTab(state: EditorState, elements: SlideElement[], presenter: boolean): string {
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

export function renderRibbon(state: EditorState, elements: SlideElement[], options: { presenter: boolean }): string {
  const tabs = [...BASE_TABS];
  if (elements.length) tabs.push({ id: "shapeFormat", label: "Shape Format" });
  const tabsHtml = `<nav class="dc-tabs" role="tablist">${tabs
    .map(tab => {
      const active = tab.id === state.tab;
      return `<button type="button" role="tab" aria-selected="${active}" class="dc-tab ${
        tab.id === "shapeFormat" ? "dc-tab--contextual" : ""
      } ${active ? "is-active" : ""}" data-tab="${tab.id}">${tab.label}</button>`;
    })
    .join("")}</nav>`;
  const body = `<div class="dc-ribbon-body">${bodyForTab(state, elements, options.presenter)}</div>`;
  return tabsHtml + body;
}

export { SLIDE_SIZES };
