import { PropertyPanel, type PropertyFieldSchema, type PropertySectionSchema } from "@gausszhou/litegui-components";
import { icon } from "./icons";
import { ANIMATION_BY_NAME, ANIMATION_GROUPS, SLIDE_SIZES, TRANSITIONS } from "./layouts";
import { FONT_CHOICES, GRADIENT_PRESETS, THEMES } from "./themes";
import type { AnimationSpec, EditorState, GradientFill, Slide, SlideElement, Stroke, TextSpec, Theme } from "./types";
import { openColorPicker } from "./ui";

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
const collapsed = new Set<string>();
let snapshotTaken = false;
/** 面板滚动位置：重建后要还原，否则改一个字段就跳回顶部。 */
let panelScrollTop = 0;

/* ------------------------------------------------------------------ 入口 */

/**
 * 右侧格式面板：标题 / 标签页 / 页脚仍是应用自己的 DOM，
 * 分区与字段交给 `PropertyPanel`（schema 驱动），行布局与控件由面板统一渲染。
 */
export function renderInspector(root: HTMLElement, hooks: InspectorHooks): void {
  const state = hooks.state();
  const elements = hooks.elements();
  const slide = state.deck.slides[state.slideIndex];
  const editing = elements.length > 0;
  const title = editing ? (elements.length > 1 ? `${elements.length} elements` : "Format Shape") : "Slide";
  const previousPanel = root.querySelector<HTMLElement>(".lg-property-panel");
  const scrollTop = previousPanel ? previousPanel.scrollTop || panelScrollTop : panelScrollTop;

  root.innerHTML = `
    <div class="dc-insp-head">
      <span class="dc-insp-head__title">${title}</span>
      <button type="button" class="dc-icon-btn" data-close-inspector title="Close pane">${icon("close", 13)}</button>
    </div>
    ${
      editing
        ? `<div class="dc-insp-tabs">
             <button type="button" class="dc-insp-tab ${activeTab === "shape" ? "is-active" : ""}" data-insp-tab="shape">${icon(
               "shapes",
               13
             )} Shape</button>
             <button type="button" class="dc-insp-tab ${activeTab === "text" ? "is-active" : ""}" data-insp-tab="text">${icon(
    "textBox",
    13
  )} Text</button>
           </div>`
        : ""
    }
    <div class="dc-insp-body"></div>
    <div class="dc-insp-footer">Slide ${state.slideIndex + 1} · ${
    slide?.elements.length ?? 0
  } elements · ${slide?.hidden ? "Hidden" : "Visible"}</div>
  `;

  bindChrome(root, hooks, editing);

  const sections = editing ? elementSections(state, elements, hooks) : slideSections(state, hooks);
  const panel = new PropertyPanel({
    className: "dc-insp-panel",
    sections: withCollapsed(sections),
    onChange: (key, value) => {
      editNow(hooks);
      applyValue(key, value, hooks);
      hooks.renderCanvas();
    },
    onCommit: (key, value) => {
      applyValue(key, value, hooks);
      refresh(hooks);
    },
    onSectionToggle: (id, isCollapsed) => {
      if (isCollapsed) collapsed.add(id);
      else collapsed.delete(id);
    }
  });

  root.querySelector(".dc-insp-body")?.appendChild(panel.root);
  panel.root.addEventListener("scroll", () => (panelScrollTop = panel.root.scrollTop), { passive: true });
  // 面板刚挂载时还没完成布局，直接赋值会被夹到 0；等布局稳定后再恢复。
  const restoreScroll = () => (panel.root.scrollTop = scrollTop);
  restoreScroll();
  if (scrollTop > 0) {
    requestAnimationFrame(restoreScroll);
    requestAnimationFrame(() => requestAnimationFrame(restoreScroll));
  }
}

function withCollapsed(sections: PropertySectionSchema[]): PropertySectionSchema[] {
  return sections.map(section => ({ ...section, collapsed: collapsed.has(section.id ?? section.title) }));
}

function refresh(hooks: InspectorHooks): void {
  snapshotTaken = false;
  hooks.refresh();
}

/** 一次编辑手势只记一条撤销快照（连续拖拽 / 逐字符输入算同一次）。 */
function editNow(hooks: InspectorHooks): void {
  if (snapshotTaken) return;
  hooks.snapshot();
  snapshotTaken = true;
}

function bindChrome(root: HTMLElement, hooks: InspectorHooks, editing: boolean): void {
  root
    .querySelector<HTMLElement>("[data-close-inspector]")
    ?.addEventListener("click", () => hooks.action("closeInspector"));
  if (!editing) return;
  root.querySelectorAll<HTMLElement>("[data-insp-tab]").forEach(tab => {
    tab.addEventListener("click", () => {
      activeTab = (tab.dataset["inspTab"] as InspectorTab) ?? "shape";
      refresh(hooks);
    });
  });
}

/* ------------------------------------------------------------------ 字段工厂 */

function field(
  key: string,
  label: string,
  type: PropertyFieldSchema["type"],
  value: unknown,
  extra: Partial<PropertyFieldSchema> = {}
): PropertyFieldSchema {
  return { key, label, type, value, ...extra };
}

/** 整行自定义控件（分段按钮、色板、渐变编辑、按钮组等），标签留空。 */
function customField(key: string, render: () => HTMLElement): PropertyFieldSchema {
  // 外面再包一层：PropertyPanel 会给自定义元素加 `__custom`（flex 行），
  // 包一层后分段按钮 / 渐变编辑等控件能保留各自的 display。
  return {
    key,
    label: "",
    type: "custom",
    render: () => {
      const wrapper = document.createElement("div");
      wrapper.className = "dc-insp-widget";
      wrapper.appendChild(render());
      return wrapper;
    }
  };
}

/* ------------------------------------------------------------------ 自定义控件 */

function segmented(
  items: Array<{ value: string; label: string; active: boolean }>,
  onPick: (value: string) => void,
  insp?: string
): HTMLElement {
  const wrap = document.createElement("div");
  wrap.className = "dc-segment";
  for (const item of items) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `dc-segment__item${item.active ? " is-active" : ""}`;
    button.textContent = item.label;
    button.dataset["value"] = item.value;
    if (insp) button.dataset["insp"] = insp;
    button.addEventListener("click", () => onPick(item.value));
    wrap.appendChild(button);
  }
  return wrap;
}

function swatchButton(
  color: string,
  label: string,
  onPick: (color: string) => void,
  compact = false,
  insp?: string
): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `dc-insp-swatch${compact ? " dc-insp-swatch--compact" : ""}`;
  button.title = label;
  if (insp) button.dataset["insp"] = insp;
  const dot = document.createElement("span");
  dot.className = "dc-insp-swatch__color";
  dot.style.setProperty("--swatch", color || "#ffffff");
  if (!compact) {
    const text = document.createElement("span");
    text.className = "dc-insp-swatch__label";
    text.textContent = label;
    button.appendChild(text);
  }
  button.appendChild(dot);
  button.addEventListener("click", () => openColorPicker(button, color, onPick));
  return button;
}

function rowOf(...children: HTMLElement[]): HTMLElement {
  const row = document.createElement("div");
  row.className = "dc-insp-row";
  row.append(...children);
  return row;
}

function buttonRow(buttons: HTMLButtonElement[]): HTMLElement {
  const row = document.createElement("div");
  row.className = "dc-insp-row dc-insp-row--buttons";
  row.append(...buttons);
  return row;
}

function smallButton(label: string, onClick: () => void, active = false, insp?: string): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `dc-btn dc-btn--small${active ? " is-active" : ""}`;
  button.textContent = label;
  if (insp) button.dataset["insp"] = insp;
  button.addEventListener("click", onClick);
  return button;
}

function iconButton(name: string, label: string, onClick: () => void, active = false, insp?: string): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `dc-icon-btn${active ? " is-active" : ""}`;
  button.title = label;
  if (insp) button.dataset["insp"] = insp;
  button.innerHTML = icon(name as Parameters<typeof icon>[0], 14);
  button.addEventListener("click", onClick);
  return button;
}

function checkRow(label: string, checked: boolean, onChange: (checked: boolean) => void): HTMLLabelElement {
  const wrapper = document.createElement("label");
  wrapper.className = "dc-insp-check";
  const input = document.createElement("input");
  input.type = "checkbox";
  input.checked = checked;
  input.addEventListener("change", () => onChange(input.checked));
  wrapper.append(input, document.createTextNode(` ${label}`));
  return wrapper;
}

function gradientPresetRow(onPick: (preset: (typeof GRADIENT_PRESETS)[number]) => void): HTMLElement {
  const wrap = document.createElement("div");
  wrap.className = "dc-gradient-presets";
  for (const preset of GRADIENT_PRESETS) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "dc-gradient-preset";
    button.title = preset.name;
    const strip = document.createElement("span");
    strip.style.background = `linear-gradient(${preset.angle + 90}deg, ${preset.stops.map(stop => stop.color).join(", ")})`;
    button.appendChild(strip);
    button.addEventListener("click", () => onPick(preset));
    wrap.appendChild(button);
  }
  return wrap;
}

function gradientStopsEditor(
  gradient: GradientFill,
  hooks: InspectorHooks,
  apply: (mutate: (gradient: GradientFill) => void) => void,
  remove: (index: number) => void,
  add: () => void
): HTMLElement {
  const wrap = document.createElement("div");
  wrap.className = "dc-gradient-stops";

  const bar = document.createElement("div");
  bar.className = "dc-gradient-stop-bar";
  bar.style.background = `linear-gradient(90deg, ${[...gradient.stops]
    .sort((a, b) => a.position - b.position)
    .map(stop => `${stop.color} ${stop.position}%`)
    .join(", ")})`;
  wrap.appendChild(bar);

  gradient.stops.forEach((stop, index) => {
    const row = document.createElement("div");
    row.className = "dc-gradient-stop-row";
    row.appendChild(
      withStopColor(swatchButton(
        stop.color,
        "Stop color",
        color => {
          editNow(hooks);
          apply(next => {
            if (next.stops[index]) next.stops[index].color = color;
          });
          hooks.renderCanvas();
          refresh(hooks);
        },
        true
      ), index)
    );

    const range = document.createElement("input");
    range.type = "range";
    range.min = "0";
    range.max = "100";
    range.step = "1";
    range.value = String(stop.position);
    range.dataset["stopPos"] = String(index);
    const value = document.createElement("span");
    value.className = "dc-stop-value";
    value.textContent = `${Math.round(stop.position)}%`;
    range.addEventListener("input", () => {
      editNow(hooks);
      apply(next => {
        if (next.stops[index]) next.stops[index].position = Number(range.value);
      });
      value.textContent = `${range.value}%`;
      hooks.renderCanvas();
    });
    range.addEventListener("change", () => refresh(hooks));
    row.append(range, value);

    if (gradient.stops.length > 2) {
      row.appendChild(
        (() => {
          const button = iconButton("minus", "Remove stop", () => {
            editNow(hooks);
            remove(index);
            refresh(hooks);
          });
          button.dataset["stopRemove"] = String(index);
          return button;
        })()
      );
    }
    wrap.appendChild(row);
  });

  const addButton = smallButton("Add stop", () => {
    editNow(hooks);
    add();
    refresh(hooks);
  });
  addButton.dataset["stopAdd"] = "1";
  wrap.appendChild(addButton);
  return wrap;
}

/* ------------------------------------------------------------------ 幻灯片面板 */

function slideSections(state: EditorState, hooks: InspectorHooks): PropertySectionSchema[] {
  const slide = state.deck.slides[state.slideIndex];
  const theme = hooks.theme();
  const background = slide.background;
  const kind = background.kind;
  const bgColor = kind === "solid" ? background.color : theme.background;
  const gradient: GradientFill =
    kind === "gradient"
      ? background.gradient
      : {
          angle: 0,
          stops: [
            { color: theme.background, position: 0 },
            { color: theme.surface, position: 100 }
          ]
        };

  const backgroundFields: PropertyFieldSchema[] = [
    customField("bgKind", () =>
      segmented(
        [
          { value: "theme", label: "Theme", active: kind === "theme" },
          { value: "solid", label: "Solid", active: kind === "solid" },
          { value: "gradient", label: "Gradient", active: kind === "gradient" }
        ],
        value => {
          editNow(hooks);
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
          refresh(hooks);
        },
        "bgKind"
      )
    )
  ];

  if (kind !== "theme") {
    backgroundFields.push(
      customField("bgColor", () =>
        rowOf(
          swatchButton(bgColor, "Background color", color => {
            editNow(hooks);
            slide.background = { kind: "solid", color };
            hooks.renderCanvas();
            refresh(hooks);
          })
        )
      )
    );
  }

  if (kind === "gradient") {
    backgroundFields.push(
      customField("bgGradientPreset", () =>
        gradientPresetRow(preset => {
          editNow(hooks);
          slide.background = {
            kind: "gradient",
            gradient: { angle: preset.angle, stops: preset.stops.map(stop => ({ ...stop })) }
          };
          refresh(hooks);
        })
      ),
      field("bgAngle", "Angle", "number", gradient.angle, { min: 0, max: 360, unit: "°" })
    );
  }

  return [
    { id: "Background", title: "Background", fields: backgroundFields },
    {
      id: "Transition",
      title: "Transition",
      fields: [
        field(
          "slideTransition",
          "",
          "select",
          slide.transition,
          { options: TRANSITIONS.map(transition => ({ value: transition.id, label: transition.name })) }
        ),
        field("slideDuration", "Duration", "number", slide.transitionDuration, {
          min: 0.1,
          max: 5,
          step: 0.1,
          unit: "s"
        })
      ]
    },
    {
      id: "Theme",
      title: "Theme",
      fields: [
        customField("theme", () => {
          const grid = document.createElement("div");
          grid.className = "dc-insp-theme-grid";
          for (const item of THEMES) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = `dc-insp-theme${item.id === state.deck.themeId ? " is-active" : ""}`;
            button.title = item.name;
            button.dataset["insp"] = "theme";
            button.dataset["value"] = item.id;
            const chip = document.createElement("span");
            chip.style.background = item.background;
            for (const index of [0, 1, 3]) {
              const accent = document.createElement("i");
              accent.style.background = item.accents[index];
              chip.appendChild(accent);
            }
            const name = document.createElement("em");
            name.textContent = item.name;
            button.append(chip, name);
            button.addEventListener("click", () => hooks.action(`theme:${item.id}`));
            grid.appendChild(button);
          }
          return grid;
        })
      ]
    },
    {
      id: "Slide size",
      title: "Slide size",
      fields: [
        customField("slideSize", () =>
          buttonRow(
            SLIDE_SIZES.map(size => {
              const button = smallButton(
                size.label,
                () => hooks.action(`slideSize:${size.w}x${size.h}`),
                state.deck.size.w === size.w && state.deck.size.h === size.h,
                "slideSize"
              );
              button.dataset["value"] = `${size.w}x${size.h}`;
              return button;
            })
          )
        )
      ]
    },
    {
      id: "Notes",
      title: "Notes",
      fields: [
        {
          key: "notesHint",
          label: "",
          type: "readonly",
          value: "Speaker notes are edited in the notes pane under the slide."
        }
      ]
    }
  ];
}

/* ------------------------------------------------------------------ 元素面板 */

function elementSections(_state: EditorState, elements: SlideElement[], hooks: InspectorHooks): PropertySectionSchema[] {
  const first = elements[0];
  const theme = hooks.theme();
  const fill = first.fill;
  const stroke = first.stroke;
  const fillColor =
    fill.kind === "theme"
      ? theme.accents[(fill.themeSlot ?? 0) % theme.accents.length]
      : fill.kind === "gradient"
      ? fill.gradient?.stops[0]?.color ?? "#e2711d"
      : fill.color;
  const gradient: GradientFill = fill.gradient ?? {
    angle: 0,
    stops: [
      { color: theme.accents[0], position: 0 },
      { color: theme.accents[2], position: 100 }
    ]
  };

  const fillFields: PropertyFieldSchema[] = [
    customField("fillKind", () =>
      segmented(
        [
          { value: "none", label: "None", active: fill.kind === "none" },
          { value: "solid", label: "Solid", active: fill.kind === "solid" },
          { value: "gradient", label: "Gradient", active: fill.kind === "gradient" },
          { value: "theme", label: "Theme", active: fill.kind === "theme" }
        ],
        value => {
          editNow(hooks);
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
          refresh(hooks);
        },
        "fillKind"
      )
    )
  ];

  if (fill.kind === "solid") {
    fillFields.push(
      customField("fillColor", () =>
        rowOf(
          swatchButton(fillColor, "Fill color", color => {
            editNow(hooks);
            elements.forEach(element => (element.fill = { ...element.fill, kind: "solid", color }));
            hooks.renderCanvas();
            refresh(hooks);
          })
        )
      ),
      field("fill.transparency", "Transparency", "slider", fill.transparency ?? 0, {
        min: 0,
        max: 100,
        step: 1,
        unit: "%"
      })
    );
  }

  if (fill.kind === "theme") {
    fillFields.push(
      customField("fillTheme", () => {
        const row = document.createElement("div");
        row.className = "dc-accent-row";
        theme.accents.forEach((color: string, index: number) => {
          const button = document.createElement("button");
          button.type = "button";
          button.className = `dc-accent-swatch${(fill.themeSlot ?? 0) === index ? " is-active" : ""}`;
          button.style.setProperty("--swatch", color);
          button.title = `Accent ${index + 1}`;
          button.addEventListener("click", () => {
            editNow(hooks);
            elements.forEach(element => {
              element.fill = { ...element.fill, kind: "theme", themeSlot: index };
            });
            refresh(hooks);
          });
          row.appendChild(button);
        });
        return row;
      }),
      field("fill.transparency", "Transparency", "slider", fill.transparency ?? 0, {
        min: 0,
        max: 100,
        step: 1,
        unit: "%"
      })
    );
  }

  if (fill.kind === "gradient") {
    fillFields.push(
      customField("gradientPreset", () =>
        gradientPresetRow(preset => {
          editNow(hooks);
          elements.forEach(element => {
            element.fill = {
              ...element.fill,
              kind: "gradient",
              gradient: { angle: preset.angle, stops: preset.stops.map(stop => ({ ...stop })) }
            };
          });
          refresh(hooks);
        })
      ),
      field("gradientAngle", "Angle", "number", gradient.angle, { min: 0, max: 360, unit: "°" }),
      customField("gradientStops", () =>
        gradientStopsEditor(
          gradient,
          hooks,
          mutate => {
            elements.forEach(element => {
              if (element.fill.gradient) mutate(element.fill.gradient);
            });
          },
          index => {
            elements.forEach(element => {
              const target = element.fill.gradient;
              if (target && target.stops.length > 2) target.stops.splice(index, 1);
            });
          },
          () => {
            elements.forEach(element => {
              element.fill.gradient?.stops.push({ color: theme.accents[3], position: 50 });
            });
          }
        )
      )
    );
  }

  const lineFields: PropertyFieldSchema[] = [
    customField("lineKind", () =>
      segmented(
        [
          { value: "none", label: "None", active: stroke.kind === "none" },
          { value: "solid", label: "Solid", active: stroke.kind === "solid" }
        ],
        value => {
          editNow(hooks);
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
          refresh(hooks);
        },
        "lineKind"
      )
    )
  ];

  if (stroke.kind === "solid") {
    lineFields.push(
      customField("lineColor", () =>
        rowOf(
          swatchButton(stroke.color, "Line color", color => {
            editNow(hooks);
            elements.forEach(element => (element.stroke = { ...element.stroke, kind: "solid", color }));
            hooks.renderCanvas();
            refresh(hooks);
          })
        )
      ),
      field("stroke.width", "Width", "number", stroke.width, { min: 0, max: 50, step: 0.5, unit: "pt" }),
      field("stroke.dash", "Dash", "select", stroke.dash, {
        options: [
          { value: "solid", label: "Solid" },
          { value: "dash", label: "Dashed" },
          { value: "dot", label: "Dotted" }
        ]
      }),
      field("stroke.transparency", "Transparency", "slider", stroke.transparency ?? 0, {
        min: 0,
        max: 100,
        step: 1,
        unit: "%"
      })
    );
  }

  const shadow = first.shadow;
  const effectFields: PropertyFieldSchema[] = [field("shadow.enabled", "Shadow", "toggle", shadow.enabled)];
  if (shadow.enabled) {
    effectFields.push(
      customField("shadowColor", () =>
        rowOf(
          swatchButton(shadow.color, "Shadow color", color => {
            editNow(hooks);
            elements.forEach(element => (element.shadow = { ...element.shadow, color, enabled: true }));
            hooks.renderCanvas();
            refresh(hooks);
          })
        )
      ),
      field("shadow.blur", "Blur", "number", shadow.blur, { min: 0, max: 120, unit: "px" }),
      field("shadow.offsetX", "Distance X", "number", shadow.offsetX, { min: -200, max: 200, unit: "px" }),
      field("shadow.offsetY", "Distance Y", "number", shadow.offsetY, { min: -200, max: 200, unit: "px" })
    );
  }
  effectFields.push(
    customField("noEffects", () =>
      buttonRow([
        smallButton("Remove effects", () => {
          editNow(hooks);
          elements.forEach(element => (element.shadow.enabled = false));
          refresh(hooks);
        })
      ])
    )
  );

  const geometryFields: PropertyFieldSchema[] = [
    field("xIn", "X", "number", Number((first.x / 120).toFixed(2)), { step: 0.01, unit: "in" }),
    field("yIn", "Y", "number", Number((first.y / 120).toFixed(2)), { step: 0.01, unit: "in" }),
    field("wIn", "Width", "number", Number((first.w / 120).toFixed(2)), { min: 0.1, step: 0.01, unit: "in" }),
    field("hIn", "Height", "number", Number((first.h / 120).toFixed(2)), { min: 0.1, step: 0.01, unit: "in" }),
    field("rotation", "Rotation", "number", first.rotation, { min: -360, max: 360, unit: "°" })
  ];

  const arrangeFields: PropertyFieldSchema[] = [
    customField("arrange", () => {
      const wrap = document.createElement("div");
      wrap.className = "dc-insp-arrange";
      wrap.appendChild(
        buttonRow([
          smallButton("Forward", () => hooks.action("bringForward"), false, "bringForward"),
          smallButton("Backward", () => hooks.action("sendBackward"), false, "sendBackward"),
          smallButton("To Front", () => hooks.action("bringToFront"), false, "bringToFront"),
          smallButton("To Back", () => hooks.action("sendToBack"), false, "sendToBack")
        ])
      );
      const alignRow = document.createElement("div");
      alignRow.className = "dc-insp-row dc-insp-row--icons";
      const aligns: Array<[string, string, string]> = [
        ["objAlignLeft", "alignLeft", "Align left"],
        ["objAlignCenter", "alignCenter", "Center horizontally"],
        ["objAlignRight", "alignRight", "Align right"],
        ["objAlignTop", "chevronDown", "Align top"],
        ["objAlignMiddle", "minus", "Center vertically"],
        ["objAlignBottom", "chevronRight", "Align bottom"]
      ];
      for (const [action, iconName, label] of aligns) {
        alignRow.appendChild(iconButton(iconName, label, () => hooks.action(action), false, action));
      }
      wrap.appendChild(alignRow);
      return wrap;
    }),
    field("locked", "Lock element", "toggle", first.locked)
  ];

  const text = first.text;
  const textFields: PropertyFieldSchema[] = text
    ? [
        field("text.fontFamily", "Font", "select", text.fontFamily, {
          options: [{ value: "", label: "Theme font" }, ...FONT_CHOICES.map(font => ({ value: font, label: font }))]
        }),
        field("text.fontSize", "Size", "number", text.fontSize, { min: 6, max: 400, unit: "pt" }),
        field("text.lineHeight", "Line height", "number", text.lineHeight, { min: 0.6, max: 4, step: 0.05 }),
        field("text.spaceAfter", "Space after", "number", text.spaceAfter, { min: 0, max: 120, unit: "px" }),
        customField("textColors", () =>
          rowOf(
            swatchButton(text.color || theme.text, "Text color", color => {
              editNow(hooks);
              elements.forEach(element => {
                if (element.text) element.text.color = color;
              });
              hooks.renderCanvas();
              refresh(hooks);
            }),
            swatchButton(text.highlight || "#fff3a3", "Highlight", color => {
              editNow(hooks);
              elements.forEach(element => {
                if (element.text) element.text.highlight = color;
              });
              hooks.renderCanvas();
              refresh(hooks);
            })
          )
        ),
        customField("textMarks", () => {
          const row = document.createElement("div");
          row.className = "dc-insp-row dc-insp-row--icons";
          const marks: Array<[string, string, boolean, string]> = [
            ["bold", "Bold", text.bold, "<b>B</b>"],
            ["italic", "Italic", text.italic, "<i>I</i>"],
            ["underline", "Underline", text.underline, "<u>U</u>"],
            ["strike", "Strikethrough", text.strike, "<s>S</s>"]
          ];
          for (const [action, label, active, glyph] of marks) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = `dc-insp-toggle${active ? " is-active" : ""}`;
            button.title = label;
            button.innerHTML = glyph;
            button.dataset["insp"] = action;
            button.addEventListener("click", () => hooks.action(action));
            row.appendChild(button);
          }
          return row;
        }),
        customField("textAlign", () => {
          const row = document.createElement("div");
          row.className = "dc-insp-row dc-insp-row--icons";
          const aligns: Array<[string, string, string, boolean]> = [
            ["alignLeft", "alignLeft", "Left", text.align === "left"],
            ["alignCenter", "alignCenter", "Center", text.align === "center"],
            ["alignRight", "alignRight", "Right", text.align === "right"],
            ["alignJustify", "alignJustify", "Justify", text.align === "justify"]
          ];
          for (const [action, iconName, label, active] of aligns) {
            row.appendChild(iconButton(iconName, label, () => hooks.action(action), active, action));
          }
          return row;
        }),
        customField("textList", () =>
          rowOf(
            withField(checkRow("Bullets", text.bullets, checked => {
              editNow(hooks);
              elements.forEach(element => {
                if (element.text) element.text.bullets = checked;
              });
              refresh(hooks);
            }), "text.bullets"),
            withField(checkRow("Numbering", text.numbered, checked => {
              editNow(hooks);
              elements.forEach(element => {
                if (element.text) element.text.numbered = checked;
              });
              refresh(hooks);
            }), "text.numbered")
          )
        ),
        field("text.valign", "Vertical", "select", text.valign, {
          options: [
            { value: "top", label: "Top" },
            { value: "middle", label: "Middle" },
            { value: "bottom", label: "Bottom" }
          ]
        })
      ]
    : [
        {
          key: "textHint",
          label: "",
          type: "readonly",
          value: "This element has no text. Add text from the Insert tab or double-click the shape."
        }
      ];

  const animation = first.animation;
  const animationFields: PropertyFieldSchema[] = [
    customField("animationName", () => {
      const wrap = document.createElement("div");
      wrap.className = "dc-insp-row";
      const select = document.createElement("select");
      select.className = "dc-insp-select";
      select.dataset["field"] = "animationName";
      const none = document.createElement("option");
      none.value = "";
      none.textContent = "None";
      none.selected = !animation;
      select.appendChild(none);
      for (const gallery of ANIMATION_GROUPS) {
        const group = document.createElement("optgroup");
        group.label = gallery.label;
        for (const item of gallery.items) {
          const option = document.createElement("option");
          option.value = item.name;
          option.textContent = item.name;
          option.selected = animation?.name === item.name;
          group.appendChild(option);
        }
        select.appendChild(group);
      }
      select.addEventListener("change", () => {
        editNow(hooks);
        elements.forEach(element => {
          if (!select.value) {
            element.animation = undefined;
            return;
          }
          const definition = ANIMATION_BY_NAME[select.value];
          if (!definition) return;
          const next: AnimationSpec = {
            name: definition.name,
            category: definition.category,
            icon: definition.icon,
            duration: element.animation?.duration ?? 0.5,
            delay: element.animation?.delay ?? 0
          };
          element.animation = next;
        });
        refresh(hooks);
      });
      wrap.appendChild(select);
      return wrap;
    })
  ];
  if (animation) {
    animationFields.push(
      field("animationDuration", "Duration", "number", animation.duration, { min: 0.1, max: 5, step: 0.1, unit: "s" })
    );
  }

  const animationSection: PropertySectionSchema = {
    id: activeTab === "shape" ? "Animation" : "TextAnimation",
    title: "Animation",
    fields: animationFields
  };

  if (activeTab === "shape") {
    return [
      { id: "Fill", title: "Fill", fields: fillFields },
      { id: "Line", title: "Line", fields: lineFields },
      { id: "Effects", title: "Effects", fields: effectFields },
      { id: "Size & position", title: "Size & position", fields: geometryFields },
      { id: "Arrange", title: "Arrange", fields: arrangeFields },
      animationSection
    ];
  }
  return [{ id: "TextFormatter", title: "Text", fields: textFields }, animationSection];
}

/* ------------------------------------------------------------------ 写入字段值 */

function applyValue(key: string, raw: unknown, hooks: InspectorHooks): void {
  const state = hooks.state();
  const elements = hooks.elements();
  const slide = state.deck.slides[state.slideIndex] as Slide;
  const text = typeof raw === "string" ? raw : "";
  const number = typeof raw === "number" ? raw : Number(raw);
  const hasNumber = typeof raw === "number" ? Number.isFinite(raw) : text !== "" && !Number.isNaN(number);
  const checked = Boolean(raw);

  switch (key) {
    case "slideTransition":
      slide.transition = text as Slide["transition"];
      return;
    case "slideDuration":
      if (hasNumber) slide.transitionDuration = Math.max(0.1, number);
      return;
    case "bgAngle":
      if (hasNumber && slide.background.kind === "gradient") slide.background.gradient.angle = number;
      return;
    case "xIn":
      if (hasNumber) elements.forEach(element => (element.x = Math.round(number * 120)));
      return;
    case "yIn":
      if (hasNumber) elements.forEach(element => (element.y = Math.round(number * 120)));
      return;
    case "wIn":
      if (hasNumber) elements.forEach(element => (element.w = Math.max(8, Math.round(number * 120))));
      return;
    case "hIn":
      if (hasNumber) elements.forEach(element => (element.h = Math.max(8, Math.round(number * 120))));
      return;
    case "rotation":
      if (hasNumber) elements.forEach(element => (element.rotation = number));
      return;
    case "locked":
      elements.forEach(element => (element.locked = checked));
      return;
    case "fill.transparency":
      if (hasNumber) elements.forEach(element => (element.fill.transparency = number));
      return;
    case "stroke.width":
      if (hasNumber) elements.forEach(element => (element.stroke.width = Math.max(0, number)));
      return;
    case "stroke.transparency":
      if (hasNumber) elements.forEach(element => (element.stroke.transparency = number));
      return;
    case "stroke.dash":
      elements.forEach(element => (element.stroke.dash = text as Stroke["dash"]));
      return;
    case "shadow.enabled":
      elements.forEach(element => (element.shadow.enabled = checked));
      return;
    case "shadow.blur":
      if (hasNumber) elements.forEach(element => (element.shadow.blur = Math.max(0, number)));
      return;
    case "shadow.offsetX":
      if (hasNumber) elements.forEach(element => (element.shadow.offsetX = number));
      return;
    case "shadow.offsetY":
      if (hasNumber) elements.forEach(element => (element.shadow.offsetY = number));
      return;
    case "gradientAngle":
      if (hasNumber)
        elements.forEach(element => {
          if (element.fill.gradient) element.fill.gradient.angle = number;
        });
      return;
    case "text.fontFamily":
      elements.forEach(element => {
        if (element.text) element.text.fontFamily = text;
      });
      return;
    case "text.fontSize":
      if (hasNumber) elements.forEach(element => element.text && (element.text.fontSize = Math.max(6, number)));
      return;
    case "text.lineHeight":
      if (hasNumber) elements.forEach(element => element.text && (element.text.lineHeight = Math.max(0.5, number)));
      return;
    case "text.spaceAfter":
      if (hasNumber) elements.forEach(element => element.text && (element.text.spaceAfter = Math.max(0, number)));
      return;
    case "text.valign":
      elements.forEach(element => element.text && (element.text.valign = text as TextSpec["valign"]));
      return;
    case "animationDuration":
      if (hasNumber)
        elements.forEach(element => element.animation && (element.animation.duration = Math.max(0.1, number)));
      return;
    default:
      return;
  }
}

/** 给复选框行补 `data-field`，兼容旧的字段选择器。 */
function withField<T extends HTMLElement>(element: T, key: string): T {
  element.dataset["field"] = key;
  return element;
}

/** 给渐变色标色板补 `data-stop-color`。 */
function withStopColor<T extends HTMLElement>(element: T, index: number): T {
  element.dataset["stopColor"] = String(index);
  return element;
}
