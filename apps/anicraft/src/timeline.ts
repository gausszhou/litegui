/**
 * 时间轴：图层列 + 帧格、播放头、关键帧/补间区间、区间选择与右键菜单。
 * 顶部工具条复刻参考的 Frame / Keyframe / Blank、缓动与补间下拉、帧率与缩放。
 */
import { EASE_PRESETS } from "./easing";
import { activeScene, docDuration, keyframeAt, sortedKeyframes, type Doc, type Layer, type TweenKind } from "./model";
import type { Selection } from "./stage";
import { el, openMenu, selectInput } from "./ui";
import { icon } from "./icons";

export interface FrameRange {
  start: number;
  end: number;
}

export interface TimelineState {
  doc: Doc;
  frame: number;
  playing: boolean;
  onion: boolean;
  zoom: number;
  selectedLayerId: string;
  selectedKeyframeStart: number | null;
  selection: Selection | null;
  frameRange: FrameRange | null;
}

export type FrameCommand = "frame" | "keyframe" | "blank" | "clear-keyframe" | "remove-frames";

export interface TimelineHooks {
  state(): TimelineState;
  setFrame(frame: number): void;
  togglePlay(): void;
  goStart(): void;
  goEnd(): void;
  step(delta: number): void;
  setOnion(on: boolean): void;
  setTimelineZoom(percent: number): void;
  selectLayer(layerId: string, keyframeStart?: number): void;
  selectFrameRange(range: FrameRange | null): void;
  frameCommand(command: FrameCommand): void;
  setTween(kind: TweenKind): void;
  setEase(easeId: string): void;
  beginEdit(label: string): void;
  moveKeyframe(layerId: string, fromStart: number, toStart: number): void;
  addLayer(): void;
  deleteLayer(layerId: string): void;
  moveLayer(layerId: string, delta: number): void;
  toggleVisible(layerId: string): void;
  toggleLock(layerId: string): void;
  renameLayer(layerId: string, name: string): void;
  contextMenu(event: MouseEvent, layerId: string, frame: number): void;
  status(message: string): void;
}

const ROW_HEIGHT = 24;
const RULER_HEIGHT = 22;

interface KeyframeDrag {
  layerId: string;
  fromStart: number;
  targetStart: number;
  startX: number;
  width: number;
}

interface RangeDrag {
  startFrame: number;
  startLayerIndex: number;
}

export class TimelineView {
  public root: HTMLElement;
  private hooks: TimelineHooks;
  private headEl!: HTMLElement;
  private layerRowsEl!: HTMLElement;
  private rulerEl!: HTMLElement;
  private rowsEl!: HTMLElement;
  private trackInner!: HTMLElement;
  private playheadEl!: HTMLElement;
  private playheadHead!: HTMLElement;
  private frameLabel!: HTMLElement;
  private timeLabel!: HTMLElement;
  private tweenSelect!: HTMLSelectElement;
  private kindSelect!: HTMLSelectElement;
  private zoomLabel!: HTMLElement;
  private zoomSlider!: HTMLInputElement;
  private onionButton!: HTMLButtonElement;
  private playButton!: HTMLButtonElement;
  private layerCountEl!: HTMLElement;
  private scrollEl!: HTMLElement;
  private keyframeDrag: KeyframeDrag | null = null;
  private rangeDrag: RangeDrag | null = null;
  private scrubbing = false;
  private rulerSignature = "";
  private frameWidth = 11;

  constructor(container: HTMLElement, hooks: TimelineHooks) {
    this.hooks = hooks;
    this.root = el("section", "ac-timeline");
    this.root.innerHTML = `
      <div class="ac-tl-head" id="ac-tl-head">
        <span class="ac-tl-title"><span class="ac-tl-title__icon"></span>Timeline</span>
        <div class="ac-tl-transport"></div>
        <div class="ac-tl-stats"><b id="ac-tl-frame">1</b><span class="ac-tl-fps">24.00 fps</span><span id="ac-tl-time">0.00 s</span></div>
        <div class="ac-tl-actions">
          <button class="ac-tl-btn" data-frame-command="frame" title="Insert frame (F5)">Frame</button>
          <button class="ac-tl-btn" data-frame-command="keyframe" title="Insert keyframe (F6)">Keyframe</button>
          <button class="ac-tl-btn" data-frame-command="blank" title="Insert blank keyframe (F7)">Blank</button>
        </div>
        <div class="ac-tl-selects"></div>
        <label class="ac-tl-zoom">Zoom <input type="range" class="ac-range" min="50" max="200" value="100" /><span id="ac-tl-zoom-value">100 %</span></label>
        <button class="ac-icon-btn ac-tl-more" data-tl-menu title="Timeline settings"></button>
      </div>
      <div class="ac-tl-body">
        <div class="ac-tl-layers">
          <div class="ac-tl-layers-head"><span>Layers</span><span class="ac-tl-layer-count"></span></div>
          <div class="ac-tl-layer-rows" id="ac-tl-layer-rows"></div>
        </div>
        <div class="ac-tl-tracks" id="ac-tl-tracks">
          <div class="ac-tl-scroll" id="ac-tl-scroll">
            <div class="ac-tl-inner" id="ac-tl-inner">
              <div class="ac-tl-ruler" id="ac-tl-ruler"></div>
              <div class="ac-tl-rows" id="ac-tl-rows"></div>
              <div class="ac-tl-playhead" id="ac-tl-playhead"><span class="ac-tl-playhead__head" id="ac-tl-playhead-head">1</span><span class="ac-tl-playhead__line"></span></div>
            </div>
          </div>
        </div>
      </div>
      <div class="ac-tl-foot">
        <button class="ac-tl-foot__btn" data-layer-action="add" title="New layer">${icon("plus", 13)}Layer</button>
        <button class="ac-tl-foot__btn" data-layer-action="delete" title="Delete layer">${icon(
          "trash",
          13
        )}Delete</button>
        <button class="ac-icon-btn" data-layer-action="up" title="Move layer up">${icon("chevronUp", 13)}</button>
        <button class="ac-icon-btn" data-layer-action="down" title="Move layer down">${icon("chevronDown", 13)}</button>
        <span class="ac-tl-foot__hint" id="ac-tl-hint">4 keys · F5 frame · F6 keyframe · F7 blank</span>
      </div>
    `;
    container.appendChild(this.root);

    this.headEl = this.root.querySelector<HTMLElement>("#ac-tl-head")!;
    this.layerRowsEl = this.root.querySelector<HTMLElement>("#ac-tl-layer-rows")!;
    this.rulerEl = this.root.querySelector<HTMLElement>("#ac-tl-ruler")!;
    this.rowsEl = this.root.querySelector<HTMLElement>("#ac-tl-rows")!;
    this.trackInner = this.root.querySelector<HTMLElement>("#ac-tl-inner")!;
    this.playheadEl = this.root.querySelector<HTMLElement>("#ac-tl-playhead")!;
    this.playheadHead = this.root.querySelector<HTMLElement>("#ac-tl-playhead-head")!;
    this.frameLabel = this.root.querySelector<HTMLElement>("#ac-tl-frame")!;
    this.timeLabel = this.root.querySelector<HTMLElement>("#ac-tl-time")!;
    this.zoomLabel = this.root.querySelector<HTMLElement>("#ac-tl-zoom-value")!;
    this.zoomSlider = this.root.querySelector<HTMLInputElement>(".ac-tl-zoom input")!;
    this.layerCountEl = this.root.querySelector<HTMLElement>(".ac-tl-layer-count")!;
    this.scrollEl = this.root.querySelector<HTMLElement>("#ac-tl-scroll")!;

    this.buildHead();
    this.bind();
  }

  /* ------------------------------------------------------------------ 头部 */

  private buildHead(): void {
    const titleIcon = this.headEl.querySelector<HTMLElement>(".ac-tl-title__icon")!;
    titleIcon.innerHTML = icon("timeline", 13);

    const transport = this.headEl.querySelector<HTMLElement>(".ac-tl-transport")!;
    transport.innerHTML = `
      <button class="ac-tl-transport__btn" data-transport="start" title="Go to first frame">${icon(
        "toStart",
        13
      )}</button>
      <button class="ac-tl-transport__btn" data-transport="prev" title="Previous frame (,)">${icon(
        "stepBack",
        13
      )}</button>
      <button class="ac-tl-transport__btn ac-tl-transport__play" data-transport="play" title="Play / pause (Enter)">${icon(
        "play",
        14
      )}</button>
      <button class="ac-tl-transport__btn" data-transport="next" title="Next frame (.)">${icon(
        "stepForward",
        13
      )}</button>
      <button class="ac-tl-transport__btn" data-transport="end" title="Go to last frame">${icon("toEnd", 13)}</button>
      <button class="ac-tl-transport__btn" data-transport="onion" title="Onion skin (Alt+O)">${icon(
        "onion",
        14
      )}</button>
    `;
    this.playButton = transport.querySelector<HTMLButtonElement>('[data-transport="play"]')!;
    this.onionButton = transport.querySelector<HTMLButtonElement>('[data-transport="onion"]')!;

    const selects = this.headEl.querySelector<HTMLElement>(".ac-tl-selects")!;
    this.tweenSelect = selectInput(
      "in-quad",
      [
        ...EASE_PRESETS.map(preset => ({ value: preset.id, label: preset.label })),
        { value: "custom", label: "Custom ease" }
      ],
      () => undefined
    );
    this.tweenSelect.classList.add("ac-tl-select--tween");
    this.tweenSelect.title = "Ease for the selected keyframe";
    this.kindSelect = selectInput(
      "classic",
      [
        { value: "none", label: "No tween" },
        { value: "classic", label: "Classic tween" },
        { value: "shape", label: "Shape tween" }
      ],
      () => undefined
    );
    this.kindSelect.classList.add("ac-tl-select--kind");
    this.kindSelect.title = "Tween kind";
    selects.append(this.tweenSelect, this.kindSelect);

    const more = this.headEl.querySelector<HTMLButtonElement>("[data-tl-menu]")!;
    more.innerHTML = icon("more", 14);
    more.addEventListener("click", () => {
      const state = this.hooks.state();
      openMenu(
        [
          {
            label: "Onion skin",
            key: "Alt+O",
            checked: state.onion,
            action: () => this.hooks.setOnion(!state.onion)
          },
          { label: "Timeline zoom 100%", action: () => this.hooks.setTimelineZoom(100) },
          { separator: true },
          { label: "Remove selected frames", action: () => this.hooks.frameCommand("remove-frames") },
          { label: "Clear keyframe", key: "Shift+F6", action: () => this.hooks.frameCommand("clear-keyframe") }
        ],
        more
      );
    });

    this.tweenSelect.addEventListener("change", () => this.hooks.setEase(this.tweenSelect.value));
    this.kindSelect.addEventListener("change", () =>
      this.hooks.setTween((this.kindSelect.value as TweenKind) ?? "none")
    );
  }

  private bind(): void {
    this.root.addEventListener("click", this.onClick);
    this.root.addEventListener("dblclick", this.onDoubleClick);
    this.root.addEventListener("contextmenu", this.onContextMenu);
    this.rulerEl.addEventListener("pointerdown", this.onRulerDown);
    this.rowsEl.addEventListener("pointerdown", this.onRowsDown);
    this.zoomSlider.addEventListener("input", () => this.hooks.setTimelineZoom(Number(this.zoomSlider.value)));
    this.scrollEl.addEventListener(
      "wheel",
      event => {
        if (event.ctrlKey || event.metaKey) {
          event.preventDefault();
          const next = Math.max(50, Math.min(200, this.hooks.state().zoom + (event.deltaY < 0 ? 10 : -10)));
          this.hooks.setTimelineZoom(next);
          return;
        }
        if (Math.abs(event.deltaX) < 1 && Math.abs(event.deltaY) > 0) {
          this.scrollEl.scrollLeft += event.deltaY;
          event.preventDefault();
        }
      },
      { passive: false }
    );
    window.addEventListener("pointermove", this.onPointerMove);
    window.addEventListener("pointerup", this.onPointerUp);
  }

  /* ------------------------------------------------------------------ 渲染 */

  render(): void {
    const state = this.hooks.state();
    const doc = state.doc;
    const scene = activeScene(doc);
    this.frameWidth = Math.max(6, Math.round(11 * (state.zoom / 100)));
    this.layerCountEl.textContent = `${scene.layers.length} layers`;

    if (this.zoomSlider.value !== String(state.zoom)) this.zoomSlider.value = String(state.zoom);
    this.zoomLabel.textContent = `${Math.round(state.zoom)} %`;
    this.onionButton.classList.toggle("is-active", state.onion);
    this.playButton.innerHTML = icon(state.playing ? "pause" : "play", 14);

    const duration = docDuration(doc);
    const maxFrames = Math.max(80, Math.ceil((duration + 12) / 5) * 5);
    const contentWidth = maxFrames * this.frameWidth;
    this.trackInner.style.width = `${contentWidth}px`;
    this.rowsEl.style.height = `${Math.max(ROW_HEIGHT, scene.layers.length * ROW_HEIGHT)}px`;

    this.renderRuler(maxFrames);
    this.renderLayerRows(scene.layers, state);
    this.renderRows(scene.layers, state);
    this.syncFrame();
    this.syncHeadSelects(state);

    const hint = this.root.querySelector<HTMLElement>("#ac-tl-hint")!;
    hint.textContent = `${duration} frames · F5 frame · F6 keyframe · F7 blank`;
  }

  private renderRuler(maxFrames: number): void {
    // 刻度只在帧宽/长度变化时重建；播放时仅移动播放头，避免每帧重排。
    if (this.rulerSignature !== `${maxFrames}:${this.frameWidth}`) {
      this.rulerSignature = `${maxFrames}:${this.frameWidth}`;
      const ticks: string[] = [];
      ticks.push(`<span class="ac-tl-tick" style="left:0px">1</span>`);
      for (let f = 5; f <= maxFrames; f += 5) {
        ticks.push(`<span class="ac-tl-tick" style="left:${(f - 1) * this.frameWidth}px">${f}</span>`);
      }
      this.rulerEl.innerHTML = ticks.join("");
      this.rulerEl.style.width = `${maxFrames * this.frameWidth}px`;
    }
    this.rowsEl.style.backgroundSize = `${this.frameWidth}px 100%, ${this.frameWidth * 5}px 100%`;
    this.rowsEl.style.width = `${maxFrames * this.frameWidth}px`;
  }

  private renderLayerRows(layers: Layer[], state: TimelineState): void {
    this.layerRowsEl.innerHTML = layers
      .map(layer => {
        const selected = layer.id === state.selectedLayerId;
        return `<div class="ac-tl-layer${selected ? " is-selected" : ""}" data-layer-row="${layer.id}" data-layer="${
          layer.id
        }">
          <span class="ac-tl-layer__name" style="color:${layer.color}" data-layer-name="${layer.id}" title="${
          layer.name
        }">${escapeHtml(layer.name)}</span>
          <span class="ac-tl-layer__controls">
            <button class="ac-tl-layer__btn${layer.visible ? "" : " is-off"}" data-layer-visible="${
          layer.id
        }" title="Toggle visibility">${icon(layer.visible ? "eye" : "eyeOff", 13)}</button>
            <button class="ac-tl-layer__btn${layer.locked ? " is-on" : ""}" data-layer-lock="${
          layer.id
        }" title="Lock layer">${icon(layer.locked ? "lock" : "unlock", 12)}</button>
            <span class="ac-tl-layer__swatch" style="background:${layer.color}"></span>
          </span>
        </div>`;
      })
      .join("");
  }

  private renderRows(layers: Layer[], state: TimelineState): void {
    const fw = this.frameWidth;
    const rows: string[] = [];
    const range = state.frameRange;

    layers.forEach((layer, index) => {
      const spans = sortedKeyframes(layer)
        .map((keyframe, keyframeIndex) => {
          const left = (keyframe.start - 1) * fw;
          const width = Math.max(fw - 1, keyframe.length * fw - 1);
          const kinds = [
            "ac-tl-span",
            keyframe.tween === "none" ? "is-hold" : "is-tween",
            keyframe.tween === "shape" ? "is-shape" : "",
            keyframe.elements.length === 0 ? "is-blank" : "",
            state.selectedKeyframeStart === keyframe.start && layer.id === state.selectedLayerId ? "is-active" : ""
          ]
            .filter(Boolean)
            .join(" ");
          const last = keyframeIndex === sortedKeyframes(layer).length - 1;
          return `<div class="${kinds}" style="left:${left}px;width:${width}px" data-kf-span="${
            layer.id
          }" data-kf-start="${keyframe.start}">
            <button class="ac-tl-dot${keyframe.elements.length === 0 ? " is-hollow" : ""}" data-kf-dot="${
            layer.id
          }" data-kf-start="${keyframe.start}" title="Keyframe at ${keyframe.start} · ${
            keyframe.length
          } frames"></button>
            ${last ? '<span class="ac-tl-end"></span>' : ""}
          </div>`;
        })
        .join("");

      let rangeOverlay = "";
      if (range) {
        const start = Math.min(range.start, range.end);
        const end = Math.max(range.start, range.end);
        const left = (start - 1) * fw;
        const width = (end - start + 1) * fw;
        rangeOverlay = `<div class="ac-tl-range" style="left:${left}px;width:${width}px;top:${
          index * ROW_HEIGHT
        }px;height:${ROW_HEIGHT}px"></div>`;
      }

      rows.push(
        `<div class="ac-tl-row${layer.locked ? " is-locked" : ""}${
          layer.id === state.selectedLayerId ? " is-selected" : ""
        }" data-row-layer="${layer.id}" style="height:${ROW_HEIGHT}px">${spans}</div>${rangeOverlay}`
      );
    });
    this.rowsEl.innerHTML = rows.join("");
    this.rowsEl.style.height = `${Math.max(ROW_HEIGHT, layers.length * ROW_HEIGHT)}px`;
  }

  private syncHeadSelects(state: TimelineState): void {
    const layer = activeScene(state.doc).layers.find(candidate => candidate.id === state.selectedLayerId);
    const keyframe = layer ? keyframeAt(layer, state.frame) : null;
    if (keyframe) {
      this.tweenSelect.disabled = false;
      this.kindSelect.disabled = false;
      this.tweenSelect.value = keyframe.ease;
      this.kindSelect.value = keyframe.tween;
      this.kindSelect.classList.toggle("is-none", keyframe.tween === "none");
    } else {
      this.tweenSelect.disabled = true;
      this.kindSelect.disabled = true;
    }
  }

  /** 播放/拖拽时的高频更新：只移动播放头与时间读数。 */
  syncFrame(): void {
    const state = this.hooks.state();
    const frame = Math.max(1, state.frame);
    const x = (frame - 1) * this.frameWidth;
    this.playheadEl.style.transform = `translateX(${x}px)`;
    this.playheadHead.style.left = frame <= 1 ? "0px" : "-6px";
    this.playheadEl.style.height = `${RULER_HEIGHT + Math.max(1, activeScene(state.doc).layers.length) * ROW_HEIGHT}px`;
    this.playheadHead.textContent = String(frame);
    this.frameLabel.textContent = String(frame);
    this.timeLabel.textContent = `${((frame - 1) / Math.max(1, state.doc.fps)).toFixed(2)} s`;
    this.root.querySelector<HTMLElement>(".ac-tl-fps")!.textContent = `${state.doc.fps.toFixed(2)} fps`;

    const scene = activeScene(state.doc);
    this.layerRowsEl.querySelectorAll<HTMLElement>("[data-layer-row]").forEach(row => {
      row.classList.toggle("is-selected", row.dataset.layerRow === state.selectedLayerId);
    });
    this.rowsEl.querySelectorAll<HTMLElement>("[data-row-layer]").forEach(row => {
      row.classList.toggle("is-selected", row.dataset.rowLayer === state.selectedLayerId);
    });
    this.syncSpanSelection();

    const layer = scene.layers.find(candidate => candidate.id === state.selectedLayerId);
    const keyframe = layer ? keyframeAt(layer, frame) : null;
    if (keyframe) {
      this.tweenSelect.value = keyframe.ease;
      this.kindSelect.value = keyframe.tween;
    }
    this.playButton.innerHTML = icon(state.playing ? "pause" : "play", 14);
    this.onionButton.classList.toggle("is-active", state.onion);
  }

  /** 只更新关键帧高亮，不重建帧格（双击重命名、选择图层时调用）。 */
  private syncSpanSelection(): void {
    const state = this.hooks.state();
    this.rowsEl.querySelectorAll<HTMLElement>(".ac-tl-span").forEach(span => {
      const active =
        span.dataset.kfSpan === state.selectedLayerId &&
        Number(span.dataset.kfStart) === (state.selectedKeyframeStart ?? -1);
      span.classList.toggle("is-active", active);
    });
  }

  /** App 同步图层/关键帧选择时调用，避免刷新 DOM 打断双击重命名。 */
  syncSelection(): void {
    this.syncFrame();
  }

  /* ------------------------------------------------------------------ 交互 */

  private frameFromClientX(clientX: number): number {
    const rect = this.trackInner.getBoundingClientRect();
    const x = clientX - rect.left;
    return Math.max(1, Math.min(9999, Math.floor(x / this.frameWidth) + 1));
  }

  private layerIndexFromClientY(clientY: number): number {
    const rect = this.rowsEl.getBoundingClientRect();
    return Math.max(0, Math.floor((clientY - rect.top) / ROW_HEIGHT));
  }

  private onClick = (event: MouseEvent) => {
    const target = event.target as HTMLElement;
    const transport = target.closest<HTMLElement>("[data-transport]");
    if (transport) {
      const action = transport.dataset.transport;
      if (action === "start") this.hooks.goStart();
      else if (action === "end") this.hooks.goEnd();
      else if (action === "prev") this.hooks.step(-1);
      else if (action === "next") this.hooks.step(1);
      else if (action === "play") this.hooks.togglePlay();
      else if (action === "onion") this.hooks.setOnion(!this.hooks.state().onion);
      return;
    }
    const command = target.closest<HTMLElement>("[data-frame-command]");
    if (command) {
      this.hooks.frameCommand(command.dataset.frameCommand as FrameCommand);
      return;
    }
    const visible = target.closest<HTMLElement>("[data-layer-visible]");
    if (visible) {
      event.stopPropagation();
      this.hooks.toggleVisible(visible.dataset.layerVisible!);
      return;
    }
    const lock = target.closest<HTMLElement>("[data-layer-lock]");
    if (lock) {
      event.stopPropagation();
      this.hooks.toggleLock(lock.dataset.layerLock!);
      return;
    }
    const layerAction = target.closest<HTMLElement>("[data-layer-action]");
    if (layerAction) {
      const state = this.hooks.state();
      switch (layerAction.dataset.layerAction) {
        case "add":
          this.hooks.addLayer();
          break;
        case "delete":
          this.hooks.deleteLayer(state.selectedLayerId);
          break;
        case "up":
          this.hooks.moveLayer(state.selectedLayerId, -1);
          break;
        case "down":
          this.hooks.moveLayer(state.selectedLayerId, 1);
          break;
      }
      return;
    }
    const layerRow = target.closest<HTMLElement>("[data-layer-row]");
    if (layerRow?.dataset.layerRow) {
      const layer = this.hooks
        .state()
        .doc.scenes[this.hooks.state().doc.activeScene].layers.find(
          candidate => candidate.id === layerRow.dataset.layerRow
        );
      if (layer) {
        const keyframe = keyframeAt(layer, this.hooks.state().frame);
        this.hooks.selectLayer(layer.id, keyframe?.start);
        if (this.hooks.state().frameRange) this.hooks.selectFrameRange(null);
      }
      return;
    }
    const dot = target.closest<HTMLElement>("[data-kf-dot]");
    if (dot) {
      const layerId = dot.dataset.kfDot!;
      const start = Number(dot.dataset.kfStart);
      this.hooks.selectLayer(layerId, start);
      this.hooks.setFrame(start);
      if (this.hooks.state().frameRange) this.hooks.selectFrameRange(null);
      return;
    }
  };

  private onDoubleClick = (event: MouseEvent) => {
    const nameEl = (event.target as HTMLElement).closest<HTMLElement>("[data-layer-name]");
    if (!nameEl) return;
    const layerId = nameEl.dataset.layerName!;
    const state = this.hooks.state();
    const layer = activeScene(state.doc).layers.find(candidate => candidate.id === layerId);
    if (!layer) return;
    const input = el("input", "ac-input ac-tl-rename");
    input.value = layer.name;
    nameEl.replaceWith(input);
    input.focus();
    input.select();
    const commit = () => {
      const value = input.value.trim();
      if (value && value !== layer.name) this.hooks.renameLayer(layerId, value);
      else this.render();
    };
    input.addEventListener("blur", commit, { once: true });
    input.addEventListener("keydown", keyEvent => {
      if (keyEvent.key === "Enter") input.blur();
      if (keyEvent.key === "Escape") {
        input.value = layer.name;
        input.blur();
      }
    });
  };

  private onContextMenu = (event: MouseEvent) => {
    const row = (event.target as HTMLElement).closest<HTMLElement>("[data-row-layer]");
    if (!row) return;
    event.preventDefault();
    const layerId = row.dataset.rowLayer!;
    const frame = this.frameFromClientX(event.clientX);
    this.hooks.setFrame(frame);
    this.hooks.selectLayer(
      layerId,
      keyframeAt(
        activeScene(this.hooks.state().doc).layers.find(layer => layer.id === layerId) ??
          ({ keyframes: [] } as unknown as Layer),
        frame
      )?.start
    );
    this.hooks.contextMenu(event, layerId, frame);
  };

  private onRulerDown = (event: PointerEvent) => {
    event.preventDefault();
    const frame = this.frameFromClientX(event.clientX);
    this.hooks.setFrame(frame);
    this.hooks.selectFrameRange(null);
    this.scrubbing = true;
    this.root.setPointerCapture(event.pointerId);
  };

  private onRowsDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    const target = event.target as HTMLElement;
    if (target.closest("[data-layer-row]")) return;
    event.preventDefault();
    const frame = this.frameFromClientX(event.clientX);
    const layerIndex = this.layerIndexFromClientY(event.clientY);
    const scene = activeScene(this.hooks.state().doc);
    const layer = scene.layers[Math.min(layerIndex, scene.layers.length - 1)];
    if (!layer) return;
    const dot = target.closest<HTMLElement>("[data-kf-dot]");
    const keyframeStart = dot ? Number(dot.dataset.kfStart) : keyframeAt(layer, frame)?.start;
    this.hooks.selectLayer(layer.id, keyframeStart);
    this.hooks.setFrame(frame);
    if (this.hooks.state().frameRange) this.hooks.selectFrameRange(null);

    if (dot) {
      this.keyframeDrag = {
        layerId: layer.id,
        fromStart: Number(dot.dataset.kfStart),
        targetStart: Number(dot.dataset.kfStart),
        startX: event.clientX,
        width: this.frameWidth
      };
      return;
    }
    this.rangeDrag = { startFrame: frame, startLayerIndex: layerIndex };
  };

  private onPointerMove = (event: PointerEvent) => {
    if (this.scrubbing) {
      this.hooks.setFrame(this.frameFromClientX(event.clientX));
      return;
    }
    if (this.keyframeDrag) {
      const delta = Math.round((event.clientX - this.keyframeDrag.startX) / this.keyframeDrag.width);
      const target = Math.max(1, this.keyframeDrag.fromStart + delta);
      if (target !== this.keyframeDrag.targetStart) {
        this.keyframeDrag.targetStart = target;
        this.hooks.status(`Move keyframe to ${target}`);
        const dot = this.rowsEl.querySelector<HTMLElement>(
          `[data-kf-dot="${this.keyframeDrag.layerId}"][data-kf-start="${this.keyframeDrag.fromStart}"]`
        );
        const span = dot?.closest<HTMLElement>(".ac-tl-span");
        if (span && dot) {
          const offset = (target - this.keyframeDrag.fromStart) * this.frameWidth;
          span.style.transform = `translateX(${offset}px)`;
          span.style.opacity = "0.75";
        }
      }
      return;
    }
    if (this.rangeDrag) {
      const frame = this.frameFromClientX(event.clientX);
      if (frame !== this.rangeDrag.startFrame) {
        this.hooks.selectFrameRange({ start: this.rangeDrag.startFrame, end: frame });
      }
    }
  };

  private onPointerUp = () => {
    if (this.scrubbing) this.scrubbing = false;
    if (this.keyframeDrag) {
      const drag = this.keyframeDrag;
      this.keyframeDrag = null;
      if (drag.targetStart !== drag.fromStart) {
        this.hooks.moveKeyframe(drag.layerId, drag.fromStart, drag.targetStart);
      } else {
        this.render();
      }
      return;
    }
    if (this.rangeDrag) {
      const range = this.hooks.state().frameRange;
      this.rangeDrag = null;
      if (!range) this.render();
    }
  };
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
