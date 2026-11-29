import { EventMitter } from "@gausszhou/litegui-core";
import { NumberField } from "./NumberField";
import { icon } from "./Icons";

export interface SliderRowOptions {
  label: string;
  value?: number;
  min?: number;
  max?: number;
  /** 步进，默认 `(max - min) / 100` */
  step?: number;
  precision?: number;
  unit?: string;
  /** 提供后显示复位按钮 */
  defaultValue?: number;
  disabled?: boolean;
  showField?: boolean;
  /** 是否渲染左侧标签，默认 true；嵌入 PropertyPanel 时传 false */
  showLabel?: boolean;
  fieldWidth?: number | string;
  format?: (value: number) => string;
  onChange?: (value: number, meta: { live: boolean }) => void;
  onCommit?: (value: number) => void;
}

/**
 * SliderRow — 标签 + 滑块 + 数值框 + 可选复位的属性行。
 *
 * 18 个 demo 应用里至少有 8 份同构实现（lightcraft 的 `SliderRow`、photocraft 的
 * `label.pc-slider`、filmcraft 的 `gradeSlider`、soundcraft 的 EQ 参数行…）。
 *
 * ```ts
 * const row = new SliderRow({ label: "不透明度", value: 100, min: 0, max: 100, unit: "%",
 *   defaultValue: 100, onChange: v => preview(v), onCommit: v => commit(v) });
 * ```
 *
 * BEM:
 *   .lg-slider-row [--disabled], __label, __range, __field, __reset
 */
export class SliderRow extends EventMitter {
  public readonly root: HTMLElement;
  public readonly labelElement: HTMLElement;
  public readonly range: HTMLInputElement;
  public readonly field: NumberField | null;
  public readonly resetButton: HTMLButtonElement | null;
  public options: SliderRowOptions;

  private currentValue: number;

  constructor(options: SliderRowOptions) {
    super();
    this.options = options;
    this.currentValue = options.value ?? options.min ?? 0;

    this.root = document.createElement("div");
    this.root.className = "lg-slider-row";

    this.labelElement = document.createElement("span");
    this.labelElement.className = "lg-slider-row__label";
    this.labelElement.textContent = options.label;
    if (options.showLabel === false) this.labelElement.hidden = true;

    this.range = document.createElement("input");
    this.range.type = "range";
    this.range.className = "lg-slider-row__range";
    this.range.min = String(options.min ?? 0);
    this.range.max = String(options.max ?? 100);
    this.range.step = String(options.step ?? (Number(this.range.max) - Number(this.range.min)) / 100);
    this.range.value = String(this.currentValue);
    this.range.setAttribute("aria-label", options.label);

    this.root.append(this.labelElement, this.range);

    if (options.showField !== false) {
      this.field = new NumberField({
        value: this.currentValue,
        min: options.min,
        max: options.max,
        step: Number(this.range.step),
        precision: options.precision,
        unit: options.unit,
        width: options.fieldWidth ?? 58,
        title: options.label,
        onChange: value => {
          this.currentValue = value;
          this.range.value = String(value);
          this.emitChange(value, true);
        },
        onCommit: value => this.commit(value)
      });
      this.field.root.classList.add("lg-slider-row__field");
      this.root.appendChild(this.field.root);
    } else {
      this.field = null;
    }

    if (options.defaultValue !== undefined) {
      this.resetButton = document.createElement("button");
      this.resetButton.type = "button";
      this.resetButton.className = "lg-slider-row__reset";
      this.resetButton.title = "重置";
      this.resetButton.setAttribute("aria-label", `重置 ${options.label}`);
      this.resetButton.innerHTML = icon("rotate-ccw", { size: 12 });
      this.resetButton.addEventListener("click", () => this.reset());
      this.root.appendChild(this.resetButton);
    } else {
      this.resetButton = null;
    }

    this.range.addEventListener("input", () => {
      if (this.range.disabled) return;
      const value = Number(this.range.value);
      this.currentValue = value;
      this.field?.setValue(value, { silent: true });
      this.emitChange(value, true);
    });
    this.range.addEventListener("change", () => {
      if (this.range.disabled) return;
      const value = Number(this.range.value);
      this.currentValue = value;
      this.emitChange(value, false);
      this.commit(value);
    });
    this.range.addEventListener("pointerdown", event => event.stopPropagation());

    this.range.disabled = Boolean(options.disabled);
    if (options.disabled) this.root.classList.add("lg-slider-row--disabled");
    this.applyFormat();
  }

  get value(): number {
    return this.currentValue;
  }

  setValue(value: number, options: { silent?: boolean } = {}): this {
    const next = this.clamp(value);
    this.currentValue = next;
    this.range.value = String(next);
    this.field?.setValue(next, { silent: true });
    this.applyFormat();
    if (!options.silent) this.emitChange(next, false);
    return this;
  }

  setRange(min: number, max: number, step?: number): this {
    this.range.min = String(min);
    this.range.max = String(max);
    if (step !== undefined) {
      this.range.step = String(step);
      this.field?.setBounds(min, max, step);
    } else {
      this.field?.setBounds(min, max);
    }
    this.options = { ...this.options, min, max, step: step ?? this.options.step };
    this.setValue(this.currentValue, { silent: true });
    return this;
  }

  setDisabled(disabled: boolean): this {
    this.range.disabled = disabled;
    this.field?.setDisabled(disabled);
    this.root.classList.toggle("lg-slider-row--disabled", disabled);
    return this;
  }

  /** 回到默认值；没有默认值时回到 min */
  reset(): this {
    const next = this.options.defaultValue ?? this.options.min ?? 0;
    this.setValue(next);
    this.emit("reset", next);
    return this;
  }

  private clamp(value: number): number {
    const min = Number(this.range.min || 0);
    const max = Number(this.range.max || 100);
    const step = Number(this.range.step || 0);
    const clamped = Math.min(Math.max(value, min), max);
    if (step > 0) {
      const stepped = min + Math.round((clamped - min) / step) * step;
      const precision = this.options.precision ?? 0;
      return Number(Math.min(Math.max(stepped, min), max).toFixed(Math.max(precision, 0)));
    }
    return clamped;
  }

  private applyFormat(): void {
    this.labelElement.title = this.options.format ? this.options.format(this.currentValue) : `${this.options.label}: ${this.currentValue}`;
  }

  private emitChange(value: number, live: boolean): void {
    this.applyFormat();
    this.options.onChange?.(value, { live });
    this.emit("change", { value, live });
  }

  private commit(value: number): void {
    this.options.onCommit?.(value);
    this.emit("commit", value);
  }
}

export default SliderRow;