/**
 * 右侧面板：Properties（文档 / 元素 / 关键帧与缓动曲线）、Align、Library、History。
 * 面板只负责把交互翻译成 hooks 调用，文档真身始终由 App 持有。
 */
import { EASE_PRESETS, curveHandleAt, curvePointFromPixel, drawEaseCurve, type EaseId } from "./easing";
import { icon } from "./icons";
import {
  docDuration,
  keyframeAt,
  symbolById,
  type Doc,
  type Element,
  type Keyframe,
  type Layer,
  type SymbolDef,
  type TweenKind
} from "./model";
import { symbolThumbnail } from "./render";
import type { Selection } from "./stage";
import {
  button,
  checkboxInput,
  colorInput,
  el,
  field,
  numberInput,
  selectInput,
  sliderInput,
  textInput,
  toast
} from "./ui";

export type AlignKind = "left" | "hcenter" | "right" | "top" | "vcenter" | "bottom";

export interface PanelModel {
  doc: Doc;
  frame: number;
  selection: Selection | null;
  selectedLayer: Layer | null;
  selectedElement: Element | null;
  selectedKeyframe: Keyframe | null;
  fill: string;
  stroke: string;
  strokeWidth: number;
  toStage: boolean;
  historyLabels: string[];
  historyIndex: number;
  selectedSymbolId: string;
}

export interface PanelHooks {
  model(): PanelModel;
  beginEdit(label: string): void;
  mutateElement(mutate: (element: Element) => void, live?: boolean): void;
  updateDocument(patch: Partial<Pick<Doc, "width" | "height" | "fps" | "background">>): void;
  setKeyframeLabel(label: string): void;
  setEase(ease: EaseId, curve?: number[]): void;
  setTween(kind: TweenKind): void;
  align(kind: AlignKind): void;
  setToStage(value: boolean): void;
  placeSymbol(symbolId: string): void;
  selectSymbol(symbolId: string): void;
  convertToSymbol(): void;
  breakApart(): void;
  duplicateSelection(): void;
  deleteSelection(): void;
  setFill(color: string): void;
  setStroke(color: string, width?: number): void;
  selectHistory(index: number): void;
  commitEdit(): void;
}

const collapsed = new Set<string>();

function section(key: string, title: string, body: HTMLElement, subtitle?: string): HTMLElement {
  const wrap = el("section", `ac-section ac-section--${key}`);
  const open = !collapsed.has(key);
  const head = el("button", "ac-section__head");
  head.type = "button";
  head.innerHTML = `<span class="ac-section__chev">${icon(
    open ? "chevronDown" : "chevronRight",
    12
  )}</span><span class="ac-section__title">${title}</span>`;
  if (subtitle) head.appendChild(el("span", "ac-section__subtitle", subtitle));
  head.addEventListener("click", () => {
    if (collapsed.has(key)) collapsed.delete(key);
    else collapsed.add(key);
    const parent = wrap.parentElement;
    if (parent) {
      const scrollTop = parent.parentElement?.scrollTop ?? 0;
      wrap.replaceWith(section(key, title, body, subtitle));
      if (parent.parentElement) parent.parentElement.scrollTop = scrollTop;
    }
  });
  wrap.appendChild(head);
  if (open) wrap.appendChild(body);
  return wrap;
}

function block(title: string): HTMLElement {
  const node = el("div", "ac-block");
  node.appendChild(el("div", "ac-block__title", title));
  return node;
}

export class SidePanels {
  public root: HTMLElement;
  private scroll: HTMLElement;
  private hooks: PanelHooks;

  constructor(container: HTMLElement, hooks: PanelHooks) {
    this.hooks = hooks;
    this.root = el("aside", "ac-panels");
    this.scroll = el("div", "ac-panels__scroll");
    this.root.appendChild(this.scroll);
    container.appendChild(this.root);
  }

  render(): void {
    const model = this.hooks.model();
    const scrollTop = this.scroll.scrollTop;
    this.scroll.innerHTML = "";
    this.scroll.append(
      this.propertiesSection(model),
      this.alignSection(model),
      this.librarySection(model),
      this.historySection(model)
    );
    this.scroll.scrollTop = scrollTop;
  }

  /* ------------------------------------------------------------------ Properties */

  private propertiesSection(model: PanelModel): HTMLElement {
    const body = el("div", "ac-section__body ac-props");
    if (model.selectedElement) {
      body.appendChild(this.elementBlock(model, model.selectedElement));
    } else {
      body.appendChild(this.documentBlock(model));
    }
    if (model.selectedLayer) body.appendChild(this.frameBlock(model, model.selectedLayer));
    return section("properties", "Properties", body);
  }

  private documentBlock(model: PanelModel): HTMLElement {
    const doc = model.doc;
    const node = block("Document");
    node.appendChild(
      field(
        "Size",
        joinControls([
          numberInput(doc.width, value => this.hooks.updateDocument({ width: value }), {
            min: 16,
            max: 8192,
            width: "56px"
          }),
          numberInput(doc.height, value => this.hooks.updateDocument({ height: value }), {
            min: 16,
            max: 8192,
            width: "56px"
          }),
          el("span", "ac-field__suffix", "px")
        ])
      )
    );
    node.appendChild(
      field(
        "Frame rate",
        joinControls([
          numberInput(doc.fps, value => this.hooks.updateDocument({ fps: Math.max(1, value) }), {
            min: 1,
            max: 120,
            step: 1,
            width: "48px"
          }),
          el("span", "ac-field__suffix", "fps")
        ])
      )
    );
    const stageRow = field(
      "Stage",
      joinControls([
        colorInput(doc.background, value => this.hooks.updateDocument({ background: value }), "Stage color")
      ])
    );
    node.appendChild(stageRow);
    node.appendChild(el("div", "ac-block__note", `${docDuration(doc)} frames at ${doc.fps} fps`));
    return node;
  }

  private frameBlock(model: PanelModel, layer: Layer): HTMLElement {
    const keyframe = keyframeAt(layer, model.frame);
    const label = `Frame ${model.frame} · ${layer.name}`;
    const node = block(label);
    const subtitle = keyframe
      ? `Keyframe at ${keyframe.start} · ${keyframe.length} frames · ${keyframe.elements.length} element${
          keyframe.elements.length === 1 ? "" : "s"
        }`
      : "No keyframe at this frame — press F6 to create one";
    node.appendChild(el("div", "ac-block__note", subtitle));
    if (!keyframe) return node;

    const labelInput = textInput(keyframe.label, value => this.hooks.setKeyframeLabel(value), "Label");
    node.appendChild(field("Label", labelInput));

    const ease = selectInput(
      keyframe.ease,
      [
        ...EASE_PRESETS.map(preset => ({ value: preset.id, label: preset.label })),
        { value: "custom", label: "Custom ease" }
      ],
      value => this.hooks.setEase(value as EaseId)
    );
    node.appendChild(field("Tween", ease));

    const kind = selectInput(
      keyframe.tween,
      [
        { value: "none", label: "None" },
        { value: "classic", label: "Classic" },
        { value: "shape", label: "Shape" }
      ],
      value => this.hooks.setTween(value as TweenKind)
    );
    node.appendChild(field("Kind", kind));

    const canvas = el("canvas", "ac-ease");
    canvas.style.height = "84px";
    node.appendChild(canvas);
    this.bindCurve(canvas, keyframe);
    return node;
  }

  /** 缓动曲线：预设只读预览；拖动控制点会切换为 custom 并实时预览。 */
  private bindCurve(canvas: HTMLCanvasElement, keyframe: Keyframe): void {
    let dragging = 0;
    let curve = [...keyframe.curve];
    let handles = drawEaseCurve(canvas, curve, { showHandles: keyframe.ease === "custom" });

    const paint = (hover = -1) => {
      const current = this.hooks.model().selectedKeyframe;
      curve = current ? [...current.curve] : curve;
      handles = drawEaseCurve(canvas, curve, {
        showHandles: (current?.ease ?? keyframe.ease) === "custom",
        hoverHandle: hover
      });
    };
    paint();
    requestAnimationFrame(paint);

    canvas.addEventListener("pointerdown", event => {
      const index = curveHandleAt(handles, event.clientX, event.clientY, 12);
      if (index < 0) return;
      event.preventDefault();
      dragging = index + 1;
      canvas.setPointerCapture(event.pointerId);
      this.hooks.beginEdit("Edit ease curve");
    });
    canvas.addEventListener("pointermove", event => {
      if (!dragging) return;
      const point = curvePointFromPixel(canvas, event.clientX, event.clientY);
      const next = [...curve];
      if (dragging === 1) {
        next[0] = Number(point.x.toFixed(3));
        next[1] = Number(point.y.toFixed(3));
      } else {
        next[2] = Number(point.x.toFixed(3));
        next[3] = Number(point.y.toFixed(3));
      }
      curve = next;
      handles = drawEaseCurve(canvas, curve, { showHandles: true, hoverHandle: dragging - 1 });
      this.hooks.setEase("custom", curve);
    });
    const stop = () => {
      if (dragging) this.hooks.commitEdit();
      dragging = 0;
    };
    canvas.addEventListener("pointerup", stop);
    canvas.addEventListener("pointercancel", stop);
    canvas.addEventListener("pointerleave", () => {
      if (!dragging) paint(-1);
    });
  }

  private elementBlock(model: PanelModel, element: Element): HTMLElement {
    const symbol = symbolById(model.doc, element.symbolId);
    const title =
      element.kind === "symbol" && symbol
        ? `${element.name} (Graphic · ${symbol.name})`
        : element.kind === "text"
        ? "Text"
        : "Shape";
    const node = block(title);

    node.appendChild(
      field(
        "Position",
        joinControls([
          numberInput(element.x, value => this.commit("Move element", target => (target.x = value)), {
            digits: 1,
            width: "58px"
          }),
          numberInput(element.y, value => this.commit("Move element", target => (target.y = value)), {
            digits: 1,
            width: "58px"
          })
        ])
      )
    );
    node.appendChild(
      field(
        "Scale",
        joinControls([
          numberInput(
            element.scaleX * 100,
            value => this.commit("Scale element", target => (target.scaleX = value / 100)),
            {
              digits: 1,
              width: "58px"
            }
          ),
          numberInput(
            element.scaleY * 100,
            value => this.commit("Scale element", target => (target.scaleY = value / 100)),
            {
              digits: 1,
              width: "58px"
            }
          ),
          el("span", "ac-field__suffix", "%")
        ])
      )
    );
    node.appendChild(
      field(
        "Rotation",
        joinControls([
          numberInput(element.rotation, value => this.commit("Rotate element", target => (target.rotation = value)), {
            digits: 1,
            width: "58px"
          }),
          el("span", "ac-field__suffix", "°")
        ])
      )
    );

    const alphaValue = el("span", "ac-field__suffix", `${Math.round(element.alpha * 100)} %`);
    const alphaSlider = sliderInput(
      Math.round(element.alpha * 100),
      value => {
        this.hooks.mutateElement(target => (target.alpha = value / 100), true);
        alphaValue.textContent = `${Math.round(value)} %`;
      },
      undefined,
      0,
      100
    );
    alphaSlider.addEventListener("pointerdown", () => this.hooks.beginEdit("Change alpha"));
    alphaSlider.addEventListener("change", () => this.hooks.commitEdit());
    const alphaRow = field("Alpha", joinControls([alphaSlider, alphaValue]));
    alphaRow.classList.add("ac-field--slider");
    node.appendChild(alphaRow);

    if (symbol) {
      node.appendChild(
        field(
          "Type",
          selectInput(
            symbol.type === "graphic" ? "Graphic" : "Movie Clip",
            [
              { value: "Graphic", label: "Graphic" },
              { value: "Movie Clip", label: "Movie Clip" }
            ],
            () => toast("Symbol type is fixed in this demo")
          )
        )
      );
      node.appendChild(
        field(
          "Looping",
          selectInput(
            element.loop,
            [
              { value: "loop", label: "Loop" },
              { value: "once", label: "Play once" },
              { value: "single", label: "Single frame" }
            ],
            value => this.commit("Change looping", target => (target.loop = value as Element["loop"]))
          )
        )
      );
      node.appendChild(
        field(
          "First frame",
          joinControls([
            numberInput(
              element.firstFrame,
              value => this.commit("Change first frame", target => (target.firstFrame = value)),
              {
                min: 1,
                max: 9999,
                width: "48px"
              }
            ),
            el("span", "ac-field__suffix", `of ${symbol.frames}`)
          ])
        )
      );
    }

    if (element.kind === "text") {
      const textField = textInput(
        element.text,
        value => this.commit("Edit text", target => (target.text = value)),
        "Text"
      );
      textField.classList.add("ac-input--wide");
      node.appendChild(field("Text", textField));
      node.appendChild(
        field(
          "Size",
          numberInput(element.fontSize, value => this.commit("Change font size", target => (target.fontSize = value)), {
            min: 4,
            max: 400,
            width: "52px"
          })
        )
      );
    } else if (element.kind !== "symbol") {
      const fillCheck = checkboxInput(
        element.fill !== "transparent",
        checked => this.commit("Toggle fill", target => (target.fill = checked ? model.fill : "transparent")),
        ""
      );
      node.appendChild(
        field(
          "Fill",
          joinControls([
            colorInput(
              element.gradient ? model.fill : element.fill,
              value =>
                this.commit("Change fill", target => {
                  target.fill = value;
                  target.gradient = null;
                }),
              "Fill color"
            ),
            fillCheck
          ])
        )
      );
      node.appendChild(
        field(
          "Stroke",
          joinControls([
            colorInput(
              element.stroke === "rgba(0,0,0,0)" ? model.stroke : element.stroke,
              value => this.commit("Change stroke", target => (target.stroke = value)),
              "Stroke color"
            ),
            numberInput(
              element.strokeWidth,
              value => this.commit("Change stroke width", target => (target.strokeWidth = value)),
              {
                min: 0,
                max: 100,
                digits: 1,
                width: "46px"
              }
            ),
            el("span", "ac-field__suffix", "px")
          ])
        )
      );
    }

    const actions = el("div", "ac-btn-grid");
    actions.append(
      button("Convert to Symbol", () => this.hooks.convertToSymbol()),
      button("Break Apart", () => this.hooks.breakApart()),
      button("Duplicate", () => this.hooks.duplicateSelection()),
      button("Delete", () => this.hooks.deleteSelection())
    );
    node.appendChild(actions);
    return node;
  }

  /* ------------------------------------------------------------------ Align */

  private alignSection(model: PanelModel): HTMLElement {
    const body = el("div", "ac-section__body ac-align");
    const grid = el("div", "ac-align__grid");
    const buttons: Array<[AlignKind, string, string]> = [
      ["left", "alignLeft", "Align left edges"],
      ["hcenter", "alignHCenter", "Align horizontal centers"],
      ["right", "alignRight", "Align right edges"],
      ["top", "alignTop", "Align top edges"],
      ["vcenter", "alignVCenter", "Align vertical centers"],
      ["bottom", "alignBottom", "Align bottom edges"]
    ];
    for (const [kind, iconName, title] of buttons) {
      const node = el("button", "ac-align__btn");
      node.type = "button";
      node.title = title;
      node.innerHTML = icon(iconName, 18);
      node.addEventListener("click", () => this.hooks.align(kind));
      grid.appendChild(node);
    }
    body.appendChild(grid);
    const opts = el("div", "ac-align__opts");
    opts.appendChild(checkboxInput(model.toStage, value => this.hooks.setToStage(value), "To stage"));
    body.appendChild(opts);
    return section("align", "Align", body);
  }

  /* ------------------------------------------------------------------ Library */

  private librarySection(model: PanelModel): HTMLElement {
    const body = el("div", "ac-section__body ac-library");
    body.appendChild(el("div", "ac-block__note", `${model.doc.symbols.length} items`));
    const list = el("div", "ac-library__list");
    for (const symbol of model.doc.symbols) {
      list.appendChild(this.libraryItem(model, symbol));
    }
    body.appendChild(list);
    const place = button("Place on stage", () => {
      if (model.selectedSymbolId) this.hooks.placeSymbol(model.selectedSymbolId);
    });
    place.classList.add("ac-library__place");
    body.appendChild(place);
    return section("library", "Library", body, `${model.doc.symbols.length} items`);
  }

  private libraryItem(model: PanelModel, symbol: SymbolDef): HTMLElement {
    const row = el("button", `ac-library__item${model.selectedSymbolId === symbol.id ? " is-selected" : ""}`);
    row.type = "button";
    const thumb = el("span", "ac-library__thumb");
    const data = symbolThumbnail(model.doc, symbol.id, 22);
    thumb.style.backgroundImage = data ? `url(${data})` : "";
    row.appendChild(thumb);
    row.appendChild(el("span", "ac-library__name", symbol.name));
    row.appendChild(
      el("span", "ac-library__meta", `${symbol.type === "graphic" ? "Graphic" : "Clip"} · ${symbol.frames}f`)
    );
    row.addEventListener("click", () => this.hooks.selectSymbol(symbol.id));
    return row;
  }

  /* ------------------------------------------------------------------ History */

  private historySection(model: PanelModel): HTMLElement {
    const body = el("div", "ac-section__body ac-history");
    const list = el("div", "ac-history__list");
    model.historyLabels.forEach((label, index) => {
      const row = el("button", "ac-history__item", label);
      row.type = "button";
      row.classList.toggle("is-current", index === model.historyIndex);
      row.classList.toggle("is-future", index > model.historyIndex);
      row.addEventListener("click", () => this.hooks.selectHistory(index));
      list.appendChild(row);
    });
    body.appendChild(list);
    return section(
      "history",
      "History",
      body,
      `${model.historyLabels.length} ${model.historyLabels.length === 1 ? "step" : "steps"}`
    );
  }

  /* ------------------------------------------------------------------ 工具 */

  private commit(label: string, mutate: (element: Element) => void): void {
    this.hooks.beginEdit(label);
    this.hooks.mutateElement(mutate);
    this.hooks.commitEdit();
  }
}

function joinControls(controls: HTMLElement[]): HTMLElement {
  const wrap = el("span", "ac-field__group");
  controls.forEach(control => wrap.appendChild(control));
  return wrap;
}
