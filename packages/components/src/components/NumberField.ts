import { EventMitter, findContainer } from "@gausszhou/litegui-core";

export interface NumberFieldChangeMeta {
  /** 拖拽/输入过程中的实时值（未提交） */
  live: boolean;
}

export interface NumberFieldOptions {
  value?: number;
  min?: number;
  max?: number;
  /** 步进，默认 1 */
  step?: number;
  /** 显示小数位，默认 0 */
  precision?: number;
  /** 后缀单位，如 `px` / `%` / `°` */
  unit?: string;
  /** 宽度，数字按 px，默认 72 */
  width?: number | string;
  disabled?: boolean;
  title?: string;
  id?: string;
  className?: string;
  /** 拖拽灵敏度：每像素的步数，默认 0.5（Shift ×10，Alt ×0.1） */
  dragSensitivity?: number;
  onChange?: (value: number, meta: NumberFieldChangeMeta) => void;
  onCommit?: (value: number) => void;
}

/**
 * NumberField — 可拖拽的数值输入框。
 *
 * 交互：拖动 ±3px 进入 scrub（实时 onChange，松开 commit）；单击进入文本编辑；
 * ↑/↓ 步进（Shift ×10、Alt ×0.1）；Enter/blur 提交；Esc 还原。
 *
 * ```ts
 * const field = new NumberField({ value: 12, min: 0, max: 100, unit: "%",
 *   onChange: v => setOpacity(v), onCommit: v => pushHistory(v) });
 * ```
 *
 * BEM:
 *   .lg-number-field [--disabled/--scrubbing], __input, __unit
 */
export class NumberField extends EventMitter {
  public readonly root: HTMLElement;
  public readonly input: HTMLInputElement;
  public readonly unitElement: HTMLElement | null;
  public options: NumberFieldOptions;

  private currentValue: number;
  private commitValue: number;
  private dragging = false;
  private scrubbing = false;
  private startX = 0;
  private startValue = 0;
  private pointerId: number | null = null;
  private dragContainer: HTMLElement | null = null;
  private cleanupDrag: Array<() => void> = [];

  constructor(valueOrOptions: number | NumberFieldOptions = 0, options: NumberFieldOptions = {}) {
    super();
    const resolved: NumberFieldOptions = typeof valueOrOptions === "number" ? { ...options, value: valueOrOptions } : valueOrOptions;
    this.options = resolved;
    this.currentValue = clampTo(roundTo(resolved.value ?? 0, resolved.precision ?? 0), resolved.min, resolved.max);
    this.commitValue = this.currentValue;

    this.root = document.createElement("div");
    this.root.className = ["lg-number-field", resolved.className || ""].filter(Boolean).join(" ");
    if (resolved.id) this.root.id = resolved.id;
    if (resolved.width !== undefined) {
      this.root.style.width = typeof resolved.width === "number" ? `${resolved.width}px` : resolved.width;
    }

    this.input = document.createElement("input");
    this.input.type = "text";
    this.input.className = "lg-number-field__input";
    this.input.inputMode = "decimal";
    this.input.autocomplete = "off";
    this.input.spellcheck = false;
    this.input.disabled = Boolean(resolved.disabled);
    if (resolved.title) this.title = resolved.title;
    this.input.setAttribute("aria-label", resolved.title ?? "Number");
    this.input.value = this.format(this.currentValue);

    this.root.appendChild(this.input);

    if (resolved.unit) {
      this.unitElement = document.createElement("span");
      this.unitElement.className = "lg-number-field__unit";
      this.unitElement.textContent = resolved.unit;
      this.root.appendChild(this.unitElement);
    } else {
      this.unitElement = null;
    }

    this.bind();
    if (resolved.disabled) this.root.classList.add("lg-number-field--disabled");
  }

  /** 当前值 */
  get value(): number {
    return this.currentValue;
  }

  set value(next: number) {
    this.setValue(next);
  }

  set title(text: string) {
    this.root.title = text;
    this.input.title = text;
  }

  /** 更新值（默认不触发 commit，只触发 change） */
  setValue(next: number, options: { silent?: boolean; commit?: boolean; precision?: number } = {}): this {
    const precision = options.precision ?? this.stepPrecision();
    const value = clampTo(roundTo(next, precision), this.options.min, this.options.max);
    const changed = value !== this.currentValue;
    this.currentValue = value;
    this.input.value = this.format(value, precision);
    if (!options.silent && changed) {
      this.options.onChange?.(value, { live: false });
      this.emit("change", { value, live: false });
    }
    if (options.commit) this.commit();
    return this;
  }

  /** 更新范围/步进 */
  setBounds(min?: number, max?: number, step?: number): this {
    if (min !== undefined) this.options.min = min;
    if (max !== undefined) this.options.max = max;
    if (step !== undefined) this.options.step = step;
    this.setValue(this.currentValue, { silent: true });
    return this;
  }

  setDisabled(disabled: boolean): this {
    this.input.disabled = disabled;
    this.root.classList.toggle("lg-number-field--disabled", disabled);
    return this;
  }

  focus(): this {
    this.input.focus();
    this.input.select?.();
    return this;
  }

  private stepPrecision(): number {
    const step = this.options.step ?? 1;
    const decimals = step > 0 ? Math.max(0, Math.ceil(-Math.log10(step))) : 0;
    return Math.max(this.options.precision ?? 0, decimals);
  }

  private format(value: number, precision = this.options.precision ?? 0): string {
    if (precision <= 0) return String(Math.round(value));
    return String(Number(value.toFixed(precision)));
  }

  private parse(raw: string): number {
    const unit = this.options.unit ?? "";
    let text = raw.trim();
    if (unit && text.endsWith(unit)) text = text.slice(0, -unit.length).trim();
    text = text.replace(/[^0-9eE+\-.,]/g, "").replace(",", ".");
    if (text === "" || text === "." || text === "-") return this.currentValue;
    const parsed = Number(text);
    return Number.isFinite(parsed) ? parsed : this.currentValue;
  }

  /** 由键盘/输入提交输入框内容 */
  private commitFromInput(): void {
    const next = this.parse(this.input.value);
    this.setValue(next);
    this.input.value = this.format(this.currentValue);
    this.commit();
  }

  private commit(): void {
    const changed = this.currentValue !== this.commitValue;
    this.commitValue = this.currentValue;
    if (changed) {
      this.options.onCommit?.(this.currentValue);
      this.emit("commit", this.currentValue);
    }
  }

  private stepBy(delta: number): void {
    const step = (this.options.step ?? 1) * delta;
    const precision = Math.max(this.options.precision ?? 0, decimalsOf(step), decimalsOf(this.currentValue));
    const next = clampTo(this.currentValue + step, this.options.min, this.options.max);
    this.setValue(next, { precision });
    this.commit();
  }

  private bind(): void {
    this.input.addEventListener("keydown", event => {
      if (this.input.disabled) return;
      const multiplier = event.shiftKey ? 10 : event.altKey ? 0.1 : 1;
      if (event.key === "ArrowUp" || event.key === "ArrowDown") {
        event.preventDefault();
        this.stepBy((event.key === "ArrowUp" ? 1 : -1) * multiplier);
        return;
      }
      if (event.key === "Enter") {
        event.preventDefault();
        this.commitFromInput();
        this.input.blur();
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        this.currentValue = this.commitValue;
        this.input.value = this.format(this.currentValue);
        this.input.blur();
        event.stopPropagation();
      }
    });

    this.input.addEventListener("change", () => this.commitFromInput());
    this.input.addEventListener("blur", () => this.commitFromInput());

    this.input.addEventListener("pointerdown", event => this.startDrag(event));
  }

  private startDrag(event: PointerEvent): void {
    if (this.input.disabled || event.button !== 0) return;
    this.dragging = true;
    this.scrubbing = false;
    this.startX = event.clientX;
    this.startValue = this.currentValue;
    this.pointerId = event.pointerId;

    const onMove = (moveEvent: PointerEvent) => {
      if (!this.dragging || moveEvent.pointerId !== this.pointerId) return;
      const deltaX = moveEvent.clientX - this.startX;
      if (!this.scrubbing && Math.abs(deltaX) < 3) return;
      if (!this.scrubbing) {
        this.scrubbing = true;
        this.input.blur();
        this.root.classList.add("lg-number-field--scrubbing");
        this.dragContainer = findContainer(this.root);
        if (this.dragContainer) this.dragContainer.setAttribute("data-lg-state", "number-drag");
        else document.body.classList.add("lg-number-field-dragging");
        this.input.setPointerCapture?.(this.pointerId!);
      }
      moveEvent.preventDefault();
      const multiplier = moveEvent.shiftKey ? 10 : moveEvent.altKey ? 0.1 : 1;
      const sensitivity = this.options.dragSensitivity ?? 0.5;
      const next = clampTo(
        roundTo(this.startValue + deltaX * sensitivity * (this.options.step ?? 1) * multiplier, this.stepPrecision()),
        this.options.min,
        this.options.max
      );
      if (next !== this.currentValue) {
        this.currentValue = next;
        this.input.value = this.format(next, Math.max(this.options.precision ?? 0, decimalsOf(next)));
        this.options.onChange?.(next, { live: true });
        this.emit("change", { value: next, live: true });
      }
    };

    const finish = () => {
      this.cleanupDrag.forEach(dispose => dispose());
      this.cleanupDrag = [];
      this.dragging = false;
      this.pointerId = null;
      this.root.classList.remove("lg-number-field--scrubbing");
      if (this.dragContainer) {
        this.dragContainer.removeAttribute("data-lg-state");
        this.dragContainer = null;
      } else {
        document.body.classList.remove("lg-number-field-dragging");
      }
      if (this.scrubbing) {
        this.scrubbing = false;
        this.options.onChange?.(this.currentValue, { live: false });
        this.emit("change", { value: this.currentValue, live: false });
        this.commit();
      }
    };

    const onUp = () => finish();
    window.addEventListener("pointermove", onMove, true);
    window.addEventListener("pointerup", onUp, true);
    window.addEventListener("pointercancel", onUp, true);
    this.cleanupDrag.push(
      () => window.removeEventListener("pointermove", onMove, true),
      () => window.removeEventListener("pointerup", onUp, true),
      () => window.removeEventListener("pointercancel", onUp, true)
    );
  }
}

function decimalsOf(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const text = String(value);
  const index = text.indexOf(".");
  return index === -1 ? 0 : text.length - index - 1;
}

function roundTo(value: number, precision: number): number {
  if (precision <= 0) return Math.round(value);
  return Number(value.toFixed(precision));
}

function clampTo(value: number, min?: number, max?: number): number {
  let next = Number.isFinite(value) ? value : 0;
  if (min !== undefined) next = Math.max(next, min);
  if (max !== undefined) next = Math.min(next, max);
  return next;
}

export default NumberField;