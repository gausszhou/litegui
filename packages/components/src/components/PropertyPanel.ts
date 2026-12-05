import { EventMitter } from "@gausszhou/litegui-core";
import { NumberField } from "./NumberField";
import { SliderRow } from "./SliderRow";
import { icon } from "./Icons";

export type PropertyFieldType =
  | "number"
  | "slider"
  | "color"
  | "select"
  | "toggle"
  | "text"
  | "textarea"
  | "vector"
  | "readonly"
  | "custom";

export interface PropertySelectOption {
  value: string;
  label: string;
}

export interface PropertyFieldContext {
  schema: PropertyFieldSchema;
  value: unknown;
  setValue: (value: unknown, options?: { silent?: boolean }) => void;
}

export type PropertyValueChange = (value: unknown, meta: { live: boolean; key: string }) => void;

export interface PropertyFieldSchema {
  key: string;
  label: string;
  type: PropertyFieldType;
  value?: unknown;
  /** 提供后显示复位按钮，点击写回该值 */
  defaultValue?: unknown;
  min?: number;
  max?: number;
  step?: number;
  precision?: number;
  unit?: string;
  options?: PropertySelectOption[];
  rows?: number;
  placeholder?: string;
  disabled?: boolean;
  hint?: string;
  title?: string;
  /** vector 类型的分量数，默认 3 */
  components?: number;
  /** vector 类型的分量标签，默认 X/Y/Z/W */
  componentLabels?: string[];
  /** custom 类型的渲染函数 */
  render?: (context: PropertyFieldContext) => HTMLElement;
  /** custom 类型的外部更新钩子 */
  sync?: (element: HTMLElement, value: unknown) => void;
  /** 依据当前全部值决定是否显示 */
  visible?: (values: Record<string, unknown>) => boolean;
  onChange?: PropertyValueChange;
  onCommit?: (value: unknown, meta: { key: string }) => void;
}

export interface PropertySectionAction {
  label: string;
  title?: string;
  action: () => void;
}

export interface PropertySectionSchema {
  id?: string;
  title: string;
  fields: PropertyFieldSchema[];
  collapsible?: boolean;
  collapsed?: boolean;
  actions?: PropertySectionAction[];
}

export interface PropertyPanelOptions {
  id?: string;
  className?: string;
  sections?: PropertySectionSchema[];
  /** 单列（默认）或双列布局 */
  columns?: number;
  showFilter?: boolean;
  filterPlaceholder?: string;
  disabled?: boolean;
  onChange?: (key: string, value: unknown, meta: { live: boolean }) => void;
  onCommit?: (key: string, value: unknown) => void;
  onSectionToggle?: (id: string, collapsed: boolean) => void;
}

interface FieldRecord {
  schema: PropertyFieldSchema;
  row: HTMLElement;
  control: HTMLElement;
  get: () => unknown;
  set: (value: unknown, silent?: boolean) => void;
  setDisabled: (disabled: boolean) => void;
}

interface SectionRecord {
  schema: PropertySectionSchema;
  id: string;
  element: HTMLElement;
  header: HTMLElement;
  body: HTMLElement;
  collapsed: boolean;
  rows: HTMLElement[];
}

let uid = 0;

/**
 * PropertyPanel — schema 驱动的属性面板。
 *
 * 应用只需提供 `sections[].fields[]`，控件（数值拖拽、滑块行、颜色、下拉、开关、
 * 矢量、自定义）与 change/commit 两段式语义由面板统一处理；样式走 BEM + token，
 * 视觉由 app 覆写 `.lg-property-panel*`。
 *
 * ```ts
 * const panel = new PropertyPanel({
 *   sections: [
 *     {
 *       title: "变换",
 *       fields: [
 *         { key: "x", label: "X", type: "number", value: 0, unit: "px" },
 *         { key: "scale", label: "缩放", type: "slider", value: 1, min: 0.1, max: 4, step: 0.01 },
 *         { key: "color", label: "描边", type: "color", value: "#ff8800" },
 *         { key: "visible", label: "可见", type: "toggle", value: true }
 *       ]
 *     }
 *   ],
 *   onChange: (key, value, { live }) => preview(key, value, live),
 *   onCommit: (key, value) => history.push(`${key} = ${value}`)
 * });
 * ```
 *
 * BEM:
 *   .lg-property-panel, __filter, __section [--collapsed], __section-header,
 *   __section-title, __section-actions, __section-body, __row [--hidden/--disabled],
 *   __label, __control, __hint, __reset, __vector, __vector-item, __axis,
 *   __select, __toggle, __text, __textarea, __color, __swatch, __hex, __readonly, __custom
 */
export class PropertyPanel extends EventMitter {
  public readonly root: HTMLElement;
  public readonly body: HTMLElement;
  public readonly filterElement: HTMLInputElement | null;
  public options: PropertyPanelOptions;

  private readonly values: Record<string, unknown> = {};
  private readonly records = new Map<string, FieldRecord>();
  private readonly sectionRecords = new Map<string, SectionRecord>();
  private filterText = "";
  private disabled = false;

  constructor(options: PropertyPanelOptions = {}) {
    super();
    this.options = options;
    this.disabled = Boolean(options.disabled);

    this.root = document.createElement("div");
    this.root.className = ["lg-property-panel", options.className || ""].filter(Boolean).join(" ");
    if (options.id) this.root.id = options.id;
    if (options.columns === 2) this.root.classList.add("lg-property-panel--two-columns");

    this.body = document.createElement("div");
    this.body.className = "lg-property-panel__body";

    if (options.showFilter) {
      this.filterElement = document.createElement("input");
      this.filterElement.type = "search";
      this.filterElement.className = "lg-property-panel__filter";
      this.filterElement.placeholder = options.filterPlaceholder ?? "Filter properties";
      this.filterElement.setAttribute("aria-label", "Filter properties");
      this.filterElement.addEventListener("input", () => this.filter(this.filterElement!.value));
      this.root.appendChild(this.filterElement);
    } else {
      this.filterElement = null;
    }

    this.root.appendChild(this.body);
    this.render(options.sections ?? []);
  }

  /** 设置多个字段值（不触发 change/commit；`silent:false` 时逐字段触发 change） */
  setValues(values: Record<string, unknown>, options: { silent?: boolean } = {}): this {
    const silent = options.silent !== false;
    for (const [key, value] of Object.entries(values)) {
      this.values[key] = value;
      this.records.get(key)?.set(value, silent);
    }
    this.refresh();
    return this;
  }

  /** 读取某字段当前值 */
  getValue(key: string): unknown {
    return this.values[key];
  }

  /** 当前全部值（浅拷贝） */
  getValues(): Record<string, unknown> {
    return { ...this.values };
  }

  /** 更新字段 schema（类型/范围/选项变化时重建该行） */
  updateField(key: string, patch: Partial<PropertyFieldSchema>): this {
    const record = this.records.get(key);
    if (!record) return this;
    record.schema = { ...record.schema, ...patch };
    this.replaceRow(record);
    return this;
  }

  /** 统一禁用/启用全部控件 */
  setDisabled(disabled: boolean): this {
    this.disabled = disabled;
    this.root.classList.toggle("lg-property-panel--disabled", disabled);
    for (const record of this.records.values()) {
      record.setDisabled(disabled);
      record.row.classList.toggle("lg-property-panel__row--disabled", disabled);
    }
    return this;
  }

  /** 折叠/展开指定分组（id 或 title） */
  setSectionCollapsed(idOrTitle: string, collapsed: boolean): this {
    const record = this.sectionRecords.get(idOrTitle) ?? [...this.sectionRecords.values()].find(item => item.schema.title === idOrTitle);
    if (!record) return this;
    this.setCollapsed(record, collapsed);
    return this;
  }

  /** 按标签/键过滤行；空字符串恢复全部 */
  filter(query: string): this {
    this.filterText = query.trim().toLowerCase();
    for (const record of this.records.values()) this.applyVisibility(record);
    for (const section of this.sectionRecords.values()) {
      const anyVisible = section.rows.some(row => !row.hidden);
      section.element.hidden = !anyVisible;
    }
    return this;
  }

  /** 重新评估 visible() 与过滤状态（数据变化后调用） */
  refresh(): this {
    for (const record of this.records.values()) this.applyVisibility(record);
    for (const section of this.sectionRecords.values()) {
      section.element.hidden = !section.rows.some(row => !row.hidden);
    }
    return this;
  }

  /** 整体替换分组并重建 */
  setSections(sections: PropertySectionSchema[]): this {
    this.options.sections = sections;
    this.render(sections);
    return this;
  }

  private render(sections: PropertySectionSchema[]): void {
    this.body.textContent = "";
    this.records.clear();
    this.sectionRecords.clear();

    for (const section of sections) {
      const id = section.id ?? `section-${++uid}`;
      const element = document.createElement("section");
      element.className = "lg-property-panel__section";
      element.dataset.sectionId = id;

      const header = document.createElement("div");
      header.className = "lg-property-panel__section-header";
      const collapsible = section.collapsible !== false;
      const collapsed = Boolean(section.collapsed);
      if (collapsible) {
        header.setAttribute("role", "button");
        header.setAttribute("aria-expanded", String(!collapsed));
        header.tabIndex = 0;
      } else {
        // 不可折叠的分组标题只是标签，但可能带着可用的 actions；
        // 不能标成 aria-disabled，否则整块（含按钮）会被辅助技术当成禁用。
        header.setAttribute("role", "heading");
        header.setAttribute("aria-level", "3");
        header.tabIndex = -1;
      }

      const chevron = document.createElement("span");
      chevron.className = "lg-property-panel__section-chevron";
      chevron.innerHTML = icon("chevron-down", { size: 12 });
      const title = document.createElement("span");
      title.className = "lg-property-panel__section-title";
      title.textContent = section.title;
      header.append(chevron, title);

      if (section.actions?.length) {
        const actions = document.createElement("span");
        actions.className = "lg-property-panel__section-actions";
        for (const action of section.actions) {
          const button = document.createElement("button");
          button.type = "button";
          button.className = "lg-property-panel__section-action";
          button.textContent = action.label;
          if (action.title) button.title = action.title;
          button.addEventListener("click", event => {
            event.stopPropagation();
            action.action();
          });
          actions.appendChild(button);
        }
        header.appendChild(actions);
      }

      const body = document.createElement("div");
      body.className = "lg-property-panel__section-body";

      const record: SectionRecord = { schema: section, id, element, header, body, collapsed, rows: [] };
      this.sectionRecords.set(id, record);
      header.addEventListener("click", () => {
        if (!collapsible) return;
        this.setCollapsed(record, !record.collapsed);
      });
      header.addEventListener("keydown", event => {
        if (!collapsible) return;
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        this.setCollapsed(record, !record.collapsed);
      });

      for (const schema of section.fields) {
        const field = this.createField(schema);
        this.records.set(schema.key, field);
        body.appendChild(field.row);
        record.rows.push(field.row);
      }

      element.append(header, body);
      this.setCollapsed(record, collapsed, { silent: true });
      this.body.appendChild(element);
    }
  }

  private setCollapsed(record: SectionRecord, collapsed: boolean, options: { silent?: boolean } = {}): void {
    record.collapsed = collapsed;
    record.element.classList.toggle("lg-property-panel__section--collapsed", collapsed);
    if (record.schema.collapsible !== false) record.header.setAttribute("aria-expanded", String(!collapsed));
    record.body.hidden = collapsed;
    if (!options.silent) {
      this.emit("section-toggle", { id: record.id, collapsed });
      this.options.onSectionToggle?.(record.id, collapsed);
    }
  }

  private replaceRow(record: FieldRecord): void {
    const next = this.createField(record.schema);
    record.row.replaceWith(next.row);
    this.records.set(record.schema.key, next);
    this.refresh();
  }

  private createField(schema: PropertyFieldSchema): FieldRecord {
    const id = `lg-property-${schema.key}-${++uid}`;
    const row = document.createElement("div");
    row.className = "lg-property-panel__row";
    row.dataset.key = schema.key;

    const label = document.createElement("label");
    label.className = "lg-property-panel__label";
    label.textContent = schema.label;
    label.htmlFor = id;
    if (schema.title) label.title = schema.title;

    const control = document.createElement("div");
    control.className = "lg-property-panel__control";

    const initial = this.values[schema.key] !== undefined ? this.values[schema.key] : schema.value;
    this.values[schema.key] = initial;

    const setValue = (value: unknown, options: { silent?: boolean } = {}) => {
      this.values[schema.key] = value;
      if (options.silent === false) this.emitChange(schema, value, false);
    };

    const builder = this.buildControl(schema, control, initial, setValue);
    const record: FieldRecord = {
      schema,
      row,
      control,
      get: builder.get,
      set: (value, silent = true) => {
        this.values[schema.key] = value;
        builder.set(value, silent);
      },
      setDisabled: builder.setDisabled
    };

    row.append(label, control);

    if (schema.hint) {
      const hint = document.createElement("p");
      hint.className = "lg-property-panel__hint";
      hint.textContent = schema.hint;
      row.appendChild(hint);
    }

    if (schema.defaultValue !== undefined) {
      const reset = document.createElement("button");
      reset.type = "button";
      reset.className = "lg-property-panel__reset";
      reset.title = "Reset";
      reset.setAttribute("aria-label", `Reset ${schema.label}`);
      reset.innerHTML = icon("rotate-ccw", { size: 12 });
      reset.addEventListener("click", () => {
        const value = schema.defaultValue;
        record.set(value, true);
        this.values[schema.key] = value;
        this.emitChange(schema, value, false);
        this.emitCommit(schema.key, value);
      });
      row.appendChild(reset);
    }

    if (schema.disabled || this.disabled) {
      record.setDisabled(true);
      row.classList.add("lg-property-panel__row--disabled");
    }

    this.applyVisibility(record);
    return record;
  }

  private buildControl(
    schema: PropertyFieldSchema,
    control: HTMLElement,
    initial: unknown,
    setValueFromInside: (value: unknown, options?: { silent?: boolean }) => void
  ): { get: () => unknown; set: (value: unknown, silent: boolean) => void; setDisabled: (disabled: boolean) => void } {
    switch (schema.type) {
      case "number":
        return this.buildNumber(schema, control, initial);
      case "slider":
        return this.buildSlider(schema, control, initial);
      case "color":
        return this.buildColor(schema, control, initial);
      case "select":
        return this.buildSelect(schema, control, initial);
      case "toggle":
        return this.buildToggle(schema, control, initial);
      case "text":
      case "textarea":
        return this.buildText(schema, control, initial);
      case "vector":
        return this.buildVector(schema, control, initial);
      case "readonly":
        return this.buildReadonly(schema, control, initial);
      case "custom": {
        const element = schema.render?.({ schema, value: initial, setValue: setValueFromInside });
        if (element) {
          element.classList.add("lg-property-panel__custom");
          control.appendChild(element);
        }
        return {
          get: () => this.values[schema.key],
          set: (value, silent) => {
            this.values[schema.key] = value;
            if (element && schema.sync) schema.sync(element, value);
            if (!silent) this.emitChange(schema, value, false);
          },
          setDisabled: disabled => {
            if (element instanceof HTMLButtonElement || element instanceof HTMLInputElement) element.disabled = disabled;
          }
        };
      }
      default:
        return this.buildReadonly(schema, control, initial);
    }
  }

  private buildNumber(
    schema: PropertyFieldSchema,
    control: HTMLElement,
    initial: unknown
  ): { get: () => unknown; set: (value: unknown, silent: boolean) => void; setDisabled: (disabled: boolean) => void } {
    const field = new NumberField({
      value: toNumber(initial),
      min: schema.min,
      max: schema.max,
      step: schema.step,
      precision: schema.precision,
      unit: schema.unit,
      width: "100%",
      disabled: schema.disabled,
      title: schema.title,
      onChange: (value, meta) => this.emitChange(schema, value, meta.live),
      onCommit: value => this.emitCommit(schema.key, value)
    });
    control.appendChild(field.root);
    return {
      get: () => field.value,
      set: (value, silent) => field.setValue(toNumber(value), { silent }),
      setDisabled: disabled => field.setDisabled(disabled)
    };
  }

  private buildSlider(
    schema: PropertyFieldSchema,
    control: HTMLElement,
    initial: unknown
  ): { get: () => unknown; set: (value: unknown, silent: boolean) => void; setDisabled: (disabled: boolean) => void } {
    const row = new SliderRow({
      label: schema.label,
      showLabel: false,
      value: toNumber(initial),
      min: schema.min ?? 0,
      max: schema.max ?? 100,
      step: schema.step,
      precision: schema.precision,
      unit: schema.unit,
      disabled: schema.disabled,
      showField: true,
      fieldWidth: 52,
      onChange: (value, meta) => this.emitChange(schema, value, meta.live),
      onCommit: value => this.emitCommit(schema.key, value)
    });
    row.root.style.width = "100%";
    control.appendChild(row.root);
    return {
      get: () => row.value,
      set: (value, silent) => row.setValue(toNumber(value), { silent }),
      setDisabled: disabled => row.setDisabled(disabled)
    };
  }

  private buildColor(
    schema: PropertyFieldSchema,
    control: HTMLElement,
    initial: unknown
  ): { get: () => unknown; set: (value: unknown, silent: boolean) => void; setDisabled: (disabled: boolean) => void } {
    const wrap = document.createElement("div");
    wrap.className = "lg-property-panel__color";

    const swatch = document.createElement("input");
    swatch.type = "color";
    swatch.className = "lg-property-panel__swatch";
    swatch.value = normalizeHex(initial);
    swatch.disabled = Boolean(schema.disabled);
    swatch.setAttribute("aria-label", `${schema.label} color`);

    const hex = document.createElement("input");
    hex.type = "text";
    hex.className = "lg-property-panel__hex";
    hex.value = swatch.value;
    hex.disabled = Boolean(schema.disabled);
    hex.maxLength = 7;

    const apply = (value: unknown, silent: boolean) => {
      const next = normalizeHex(value);
      swatch.value = next;
      hex.value = next;
      if (!silent) this.emitChange(schema, next, false);
    };

    swatch.addEventListener("input", () => {
      hex.value = swatch.value;
      this.emitChange(schema, swatch.value, true);
    });
    swatch.addEventListener("change", () => {
      hex.value = swatch.value;
      this.emitChange(schema, swatch.value, false);
      this.emitCommit(schema.key, swatch.value);
    });
    hex.addEventListener("input", () => {
      if (!/^#[0-9a-f]{6}$/i.test(hex.value)) return;
      swatch.value = hex.value;
      this.emitChange(schema, hex.value, true);
    });
    hex.addEventListener("change", () => {
      apply(hex.value, false);
      this.emitCommit(schema.key, swatch.value);
    });

    wrap.append(swatch, hex);
    control.appendChild(wrap);

    return {
      get: () => swatch.value,
      set: (value, silent) => apply(value, silent),
      setDisabled: disabled => {
        swatch.disabled = disabled;
        hex.disabled = disabled;
      }
    };
  }

  private buildSelect(
    schema: PropertyFieldSchema,
    control: HTMLElement,
    initial: unknown
  ): { get: () => unknown; set: (value: unknown, silent: boolean) => void; setDisabled: (disabled: boolean) => void } {
    const select = document.createElement("select");
    select.className = "lg-property-panel__select";
    select.disabled = Boolean(schema.disabled);
    select.setAttribute("aria-label", schema.label);
    for (const option of schema.options ?? []) {
      const node = document.createElement("option");
      node.value = option.value;
      node.textContent = option.label;
      select.appendChild(node);
    }
    select.value = String(initial ?? schema.options?.[0]?.value ?? "");
    select.addEventListener("change", () => {
      this.emitChange(schema, select.value, false);
      this.emitCommit(schema.key, select.value);
    });
    control.appendChild(select);
    return {
      get: () => select.value,
      set: (value, silent) => {
        select.value = String(value ?? "");
        if (!silent) this.emitChange(schema, select.value, false);
      },
      setDisabled: disabled => {
        select.disabled = disabled;
      }
    };
  }

  private buildToggle(
    schema: PropertyFieldSchema,
    control: HTMLElement,
    initial: unknown
  ): { get: () => unknown; set: (value: unknown, silent: boolean) => void; setDisabled: (disabled: boolean) => void } {
    const input = document.createElement("input");
    input.type = "checkbox";
    input.className = "lg-property-panel__toggle";
    input.checked = Boolean(initial);
    input.disabled = Boolean(schema.disabled);
    input.setAttribute("aria-label", schema.label);
    input.addEventListener("change", () => {
      this.emitChange(schema, input.checked, false);
      this.emitCommit(schema.key, input.checked);
    });
    control.appendChild(input);
    return {
      get: () => input.checked,
      set: (value, silent) => {
        input.checked = Boolean(value);
        if (!silent) this.emitChange(schema, input.checked, false);
      },
      setDisabled: disabled => {
        input.disabled = disabled;
      }
    };
  }

  private buildText(
    schema: PropertyFieldSchema,
    control: HTMLElement,
    initial: unknown
  ): { get: () => unknown; set: (value: unknown, silent: boolean) => void; setDisabled: (disabled: boolean) => void } {
    const multiline = schema.type === "textarea";
    const input = document.createElement(multiline ? "textarea" : "input");
    input.className = multiline ? "lg-property-panel__textarea" : "lg-property-panel__text";
    if (!multiline) (input as HTMLInputElement).type = "text";
    else (input as HTMLTextAreaElement).rows = schema.rows ?? 3;
    input.value = String(initial ?? "");
    if (schema.placeholder) input.placeholder = schema.placeholder;
    input.disabled = Boolean(schema.disabled);
    input.setAttribute("aria-label", schema.label);

    input.addEventListener("input", () => this.emitChange(schema, input.value, true));
    input.addEventListener("change", () => {
      this.emitChange(schema, input.value, false);
      this.emitCommit(schema.key, input.value);
    });
    control.appendChild(input);
    return {
      get: () => input.value,
      set: (value, silent) => {
        input.value = String(value ?? "");
        if (!silent) this.emitChange(schema, input.value, false);
      },
      setDisabled: disabled => {
        input.disabled = disabled;
      }
    };
  }

  private buildVector(
    schema: PropertyFieldSchema,
    control: HTMLElement,
    initial: unknown
  ): { get: () => unknown; set: (value: unknown, silent: boolean) => void; setDisabled: (disabled: boolean) => void } {
    const count = schema.components ?? 3;
    const labels = schema.componentLabels ?? ["X", "Y", "Z", "W"];
    const values = toVector(initial, count);
    const wrap = document.createElement("div");
    wrap.className = "lg-property-panel__vector";

    const fields: NumberField[] = [];
    for (let index = 0; index < count; index++) {
      const item = document.createElement("div");
      item.className = "lg-property-panel__vector-item";
      const axis = document.createElement("span");
      axis.className = "lg-property-panel__axis";
      axis.textContent = labels[index] ?? String(index + 1);

      const field = new NumberField({
        value: values[index],
        min: schema.min,
        max: schema.max,
        step: schema.step,
        precision: schema.precision,
        width: "100%",
        disabled: schema.disabled,
        title: `${schema.label} ${labels[index] ?? index + 1}`,
        onChange: (value, meta) => {
          values[index] = value;
          this.emitChange(schema, [...values], meta.live);
        },
        onCommit: () => this.emitCommit(schema.key, [...values])
      });
      fields.push(field);
      item.append(axis, field.root);
      wrap.appendChild(item);
    }
    control.appendChild(wrap);

    return {
      get: () => [...values],
      set: (value, silent) => {
        const next = toVector(value, count);
        next.forEach((component, index) => {
          values[index] = component;
          fields[index].setValue(component, { silent });
        });
        if (!silent) this.emitChange(schema, [...values], false);
      },
      setDisabled: disabled => fields.forEach(field => field.setDisabled(disabled))
    };
  }

  private buildReadonly(
    _schema: PropertyFieldSchema,
    control: HTMLElement,
    initial: unknown
  ): { get: () => unknown; set: (value: unknown, silent: boolean) => void; setDisabled: (disabled: boolean) => void } {
    const span = document.createElement("span");
    span.className = "lg-property-panel__readonly";
    span.textContent = String(initial ?? "");
    control.appendChild(span);
    return {
      get: () => span.textContent,
      set: value => {
        span.textContent = String(value ?? "");
      },
      setDisabled: () => undefined
    };
  }

  private applyVisibility(record: FieldRecord): void {
    const visible = record.schema.visible ? record.schema.visible(this.values) : true;
    const matches =
      !this.filterText ||
      record.schema.label.toLowerCase().includes(this.filterText) ||
      record.schema.key.toLowerCase().includes(this.filterText);
    record.row.hidden = !visible || !matches;
  }

  private emitChange(schema: PropertyFieldSchema, value: unknown, live: boolean): void {
    this.values[schema.key] = value;
    this.emit("change", { key: schema.key, value, live });
    schema.onChange?.(value, { live, key: schema.key });
    this.options.onChange?.(schema.key, value, { live });
  }

  private emitCommit(key: string, value: unknown): void {
    this.emit("commit", { key, value });
    const schema = this.records.get(key)?.schema;
    schema?.onCommit?.(value, { key });
    this.options.onCommit?.(key, value);
  }
}

function toNumber(value: unknown): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function toVector(value: unknown, count: number): number[] {
  const source = Array.isArray(value) ? value : [];
  return Array.from({ length: count }, (_, index) => toNumber(source[index] ?? 0));
}

function normalizeHex(value: unknown): string {
  const text = String(value ?? "").trim();
  if (/^#[0-9a-f]{6}$/i.test(text)) return text.toLowerCase();
  if (/^#[0-9a-f]{3}$/i.test(text)) {
    return `#${text[1]}${text[1]}${text[2]}${text[2]}${text[3]}${text[3]}`.toLowerCase();
  }
  return "#000000";
}

export default PropertyPanel;