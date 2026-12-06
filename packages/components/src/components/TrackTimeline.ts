import { EventMitter } from "@gausszhou/litegui-core";

export interface TrackTimelineClip {
  id: string;
  trackId: string;
  /** 起始时间（秒） */
  start: number;
  /** 时长（秒） */
  duration: number;
  label?: string;
  /** 类型标记，应用到 `data-kind`，供应用做皮肤（audio / video / title…） */
  kind?: string;
  /** 应用自定义数据，拖拽事件里原样回传 */
  data?: unknown;
  /** 附加类名 */
  className?: string;
  /** CSS 颜色，应用到 `--lg-track-timeline-clip-color` */
  color?: string;
  /** 覆盖整条轨道的锁定状态 */
  locked?: boolean;
  /** 该片段是否可拖拽，默认 true */
  draggable?: boolean;
  /** 简单内容（文字或 HTML 字符串）；复杂内容用 `renderClip` */
  content?: string;
}

export interface TrackTimelineTrack {
  id: string;
  label?: string;
  /** 轨道高度（px），默认取 `trackHeight` */
  height?: number;
  kind?: string;
  muted?: boolean;
  locked?: boolean;
  /** 轨道头附加类名 */
  className?: string;
  data?: unknown;
  clips: TrackTimelineClip[];
}

export interface ClipDragPayload {
  clip: TrackTimelineClip;
  trackId: string;
  /** 拖拽前的起始时间与时长 */
  previous: { start: number; duration: number };
}

export interface TrackTimelineOptions {
  id?: string;
  className?: string;
  tracks?: TrackTimelineTrack[];
  /** 轨道总时长（秒），默认取最晚片段终点，再兜底 60s */
  duration?: number;
  /** 播放头位置（秒） */
  time?: number;
  /** 缩放：每秒多少像素，默认 24 */
  zoom?: number;
  minZoom?: number;
  maxZoom?: number;
  /** 吸附步长（秒），默认 0.5；传 false 关闭网格吸附 */
  snap?: number | false;
  /** 额外吸附目标（片段边界、标记、播放头…），与网格吸附同时生效 */
  snapPoints?: number[] | (() => number[]);
  /** 额外吸附的像素容差，默认 6px（换算成秒后与 snapPoints 比较） */
  snapPx?: number;
  /** 时间显示用的帧率，默认 24 */
  fps?: number;
  /** 轨道头宽度（px），默认 132；传 0 隐藏轨道头 */
  headerWidth?: number;
  /** 默认轨道高度（px），默认 34 */
  trackHeight?: number;
  /** 是否显示时间标尺，默认 true */
  showRuler?: boolean;
  /** 播放时自动滚动跟随，默认 true */
  followPlayhead?: boolean;
  /** 片段最短时长（秒），默认 0.1 */
  minClipDuration?: number;
  /** 是否响应指针与键盘交互，默认 true；传 false 只负责渲染，交互交给应用（只读预览 / 自定义编辑器） */
  interactive?: boolean;
  /** 应用接管片段内容 */
  renderClip?: (clip: TrackTimelineClip, host: HTMLElement, timeline: TrackTimeline) => void;
  /** 应用接管轨道头内容 */
  renderTrackHeader?: (track: TrackTimelineTrack, host: HTMLElement, timeline: TrackTimeline) => void;
  /** 标尺上的附加内容（标记、in/out 区间…），每次重绘标尺后调用 */
  renderRulerExtra?: (host: HTMLElement, timeline: TrackTimeline) => void;
  onSelect?: (clip: TrackTimelineClip | null, timeline: TrackTimeline) => void;
  onTimeChange?: (time: number, timeline: TrackTimeline) => void;
  onPlayChange?: (playing: boolean, timeline: TrackTimeline) => void;
  onZoomChange?: (zoom: number, timeline: TrackTimeline) => void;
  onClipMove?: (payload: ClipDragPayload, timeline: TrackTimeline) => void;
  onClipResize?: (payload: ClipDragPayload, timeline: TrackTimeline) => void;
  onTrackClick?: (track: TrackTimelineTrack, time: number, timeline: TrackTimeline) => void;
  onSelectTrack?: (track: TrackTimelineTrack, timeline: TrackTimeline) => void;
}

type DragMode = "move" | "resize-start" | "resize-end";

interface DragState {
  mode: DragMode;
  clip: TrackTimelineClip;
  trackId: string;
  previous: { start: number; duration: number };
  originX: number;
  element: HTMLElement;
  moved: boolean;
}

const MIN_ZOOM = 4;
const MAX_ZOOM = 2000;

/** `HH:MM:SS:FF` 时间码（`fps` 决定帧位） */
export function formatTimecode(seconds: number, fps = 24): string {
  const total = Math.max(0, seconds);
  const frames = Math.round(total * fps);
  const ff = frames % fps;
  const totalSeconds = Math.floor(frames / fps);
  const ss = totalSeconds % 60;
  const mm = Math.floor(totalSeconds / 60) % 60;
  const hh = Math.floor(totalSeconds / 3600);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(hh)}:${pad(mm)}:${pad(ss)}:${pad(ff)}`;
}

/** 标尺刻度步长：按缩放挑一个「看起来不密也不稀」的间隔 */
function tickStep(zoom: number): number {
  const candidates = [0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300];
  const minSpacing = 56;
  return candidates.find(step => step * zoom >= minSpacing) ?? candidates[candidates.length - 1];
}

/**
 * TrackTimeline — 多轨时间轴（可缩放、可拖拽片段）。
 *
 * 组件负责**时间轴本身**：标尺、轨道、片段的几何与交互、播放头、缩放与吸附；
 * 片段里画什么（缩略图、波形、字幕块）由 `renderClip` / `clip.content` 交给应用。
 * 单轨用法就是 `tracks: [{ ... }]` 只有一条。
 *
 * ```ts
 * const timeline = new TrackTimeline({
 *   tracks: [{ id: "v1", label: "V1", clips: [{ id: "c1", trackId: "v1", start: 2, duration: 6 }] }],
 *   duration: 30,
 *   onSelect: clip => console.log("选中", clip?.id)
 * });
 * timeline.appendTo(host);
 * ```
 *
 * BEM：
 *   .lg-track-timeline、__scroll、__content、__ruler-row、__corner、__ruler、__tick、__tick-label、
 *   __track、__track-head、__lane、__clip [is-selected/--kind]、__handle--start/--end、__playhead
 */
export class TrackTimeline extends EventMitter {
  public readonly root: HTMLElement;
  public readonly scroll: HTMLElement;
  public readonly content: HTMLElement;
  public readonly ruler: HTMLElement;
  public readonly playhead: HTMLElement;

  private tracks: TrackTimelineTrack[];
  private durationValue: number;
  private timeValue: number;
  private zoomValue: number;
  private readonly options: TrackTimelineOptions;
  private selectedId: string | null = null;
  private drag: DragState | null = null;
  private raf = 0;
  private playStart = 0;
  private playFrom = 0;
  private playingFlag = false;

  constructor(options: TrackTimelineOptions = {}) {
    super();
    this.options = options;
    this.tracks = (options.tracks ?? []).map(track => ({ ...track, clips: [...track.clips] }));
    this.zoomValue = clamp(options.zoom ?? 24, options.minZoom ?? MIN_ZOOM, options.maxZoom ?? MAX_ZOOM);
    this.durationValue = Math.max(options.duration ?? 0, this.contentEnd(), options.time ?? 0, 1);
    this.timeValue = clamp(options.time ?? 0, 0, this.durationValue);

    this.root = document.createElement("div");
    this.root.className = ["lg-track-timeline", options.className].filter(Boolean).join(" ");
    this.root.tabIndex = 0;
    this.root.dataset.playing = "false";
    if (options.interactive !== false) this.root.addEventListener("keydown", this.handleKeyDown);

    this.scroll = document.createElement("div");
    this.scroll.className = "lg-track-timeline__scroll";
    this.content = document.createElement("div");
    this.content.className = "lg-track-timeline__content";
    this.content.style.width = `${this.headerWidth() + this.timelineWidth()}px`;

    const rulerRow = document.createElement("div");
    rulerRow.className = "lg-track-timeline__ruler-row";
    const corner = document.createElement("div");
    corner.className = "lg-track-timeline__corner";
    corner.style.width = `${this.headerWidth()}px`;
    this.ruler = document.createElement("div");
    this.ruler.className = "lg-track-timeline__ruler";
    this.ruler.style.left = `${this.headerWidth()}px`;
    this.ruler.style.width = `${this.timelineWidth()}px`;
    if (options.interactive !== false) this.ruler.addEventListener("pointerdown", this.handleRulerPointerDown);
    if (options.showRuler === false) rulerRow.style.display = "none";
    rulerRow.append(corner, this.ruler);

    this.content.append(rulerRow);
    const lanes = document.createElement("div");
    lanes.className = "lg-track-timeline__tracks";
    this.content.append(lanes);
    this.trackHost = lanes;

    this.playhead = document.createElement("div");
    this.playhead.className = "lg-track-timeline__playhead";
    this.playhead.innerHTML = '<span class="lg-track-timeline__playhead-head"></span>';
    if (options.interactive !== false) this.playhead.addEventListener("pointerdown", this.handlePlayheadPointerDown);
    this.content.append(this.playhead);

    this.scroll.append(this.content);
    this.root.append(this.scroll);
    this.render();
    this.updatePlayhead();
  }

  private trackHost: HTMLElement;

  /* ---------------------------------------------------------------- 数据 */

  get tracksValue(): TrackTimelineTrack[] {
    return this.tracks;
  }

  get duration(): number {
    return this.durationValue;
  }

  get time(): number {
    return this.timeValue;
  }

  get zoom(): number {
    return this.zoomValue;
  }

  get isPlaying(): boolean {
    return this.playingFlag;
  }

  get selectedClip(): TrackTimelineClip | null {
    return (this.selectedId ? this.findClip(this.selectedId) : null) ?? null;
  }

  setTracks(tracks: TrackTimelineTrack[]): this {
    this.tracks = tracks.map(track => ({ ...track, clips: [...track.clips] }));
    this.selectedId = null;
    this.durationValue = Math.max(this.options.duration ?? 0, this.contentEnd(), this.timeValue, 1);
    this.render();
    this.updatePlayhead();
    return this;
  }

  getTrack(id: string): TrackTimelineTrack | undefined {
    return this.tracks.find(track => track.id === id);
  }

  getClip(clipId: string): TrackTimelineClip | undefined {
    return this.findClip(clipId);
  }

  /** 追加片段（会按起始时间排序，保持 DOM 顺序稳定） */
  addClip(clip: TrackTimelineClip): this {
    const track = this.getTrack(clip.trackId);
    if (!track) return this;
    track.clips.push(clip);
    track.clips.sort((a, b) => a.start - b.start);
    this.durationValue = Math.max(this.durationValue, this.contentEnd());
    this.render();
    this.updatePlayhead();
    return this;
  }

  removeClip(clipId: string): this {
    for (const track of this.tracks) {
      const index = track.clips.findIndex(clip => clip.id === clipId);
      if (index !== -1) {
        track.clips.splice(index, 1);
        if (this.selectedId === clipId) this.select(null);
        this.render();
        return this;
      }
    }
    return this;
  }

  updateClip(clipId: string, patch: Partial<TrackTimelineClip>): this {
    const clip = this.findClip(clipId);
    if (!clip) return this;
    Object.assign(clip, patch);
    const track = this.getTrack(clip.trackId);
    track?.clips.sort((a, b) => a.start - b.start);
    this.render();
    this.updatePlayhead();
    return this;
  }

  setDuration(duration: number): this {
    this.durationValue = Math.max(1, duration, this.contentEnd());
    this.content.style.width = `${this.headerWidth() + this.timelineWidth()}px`;
    this.ruler.style.width = `${this.timelineWidth()}px`;
    this.renderRuler();
    this.updateClipGeometry();
    this.updatePlayhead();
    return this;
  }

  /* ---------------------------------------------------------------- 时间 */

  setTime(time: number, options: { emit?: boolean; raw?: boolean } = {}): this {
    const value = clamp(options.raw ? valueOf(time) : this.snap(valueOf(time)), 0, this.durationValue);
    this.timeValue = value;
    this.updatePlayhead();
    if (options.emit !== false) {
      this.emit("timechange", value);
      this.options.onTimeChange?.(value, this);
    }
    return this;
  }

  /** 播放；`from` 可指定起播位置 */
  play(from?: number): this {
    if (this.playingFlag) return this;
    if (typeof from === "number") this.setTime(from);
    if (this.timeValue >= this.durationValue) this.setTime(0);
    this.playingFlag = true;
    this.root.dataset.playing = "true";
    this.playFrom = this.timeValue;
    this.playStart = performance.now();
    this.emit("playchange", true);
    this.options.onPlayChange?.(true, this);
    const tick = (now: number) => {
      if (!this.playingFlag) return;
      const next = this.playFrom + (now - this.playStart) / 1000;
      if (next >= this.durationValue) {
        this.setTime(this.durationValue);
        this.pause();
        return;
      }
      this.setTime(next, { emit: true, raw: true });
      this.followPlayhead();
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
    return this;
  }

  pause(): this {
    if (!this.playingFlag) return this;
    this.playingFlag = false;
    this.root.dataset.playing = "false";
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.emit("playchange", false);
    this.options.onPlayChange?.(false, this);
    return this;
  }

  toggle(): this {
    return this.playingFlag ? this.pause() : this.play();
  }

  /* ---------------------------------------------------------------- 缩放 */

  setZoom(zoom: number, anchorTime = this.timeValue): this {
    const next = clamp(zoom, this.options.minZoom ?? MIN_ZOOM, this.options.maxZoom ?? MAX_ZOOM);
    if (next === this.zoomValue) return this;
    const previousScreen = anchorTime * this.zoomValue;
    this.zoomValue = next;
    this.content.style.width = `${this.headerWidth() + this.timelineWidth()}px`;
    this.ruler.style.width = `${this.timelineWidth()}px`;
    this.renderRuler();
    this.renderTracks();
    this.updatePlayhead();
    // 把缩放前的锚点时间尽量留在原来的屏幕位置
    const target = anchorTime * this.zoomValue - previousScreen;
    if (target > 0) this.scroll.scrollLeft += target;
    this.emit("zoomchange", this.zoomValue);
    this.options.onZoomChange?.(this.zoomValue, this);
    return this;
  }

  zoomBy(factor: number, anchorTime = this.timeValue): this {
    return this.setZoom(this.zoomValue * factor, anchorTime);
  }

  /** 让整段内容刚好铺满可视宽度 */
  fitDuration(): this {
    const width = this.scroll.clientWidth - this.headerWidth();
    if (width <= 0) return this;
    return this.setZoom(width / Math.max(1, this.durationValue));
  }

  setSnap(snap: number | false): this {
    this.options.snap = snap;
    return this;
  }

  scrollToTime(time: number): this {
    const x = time * this.zoomValue;
    const width = this.scroll.clientWidth;
    if (x < this.scroll.scrollLeft || x > this.scroll.scrollLeft + width - 40) {
      this.scroll.scrollLeft = Math.max(0, x - width / 2);
    }
    return this;
  }

  /* ---------------------------------------------------------------- 选择 */

  select(clip: TrackTimelineClip | string | null): this {
    const next = clip === null ? null : typeof clip === "string" ? this.findClip(clip) ?? null : clip;
    this.selectedId = next?.id ?? null;
    for (const element of this.content.querySelectorAll<HTMLElement>(".lg-track-timeline__clip")) {
      const selected = element.dataset.clipId === this.selectedId;
      element.classList.toggle("is-selected", selected);
      element.setAttribute("aria-selected", String(selected));
    }
    const value = next ?? null;
    this.emit("select", value);
    this.options.onSelect?.(value, this);
    return this;
  }

  /* ---------------------------------------------------------------- 渲染 */

  render(): this {
    this.trackHost.replaceChildren();
    for (const track of this.tracks) this.trackHost.append(this.renderTrack(track));
    this.renderRuler();
    return this;
  }

  appendTo(parent: HTMLElement): this {
    parent.appendChild(this.root);
    return this;
  }

  destroy(): void {
    this.pause();
    document.removeEventListener("pointermove", this.handleDragMove);
    document.removeEventListener("pointerup", this.handleDragEnd);
    this.root.removeEventListener("keydown", this.handleKeyDown);
    this.root.remove();
    this.removeAllListeners();
  }

  /* ---------------------------------------------------------------- 内部渲染 */

  private headerWidth(): number {
    return this.options.headerWidth ?? 132;
  }

  private timelineWidth(): number {
    return Math.max(1, this.durationValue * this.zoomValue);
  }

  private contentEnd(): number {
    let end = 0;
    for (const track of this.tracks) {
      for (const clip of track.clips) end = Math.max(end, clip.start + clip.duration);
    }
    return end;
  }

  private findClip(clipId: string): TrackTimelineClip | undefined {
    for (const track of this.tracks) {
      const clip = track.clips.find(entry => entry.id === clipId);
      if (clip) return clip;
    }
    return undefined;
  }

  private snapPointsValue(): number[] {
    const points = this.options.snapPoints;
    if (!points) return [];
    return typeof points === "function" ? points() : points;
  }

  /** 先试额外吸附点（像素容差），再退到网格吸附 */
  private snap(value: number): number {
    const tolerance = (this.options.snapPx ?? 6) / this.zoomValue;
    let best = value;
    let bestDistance = tolerance;
    for (const point of this.snapPointsValue()) {
      const distance = Math.abs(point - value);
      if (distance < bestDistance) {
        best = point;
        bestDistance = distance;
      }
    }
    if (best !== value) return best;

    const snap = this.options.snap;
    if (snap === false || !snap) return value;
    const grid = Math.round(value / snap) * snap;
    return Math.abs(grid - value) <= tolerance ? grid : value;
  }

  private renderRuler(): void {
    this.ruler.replaceChildren();
    const step = tickStep(this.zoomValue);
    const total = Math.ceil(this.durationValue / step) * step;
    for (let time = 0; time <= total + 1e-6; time += step / 2) {
      const rounded = Math.round(time * 1000) / 1000;
      // 每 step 一个带标签的主刻度，中间补一个短刻度
      const major = Math.abs((rounded / step) % 1) < 1e-6;
      const tick = document.createElement("span");
      tick.className = `lg-track-timeline__tick${major ? " is-major" : ""}`;
      tick.style.left = `${rounded * this.zoomValue}px`;
      tick.dataset.time = String(rounded);
      if (major) {
        const label = document.createElement("em");
        label.className = "lg-track-timeline__tick-label";
        label.textContent = this.formatTick(rounded);
        tick.append(label);
      }
      this.ruler.append(tick);
    }
    // 时长边界
    const end = document.createElement("span");
    end.className = "lg-track-timeline__tick is-end";
    end.style.left = `${this.durationValue * this.zoomValue}px`;
    this.ruler.append(end);

    if (this.options.renderRulerExtra) {
      const slot = document.createElement("div");
      slot.className = "lg-track-timeline__ruler-extra";
      this.options.renderRulerExtra(slot, this);
      this.ruler.append(slot);
    }
  }

  private formatTick(seconds: number): string {
    if (this.zoomValue < 12) return `${Math.round(seconds)}s`;
    if (seconds < 60) return `${seconds.toFixed(seconds % 1 === 0 ? 0 : 1)}s`;
    const mm = Math.floor(seconds / 60);
    const ss = Math.round(seconds % 60);
    return `${mm}:${String(ss).padStart(2, "0")}`;
  }

  private renderTrack(track: TrackTimelineTrack): HTMLElement {
    const row = document.createElement("div");
    row.className = ["lg-track-timeline__track", track.className].filter(Boolean).join(" ");
    row.dataset.trackId = track.id;
    if (track.kind) row.dataset.kind = track.kind;
    const height = track.height ?? this.options.trackHeight ?? 34;
    row.style.height = `${height}px`;

    if (this.headerWidth() > 0) {
      const head = document.createElement("div");
      head.className = "lg-track-timeline__track-head";
      head.style.width = `${this.headerWidth()}px`;
      head.style.height = `${height}px`;
      head.dataset.trackId = track.id;
      if (track.muted) head.classList.add("is-muted");
      if (track.locked) head.classList.add("is-locked");

      const label = document.createElement("span");
      label.className = "lg-track-timeline__track-label";
      label.textContent = track.label ?? track.id;
      head.append(label);

      if (this.options.renderTrackHeader) {
        const slot = document.createElement("span");
        slot.className = "lg-track-timeline__track-slot";
        this.options.renderTrackHeader(track, slot, this);
        head.append(slot);
      }
      if (this.options.interactive !== false) {
        head.addEventListener("pointerdown", () => {
          this.emit("selecttrack", track);
          this.options.onSelectTrack?.(track, this);
        });
      }
      row.append(head);
    }

    const lane = document.createElement("div");
    lane.className = "lg-track-timeline__lane";
    lane.style.left = `${this.headerWidth()}px`;
    lane.style.width = `${this.timelineWidth()}px`;
    lane.style.height = `${height}px`;
    lane.dataset.trackId = track.id;
    if (this.options.interactive !== false) {
      lane.addEventListener("pointerdown", event => {
        if (event.target !== lane) return;
        const time = this.timeAt(event.clientX);
        this.setTime(time);
        this.emit("trackclick", { track, time });
        this.options.onTrackClick?.(track, time, this);
      });
    }

    for (const clip of track.clips) lane.append(this.renderClip(clip, track));
    row.append(lane);
    return row;
  }

  private renderClip(clip: TrackTimelineClip, track: TrackTimelineTrack): HTMLElement {
    const element = document.createElement("div");
    element.className = ["lg-track-timeline__clip", clip.className].filter(Boolean).join(" ");
    element.dataset.clipId = clip.id;
    element.dataset.trackId = clip.trackId;
    if (clip.kind) element.dataset.kind = clip.kind;
    element.setAttribute("role", "option");
    element.setAttribute("aria-selected", String(clip.id === this.selectedId));
    if (clip.id === this.selectedId) element.classList.add("is-selected");
    if (clip.color) element.style.setProperty("--lg-track-timeline-clip-color", clip.color);
    if (clip.label) element.title = clip.label;
    element.style.left = `${clip.start * this.zoomValue}px`;
    element.style.width = `${Math.max(2, clip.duration * this.zoomValue)}px`;

    const body = document.createElement("span");
    body.className = "lg-track-timeline__clip-body";
    element.append(body);
    if (this.options.renderClip) this.options.renderClip(clip, body, this);
    else if (clip.content !== undefined) body.innerHTML = clip.content;
    else if (clip.label) body.textContent = clip.label;

    // 锁定轨道上的片段仍可选中，只是不能拖
    if (this.options.interactive !== false) {
      element.addEventListener("pointerdown", () => this.select(clip));
      const draggable = clip.draggable !== false && !clip.locked && !track.locked;
      if (draggable) {
        element.classList.add("is-draggable");
        element.addEventListener("pointerdown", event => this.beginDrag(event, clip, track, "move", element));
        element.append(this.renderHandle("start", clip, track, element));
        element.append(this.renderHandle("end", clip, track, element));
      }
    }
    return element;
  }

  private renderHandle(
    side: "start" | "end",
    clip: TrackTimelineClip,
    track: TrackTimelineTrack,
    element: HTMLElement
  ): HTMLElement {
    const handle = document.createElement("span");
    handle.className = `lg-track-timeline__handle lg-track-timeline__handle--${side}`;
    handle.dataset.handle = side;
    handle.addEventListener("pointerdown", event => {
      event.stopPropagation();
      this.beginDrag(event, clip, track, side === "start" ? "resize-start" : "resize-end", element);
    });
    return handle;
  }

  private updateClipGeometry(): void {
    for (const element of this.content.querySelectorAll<HTMLElement>(".lg-track-timeline__clip")) {
      const clip = element.dataset.clipId ? this.findClip(element.dataset.clipId) : undefined;
      if (!clip) continue;
      element.style.left = `${clip.start * this.zoomValue}px`;
      element.style.width = `${Math.max(2, clip.duration * this.zoomValue)}px`;
    }
  }

  private renderTracks(): void {
    this.trackHost.replaceChildren();
    for (const track of this.tracks) this.trackHost.append(this.renderTrack(track));
  }

  private updatePlayhead(): void {
    this.playhead.style.left = `${this.headerWidth() + this.timeValue * this.zoomValue}px`;
    this.playhead.dataset.time = this.timeValue.toFixed(3);
    this.playhead.setAttribute("aria-valuenow", this.timeValue.toFixed(3));
    this.emit("timeupdate", this.timeValue);
  }

  private followPlayhead(): void {
    if (this.options.followPlayhead === false) return;
    const x = this.timeValue * this.zoomValue;
    const width = this.scroll.clientWidth - this.headerWidth();
    if (x > this.scroll.scrollLeft + width - 60) this.scroll.scrollLeft = x - width * 0.6;
  }

  /* ---------------------------------------------------------------- 交互 */

  /** 客户端坐标 → 时间（已吸附、已夹在时长内），供应用做命中判断 */
  timeFromClientX(clientX: number): number {
    return this.timeAt(clientX);
  }

  private timeAt(clientX: number): number {
    const rect = this.ruler.getBoundingClientRect();
    const time = (clientX - rect.left) / this.zoomValue;
    return clamp(this.snap(time), 0, this.durationValue);
  }

  private handleRulerPointerDown = (event: PointerEvent): void => {
    if (event.button !== 0) return;
    event.preventDefault();
    this.root.focus({ preventScroll: true });
    const update = (clientX: number) => this.setTime(this.timeAt(clientX));
    update(event.clientX);
    const move = (moveEvent: PointerEvent) => update(moveEvent.clientX);
    const up = () => {
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerup", up);
    };
    document.addEventListener("pointermove", move);
    document.addEventListener("pointerup", up);
  };

  private handlePlayheadPointerDown = (event: PointerEvent): void => {
    if (event.button !== 0) return;
    event.preventDefault();
    const update = (clientX: number) => this.setTime(this.timeAt(clientX));
    const move = (moveEvent: PointerEvent) => update(moveEvent.clientX);
    const up = () => {
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerup", up);
    };
    document.addEventListener("pointermove", move);
    document.addEventListener("pointerup", up);
  };

  private handleKeyDown = (event: KeyboardEvent): void => {
    if (event.target instanceof HTMLInputElement) return;
    switch (event.key) {
      case " ":
        event.preventDefault();
        this.toggle();
        break;
      case "ArrowRight":
        event.preventDefault();
        this.setTime(this.timeValue + (event.shiftKey ? 1 : this.step()));
        break;
      case "ArrowLeft":
        event.preventDefault();
        this.setTime(this.timeValue - (event.shiftKey ? 1 : this.step()));
        break;
      case "Home":
        event.preventDefault();
        this.setTime(0);
        break;
      case "End":
        event.preventDefault();
        this.setTime(this.durationValue);
        break;
      case "Escape":
        this.select(null);
        break;
      default:
        break;
    }
  };

  private step(): number {
    const snap = this.options.snap;
    if (snap !== false && snap) return snap;
    return 1 / (this.options.fps ?? 24);
  }

  private beginDrag(
    event: PointerEvent,
    clip: TrackTimelineClip,
    track: TrackTimelineTrack,
    mode: DragMode,
    element: HTMLElement
  ): void {
    if (event.button !== 0 || clip.locked || track.locked) return;
    event.preventDefault();
    event.stopPropagation();
    this.drag = {
      mode,
      clip,
      trackId: track.id,
      previous: { start: clip.start, duration: clip.duration },
      originX: event.clientX,
      element,
      moved: false
    };
    document.addEventListener("pointermove", this.handleDragMove);
    document.addEventListener("pointerup", this.handleDragEnd);
  }

  private handleDragMove = (event: PointerEvent): void => {
    const drag = this.drag;
    if (!drag) return;
    const deltaSeconds = (event.clientX - drag.originX) / this.zoomValue;
    if (Math.abs(event.clientX - drag.originX) > 1) drag.moved = true;
    const minDuration = this.options.minClipDuration ?? 0.1;
    const { start, duration } = drag.previous;
    const clip = drag.clip;

    if (drag.mode === "move") {
      const nextStart = clamp(this.snap(start + deltaSeconds), 0, Math.max(0, this.durationValue - duration));
      clip.start = nextStart;
    } else if (drag.mode === "resize-start") {
      const rawStart = start + deltaSeconds;
      const end = start + duration;
      const nextStart = clamp(this.snap(rawStart), 0, end - minDuration);
      clip.start = nextStart;
      clip.duration = end - nextStart;
    } else {
      const nextDuration = Math.max(minDuration, this.snap(duration + deltaSeconds));
      clip.duration = Math.min(nextDuration, this.durationValue - clip.start);
    }

    drag.element.style.left = `${clip.start * this.zoomValue}px`;
    drag.element.style.width = `${Math.max(2, clip.duration * this.zoomValue)}px`;
    this.durationValue = Math.max(this.durationValue, clip.start + clip.duration);
  };

  private handleDragEnd = (): void => {
    document.removeEventListener("pointermove", this.handleDragMove);
    document.removeEventListener("pointerup", this.handleDragEnd);
    const drag = this.drag;
    this.drag = null;
    if (!drag || !drag.moved) return;
    const payload: ClipDragPayload = {
      clip: drag.clip,
      trackId: drag.trackId,
      previous: drag.previous
    };
    if (drag.mode === "move") {
      this.emit("clipmove", payload);
      this.options.onClipMove?.(payload, this);
    } else {
      this.emit("clipresize", payload);
      this.options.onClipResize?.(payload, this);
    }
    this.setDuration(this.durationValue);
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** 内部用：允许 `setTime` 传入原值（避免读成 NaN） */
function valueOf(time: number): number {
  return Number.isFinite(time) ? time : 0;
}

export default TrackTimeline;
