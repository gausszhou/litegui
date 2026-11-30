import { EventMitter } from "@gausszhou/litegui-core";
import { Popover, type PopoverAnchor } from "./Popover";

export interface ColorSwatch {
  value: string;
  label?: string;
  title?: string;
}

export interface ColorPaletteSection {
  title?: string;
  colors: Array<string | ColorSwatch>;
}

export interface SwatchGridOptions {
  colors?: Array<string | ColorSwatch>;
  columns?: number;
  selected?: string;
  className?: string;
  onSelect?: (color: string) => void;
}

/**
 * SwatchGrid — 色板网格。
 *
 * ```ts
 * const grid = new SwatchGrid({ colors: ["#000", "#fff", "#ff8800"], columns: 6 });
 * grid.on("select", ({ color }) => apply(color));
 * ```
 *
 * BEM: `.lg-swatch-grid [--selected]`, `.lg-swatch-grid__item`
 */
export class SwatchGrid extends EventMitter {
  public readonly root: HTMLElement;
  public selected: string | null = null;
  public options: SwatchGridOptions;
  private colors: ColorSwatch[] = [];

  constructor(options: SwatchGridOptions = {}) {
    super();
    this.options = options;
    this.root = document.createElement("div");
    this.root.className = ["lg-swatch-grid", options.className || ""].filter(Boolean).join(" ");
    this.root.style.setProperty("--lg-swatch-columns", String(Math.max(1, options.columns ?? 8)));
    this.setColors(options.colors ?? []);
    if (options.selected) this.setSelected(options.selected);
  }

  setColors(colors: Array<string | ColorSwatch>): this {
    this.colors = colors.map(color => (typeof color === "string" ? { value: color } : color));
    this.render();
    return this;
  }

  setSelected(color: string | null): this {
    this.selected = color ? normalizeHex(color) : null;
    for (const item of this.root.querySelectorAll<HTMLElement>(".lg-swatch-grid__item")) {
      item.classList.toggle("lg-swatch-grid__item--selected", item.dataset.color === this.selected);
    }
    return this;
  }

  private render(): void {
    this.root.textContent = "";
    for (const swatch of this.colors) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "lg-swatch-grid__item";
      button.dataset.color = normalizeHex(swatch.value);
      button.style.background = swatch.value;
      const label = swatch.label ?? swatch.title ?? swatch.value;
      button.title = swatch.title ?? label;
      button.setAttribute("aria-label", label);
      if (this.selected === button.dataset.color) button.classList.add("lg-swatch-grid__item--selected");
      button.addEventListener("click", () => {
        this.setSelected(button.dataset.color ?? null);
        this.options.onSelect?.(button.dataset.color ?? "");
        this.emit("select", { color: button.dataset.color });
      });
      this.root.appendChild(button);
    }
  }
}

export interface ColorPickerOptions {
  /** 初始颜色（#rgb / #rrggbb） */
  value?: string;
  anchor?: PopoverAnchor;
  /** 色板分组；默认内置「灰阶 + 色相」两组 */
  palettes?: ColorPaletteSection[];
  /** 初始最近使用颜色（最多保留 8 个） */
  recent?: string[];
  /** 点击色板后关闭，默认 true */
  closeOnPick?: boolean;
  /** 是否显示 hex 输入框，默认 true */
  showHex?: boolean;
  /** 是否提供系统取色器入口，默认 true */
  showNative?: boolean;
  className?: string;
  container?: HTMLElement;
  onChange?: (color: string, meta: { live: boolean }) => void;
  onCommit?: (color: string) => void;
}

const DEFAULT_PALETTES: ColorPaletteSection[] = [
  {
    title: "灰阶",
    colors: ["#000000", "#1f1f1f", "#3a3a3a", "#555555", "#777777", "#999999", "#bbbbbb", "#dddddd", "#f5f5f5", "#ffffff"]
  },
  {
    title: "色相",
    colors: [
      "#e74c3c",
      "#e67e22",
      "#f1c40f",
      "#2ecc71",
      "#1abc9c",
      "#3498db",
      "#4772b3",
      "#9b59b6",
      "#e84393",
      "#ff8800",
      "#00c2a8",
      "#7ed321"
    ]
  }
];

const RECENT_LIMIT = 8;

/**
 * ColorPicker — 轻量取色浮层。
 *
 * 组合 hex 输入、最近使用、分组色板、系统取色器入口；基于 `Popover` 定位与关闭。
 * 只输出 `#rrggbb`，CMYK/专色等业务色彩模型仍留在应用侧。
 *
 * ```ts
 * const picker = new ColorPicker({
 *   value: "#ff8800",
 *   onChange: (color, { live }) => preview(color, live),
 *   onCommit: color => setFill(color)
 * });
 * picker.open(swatchButton);
 * ```
 *
 * BEM: `.lg-color-picker`, `__preview`, `__swatch`, `__hex`, `__native`, `__recent`,
 *      `__section`, `__section-title`, `__swatches`
 */
export class ColorPicker extends EventMitter {
  public readonly root: HTMLElement;
  public readonly popover: Popover;
  private options: ColorPickerOptions;
  private current: string;
  private recent: string[];
  private previewElement: HTMLElement;
  private swatchElement: HTMLElement | null = null;
  private nativeInput: HTMLInputElement | null = null;
  private hexInput: HTMLInputElement | null = null;
  private recentSection: HTMLElement | null = null;
  private paletteGrids: SwatchGrid[] = [];
  private selectedGrids: SwatchGrid[] = [];

  constructor(options: ColorPickerOptions = {}) {
    super();
    this.options = options;
    this.current = normalizeHex(options.value);
    this.recent = (options.recent ?? []).map(normalizeHex).filter((color, index, list) => list.indexOf(color) === index).slice(0, RECENT_LIMIT);

    this.root = document.createElement("div");
    this.root.className = ["lg-color-picker", options.className || ""].filter(Boolean).join(" ");
    this.root.setAttribute("role", "dialog");
    this.root.setAttribute("aria-label", "Color picker");

    this.previewElement = document.createElement("div");
    this.previewElement.className = "lg-color-picker__preview";
    this.root.appendChild(this.previewElement);

    this.buildHeader();
    this.buildRecent();
    this.buildPalettes();
    this.buildNative();

    this.popover = new Popover({
      content: this.root,
      placement: "bottom-start",
      className: "lg-color-picker-popover",
      container: options.container,
      closeOnOutside: true,
      closeOnEscape: true
    });
    this.popover.on("close", reason => this.emit("close", reason));
  }

  get isOpen(): boolean {
    return this.popover.isOpen;
  }

  get value(): string {
    return this.current;
  }

  /** 打开浮层 */
  open(anchor: PopoverAnchor): this {
    this.popover.open(anchor);
    this.emit("open", this);
    return this;
  }

  close(): this {
    this.popover.close("picker");
    return this;
  }

  /** 程序化设色（默认静默） */
  setValue(color: string, options: { silent?: boolean } = {}): this {
    this.applyColor(normalizeHex(color), options.silent !== false);
    return this;
  }

  /** 替换色板分组 */
  setPalettes(palettes: ColorPaletteSection[]): this {
    for (const grid of this.paletteGrids) grid.root.remove();
    this.paletteGrids = [];
    this.buildPalettes(palettes);
    return this;
  }

  private buildHeader(): void {
    const swatch = document.createElement("button");
    this.swatchElement = swatch;
    swatch.type = "button";
    swatch.className = "lg-color-picker__swatch";
    swatch.style.background = this.current;
    swatch.title = "Current color";
    swatch.setAttribute("aria-label", `Current color ${this.current}`);
    swatch.addEventListener("click", () => this.hexInput?.focus());
    this.previewElement.appendChild(swatch);

    if (this.options.showHex !== false) {
      const hex = document.createElement("input");
      hex.type = "text";
      hex.className = "lg-color-picker__hex";
      hex.value = this.current;
      hex.maxLength = 9;
      hex.spellcheck = false;
      hex.setAttribute("aria-label", "Hex color");
      hex.addEventListener("input", () => {
        if (!/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(hex.value)) return;
        const next = normalizeHex(hex.value);
        this.setPreviewOnly(next);
        this.emitChange(next, true);
      });
      hex.addEventListener("change", () => this.commitValue(hex.value));
      hex.addEventListener("keydown", event => {
        if (event.key === "Enter") {
          event.preventDefault();
          this.commitValue(hex.value);
        }
      });
      this.previewElement.appendChild(hex);
      this.hexInput = hex;
    }
  }

  private buildRecent(): void {
    const section = document.createElement("div");
    section.className = "lg-color-picker__recent";
    const title = document.createElement("div");
    title.className = "lg-color-picker__section-title";
    title.textContent = "最近";
    section.appendChild(title);

    const grid = new SwatchGrid({ colors: this.recent, columns: RECENT_LIMIT, selected: this.current });
    grid.on("select", payload => this.pick((payload as { color: string }).color));
    section.appendChild(grid.root);
    section.hidden = this.recent.length === 0;
    this.root.appendChild(section);
    this.recentSection = section;
    this.selectedGrids.push(grid);
  }

  private buildPalettes(palettes: ColorPaletteSection[] = this.options.palettes ?? DEFAULT_PALETTES): void {
    for (const palette of palettes) {
      const section = document.createElement("div");
      section.className = "lg-color-picker__section";
      if (palette.title) {
        const title = document.createElement("div");
        title.className = "lg-color-picker__section-title";
        title.textContent = palette.title;
        section.appendChild(title);
      }
      const grid = new SwatchGrid({
        colors: palette.colors,
        columns: 10,
        selected: this.current,
        onSelect: color => this.pick(color)
      });
      section.appendChild(grid.root);
      this.root.appendChild(section);
      this.paletteGrids.push(grid);
      this.selectedGrids.push(grid);
    }
  }

  private buildNative(): void {
    if (this.options.showNative === false) return;
    const label = document.createElement("label");
    label.className = "lg-color-picker__native";
    const input = document.createElement("input");
    input.type = "color";
    input.value = this.current;
    input.setAttribute("aria-label", "System color picker");
    input.addEventListener("input", () => {
      this.setPreviewOnly(input.value);
      this.emitChange(input.value, true);
    });
    input.addEventListener("change", () => this.commitValue(input.value));
    label.append(input, document.createTextNode("自定义…"));
    this.root.appendChild(label);
    this.nativeInput = input;
  }

  private pick(color: string): void {
    const next = normalizeHex(color);
    this.commitValue(next, { close: this.options.closeOnPick !== false });
  }

  private commitValue(value: string, options: { close?: boolean } = {}): void {
    const next = normalizeHex(value);
    this.commit(next);
    if (options.close) this.close();
  }

  private commit(next: string): void {
    this.applyColor(next, false);
    this.pushRecent(next);
    this.options.onCommit?.(next);
    this.emit("commit", next);
  }

  private emitChange(next: string, live: boolean): void {
    this.options.onChange?.(next, { live });
    this.emit("change", { color: next, live });
  }

  /** 只更新预览，不改已提交值 */
  private setPreviewOnly(color: string): void {
    this.current = normalizeHex(color);
    this.syncPreview();
  }

  private applyColor(color: string, silent: boolean): void {
    this.current = normalizeHex(color);
    this.syncPreview();
    if (!silent) this.emitChange(this.current, false);
  }

  private syncPreview(): void {
    const swatch = this.swatchElement;
    if (swatch) {
      swatch.style.background = this.current;
      swatch.title = this.current;
      swatch.setAttribute("aria-label", `Current color ${this.current}`);
    }
    if (this.hexInput) this.hexInput.value = this.current;
    if (this.nativeInput) this.nativeInput.value = this.current;
    for (const grid of this.selectedGrids) grid.setSelected(this.current);
  }

  private pushRecent(color: string): void {
    this.recent = [color, ...this.recent.filter(item => item !== color)].slice(0, RECENT_LIMIT);
    if (!this.recentSection) return;
    this.recentSection.hidden = false;
    // 重建最近使用网格（保持 selected 状态）
    const next = new SwatchGrid({ colors: this.recent, columns: RECENT_LIMIT, selected: this.current });
    next.on("select", payload => this.pick((payload as { color: string }).color));
    const old = this.recentSection.querySelector(".lg-swatch-grid");
    if (old) old.replaceWith(next.root);
    this.selectedGrids = this.selectedGrids.filter(item => item.root.isConnected);
    this.selectedGrids.push(next);
  }
}

/** 一次性打开取色器的便捷函数 */
export function openColorPicker(anchor: PopoverAnchor, options: ColorPickerOptions = {}): ColorPicker {
  const picker = new ColorPicker(options);
  picker.open(anchor);
  return picker;
}

/** 标准化为 `#rrggbb`；非法输入回退 `#000000` */
export function normalizeHex(value: unknown): string {
  const text = String(value ?? "").trim();
  if (/^#[0-9a-f]{6}$/i.test(text)) return text.toLowerCase();
  if (/^#[0-9a-f]{3}$/i.test(text)) {
    return `#${text[1]}${text[1]}${text[2]}${text[2]}${text[3]}${text[3]}`.toLowerCase();
  }
  return "#000000";
}

export default ColorPicker;