import { EventMitter } from "@gausszhou/litegui-core";

/** 标尺方向。 */
export type RulerOrientation = "horizontal" | "vertical";

/** 刻度单位，只影响标签的格式化方式，不参与换算。 */
export type RulerUnit = "px" | "mm" | "cm" | "in";

/** 标尺上的区间（in/out、选中区段、标记范围），单位与 `unit` 一致。 */
export interface RulerRange {
	start: number;
	end: number;
	color?: string;
	className?: string;
	label?: string;
}

/** 标尺交互事件的载荷。 */
export interface RulerSeekPayload {
	/** 吸附并夹取后的单位值。 */
	value: number;
	/** 交互来源：指针拖拽或键盘。 */
	source: "pointer" | "keyboard";
}

export interface RulerOptions {
	id?: string;
	className?: string;
	orientation?: RulerOrientation;
	unit?: RulerUnit;
	/** 每单位对应多少像素，默认 `1`。 */
	zoom?: number;
	/** 像素 0 对应的单位值（滚动偏移），默认 `0`。 */
	offset?: number;
	/** 标尺长度（像素）；不传时跟随布局尺寸。 */
	length?: number;
	/** 标尺厚度（像素），默认水平 `22`、垂直 `24`。 */
	thickness?: number;
	/** 两个主刻度标签之间的最小像素距离，默认 `56`。 */
	minLabelGap?: number;
	/** 吸附步长（单位），`false` 关闭，默认 `false`。 */
	snap?: number | false;
	/** 指针标记位置（单位），`null` 不显示，默认 `null`。 */
	marker?: number | null;
	/** 区间层。 */
	ranges?: RulerRange[];
	label?: string;
	onSeek?: (payload: RulerSeekPayload) => void;
	onMarkerChange?: (value: number | null) => void;
}

/** 单位值的显示文本：`px` 取整，其余单位最多两位小数并去掉尾零。 */
export function formatRulerValue(value: number, unit: RulerUnit = "px"): string {
	if (!Number.isFinite(value)) return "";
	if (unit === "px") return String(Math.round(value));
	const rounded = Math.round(value * 100) / 100;
	if (Number.isInteger(rounded)) return String(rounded);
	return rounded.toFixed(Math.abs(rounded) < 1 ? 2 : 1).replace(/\.?0+$/, "");
}

/**
 * 按「标签之间至少 `minLabelGap` 像素」挑一组整齐的主/次刻度步长，
 * 主刻度取 1 / 2 / 5 × 10ⁿ，对应 5 / 4 / 5 等分。
 */
function chooseTickStep(
	minLabelGap: number,
	zoom: number
): { major: number; minor: number; subdivisions: number } {
	const pxPerUnit = Math.max(zoom, 1e-6);
	const minStep = minLabelGap / pxPerUnit;
	const power = 10 ** Math.floor(Math.log10(minStep));
	for (const mult of [1, 2, 5]) {
		const major = mult * power;
		if (major >= minStep - 1e-9) {
			const subdivisions = mult === 2 ? 4 : 5;
			return { major, minor: major / subdivisions, subdivisions };
		}
	}
	const major = 10 * power;
	return { major, minor: major / 5, subdivisions: 5 };
}

/**
 * Ruler —— 水平 / 垂直标尺（刻度、区间、指针标记、缩放与滚动偏移）。
 *
 * ```ts
 * const ruler = new Ruler({ length: 640, zoom: 2, snap: 5, onSeek: ({ value }) => seek(value) });
 * ruler.appendTo(host);
 * ruler.setOffset(scroll);
 * ```
 *
 * 指针点击 / 拖拽与键盘（方向键、Home/End、PageUp/PageDown）都会吸附后派发 `seek`，
 * 同时更新标记；标记变化派发 `markerchange`。
 *
 * BEM：
 *   .lg-ruler | --horizontal | --vertical
 *   __band | __tick | __tick--major | __label | __ranges | __range | __marker | __marker-label
 */
export class Ruler extends EventMitter {
	public root: HTMLElement;
	/** 刻度层。 */
	public band: HTMLElement;
	/** 区间层。 */
	public rangesLayer: HTMLElement;
	/** 指针标记。 */
	public markerEl: HTMLElement;

	public readonly orientation: RulerOrientation;

	private unitValue: RulerUnit;
	private zoomValue: number;
	private offsetValue: number;
	private lengthValue: number;
	private markerValue: number | null;
	private readonly minLabelGap: number;
	private readonly snapValue: number | false;
	private rangeValues: RulerRange[];
	private dragging = false;
	private lastStep = 1;
	private observer?: ResizeObserver;
	private readonly onSeek?: RulerOptions["onSeek"];
	private readonly onMarkerChange?: RulerOptions["onMarkerChange"];

	constructor(options: RulerOptions = {}) {
		super();
		this.orientation = options.orientation ?? "horizontal";
		this.unitValue = options.unit ?? "px";
		this.zoomValue = Number.isFinite(options.zoom) && (options.zoom ?? 0) > 0 ? (options.zoom as number) : 1;
		this.offsetValue = options.offset ?? 0;
		this.lengthValue = options.length ?? 0;
		this.markerValue = options.marker ?? null;
		this.minLabelGap = options.minLabelGap ?? 56;
		this.snapValue = options.snap ?? false;
		this.rangeValues = options.ranges ? [...options.ranges] : [];
		this.onSeek = options.onSeek;
		this.onMarkerChange = options.onMarkerChange;

		this.root = document.createElement("div");
		this.root.className = ["lg-ruler", `lg-ruler--${this.orientation}`, options.className ?? ""]
			.filter(Boolean)
			.join(" ");
		if (options.id) this.root.id = options.id;
		this.root.tabIndex = 0;
		this.root.setAttribute("role", "slider");
		this.root.setAttribute("aria-orientation", this.orientation);
		this.root.setAttribute("aria-label", options.label ?? "标尺");
		this.root.style.setProperty(
			"--lg-ruler-thickness",
			`${options.thickness ?? (this.orientation === "horizontal" ? 22 : 24)}px`
		);

		this.band = document.createElement("div");
		this.band.className = "lg-ruler__band";
		this.rangesLayer = document.createElement("div");
		this.rangesLayer.className = "lg-ruler__ranges";
		this.markerEl = document.createElement("div");
		this.markerEl.className = "lg-ruler__marker";
		this.markerEl.hidden = true;
		this.markerEl.innerHTML = '<span class="lg-ruler__marker-label"></span>';
		this.root.append(this.band, this.rangesLayer, this.markerEl);

		this.bindEvents();
		this.render();
		this.observeResize();
	}

	get unit(): RulerUnit {
		return this.unitValue;
	}

	/** 每单位像素。 */
	get zoom(): number {
		return this.zoomValue;
	}

	/** 像素 0 对应的单位值。 */
	get offset(): number {
		return this.offsetValue;
	}

	/** 显式长度（像素）；`0` 表示跟随布局。 */
	get length(): number {
		return this.lengthValue;
	}

	get marker(): number | null {
		return this.markerValue;
	}

	get ranges(): RulerRange[] {
		return this.rangeValues.map(range => ({ ...range }));
	}

	appendTo(parent: HTMLElement): this {
		parent.appendChild(this.root);
		this.render();
		return this;
	}

	/** 屏幕像素换算成单位值。 */
	pixelToValue(pixel: number): number {
		return this.offsetValue + pixel / this.zoomValue;
	}

	/** 单位值换算成屏幕像素。 */
	valueToPixel(value: number): number {
		return (value - this.offsetValue) * this.zoomValue;
	}

	setZoom(zoom: number): this {
		if (!Number.isFinite(zoom) || zoom <= 0) return this;
		this.zoomValue = zoom;
		this.render();
		return this;
	}

	setOffset(offset: number): this {
		if (!Number.isFinite(offset)) return this;
		this.offsetValue = offset;
		this.render();
		return this;
	}

	/** `length` 为 `0` 时恢复跟随布局尺寸。 */
	setLength(length: number): this {
		this.lengthValue = Math.max(0, length);
		this.render();
		this.observeResize();
		return this;
	}

	setUnit(unit: RulerUnit): this {
		this.unitValue = unit;
		this.render();
		return this;
	}

	setRanges(ranges: RulerRange[]): this {
		this.rangeValues = ranges.map(range => ({ ...range }));
		this.renderRanges(this.effectiveLength());
		return this;
	}

	/** 一次性更新缩放 / 偏移 / 区间并只重绘一次（滚动同步时用）。 */
	setView(view: { zoom?: number; offset?: number; ranges?: RulerRange[] }): this {
		if (view.zoom !== undefined && Number.isFinite(view.zoom) && view.zoom > 0) this.zoomValue = view.zoom;
		if (view.offset !== undefined && Number.isFinite(view.offset)) this.offsetValue = view.offset;
		if (view.ranges) this.rangeValues = view.ranges.map(range => ({ ...range }));
		this.render();
		return this;
	}

	setMarker(value: number | null, options: { silent?: boolean } = {}): this {
		this.markerValue = value !== null && Number.isFinite(value) ? value : null;
		this.renderMarker();
		if (!options.silent) {
			this.emit("markerchange", { value: this.markerValue });
			this.onMarkerChange?.(this.markerValue);
		}
		return this;
	}

	destroy(): void {
		this.observer?.disconnect();
		this.observer = undefined;
		this.root.remove();
	}

	private render(): void {
		const length = this.effectiveLength();
		this.applySize(length);
		this.renderTicks(length);
		this.renderRanges(length);
		this.renderMarker(length);
	}

	private renderTicks(length: number): void {
		const { major, minor, subdivisions } = chooseTickStep(this.minLabelGap, this.zoomValue);
		this.lastStep = major;
		const span = length / this.zoomValue;
		this.root.setAttribute("aria-valuemin", String(this.offsetValue));
		this.root.setAttribute("aria-valuemax", String(this.offsetValue + span));

		const first = Math.ceil(this.offsetValue / minor - 1e-9);
		const last = Math.floor((this.offsetValue + span) / minor + 1e-9);
		const fragment = document.createDocumentFragment();
		for (let index = first; index <= last; index++) {
			const value = index * minor;
			const position = this.valueToPixel(value);
			if (position < -1 || position > length + 1) continue;
			const isMajor = ((index % subdivisions) + subdivisions) % subdivisions === 0;
			const tick = document.createElement("span");
			tick.className = isMajor ? "lg-ruler__tick lg-ruler__tick--major" : "lg-ruler__tick";
			tick.dataset.value = String(Number(value.toFixed(6)));
			if (this.orientation === "horizontal") tick.style.left = `${position}px`;
			else tick.style.top = `${position}px`;
			if (isMajor) {
				const label = document.createElement("span");
				label.className = "lg-ruler__label";
				label.textContent = formatRulerValue(value, this.unitValue);
				tick.appendChild(label);
			}
			fragment.appendChild(tick);
		}
		this.band.replaceChildren(fragment);
	}

	private renderRanges(length: number): void {
		this.rangesLayer.replaceChildren();
		for (const range of this.rangeValues) {
			const from = Math.max(0, this.valueToPixel(Math.min(range.start, range.end)));
			const to = Math.min(length, this.valueToPixel(Math.max(range.start, range.end)));
			if (to <= from) continue;
			const element = document.createElement("span");
			element.className = ["lg-ruler__range", range.className ?? ""].filter(Boolean).join(" ");
			if (range.color) element.style.background = range.color;
			if (range.label) element.title = range.label;
			if (this.orientation === "horizontal") {
				element.style.left = `${from}px`;
				element.style.width = `${to - from}px`;
			} else {
				element.style.top = `${from}px`;
				element.style.height = `${to - from}px`;
			}
			this.rangesLayer.appendChild(element);
		}
	}

	private renderMarker(length: number = this.effectiveLength()): void {
		const marker = this.markerValue;
		if (marker === null) {
			this.markerEl.hidden = true;
			this.root.setAttribute("aria-valuenow", String(this.offsetValue));
			this.root.setAttribute("aria-valuetext", formatRulerValue(this.offsetValue, this.unitValue));
			return;
		}
		const position = this.valueToPixel(marker);
		this.markerEl.hidden = position < -8 || position > length + 8;
		if (this.orientation === "horizontal") this.markerEl.style.left = `${position}px`;
		else this.markerEl.style.top = `${position}px`;
		const label = this.markerEl.querySelector<HTMLElement>(".lg-ruler__marker-label");
		if (label) label.textContent = formatRulerValue(marker, this.unitValue);
		this.root.setAttribute("aria-valuenow", String(marker));
		this.root.setAttribute("aria-valuetext", `${formatRulerValue(marker, this.unitValue)} ${this.unitValue}`);
	}

	private applySize(length: number): void {
		if (this.lengthValue > 0) {
			if (this.orientation === "horizontal") {
				this.root.style.width = `${length}px`;
				this.root.style.height = "";
			} else {
				this.root.style.height = `${length}px`;
				this.root.style.width = "";
			}
		} else {
			this.root.style.width = "";
			this.root.style.height = "";
		}
	}

	private effectiveLength(): number {
		if (this.lengthValue > 0) return this.lengthValue;
		const measured =
			this.orientation === "horizontal" ? this.root.clientWidth : this.root.clientHeight;
		if (measured > 0) return measured;
		return this.orientation === "horizontal" ? 600 : 400;
	}

	private observeResize(): void {
		if (this.lengthValue > 0 || typeof ResizeObserver === "undefined") return;
		this.observer?.disconnect();
		this.observer = new ResizeObserver(() => {
			if (this.lengthValue <= 0) this.render();
		});
		this.observer.observe(this.root);
	}

	private pointerValue(event: PointerEvent): number {
		const rect = this.root.getBoundingClientRect();
		const pixel = this.orientation === "horizontal" ? event.clientX - rect.left : event.clientY - rect.top;
		return this.pixelToValue(pixel);
	}

	private snap(value: number): number {
		if (this.snapValue === false || this.snapValue <= 0) return value;
		const step = this.snapValue;
		return Math.round((value - this.offsetValue) / step) * step + this.offsetValue;
	}

	private seek(raw: number, source: RulerSeekPayload["source"]): void {
		const span = this.effectiveLength() / this.zoomValue;
		const value = Math.min(this.offsetValue + span, Math.max(this.offsetValue, this.snap(raw)));
		this.setMarker(value);
		this.emit("seek", { value, source });
		this.onSeek?.({ value, source });
	}

	private handlePointerDown = (event: PointerEvent): void => {
		if (event.button !== 0) return;
		this.dragging = true;
		if (typeof this.root.setPointerCapture === "function") {
			try {
				this.root.setPointerCapture(event.pointerId);
			} catch {
				/* jsdom 没有指针捕获 */
			}
		}
		this.root.focus({ preventScroll: true });
		this.seek(this.pointerValue(event), "pointer");
		event.preventDefault();
	};

	private handlePointerMove = (event: PointerEvent): void => {
		if (!this.dragging) return;
		this.seek(this.pointerValue(event), "pointer");
		event.preventDefault();
	};

	private handlePointerUp = (event: PointerEvent): void => {
		if (!this.dragging) return;
		this.dragging = false;
		if (typeof this.root.releasePointerCapture === "function") {
			try {
				this.root.releasePointerCapture(event.pointerId);
			} catch {
				/* jsdom 没有指针捕获 */
			}
		}
	};

	private handleKeyDown = (event: KeyboardEvent): void => {
		const horizontal = this.orientation === "horizontal";
		const span = this.effectiveLength() / this.zoomValue;
		const step = this.snapValue !== false && this.snapValue > 0 ? this.snapValue : this.lastStep;
		let next = this.markerValue ?? this.offsetValue;
		switch (event.key) {
			case horizontal ? "ArrowLeft" : "ArrowUp":
				next -= step * (event.shiftKey ? 10 : 1);
				break;
			case horizontal ? "ArrowRight" : "ArrowDown":
				next += step * (event.shiftKey ? 10 : 1);
				break;
			case "PageDown":
				next -= step * 10;
				break;
			case "PageUp":
				next += step * 10;
				break;
			case "Home":
				next = this.offsetValue;
				break;
			case "End":
				next = this.offsetValue + span;
				break;
			default:
				return;
		}
		event.preventDefault();
		this.seek(next, "keyboard");
	};

	private bindEvents(): void {
		this.root.addEventListener("pointerdown", this.handlePointerDown);
		this.root.addEventListener("pointermove", this.handlePointerMove);
		this.root.addEventListener("pointerup", this.handlePointerUp);
		this.root.addEventListener("pointercancel", this.handlePointerUp);
		this.root.addEventListener("keydown", this.handleKeyDown);
	}
}
