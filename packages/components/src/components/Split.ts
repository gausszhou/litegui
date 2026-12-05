import { EventMitter, findContainer } from "@gausszhou/litegui-core";

interface SplitOptions {
  id?: string;
  vertical?: boolean;
  parent?: Split | HTMLDivElement | HTMLElement;
  /** 是否插入可拖拽分栏条，默认 true */
  resizable?: boolean;
  /** 分栏条尺寸（px），默认 4 */
  barSize?: number;
  /** 相邻两栏的最小尺寸（px），默认 24 */
  minSectionSize?: number;
  /** 拖动结束后回调，参数为各栏百分比 */
  onResize?: (sizes: number[]) => void;
}

interface SectionInfo {
  id?: string;
  width?: number | string;
  height?: number | string;
}

interface Section {
  element: HTMLDivElement;
  add: (ele: HTMLElement | Section) => void;
}

/**
 * Split — 可拖拽的分栏容器。
 *
 * 旧用法完全保留（百分比/像素尺寸、`sections`、`addSection`、`getSection`）；
 * `resizable` 默认开启，在相邻两栏之间插入 `.lg-split__bar`，
 * 拖动或键盘（←/→，Shift ×5）调整比例，双击恢复均分。
 *
 * ```ts
 * const split = new Split([30, 70], { vertical: false, minSectionSize: 80,
 *   onResize: sizes => console.log(sizes) });
 * ```
 */
export class Split extends EventMitter {
  root: HTMLDivElement;
  sections: Section[] = [];
  bars: HTMLDivElement[] = [];
  private vertical: boolean;
  private resizable: boolean;
  private barSize: number;
  private minSectionSize: number;
  private options: SplitOptions;

  constructor(sections: any[], options: SplitOptions = {}) {
    super();
    this.options = options;
    this.vertical = Boolean(options.vertical);
    this.resizable = options.resizable !== false;
    this.barSize = Math.max(1, options.barSize ?? 4);
    this.minSectionSize = Math.max(0, options.minSectionSize ?? 24);

    this.root = this.createRoot(options);

    sections.forEach((sectionInfo, index) => {
      const section = this.createSection(options, sectionInfo);
      section.element.classList.add("lg-split__section--" + index);
      if (index > 0 && this.resizable) this.root.appendChild(this.createBar(index - 1));
      this.root.appendChild(section.element);
      this.sections.push(section);
    });

    if (options.parent) {
      const parent = options.parent as Split | HTMLElement;
      if ((parent as Split).root) (parent as Split).root.appendChild(this.root);
      else (parent as HTMLElement).appendChild(this.root);
    }
  }

  addSection(sectionInfo: SectionInfo) {
    const section = this.createSection({ vertical: this.vertical }, sectionInfo);
    if (this.sections.length > 0 && this.resizable) this.root.appendChild(this.createBar(this.sections.length - 1));
    this.root.appendChild(section.element);
    this.sections.push(section);
    return section;
  }

  getSection(index: number) {
    return this.sections[index];
  }

  /** 各栏当前百分比（按 DOM 实测比例换算，和为 100） */
  getSizes(): number[] {
    const total = this.axisSize(this.root);
    if (!total) return this.sections.map(() => 0);
    return this.sections.map(section => (this.axisSize(section.element) / total) * 100);
  }

  /** 设置各栏百分比（用于布局持久化恢复） */
  setSizes(sizes: number[]): this {
    const total = sizes.reduce((sum, size) => sum + size, 0) || 100;
    this.sections.forEach((section, index) => {
      if (sizes[index] === undefined) return;
      const percent = (sizes[index] / total) * 100;
      this.applySize(section.element, percent);
    });
    return this;
  }

  createRoot(options: SplitOptions) {
    const root = document.createElement("div");
    root.className = "lg-split";
    root.classList.add(options.vertical ? "lg-split--vertical" : "lg-split--horizontal");
    if (options.id) root.id = options.id;
    return root;
  }

  createSection(options: SplitOptions | any = {}, sectionInfo: SectionInfo | number | string): Section {
    const element = document.createElement("div");
    element.className = "lg-split__section";
    if (typeof sectionInfo == "number") {
      this.applySize(element, sectionInfo);
    } else if (typeof sectionInfo == "string") {
      if (options.vertical) element.style.height = sectionInfo;
      else element.style.width = sectionInfo;
    } else {
      if (sectionInfo.id) element.id = sectionInfo.id;
      if (options.vertical) {
        if (sectionInfo.height !== undefined) {
          if (typeof sectionInfo.height === "number") this.applySize(element, sectionInfo.height);
          else element.style.height = sectionInfo.height;
        }
      } else if (sectionInfo.width !== undefined) {
        if (typeof sectionInfo.width === "number") this.applySize(element, sectionInfo.width);
        else element.style.width = sectionInfo.width;
      }
    }
    return {
      element,
      add: (ele: HTMLElement | Section) => {
        if (ele instanceof HTMLElement) element.appendChild(ele);
        else element.appendChild(ele.element);
      }
    };
  }

  /** 创建相邻两栏之间的可拖拽分隔条 */
  private createBar(index: number): HTMLDivElement {
    const bar = document.createElement("div");
    bar.className = "lg-split__bar";
    bar.dataset.splitbar = String(index);
    bar.setAttribute("role", "separator");
    bar.setAttribute("aria-orientation", this.vertical ? "horizontal" : "vertical");
    bar.tabIndex = 0;
    // 视觉/命中宽度由 CSS 变量控制；元素本身 0 宽，不挤占各栏百分比
    this.root.style.setProperty("--lg-split-bar-size", `${this.barSize}px`);

    bar.addEventListener("pointerdown", event => this.startDrag(event, index, bar));
    bar.addEventListener("keydown", event => this.onBarKeyDown(event, index));
    bar.addEventListener("dblclick", () => this.equalizeAround(index));
    this.bars.push(bar);
    return bar;
  }

  private startDrag(event: PointerEvent, index: number, bar: HTMLElement): void {
    if (event.button !== 0) return;
    event.preventDefault();
    const previous = this.sections[index];
    const next = this.sections[index + 1];
    if (!previous || !next) return;

    const startPointer = this.vertical ? event.clientY : event.clientX;
    const startPrevious = this.axisSize(previous.element);
    const startNext = this.axisSize(next.element);
    const containerSize = this.axisSize(this.root);
    const pairTotal = startPrevious + startNext;
    const min = Math.min(this.minSectionSize, pairTotal / 2);
    // 交互态优先写在最近的容器上；没有容器时回退到旧的全局 body 类（兼容未迁移的应用）
    const container = findContainer(this.root);
    const body = document.body;

    bar.classList.add("lg-split__bar--active");
    if (container) container.setAttribute("data-lg-state", this.vertical ? "split-resize-y" : "split-resize-x");
    else body.classList.add(this.vertical ? "lg-split-resizing-y" : "lg-split-resizing-x");
    bar.setPointerCapture?.(event.pointerId);

    const onMove = (moveEvent: PointerEvent) => {
      const delta = (this.vertical ? moveEvent.clientY : moveEvent.clientX) - startPointer;
      const previousSize = clamp(startPrevious + delta, min, pairTotal - min);
      const nextSize = pairTotal - previousSize;
      this.applySize(previous.element, (previousSize / containerSize) * 100);
      this.applySize(next.element, (nextSize / containerSize) * 100);
      this.emit("resizing", { index, sizes: this.getSizes() });
    };

    const finish = () => {
      bar.classList.remove("lg-split__bar--active");
      if (container) container.removeAttribute("data-lg-state");
      else body.classList.remove("lg-split-resizing-x", "lg-split-resizing-y");
      window.removeEventListener("pointermove", onMove, true);
      window.removeEventListener("pointerup", finish, true);
      window.removeEventListener("pointercancel", finish, true);
      const sizes = this.getSizes();
      this.options.onResize?.(sizes);
      this.emit("resize", sizes);
    };

    window.addEventListener("pointermove", onMove, true);
    window.addEventListener("pointerup", finish, true);
    window.addEventListener("pointercancel", finish, true);
  }

  private onBarKeyDown(event: KeyboardEvent, index: number): void {
    const previous = this.sections[index];
    const next = this.sections[index + 1];
    if (!previous || !next) return;

    const horizontal = !this.vertical;
    const grow = (horizontal && event.key === "ArrowRight") || (this.vertical && event.key === "ArrowDown");
    const shrink = (horizontal && event.key === "ArrowLeft") || (this.vertical && event.key === "ArrowUp");
    if (!grow && !shrink) return;

    event.preventDefault();
    const containerSize = this.axisSize(this.root);
    if (!containerSize) return;

    const step = (event.shiftKey ? 5 : 1) * 10; // 10px，Shift 50px
    const previousSize = this.axisSize(previous.element);
    const nextSize = this.axisSize(next.element);
    const pairTotal = previousSize + nextSize;
    const min = Math.min(this.minSectionSize, pairTotal / 2);
    const targetPrevious = clamp(previousSize + (grow ? step : -step), min, pairTotal - min);

    this.applySize(previous.element, (targetPrevious / containerSize) * 100);
    this.applySize(next.element, ((pairTotal - targetPrevious) / containerSize) * 100);
    const sizes = this.getSizes();
    this.options.onResize?.(sizes);
    this.emit("resize", sizes);
  }

  private equalizeAround(index: number): void {
    const previous = this.sections[index];
    const next = this.sections[index + 1];
    if (!previous || !next) return;
    const containerSize = this.axisSize(this.root);
    if (!containerSize) return;
    const half = (this.axisSize(previous.element) + this.axisSize(next.element)) / 2;
    this.applySize(previous.element, (half / containerSize) * 100);
    this.applySize(next.element, (half / containerSize) * 100);
    const sizes = this.getSizes();
    this.options.onResize?.(sizes);
    this.emit("resize", sizes);
  }

  private applySize(element: HTMLElement, percent: number): void {
    const value = `${Number(percent.toFixed(2))}%`;
    if (this.vertical) element.style.height = value;
    else element.style.width = value;
  }

  private axisSize(element: HTMLElement): number {
    return this.vertical ? element.getBoundingClientRect().height || element.offsetHeight : element.getBoundingClientRect().width || element.offsetWidth;
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export type { SplitOptions, SectionInfo, Section };
export default Split;