import type { AppApi, FillTarget, StylesTab } from "./app-api";
import { formatPica, formatPt, swatchById, swatchHex } from "./color";
import { pageNumberLabel, spreadLabel, spreadPages, storyById } from "./document";
import { fontLabel, frameIconName, iconButton, section, swatchChip, swatchMeta, escapeHtml } from "./ui";
import { icon } from "./icons";
import type { Frame } from "./types";

const FONT_OPTIONS = [
  ["Times-Roman", "Times Roman"],
  ["Times-Bold", "Times Bold"],
  ["Times-Italic", "Times Italic"],
  ["Times-BoldItalic", "Times Bold Italic"],
  ["Helvetica", "Helvetica"],
  ["Helvetica-Bold", "Helvetica Bold"],
  ["Helvetica-Oblique", "Helvetica Oblique"],
  ["Helvetica-BoldOblique", "Helvetica Bold Oblique"]
] as const;

const KIND_LABEL: Record<string, string> = {
  text: "Text frame",
  image: "Image frame",
  rect: "Rectangle",
  ellipse: "Ellipse",
  line: "Rule"
};

function framePageLabel(app: AppApi, frame: Frame): string {
  return `Page ${pageNumberLabel(app.doc, frame.pageId)}`;
}

function frameHead(app: AppApi, frame: Frame): string {
  return `<div class="dc-frame-head">
    <span class="dc-frame-kind">${icon(frameIconName(frame), 15)}</span>
    <div class="dc-frame-title"><b>${escapeHtml(frame.name)}</b><span>${
    KIND_LABEL[frame.kind] ?? frame.kind
  } · ${framePageLabel(app, frame)}</span></div>
    <button class="dc-icon-btn" data-action="toggle-frame-lock" title="${frame.locked ? "Unlock" : "Lock"}">${icon(
    frame.locked ? "lock" : "unlock",
    14
  )}</button>
  </div>`;
}

function transformSection(frame: Frame): string {
  const dis = frame.locked ? " disabled" : "";
  return section(
    "Transform",
    `<div class="dc-grid2">
      <label class="dc-field"><span class="dc-field-label">X</span><input class="dc-input" data-prop="x" value="${formatPica(
        frame.x
      )}" spellcheck="false"${dis} /></label>
      <label class="dc-field"><span class="dc-field-label">Y</span><input class="dc-input" data-prop="y" value="${formatPica(
        frame.y
      )}" spellcheck="false"${dis} /></label>
      <label class="dc-field"><span class="dc-field-label">W</span><input class="dc-input" data-prop="w" value="${formatPica(
        frame.w
      )}" spellcheck="false"${dis} /></label>
      <label class="dc-field"><span class="dc-field-label">H</span><input class="dc-input" data-prop="h" value="${formatPica(
        frame.h
      )}" spellcheck="false"${dis} /></label>
    </div>
    <div class="dc-row dc-row--tight">
      <span class="dc-row-label">Rotate</span>
      <span class="dc-input-wrap dc-input-wrap--short"><input class="dc-input dc-input--num" data-prop="rotation" value="${
        frame.rotation
      }"${dis} /><span class="dc-input-suffix">°</span></span>
      <span class="dc-spacer"></span>
      <button class="dc-icon-btn" data-action="rotate-ccw" title="Rotate 90° counter-clockwise">${icon(
        "rotate",
        13
      )}</button>
      <button class="dc-icon-btn" data-action="rotate-cw" title="Rotate 90° clockwise">${icon(
        "rotate",
        13,
        "is-flipped"
      )}</button>
    </div>`,
    iconButton("more", "transform-menu", "Transform options")
  );
}

function appearanceSection(app: AppApi, frame: Frame): string {
  const fill = swatchById(app.doc, frame.fillId);
  const stroke = swatchById(app.doc, frame.strokeId);
  const corners =
    frame.kind === "rect" || frame.kind === "image"
      ? `<div class="dc-row dc-row--tight"><span class="dc-row-label">Corners</span><div class="dc-segmented dc-segmented--wide">
          ${(["none", "rounded", "bevel", "inset"] as const)
            .map(
              corner =>
                `<button class="dc-seg${
                  frame.corner === corner ? " is-active" : ""
                }" data-action="corner" data-corner="${corner}">${corner}</button>`
            )
            .join("")}
        </div></div>`
      : "";
  return section(
    "Appearance",
    `<div class="dc-row">
      <span class="dc-row-label">Fill</span>
      <button class="dc-swatch-btn" data-action="choose-fill">${swatchChip(app.doc, frame.fillId, 15)}<span>${
      fill ? escapeHtml(fill.name) : "[None]"
    }</span></button>
      <button class="dc-text-btn" data-action="clear-fill">None</button>
    </div>
    <div class="dc-row">
      <span class="dc-row-label">Stroke</span>
      <button class="dc-swatch-btn" data-action="choose-stroke">${swatchChip(app.doc, frame.strokeId, 15)}<span>${
      stroke ? escapeHtml(stroke.name) : "[None]"
    }</span></button>
      <span class="dc-input-wrap dc-input-wrap--short"><input class="dc-input dc-input--num" data-prop="strokeWeight" value="${formatPt(
        frame.strokeWeight,
        2
      )}" /><span class="dc-input-suffix">pt</span></span>
    </div>
    <div class="dc-row">
      <span class="dc-row-label">Opacity</span>
      <input class="dc-range" type="range" min="0" max="100" step="1" value="${Math.round(
        frame.opacity * 100
      )}" data-prop="opacity" />
      <span class="dc-row-value" data-opacity-value>${Math.round(frame.opacity * 100)}%</span>
    </div>
    ${corners}`,
    iconButton("more", "appearance-menu", "Appearance options")
  );
}

function textFrameSection(frame: Frame): string {
  const inset = frame.inset ?? [0, 0, 0, 0];
  return section(
    "Text Frame",
    `<div class="dc-grid2">
      <label class="dc-field"><span class="dc-field-label">Columns</span><input class="dc-input dc-input--num" data-prop="columns" value="${
        frame.columns ?? 1
      }" min="1" max="8" /></label>
      <label class="dc-field"><span class="dc-field-label">Gutter</span><input class="dc-input" data-prop="gutter" value="${formatPica(
        frame.gutter ?? 12
      )}" spellcheck="false" /></label>
    </div>
    <div class="dc-inset-grid">
      <span class="dc-inset-label">Inset</span>
      ${(["top", "right", "bottom", "left"] as const)
        .map(
          (side, index) =>
            `<input class="dc-input dc-input--tiny" data-prop="inset-${side}" value="${formatPica(
              inset[index]
            )}" title="${side}" spellcheck="false" />`
        )
        .join("")}
    </div>
    <div class="dc-row dc-row--tight">
      <span class="dc-row-label">Align</span>
      <div class="dc-segmented">
        ${(["top", "center", "bottom"] as const)
          .map(
            value =>
              `<button class="dc-seg${
                (frame.verticalAlign ?? "top") === value ? " is-active" : ""
              }" data-action="valign" data-valign="${value}" title="Align ${value}">${icon(
                value === "top" ? "alignTop" : value === "center" ? "alignMiddle" : "alignBottom",
                13
              )}</button>`
          )
          .join("")}
      </div>
      <label class="dc-check"><input type="checkbox" data-prop="alignBaseline" ${
        frame.alignBaseline ? "checked" : ""
      } /><span>Baseline grid</span></label>
    </div>
    <button class="dc-wide-btn" data-action="text-frame-options">Text Frame Options…</button>`
  );
}

function paragraphSection(app: AppApi, frame: Frame): string {
  const style = app.styleOfFrame(frame);
  if (!style) return "";
  const styleOptions = app.doc.paragraphStyles
    .map(
      item =>
        `<option value="${item.id}" ${storyFirstStyle(app, frame) === item.id ? "selected" : ""}>${escapeHtml(
          item.name
        )}</option>`
    )
    .join("");
  const fontOptions = FONT_OPTIONS.map(
    ([value, label]) => `<option value="${value}" ${style.font === value ? "selected" : ""}>${label}</option>`
  ).join("");
  const alignButton = (align: string, iconName: string) =>
    `<button class="dc-seg${
      style.align === align ? " is-active" : ""
    }" data-action="text-align" data-align="${align}" title="${align}">${icon(iconName, 13)}</button>`;
  return section(
    "Paragraph",
    `<label class="dc-field dc-field--stack"><span class="dc-field-label">Paragraph Style</span>
      <select class="dc-select" data-style-select>${styleOptions}</select></label>
    <label class="dc-field dc-field--stack"><span class="dc-field-label">Font</span>
      <select class="dc-select" data-style-prop="font">${fontOptions}</select></label>
    <div class="dc-grid3">
      <label class="dc-field"><span class="dc-field-label">Size</span><input class="dc-input dc-input--num" data-style-prop="size" value="${formatPt(
        style.size
      )}" /></label>
      <label class="dc-field"><span class="dc-field-label">Leading</span><input class="dc-input dc-input--num" data-style-prop="leading" value="${formatPt(
        style.leading
      )}" /></label>
      <label class="dc-field"><span class="dc-field-label">Tracking</span><input class="dc-input dc-input--num" data-style-prop="tracking" value="${formatPt(
        style.tracking,
        0
      )}" /></label>
    </div>
    <div class="dc-row dc-row--tight">
      <span class="dc-row-label">Align</span>
      <div class="dc-segmented">
        ${alignButton("left", "alignLeft")}
        ${alignButton("center", "alignCenter")}
        ${alignButton("right", "alignRight")}
        ${alignButton("justify", "alignJustify")}
      </div>
      <span class="dc-spacer"></span>
      <button class="dc-swatch-btn dc-swatch-btn--compact" data-action="text-colour" title="Paragraph colour">${swatchChip(
        app.doc,
        style.fillId,
        13
      )}</button>
    </div>
    <div class="dc-grid3">
      <label class="dc-field"><span class="dc-field-label">First line</span><input class="dc-input dc-input--num" data-style-prop="firstLineIndent" value="${formatPica(
        style.firstLineIndent
      )}" /></label>
      <label class="dc-field"><span class="dc-field-label">Before</span><input class="dc-input dc-input--num" data-style-prop="spaceBefore" value="${formatPt(
        style.spaceBefore
      )}" /></label>
      <label class="dc-field"><span class="dc-field-label">After</span><input class="dc-input dc-input--num" data-style-prop="spaceAfter" value="${formatPt(
        style.spaceAfter
      )}" /></label>
    </div>
    <div class="dc-check-grid">
      <label class="dc-check"><input type="checkbox" data-style-prop="hyphenate" ${
        style.hyphenate ? "checked" : ""
      } /><span>Hyphenate</span></label>
      <label class="dc-check"><input type="checkbox" data-style-prop="opticalMargin" ${
        style.opticalMargin ? "checked" : ""
      } /><span>Optical margin</span></label>
    </div>
    <label class="dc-field dc-field--stack"><span class="dc-field-label">Composer</span>
      <select class="dc-select" data-style-prop="composer">
        <option value="adobe" ${style.composer === "adobe" ? "selected" : ""}>Adobe Paragraph Composer</option>
        <option value="single" ${style.composer === "single" ? "selected" : ""}>Single-line Composer</option>
      </select>
    </label>`,
    `<button class="dc-mini-link" data-action="edit-style">Edit style…</button>`
  );
}

function storyFirstStyle(app: AppApi, frame: Frame): string | null {
  const story = storyById(app.doc, frame.storyId);
  return story?.paragraphs[0]?.styleId ?? null;
}

function wrapSection(frame: Frame): string {
  const modes: Array<[string, string, string]> = [
    ["none", "wrapNone", "No text wrap"],
    ["box", "wrapBox", "Wrap around bounding box"],
    ["shape", "wrapShape", "Wrap around object shape"],
    ["jump", "wrapJump", "Jump object"],
    ["invert", "wrapInvert", "Invert wrap"]
  ];
  return section(
    "Text Wrap",
    `<div class="dc-wrap-modes">
      ${modes
        .map(
          ([mode, iconName, title]) =>
            `<button class="dc-wrap-btn${
              frame.wrap.mode === mode ? " is-active" : ""
            }" data-action="wrap-mode" data-mode="${mode}" title="${title}">${icon(iconName, 16)}</button>`
        )
        .join("")}
    </div>
    <div class="dc-row dc-row--tight">
      <span class="dc-row-label">Offset</span>
      <span class="dc-input-wrap dc-input-wrap--short"><input class="dc-input dc-input--num" data-wrap-prop="offset" value="${formatPica(
        frame.wrap.offset
      )}" spellcheck="false" ${frame.wrap.mode === "none" ? "disabled" : ""} /></span>
      <span class="dc-spacer"></span>
      <span class="dc-row-label">Sides</span>
      <select class="dc-select dc-select--tiny" data-wrap-prop="sides" ${frame.wrap.mode === "none" ? "disabled" : ""}>
        <option value="both" ${frame.wrap.sides === "both" ? "selected" : ""}>Both</option>
        <option value="left" ${frame.wrap.sides === "left" ? "selected" : ""}>Left</option>
        <option value="right" ${frame.wrap.sides === "right" ? "selected" : ""}>Right</option>
      </select>
    </div>
    <p class="dc-note">${
      frame.wrap.mode === "none"
        ? "Objects behind this frame run through it."
        : "Text in frames behind this object wraps around it."
    }</p>`
  );
}

function quickActions(frame: Frame): string {
  const buttons: Array<[string, string, string]> = [
    ["duplicate-selected", "duplicate", "Duplicate"],
    ["delete-selected", "trash", "Delete"],
    ["toggle-frame-lock", frame.locked ? "unlock" : "lock", frame.locked ? "Unlock" : "Lock"],
    ["bring-front", "bringFront", "Bring to front"],
    ["send-back", "sendBack", "Send to back"]
  ];
  if (frame.kind === "text") buttons.splice(4, 0, ["fill-placeholder", "text", "Placeholder text"]);
  return section(
    "Quick Actions",
    `<div class="dc-actions">${buttons
      .map(
        ([action, iconName, label]) =>
          `<button class="dc-action" data-action="${action}">${icon(iconName, 14)}<span>${label}</span></button>`
      )
      .join("")}</div>`
  );
}

function alignSection(): string {
  const items: Array<[string, string, string]> = [
    ["left", "alignLeft", "Align left"],
    ["center", "alignCenter", "Align centre"],
    ["right", "alignRight", "Align right"],
    ["top", "alignTop", "Align top"],
    ["middle", "alignMiddle", "Align middle"],
    ["bottom", "alignBottom", "Align bottom"],
    ["distribute", "distributeH", "Distribute horizontally"]
  ];
  return section(
    "Align & Distribute",
    `<div class="dc-actions dc-actions--icons">${items
      .map(
        ([align, iconName, label]) =>
          `<button class="dc-action dc-action--icon" data-action="align-selection" data-align="${align}" title="${label}">${icon(
            iconName,
            15
          )}</button>`
      )
      .join("")}</div>`
  );
}

function propertiesPanel(app: AppApi): string {
  const frames = app.activeFrames();
  if (frames.length === 0) return documentPanel(app);
  if (frames.length > 1) {
    return `<div class="dc-panel-scroll">
      <div class="dc-frame-head">
        <span class="dc-frame-kind">${icon("group", 15)}</span>
        <div class="dc-frame-title"><b>${frames.length} objects selected</b><span>${frames
      .map(frame => escapeHtml(frame.name))
      .slice(0, 3)
      .join(" · ")}${frames.length > 3 ? " …" : ""}</span></div>
      </div>
      ${alignSection()}
      ${section(
        "Position",
        `<div class="dc-note">Use the align buttons to line the selection up. Transform fields are available for a single object.</div>`,
        iconButton("more", "transform-menu", "Transform options")
      )}
      ${quickActions(frames[0])}
    </div>`;
  }
  const frame = frames[0];
  return `<div class="dc-panel-scroll">
    ${frameHead(app, frame)}
    ${transformSection(frame)}
    ${appearanceSection(app, frame)}
    ${frame.kind === "text" ? textFrameSection(frame) : ""}
    ${frame.kind === "text" ? paragraphSection(app, frame) : ""}
    ${frame.kind !== "line" ? wrapSection(frame) : ""}
    ${quickActions(frame)}
  </div>`;
}

function documentPanel(app: AppApi): string {
  const doc = app.doc;
  const spread = app.spread();
  const rows = spread
    .map(page => {
      const pageFrames = doc.frames.filter(frame => frame.pageId === page.id);
      return `<div class="dc-content-group">
        <div class="dc-content-head"><span>Page ${page.number}</span><span>${pageFrames.length} objects</span></div>
        ${pageFrames
          .map(frame => {
            const composed = app.layout.frames[frame.id];
            const overset = composed?.overset ? `<span class="dc-badge dc-badge--warn">overset</span>` : "";
            return `<button class="dc-content-row${
              app.selection.includes(frame.id) ? " is-selected" : ""
            }" data-action="select-frame" data-frame-id="${frame.id}">${icon(
              frameIconName(frame),
              13
            )}<span>${escapeHtml(frame.name)}</span>${overset}</button>`;
          })
          .join("")}
      </div>`;
    })
    .join("");
  return `<div class="dc-panel-scroll">
    <div class="dc-doc-head">
      <div><b>${escapeHtml(doc.name)}</b><span>${doc.pages.length} pages · A4 · ${spreadLabel(spread)}</span></div>
      <button class="dc-icon-btn" data-action="document-menu" title="Document options">${icon("more", 14)}</button>
    </div>
    ${section(
      "Document Setup",
      `<div class="dc-grid2">
        <label class="dc-field"><span class="dc-field-label">Page width</span><input class="dc-input" value="210 mm" disabled /></label>
        <label class="dc-field"><span class="dc-field-label">Page height</span><input class="dc-input" value="297 mm" disabled /></label>
      </div>
      <div class="dc-subhead">Margins</div>
      <div class="dc-grid2">
        ${(["top", "right", "bottom", "left"] as const)
          .map(
            side =>
              `<label class="dc-field"><span class="dc-field-label">${
                side[0].toUpperCase() + side.slice(1)
              }</span><input class="dc-input" data-doc-field="margin-${side}" value="${formatPica(
                doc.margins[side]
              )}" spellcheck="false" /></label>`
          )
          .join("")}
      </div>
      <div class="dc-grid3">
        <label class="dc-field"><span class="dc-field-label">Columns</span><input class="dc-input dc-input--num" data-doc-field="columns" value="${
          doc.columns
        }" min="1" max="8" /></label>
        <label class="dc-field"><span class="dc-field-label">Gutter</span><input class="dc-input" data-doc-field="gutter" value="${formatPica(
          doc.gutter
        )}" spellcheck="false" /></label>
        <label class="dc-field"><span class="dc-field-label">Bleed</span><input class="dc-input" data-doc-field="bleed" value="${formatPica(
          doc.bleed
        )}" spellcheck="false" /></label>
      </div>
      <div class="dc-grid2">
        <label class="dc-field"><span class="dc-field-label">Baseline grid</span><input class="dc-input" data-doc-field="baseline-grid" value="${formatPt(
          doc.baselineGrid,
          2
        )}" spellcheck="false" /></label>
        <label class="dc-field"><span class="dc-field-label">Start</span><input class="dc-input" data-doc-field="baseline-offset" value="${formatPica(
          doc.baselineOffset
        )}" spellcheck="false" /></label>
      </div>
      <div class="dc-check-grid">
        <label class="dc-check"><input type="checkbox" data-action="toggle-facing" ${
          doc.facing ? "checked" : ""
        } /><span>Facing pages</span></label>
        <label class="dc-check"><input type="checkbox" data-action="toggle-margins" ${
          app.showMargins ? "checked" : ""
        } /><span>Show margins</span></label>
        <label class="dc-check"><input type="checkbox" data-action="toggle-baseline" ${
          app.showBaseline ? "checked" : ""
        } /><span>Baseline grid</span></label>
        <label class="dc-check"><input type="checkbox" data-action="toggle-bleed" ${
          app.showBleed ? "checked" : ""
        } /><span>Show bleed</span></label>
      </div>`
    )}
    ${section("Spread Contents", rows || '<p class="dc-note">This spread is empty.</p>')}
  </div>`;
}

function pagesPanel(app: AppApi): string {
  const doc = app.doc;
  const spreads = spreadPages(doc);
  const parents = doc.parentPages
    .map(
      parent => `<div class="dc-parent-card">
        <div class="dc-parent-thumb"><span class="dc-parent-rule"></span><span class="dc-parent-name">${escapeHtml(
          parent.name
        )}</span></div>
        <button class="dc-parent-apply" data-action="apply-parent" data-parent-id="${
          parent.id
        }" title="Apply ${escapeHtml(parent.name)} to the current page">${
        app.activePage()?.parentId === parent.id ? "Applied" : "Apply"
      }</button>
      </div>`
    )
    .join("");
  return `<div class="dc-panel-head"><span>Pages</span><span class="dc-panel-count">${doc.pages.length}</span>
    <button class="dc-icon-btn" data-action="pages-menu" title="Pages options">${icon("more", 14)}</button></div>
    <div class="dc-panel-subhead">Parent pages</div>
    <div class="dc-parent-grid">${parents}</div>
    <div class="dc-panel-subhead">Pages <span>${spreads.length} spreads</span></div>
    <div class="dc-page-grid">
      ${doc.pages
        .map(
          page => `<button class="dc-page-thumb${
            page.id === app.activePageId ? " is-active" : ""
          }" data-action="goto-page" data-page-id="${page.id}" title="Page ${page.number}">
          <img src="${app.pageThumb(page)}" alt="Page ${page.number}" draggable="false" />
          <span class="dc-page-number">${page.number}</span>
          ${
            page.parentId
              ? `<span class="dc-page-parent" title="${escapeHtml(
                  doc.parentPages.find(parent => parent.id === page.parentId)?.name ?? ""
                )}">${doc.parentPages.find(parent => parent.id === page.parentId)?.name.charAt(0) ?? ""}</span>`
              : ""
          }
        </button>`
        )
        .join("")}
      <button class="dc-page-add" data-action="page-add" title="Add page">${icon(
        "plus",
        18
      )}<span>Add page</span></button>
    </div>
    <div class="dc-pages-foot">
      <button class="dc-icon-btn" data-action="spread-prev" title="Previous spread">${icon("chevronLeft", 14)}</button>
      <span>${spreadLabel(app.spread())}</span>
      <button class="dc-icon-btn" data-action="spread-next" title="Next spread">${icon("chevronRight", 14)}</button>
      <span class="dc-spacer"></span>
      <button class="dc-text-btn" data-action="page-delete" ${
        doc.pages.length <= 1 ? "disabled" : ""
      }>Delete page</button>
    </div>`;
}

function layersPanel(app: AppApi): string {
  return `<div class="dc-panel-head"><span>Layers</span><span class="dc-panel-count">${app.doc.layers.length}</span>
    <button class="dc-icon-btn" data-action="layer-add" title="New layer">${icon("plus", 14)}</button></div>
    <div class="dc-layer-list">
      ${app.doc.layers
        .slice()
        .reverse()
        .map(
          layer => `<div class="dc-layer-row${
            layer.id === app.doc.activeLayerId ? " is-active" : ""
          }" data-action="layer-active" data-layer-id="${layer.id}">
          <span class="dc-layer-colour" style="background:${layer.color}"></span>
          <button class="dc-icon-btn dc-layer-eye" data-action="layer-toggle" data-layer-id="${
            layer.id
          }" data-layer-key="visible" title="Toggle visibility">${icon(layer.visible ? "eye" : "eyeOff", 13)}</button>
          <button class="dc-icon-btn" data-action="layer-toggle" data-layer-id="${
            layer.id
          }" data-layer-key="locked" title="Toggle lock">${icon(layer.locked ? "lock" : "unlock", 12)}</button>
          <span class="dc-layer-name">${escapeHtml(layer.name)}</span>
          <span class="dc-layer-count">${app.doc.frames.filter(frame => frame.layerId === layer.id).length}</span>
        </div>`
        )
        .join("")}
    </div>
    <p class="dc-note dc-note--panel">New objects are created on the highlighted layer. Layer visibility and locks apply to the whole document and to PDF export.</p>
    <div class="dc-panel-foot">
      <button class="dc-wide-btn" data-action="layer-add">New Layer…</button>
    </div>`;
}

function stylesPanel(app: AppApi): string {
  const tabs: Array<[StylesTab, string]> = [
    ["paragraph", "Paragraph"],
    ["character", "Character"],
    ["object", "Object"]
  ];
  let body: string;
  if (app.stylesTab === "paragraph") {
    body = app.doc.paragraphStyles
      .map(style => {
        const usage = app.doc.stories.reduce(
          (count, story) => count + story.paragraphs.filter(paragraph => paragraph.styleId === style.id).length,
          0
        );
        return `<button class="dc-style-row${
          app.selectedStyle()?.id === style.id ? " is-selected" : ""
        }" data-action="apply-style" data-style-id="${style.id}">
          <span class="dc-style-preview" style="font:${"400"} ${Math.min(18, style.size)}px ${
          style.font.startsWith("Times") ? "serif" : "sans-serif"
        };color:${swatchHex(app.doc, style.fillId, "#111")}">Aa</span>
          <span class="dc-style-meta"><b>${escapeHtml(style.name)}</b><span>${fontLabel(style.font)} · ${formatPt(
          style.size
        )}/${formatPt(style.leading)} pt · ${style.align} · ${usage}¶</span></span>
          ${style.hyphenate ? `<span class="dc-style-flag">hy</span>` : ""}
          ${style.composer === "adobe" ? `<span class="dc-style-flag">KP</span>` : ""}
        </button>`;
      })
      .join("");
  } else if (app.stylesTab === "character") {
    body = app.doc.characterStyles
      .map(
        style => `<button class="dc-style-row" data-action="apply-character-style" data-char-style-id="${style.id}">
          <span class="dc-style-preview" style="font:${style.font.includes("Italic") ? "italic " : ""}${16}px ${
          style.font.startsWith("Times") ? "serif" : "sans-serif"
        };color:${swatchHex(app.doc, style.fillId, "#111")}">Aa</span>
          <span class="dc-style-meta"><b>${escapeHtml(style.name)}</b><span>${fontLabel(style.font)} · ${
          style.tracking ? `tracking ${style.tracking}` : "no tracking"
        }</span></span>
        </button>`
      )
      .join("");
    body += `<p class="dc-note dc-note--panel">Click a character style to apply it to the whole story of the selected text frame.</p>`;
  } else {
    body = app.objectStyles
      .map(
        style => `<button class="dc-style-row" data-action="apply-object-style" data-object-style-id="${style.id}">
          <span class="dc-style-preview dc-object-preview" style="background:${swatchHex(
            app.doc,
            style.fillId,
            "transparent"
          )};border:1.5px solid ${swatchHex(app.doc, style.strokeId, "transparent")}"></span>
          <span class="dc-style-meta"><b>${escapeHtml(style.name)}</b><span>${escapeHtml(
          swatchById(app.doc, style.fillId)?.name ?? "[None]"
        )} fill · ${formatPt(style.strokeWeight, 2)} pt stroke</span></span>
        </button>`
      )
      .join("");
  }
  return `<div class="dc-panel-head"><span>Styles</span>
    <button class="dc-icon-btn" data-action="styles-menu" title="Styles options">${icon("more", 14)}</button></div>
    <div class="dc-panel-tabs dc-panel-tabs--sub">
      ${tabs
        .map(
          ([id, label]) =>
            `<button class="dc-subtab${
              app.stylesTab === id ? " is-active" : ""
            }" data-action="styles-tab" data-tab="${id}">${label}</button>`
        )
        .join("")}
    </div>
    <div class="dc-style-list">${body}</div>
    <div class="dc-panel-foot">
      <button class="dc-wide-btn" data-action="${
        app.stylesTab === "paragraph"
          ? "new-paragraph-style"
          : app.stylesTab === "character"
          ? "new-character-style"
          : "new-object-style"
      }">${
    app.stylesTab === "paragraph"
      ? "New Paragraph Style…"
      : app.stylesTab === "character"
      ? "New Character Style…"
      : "New Object Style…"
  }</button>
      ${
        app.stylesTab === "paragraph"
          ? `<button class="dc-wide-btn dc-wide-btn--ghost" data-action="edit-style">Edit Style…</button>`
          : ""
      }
    </div>`;
}

function swatchesPanel(app: AppApi): string {
  const target = app.fillTarget;
  const activeFrame = app.activeFrame();
  const style = activeFrame ? app.styleOfFrame(activeFrame) : null;
  const activeSwatch =
    target === "fill" ? activeFrame?.fillId : target === "stroke" ? activeFrame?.strokeId : style?.fillId ?? null;
  return `<div class="dc-panel-head"><span>Swatches</span><span class="dc-panel-count">${app.doc.swatches.length}</span>
    <button class="dc-icon-btn" data-action="new-swatch" title="New swatch">${icon("plus", 14)}</button></div>
    <div class="dc-target-row">
      ${(["fill", "stroke", "text"] as FillTarget[])
        .map(
          value =>
            `<button class="dc-subtab${
              target === value ? " is-active" : ""
            }" data-action="fill-target" data-target="${value}">${
              value === "fill" ? "Fill" : value === "stroke" ? "Stroke" : "Text"
            }</button>`
        )
        .join("")}
    </div>
    <div class="dc-swatch-grid">
      ${app.doc.swatches
        .map(
          swatch => `<button class="dc-swatch-card${
            activeSwatch === swatch.id ? " is-selected" : ""
          }" data-action="apply-swatch" data-swatch-id="${swatch.id}" title="${escapeHtml(swatch.name)} · ${escapeHtml(
            swatchMeta(swatch)
          )}">
          ${swatchChip(app.doc, swatch.id, 46)}
          <span class="dc-swatch-name">${escapeHtml(swatch.name)}</span>
        </button>`
        )
        .join("")}
    </div>
    <p class="dc-note dc-note--panel">Swatches are CMYK. Spot inks are written to PDF as Separation colour spaces, so a single edit re-inks every page.</p>
    <div class="dc-panel-foot"><button class="dc-wide-btn" data-action="new-swatch">New Swatch…</button></div>`;
}

export function renderDock(app: AppApi): void {
  const host = document.querySelector<HTMLElement>("#dc-dock-body");
  if (!host) return;
  switch (app.dockTab) {
    case "pages":
      host.innerHTML = pagesPanel(app);
      break;
    case "layers":
      host.innerHTML = layersPanel(app);
      break;
    case "styles":
      host.innerHTML = stylesPanel(app);
      break;
    case "swatches":
      host.innerHTML = swatchesPanel(app);
      break;
    default:
      host.innerHTML = propertiesPanel(app);
      break;
  }
}

export function renderDockTabs(app: AppApi): void {
  const host = document.querySelector<HTMLElement>("#dc-dock-tabs");
  if (!host) return;
  const tabs: Array<[string, string, string]> = [
    ["properties", "Properties", "properties"],
    ["pages", "Pages", "pages"],
    ["layers", "Layers", "layers"],
    ["styles", "Styles", "styles"],
    ["swatches", "Swatches", "swatches"]
  ];
  host.innerHTML = tabs
    .map(
      ([id, label, iconName]) =>
        `<button class="dc-dock-tab${
          app.dockTab === id ? " is-active" : ""
        }" data-action="dock-tab" data-tab="${id}">${icon(iconName, 13)}<span>${label}</span></button>`
    )
    .join("");
}
