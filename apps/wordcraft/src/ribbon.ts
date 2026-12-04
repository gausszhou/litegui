import { RibbonButton, RibbonGroup, type RibbonButtonOptions } from "@gausszhou/litegui-components";
import { icon } from "./icons";
import { FONT_FAMILIES, FONT_SIZES, STYLE_PRESETS } from "./content";

/** State flags that the ribbon needs in order to render toggle buttons. */
export interface RibbonState {
  tracking: boolean;
  commentsOpen: boolean;
  navOpen: boolean;
  ruler: boolean;
  dark: boolean;
  readingMode: boolean;
  editing: string;
  citationStyle: string;
  theme: string;
  pageColor: string;
  margins: string;
  orientation: string;
  size: string;
  columns: boolean;
  lineNumbers: boolean;
  gridlines: boolean;
  marks: boolean;
}

export type RibbonTab =
  | "home"
  | "insert"
  | "draw"
  | "design"
  | "layout"
  | "references"
  | "mailings"
  | "review"
  | "view"
  | "help";

export const RIBBON_TABS: Array<{ id: RibbonTab; label: string }> = [
  { id: "home", label: "Home" },
  { id: "insert", label: "Insert" },
  { id: "draw", label: "Draw" },
  { id: "design", label: "Design" },
  { id: "layout", label: "Layout" },
  { id: "references", label: "References" },
  { id: "mailings", label: "Mailings" },
  { id: "review", label: "Review" },
  { id: "view", label: "View" },
  { id: "help", label: "Help" }
];

type Size = "large" | "small" | "tiny";

interface ItemOptions {
  caret?: boolean;
  active?: boolean;
  popup?: string;
  hint?: string;
}

const ICON_SIZE: Record<Size, number> = { large: 26, small: 15, tiny: 16 };

/**
 * 一个命令按钮的配置。
 *
 * 图标走应用自己的 `icon()`（内联 SVG），`RibbonButton` 会沿用应用现有的 `.wc-rbtn` 类名，
 * 所以样式与 e2e 选择器都不用改；`command` / `popup` 继续落到 `data-command` / `data-popup` 上，
 * 点击仍由 `#ribbon-body` 上的事件委托统一分发。
 */
function build(
  size: Size,
  iconName: string,
  label: string,
  command: string,
  options: ItemOptions = {}
): RibbonButtonOptions {
  const px = ICON_SIZE[size];
  return {
    label,
    size,
    title: options.hint ? `${label} (${options.hint})` : label,
    icon: icon(iconName, px),
    iconSize: px,
    menu: options.caret,
    active: options.active,
    className: `wc-rbtn wc-rbtn--${size}`,
    ...(options.popup ? { popup: options.popup } : { command })
  };
}

const large = (iconName: string, label: string, command: string, options: ItemOptions = {}) =>
  build("large", iconName, label, command, options);

const small = (iconName: string, label: string, command: string, options: ItemOptions = {}) =>
  build("small", iconName, label, command, options);

const tiny = (iconName: string, label: string, command: string, options: ItemOptions = {}) =>
  build("tiny", iconName, label, command, options);

function group(
  title: string,
  build: (group: RibbonGroup) => void,
  options: { className?: string; bodyClassName?: string } = {}
): RibbonGroup {
  const ribbonGroup = new RibbonGroup({
    title,
    className: `wc-group ${options.className ?? ""}`.trim(),
    bodyClassName: options.bodyClassName
  });
  build(ribbonGroup);
  return ribbonGroup;
}

export interface RenderedRibbon {
  /** 一行组（`.wc-ribbon-row`） */
  root: HTMLElement;
  /** 这一行里的组，窄窗口溢出时按需折叠 */
  groups: RibbonGroup[];
}

/** 一行组（`.wc-ribbon-row`） */
function ribbon(groups: RibbonGroup[]): RenderedRibbon {
  const root = document.createElement("div");
  root.className = "wc-ribbon-row";
  for (const ribbonGroup of groups) root.append(ribbonGroup.root);
  return { root, groups };
}

/* ------------------------------------------------------------------ 复合控件 */

/** 字体 / 字号下拉：应用的弹层系统认 `data-popup`，值元素保留原来的 id */
function combo(className: string, id: string, value: string, popup: string, title: string): HTMLElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `wc-combo ${className}`;
  button.dataset.popup = popup;
  button.title = title;
  button.innerHTML = `<span class="wc-combo__value" id="${id}">${value}</span>${icon("chevron", 10)}`;
  return button;
}

function styleCards(): HTMLElement {
  const gallery = document.createElement("div");
  gallery.className = "wc-styles__gallery";
  for (const preset of STYLE_PRESETS) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "wc-style-card";
    card.dataset.command = "apply-style";
    card.dataset.value = preset.id;
    card.title = preset.label;
    card.innerHTML = `<span class="wc-style-card__sample" data-style-preview="${preset.id}">${preset.sample}</span>` +
      `<span class="wc-style-card__label">${preset.label}</span>`;
    gallery.append(card);
  }
  return gallery;
}

const fontGroup = () =>
  group(
    "Font",
    g => {
      g.addRow(
        [
          combo("wc-combo--font", "font-family-label", "Aptos", "font-family", "Font"),
          combo("wc-combo--size", "font-size-label", "12", "font-size", "Font Size"),
          tiny("fontGrow", "Grow Font", "font-grow"),
          tiny("fontShrink", "Shrink Font", "font-shrink"),
          tiny("changeCase", "Change Case", "change-case"),
          tiny("clearFormat", "Clear All Formatting", "clear-format"),
          tiny("fontColor", "Font Color", "font-color"),
          tiny("highlight", "Text Highlight Color", "highlight-color")
        ],
        { className: "wc-fontgroup__row" }
      );
      g.addRow(
        [
          tiny("bold", "Bold", "bold", { hint: "Ctrl+B" }),
          tiny("italic", "Italic", "italic", { hint: "Ctrl+I" }),
          tiny("underline", "Underline", "underline", { hint: "Ctrl+U" }),
          tiny("strike", "Strikethrough", "strike"),
          tiny("subscript", "Subscript", "subscript"),
          tiny("superscript", "Superscript", "superscript")
        ],
        { className: "wc-fontgroup__row" }
      );
    },
    { bodyClassName: "wc-fontgroup" }
  );

const paragraphGroup = () =>
  group("Paragraph", g => {
    g.addRow(
      [
        tiny("bullets", "Bullets", "bullets"),
        tiny("numbering", "Numbering", "numbering"),
        tiny("multilevel", "Multilevel List", "multilevel"),
        tiny("indentInc", "Increase Indent", "indent-increase"),
        tiny("indentDec", "Decrease Indent", "indent-decrease"),
        tiny("sort", "Sort", "sort")
      ],
      { className: "wc-paragraph__row" }
    );
    g.addRow(
      [
        tiny("alignLeft", "Align Left", "align-left", { hint: "Ctrl+L" }),
        tiny("alignCenter", "Center", "align-center", { hint: "Ctrl+E" }),
        tiny("alignRight", "Align Right", "align-right", { hint: "Ctrl+R" }),
        tiny("alignJustify", "Justify", "align-justify", { hint: "Ctrl+J" })
      ],
      { className: "wc-paragraph__row" }
    );
    g.addRow(
      [
        tiny("lineSpacing", "Line and Paragraph Spacing", "line-spacing"),
        tiny("shading", "Shading", "shading"),
        tiny("borders", "Borders", "borders")
      ],
      { className: "wc-paragraph__row" }
    );
  }, { bodyClassName: "wc-paragraph" });

const stylesGroup = () =>
  group(
    "Styles",
    g => {
      const styles = document.createElement("div");
      styles.className = "wc-styles";
      styles.append(styleCards());
      const more = new RibbonButton({
        label: "More styles",
        size: "tiny",
        icon: icon("chevron", 11),
        iconSize: 11,
        popup: "styles-more",
        title: "More styles",
        className: "wc-styles__more"
      });
      styles.append(more.root);
      g.addContent(styles);
    },
    { className: "wc-group--styles" }
  );

const home = (state: RibbonState): RenderedRibbon => {
  const groups = [
    group("Clipboard", g => {
      g.addButton(large("paste", "Paste", "paste", { caret: true, hint: "Ctrl+V" }));
      g.addStack([
        small("cut", "Cut", "cut", { hint: "Ctrl+X" }),
        small("copy", "Copy", "copy", { hint: "Ctrl+C" }),
        small("painter", "Format Painter", "format-painter")
      ]);
    }),
    fontGroup(),
    paragraphGroup(),
    stylesGroup(),
    group("Editing", g => {
      g.addButton(large("find", "Find", "find", { hint: "Ctrl+F" }));
      g.addStack([
        small("replace", "Replace", "replace", { hint: "Ctrl+H" }),
        small("select", "Select", "select-all")
      ]);
    })
  ];

  if (state.editing === "Suggesting") {
    groups.push(
      group("Suggesting", g => {
        g.addButton(large("trackChanges", "Track Changes", "track-changes", { active: true }));
        g.addStack([
          small("markup", "Markup", "markup"),
          small("reviewingPane", "Reviewing Pane", "reviewing-pane")
        ]);
      })
    );
  }

  return ribbon(groups);
};

/** 「一个大按钮 + 一列小按钮」是 Word 功能区的常见形态，这里收成一个简写 */
function groupWith(
  title: string,
  primary: RibbonButtonOptions,
  stack: RibbonButtonOptions[] = [],
  options: { className?: string; bodyClassName?: string } = {}
): RibbonGroup {
  return group(
    title,
    g => {
      g.addButton(primary);
      if (stack.length) g.addStack(stack);
    },
    options
  );
}

const insert = (): RenderedRibbon =>
  ribbon([
    groupWith(
      "Pages",
      large("coverPage", "Cover Page", "insert-cover", { caret: true }),
      [small("blankPage", "Blank Page", "insert-blank-page"), small("pageBreak", "Page Break", "insert-page-break")]
    ),
    groupWith("Tables", large("table", "Table", "insert-table", { caret: true }), [
      small("toc", "Table of Figures", "insert-table-of-figures")
    ]),
    groupWith("Illustrations", large("picture", "Pictures", "insert-picture"), [
      small("shape", "Shapes", "insert-shape"),
      small("smartart", "SmartArt", "insert-smartart"),
      small("chart", "Chart", "insert-chart")
    ]),
    groupWith("Links", large("link", "Link", "insert-link", { caret: true }), [
      small("bookmark", "Bookmark", "insert-bookmark"),
      small("crossref", "Cross-reference", "insert-crossref")
    ]),
    groupWith("Comments", large("comment", "Comment", "insert-comment")),
    groupWith("Header & Footer", large("header", "Header", "insert-header", { caret: true }), [
      small("footer", "Footer", "insert-footer"),
      small("pageNumber", "Page Number", "insert-page-number")
    ]),
    groupWith("Text", large("textBox", "Text Box", "insert-text-box", { caret: true }), [
      small("quickParts", "Quick Parts", "quick-parts"),
      small("wordArt", "WordArt", "word-art"),
      small("dropCap", "Drop Cap", "drop-cap")
    ]),
    groupWith("Symbols", large("equation", "Equation", "insert-equation", { caret: true }), [
      small("symbol", "Symbol", "insert-symbol")
    ])
  ]);

const draw = (): RenderedRibbon =>
  ribbon([
    groupWith("Drawing Tools", large("pen", "Pen", "draw-pen", { caret: true }), [
      small("highlighter", "Highlighter", "draw-highlighter"),
      small("eraser", "Eraser", "draw-eraser"),
      small("lasso", "Lasso Select", "draw-lasso")
    ]),
    groupWith("Convert", large("inkShape", "Ink to Shape", "draw-shape"), [
      small("equation", "Ink to Math", "draw-math")
    ]),
    groupWith("Replay", large("replay", "Ink Replay", "draw-replay")),
    groupWith("Close", large("close", "Close Ink Tools", "draw-close"))
  ]);

const design = (): RenderedRibbon =>
  ribbon([
    groupWith("Document Formatting", large("theme", "Themes", "themes", { caret: true }), [
      small("colors", "Colors", "theme-colors"),
      small("fonts", "Fonts", "theme-fonts"),
      small("spacing", "Paragraph Spacing", "theme-spacing"),
      small("effects", "Effects", "theme-effects")
    ]),
    groupWith("Page Background", large("watermark", "Watermark", "watermark", { caret: true }), [
      small("pageColor", "Page Color", "page-color"),
      small("borders", "Page Borders", "page-borders")
    ]),
    groupWith("Close", large("close", "Close Header and Footer", "close-header-footer"))
  ]);

const layout = (state: RibbonState): RenderedRibbon =>
  ribbon([
    groupWith("Page Setup", large("margins", "Margins", "margins", { caret: true }), [
      small("orientation", "Orientation", "orientation"),
      small("pageSize", "Size", "page-size"),
      small("columns", "Columns", "columns")
    ]),
    groupWith("Breaks", large("breaks", "Breaks", "breaks", { caret: true }), [
      small("lineNumbers", "Line Numbers", "line-numbers", { active: state.lineNumbers }),
      small("hyphenation", "Hyphenation", "hyphenation")
    ]),
    groupWith("Paragraph", large("indentInc", "Indent", "paragraph-indent", { caret: true }), [
      small("spacing", "Spacing", "paragraph-spacing")
    ]),
    groupWith("Arrange", large("position", "Position", "position", { caret: true }), [
      small("wrap", "Wrap Text", "wrap-text"),
      small("selectionPane", "Selection Pane", "selection-pane")
    ]),
    groupWith("Show", large("ruler", "Ruler", "ruler", { active: state.ruler }))
  ]);

const references = (state: RibbonState): RenderedRibbon =>
  ribbon([
    groupWith("Table of Contents", large("toc", "Table of Contents", "insert-toc", { caret: true }), [
      small("update", "Update Table", "update-toc"),
      small("addText", "Add Text", "add-toc-text")
    ]),
    groupWith("Footnotes", large("footnote", "Insert Footnote", "insert-footnote"), [
      small("nextFootnote", "Next Footnote", "next-footnote"),
      small("showNotes", "Show Notes", "show-notes")
    ]),
    groupWith("Research", large("researcher", "Researcher", "researcher")),
    groupWith("Citations & Bibliography", large("citation", "Insert Citation", "insert-citation", { caret: true }), [
      small("sources", "Manage Sources", "manage-sources"),
      small("bibStyle", `Style: ${state.citationStyle}`, "citation-style", { caret: true }),
      small("index", "Bibliography", "insert-bibliography")
    ]),
    groupWith("Captions", large("captions", "Insert Caption", "insert-caption"), [
      small("crossref", "Cross-reference", "insert-crossref")
    ]),
    groupWith("Index", large("index", "Mark Entry", "mark-index"), [
      small("update", "Update Index", "update-index")
    ]),
    groupWith("Table of Authorities", large("authorities", "Mark Citation", "mark-authority"), [
      small("update", "Update Table", "update-authorities")
    ])
  ]);

const mailings = (): RenderedRibbon =>
  ribbon([
    group("Create", g => {
      g.addButton(large("envelopes", "Envelopes", "mail-envelopes"));
      g.addButton(large("labels", "Labels", "mail-labels"));
    }),
    groupWith("Start Mail Merge", large("merge", "Start Mail Merge", "start-mail-merge", { caret: true }), [
      small("recipients", "Select Recipients", "select-recipients"),
      small("address", "Edit Recipient List", "edit-recipients")
    ]),
    groupWith("Write & Insert Fields", large("mergeField", "Insert Merge Field", "insert-merge-field", { caret: true }), [
      small("highlight", "Highlight Merge Fields", "highlight-merge-fields"),
      small("greeting", "Greeting Line", "greeting-line"),
      small("address", "Address Block", "address-block")
    ]),
    groupWith("Preview Results", large("preview", "Preview Results", "preview-results")),
    groupWith("Finish", large("finish", "Finish & Merge", "finish-merge", { caret: true }))
  ]);

const review = (state: RibbonState): RenderedRibbon =>
  ribbon([
    groupWith("Proofing", large("spelling", "Spelling & Grammar", "spelling", { hint: "F7" }), [
      small("thesaurus", "Thesaurus", "thesaurus"),
      small("wordCount", "Word Count", "word-count"),
      small("readAloud", "Read Aloud", "read-aloud"),
      small("accessibility", "Check Accessibility", "accessibility")
    ]),
    groupWith("Comments", large("newComment", "New Comment", "insert-comment"), [
      small("deleteComment", "Delete", "delete-comment"),
      small("nextFootnote", "Previous", "prev-comment"),
      small("nextFootnote", "Next", "next-comment"),
      small("showComments", "Show Comments", "show-comments", { active: state.commentsOpen })
    ]),
    groupWith("Tracking", large("trackChanges", "Track Changes", "track-changes", { active: state.tracking }), [
      small("markup", "Markup", "markup"),
      small("reviewingPane", "Reviewing Pane", "reviewing-pane"),
      small("accept", "Accept", "accept-change", { caret: true }),
      small("reject", "Reject", "reject-change", { caret: true })
    ]),
    groupWith("Compare", large("compare", "Compare", "compare-documents")),
    groupWith("Protect", large("protect", "Block Authors", "block-authors"), [
      small("restrict", "Restrict Editing", "restrict-editing")
    ])
  ]);

const view = (state: RibbonState): RenderedRibbon =>
  ribbon([
    groupWith("Views", large("readMode", "Read Mode", "read-mode", { active: state.readingMode }), [
      small("printLayout", "Print Layout", "print-layout"),
      small("webLayout", "Web Layout", "web-layout"),
      small("outline", "Outline", "outline-view"),
      small("draft", "Draft", "draft-view")
    ]),
    groupWith("Show", large("ruler", "Ruler", "ruler", { active: state.ruler }), [
      small("navPane", "Navigation Pane", "navigation-pane", { active: state.navOpen }),
      small("gridlines", "Gridlines", "gridlines", { active: state.gridlines }),
      small("marks", "Formatting Marks", "formatting-marks", { active: state.marks }),
      small("theme", "Dark Mode", "dark-mode", { active: state.dark })
    ]),
    groupWith("Zoom", large("zoom", "Zoom", "zoom-dialog"), [
      small("onePage", "One Page", "zoom-one-page"),
      small("multiPage", "Multiple Pages", "zoom-multiple-pages"),
      small("pageWidth", "Page Width", "zoom-page-width")
    ]),
    groupWith("Window", large("newWindow", "New Window", "new-window"), [
      small("arrange", "Arrange All", "arrange-all"),
      small("split", "Split", "split-window")
    ]),
    groupWith("Macros", large("macros", "Macros", "macros"))
  ]);

const help = (): RenderedRibbon =>
  ribbon([
    groupWith("WordCraft Help", large("info", "Help", "help-topics"), [
      small("search", "Search Help", "search-help"),
      small("external", "Contact Support", "contact-support")
    ]),
    groupWith("What's New", large("star", "What's New", "whats-new")),
    groupWith("Keyboard", large("keyboard", "Keyboard Shortcuts", "shortcuts")),
    groupWith("About", large("info", "About WordCraft", "about"))
  ]);

const renderers: Record<RibbonTab, (state: RibbonState) => RenderedRibbon> = {
  home,
  insert,
  draw,
  design,
  layout,
  references,
  mailings,
  review,
  view,
  help
};

/** 渲染当前标签页的一条 ribbon（组全部由 `RibbonGroup` 构建） */
export function renderRibbon(tab: RibbonTab, state: RibbonState): RenderedRibbon {
  return renderers[tab](state);
}

export function fontPopupEntries(current?: string): Array<Record<string, unknown>> {
  return FONT_FAMILIES.map(family => ({
    label: family,
    checked: current === family,
    command: "set-font",
    value: family
  }));
}

export function sizePopupEntries(current?: string): Array<Record<string, unknown>> {
  return FONT_SIZES.map(size => ({
    label: String(size),
    checked: current === String(size),
    command: "set-font-size",
    value: String(size)
  }));
}
