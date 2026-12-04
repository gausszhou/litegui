import "@gausszhou/litegui-components/style.css";
import "./style.css";

import { DockPanel, HeaderBar, PopupMenu, StatusBar, type PopupMenuItem } from "@gausszhou/litegui-components";
import { icon } from "./icons";
import { AudioEngine, amplitudeToMeter, bounceWav, clipPeaks, trackAmplitude } from "./engine";
import {
  BEATS_PER_BAR,
  TICKS_PER_BEAT,
  automationValueAt,
  barsBeatsTicks,
  beatToSec,
  clamp,
  clipById,
  cloneSession,
  createDemoSession,
  dbToGain,
  formatDb,
  minSecsFine,
  pad2,
  sessionDuration,
  trackById,
  trackOfClip,
  uid,
  type Clip,
  type NoteEvent,
  type Session,
  type Track
} from "./project";
import {
  HEAD_WIDTH,
  automationGeometry,
  automationValueAtY,
  midiGeometry,
  renderEditView
} from "./editView";
import { renderMixView } from "./mixView";
import { bottomDockHtml, midiClipOf, type UndoEntry } from "./panels";
import { EDIT_MODES, TOOLS, type BottomTab, type Tool, type UiState } from "./ui";
import {
  DEFAULT_PUCKS,
  bigCounterBody,
  createEqState,
  drawEqCurve,
  drawRenderer,
  eqWindowBody,
  memoryWindowBody,
  renderWindows,
  rendererWindowBody,
  sessionSetupBody,
  type EqParameter,
  type Puck,
  type WindowContent
} from "./windows";

/* ------------------------------------------------------------------ */
/* constants                                                           */
/* ------------------------------------------------------------------ */

const MENUS = ["File", "Edit", "View", "Track", "Clip", "Event", "AudioSuite", "Options", "Setup", "Window"];

const WINDOW_KEYS = ["memory", "bigcounter", "eq", "renderer", "setup"] as const;
type WindowKey = (typeof WINDOW_KEYS)[number];

const WINDOW_DEFAULTS: Record<WindowKey, { title: string; x: number; y: number }> = {
  memory: { title: "Memory Locations", x: 300, y: 132 },
  bigcounter: { title: "Big Counter", x: 540, y: 640 },
  eq: { title: "EQ 7-Band", x: 900, y: 128 },
  renderer: { title: "Renderer", x: 60, y: 104 },
  setup: { title: "Session Setup", x: 520, y: 170 }
};

const ZOOM_PRESETS = [10, 16, 24, 36, 54];

interface MenuItem {
  label: string;
  shortcut?: string;
  checked?: boolean;
  disabled?: boolean;
  action?: () => void;
  divider?: boolean;
}

type Drag =
  | { kind: "locate"; wasPlaying: boolean }
  | { kind: "clip-move"; clip: Clip; track: Track; grabBeat: number; start: number; length: number }
  | {
      kind: "clip-trim";
      clip: Clip;
      track: Track;
      edge: "start" | "end";
      start: number;
      length: number;
      grabBeat: number;
      events: NoteEvent[];
    }
  | { kind: "fader"; track: Track; changed: boolean }
  | { kind: "pan"; track: Track; startY: number; original: number; changed: boolean }
  | { kind: "window"; key: WindowKey; startX: number; startY: number; originX: number; originY: number }
  | { kind: "auto"; track: Track; index: number; changed: boolean }
  | {
      kind: "note";
      track: Track;
      clip: Clip;
      index: number;
      grabX: number;
      grabY: number;
      beat: number;
      pitch: number;
      length: number;
    }
  | { kind: "note-resize"; clip: Clip; index: number; length: number; grabX: number }
  | { kind: "velocity"; clip: Clip; index: number }
  | { kind: "puck"; puck: Puck };

const MOUNT = `<div class="sc-app">
  <header class="sc-menubar" id="sc-menubar"></header>
  <div class="sc-transport" id="sc-transport"></div>
  <div class="sc-workspace">
    <div class="sc-main" id="sc-main"></div>
    <div class="sc-dock-slot" id="sc-dock-slot"></div>
  </div>
  <div class="sc-status" id="sc-status"></div>
  <div class="sc-window-layer" id="sc-windows"></div>
  <div class="sc-toast" id="sc-toast"></div>
</div>`;

function stamp(): string {
  return new Date().toLocaleTimeString("en-GB", { hour12: false });
}

function gridLabel(grid: number): string {
  if (grid >= 1) return "1/4 note";
  if (grid === 0.5) return "1/8 note";
  if (grid === 0.25) return "1/16 note";
  return "1/32 note";
}

function nudgeLabel(nudge: number): string {
  return `${nudge.toFixed(3)} sec`;
}

/* ------------------------------------------------------------------ */
/* application                                                         */
/* ------------------------------------------------------------------ */

class SoundCraft {
  private session: Session = createDemoSession();
  private engine = new AudioEngine();
  private ui: UiState = {
    view: "edit",
    zoom: 24,
    playhead: 0,
    selectedClip: null,
    selectedTrack: "pad",
    selectedNote: null,
    collapsed: new Set<string>(),
    loop: { on: false, start: 16, end: 48 },
    grid: 0.25,
    nudge: 1,
    editMode: "grid",
    tool: "selector",
    automationMode: "read",
    follow: true,
    midiZoom: 46,
    bottomTab: "midi",
    windows: {
      memory: { open: false, x: WINDOW_DEFAULTS.memory.x, y: WINDOW_DEFAULTS.memory.y, z: 10 },
      bigcounter: { open: false, x: WINDOW_DEFAULTS.bigcounter.x, y: WINDOW_DEFAULTS.bigcounter.y, z: 11 },
      eq: { open: false, x: WINDOW_DEFAULTS.eq.x, y: WINDOW_DEFAULTS.eq.y, z: 12 },
      renderer: { open: false, x: WINDOW_DEFAULTS.renderer.x, y: WINDOW_DEFAULTS.renderer.y, z: 13 },
      setup: { open: false, x: WINDOW_DEFAULTS.setup.x, y: WINDOW_DEFAULTS.setup.y, z: 14 }
    }
  };
  private playing = false;
  private recording = false;
  private frameCounter = 0;
  private playStartedAt = 0;
  private playStartBeat = 0;
  private undoEntries: UndoEntry[] = [];
  private snapshots: Session[] = [];
  private undoIndex = 0;
  private eqState: EqParameter[] = createEqState();
  private eqTrackId = "pad";
  private eqPluginName = "EQ 7-Band";
  private pucks: Puck[] = DEFAULT_PUCKS.map(puck => ({ ...puck }));
  private dockHeight = 316;
  private dockOpen = true;
  private toastTimer = 0;
  private drag: Drag | null = null;
  private clipboard: Clip | null = null;
  private meterLevels = new Map<string, number>();
  private meterNodes = new Map<string, HTMLElement>();
  private topZ = 14;
  private topbar!: HeaderBar;
  private statusbar!: StatusBar;
  private openInput!: HTMLInputElement;
  private dock!: DockPanel;

  start(): void {
    document.querySelector<HTMLElement>("#app")!.innerHTML = MOUNT;
    this.engine.attach(this.session);
    this.openInput = document.createElement("input");
    this.openInput.type = "file";
    this.openInput.accept = ".json,.scraft";
    this.openInput.hidden = true;
    this.openInput.addEventListener("change", () => this.loadSessionFile());
    document.body.appendChild(this.openInput);

    this.buildMenubar();
    this.buildTransport();
    this.buildStatus();
    this.buildDock();
    this.resetUndo();
    this.bindGlobal();
    this.renderAll();
    requestAnimationFrame(this.frame);
  }

  /* ------------------------- shell ------------------------- */

  private buildMenubar(): void {
    this.topbar = new HeaderBar({ className: "sc-menubar-bar", variant: "topbar" });
    this.topbar.appendTo(document.querySelector<HTMLElement>("#sc-menubar")!);
    const left = this.topbar.left;
    const brand = document.createElement("div");
    brand.className = "sc-brand";
    brand.innerHTML = `<span class="sc-brand-mark">${icon("waveform", 15)}</span><span class="sc-brand-name">SoundCraft</span>`;
    left.appendChild(brand);

    for (const name of MENUS) {
      const button = document.createElement("button");
      button.className = "sc-menu-btn";
      button.dataset.menu = name;
      button.textContent = name;
      left.appendChild(button);
    }

    const right = this.topbar.right;
    const switcher = document.createElement("div");
    switcher.className = "sc-view-switch";
    switcher.innerHTML = `<button data-view="edit" title="Edit window (⌘1)">Edit</button><button data-view="mix" title="Mix window (⌘2)">Mix</button>`;
    right.appendChild(switcher);

    const title = document.createElement("span");
    title.className = "sc-session-title";
    title.id = "sc-session-title";
    right.appendChild(title);

    for (const [action, name, label] of [
      ["undo", "undo", "Undo"],
      ["window-memory", "clock", "Memory Locations"],
      ["session-setup", "settings", "Session Setup"]
    ] as const) {
      const button = document.createElement("button");
      button.className = "sc-top-icon";
      button.dataset.action = action;
      button.title = label;
      button.innerHTML = icon(name, 14);
      right.appendChild(button);
    }
  }

  private buildTransport(): void {
    const host = document.querySelector<HTMLElement>("#sc-transport")!;
    host.innerHTML = `
      <div class="sc-tr-group sc-modes">
        ${EDIT_MODES.map(
          mode => `<button class="sc-mode-btn" data-mode="${mode.id}">${mode.label}</button>`
        ).join("")}
      </div>
      <div class="sc-tr-group sc-zoom">
        <button class="sc-mini-icon" data-action="zoom-out" title="Zoom out">−</button>
        <span class="sc-zoom-readout" id="sc-zoom-readout">${ZOOM_PRESETS[2]}</span>
        <button class="sc-mini-icon" data-action="zoom-in" title="Zoom in">+</button>
        <button class="sc-mini-icon" data-action="zoom-fit" title="Fit session">${icon("fit", 13)}</button>
        <div class="sc-zoom-presets">
          ${ZOOM_PRESETS.map(
            (_preset, index) =>
              `<button data-zoom-preset="${index}" title="Zoom preset ${index + 1}">${index + 1}</button>`
          ).join("")}
        </div>
      </div>
      <div class="sc-tr-group sc-tools" id="sc-tools">
        ${TOOLS.map(
          tool =>
            `<button class="sc-tool-btn" data-tool="${tool.id}" title="${tool.label} (${tool.key})">${icon(
              tool.icon,
              15
            )}</button>`
        ).join("")}
        <span class="sc-tool-sep"></span>
        <button class="sc-tool-btn" data-action="metronome" title="Metronome">${icon("metronome", 15)}</button>
      </div>
      <div class="sc-counter">
        <div class="sc-led" id="sc-led">
          <span data-transport="bars">1</span><i>|</i><span data-transport="beats">1</span><i>|</i><span data-transport="ticks">000</span>
        </div>
        <div class="sc-counter-meta">
          <span class="sc-counter-field"><em>Start</em><b data-transport="start">1| 1| 000</b></span>
          <span class="sc-counter-field"><em>End</em><b data-transport="end">25| 1| 000</b></span>
          <span class="sc-counter-field"><em>Length</em><b data-transport="length">24| 0| 000</b></span>
        </div>
        <div class="sc-counter-sub"><span>Sub</span><b data-transport="sub">0</b></div>
      </div>
      <div class="sc-tr-group sc-gridnudge">
        <button class="sc-select-btn" data-action="grid-menu"><em id="sc-grid-label">${gridLabel(0.25)}</em> ▾</button>
        <button class="sc-select-btn" data-action="nudge-menu"><em>Nudge</em> <b id="sc-nudge-label">${nudgeLabel(1)}</b> ▾</button>
      </div>
      <div class="sc-transport-buttons">
        <button class="sc-tp-btn" data-action="toggle-loop" id="sc-loop-btn" title="Loop playback (L)">${icon(
          "loop",
          15
        )}</button>
        <button class="sc-tp-btn" data-action="to-start" title="Return to zero">${icon("toStart", 15)}</button>
        <button class="sc-tp-btn" data-action="rewind" title="Rewind">${icon("rewind", 14)}</button>
        <button class="sc-tp-btn sc-play-btn" data-action="play" id="sc-play-btn" title="Play / Stop (Space)">${icon(
          "play",
          17
        )}</button>
        <button class="sc-tp-btn sc-stop-btn" data-action="stop" title="Stop">${icon("stop", 12)}</button>
        <button class="sc-tp-btn sc-rec-btn" data-action="record" id="sc-rec-btn" title="Record">${icon(
          "record",
          13
        )}</button>
        <button class="sc-tp-btn" data-action="fast-forward" title="Fast forward">${icon("fastForward", 14)}</button>
        <button class="sc-tp-btn" data-action="add-marker" title="Add marker">${icon("marker", 14)}</button>
      </div>
      <div class="sc-tr-group sc-tempo">
        <span class="sc-tr-value"><em>Count Off</em><b>2 bars</b></span>
        <span class="sc-tr-value"><em>Meter</em><b data-transport="meter">4/4</b></span>
        <span class="sc-tr-value sc-tr-tempo">${icon("metronome", 12)}<b data-transport="tempo">♩ 104.0000</b></span>
      </div>`;
  }

  private buildStatus(): void {
    this.statusbar = new StatusBar({ className: "sc-statusbar" });
    this.statusbar.appendTo(document.querySelector<HTMLElement>("#sc-status")!);
  }

  private bindGlobal(): void {
    document.addEventListener("click", this.onClick);
    document.addEventListener("change", this.onChange);
    document.addEventListener("input", this.onInput);
    document.addEventListener("keydown", this.onKeyDown);
    document.addEventListener("dblclick", this.onDoubleClick);
    document.addEventListener("pointerdown", this.onPointerDown);
    document.addEventListener("pointermove", this.onPointerMove);
    document.addEventListener("pointerup", this.onPointerUp);
    document.addEventListener("wheel", this.onWheel, { passive: false });
    window.addEventListener("resize", () => this.renderWindows());
  }

  /* ------------------------- rendering ------------------------- */

  private renderAll(): void {
    this.updateTopbar();
    this.updateTransport();
    this.renderWorkspace();
    this.updateStatus();
  }

  private updateTopbar(): void {
    const title = document.querySelector<HTMLElement>("#sc-session-title");
    if (title) title.textContent = `${this.session.name} • — ${this.ui.view === "edit" ? "Edit" : "Mix"}`;
    for (const button of document.querySelectorAll<HTMLElement>(".sc-view-switch button")) {
      button.classList.toggle("is-active", button.dataset.view === this.ui.view);
    }
  }

  private renderWorkspace(): void {
    const main = document.querySelector<HTMLElement>("#sc-main");
    if (!main) return;
    const previous = this.captureScroll();
    if (this.ui.view === "edit") {
      main.className = `sc-main sc-main--edit sc-tool-${this.ui.tool}`;
      main.innerHTML = renderEditView(this.session, this.ui);
      this.paintWaveforms();
    } else {
      main.className = "sc-main sc-main--mix";
      main.innerHTML = renderMixView(this.session, this.ui);
      this.meterNodes.clear();
      for (const element of document.querySelectorAll<HTMLElement>("[data-meter-track]")) {
        this.meterNodes.set(element.dataset.meterTrack ?? "", element);
      }
    }
    this.restoreScroll(previous);
    this.renderDock();
    this.renderWindows();
    this.updatePlayheadDom();
  }

  private captureScroll(): { edit: [number, number]; mix: number; midi: number } {
    const edit = document.querySelector<HTMLElement>("#sc-edit-scroll");
    const mix = document.querySelector<HTMLElement>("#sc-mix-body");
    const midi = document.querySelector<HTMLElement>("#sc-midi-scroll");
    return {
      edit: [edit?.scrollLeft ?? 0, edit?.scrollTop ?? 0],
      mix: mix?.scrollLeft ?? 0,
      midi: midi?.scrollLeft ?? 0
    };
  }

  private restoreScroll(state: { edit: [number, number]; mix: number; midi: number }): void {
    const edit = document.querySelector<HTMLElement>("#sc-edit-scroll");
    if (edit) {
      edit.scrollLeft = state.edit[0];
      edit.scrollTop = state.edit[1];
    }
    const mix = document.querySelector<HTMLElement>("#sc-mix-body");
    if (mix) mix.scrollLeft = state.mix;
    const midi = document.querySelector<HTMLElement>("#sc-midi-scroll");
    if (midi) midi.scrollLeft = state.midi;
  }

  private buildDock(): void {
    const host = document.querySelector<HTMLElement>("#sc-dock-slot");
    if (!host) return;
    this.dock = new DockPanel({
      side: "bottom",
      size: Math.max(200, Math.min(this.dockHeight, Math.round(window.innerHeight * 0.34))),
      minSize: 140,
      maxSize: 520,
      tabs: [
        { id: "midi", label: "MIDI Editor", className: "sc-dock-tab" },
        { id: "memory", label: "Memory Locations", className: "sc-dock-tab" },
        { id: "undo", label: "Undo History", className: "sc-dock-tab" }
      ],
      activeTab: this.ui.bottomTab,
      onTabChange: id => {
        this.ui.bottomTab = id as BottomTab;
        this.renderDock();
      },
      onResize: size => {
        this.dockHeight = size;
      },
      onCollapse: (collapsed, dock) => {
        // 折叠按钮等同于「收起底部面板」：直接从插槽里摘掉，展开走 View 菜单
        this.dockOpen = !collapsed;
        if (collapsed) dock.root.remove();
        this.renderDock();
      }
    });
    this.dock.root.classList.add("sc-dock");
    this.dock.body.id = "sc-dock-body";
    host.append(this.dock.root);
  }

  private renderDock(): void {
    const slot = document.querySelector<HTMLElement>("#sc-dock-slot");
    if (!slot || !this.dock) return;
    if (!this.dockOpen || this.ui.view === "mix") {
      this.dock.root.remove();
      return;
    }
    if (this.dock.isCollapsed()) {
      // 收起后重新打开：先展开，onCollapse 会回到这里继续挂载与渲染
      this.dock.setCollapsed(false);
      return;
    }
    if (this.dock.root.parentElement !== slot) slot.append(this.dock.root);
    this.dock.extra.textContent = `Session: ${this.session.name}`;
    if (this.dock.getActiveTab() !== this.ui.bottomTab) {
      // 会在 onTabChange 里回到这里，内容由下一轮渲染写入
      this.dock.setActiveTab(this.ui.bottomTab);
      return;
    }
    this.dock.setContent(bottomDockHtml(this.session, this.ui, this.undoEntries, this.undoIndex));
  }

  private renderWindows(): void {
    const layer = document.querySelector<HTMLElement>("#sc-windows");
    if (!layer) return;
    const contents = this.windowContents();
    layer.innerHTML = renderWindows(contents);
    const eqCanvas = document.querySelector<HTMLCanvasElement>("#sc-eq-canvas");
    if (eqCanvas) {
      const track = trackById(this.session, this.eqTrackId) ?? this.session.tracks[0];
      drawEqCurve(eqCanvas, this.eqState, `${track.name} · ${this.eqPluginName}`);
    }
    const rendererCanvas = document.querySelector<HTMLCanvasElement>("#sc-renderer-canvas");
    if (rendererCanvas) drawRenderer(rendererCanvas, this.pucks);
    for (const element of layer.querySelectorAll<HTMLElement>(".sc-window")) {
      const key = element.dataset.window as WindowKey | undefined;
      const state = key ? this.ui.windows[key] : undefined;
      if (!key || !state) continue;
      const rect = element.getBoundingClientRect();
      const maxX = Math.max(8, window.innerWidth - rect.width - 8);
      const maxY = Math.max(36, window.innerHeight - 40);
      if (state.x > maxX) state.x = maxX;
      if (state.y > maxY) state.y = maxY;
      element.style.left = `${state.x}px`;
      element.style.top = `${state.y}px`;
    }
    this.updateTimeUi();
  }

  private windowContents(): WindowContent[] {
    const eqTrack = trackById(this.session, this.eqTrackId) ?? this.session.tracks[0];
    return [
      {
        key: "memory",
        title: WINDOW_DEFAULTS.memory.title,
        body: memoryWindowBody(this.session),
        state: this.ui.windows.memory,
        className: "sc-window--memory"
      },
      {
        key: "bigcounter",
        title: WINDOW_DEFAULTS.bigcounter.title,
        body: bigCounterBody(),
        state: this.ui.windows.bigcounter,
        className: "sc-window--counter"
      },
      {
        key: "eq",
        title: `${eqTrack.name} · a · ${this.eqPluginName}`,
        body: eqWindowBody(this.eqState),
        state: this.ui.windows.eq,
        className: "sc-window--eq"
      },
      {
        key: "renderer",
        title: WINDOW_DEFAULTS.renderer.title,
        body: rendererWindowBody(this.pucks),
        state: this.ui.windows.renderer,
        className: "sc-window--renderer"
      },
      {
        key: "setup",
        title: WINDOW_DEFAULTS.setup.title,
        body: sessionSetupBody(this.session),
        state: this.ui.windows.setup,
        className: "sc-window--setup"
      }
    ];
  }

  private paintWaveforms(): void {
    for (const canvas of document.querySelectorAll<HTMLCanvasElement>(".sc-clip-wave")) {
      const clipId = canvas.dataset.waveClip;
      if (!clipId) continue;
      const clip = clipById(this.session, clipId);
      const track = trackOfClip(this.session, clipId);
      if (!clip || !track) continue;
      const width = canvas.width;
      const height = canvas.height;
      const peaks = clipPeaks(clip, track.role, width, this.session.tempo);
      const ctx = canvas.getContext("2d");
      if (!ctx) continue;
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = "rgba(255,255,255,0.06)";
      ctx.fillRect(0, 0, width, height);
      const center = height / 2;
      ctx.strokeStyle = "rgba(245,245,245,0.82)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x < width; x += 1) {
        const amplitude = Math.max(0.02, peaks[x] ?? 0) * (center - 1);
        ctx.moveTo(x + 0.5, center - amplitude);
        ctx.lineTo(x + 0.5, center + amplitude);
      }
      ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,0.18)";
      ctx.beginPath();
      ctx.moveTo(0, center + 0.5);
      ctx.lineTo(width, center + 0.5);
      ctx.stroke();
    }
  }

  private updatePlayheadDom(): void {
    const beat = this.ui.playhead;
    const playhead = document.querySelector<HTMLElement>("#sc-playhead");
    if (playhead) playhead.style.left = `${HEAD_WIDTH + beat * this.ui.zoom}px`;
    const cursor = document.querySelector<HTMLElement>("#sc-ruler-playhead");
    if (cursor) cursor.style.left = `${beat * this.ui.zoom}px`;
    const active = midiClipOf(this.session, this.ui);
    const midiPlayhead = document.querySelector<HTMLElement>("#sc-midi-playhead");
    if (midiPlayhead && active) {
      const offset = (beat - active.clip.start) * this.ui.midiZoom;
      midiPlayhead.style.left = `${clamp(offset, 0, active.clip.length * this.ui.midiZoom)}px`;
      midiPlayhead.style.display = offset >= 0 && offset <= active.clip.length * this.ui.midiZoom ? "block" : "none";
    }
  }

  private updateStatus(): void {
    const tracks = this.session.tracks.length;
    this.statusbar.setLeft(
      `${this.session.name} • ${this.session.sampleRate} Hz • ${this.session.bitDepth}-bit • ${tracks} tracks`
    );
    const tool = TOOLS.find(item => item.id === this.ui.tool)?.label ?? "Selector";
    const mode = this.ui.editMode.toUpperCase();
    const engineState = this.playing ? (this.recording ? "Recording" : "Playing") : "Stopped";
    this.statusbar.setRight([
      `${tool} tool · ${mode}`,
      `${engineState} · 48 kHz · 24-bit`,
      this.ui.follow ? "Follow playhead" : "Follow off"
    ]);
  }

  private updateTransport(): void {
    const duration = sessionDuration(this.session);
    const setText = (name: string, value: string) => {
      for (const element of document.querySelectorAll<HTMLElement>(`[data-transport="${name}"]`)) {
        element.textContent = value;
      }
    };
    setText("start", "1| 1| 000");
    setText("end", barsBeatsTicks(duration));
    setText("length", `${this.session.bars}| 0| 000`);
    setText("meter", `${this.session.meterNum}/${this.session.meterDen}`);
    setText("tempo", `♩ ${this.session.tempo.toFixed(4)}`);
    setText("grid", gridLabel(this.ui.grid));
    const gridReadout = document.querySelector<HTMLElement>("#sc-grid-label");
    if (gridReadout) gridReadout.textContent = gridLabel(this.ui.grid);
    const nudge = document.querySelector<HTMLElement>("#sc-nudge-label");
    if (nudge) nudge.textContent = nudgeLabel(this.ui.nudge);
    const zoomReadout = document.querySelector<HTMLElement>("#sc-zoom-readout");
    if (zoomReadout) zoomReadout.textContent = String(this.ui.zoom);
    for (const button of document.querySelectorAll<HTMLElement>("[data-mode]")) {
      button.classList.toggle("is-active", button.dataset.mode === this.ui.editMode);
    }
    for (const button of document.querySelectorAll<HTMLElement>("[data-tool]")) {
      button.classList.toggle("is-active", button.dataset.tool === this.ui.tool);
    }
    for (const button of document.querySelectorAll<HTMLElement>("[data-zoom-preset]")) {
      button.classList.toggle(
        "is-active",
        ZOOM_PRESETS[Number(button.dataset.zoomPreset)] === this.ui.zoom
      );
    }
    const loopButton = document.querySelector<HTMLElement>("#sc-loop-btn");
    loopButton?.classList.toggle("is-on", this.ui.loop.on);
    const recordButton = document.querySelector<HTMLElement>("#sc-rec-btn");
    recordButton?.classList.toggle("is-recording", this.recording);
    const playButton = document.querySelector<HTMLElement>("#sc-play-btn");
    if (playButton) {
      playButton.innerHTML = this.playing && !this.recording ? icon("pause", 16) : icon("play", 17);
      playButton.classList.toggle("is-playing", this.playing);
    }
    this.updateTimeUi();
  }

  private updateTimeUi(): void {
    const beat = this.ui.playhead;
    const bar = Math.floor(beat / BEATS_PER_BAR) + 1;
    const beatInBar = Math.floor(beat % BEATS_PER_BAR) + 1;
    const tick = Math.floor((beat % 1) * TICKS_PER_BEAT) % TICKS_PER_BEAT;
    for (const element of document.querySelectorAll<HTMLElement>('[data-transport="bars"]')) {
      element.textContent = String(bar);
    }
    for (const element of document.querySelectorAll<HTMLElement>('[data-transport="beats"]')) {
      element.textContent = String(beatInBar);
    }
    for (const element of document.querySelectorAll<HTMLElement>('[data-transport="ticks"]')) {
      element.textContent = pad2(tick).padStart(3, "0");
    }
    const seconds = beatToSec(beat, this.session.tempo);
    const sub = Math.round(seconds * this.session.sampleRate);
    for (const element of document.querySelectorAll<HTMLElement>('[data-transport="sub"]')) {
      element.textContent = String(sub);
    }
    for (const element of document.querySelectorAll<HTMLElement>('[data-counter="bars"]')) {
      element.textContent = String(bar);
    }
    for (const element of document.querySelectorAll<HTMLElement>('[data-counter="beats"]')) {
      element.textContent = String(beatInBar);
    }
    for (const element of document.querySelectorAll<HTMLElement>('[data-counter="ticks"]')) {
      element.textContent = pad2(tick).padStart(3, "0");
    }
    for (const element of document.querySelectorAll<HTMLElement>('[data-counter="minsecs"]')) {
      element.textContent = minSecsFine(seconds);
    }
    for (const element of document.querySelectorAll<HTMLElement>('[data-counter="tempo"]')) {
      element.textContent = `♩ ${this.session.tempo.toFixed(0)}`;
    }
  }

  /* ------------------------- transport ------------------------- */

  private frame = () => {
    if (this.playing) {
      const elapsedSeconds = (performance.now() - this.playStartedAt) / 1000;
      const duration = sessionDuration(this.session);
      let beat = this.playStartBeat + elapsedSeconds * (this.session.tempo / 60);
      if (this.ui.loop.on) {
        const { start, end } = this.ui.loop;
        const span = Math.max(0.05, end - start);
        if (beat >= end) beat = start + ((beat - start) % span);
      }
      if (!this.ui.loop.on && beat >= duration - 0.001) {
        this.engine.stop();
        this.playing = false;
        this.recording = false;
        this.ui.playhead = duration;
        this.updateTransport();
        this.updateMeters(true);
        this.renderDock();
      } else {
        this.ui.playhead = clamp(beat, 0, duration);
        this.updateTimeUi();
        this.updatePlayheadDom();
        this.followPlayhead();
        this.frameCounter += 1;
        if (this.frameCounter % 4 === 0) this.syncEngineMix();
        this.updateMeters(false);
      }
    }
    requestAnimationFrame(this.frame);
  };

  private followPlayhead(): void {
    if (!this.ui.follow || this.ui.view !== "edit") return;
    const scroller = document.querySelector<HTMLElement>("#sc-edit-scroll");
    if (!scroller) return;
    const x = this.ui.playhead * this.ui.zoom;
    const view = scroller.clientWidth;
    if (x > scroller.scrollLeft + view - 160) scroller.scrollLeft = x - view + 260;
    if (x < scroller.scrollLeft + 40) scroller.scrollLeft = Math.max(0, x - HEAD_WIDTH);
  }

  private async togglePlay(): Promise<void> {
    if (this.playing) {
      this.pause();
      return;
    }
    await this.play();
  }

  private async play(): Promise<void> {
    const duration = sessionDuration(this.session);
    if (this.ui.playhead >= duration - 0.01) this.ui.playhead = this.ui.loop.on ? this.ui.loop.start : 0;
    this.syncEngineMix();
    const loopRange = this.ui.loop.on
      ? ([beatToSec(this.ui.loop.start, this.session.tempo), beatToSec(this.ui.loop.end, this.session.tempo)] as [
          number,
          number
        ])
      : null;
    this.toast(this.recording ? "Recording…" : "Playing");
    // The transport is driven by the wall clock, so it must run even when the
    // browser refuses to open an audio device (headless CI, silent machines).
    this.playing = true;
    this.playStartedAt = performance.now();
    this.playStartBeat = this.ui.playhead;
    this.frameCounter = 0;
    this.updateTransport();
    this.updateStatus();
    void this.engine
      .play(this.session, beatToSec(this.ui.playhead, this.session.tempo), loopRange)
      .catch(() => undefined);
  }

  private pause(): void {
    this.engine.stop();
    this.playing = false;
    this.recording = false;
    this.updateTransport();
    this.updateStatus();
    this.updateMeters(true);
  }

  private async record(): Promise<void> {
    if (this.recording) {
      this.pause();
      return;
    }
    const armed = this.session.tracks.filter(track => track.armed);
    if (!armed.length) {
      this.session.tracks[0].armed = true;
      this.renderWorkspace();
    }
    this.recording = true;
    if (!this.playing) await this.play();
    this.updateTransport();
    this.toast("Recording · punch-in armed");
  }

  private async locate(beat: number, resume = true): Promise<void> {
    const wasPlaying = this.playing;
    if (wasPlaying) this.pause();
    this.ui.playhead = clamp(beat, 0, sessionDuration(this.session));
    this.updateTimeUi();
    this.updatePlayheadDom();
    this.updateMidiPlayheadScroll();
    if (wasPlaying && resume) await this.play();
  }

  private updateMidiPlayheadScroll(): void {
    const active = midiClipOf(this.session, this.ui);
    const scroller = document.querySelector<HTMLElement>("#sc-midi-scroll");
    if (!active || !scroller) return;
    const x = (this.ui.playhead - active.clip.start) * this.ui.midiZoom;
    if (x < scroller.scrollLeft || x > scroller.scrollLeft + scroller.clientWidth - 80) {
      scroller.scrollLeft = Math.max(0, x - scroller.clientWidth / 2);
    }
  }

  private syncEngineMix(): void {
    const gains = new Map<string, number>();
    for (const track of this.session.tracks) gains.set(track.id, this.effectiveGain(track));
    this.engine.updateMix(this.session, gains);
  }

  private effectiveGain(track: Track): number {
    const anySolo = this.session.tracks.some(item => item.solo);
    if (track.mute || (anySolo && !track.solo)) return 0;
    if (
      track.automation.parameter === "volume" &&
      track.automation.points.length &&
      this.ui.automationMode !== "off"
    ) {
      const automated = automationValueAt(track, this.ui.playhead);
      if (automated !== null) return dbToGain(automated);
    }
    return dbToGain(track.volumeDb);
  }

  private updateMeters(reset: boolean): void {
    if (this.ui.view !== "mix") return;
    const beat = this.ui.playhead;
    const anySolo = this.session.tracks.some(track => track.solo);
    let masterAmplitude = 0;
    for (const track of this.session.tracks) {
      if (track.role === "master") continue;
      const amplitude = trackAmplitude(this.session, track, beat);
      const gain = track.mute || (anySolo && !track.solo) ? 0 : this.effectiveGain(track);
      let level = reset ? 0 : amplitudeToMeter(amplitude, gain);
      const previous = this.meterLevels.get(track.id) ?? 0;
      level = Math.max(level, previous * 0.88);
      if (level < 0.004) level = 0;
      this.meterLevels.set(track.id, level);
      this.applyMeter(track.id, level);
      masterAmplitude += amplitude * gain;
    }
    const master = this.session.tracks.find(track => track.role === "master");
    const masterGain = dbToGain(master?.volumeDb ?? 0);
    let masterLevel = reset ? 0 : amplitudeToMeter(masterAmplitude, masterGain);
    const previousMaster = this.meterLevels.get("master") ?? 0;
    masterLevel = Math.max(masterLevel, previousMaster * 0.9);
    if (masterLevel < 0.004) masterLevel = 0;
    this.meterLevels.set("master", masterLevel);
    this.applyMeter("master", masterLevel);
  }

  private applyMeter(trackId: string, level: number): void {
    const element = this.meterNodes.get(trackId);
    if (!element) return;
    element.style.setProperty("--level", level.toFixed(3));
    element.classList.toggle("is-hot", level > 0.93);
  }

  /* ------------------------- menus ------------------------- */

  private openMenuFor(name: string, anchor: HTMLElement): void {
    if (anchor.classList.contains("is-open")) {
      this.closeMenus();
      return;
    }
    this.closeMenus();
    anchor.classList.add("is-open");
    const rect = anchor.getBoundingClientRect();
    this.openMenuAt(rect.left, rect.bottom + 2, this.buildMenu(name));
  }

  private buildMenu(name: string): MenuItem[] {
    const selectedTrack = trackById(this.session, this.ui.selectedTrack);
    const hasClip = Boolean(this.ui.selectedClip);
    const undoLabel = this.undoIndex > 0 ? this.undoEntries[this.undoIndex]?.label : "";
    const items: MenuItem[] = [];
    switch (name) {
      case "File":
        items.push(
          { label: "New Session", shortcut: "⌘N", action: () => this.newSession() },
          { label: "Open Session…", shortcut: "⌘O", action: () => this.openInput.click() },
          { label: "Save Session", shortcut: "⌘S", action: () => this.saveSession() },
          { label: "", divider: true },
          { label: "Import Audio…", disabled: true },
          { label: "Import MIDI…", disabled: true },
          { label: "", divider: true },
          { label: "Bounce Mix…", shortcut: "⌘B", action: () => this.bounce() },
          { label: "Export MIDI…", disabled: true }
        );
        break;
      case "Edit":
        items.push(
          {
            label: undoLabel ? `Undo ${undoLabel}` : "Undo",
            shortcut: "⌘Z",
            disabled: this.undoIndex <= 0,
            action: () => this.undo()
          },
          {
            label: "Redo",
            shortcut: "⇧⌘Z",
            disabled: this.undoIndex >= this.undoEntries.length - 1,
            action: () => this.redo()
          },
          { label: "", divider: true },
          { label: "Cut", shortcut: "⌘X", disabled: !hasClip, action: () => this.cutClip() },
          { label: "Copy", shortcut: "⌘C", disabled: !hasClip, action: () => this.copyClip() },
          { label: "Paste", shortcut: "⌘V", disabled: !this.clipboard, action: () => this.pasteClip() },
          { label: "Clear", shortcut: "⌫", disabled: !hasClip, action: () => this.deleteSelected() },
          { label: "", divider: true },
          { label: "Separate Clip at Playhead", shortcut: "⌘E", action: () => this.separateAtPlayhead() },
          { label: "Heal Separation", disabled: true },
          { label: "Duplicate", shortcut: "⌘D", disabled: !hasClip, action: () => this.duplicateSelected() },
          { label: "Repeat…", disabled: true }
        );
        break;
      case "View":
        items.push(
          { label: "Edit Window", checked: this.ui.view === "edit", action: () => this.setView("edit") },
          { label: "Mix Window", checked: this.ui.view === "mix", action: () => this.setView("mix") },
          { label: "", divider: true },
          { label: "Memory Locations", action: () => this.openWindow("memory") },
          { label: "Big Counter", action: () => this.openWindow("bigcounter") },
          { label: "Renderer", action: () => this.openWindow("renderer") },
          { label: "Undo History", action: () => this.setBottomTab("undo") },
          { label: "MIDI Editor", action: () => this.setBottomTab("midi") },
          { label: "", divider: true },
          { label: "Rulers", checked: true },
          {
            label: this.ui.follow ? "Follow Playhead" : "Follow Playhead",
            checked: this.ui.follow,
            action: () => {
              this.ui.follow = !this.ui.follow;
              this.updateStatus();
            }
          },
          { label: "Zoom to Fit", action: () => this.zoomFit() }
        );
        break;
      case "Track":
        items.push(
          { label: "New Audio Track", action: () => this.addTrack() },
          { label: "Duplicate Track", action: () => this.duplicateTrack() },
          { label: "Delete Track", disabled: !selectedTrack || selectedTrack.role === "master", action: () => this.deleteTrack() },
          { label: "", divider: true },
          {
            label: "Mute",
            checked: selectedTrack?.mute,
            disabled: !selectedTrack,
            action: () => selectedTrack && this.toggleTrackFlag(selectedTrack, "mute")
          },
          {
            label: "Solo",
            checked: selectedTrack?.solo,
            disabled: !selectedTrack,
            action: () => selectedTrack && this.toggleTrackFlag(selectedTrack, "solo")
          },
          { label: "Clear All Solos", action: () => this.clearSolos() },
          { label: "", divider: true },
          { label: "Rename Track…", action: () => this.renameTrack() },
          {
            label: "Show Automation",
            checked: selectedTrack?.automation.open,
            disabled: !selectedTrack,
            action: () => selectedTrack && this.toggleAutomation(selectedTrack)
          }
        );
        break;
      case "Clip":
        items.push(
          { label: "Rename Clip…", disabled: !hasClip, action: () => this.renameClip() },
          { label: "Separate at Playhead", shortcut: "⌘E", action: () => this.separateAtPlayhead() },
          { label: "Duplicate", shortcut: "⌘D", disabled: !hasClip, action: () => this.duplicateSelected() },
          { label: "", divider: true },
          { label: "Loop Clip…", disabled: true },
          { label: "Create Fade…", disabled: true },
          { label: "Delete", disabled: !hasClip, action: () => this.deleteSelected() }
        );
        break;
      case "Event":
        items.push(
          { label: "Add Marker", action: () => this.addMarker() },
          { label: "Tempo Operations…", action: () => this.openWindow("setup") },
          { label: "", divider: true },
          { label: "Quantize…", action: () => this.quantizeNotes() },
          { label: "Transpose…", action: () => this.transposeNotes(12) },
          { label: "Identify Beat…", disabled: true }
        );
        break;
      case "AudioSuite":
        items.push(
          { label: "EQ 7-Band…", action: () => this.openPlugin("EQ 7-Band") },
          { label: "Compressor…", action: () => this.openPlugin("Compressor") },
          { label: "D-Verb…", action: () => this.openPlugin("D-Verb") },
          { label: "Chorus…", action: () => this.openPlugin("Chorus") },
          { label: "Pitch Shift…", disabled: true }
        );
        break;
      case "Options":
        items.push(
          {
            label: "Loop Playback",
            checked: this.ui.loop.on,
            shortcut: "L",
            action: () => this.toggleLoop()
          },
          {
            label: "Follow Playhead",
            checked: this.ui.follow,
            action: () => {
              this.ui.follow = !this.ui.follow;
              this.updateStatus();
            }
          },
          { label: "Aux I/O…", disabled: true },
          { label: "Pre-roll", disabled: true },
          { label: "", divider: true },
          {
            label: "Automation",
            checked: this.ui.automationMode !== "off",
            action: () => this.setAutomationMode(this.ui.automationMode === "off" ? "read" : "off")
          }
        );
        break;
      case "Setup":
        items.push(
          { label: "Session Setup…", action: () => this.openWindow("setup") },
          { label: "Playback Engine…", disabled: true },
          { label: "Peripherals…", disabled: true },
          { label: "MIDI Studio…", disabled: true }
        );
        break;
      case "Window":
        items.push(
          { label: "Edit", checked: this.ui.view === "edit", action: () => this.setView("edit") },
          { label: "Mix", checked: this.ui.view === "mix", action: () => this.setView("mix") },
          { label: "", divider: true },
          {
            label: "MIDI Editor",
            checked: this.dockOpen && this.ui.bottomTab === "midi",
            action: () => this.setBottomTab("midi")
          },
          {
            label: "Memory Locations",
            action: () => this.openWindow("memory")
          },
          { label: "Undo History", action: () => this.setBottomTab("undo") },
          { label: "Big Counter", action: () => this.openWindow("bigcounter") },
          { label: "Renderer", action: () => this.openWindow("renderer") },
          { label: "Session Setup", action: () => this.openWindow("setup") },
          { label: "", divider: true },
          { label: "Close All Floating Windows", action: () => this.closeAllWindows() }
        );
        break;
      default:
        break;
    }
    return items;
  }

  private menu: PopupMenu | null = null;

  private openMenuAt(x: number, y: number, items: MenuItem[]): void {
    this.closeMenus();
    const popupItems: PopupMenuItem[] = items.map(item => ({
      label: item.label,
      shortcut: item.shortcut,
      checked: item.checked,
      disabled: item.disabled,
      separator: item.divider,
      action: item.action
    }));
    const popup = new PopupMenu(popupItems, { className: "sc-popup-menu", minWidth: 226, placement: "bottom-start" });
    popup.on("close", () => {
      if (this.menu !== popup) return;
      this.menu = null;
      document.querySelectorAll(".sc-menu-btn.is-open").forEach(button => button.classList.remove("is-open"));
    });
    popup.open({ x, y });
    this.menu = popup;
  }

  private closeMenus(): void {
    this.menu?.close();
    this.menu = null;
    document.querySelectorAll(".sc-menu-btn.is-open").forEach(button => button.classList.remove("is-open"));
  }

  /* ------------------------- actions ------------------------- */

  private setView(view: "edit" | "mix"): void {
    if (this.ui.view === view) return;
    this.ui.view = view;
    this.updateTopbar();
    this.renderWorkspace();
    this.updateStatus();
    if (view === "mix") this.updateMeters(false);
  }

  private setTool(tool: Tool): void {
    this.ui.tool = tool;
    const main = document.querySelector<HTMLElement>("#sc-main");
    if (main) main.className = `sc-main sc-main--${this.ui.view} sc-tool-${tool}`;
    for (const button of document.querySelectorAll<HTMLElement>("[data-tool]")) {
      button.classList.toggle("is-active", button.dataset.tool === tool);
    }
    this.updateStatus();
  }

  private setEditMode(mode: UiState["editMode"]): void {
    this.ui.editMode = mode;
    for (const button of document.querySelectorAll<HTMLElement>("[data-mode]")) {
      button.classList.toggle("is-active", button.dataset.mode === mode);
    }
    this.updateStatus();
  }

  private setBottomTab(tab: BottomTab): void {
    const same = this.ui.bottomTab === tab && this.dockOpen && this.ui.view !== "mix";
    this.ui.bottomTab = tab;
    this.dockOpen = true;
    if (this.ui.view === "mix") this.setView("edit");
    if (!same) this.renderDock();
    this.updateTransport();
  }

  private setAutomationMode(mode: UiState["automationMode"]): void {
    this.ui.automationMode = mode;
    this.syncEngineMix();
    this.renderWorkspace();
    this.toast(`Automation mode: ${mode}`);
  }

  private zoomBy(factor: number): void {
    this.ui.zoom = clamp(Math.round(this.ui.zoom * factor), 8, 160);
    this.renderWorkspace();
    this.updateTransport();
  }

  private zoomFit(): void {
    const width = document.querySelector<HTMLElement>("#sc-main")?.clientWidth ?? 1200;
    const duration = sessionDuration(this.session);
    this.ui.zoom = clamp((width - HEAD_WIDTH - 420) / duration, 8, 120);
    this.renderWorkspace();
    this.updateTransport();
  }

  private setZoomPreset(index: number): void {
    this.ui.zoom = ZOOM_PRESETS[index] ?? this.ui.zoom;
    this.renderWorkspace();
    this.updateTransport();
  }

  private toggleLoop(): void {
    const wasPlaying = this.playing;
    this.ui.loop.on = !this.ui.loop.on;
    if (this.ui.loop.on) {
      const selected = this.ui.selectedClip ? clipById(this.session, this.ui.selectedClip) : null;
      if (selected) {
        this.ui.loop.start = selected.start;
        this.ui.loop.end = selected.start + selected.length;
      }
    }
    this.renderWorkspace();
    this.updateTransport();
    this.toast(this.ui.loop.on ? "Loop playback on" : "Loop playback off");
    if (wasPlaying) {
      this.pause();
      void this.play();
    }
  }

  private onClick = (event: MouseEvent) => {
    const target = event.target as HTMLElement;
    if (!target.closest(".sc-menu") && !target.closest("[data-menu]")) this.closeMenus();
    if (target.closest("input, select, textarea")) return;

    const menuButton = target.closest<HTMLElement>("[data-menu]");
    if (menuButton) {
      this.openMenuFor(menuButton.dataset.menu ?? "", menuButton);
      return;
    }
    const viewButton = target.closest<HTMLElement>("[data-view]");
    if (viewButton) {
      this.setView(viewButton.dataset.view === "mix" ? "mix" : "edit");
      return;
    }
    const modeButton = target.closest<HTMLElement>("[data-mode]");
    if (modeButton?.dataset.mode) {
      this.setEditMode(modeButton.dataset.mode as UiState["editMode"]);
      return;
    }
    const toolButton = target.closest<HTMLElement>("[data-tool]");
    if (toolButton?.dataset.tool) {
      this.setTool(toolButton.dataset.tool as Tool);
      return;
    }
    const tab = target.closest<HTMLElement>("[data-tab]");
    if (tab?.dataset.tab) {
      this.setBottomTab(tab.dataset.tab as BottomTab);
      return;
    }
    const zoomPreset = target.closest<HTMLElement>("[data-zoom-preset]");
    if (zoomPreset) {
      this.setZoomPreset(Number(zoomPreset.dataset.zoomPreset));
      return;
    }
    const eqToggle = target.closest<HTMLElement>("[data-eq-toggle]");
    if (eqToggle?.dataset.eqToggle) {
      const parameter = this.eqState.find(item => item.id === eqToggle.dataset.eqToggle);
      if (parameter) {
        parameter.value = parameter.value > 0.5 ? 0 : 1;
        this.updateEqReadouts();
      }
      return;
    }
    const action = target.closest<HTMLElement>("[data-action]");
    if (action?.dataset.action) {
      this.runAction(action.dataset.action, action);
    }
  };

  private runAction(action: string, anchor: HTMLElement): void {
    switch (action) {
      case "undo":
        this.undo();
        break;
      case "window-memory":
        this.openWindow("memory");
        break;
      case "session-setup":
        this.openWindow("setup");
        break;
      case "play":
        void this.togglePlay();
        break;
      case "stop":
        this.pause();
        break;
      case "record":
        void this.record();
        break;
      case "to-start":
        void this.locate(0);
        break;
      case "to-end":
        void this.locate(sessionDuration(this.session));
        break;
      case "rewind":
        void this.locate(this.ui.playhead - 4);
        break;
      case "fast-forward":
        void this.locate(this.ui.playhead + 4);
        break;
      case "toggle-loop":
        this.toggleLoop();
        break;
      case "metronome":
        this.toast("Metronome click on");
        break;
      case "add-marker":
        this.addMarker();
        break;
      case "zoom-in":
        this.zoomBy(1.25);
        break;
      case "zoom-out":
        this.zoomBy(0.8);
        break;
      case "zoom-fit":
        this.zoomFit();
        break;
      case "grid-menu":
        this.openMenuAt(
          anchor.getBoundingClientRect().left,
          anchor.getBoundingClientRect().bottom + 2,
          [1, 0.5, 0.25, 0.125].map(grid => ({
            label: gridLabel(grid),
            checked: this.ui.grid === grid,
            action: () => {
              this.ui.grid = grid;
              this.renderWorkspace();
              this.toast(`Grid: ${gridLabel(grid)}`);
            }
          }))
        );
        break;
      case "nudge-menu":
        this.openMenuAt(
          anchor.getBoundingClientRect().left,
          anchor.getBoundingClientRect().bottom + 2,
          [0.1, 0.5, 1, 2].map(nudge => ({
            label: nudgeLabel(nudge),
            checked: this.ui.nudge === nudge,
            action: () => {
              this.ui.nudge = nudge;
              this.updateTransport();
            }
          }))
        );
        break;
      case "mixer-menu":
        this.openMenuAt(
          anchor.getBoundingClientRect().left,
          anchor.getBoundingClientRect().bottom + 2,
          [
            { label: "Edit Window", action: () => this.setView("edit") },
            { label: "Mix Window", checked: true, action: () => this.setView("mix") },
            { label: "Clear All Solos", action: () => this.clearSolos() },
            { label: "Clear All Mutes", action: () => this.clearMutes() }
          ]
        );
        break;
      case "close-window":
        this.closeWindow(anchor.dataset.windowId as WindowKey);
        break;
      case "select-track": {
        const trackId = anchor.dataset.trackId;
        if (!trackId) break;
        this.ui.selectedTrack = trackId;
        this.renderWorkspace();
        break;
      }
      case "select-group":
        this.toast(`Group: ${anchor.dataset.group ?? "ALL"}`);
        break;
      case "select-clip": {
        const clipId = anchor.dataset.clipId;
        if (!clipId) break;
        this.selectClip(clipId, true);
        break;
      }
      case "go-to":
        void this.locate(Number(anchor.dataset.beat ?? 0));
        break;
      case "goto-marker":
      case "goto-memory": {
        const beat = Number(anchor.dataset.beat ?? 0);
        void this.locate(beat);
        break;
      }
      case "memory-add": {
        const number = Math.max(0, ...this.session.memoryLocations.map(item => item.number)) + 1;
        this.session.memoryLocations.push({
          id: uid("ml"),
          number,
          name: `Memory ${number}`,
          start: this.ui.playhead,
          end: Math.min(sessionDuration(this.session), this.ui.playhead + 8)
        });
        this.commit("Add memory location");
        this.renderWorkspace();
        break;
      }
      case "memory-remove": {
        const id = anchor.dataset.memoryId;
        this.session.memoryLocations = this.session.memoryLocations.filter(item => item.id !== id);
        this.commit("Delete memory location");
        this.renderWorkspace();
        break;
      }
      case "undo-jump":
        this.jumpUndo(Number(anchor.dataset.index ?? 0));
        break;
      case "toggle-arm":
      case "toggle-solo":
      case "toggle-mute": {
        const track = trackById(this.session, anchor.dataset.trackId ?? "");
        if (!track) break;
        const flag = action === "toggle-arm" ? "armed" : action === "toggle-solo" ? "solo" : "mute";
        this.toggleTrackFlag(track, flag);
        break;
      }
      case "track-menu": {
        const track = trackById(this.session, anchor.dataset.trackId ?? "");
        if (!track) break;
        this.ui.selectedTrack = track.id;
        const rect = anchor.getBoundingClientRect();
        this.openMenuAt(rect.left, rect.bottom + 2, [
          { label: "Rename Track…", action: () => this.renameTrack() },
          { label: "Duplicate Track", action: () => this.duplicateTrack() },
          {
            label: "Delete Track",
            disabled: track.role === "master",
            action: () => this.deleteTrack()
          },
          { label: "", divider: true },
          { label: "Mute", checked: track.mute, action: () => this.toggleTrackFlag(track, "mute") },
          { label: "Solo", checked: track.solo, action: () => this.toggleTrackFlag(track, "solo") },
          {
            label: "Show Automation",
            checked: track.automation.open,
            action: () => this.toggleAutomation(track)
          },
          { label: "", divider: true },
          { label: "Open EQ 7-Band", action: () => this.openPlugin("EQ 7-Band", track.id) }
        ]);
        break;
      }
      case "track-automation": {
        const track = trackById(this.session, anchor.dataset.trackId ?? "");
        if (track) this.toggleAutomation(track);
        break;
      }
      case "track-input":
      case "io-input":
      case "io-output": {
        const track = trackById(this.session, anchor.dataset.trackId ?? "");
        if (!track) break;
        const field = action === "io-output" ? "output" : "input";
        const options =
          field === "input" ? ["In 1", "In 1-2", "Bus 1-2", "All"] : ["Out 1-2", "Out 1-2 + Verb", "Bus 1-2", "None"];
        const rect = anchor.getBoundingClientRect();
        this.openMenuAt(
          rect.left,
          rect.bottom + 2,
          options.map(option => ({
            label: option,
            checked: track[field] === option,
            action: () => {
              track[field] = option;
              this.commit(`Set ${field}`);
              this.renderWorkspace();
            }
          }))
        );
        break;
      }
      case "track-view": {
        const track = trackById(this.session, anchor.dataset.trackId ?? "");
        if (!track) break;
        const rect = anchor.getBoundingClientRect();
        const options = track.kind === "instrument" ? ["notes", "velocity", "blocks"] : ["waveform", "volume", "pan"];
        this.openMenuAt(
          rect.left,
          rect.bottom + 2,
          options.map(option => ({
            label: option,
            action: () => this.toast(`Track view: ${option}`)
          }))
        );
        break;
      }
      case "strip-group": {
        const track = trackById(this.session, anchor.dataset.trackId ?? "");
        if (!track) break;
        const groups = Array.from(new Set(this.session.tracks.map(item => item.group)));
        const rect = anchor.getBoundingClientRect();
        this.openMenuAt(
          rect.left,
          rect.bottom + 2,
          groups.map(group => ({
            label: group,
            checked: track.group === group,
            action: () => {
              track.group = group;
              this.renderWorkspace();
            }
          }))
        );
        break;
      }
      case "automation-mode": {
        const rect = anchor.getBoundingClientRect();
        this.openMenuAt(
          rect.left,
          rect.bottom + 2,
          ["off", "read", "touch", "latch", "write", "trim"].map(mode => ({
            label: mode,
            checked: this.ui.automationMode === mode,
            action: () => this.setAutomationMode(mode as UiState["automationMode"])
          }))
        );
        break;
      }
      case "insert": {
        const track = trackById(this.session, anchor.dataset.trackId ?? "");
        if (!track) break;
        const index = Number(anchor.dataset.insertIndex ?? 0);
        const name = track.inserts[index];
        if (name) this.openPlugin(name === "EQ7" ? "EQ 7-Band" : name, track.id);
        else {
          const rect = anchor.getBoundingClientRect();
          this.openMenuAt(rect.left, rect.bottom + 2, [
            { label: "EQ 7-Band", action: () => this.insertPlugin(track, "EQ7") },
            { label: "Compressor", action: () => this.insertPlugin(track, "Comp") },
            { label: "D-Verb", action: () => this.insertPlugin(track, "D-Verb") },
            { label: "Chorus", action: () => this.insertPlugin(track, "Chorus") },
            { label: "Saturator", action: () => this.insertPlugin(track, "Satur") }
          ]);
        }
        break;
      }
      case "send": {
        const track = trackById(this.session, anchor.dataset.trackId ?? "");
        if (!track) break;
        const index = Number(anchor.dataset.sendIndex ?? 0);
        const rect = anchor.getBoundingClientRect();
        this.openMenuAt(
          rect.left,
          rect.bottom + 2,
          [0, 0.25, 0.5, 0.75].map(level => ({
            label: level === 0 ? "No send" : `Verb ${Math.round(level * 100)}%`,
            checked: Math.abs((track.sends[index]?.level ?? 0) - level) < 0.01,
            action: () => {
              if (level === 0) track.sends.splice(index, 1);
              else if (track.sends[index]) track.sends[index].level = level;
              else track.sends[index] = { name: "Verb", level };
              this.commit("Set send level");
              this.engine.invalidate();
              this.renderWorkspace();
            }
          }))
        );
        break;
      }
      case "eq-bypass":
        anchor.classList.toggle("is-on");
        this.toast("EQ bypassed");
        break;
      case "session-apply":
        this.applySessionSetup();
        break;
      case "midi-quantize":
        this.quantizeNotes();
        break;
      case "midi-transpose":
        this.transposeNotes(Number(anchor.dataset.delta ?? 12));
        break;
      case "bounce":
        this.bounce();
        break;
      default:
        this.toast(action);
        break;
    }
  }

  private onChange = (event: Event) => {
    const target = event.target as HTMLInputElement | HTMLSelectElement;
    if (target.matches("[data-eq-select]")) {
      const id = target.dataset.eqSelect ?? "";
      const parameter = this.eqState.find(item => item.id === id);
      if (parameter) {
        parameter.value = Number(target.value);
        this.updateEqReadouts();
      }
      return;
    }
    if (target.matches("[data-midi-zoom]")) {
      this.ui.midiZoom = Number(target.value);
      this.renderDock();
      this.updatePlayheadDom();
      return;
    }
  };

  private onInput = (event: Event) => {
    const target = event.target as HTMLInputElement;
    if (target.matches("[data-eq-param]")) {
      const id = target.dataset.eqParam ?? "";
      const parameter = this.eqState.find(item => item.id === id);
      if (!parameter) return;
      parameter.value = Number(target.value);
      const ratio = (parameter.value - parameter.min) / (parameter.max - parameter.min);
      target.style.setProperty("--fill", `${(ratio * 100).toFixed(1)}%`);
      this.updateEqReadouts();
      return;
    }
  };

  private updateEqReadouts(): void {
    for (const parameter of this.eqState) {
      const element = document.querySelector<HTMLElement>(`[data-eq-value="${parameter.id}"]`);
      if (!element) continue;
      if (parameter.kind === "select") {
        element.textContent = parameter.options?.[Math.round(parameter.value)] ?? "";
      } else if (parameter.kind === "toggle") {
        element.textContent = parameter.value > 0.5 ? "On" : "Off";
        const button = document.querySelector<HTMLElement>(`[data-eq-toggle="${parameter.id}"]`);
        button?.classList.toggle("is-on", parameter.value > 0.5);
        if (button) button.textContent = parameter.value > 0.5 ? "✓" : "";
      } else if (parameter.unit === "Hz") {
        element.textContent =
          parameter.value >= 1000
            ? `${(parameter.value / 1000).toFixed(2)} kHz`
            : `${parameter.value.toFixed(1)} Hz`;
      } else if (parameter.unit === "dB") {
        element.textContent = `${parameter.value.toFixed(1)} dB`;
      } else {
        element.textContent = parameter.value.toFixed(2);
      }
    }
    const canvas = document.querySelector<HTMLCanvasElement>("#sc-eq-canvas");
    const track = trackById(this.session, this.eqTrackId) ?? this.session.tracks[0];
    if (canvas) drawEqCurve(canvas, this.eqState, `${track.name} · ${this.eqPluginName}`);
  }

  private onWheel = (event: WheelEvent) => {
    if (!event.ctrlKey && !event.metaKey) return;
    const overEdit = (event.target as HTMLElement).closest(".sc-main--edit");
    if (!overEdit) return;
    event.preventDefault();
    this.zoomBy(event.deltaY < 0 ? 1.12 : 0.89);
  };

  /* ------------------------- keyboard ------------------------- */

  private onKeyDown = (event: KeyboardEvent) => {
    const target = event.target as HTMLElement;
    if (target.closest("input, select, textarea")) {
      if (event.key === "Escape") target.blur();
      return;
    }
    if (event.key === "Escape") {
      this.closeMenus();
      return;
    }
    const key = event.key.toLowerCase();
    const meta = event.metaKey || event.ctrlKey;

    if (event.code === "Space") {
      event.preventDefault();
      void this.togglePlay();
      return;
    }
    if (event.key === "Enter" && !meta) {
      this.pause();
      this.ui.playhead = 0;
      this.updateTimeUi();
      this.updatePlayheadDom();
      return;
    }
    if (meta && key === "z") {
      event.preventDefault();
      if (event.shiftKey) this.redo();
      else this.undo();
      return;
    }
    if (meta && key === "e") {
      event.preventDefault();
      this.separateAtPlayhead();
      return;
    }
    if (meta && key === "d") {
      event.preventDefault();
      this.duplicateSelected();
      return;
    }
    if (meta && key === "c") {
      this.copyClip();
      return;
    }
    if (meta && key === "x") {
      this.cutClip();
      return;
    }
    if (meta && key === "v") {
      this.pasteClip();
      return;
    }
    if (meta && key === "s") {
      event.preventDefault();
      this.saveSession();
      return;
    }
    if (meta && key === "b") {
      event.preventDefault();
      this.bounce();
      return;
    }
    if (meta && key === "o") {
      event.preventDefault();
      this.openInput.click();
      return;
    }
    if (meta && key === "n") {
      event.preventDefault();
      this.newSession();
      return;
    }
    if (meta && key === "m") {
      event.preventDefault();
      this.addMarker();
      return;
    }
    if (key === "delete" || key === "backspace") {
      event.preventDefault();
      this.deleteSelectedNoteOrClip();
      return;
    }
    if (key === "l" && !meta) {
      this.toggleLoop();
      return;
    }
    if (event.key === "F1" || event.key === "F2" || event.key === "F3" || event.key === "F4" || event.key === "F5" || event.key === "F6") {
      event.preventDefault();
      const index = Number(event.key.slice(1)) - 1;
      const tool = TOOLS[index];
      if (tool) this.setTool(tool.id);
      return;
    }
    if (event.altKey && ["1", "2", "3", "4"].includes(key)) {
      event.preventDefault();
      this.setEditMode((["shuffle", "spot", "slip", "grid"] as const)[Number(key) - 1]);
      return;
    }
    if (meta && key === "1") {
      event.preventDefault();
      this.setView("edit");
      return;
    }
    if (meta && key === "2") {
      event.preventDefault();
      this.setView("mix");
    }
  };

  private onDoubleClick = (event: MouseEvent) => {
    const target = event.target as HTMLElement;
    const fader = target.closest<HTMLElement>(".sc-fader");
    if (fader) {
      const track = trackById(this.session, fader.dataset.faderTrack ?? "");
      if (track) {
        track.volumeDb = 0;
        this.commit("Reset volume");
        this.renderWorkspace();
      }
      return;
    }
    const clipEl = target.closest<HTMLElement>("[data-clip-id]");
    if (clipEl?.dataset.clipId) {
      const clip = clipById(this.session, clipEl.dataset.clipId);
      const track = trackOfClip(this.session, clipEl.dataset.clipId);
      if (clip && track?.kind === "instrument") {
        this.ui.selectedClip = clip.id;
        this.ui.selectedTrack = track.id;
        this.setBottomTab("midi");
        this.renderWorkspace();
        return;
      }
    }
    const point = target.closest<SVGCircleElement>("[data-auto-track]");
    if (point) {
      const track = trackById(this.session, point.dataset.autoTrack ?? "");
      const index = Number(point.dataset.autoIndex ?? -1);
      if (track && index >= 0) {
        track.automation.points.splice(index, 1);
        this.commit("Delete automation point");
        this.renderWorkspace();
      }
    }
  };

  /* ------------------------- pointer ------------------------- */

  private onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    const target = event.target as HTMLElement;
    if (target.closest(".sc-menu")) return;

    const windowHead = target.closest<HTMLElement>("[data-window-drag]");
    const windowEl = target.closest<HTMLElement>("[data-window]");
    if (windowEl) this.focusWindow(windowEl.dataset.window as WindowKey | undefined);
    if (windowHead) {
      const key = windowHead.dataset.windowDrag as WindowKey;
      const state = this.ui.windows[key];
      if (!state) return;
      this.drag = {
        kind: "window",
        key,
        startX: event.clientX,
        startY: event.clientY,
        originX: state.x,
        originY: state.y
      };
      return;
    }
    const fader = target.closest<HTMLElement>(".sc-fader");
    if (fader) {
      const track = trackById(this.session, fader.dataset.faderTrack ?? "");
      if (!track) return;
      this.drag = { kind: "fader", track, changed: false };
      this.dragFader(event.clientY);
      return;
    }
    const knob = target.closest<HTMLElement>("[data-pan-track]");
    if (knob) {
      const track = trackById(this.session, knob.dataset.panTrack ?? "");
      if (!track) return;
      this.drag = { kind: "pan", track, startY: event.clientY, original: track.pan, changed: false };
      return;
    }
    const autoPoint = target.closest<SVGCircleElement>("[data-auto-track]");
    if (autoPoint) {
      const track = trackById(this.session, autoPoint.dataset.autoTrack ?? "");
      const index = Number(autoPoint.dataset.autoIndex ?? -1);
      if (track && index >= 0) {
        this.ui.selectedTrack = track.id;
        this.drag = { kind: "auto", track, index, changed: false };
      }
      return;
    }
    const edge = target.closest<HTMLElement>("[data-trim]");
    if (edge) {
      const clipId = edge.dataset.clipId;
      const clip = clipId ? clipById(this.session, clipId) : null;
      const track = clipId ? trackOfClip(this.session, clipId) : null;
      if (clip && track) {
        this.selectClip(clip.id, false);
        this.drag = {
          kind: "clip-trim",
          clip,
          track,
          edge: edge.dataset.trim === "start" ? "start" : "end",
          start: clip.start,
          length: clip.length,
          grabBeat: this.beatFromClientX(event.clientX),
          events: clip.events.map(item => ({ ...item }))
        };
      }
      return;
    }
    const clipEl = target.closest<HTMLElement>(".sc-clip[data-clip-id]");
    if (clipEl?.dataset.clipId) {
      const clip = clipById(this.session, clipEl.dataset.clipId);
      const track = trackOfClip(this.session, clipEl.dataset.clipId);
      if (clip && track) {
        this.selectClip(clip.id, false);
        if (this.ui.tool !== "zoom" && this.ui.tool !== "scrubber") {
          this.drag = {
            kind: "clip-move",
            clip,
            track,
            grabBeat: this.beatFromClientX(event.clientX),
            start: clip.start,
            length: clip.length
          };
        }
      }
      return;
    }
    const noteResize = target.closest<HTMLElement>("[data-note-resize]");
    if (noteResize) {
      const active = midiClipOf(this.session, this.ui);
      const index = Number(noteResize.dataset.noteIndex ?? -1);
      if (active && index >= 0) {
        const note = active.clip.events[index];
        this.ui.selectedNote = { clipId: active.clip.id, index };
        this.drag = { kind: "note-resize", clip: active.clip, index, length: note.length, grabX: event.clientX };
        this.renderDock();
      }
      return;
    }
    const note = target.closest<HTMLElement>(".sc-midi-note[data-note-index]");
    if (note) {
      const active = midiClipOf(this.session, this.ui);
      const index = Number(note.dataset.noteIndex ?? -1);
      if (active && index >= 0) {
        const event0 = active.clip.events[index];
        this.ui.selectedNote = { clipId: active.clip.id, index };
        this.drag = {
          kind: "note",
          track: active.track,
          clip: active.clip,
          index,
          grabX: event.clientX,
          grabY: event.clientY,
          beat: event0.beat,
          pitch: event0.pitch,
          length: event0.length
        };
        this.renderDock();
      }
      return;
    }
    const velocity = target.closest<HTMLElement>(".sc-velocity-bar[data-velocity-index]");
    if (velocity) {
      const active = midiClipOf(this.session, this.ui);
      const index = Number(velocity.dataset.velocityIndex ?? -1);
      if (active && index >= 0) {
        this.ui.selectedNote = { clipId: active.clip.id, index };
        this.drag = { kind: "velocity", clip: active.clip, index };
        this.dragVelocity(event.clientY);
      }
      return;
    }
    const midiLane = target.closest<HTMLElement>(".sc-midi-lanes");
    if (midiLane) {
      this.addNoteAt(event);
      return;
    }
    const automation = target.closest<HTMLElement>("[data-automation-track]");
    if (automation) {
      const track = trackById(this.session, automation.dataset.automationTrack ?? "");
      if (!track) return;
      const rect = automation.getBoundingClientRect();
      const height = Number(automation.dataset.automationHeight ?? rect.height);
      const beat = this.snapBeat(this.beatFromClientX(event.clientX));
      const value = automationValueAtY(track, event.clientY - rect.top, height);
      track.automation.points.push({ beat, value });
      track.automation.points.sort((a, b) => a.beat - b.beat);
      const index = track.automation.points.findIndex(point => point.beat === beat && point.value === value);
      this.drag = { kind: "auto", track, index, changed: true };
      this.renderWorkspace();
      return;
    }
    const rendererCanvas = target.closest<HTMLCanvasElement>("#sc-renderer-canvas");
    if (rendererCanvas) {
      const rect = rendererCanvas.getBoundingClientRect();
      const scaleX = rendererCanvas.width / rect.width;
      const scaleY = rendererCanvas.height / rect.height;
      const x = (event.clientX - rect.left) * scaleX;
      const y = (event.clientY - rect.top) * scaleY;
      const cx = rendererCanvas.width / 2;
      const cy = rendererCanvas.height / 2 - 6;
      const radius = 168;
      let closest: Puck | null = null;
      let distance = 32;
      for (const puck of this.pucks) {
        const px = cx + puck.x * radius;
        const py = cy + puck.y * radius * 0.86;
        const d = Math.hypot(px - x, py - y);
        if (d < distance) {
          distance = d;
          closest = puck;
        }
      }
      if (closest) this.drag = { kind: "puck", puck: closest };
      return;
    }
    const rulerLane = target.closest<HTMLElement>("#sc-ruler-lane");
    const lane = target.closest<HTMLElement>("[data-lane-track]");
    if (rulerLane || lane) {
      if (lane) {
        const trackId = lane.dataset.laneTrack;
        if (trackId && this.ui.selectedTrack !== trackId) {
          this.ui.selectedTrack = trackId;
        }
      }
      this.drag = { kind: "locate", wasPlaying: this.playing };
      if (this.playing) this.pause();
      this.ui.playhead = clamp(this.beatFromClientX(event.clientX), 0, sessionDuration(this.session));
      this.updateTimeUi();
      this.updatePlayheadDom();
    }
  };

  private onPointerMove = (event: PointerEvent) => {
    const drag = this.drag;
    if (!drag) return;
    switch (drag.kind) {
      case "locate":
        this.ui.playhead = clamp(this.beatFromClientX(event.clientX), 0, sessionDuration(this.session));
        this.updateTimeUi();
        this.updatePlayheadDom();
        break;
      case "clip-move": {
        const pointerBeat = this.beatFromClientX(event.clientX);
        const start = clamp(
          this.snapBeat(drag.start + (pointerBeat - drag.grabBeat)),
          0,
          sessionDuration(this.session) - drag.length
        );
        drag.clip.start = start;
        const element = document.querySelector<HTMLElement>(`[data-clip-id="${drag.clip.id}"]`);
        if (element) element.style.left = `${start * this.ui.zoom}px`;
        break;
      }
      case "clip-trim": {
        const pointerBeat = this.beatFromClientX(event.clientX);
        const delta = pointerBeat - drag.grabBeat;
        const minLength = Math.max(0.25, this.ui.grid);
        if (drag.edge === "end") {
          const end = this.snapBeat(drag.start + drag.length + delta);
          drag.clip.length = clamp(end - drag.start, minLength, sessionDuration(this.session) - drag.start);
          const element = document.querySelector<HTMLElement>(`[data-clip-id="${drag.clip.id}"]`);
          if (element) element.style.width = `${drag.clip.length * this.ui.zoom}px`;
        } else {
          const newStart = clamp(this.snapBeat(drag.start + delta), 0, drag.start + drag.length - minLength);
          const shift = newStart - drag.start;
          drag.clip.start = newStart;
          drag.clip.length = drag.length - shift;
          drag.clip.events = drag.events.map(item => ({ ...item, beat: item.beat - shift }));
          const element = document.querySelector<HTMLElement>(`[data-clip-id="${drag.clip.id}"]`);
          if (element) {
            element.style.left = `${newStart * this.ui.zoom}px`;
            element.style.width = `${drag.clip.length * this.ui.zoom}px`;
          }
        }
        break;
      }
      case "fader":
        this.dragFader(event.clientY);
        break;
      case "pan": {
        const delta = (event.clientY - drag.startY) * -1.6;
        drag.track.pan = Math.round(clamp(drag.original + delta, -100, 100));
        drag.changed = true;
        this.updatePanUi(drag.track);
        this.syncEngineMix();
        break;
      }
      case "window": {
        const state = this.ui.windows[drag.key];
        if (!state) break;
        state.x = Math.max(8, drag.originX + (event.clientX - drag.startX));
        state.y = Math.max(36, drag.originY + (event.clientY - drag.startY));
        const element = document.querySelector<HTMLElement>(`[data-window="${drag.key}"]`);
        if (element) {
          element.style.left = `${state.x}px`;
          element.style.top = `${state.y}px`;
        }
        break;
      }
      case "auto": {
        const track = drag.track;
        const point = track.automation.points[drag.index];
        const container = document.querySelector<HTMLElement>(`[data-automation-track="${track.id}"]`);
        if (!point || !container) break;
        const rect = container.getBoundingClientRect();
        const height = Number(container.dataset.automationHeight ?? rect.height);
        point.value = automationValueAtY(track, event.clientY - rect.top, height);
        drag.changed = true;
        this.updateAutomationDom(track);
        break;
      }
      case "note": {
        const active = midiClipOf(this.session, this.ui);
        if (!active) break;
        const note = active.clip.events[drag.index];
        if (!note) break;
        const deltaBeat = (event.clientX - drag.grabX) / this.ui.midiZoom;
        const deltaPitch = Math.round((drag.grabY - event.clientY) / midiGeometry(active.clip).rowHeight);
        note.beat = clamp(this.snapBeat(drag.beat + deltaBeat), 0, active.clip.length - note.length);
        note.pitch = clamp(drag.pitch + deltaPitch, 0, 127);
        this.updateNoteDom(active.clip, drag.index);
        break;
      }
      case "note-resize": {
        const note = drag.clip.events[drag.index];
        if (!note) break;
        const delta = (event.clientX - drag.grabX) / this.ui.midiZoom;
        note.length = Math.max(this.ui.grid, this.snapBeatLength(drag.length + delta));
        this.updateNoteDom(drag.clip, drag.index);
        break;
      }
      case "velocity":
        this.dragVelocity(event.clientY);
        break;
      case "puck": {
        const canvas = document.querySelector<HTMLCanvasElement>("#sc-renderer-canvas");
        if (!canvas) break;
        const rect = canvas.getBoundingClientRect();
        const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        const y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
        drag.puck.x = clamp(x, -0.98, 0.98);
        drag.puck.y = clamp(y / 0.86, -0.98, 0.98);
        drawRenderer(canvas, this.pucks);
        break;
      }
    }
  };

  private onPointerUp = () => {
    const drag = this.drag;
    this.drag = null;
    if (!drag) return;
    switch (drag.kind) {
      case "locate":
        if (drag.wasPlaying) void this.play();
        break;
      case "clip-move":
        this.commit("Move clip");
        this.renderWorkspace();
        break;
      case "clip-trim":
        this.commit("Trim clip");
        this.renderWorkspace();
        break;
      case "fader":
        if (drag.changed) {
          this.commit("Set volume");
          this.renderWorkspace();
        }
        break;
      case "pan":
        if (drag.changed) {
          this.commit("Set pan");
          this.renderWorkspace();
        }
        break;
      case "auto":
        if (drag.changed) {
          this.commit("Edit automation");
          this.renderWorkspace();
        }
        break;
      case "note":
      case "note-resize":
        this.commit("Edit MIDI");
        this.engine.invalidate();
        this.renderAll();
        break;
      case "velocity":
        this.commit("Set velocity");
        this.renderDock();
        break;
      case "window":
      case "puck":
        break;
    }
  };

  private dragFader(clientY: number): void {
    if (this.drag?.kind !== "fader") return;
    const { track } = this.drag;
    const fader = document.querySelector<HTMLElement>(`[data-fader-track="${track.id}"]`);
    if (!fader) return;
    const rect = fader.getBoundingClientRect();
    const travel = clamp(1 - (clientY - rect.top) / rect.height, 0, 1);
    const db = Math.round((travel * 66 - 60) * 2) / 2;
    track.volumeDb = db;
    this.drag.changed = true;
    const fill = fader.querySelector<HTMLElement>(".sc-fader-fill");
    const cap = fader.querySelector<HTMLElement>(".sc-fader-cap");
    if (fill) fill.style.height = `${travel * 100}%`;
    if (cap) cap.style.bottom = `calc(${travel * 100}% - 5px)`;
    const strip = fader.closest(".sc-strip");
    const readout = strip?.querySelector<HTMLElement>(".sc-strip-vol");
    if (readout) readout.textContent = formatDb(db);
    this.syncEngineMix();
  }

  private updatePanUi(track: Track): void {
    const knob = document.querySelector<HTMLElement>(`[data-pan-track="${track.id}"] .sc-knob-indicator`);
    if (knob) knob.style.transform = `rotate(${(track.pan * 1.35).toFixed(1)}deg)`;
    const strip = document.querySelector<HTMLElement>(`[data-strip-track="${track.id}"]`);
    const readout = strip?.querySelector<HTMLElement>(".sc-pan-value");
    if (readout) readout.textContent = track.pan === 0 ? "0" : track.pan < 0 ? `<${Math.abs(track.pan)}` : `${track.pan}>`;
  }

  private updateNoteDom(clip: Clip, index: number): void {
    const note = clip.events[index];
    if (!note) return;
    const { high, rowHeight } = midiGeometry(clip);
    const element = document.querySelector<HTMLElement>(`.sc-midi-note[data-note-index="${index}"]`);
    if (element) {
      element.style.left = `${(note.beat * this.ui.midiZoom).toFixed(1)}px`;
      element.style.top = `${(high - 1 - note.pitch) * rowHeight + 1}px`;
      element.style.width = `${Math.max(4, note.length * this.ui.midiZoom - 1).toFixed(1)}px`;
    }
    const velocity = document.querySelector<HTMLElement>(`.sc-velocity-bar[data-velocity-index="${index}"]`);
    if (velocity) velocity.style.left = `${(note.beat * this.ui.midiZoom).toFixed(1)}px`;
    void clip;
  }

  private updateAutomationDom(track: Track): void {
    const container = document.querySelector<HTMLElement>(`[data-automation-track="${track.id}"]`);
    if (!container) return;
    const svg = container.querySelector<SVGSVGElement>(".sc-automation-svg");
    const polyline = container.querySelector<SVGPolylineElement>(".sc-auto-line");
    if (!svg || !polyline) return;
    const laneWidth = Number(svg.getAttribute("width") ?? 0);
    const height = Number(container.dataset.automationHeight ?? 0);
    const geometry = automationGeometry(track, this.ui.zoom, laneWidth, height);
    polyline.setAttribute("points", geometry.points);
    container.querySelectorAll<SVGCircleElement>(".sc-auto-point").forEach((circle, index) => {
      const dot = geometry.dots[index];
      if (!dot) return;
      circle.setAttribute("cx", dot.x.toFixed(1));
      circle.setAttribute("cy", dot.y.toFixed(1));
    });
  }

  private dragVelocity(clientY: number): void {
    if (this.drag?.kind !== "velocity") return;
    const lane = document.querySelector<HTMLElement>(".sc-velocity-lane");
    if (!lane) return;
    const rect = lane.getBoundingClientRect();
    const ratio = clamp(1 - (clientY - rect.top) / rect.height, 0.05, 1);
    const note = this.drag.clip.events[this.drag.index];
    if (!note) return;
    note.velocity = Math.round(ratio * 100) / 100;
    const bar = document.querySelector<HTMLElement>(`.sc-velocity-bar[data-velocity-index="${this.drag.index}"]`);
    if (bar) bar.style.height = `${Math.round(note.velocity * 64)}px`;
  }

  private addNoteAt(event: PointerEvent): void {
    const active = midiClipOf(this.session, this.ui);
    if (!active) return;
    const lanes = document.querySelector<HTMLElement>(".sc-midi-lanes");
    if (!lanes) return;
    const rect = lanes.getBoundingClientRect();
    const { low, high, rowHeight } = midiGeometry(active.clip);
    const localBeat = (event.clientX - rect.left) / this.ui.midiZoom;
    const pitch = clamp(high - 1 - Math.floor((event.clientY - rect.top) / rowHeight), low, high - 1);
    const beat = clamp(this.snapBeat(localBeat), 0, active.clip.length - this.ui.grid);
    active.clip.events.push({
      beat,
      length: Math.max(0.25, this.ui.grid),
      pitch,
      velocity: 0.8
    });
    this.ui.selectedNote = { clipId: active.clip.id, index: active.clip.events.length - 1 };
    this.commit("Add MIDI note");
    this.engine.invalidate();
    this.renderWorkspace();
  }

  /* ------------------------- editing ------------------------- */

  private beatFromClientX(clientX: number): number {
    const lane = document.querySelector<HTMLElement>("#sc-ruler-lane");
    if (!lane) return this.ui.playhead;
    const rect = lane.getBoundingClientRect();
    return Math.max(0, (clientX - rect.left) / this.ui.zoom);
  }

  private snapBeat(beat: number): number {
    if (this.ui.editMode === "slip") return Math.round(beat * 100) / 100;
    return Math.round(beat / this.ui.grid) * this.ui.grid;
  }

  private snapBeatLength(length: number): number {
    return Math.round(length / this.ui.grid) * this.ui.grid;
  }

  private selectClip(clipId: string, scroll: boolean): void {
    const track = trackOfClip(this.session, clipId);
    this.ui.selectedClip = clipId;
    if (track) this.ui.selectedTrack = track.id;
    this.renderWorkspace();
    if (scroll) {
      const element = document.querySelector<HTMLElement>(`[data-clip-id="${clipId}"]`);
      element?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }

  private selectedClipModel(): { clip: Clip; track: Track } | null {
    if (!this.ui.selectedClip) return null;
    const clip = clipById(this.session, this.ui.selectedClip);
    const track = trackOfClip(this.session, this.ui.selectedClip);
    return clip && track ? { clip, track } : null;
  }

  private deleteSelected(): void {
    const selected = this.selectedClipModel();
    if (!selected) return;
    selected.track.clips = selected.track.clips.filter(item => item.id !== selected.clip.id);
    this.ui.selectedClip = null;
    this.commit("Delete clip");
    this.engine.invalidate();
    this.renderAll();
  }

  private deleteSelectedNoteOrClip(): void {
    if (this.ui.selectedNote && this.dockOpen) {
      const active = midiClipOf(this.session, this.ui);
      if (active) {
        active.clip.events.splice(this.ui.selectedNote.index, 1);
        this.ui.selectedNote = null;
        this.commit("Delete MIDI note");
        this.engine.invalidate();
        this.renderAll();
        return;
      }
    }
    this.deleteSelected();
  }

  private duplicateSelected(): void {
    const selected = this.selectedClipModel();
    if (!selected) {
      this.toast("Select a clip first");
      return;
    }
    const copy = JSON.parse(JSON.stringify(selected.clip)) as Clip;
    copy.id = uid("clip");
    copy.start = selected.clip.start + selected.clip.length;
    copy.name = selected.clip.name;
    selected.track.clips.push(copy);
    this.ui.selectedClip = copy.id;
    this.commit("Duplicate clip");
    this.engine.invalidate();
    this.renderAll();
  }

  private separateAtPlayhead(): void {
    const beat = this.ui.playhead;
    let separated = false;
    for (const track of this.session.tracks) {
      const additions: Clip[] = [];
      track.clips = track.clips.filter(clip => {
        if (beat <= clip.start + 0.01 || beat >= clip.start + clip.length - 0.01) return true;
        const local = beat - clip.start;
        const left: Clip = {
          ...clip,
          id: uid("clip"),
          length: local,
          events: clip.events.filter(event => event.beat < local).map(event => ({ ...event }))
        };
        const right: Clip = {
          ...clip,
          id: uid("clip"),
          start: beat,
          length: clip.length - local,
          events: clip.events
            .filter(event => event.beat >= local)
            .map(event => ({ ...event, beat: event.beat - local }))
        };
        right.events = right.events.filter(event => event.beat < right.length);
        additions.push(left, right);
        separated = true;
        return false;
      });
      track.clips.push(...additions);
      track.clips.sort((a, b) => a.start - b.start);
    }
    if (!separated) {
      this.toast("Playhead is not over a clip");
      return;
    }
    this.commit("Separate clip");
    this.engine.invalidate();
    this.ui.selectedClip = null;
    this.renderAll();
    this.toast("Clip separated at playhead");
  }

  private copyClip(): void {
    const selected = this.selectedClipModel();
    if (!selected) return;
    this.clipboard = JSON.parse(JSON.stringify(selected.clip)) as Clip;
    this.toast(`Copied ${selected.clip.name}`);
  }

  private cutClip(): void {
    this.copyClip();
    this.deleteSelected();
  }

  private pasteClip(): void {
    if (!this.clipboard) return;
    const targetTrack = trackById(this.session, this.clipboard.trackId) ?? this.session.tracks[0];
    const copy = JSON.parse(JSON.stringify(this.clipboard)) as Clip;
    copy.id = uid("clip");
    copy.start = this.ui.playhead;
    copy.trackId = targetTrack.id;
    targetTrack.clips.push(copy);
    targetTrack.clips.sort((a, b) => a.start - b.start);
    this.ui.selectedClip = copy.id;
    this.ui.selectedTrack = targetTrack.id;
    this.commit("Paste clip");
    this.engine.invalidate();
    this.renderAll();
  }

  private renameClip(): void {
    const selected = this.selectedClipModel();
    if (!selected) return;
    const name = window.prompt("Clip name", selected.clip.name);
    if (!name) return;
    selected.clip.name = name;
    this.commit("Rename clip");
    this.renderAll();
  }

  private renameTrack(): void {
    const track = trackById(this.session, this.ui.selectedTrack);
    if (!track) return;
    const name = window.prompt("Track name", track.name);
    if (!name) return;
    track.name = name;
    this.commit("Rename track");
    this.renderAll();
  }

  private toggleTrackFlag(track: Track, flag: "armed" | "solo" | "mute"): void {
    if (flag === "armed" && track.role === "master") return;
    track[flag] = !track[flag];
    this.commit(flag === "armed" ? "Record enable" : flag === "solo" ? "Solo track" : "Mute track");
    this.syncEngineMix();
    this.renderWorkspace();
    this.updateTransport();
  }

  private toggleAutomation(track: Track): void {
    track.automation.open = !track.automation.open;
    this.ui.selectedTrack = track.id;
    this.renderWorkspace();
  }

  private clearSolos(): void {
    for (const track of this.session.tracks) track.solo = false;
    this.commit("Clear solos");
    this.syncEngineMix();
    this.renderAll();
  }

  private clearMutes(): void {
    for (const track of this.session.tracks) track.mute = false;
    this.commit("Clear mutes");
    this.syncEngineMix();
    this.renderAll();
  }

  private addMarker(): void {
    const index = this.session.markers.length + 1;
    this.session.markers.push({
      id: uid("mk"),
      name: `Marker ${index}`,
      beat: this.ui.playhead,
      color: "#8ecf5a"
    });
    this.session.markers.sort((a, b) => a.beat - b.beat);
    this.commit("Add marker");
    this.renderWorkspace();
    this.toast("Marker added");
  }

  private addTrack(): void {
    const existing = this.session.tracks.filter(track => track.kind === "audio").length;
    const track: Track = {
      id: uid("track"),
      name: `Audio ${existing + 1}`,
      role: "bass",
      kind: "audio",
      color: "#4f7fa8",
      height: 70,
      volumeDb: -6,
      pan: 0,
      mute: false,
      solo: false,
      armed: false,
      input: "In 1",
      output: "Out 1-2",
      group: "Rhythm",
      inserts: [],
      sends: [],
      clips: [],
      automation: { parameter: "volume", open: false, points: [] }
    };
    const auxIndex = this.session.tracks.findIndex(item => item.kind === "aux");
    this.session.tracks.splice(auxIndex < 0 ? this.session.tracks.length : auxIndex, 0, track);
    this.ui.selectedTrack = track.id;
    this.commit("New track");
    this.renderAll();
  }

  private duplicateTrack(): void {
    const track = trackById(this.session, this.ui.selectedTrack);
    if (!track) return;
    const copy = JSON.parse(JSON.stringify(track)) as Track;
    copy.id = uid("track");
    copy.name = `${track.name} copy`;
    copy.clips = copy.clips.map(clip => ({ ...clip, id: uid("clip"), trackId: copy.id, start: clip.start }));
    copy.armed = false;
    copy.solo = false;
    const index = this.session.tracks.indexOf(track);
    this.session.tracks.splice(index + 1, 0, copy);
    this.ui.selectedTrack = copy.id;
    this.commit("Duplicate track");
    this.renderAll();
  }

  private deleteTrack(): void {
    const track = trackById(this.session, this.ui.selectedTrack);
    if (!track || track.role === "master") return;
    this.session.tracks = this.session.tracks.filter(item => item.id !== track.id);
    this.ui.selectedTrack = this.session.tracks[0].id;
    this.ui.selectedClip = null;
    this.commit("Delete track");
    this.engine.invalidate();
    this.renderAll();
  }

  private insertPlugin(track: Track, name: string): void {
    track.inserts.push(name);
    this.commit("Insert plugin");
    this.engine.invalidate();
    this.renderWorkspace();
    this.toast(`${name} inserted on ${track.name}`);
  }

  private openPlugin(name: string, trackId?: string): void {
    this.eqTrackId = trackId ?? this.ui.selectedTrack;
    this.eqPluginName = name;
    this.openWindow("eq");
  }

  private quantizeNotes(): void {
    const active = midiClipOf(this.session, this.ui);
    if (!active) {
      this.toast("Select an instrument clip first");
      return;
    }
    const grid = this.ui.grid;
    for (const note of active.clip.events) {
      note.beat = Math.round(note.beat / grid) * grid;
      note.length = Math.max(grid, Math.round(note.length / grid) * grid);
    }
    this.commit("Quantize");
    this.engine.invalidate();
    this.renderAll();
    this.toast(`Quantized to ${gridLabel(this.ui.grid)}`);
  }

  private transposeNotes(delta: number): void {
    const active = midiClipOf(this.session, this.ui);
    if (!active) {
      this.toast("Select an instrument clip first");
      return;
    }
    for (const note of active.clip.events) note.pitch = clamp(note.pitch + delta, 0, 127);
    this.commit("Transpose");
    this.engine.invalidate();
    this.renderAll();
    this.toast(`Transposed ${delta > 0 ? "+" : ""}${delta} semitones`);
  }

  /* ------------------------- undo ------------------------- */

  private resetUndo(): void {
    this.undoEntries = [{ label: "Session opened", stamp: stamp() }];
    this.snapshots = [cloneSession(this.session)];
    this.undoIndex = 0;
  }

  private commit(label: string): void {
    this.undoEntries = this.undoEntries.slice(0, this.undoIndex + 1);
    this.snapshots = this.snapshots.slice(0, this.undoIndex + 1);
    this.undoEntries.push({ label, stamp: stamp() });
    this.snapshots.push(cloneSession(this.session));
    if (this.undoEntries.length > 40) {
      this.undoEntries.shift();
      this.snapshots.shift();
    }
    this.undoIndex = this.undoEntries.length - 1;
    this.engine.invalidate();
    this.renderDock();
  }

  private undo(): void {
    if (this.undoIndex <= 0) {
      this.toast("Nothing to undo");
      return;
    }
    this.undoIndex -= 1;
    this.restoreSnapshot();
    this.toast(`Undo ${this.undoEntries[this.undoIndex + 1]?.label ?? ""}`);
  }

  private redo(): void {
    if (this.undoIndex >= this.undoEntries.length - 1) {
      this.toast("Nothing to redo");
      return;
    }
    this.undoIndex += 1;
    this.restoreSnapshot();
    this.toast(`Redo ${this.undoEntries[this.undoIndex]?.label ?? ""}`);
  }

  private jumpUndo(index: number): void {
    this.undoIndex = clamp(index, 0, this.undoEntries.length - 1);
    this.restoreSnapshot();
  }

  private restoreSnapshot(): void {
    this.session = cloneSession(this.snapshots[this.undoIndex]);
    if (this.playing) this.pause();
    if (this.ui.selectedClip && !clipById(this.session, this.ui.selectedClip)) this.ui.selectedClip = null;
    if (!trackById(this.session, this.ui.selectedTrack)) this.ui.selectedTrack = this.session.tracks[0].id;
    this.engine.attach(this.session);
    this.engine.invalidate();
    this.renderAll();
  }

  /* ------------------------- windows ------------------------- */

  private openWindow(key: WindowKey): void {
    const state = this.ui.windows[key];
    state.open = true;
    state.z = this.nextZ();
    this.renderWindows();
  }

  private closeWindow(key: WindowKey): void {
    if (!key) return;
    this.ui.windows[key].open = false;
    this.renderWindows();
  }

  private closeAllWindows(): void {
    for (const key of WINDOW_KEYS) this.ui.windows[key].open = false;
    this.renderWindows();
  }

  private focusWindow(key: WindowKey | undefined): void {
    if (!key) return;
    const state = this.ui.windows[key];
    if (!state) return;
    state.z = this.nextZ();
    const element = document.querySelector<HTMLElement>(`[data-window="${key}"]`);
    if (element) element.style.zIndex = String(state.z);
  }

  private nextZ(): number {
    this.topZ += 1;
    return this.topZ;
  }

  /* ------------------------- session ------------------------- */

  private applySessionSetup(): void {
    const read = (field: string) =>
      document.querySelector<HTMLInputElement>(`[data-session-field="${field}"]`)?.value ?? "";
    const name = read("name").trim();
    const tempo = Number(read("tempo"));
    const meterNum = Number(read("meterNum"));
    if (name) this.session.name = name;
    if (Number.isFinite(tempo)) this.session.tempo = clamp(tempo, 40, 240);
    if (Number.isFinite(meterNum)) this.session.meterNum = clamp(Math.round(meterNum), 1, 12);
    this.closeWindow("setup");
    this.commit("Session setup");
    this.renderAll();
    this.toast("Session settings applied");
  }

  private newSession(): void {
    this.pause();
    this.session = createDemoSession();
    this.ui.playhead = 0;
    this.ui.selectedClip = null;
    this.ui.selectedTrack = "pad";
    this.ui.loop = { on: false, start: 16, end: 48 };
    this.engine.attach(this.session);
    this.engine.reset();
    this.resetUndo();
    this.renderAll();
    this.toast("New session created");
  }

  private saveSession(): void {
    const blob = new Blob([JSON.stringify(this.session, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${this.session.name.replace(/\s+/g, "_")}.scraft.json`;
    link.click();
    URL.revokeObjectURL(url);
    this.toast("Session saved");
  }

  private loadSessionFile(): void {
    const file = this.openInput.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Session;
        if (!Array.isArray(parsed.tracks) || !parsed.tracks.length) throw new Error("invalid session");
        this.pause();
        this.session = parsed;
        this.ui.selectedClip = null;
        this.ui.selectedTrack = this.session.tracks[0].id;
        this.engine.attach(this.session);
        this.engine.reset();
        this.resetUndo();
        this.renderAll();
        this.toast(`Opened ${this.session.name}`);
      } catch {
        this.toast("That file is not a SoundCraft session");
      }
      this.openInput.value = "";
    };
    reader.readAsText(file);
  }

  private bounce(): void {
    this.toast("Bouncing mix to 24-bit WAV…");
    window.setTimeout(() => {
      const blob = bounceWav(this.session);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${this.session.name.replace(/\s+/g, "_")}_mix.wav`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      this.toast("Bounce complete · Midnight Groove mix.wav");
    }, 60);
  }

  /* ------------------------- misc ------------------------- */

  private toast(message: string): void {
    const element = document.querySelector<HTMLElement>("#sc-toast");
    if (!element) return;
    element.textContent = message;
    element.classList.add("is-visible");
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => element.classList.remove("is-visible"), 2200);
  }
}

const app = new SoundCraft();
app.start();
