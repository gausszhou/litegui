import { icon } from "./icons";
import { ANIMATION_BY_NAME, ANIMATION_GROUPS, SLIDE_SIZES, TRANSITIONS } from "./layouts";
import { FONT_CHOICES, GRADIENT_PRESETS, THEMES } from "./themes";
import type { AnimationSpec, EditorState, Slide, SlideElement, Stroke, TextSpec, Theme } from "./types";
import { openColorPicker, toast } from "./ui";

export interface InspectorHooks {
  state: () => EditorState;
  elements: () => SlideElement[];
  theme: () => Theme;
  snapshot: () => void;
  renderCanvas: () => void;
  refresh: () => void;
  action: (name: string) => void;
  toast: (message: string) => void;
}

type InspectorTab = "shape" | "text";

let activeTab: InspectorTab = "shape";
let snapshotTaken = false;
const collapsed = new Set<string>();

/* ------------------------------------------------------------------ 入口 */

export function renderInspector(root: HTMLElement, hooks: InspectorHooks): void {
  const state = hooks.state();
  const elements = hooks.elements();
  const html = elements.length ? elementInspector(state, elements, hooks) : slideInspector(state, hooks);
  root.innerHTML = html;
  bindSections(root);
  bindActions(root, hooks);
  bindFields(root, hooks);
  bindColorPickers(root, hooks);
  if (elements.length) {
    bindTabs(root, hooks);
    bindGradientStops(root, hooks);
  }
}

/* ------------------------------------------------------------------ 通用片段 */

function section(title: string, body: string, key = title): string {
  const isCollapsed = collapsed.has(key);
  return `<section class="dc-insp-section ${isCollapsed ? "is-collapsed" : ""}" data-section="${key}">
    <button type="button" class="dc-insp-section__head" data-collapse="${key}">
      <span>${title}</span>
      <span class="dc-insp-section__chevron">${icon("chevronDown", 12)}</span>
    </button>
    <div class="dc-insp-section__body">${body}</div>
  </section>`;
}

function field(label: string, control: string): string {
  return `<label class="dc-insp-field"><span class="dc-insp-field__label">${label}</span><span class="dc-insp-field__control">${control}</span></label>`;
}

function numberField(
  fieldName: string,
  value: number | "",
  options: { min?: number; max?: number; step?: number; unit?: string; label: string }
): string {
  return field(
    options.label,
    `<input class="dc-insp-input" type="number" data-field="${fieldName}" value="${value}" min="${
      options.min ?? ""
    }" max="${options.max ?? ""}" step="${options.step ?? 1}" />${
      options.unit ? `<span class="dc-insp-unit">${options.unit}</span>` : ""
    }`
  );
}

function rangeField(fieldName: string, value: number, min: number, max: number, step: number, suffix: string): string {
  return `<div class="dc-insp-range">
    <input type="range" data-field="${fieldName}" min="${min}" max="${max}" step="${step}" value="${value}" />
    <span class="dc-insp-range__value" data-range-label="${fieldName}">${Math.round(value)}${suffix}</span>
  </div>`;
}

function swatchButton(action: string, color: string, label: string): string {
  return `<button type="button" class="dc-insp-swatch" data-insp="${action}" title="${label}">
    <span class="dc-insp-swatch__color" style="--swatch:${color || "#ffffff"}"></span>
    <span class="dc-insp-swatch__label">${label}</span>
  </button>`;
}

function segment(options: Array<{ value: string; label: string; active: boolean }>, action: string): string {
  return `<div class="dc-segment">${options
    .map(
      option =>
        `<button type="button" class="dc-segment__item ${
          option.active ? "is-active" : ""
        }" data-insp="${action}" data-value="${option.value}">${option.label}</button>`
    )
    .join("")}</div>`;
}

/* ------------------------------------------------------------------ 幻灯片面板 */

function slideInspector(state: EditorState, hooks: InspectorHooks): string {
  const slide = state.deck.slides[state.slideIndex];
  const theme = hooks.theme();
  const background = slide.background;
  const bgKind = background.kind;
  const bgColor = bgKind === "solid" ? background.color : theme.background;
  const gradient =
    bgKind === "gradient"
      ? background.gradient
      : {
          angle: 0,
          stops: [
            { color: theme.background, position: 0 },
            { color: theme.surface, position: 100 }
          ]
        };
  const bgBody = `
    ${segment(
      [
        { value: "theme", label: "Theme", active: bgKind === "theme" },
        { value: "solid", label: "Solid", active: bgKind === "solid" },
        { value: "gradient", label: "Gradient", active: bgKind === "gradient" }
      ],
      "bgKind"
    )}
    ${
      bgKind !== "theme" ? `<div class="dc-insp-row">${swatchButton("bgColor", bgColor, "Background color")}</div>` : ""
    }
    ${
      bgKind === "gradient"
        ? `${gradientPresetRow()}
           ${numberField("bgAngle", gradient.angle, { label: "Angle", min: 0, max: 360, unit: "°" })}`
        : ""
    }`;

  const transitionBody = `
    <select class="dc-insp-select" data-field="slideTransition">
      ${TRANSITIONS.map(
        transition =>
          `<option value="${transition.id}" ${slide.transition === transition.id ? "selected" : ""}>${
            transition.name
          }</option>`
      ).join("")}
    </select>
    ${numberField("slideDuration", slide.transitionDuration, {
      label: "Duration",
      min: 0.1,
      max: 5,
      step: 0.1,
      unit: "s"
    })}
  `;

  const themeBody = `
    <div class="dc-insp-theme-grid">${THEMES.map(
      item =>
        `<button type="button" class="dc-insp-theme ${
          item.id === state.deck.themeId ? "is-active" : ""
        }" data-insp="theme" data-value="${item.id}" title="${item.name}">
          <span style="background:${item.background}"><i style="background:${
          item.accents[0]
        }"></i><i style="background:${item.accents[1]}"></i><i style="background:${item.accents[3]}"></i></span>
          <em>${item.name}</em>
        </button>`
    ).join("")}</div>`;

  const sizeBody = `<div class="dc-insp-row dc-insp-row--buttons">${SLIDE_SIZES.map(
    size =>
      `<button type="button" class="dc-btn dc-btn--small ${
        state.deck.size.w === size.w && state.deck.size.h === size.h ? "is-active" : ""
      }" data-insp="slideSize" data-value="${size.w}x${size.h}">${size.label}</button>`
  ).join("")}</div>`;

  return `<div class="dc-insp-head">
      <span class="dc-insp-head__title">Slide</span>
      <button type="button" class="dc-icon-btn" data-close-inspector title="Close pane">${icon("close", 13)}</button>
    </div>
    <div class="dc-insp-body">
      ${section("Background", bgBody)}
      ${section("Transition", transitionBody)}
      ${section("Theme", themeBody)}
      ${section("Slide size", sizeBody)}
      ${section("Notes", `<p class="dc-insp-note">Speaker notes are edited in the notes pane under the slide.</p>`)}
    </div>`;
}

function gradientPresetRow(): string {
  return `<div class="dc-gradient-presets">${GRADIENT_PRESETS.map(
    (preset, index) =>
      `<button type="button" class="dc-gradient-preset" data-insp="bgGradientPreset" data-value="${index}" title="${
        preset.name
      }">
        <span style="background:linear-gradient(${preset.angle + 90}deg, ${preset.stops
        .map(stop => stop.color)
        .join(", ")})"></span>
      </button>`
  ).join("")}</div>`;
}

/* ------------------------------------------------------------------ 元素面板 */

function elementInspector(state: EditorState, elements: SlideElement[], hooks: InspectorHooks): string {
  const first = elements[0];
  const theme = hooks.theme();
  const locked = first.locked;
  const fill = first.fill;
  const stroke = first.stroke;
  const fillColor =
    fill.kind === "theme"
      ? theme.accents[(fill.themeSlot ?? 0) % theme.accents.length]
      : fill.kind === "gradient"
      ? fill.gradient?.stops[0]?.color ?? "#e2711d"
      : fill.color;
  const gradient = fill.gradient ?? {
    angle: 0,
    stops: [
      { color: theme.accents[0], position: 0 },
      { color: theme.accents[2], position: 100 }
    ]
  };
  const slide = state.deck.slides[state.slideIndex];

  const fillBody = `
    ${segment(
      [
        { value: "none", label: "None", active: fill.kind === "none" },
        { value: "solid", label: "Solid", active: fill.kind === "solid" },
        { value: "gradient", label: "Gradient", active: fill.kind === "gradient" },
        { value: "theme", label: "Theme", active: fill.kind === "theme" }
      ],
      "fillKind"
    )}
    ${
      fill.kind === "solid"
        ? `<div class="dc-insp-row">${swatchButton("fillColor", fillColor, "Fill color")}</div>
           ${field("Transparency", rangeField("fill.transparency", fill.transparency ?? 0, 0, 100, 1, "%"))}`
        : ""
    }
    ${
      fill.kind === "theme"
        ? `<div class="dc-accent-row">${theme.accents
            .map(
              (color, index) =>
                `<button type="button" class="dc-accent-swatch ${
                  (fill.themeSlot ?? 0) === index ? "is-active" : ""
                }" data-insp="fillTheme" data-value="${index}" style="--swatch:${color}" title="Accent ${
                  index + 1
                }"></button>`
            )
            .join("")}</div>
           ${field("Transparency", rangeField("fill.transparency", fill.transparency ?? 0, 0, 100, 1, "%"))}`
        : ""
    }
    ${
      fill.kind === "gradient"
        ? `<div class="dc-gradient-presets">${GRADIENT_PRESETS.map(
            (preset, index) =>
              `<button type="button" class="dc-gradient-preset" data-insp="gradientPreset" data-value="${index}" title="${
                preset.name
              }">
                <span style="background:linear-gradient(${preset.angle + 90}deg, ${preset.stops
                .map(stop => stop.color)
                .join(", ")})"></span>
              </button>`
          ).join("")}</div>
           ${numberField("gradientAngle", gradient.angle, { label: "Angle", min: 0, max: 360, unit: "°" })}
           <div class="dc-gradient-stops">
             <div class="dc-gradient-stop-bar" style="background:linear-gradient(90deg, ${[...gradient.stops]
               .sort((a, b) => a.position - b.position)
               .map(stop => `${stop.color} ${stop.position}%`)
               .join(", ")})"></div>
             ${gradient.stops
               .map(
                 (stop, index) => `<div class="dc-gradient-stop-row">
                   <button type="button" class="dc-insp-swatch dc-insp-swatch--compact" data-stop-color="${index}" title="Stop color">
                     <span class="dc-insp-swatch__color" style="--swatch:${stop.color}"></span>
                   </button>
                   <input type="range" min="0" max="100" step="1" value="${stop.position}" data-stop-pos="${index}" />
                   <span class="dc-stop-value">${Math.round(stop.position)}%</span>
                   ${
                     gradient.stops.length > 2
                       ? `<button type="button" class="dc-icon-btn" data-stop-remove="${index}" title="Remove stop">${icon(
                           "minus",
                           12
                         )}</button>`
                       : ""
                   }
                 </div>`
               )
               .join("")}
             <button type="button" class="dc-btn dc-btn--small" data-stop-add>Add stop</button>
           </div>`
        : ""
    }
  `;

  const lineBody = `
    ${segment(
      [
        { value: "none", label: "None", active: stroke.kind === "none" },
        { value: "solid", label: "Solid", active: stroke.kind === "solid" }
      ],
      "lineKind"
    )}
    ${
      stroke.kind === "solid"
        ? `<div class="dc-insp-row">${swatchButton("lineColor", stroke.color, "Line color")}</div>
           ${numberField("stroke.width", stroke.width, { label: "Width", min: 0, max: 50, step: 0.5, unit: "pt" })}
           ${field(
             "Dash",
             `<select class="dc-insp-select" data-field="stroke.dash">
             <option value="solid" ${stroke.dash === "solid" ? "selected" : ""}>Solid</option>
             <option value="dash" ${stroke.dash === "dash" ? "selected" : ""}>Dashed</option>
             <option value="dot" ${stroke.dash === "dot" ? "selected" : ""}>Dotted</option>
           </select>`
           )}
           ${field("Transparency", rangeField("stroke.transparency", stroke.transparency ?? 0, 0, 100, 1, "%"))}`
        : ""
    }
  `;

  const shadow = first.shadow;
  const effectsBody = `
    ${field(
      "Shadow",
      `<label class="dc-switch"><input type="checkbox" data-field="shadow.enabled" ${
        shadow.enabled ? "checked" : ""
      }/><span></span></label>`
    )}
    ${
      shadow.enabled
        ? `<div class="dc-insp-row">${swatchButton("shadowColor", shadow.color, "Shadow color")}</div>
           ${numberField("shadow.blur", shadow.blur, { label: "Blur", min: 0, max: 120, unit: "px" })}
           ${numberField("shadow.offsetX", shadow.offsetX, { label: "Distance X", min: -200, max: 200, unit: "px" })}
           ${numberField("shadow.offsetY", shadow.offsetY, { label: "Distance Y", min: -200, max: 200, unit: "px" })}`
        : ""
    }
    <button type="button" class="dc-btn dc-btn--small" data-insp="noEffects">Remove effects</button>
  `;

  const geometryBody = `
    <div class="dc-insp-grid2">
      ${numberField("xIn", Number((first.x / 120).toFixed(2)), { label: "X", step: 0.01, unit: "in" })}
      ${numberField("yIn", Number((first.y / 120).toFixed(2)), { label: "Y", step: 0.01, unit: "in" })}
      ${numberField("wIn", Number((first.w / 120).toFixed(2)), { label: "Width", min: 0.1, step: 0.01, unit: "in" })}
      ${numberField("hIn", Number((first.h / 120).toFixed(2)), { label: "Height", min: 0.1, step: 0.01, unit: "in" })}
      ${numberField("rotation", first.rotation, { label: "Rotation", min: -360, max: 360, unit: "°" })}
    </div>
  `;

  const arrangeBody = `
    <div class="dc-insp-row dc-insp-row--buttons">
      <button type="button" class="dc-btn dc-btn--small" data-insp="bringForward">Forward</button>
      <button type="button" class="dc-btn dc-btn--small" data-insp="sendBackward">Backward</button>
      <button type="button" class="dc-btn dc-btn--small" data-insp="bringToFront">To Front</button>
      <button type="button" class="dc-btn dc-btn--small" data-insp="sendToBack">To Back</button>
    </div>
    <div class="dc-insp-row dc-insp-row--icons">
      ${(
        [
          ["objAlignLeft", "alignLeft", "Align left"],
          ["objAlignCenter", "alignCenter", "Center horizontally"],
          ["objAlignRight", "alignRight", "Align right"],
          ["objAlignTop", "chevronDown", "Align top"],
          ["objAlignMiddle", "minus", "Center vertically"],
          ["objAlignBottom", "chevronRight", "Align bottom"]
        ] as const
      )
        .map(
          ([action, iconName, label]) =>
            `<button type="button" class="dc-icon-btn" data-insp="${action}" title="${label}">${icon(
              iconName,
              14
            )}</button>`
        )
        .join("")}
    </div>
    <label class="dc-insp-check"><input type="checkbox" data-field="locked" ${
      locked ? "checked" : ""
    }/> Lock element</label>
  `;

  const text = first.text;
  const textBody = text
    ? `
      ${field(
        "Font",
        `<select class="dc-insp-select" data-field="text.fontFamily">
          <option value="" ${text.fontFamily ? "" : "selected"}>Theme font</option>
          ${FONT_CHOICES.map(
            font => `<option value="${font}" ${font === text.fontFamily ? "selected" : ""}>${font}</option>`
          ).join("")}
        </select>`
      )}
      <div class="dc-insp-grid2">
        ${numberField("text.fontSize", text.fontSize, { label: "Size", min: 6, max: 400, unit: "pt" })}
        ${numberField("text.lineHeight", text.lineHeight, { label: "Line height", min: 0.6, max: 4, step: 0.05 })}
        ${numberField("text.spaceAfter", text.spaceAfter, { label: "Space after", min: 0, max: 120, unit: "px" })}
      </div>
      <div class="dc-insp-row">
        ${swatchButton("textColor", text.color || theme.text, "Text color")}
        ${swatchButton("textHighlight", text.highlight || "#fff3a3", "Highlight")}
      </div>
      <div class="dc-insp-row dc-insp-row--icons">
        ${toggleMarkup("bold", "Bold", text.bold, "<b>B</b>")}
        ${toggleMarkup("italic", "Italic", text.italic, "<i>I</i>")}
        ${toggleMarkup("underline", "Underline", text.underline, "<u>U</u>")}
        ${toggleMarkup("strike", "Strikethrough", text.strike, "<s>S</s>")}
      </div>
      <div class="dc-insp-row dc-insp-row--icons">
        ${(
          [
            ["alignLeft", "alignLeft", "Left", text.align === "left"],
            ["alignCenter", "alignCenter", "Center", text.align === "center"],
            ["alignRight", "alignRight", "Right", text.align === "right"],
            ["alignJustify", "alignJustify", "Justify", text.align === "justify"]
          ] as const
        )
          .map(
            ([action, iconName, label, active]) =>
              `<button type="button" class="dc-icon-btn ${
                active ? "is-active" : ""
              }" data-insp="${action}" title="${label}">${icon(iconName, 14)}</button>`
          )
          .join("")}
      </div>
      <div class="dc-insp-row">
        <label class="dc-insp-check"><input type="checkbox" data-field="text.bullets" ${
          text.bullets ? "checked" : ""
        }/> Bullets</label>
        <label class="dc-insp-check"><input type="checkbox" data-field="text.numbered" ${
          text.numbered ? "checked" : ""
        }/> Numbering</label>
      </div>
      ${field(
        "Vertical",
        `<select class="dc-insp-select" data-field="text.valign">
          <option value="top" ${text.valign === "top" ? "selected" : ""}>Top</option>
          <option value="middle" ${text.valign === "middle" ? "selected" : ""}>Middle</option>
          <option value="bottom" ${text.valign === "bottom" ? "selected" : ""}>Bottom</option>
        </select>`
      )}
    `
    : `<p class="dc-insp-note">This element has no text. Add text from the Insert tab or double-click the shape.</p>`;

  const animation = first.animation;
  const animationBody = `
    ${field(
      "Animation",
      `<select class="dc-insp-select" data-field="animationName">
        <option value="" ${animation ? "" : "selected"}>None</option>
        ${ANIMATION_GROUPS.map(
          gallery =>
            `<optgroup label="${gallery.label}">${gallery.items
              .map(
                item =>
                  `<option value="${item.name}" ${animation?.name === item.name ? "selected" : ""}>${
                    item.name
                  }</option>`
              )
              .join("")}</optgroup>`
        ).join("")}
      </select>`
    )}
    ${
      animation
        ? numberField("animationDuration", animation.duration, {
            label: "Duration",
            min: 0.1,
            max: 5,
            step: 0.1,
            unit: "s"
          })
        : ""
    }
  `;

  return `<div class="dc-insp-head">
      <span class="dc-insp-head__title">${elements.length > 1 ? `${elements.length} elements` : "Format Shape"}</span>
      <button type="button" class="dc-icon-btn" data-close-inspector title="Close pane">${icon("close", 13)}</button>
    </div>
    <div class="dc-insp-tabs">
      <button type="button" class="dc-insp-tab ${
        activeTab === "shape" ? "is-active" : ""
      }" data-insp-tab="shape">${icon("shapes", 13)} Shape</button>
      <button type="button" class="dc-insp-tab ${activeTab === "text" ? "is-active" : ""}" data-insp-tab="text">${icon(
    "textBox",
    13
  )} Text</button>
    </div>
    <div class="dc-insp-body">
      ${
        activeTab === "shape"
          ? [
              section("Fill", fillBody),
              section("Line", lineBody),
              section("Effects", effectsBody),
              section("Size & position", geometryBody),
              section("Arrange", arrangeBody),
              section("Animation", animationBody)
            ].join("")
          : [section("Text", textBody, "TextFormatter"), section("Animation", animationBody, "TextAnimation")].join("")
      }
    </div>
    <div class="dc-insp-footer">Slide ${state.slideIndex + 1} · ${
    state.deck.slides[state.slideIndex]?.elements.length ?? 0
  } elements · ${slide.hidden ? "Hidden" : "Visible"}</div>`;
}

function toggleMarkup(action: string, label: string, active: boolean, content: string): string {
  return `<button type="button" class="dc-insp-toggle ${
    active ? "is-active" : ""
  }" data-insp="${action}" title="${label}">${content}</button>`;
}

/* ------------------------------------------------------------------ 绑定：标签页 / 折叠 */

function bindTabs(root: HTMLElement, hooks: InspectorHooks): void {
  root.querySelectorAll<HTMLElement>("[data-insp-tab]").forEach(tab => {
    tab.addEventListener("click", () => {
      activeTab = (tab.dataset["inspTab"] as InspectorTab) ?? "shape";
      hooks.refresh();
    });
  });
}

function bindSections(root: HTMLElement): void {
  root.querySelectorAll<HTMLElement>("[data-collapse]").forEach(head => {
    head.addEventListener("click", () => {
      const key = head.dataset["collapse"] ?? "";
      if (collapsed.has(key)) collapsed.delete(key);
      else collapsed.add(key);
      head.closest(".dc-insp-section")?.classList.toggle("is-collapsed");
    });
  });
}

/* ------------------------------------------------------------------ 绑定：字段 */

function bindFields(root: HTMLElement, hooks: InspectorHooks): void {
  const state = hooks.state();
  const elements = hooks.elements();
  const slide = state.deck.slides[state.slideIndex];

  if (!root.dataset["dcFocusBound"]) {
    root.dataset["dcFocusBound"] = "1";
    root.addEventListener(
      "focusin",
      event => {
        const target = event.target as HTMLElement;
        if (!target.matches("input, select, textarea")) return;
        if (!snapshotTaken) {
          (root as HTMLElement & { dcSnapshot?: () => void }).dcSnapshot?.();
          snapshotTaken = true;
        }
      },
      true
    );
    root.addEventListener("focusout", () => {
      snapshotTaken = false;
    });
  }
  (root as HTMLElement & { dcSnapshot?: () => void }).dcSnapshot = hooks.snapshot;

  root.querySelectorAll<HTMLInputElement | HTMLSelectElement>("[data-field]").forEach(control => {
    const field = control.dataset["field"] ?? "";
    const isRange = control instanceof HTMLInputElement && control.type === "range";
    const apply = (notify: boolean) => {
      applyField(field, control, elements, slide);
      if (isRange) {
        const label = root.querySelector<HTMLElement>(`[data-range-label="${field}"]`);
        if (label) label.textContent = `${control.value}%`;
      }
      hooks.renderCanvas();
      if (notify) hooks.refresh();
    };
    control.addEventListener("input", () => {
      if (!snapshotTaken) {
        hooks.snapshot();
        snapshotTaken = true;
      }
      apply(false);
    });
    control.addEventListener("change", () => {
      apply(true);
    });
  });
}

function applyField(
  field: string,
  control: HTMLInputElement | HTMLSelectElement,
  elements: SlideElement[],
  slide: Slide
): void {
  const checked = control instanceof HTMLInputElement && control.type === "checkbox" ? control.checked : null;
  const stringValue = checked === null ? control.value : "";
  const numeric = Number(stringValue);
  const hasNumber = stringValue !== "" && !Number.isNaN(numeric);

  switch (field) {
    case "slideTransition":
      slide.transition = stringValue as Slide["transition"];
      return;
    case "slideDuration":
      if (hasNumber) slide.transitionDuration = Math.max(0.1, numeric);
      return;
    case "bgAngle":
      if (hasNumber && slide.background.kind === "gradient") slide.background.gradient.angle = numeric;
      return;
    case "bgColor":
      return;
    case "xIn":
      if (hasNumber) elements.forEach(element => (element.x = Math.round(numeric * 120)));
      return;
    case "yIn":
      if (hasNumber) elements.forEach(element => (element.y = Math.round(numeric * 120)));
      return;
    case "wIn":
      if (hasNumber) elements.forEach(element => (element.w = Math.max(8, Math.round(numeric * 120))));
      return;
    case "hIn":
      if (hasNumber) elements.forEach(element => (element.h = Math.max(8, Math.round(numeric * 120))));
      return;
    case "rotation":
      if (hasNumber) elements.forEach(element => (element.rotation = numeric));
      return;
    case "locked":
      elements.forEach(element => (element.locked = Boolean(checked)));
      return;
    case "fill.transparency":
      if (hasNumber) elements.forEach(element => (element.fill.transparency = numeric));
      return;
    case "stroke.width":
      if (hasNumber) elements.forEach(element => (element.stroke.width = Math.max(0, numeric)));
      return;
    case "stroke.transparency":
      if (hasNumber) elements.forEach(element => (element.stroke.transparency = numeric));
      return;
    case "stroke.dash":
      elements.forEach(element => (element.stroke.dash = stringValue as Stroke["dash"]));
      return;
    case "shadow.enabled":
      elements.forEach(element => (element.shadow.enabled = Boolean(checked)));
      return;
    case "shadow.blur":
      if (hasNumber) elements.forEach(element => (element.shadow.blur = Math.max(0, numeric)));
      return;
    case "shadow.offsetX":
      if (hasNumber) elements.forEach(element => (element.shadow.offsetX = numeric));
      return;
    case "shadow.offsetY":
      if (hasNumber) elements.forEach(element => (element.shadow.offsetY = numeric));
      return;
    case "gradientAngle":
      if (hasNumber)
        elements.forEach(element => {
          if (element.fill.gradient) element.fill.gradient.angle = numeric;
        });
      return;
    case "text.fontFamily":
      elements.forEach(element => {
        if (element.text) element.text.fontFamily = stringValue;
      });
      return;
    case "text.fontSize":
      if (hasNumber) elements.forEach(element => element.text && (element.text.fontSize = Math.max(6, numeric)));
      return;
    case "text.lineHeight":
      if (hasNumber) elements.forEach(element => element.text && (element.text.lineHeight = Math.max(0.5, numeric)));
      return;
    case "text.spaceAfter":
      if (hasNumber) elements.forEach(element => element.text && (element.text.spaceAfter = Math.max(0, numeric)));
      return;
    case "text.bullets":
      elements.forEach(element => element.text && (element.text.bullets = Boolean(checked)));
      return;
    case "text.numbered":
      elements.forEach(element => element.text && (element.text.numbered = Boolean(checked)));
      return;
    case "text.valign":
      elements.forEach(element => element.text && (element.text.valign = stringValue as TextSpec["valign"]));
      return;
    case "animationName":
      elements.forEach(element => {
        if (!stringValue) {
          element.animation = undefined;
          return;
        }
        const def = ANIMATION_BY_NAME[stringValue];
        if (def) {
          const animation: AnimationSpec = {
            name: def.name,
            category: def.category,
            icon: def.icon,
            duration: element.animation?.duration ?? 0.5,
            delay: element.animation?.delay ?? 0
          };
          element.animation = animation;
        }
      });
      return;
    case "animationDuration":
      if (hasNumber)
        elements.forEach(element => element.animation && (element.animation.duration = Math.max(0.1, numeric)));
      return;
    default:
      return;
  }
}

/* ------------------------------------------------------------------ 绑定：按钮动作 */

function bindActions(root: HTMLElement, hooks: InspectorHooks): void {
  root.querySelectorAll<HTMLElement>("[data-insp]").forEach(node => {
    node.addEventListener("click", () => {
      const action = node.dataset["insp"] ?? "";
      const value = node.dataset["value"] ?? "";
      const elements = hooks.elements();
      const state = hooks.state();
      const theme = hooks.theme();
      const slide = state.deck.slides[state.slideIndex];
      const snapshot = () => hooks.snapshot();

      switch (action) {
        case "fillKind": {
          snapshot();
          elements.forEach(element => {
            if (value === "none") element.fill = { ...element.fill, kind: "none" };
            else if (value === "theme")
              element.fill = { ...element.fill, kind: "theme", themeSlot: element.fill.themeSlot ?? 1 };
            else if (value === "gradient")
              element.fill = {
                ...element.fill,
                kind: "gradient",
                gradient: element.fill.gradient ?? {
                  angle: 0,
                  stops: [
                    { color: theme.accents[0], position: 0 },
                    { color: theme.accents[2], position: 100 }
                  ]
                }
              };
            else element.fill = { ...element.fill, kind: "solid", color: element.fill.color || theme.accents[0] };
          });
          hooks.refresh();
          return;
        }
        case "fillTheme": {
          snapshot();
          elements.forEach(element => {
            element.fill = { ...element.fill, kind: "theme", themeSlot: Number(value) };
          });
          hooks.refresh();
          return;
        }
        case "gradientPreset": {
          const preset = GRADIENT_PRESETS[Number(value)];
          if (!preset) return;
          snapshot();
          elements.forEach(element => {
            element.fill = {
              ...element.fill,
              kind: "gradient",
              gradient: { angle: preset.angle, stops: preset.stops.map(stop => ({ ...stop })) }
            };
          });
          hooks.refresh();
          return;
        }
        case "lineKind": {
          snapshot();
          elements.forEach(element => {
            if (value === "none") element.stroke = { ...element.stroke, kind: "none" };
            else
              element.stroke = {
                ...element.stroke,
                kind: "solid",
                color: element.stroke.color || theme.text,
                width: element.stroke.width || 2
              };
          });
          hooks.refresh();
          return;
        }
        case "noEffects":
          snapshot();
          elements.forEach(element => (element.shadow.enabled = false));
          hooks.refresh();
          return;
        case "bgKind":
          snapshot();
          slide.background =
            value === "theme"
              ? { kind: "theme" }
              : value === "solid"
              ? { kind: "solid", color: theme.background }
              : {
                  kind: "gradient",
                  gradient: {
                    angle: 45,
                    stops: [
                      { color: theme.background, position: 0 },
                      { color: theme.surface, position: 100 }
                    ]
                  }
                };
          hooks.refresh();
          return;
        case "bgGradientPreset": {
          const preset = GRADIENT_PRESETS[Number(value)];
          if (!preset) return;
          snapshot();
          slide.background = {
            kind: "gradient",
            gradient: { angle: preset.angle, stops: preset.stops.map(stop => ({ ...stop })) }
          };
          hooks.refresh();
          return;
        }
        case "theme":
          hooks.action(`theme:${value}`);
          return;
        case "slideSize": {
          hooks.action(`slideSize:${value}`);
          return;
        }
        case "bringForward":
        case "sendBackward":
        case "bringToFront":
        case "sendToBack":
        case "objAlignLeft":
        case "objAlignRight":
        case "objAlignCenter":
        case "objAlignTop":
        case "objAlignBottom":
        case "objAlignMiddle":
        case "bold":
        case "italic":
        case "underline":
        case "strike":
          hooks.action(action);
          return;
        default:
          toast("That control is not wired yet.");
      }
    });
  });
}

/* ------------------------------------------------------------------ 绑定：取色器 */

function bindColorPickers(root: HTMLElement, hooks: InspectorHooks): void {
  const elements = hooks.elements();
  const state = hooks.state();
  const theme = hooks.theme();
  const slide = state.deck.slides[state.slideIndex];

  const bindColor = (selector: string, get: () => string, apply: (color: string) => void) => {
    const button = root.querySelector<HTMLElement>(selector);
    if (!button) return;
    button.addEventListener("click", () => {
      openColorPicker(button, get(), color => {
        hooks.snapshot();
        apply(color);
        hooks.renderCanvas();
        hooks.refresh();
      });
    });
  };

  bindColor(
    '[data-insp="fillColor"]',
    () =>
      elements[0]?.fill.kind === "gradient"
        ? elements[0].fill.gradient?.stops[0]?.color ?? "#e2711d"
        : elements[0]?.fill.color ?? theme.accents[0],
    color => elements.forEach(element => (element.fill = { ...element.fill, kind: "solid", color }))
  );
  bindColor(
    '[data-insp="lineColor"]',
    () => elements[0]?.stroke.color ?? theme.text,
    color => elements.forEach(element => (element.stroke = { ...element.stroke, kind: "solid", color }))
  );
  bindColor(
    '[data-insp="textColor"]',
    () => elements[0]?.text?.color || theme.text,
    color =>
      elements.forEach(element => {
        if (element.text) element.text.color = color;
      })
  );
  bindColor(
    '[data-insp="textHighlight"]',
    () => elements[0]?.text?.highlight || "#fff3a3",
    color =>
      elements.forEach(element => {
        if (element.text) element.text.highlight = color;
      })
  );
  bindColor(
    '[data-insp="shadowColor"]',
    () => elements[0]?.shadow.color ?? "rgba(15, 23, 42, 0.28)",
    color => elements.forEach(element => (element.shadow = { ...element.shadow, color, enabled: true }))
  );
  bindColor(
    '[data-insp="bgColor"]',
    () => (slide.background.kind === "solid" ? slide.background.color : theme.background),
    color => (slide.background = { kind: "solid", color })
  );
}

/* ------------------------------------------------------------------ 绑定：渐变停靠点 */

function bindGradientStops(root: HTMLElement, hooks: InspectorHooks): void {
  const elements = hooks.elements();
  const theme = hooks.theme();

  root.querySelectorAll<HTMLButtonElement>("[data-stop-color]").forEach(button => {
    const index = Number(button.dataset["stopColor"]);
    button.addEventListener("click", () => {
      const current = elements[0]?.fill.gradient?.stops[index]?.color ?? theme.accents[0];
      openColorPicker(button, current, color => {
        hooks.snapshot();
        elements.forEach(element => {
          if (element.fill.gradient?.stops[index]) element.fill.gradient.stops[index].color = color;
        });
        hooks.renderCanvas();
        hooks.refresh();
      });
    });
  });

  root.querySelectorAll<HTMLInputElement>("[data-stop-pos]").forEach(range => {
    const index = Number(range.dataset["stopPos"]);
    let taken = false;
    const apply = () => {
      if (!taken) {
        hooks.snapshot();
        taken = true;
      }
      elements.forEach(element => {
        const stop = element.fill.gradient?.stops[index];
        if (stop) stop.position = Number(range.value);
      });
      hooks.renderCanvas();
      const label = range.parentElement?.querySelector(".dc-stop-value");
      if (label) label.textContent = `${range.value}%`;
    };
    range.addEventListener("input", apply);
    range.addEventListener("change", () => hooks.refresh());
  });

  root.querySelector("[data-stop-add]")?.addEventListener("click", () => {
    hooks.snapshot();
    elements.forEach(element => {
      const gradient = element.fill.gradient;
      if (!gradient) return;
      gradient.stops.push({ color: theme.accents[3], position: 50 });
    });
    hooks.refresh();
  });

  root.querySelectorAll<HTMLElement>("[data-stop-remove]").forEach(button => {
    const index = Number(button.dataset["stopRemove"]);
    button.addEventListener("click", () => {
      hooks.snapshot();
      elements.forEach(element => {
        const gradient = element.fill.gradient;
        if (gradient && gradient.stops.length > 2) gradient.stops.splice(index, 1);
      });
      hooks.refresh();
    });
  });
}
