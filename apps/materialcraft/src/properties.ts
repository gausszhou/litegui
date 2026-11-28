/**
 * 右侧属性面板：选中节点时显示该节点的参数、输入与输出；未选中节点时显示图属性。
 *
 * 与参考一致的分组（BASE PARAMETERS / SPECIFIC PARAMETERS / INPUT PARAMETERS / OUTPUTS），
 * 控件为自绘的行式滑杆、颜色块与下拉框。参数修改立即生效，指针释放 / change 时提交一次历史。
 */
import type { ChannelId, GraphNode, MaterialGraph, ParamSpec, ParamValue } from "./project";
import { MATERIAL_CHANNELS, categoryColor, categoryLabel, incomingLink, nodeById, nodeDef } from "./project";
import { icon } from "./icons";
import { el, escapeHtml, iconButton, q } from "./ui";

export interface PropertiesCallbacks {
  onParamChange(nodeId: string, paramId: string, value: ParamValue, commit: boolean): void;
  onTitleChange(nodeId: string, title: string): void;
  onGraphChange(
    patch: Partial<Pick<MaterialGraph, "name" | "width" | "height" | "outputFormat" | "seed">> & {
      meta?: Partial<MaterialGraph["meta"]>;
    },
    commit: boolean
  ): void;
  onPreviewNode(nodeId: string, portId: string | null): void;
  onPreviewChannel(channel: ChannelId): void;
  onRandomSeed(): void;
  onSelectNode(nodeId: string | null): void;
  onFrameNode(nodeId: string): void;
  onDuplicateNode(nodeId: string): void;
  onDeleteNode(nodeId: string): void;
}

const GRAPH_CATEGORIES = ["Surface", "Organic", "Stone", "Metal", "Fabric", "Man-made"];

export class PropertiesPanel {
  public root: HTMLElement;
  private body: HTMLElement;
  private callbacks: PropertiesCallbacks;
  private node: GraphNode | null = null;
  private graph: MaterialGraph | null = null;
  private collapsed = new Set<string>();
  private renderQueued = false;

  constructor(container: HTMLElement, callbacks: PropertiesCallbacks) {
    this.callbacks = callbacks;
    this.root = el("aside", "mc-props");
    this.body = el("div", "mc-props__body");
    this.root.appendChild(this.body);
    container.appendChild(this.root);
    this.bind();
  }

  /** 重建面板；参数拖动期间不要调用，避免抢走滑杆的指针。 */
  render(node: GraphNode | null, graph: MaterialGraph): void {
    this.node = node;
    this.graph = graph;
    const scroll = this.body.scrollTop;
    this.body.innerHTML = "";
    if (node) this.renderNode(node, graph);
    else this.renderGraph(graph);
    this.body.scrollTop = scroll;
  }

  private renderNode(node: GraphNode, graph: MaterialGraph): void {
    const def = nodeDef(node.kind);
    const accent = categoryColor(def.category);
    const head = el("div", "mc-props__head");
    head.style.setProperty("--mc-props-accent", accent);
    head.innerHTML = `
      <div class="mc-props__head-bar"></div>
      <div class="mc-props__head-main">
        <div class="mc-props__eyebrow">${escapeHtml(node.title.toUpperCase())} — PROPERTIES</div>
        <div class="mc-props__title-row">
          <span class="mc-props__swatch"></span>
          <span class="mc-props__title">${escapeHtml(node.title)}</span>
        </div>
        <p class="mc-props__desc">${escapeHtml(def.description)}</p>
        <div class="mc-props__meta">${escapeHtml(categoryLabel(def.category))} · ${escapeHtml(def.kind)}</div>
      </div>`;
    const swatch = q<HTMLElement>(".mc-props__swatch", head);
    swatch.style.background = accent;

    const actions = el("div", "mc-props__actions");
    const frame = iconButton("fit", "Frame node in graph", {}, 14);
    frame.addEventListener("click", () => this.callbacks.onFrameNode(node.id));
    const duplicate = iconButton("copy", "Duplicate node", {}, 14);
    duplicate.addEventListener("click", () => this.callbacks.onDuplicateNode(node.id));
    const remove = iconButton("trash", "Delete node", {}, 14);
    remove.addEventListener("click", () => this.callbacks.onDeleteNode(node.id));
    actions.append(frame, duplicate, remove);
    head.appendChild(actions);
    this.body.appendChild(head);

    const titleRow = el("div", "mc-props__field");
    titleRow.innerHTML = `<label class="mc-props__label">Name</label>`;
    const titleInput = el("input", "mc-props__input");
    titleInput.type = "text";
    titleInput.value = node.title;
    titleInput.addEventListener("change", () =>
      this.callbacks.onTitleChange(node.id, titleInput.value.trim() || def.title)
    );
    titleRow.appendChild(titleInput);
    this.body.appendChild(titleRow);

    this.section("base", "Base parameters", () => this.buildBaseParams(node, graph));
    if (def.params.length) {
      this.section("specific", "Specific parameters", () => this.buildParams(node, def.params));
    }
    if (def.inputs.length) {
      this.section("inputs", "Input parameters", () => this.buildInputs(node, graph));
    }
    if (def.outputs.length) {
      this.section("outputs", "Outputs", () => this.buildOutputs(node));
    }
    if (node.kind === "output") {
      this.section("channels", "Material channels", () => this.buildChannels(node, graph));
    }
  }

  private buildBaseParams(node: GraphNode, graph: MaterialGraph): HTMLElement {
    const wrap = el("div", "mc-props__group");
    wrap.appendChild(
      this.selectRow(
        "Output size",
        "Relative to input",
        [
          ["relative", "Relative to input"],
          ["absolute", "Absolute pixels"]
        ],
        () => undefined,
        "Output size is relative to the parent graph's size."
      )
    );
    wrap.appendChild(
      this.sliderRow(
        "Width",
        graph.width,
        { min: 16, max: 4096, step: 1, precision: 0 },
        value => {
          this.callbacks.onGraphChange({ width: value }, false);
        },
        value => this.callbacks.onGraphChange({ width: value }, true)
      )
    );
    wrap.appendChild(
      this.sliderRow(
        "Height",
        graph.height,
        { min: 16, max: 4096, step: 1, precision: 0 },
        value => {
          this.callbacks.onGraphChange({ height: value }, false);
        },
        value => this.callbacks.onGraphChange({ height: value }, true)
      )
    );
    wrap.appendChild(
      this.selectRow(
        "Output format",
        graph.outputFormat,
        [
          ["8", "8 bits per channel"],
          ["16", "16 bits per channel"],
          ["32", "32 bits per channel"]
        ],
        value => this.callbacks.onGraphChange({ outputFormat: value as MaterialGraph["outputFormat"] }, true)
      )
    );

    const seedParam = nodeDef(node.kind).params.find(spec => spec.id === "seed");
    if (seedParam) {
      wrap.appendChild(
        this.sliderRow(
          "Random seed",
          Number(node.params.seed ?? 0),
          { min: 0, max: 999, step: 1, precision: 0 },
          value => {
            this.callbacks.onParamChange(node.id, "seed", value, false);
          },
          value => this.callbacks.onParamChange(node.id, "seed", value, true),
          () => this.callbacks.onRandomSeed()
        )
      );
    } else {
      wrap.appendChild(
        this.sliderRow(
          "Random seed",
          graph.seed,
          { min: 0, max: 999, step: 1, precision: 0 },
          value => {
            this.callbacks.onGraphChange({ seed: value }, false);
          },
          value => this.callbacks.onGraphChange({ seed: value }, true),
          () => this.callbacks.onRandomSeed()
        )
      );
    }
    wrap.appendChild(
      this.toggleRow("Tiling (H and V)", true, undefined, "Every graph tiles seamlessly at any resolution.")
    );
    return wrap;
  }

  private buildParams(node: GraphNode, specs: ParamSpec[]): HTMLElement {
    const wrap = el("div", "mc-props__group");
    for (const spec of specs) {
      if (spec.id === "seed" || spec.id === "text") continue;
      const value = node.params[spec.id] ?? spec.default;
      if (spec.type === "slider") {
        wrap.appendChild(
          this.sliderRow(
            spec.label,
            Number(value),
            {
              min: spec.min ?? 0,
              max: spec.max ?? 1,
              step: spec.step ?? 0.01,
              unit: spec.unit,
              precision: spec.precision,
              hint: spec.hint
            },
            next => this.callbacks.onParamChange(node.id, spec.id, next, false),
            next => this.callbacks.onParamChange(node.id, spec.id, next, true)
          )
        );
      } else if (spec.type === "select") {
        wrap.appendChild(
          this.selectRow(
            spec.label,
            String(value),
            (spec.options ?? []).map(option => [option.value, option.label] as [string, string]),
            next => this.callbacks.onParamChange(node.id, spec.id, next, true),
            spec.hint
          )
        );
      } else if (spec.type === "color") {
        wrap.appendChild(
          this.colorRow(
            spec.label,
            String(value),
            next => this.callbacks.onParamChange(node.id, spec.id, next, false),
            next => this.callbacks.onParamChange(node.id, spec.id, next, true)
          )
        );
      } else if (spec.type === "toggle") {
        wrap.appendChild(
          this.toggleRow(
            spec.label,
            Boolean(value),
            next => this.callbacks.onParamChange(node.id, spec.id, next, true),
            spec.hint
          )
        );
      } else if (spec.type === "text" || spec.type === "number") {
        wrap.appendChild(
          this.textRow(
            spec.label,
            String(value),
            next => this.callbacks.onParamChange(node.id, spec.id, next, true),
            spec.hint,
            spec.type === "text"
          )
        );
      }
    }
    if (node.kind === "comment") {
      const textarea = el("textarea", "mc-props__textarea");
      textarea.value = String(node.params.text ?? "");
      textarea.rows = 5;
      textarea.addEventListener("input", () => this.callbacks.onParamChange(node.id, "text", textarea.value, false));
      textarea.addEventListener("change", () => this.callbacks.onParamChange(node.id, "text", textarea.value, true));
      wrap.appendChild(textarea);
    }
    return wrap;
  }

  private buildInputs(node: GraphNode, graph: MaterialGraph): HTMLElement {
    const wrap = el("div", "mc-props__group");
    for (const port of nodeDef(node.kind).inputs) {
      const link = incomingLink(graph, node.id, port.id);
      const source = link ? nodeById(graph, link.from) : null;
      const row = el("button", `mc-props__port-row${source ? " is-linked" : ""}`);
      row.type = "button";
      row.innerHTML = `<span class="mc-props__port-dot"></span><span class="mc-props__port-name">${escapeHtml(
        port.name
      )}</span><span class="mc-props__port-src">${
        source ? escapeHtml(`${source.title}.${link?.fromPort ?? "out"}`) : "Default value"
      }</span>`;
      if (source) row.addEventListener("click", () => this.callbacks.onSelectNode(source.id));
      else row.disabled = true;
      wrap.appendChild(row);
    }
    return wrap;
  }

  private buildOutputs(node: GraphNode): HTMLElement {
    const wrap = el("div", "mc-props__group");
    for (const port of nodeDef(node.kind).outputs) {
      const row = el("button", "mc-props__port-row is-linked");
      row.type = "button";
      row.innerHTML = `<span class="mc-props__port-dot"></span><span class="mc-props__port-name">${escapeHtml(
        port.name
      )}</span><span class="mc-props__port-src">Preview in 2D</span>`;
      row.addEventListener("click", () => this.callbacks.onPreviewNode(node.id, port.id));
      wrap.appendChild(row);
    }
    return wrap;
  }

  private buildChannels(node: GraphNode, graph: MaterialGraph): HTMLElement {
    const wrap = el("div", "mc-props__group");
    for (const channel of MATERIAL_CHANNELS) {
      const link = incomingLink(graph, node.id, channel.id);
      const source = link ? nodeById(graph, link.from) : null;
      const row = el("button", `mc-props__channel${source ? " is-linked" : ""}`);
      row.type = "button";
      const value = source ? `${source.title}.${link?.fromPort}` : formatChannelFallback(channel.id);
      row.innerHTML = `<span class="mc-props__channel-dot"></span><span class="mc-props__channel-label">${escapeHtml(
        channel.label
      )}</span><span class="mc-props__channel-src">${escapeHtml(value)}</span>${icon("eye", 13)}`;
      row.addEventListener("click", () => this.callbacks.onPreviewChannel(channel.id));
      wrap.appendChild(row);
    }
    return wrap;
  }

  private renderGraph(graph: MaterialGraph): void {
    const head = el("div", "mc-props__head");
    head.style.setProperty("--mc-props-accent", "#8f9aa6");
    head.innerHTML = `
      <div class="mc-props__head-bar"></div>
      <div class="mc-props__head-main">
        <div class="mc-props__eyebrow">${escapeHtml(graph.name.toUpperCase())} — PROPERTIES</div>
        <div class="mc-props__title-row">
          <span class="mc-props__swatch"></span>
          <span class="mc-props__title">${escapeHtml(graph.name)}</span>
        </div>
        <p class="mc-props__desc">${escapeHtml(graph.meta.description || "Graph-level settings for this material.")}</p>
        <div class="mc-props__meta">${escapeHtml(graph.meta.category || "Surface")} · graph</div>
      </div>`;
    this.body.appendChild(head);

    this.section("base", "Base parameters", () => {
      const wrap = el("div", "mc-props__group");
      wrap.appendChild(this.textRow("Name", graph.name, value => this.callbacks.onGraphChange({ name: value }, true)));
      wrap.appendChild(
        this.sliderRow(
          "Width",
          graph.width,
          { min: 16, max: 4096, step: 1, unit: " px", precision: 0 },
          value => this.callbacks.onGraphChange({ width: value }, false),
          value => this.callbacks.onGraphChange({ width: value }, true)
        )
      );
      wrap.appendChild(
        this.sliderRow(
          "Height",
          graph.height,
          { min: 16, max: 4096, step: 1, unit: " px", precision: 0 },
          value => this.callbacks.onGraphChange({ height: value }, false),
          value => this.callbacks.onGraphChange({ height: value }, true)
        )
      );
      wrap.appendChild(
        this.selectRow(
          "Output format",
          graph.outputFormat,
          [
            ["8", "8 bits per channel"],
            ["16", "16 bits per channel"],
            ["32", "32 bits per channel"]
          ],
          value => this.callbacks.onGraphChange({ outputFormat: value as MaterialGraph["outputFormat"] }, true)
        )
      );
      wrap.appendChild(
        this.sliderRow(
          "Random seed",
          graph.seed,
          { min: 0, max: 999, step: 1, precision: 0 },
          value => this.callbacks.onGraphChange({ seed: value }, false),
          value => this.callbacks.onGraphChange({ seed: value }, true),
          () => this.callbacks.onRandomSeed()
        )
      );
      return wrap;
    });

    this.section("attributes", "Attributes", () => {
      const wrap = el("div", "mc-props__group");
      wrap.appendChild(
        this.selectRow(
          "Category",
          graph.meta.category || "Surface",
          GRAPH_CATEGORIES.map(category => [category, category] as [string, string]),
          value => this.callbacks.onGraphChange({ meta: { category: value } }, true)
        )
      );
      wrap.appendChild(
        this.textRow(
          "Description",
          graph.meta.description,
          value => this.callbacks.onGraphChange({ meta: { description: value } }, true),
          "",
          true,
          true
        )
      );
      wrap.appendChild(
        this.textRow("Author", graph.meta.author, value =>
          this.callbacks.onGraphChange({ meta: { author: value } }, true)
        )
      );
      wrap.appendChild(
        this.textRow("Tags", graph.meta.tags, value => this.callbacks.onGraphChange({ meta: { tags: value } }, true))
      );
      return wrap;
    });

    this.section("inputs", "Input parameters", () => {
      const wrap = el("div", "mc-props__group");
      const note = el(
        "p",
        "mc-props__note",
        "Right-click a node output in the graph and choose “Preview in 2D”, or select any node output below."
      );
      wrap.appendChild(note);
      return wrap;
    });

    this.section("outputs", "Outputs", () => {
      const wrap = el("div", "mc-props__group");
      for (const channel of MATERIAL_CHANNELS) {
        const row = el("button", "mc-props__channel");
        row.type = "button";
        row.innerHTML = `<span class="mc-props__channel-dot"></span><span class="mc-props__channel-label">${escapeHtml(
          channel.label
        )}</span><span class="mc-props__channel-src">${escapeHtml(formatChannelFallback(channel.id))}</span>${icon(
          "eye",
          13
        )}`;
        row.addEventListener("click", () => this.callbacks.onPreviewChannel(channel.id));
        wrap.appendChild(row);
      }
      return wrap;
    });
  }

  /* ------------------------------ 行控件 ------------------------------ */

  private section(key: string, label: string, build: () => HTMLElement): void {
    const isCollapsed = this.collapsed.has(key);
    const holder = el("section", `mc-props__section${isCollapsed ? " is-collapsed" : ""}`);
    const header = el("button", "mc-props__section-head");
    header.type = "button";
    header.innerHTML = `<span class="mc-props__section-arrow">${icon(
      isCollapsed ? "chevronRight" : "chevronDown",
      12
    )}</span>${escapeHtml(label)}`;
    const content = el("div", "mc-props__section-body");
    content.appendChild(build());
    header.addEventListener("click", () => {
      if (this.collapsed.has(key)) this.collapsed.delete(key);
      else this.collapsed.add(key);
      this.scheduleRender();
    });
    holder.append(header, content);
    this.body.appendChild(holder);
  }

  private scheduleRender(): void {
    if (this.renderQueued) return;
    this.renderQueued = true;
    requestAnimationFrame(() => {
      this.renderQueued = false;
      if (this.graph && this.node) this.render(this.node, this.graph);
      else if (this.graph) this.render(null, this.graph);
    });
  }

  private sliderRow(
    label: string,
    value: number,
    options: { min: number; max: number; step: number; unit?: string; precision?: number; hint?: string },
    onInput: (value: number) => void,
    onCommit: (value: number) => void,
    onDice?: () => void
  ): HTMLElement {
    const row = el("div", "mc-prop mc-prop--slider");
    if (options.hint) row.title = options.hint;
    const head = el("div", "mc-prop__head");
    head.innerHTML = `<span class="mc-prop__label">${escapeHtml(label)}</span><span class="mc-prop__spacer"></span>`;
    const number = el("input", "mc-prop__number");
    number.type = "number";
    number.min = String(options.min);
    number.max = String(options.max);
    number.step = String(options.step);
    number.value = formatNumber(value, options.precision);
    const unit = options.unit ? el("span", "mc-prop__unit", options.unit) : null;
    head.appendChild(number);
    if (unit) head.appendChild(unit);
    row.appendChild(head);

    const range = el("input", "mc-prop__range");
    range.type = "range";
    range.min = String(options.min);
    range.max = String(options.max);
    range.step = String(options.step);
    range.value = String(value);
    range.addEventListener("input", () => {
      const next = Number(range.value);
      number.value = formatNumber(next, options.precision);
      onInput(next);
    });
    range.addEventListener("change", () => onCommit(Number(range.value)));
    number.addEventListener("input", () => {
      const next = clamp(Number(number.value), options.min, options.max);
      if (!Number.isFinite(next)) return;
      range.value = String(next);
      onInput(next);
    });
    number.addEventListener("change", () => {
      const next = clamp(Number(number.value), options.min, options.max);
      if (!Number.isFinite(next)) return;
      number.value = formatNumber(next, options.precision);
      range.value = String(next);
      onCommit(next);
    });
    row.appendChild(range);

    if (onDice) {
      const footer = el("div", "mc-prop__foot");
      const dice = el("button", "mc-prop__dice");
      dice.type = "button";
      dice.innerHTML = `${icon("dice", 13)}<span>New random seed</span>`;
      dice.addEventListener("click", onDice);
      footer.appendChild(dice);
      row.appendChild(footer);
    }
    return row;
  }

  private selectRow(
    label: string,
    value: string,
    options: Array<[string, string]>,
    onChange: (value: string) => void,
    hint?: string
  ): HTMLElement {
    const row = el("div", "mc-prop mc-prop--select");
    if (hint) row.title = hint;
    const head = el("div", "mc-prop__head");
    head.innerHTML = `<span class="mc-prop__label">${escapeHtml(label)}</span><span class="mc-prop__spacer"></span>`;
    const select = el("select", "mc-prop__select");
    for (const [optionValue, optionLabel] of options) {
      const option = el("option", "", optionLabel);
      option.value = optionValue;
      if (optionValue === value) option.selected = true;
      select.appendChild(option);
    }
    select.addEventListener("change", () => onChange(select.value));
    head.appendChild(select);
    row.appendChild(head);
    return row;
  }

  private colorRow(
    label: string,
    value: string,
    onInput: (value: string) => void,
    onCommit: (value: string) => void
  ): HTMLElement {
    const row = el("div", "mc-prop mc-prop--color");
    const head = el("div", "mc-prop__head");
    head.innerHTML = `<span class="mc-prop__label">${escapeHtml(label)}</span><span class="mc-prop__spacer"></span>`;
    const swatch = el("label", "mc-prop__swatch");
    const input = el("input", "mc-prop__color-input");
    input.type = "color";
    input.value = normalizeHex(value);
    const code = el("input", "mc-prop__hex");
    code.type = "text";
    code.value = normalizeHex(value);
    code.spellcheck = false;
    swatch.style.background = normalizeHex(value);
    swatch.appendChild(input);
    input.addEventListener("input", () => {
      swatch.style.background = input.value;
      code.value = input.value;
      onInput(input.value);
    });
    input.addEventListener("change", () => onCommit(input.value));
    code.addEventListener("change", () => {
      const hex = normalizeHex(code.value);
      input.value = hex;
      swatch.style.background = hex;
      code.value = hex;
      onCommit(hex);
    });
    head.append(code, swatch);
    row.appendChild(head);
    return row;
  }

  private toggleRow(label: string, value: boolean, onChange?: (value: boolean) => void, hint?: string): HTMLElement {
    const row = el("label", `mc-prop mc-prop--toggle${onChange ? "" : " is-disabled"}`);
    if (hint) row.title = hint;
    const input = el("input", "mc-prop__toggle");
    input.type = "checkbox";
    input.checked = value;
    if (!onChange) input.disabled = true;
    input.addEventListener("change", () => onChange?.(input.checked));
    row.append(input, el("span", "mc-prop__toggle-mark"));
    row.appendChild(el("span", "mc-prop__label", label));
    return row;
  }

  private textRow(
    label: string,
    value: string,
    onChange: (value: string) => void,
    hint = "",
    multiline = false,
    emptyPlaceholder = false
  ): HTMLElement {
    const row = el("div", "mc-prop mc-prop--text");
    if (hint) row.title = hint;
    const head = el("div", "mc-prop__head");
    head.innerHTML = `<span class="mc-prop__label">${escapeHtml(label)}</span><span class="mc-prop__spacer"></span>`;
    if (multiline) {
      row.appendChild(head);
      const area = el("textarea", "mc-props__textarea");
      area.rows = 3;
      area.value = value;
      if (emptyPlaceholder && !value) area.placeholder = "Short description used in the library";
      area.addEventListener("change", () => onChange(area.value));
      row.appendChild(area);
      return row;
    }
    const input = el("input", "mc-props__input");
    input.type = "text";
    input.value = value;
    input.addEventListener("change", () => onChange(input.value));
    head.appendChild(input);
    row.appendChild(head);
    return row;
  }

  private bind(): void {
    this.root.addEventListener("keydown", event => {
      const target = event.target as HTMLElement;
      if (target.classList.contains("mc-prop__range") || target.classList.contains("mc-prop__number")) {
        event.stopPropagation();
      }
    });
  }
}

function formatNumber(value: number, precision?: number): string {
  const digits = precision ?? (Number.isInteger(value) ? 0 : 3);
  return value.toFixed(digits);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function normalizeHex(value: string): string {
  const text = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(text)) return text.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(text)) {
    return `#${text[1]}${text[1]}${text[2]}${text[2]}${text[3]}${text[3]}`.toLowerCase();
  }
  return "#808080";
}

function formatChannelFallback(channel: ChannelId): string {
  const spec = MATERIAL_CHANNELS.find(item => item.id === channel);
  if (!spec) return "Default";
  if (spec.type === "color") return `${String(spec.fallback)} (default)`;
  return `${Number(spec.fallback).toFixed(2)} (default)`;
}
