import "@gausszhou/litegui-components/style.css";
import "./style.css";

import { HeaderBar } from "@gausszhou/litegui-components";
import {
  EFFECTS,
  EFFECT_CATEGORY_ORDER,
  defaultEffectParams,
  effectById,
  type EffectCategory
} from "./effects";
import { icon } from "./icons";
import * as dom from "./dom";
import {
  BLEND_MODES,
  CAMERA_PROPS,
  FOOTAGE_PRESETS,
  FPS,
  LAYER_COLORS,
  LIGHT_PROPS,
  MATTES,
  PROJECT,
  TRANSFORM_PROPS,
  clamp,
  compById,
  createLayer,
  duplicateLayer,
  evaluateProp,
  formatNumber,
  isLayerVisible,
  keyframeAt,
  layerById,
  makeEffect,
  makeId,
  metaFor,
  timecode,
  type Composition,
  type FootagePreset,
  type Interp,
  type Layer,
  type LayerKind,
  type MatteId,
  type Project,
  type Prop,
  type ShapeContent,
  type TextContent
} from "./project";
import { compThumbnail, registerImage, renderComposition, renderContactSheet, renderFrameDataUrl } from "./render";

const { el, maybe, escapeHtml, downloadText, downloadUrl, nextFrame, slugify } = dom;

type Tool =
  | "select"
  | "hand"
  | "zoom"
  | "rotate"
  | "orbit"
  | "panbehind"
  | "text"
  | "shape"
  | "pen"
  | "camera"
  | "light"
  | "null"
  | "adjustment";

type LeftTab = "project" | "effects" | "queue";
type RightTab = "properties" | "controls" | "info";
type GraphMode = "value" | "speed";
type DragMode =
  | null
  | "scrub"
  | "move"
  | "trim-start"
  | "trim-end"
  | "keyframe"
  | "stage-move"
  | "stage-rotate"
  | "stage-orbit"
  | "splitter"
  | "splitter-v";

interface ToolDef {
  id: Tool;
  label: string;
  key: string;
  icon: string;
}

interface MenuItem {
  label?: string;
  action?: string;
  shortcut?: string;
  separator?: boolean;
}

interface MenuGroup {
  id: string;
  label: string;
  items: MenuItem[];
}

interface QueueItem {
  id: string;
  compId: string;
  name: string;
  output: string;
  status: "queued" | "rendering" | "complete";
  progress: number;
}

interface DragState {
  mode: DragMode;
  targetId: string | null;
  startX: number;
  startY: number;
  startTime: number;
  startDuration: number;
  startValueA: number;
  startValueB: number;
  startLeft: number;
  startTop: number;
  initialTime: number;
}

const PLACEHOLDER_THUMB =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==";

const TOOLS: ToolDef[] = [
  { id: "select", label: "Selection", key: "V", icon: "pointer" },
  { id: "hand", label: "Hand", key: "H", icon: "hand" },
  { id: "zoom", label: "Zoom", key: "Z", icon: "zoom" },
  { id: "rotate", label: "Rotation", key: "W", icon: "rotate" },
  { id: "orbit", label: "Orbit Camera", key: "O", icon: "orbit" },
  { id: "panbehind", label: "Pan Behind", key: "Y", icon: "panbehind" },
  { id: "text", label: "Text", key: "T", icon: "text" },
  { id: "shape", label: "Shape", key: "Q", icon: "shape" },
  { id: "pen", label: "Pen", key: "G", icon: "pen" },
  { id: "camera", label: "Camera", key: "C", icon: "camera" },
  { id: "light", label: "Light", key: "L", icon: "light" },
  { id: "null", label: "Null Object", key: "N", icon: "null" },
  { id: "adjustment", label: "Adjustment Layer", key: "A", icon: "adjustment" }
];

const MENUS: MenuGroup[] = [
  {
    id: "file",
    label: "File",
    items: [
      { label: "New Composition…", action: "new-comp", shortcut: "⌘N" },
      { label: "Open Project…", action: "open-project" },
      { label: "Save Project", action: "save-project", shortcut: "⌘S" },
      { label: "Import Footage…", action: "import-footage" },
      { separator: true },
      { label: "Export Frame (PNG)", action: "export-frame", shortcut: "⇧⌘E" },
      { label: "Add to Render Queue", action: "queue-add" },
      { separator: true },
      { label: "About EffectCraft", action: "about" }
    ]
  },
  {
    id: "edit",
    label: "Edit",
    items: [
      { label: "Undo", action: "undo", shortcut: "⌘Z" },
      { label: "Redo", action: "redo", shortcut: "⇧⌘Z" },
      { separator: true },
      { label: "Duplicate Layer", action: "duplicate-layer", shortcut: "⌘D" },
      { label: "Delete Layer", action: "delete-layer", shortcut: "⌫" }
    ]
  },
  {
    id: "composition",
    label: "Composition",
    items: [
      { label: "Composition Settings…", action: "comp-settings", shortcut: "⌘K" },
      { label: "Fit to Window", action: "fit-stage" },
      { label: "Add to Render Queue", action: "queue-add" },
      { label: "Toggle Safe Guides", action: "toggle-guides" },
      { label: "Toggle Graph Editor", action: "toggle-graph" }
    ]
  },
  {
    id: "layer",
    label: "Layer",
    items: [
      { label: "New Text", action: "add-layer:text", shortcut: "⌘T" },
      { label: "New Shape", action: "add-layer:shape" },
      { label: "New Solid", action: "add-layer:solid" },
      { label: "New Null Object", action: "add-layer:null" },
      { label: "New Camera", action: "add-layer:camera" },
      { label: "New Light", action: "add-layer:light" },
      { label: "New Adjustment Layer", action: "add-layer:adjustment" },
      { separator: true },
      { label: "Duplicate", action: "duplicate-layer" },
      { label: "Delete", action: "delete-layer" }
    ]
  },
  {
    id: "effect",
    label: "Effect",
    items: [
      { label: "Add Glow", action: "quick-effect:glow" },
      { label: "Add Gradient Ramp", action: "quick-effect:gradient-ramp" },
      { label: "Add Particle Field", action: "quick-effect:particle-system" },
      { label: "Add Vignette", action: "quick-effect:vignette" },
      { separator: true },
      { label: "Browse Effects & Presets", action: "show-effects" }
    ]
  },
  {
    id: "view",
    label: "View",
    items: [
      { label: "Fit Composition", action: "fit-stage" },
      { label: "Zoom In", action: "zoom-in" },
      { label: "Zoom Out", action: "zoom-out" },
      { separator: true },
      { label: "Toggle Safe Guides", action: "toggle-guides" },
      { label: "Toggle Graph Editor", action: "toggle-graph" }
    ]
  },
  {
    id: "window",
    label: "Window",
    items: [
      { label: "Project", action: "tab-project" },
      { label: "Effects & Presets", action: "tab-effects" },
      { label: "Render Queue", action: "tab-queue" },
      { separator: true },
      { label: "Properties", action: "tab-properties" },
      { label: "Effect Controls", action: "tab-controls" },
      { label: "Info", action: "tab-info" }
    ]
  },
  {
    id: "help",
    label: "Help",
    items: [
      { label: "Keyboard Shortcuts", action: "shortcuts" },
      { label: "Documentation", action: "docs" },
      { label: "About EffectCraft", action: "about" }
    ]
  }
];

const MOUNT = `<div class="ec-app" id="ec-app">
  <div class="ec-topbar-slot" id="ec-topbar-slot"></div>
  <div class="ec-toolbar" id="ec-toolbar"></div>
  <div class="ec-body" id="ec-body">
    <aside class="ec-panel ec-left" id="ec-left">
      <div class="ec-panel-tabs" id="ec-left-tabs"></div>
      <div class="ec-panel-body" id="ec-left-body"></div>
    </aside>
    <div class="ec-splitter ec-splitter--v" id="ec-split-left" title="Drag to resize panel"></div>
    <main class="ec-center" id="ec-center">
      <section class="ec-viewer" id="ec-viewer">
        <div class="ec-viewer-head" id="ec-viewer-head"></div>
        <div class="ec-stage-wrap" id="ec-stage-wrap">
          <div class="ec-frame" id="ec-frame">
            <canvas id="ec-stage" width="960" height="540"></canvas>
            <div class="ec-safe" id="ec-safe">
              <span class="ec-safe-title"></span>
              <span class="ec-safe-action"></span>
              <span class="ec-safe-center"></span>
            </div>
            <div class="ec-stage-live" id="ec-stage-live">PLAYING</div>
          </div>
        </div>
        <div class="ec-transport" id="ec-transport"></div>
      </section>
      <div class="ec-splitter ec-splitter--h" id="ec-split-viewer" title="Drag to resize timeline"></div>
      <section class="ec-lower" id="ec-lower">
        <div class="ec-timeline" id="ec-timeline"></div>
      </section>
    </main>
    <div class="ec-splitter ec-splitter--v" id="ec-split-right" title="Drag to resize panel"></div>
    <aside class="ec-panel ec-right" id="ec-right">
      <div class="ec-panel-tabs" id="ec-right-tabs"></div>
      <div class="ec-panel-body" id="ec-right-body"></div>
    </aside>
  </div>
  <footer class="ec-status" id="ec-status"></footer>
</div>`;

class EffectCraft {
  private project: Project = structuredClone(PROJECT);
  private compId = "comp-title";
  private time = 1.6;
  private playing = false;
  private loop = true;
  private previewScale = 0.5;
  private stageFit = 1;
  private tool: Tool = "select";
  private leftTab: LeftTab = "project";
  private rightTab: RightTab = "properties";
  private selectedLayerId: string | null = "layer-title";
  private selectedPropKey = "positionY";
  private autoKey = true;
  private showGuides = true;
  private showGraph = true;
  private graphMode: GraphMode = "value";
  private timelineZoom = 96;
  private expandedLayers = new Set<string>(["layer-title", "layer-embers"]);
  private projectSearch = "";
  private effectsSearch = "";
  private effectCategory: EffectCategory | "All" = "All";
  private queue: QueueItem[] = [];
  private history: string[] = [];
  private future: string[] = [];
  private editSnapshot: string | null = null;
  private gestureSnapshot: string | null = null;
  private thumbs = new Map<string, string>();
  private thumbQueue: string[] = [];
  private thumbBusy = false;
  private lastStats = { ms: 0, layers: 0, effects: 0, threeD: 0 };
  private toastTimer = 0;
  private lastTick = 0;
  private layout: { left: number; right: number; lower: number } = { left: 286, right: 322, lower: 330 };
  private drag: DragState = {
    mode: null,
    targetId: null,
    startX: 0,
    startY: 0,
    startTime: 0,
    startDuration: 0,
    startValueA: 0,
    startValueB: 0,
    startLeft: 0,
    startTop: 0,
    initialTime: 0
  };

  private topbar!: HeaderBar;
  private stageCanvas!: HTMLCanvasElement;
  private stageCtx!: CanvasRenderingContext2D;
  private stageWrap!: HTMLElement;
  private imageInput!: HTMLInputElement;
  private projectInput!: HTMLInputElement;

  start(): void {
    el("#app").innerHTML = MOUNT;
    this.stageCanvas = el<HTMLCanvasElement>("#ec-stage");
    this.stageCtx = this.stageCanvas.getContext("2d")!;
    this.stageWrap = el("#ec-stage-wrap");

    this.imageInput = document.createElement("input");
    this.imageInput.type = "file";
    this.imageInput.accept = "image/*";
    this.imageInput.hidden = true;
    this.imageInput.addEventListener("change", () => this.handleImageImport());
    document.body.appendChild(this.imageInput);

    this.projectInput = document.createElement("input");
    this.projectInput.type = "file";
    this.projectInput.accept = ".json,application/json";
    this.projectInput.hidden = true;
    this.projectInput.addEventListener("change", () => this.handleProjectImport());
    document.body.appendChild(this.projectInput);

    this.buildTopbar();
    this.buildToolbar();
    this.buildTransport();
    this.bindEvents();
    this.renderAll();
    this.applyLayout();
    maybe<HTMLElement>("#ec-safe")?.classList.toggle("is-visible", this.showGuides);
    document.documentElement.dataset.ecReady = "1";

    const observer = new ResizeObserver(() => this.layoutStage());
    observer.observe(this.stageWrap);
    requestAnimationFrame(this.tick);
  }

  /* ---------------------------------- shell --------------------------------- */

  private buildTopbar(): void {
    this.topbar = new HeaderBar({ id: "ec-header", className: "ec-topbar", variant: "topbar" });
    this.topbar.appendTo(el("#ec-topbar-slot"));

    const brand = document.createElement("div");
    brand.className = "ec-brand";
    brand.innerHTML = `<span class="ec-brand-mark">${icon("lightning", 15)}</span><span class="ec-brand-name">EffectCraft</span><em>ALPHA</em>`;
    brand.dataset.action = "about";
    this.topbar.left.appendChild(brand);

    const menus = document.createElement("nav");
    menus.className = "ec-menus";
    for (const menu of MENUS) {
      const button = document.createElement("button");
      button.className = "ec-menu-btn";
      button.dataset.menu = menu.id;
      button.textContent = menu.label;
      menus.appendChild(button);
    }
    this.topbar.left.appendChild(menus);

    const chip = document.createElement("button");
    chip.className = "ec-comp-chip";
    chip.dataset.action = "comp-settings";
    chip.id = "ec-comp-chip";
    chip.innerHTML = `<span class="ec-chip-dot"></span><span id="ec-comp-name">—</span><span class="ec-chip-meta" id="ec-comp-meta-chip"></span>`;
    this.topbar.center.appendChild(chip);

    const right = document.createElement("div");
    right.className = "ec-top-actions";
    right.innerHTML = `
      <button class="ec-top-icon" data-action="undo" title="Undo (⌘Z)">${icon("undo", 15)}</button>
      <button class="ec-top-icon" data-action="redo" title="Redo (⇧⌘Z)">${icon("redo", 15)}</button>
      <button class="ec-top-text" data-action="tab-queue" title="Render Queue">${icon("render", 14)}<span>Render Queue</span><em id="ec-queue-badge">0</em></button>
      <button class="ec-top-text" data-action="export-frame" title="Export current frame">${icon("export", 14)}<span>Export</span></button>
      <span class="ec-avatar">EC</span>
    `;
    this.topbar.right.appendChild(right);
  }

  private bindEvents(): void {
    document.addEventListener("click", this.onClick);
    document.addEventListener("input", this.onInput);
    document.addEventListener("change", this.onChange);
    document.addEventListener("keydown", this.onKeyDown);
    document.addEventListener("pointerdown", this.onPointerDown);
    document.addEventListener("pointermove", this.onPointerMove);
    document.addEventListener("pointerup", this.onPointerUp);
    document.addEventListener("pointercancel", this.onPointerUp);
    document.addEventListener("focusin", this.onFocusIn);
    document.addEventListener("focusout", this.onCommit);
    document.addEventListener("dblclick", this.onDoubleClick);
  }

  private buildToolbar(): void {
    const toolbar = el("#ec-toolbar");
    toolbar.innerHTML = `
      <div class="ec-toolgroup">
        ${TOOLS.map(
          tool =>
            `<button class="ec-tool-btn${tool.id === this.tool ? " is-active" : ""}" data-tool="${
              tool.id
            }" title="${tool.label} (${tool.key})">${icon(tool.icon, 16)}</button>`
        ).join("")}
      </div>
      <span class="ec-toolbar-sep"></span>
      <span class="ec-toolbar-meta" id="ec-toolbar-meta">1920 × 1080 · 30 fps</span>
      <span class="ec-toolbar-spacer"></span>
      <button class="ec-toolbar-btn${this.showGuides ? " is-on" : ""}" data-action="toggle-guides" title="Safe guides">${icon(
        "guide",
        15
      )}</button>
      <button class="ec-toolbar-btn${this.showGraph ? " is-on" : ""}" data-action="toggle-graph" title="Graph editor">${icon(
        "graph",
        15
      )}</button>
      <button class="ec-autokey${this.autoKey ? " is-on" : ""}" data-action="toggle-autokey" title="Auto-keyframe">${icon(
        "stopwatch",
        13
      )}<span>Auto-key</span></button>
      <select class="ec-select ec-quality" id="ec-quality" data-quality title="Preview resolution">
        <option value="1"${this.previewScale === 1 ? " selected" : ""}>Full</option>
        <option value="0.75"${this.previewScale === 0.75 ? " selected" : ""}>3/4</option>
        <option value="0.5"${this.previewScale === 0.5 ? " selected" : ""}>1/2</option>
        <option value="0.25"${this.previewScale === 0.25 ? " selected" : ""}>1/4</option>
      </select>
      <button class="ec-toolbar-btn" data-action="fit-stage" title="Fit to window">${icon("fit", 15)}</button>
      <button class="ec-toolbar-btn" data-action="comp-settings" title="Composition settings">${icon("gear", 15)}</button>
    `;
  }

  private buildTransport(): void {
    el("#ec-transport").innerHTML = `
      <div class="ec-transport-left">
        <button class="ec-transport-btn" data-action="go-start" title="Go to start (Home)">${icon("toStart", 14)}</button>
        <button class="ec-transport-btn" data-action="step-back" title="Step back (←)">${icon("stepBack", 14)}</button>
        <button class="ec-transport-btn ec-play-btn" id="ec-play-btn" data-action="toggle-play" title="Play / pause (Space)">${icon(
          "play",
          15
        )}</button>
        <button class="ec-transport-btn" data-action="step-forward" title="Step forward (→)">${icon("stepForward", 14)}</button>
        <button class="ec-transport-btn" data-action="go-end" title="Go to end (End)">${icon("toEnd", 14)}</button>
        <button class="ec-transport-btn is-on" data-action="toggle-loop" title="Loop playback">${icon("loop", 14)}</button>
      </div>
      <span class="ec-timecode" id="ec-timecode">00:00:00:00</span>
      <span class="ec-transport-sep">/</span>
      <span class="ec-duration" id="ec-duration">00:00:08:00</span>
      <span class="ec-transport-spacer"></span>
      <span class="ec-comp-badge">${this.currentComp().fps} fps</span>
      <span class="ec-comp-badge" id="ec-stage-zoom">Fit</span>
    `;
  }

  private renderViewerHead(): void {
    const comp = this.currentComp();
    const camera = comp.layers.find(layer => layer.kind === "camera");
    el("#ec-viewer-head").innerHTML = `
      <div class="ec-viewer-tab">
        <span class="ec-viewer-dot"></span>
        <span class="ec-viewer-comp">${escapeHtml(comp.name)}</span>
        <span class="ec-viewer-res">${comp.width} × ${comp.height}</span>
        <span class="ec-viewer-fps">${comp.fps} fps</span>
      </div>
      <span class="ec-spacer"></span>
      ${camera ? `<span class="ec-3d-chip" title="3D camera composition">${icon("orbit", 12)} 3D</span>` : ""}
      ${comp.transparent ? `<span class="ec-alpha-chip">ALPHA</span>` : ""}
      <button class="ec-icon-btn${this.showGuides ? " is-on" : ""}" data-action="toggle-guides" title="Safe guides">${icon(
        "guide",
        14
      )}</button>
      <button class="ec-icon-btn" data-action="comp-settings" title="Composition settings">${icon("gear", 14)}</button>
      <button class="ec-icon-btn" data-action="export-frame" title="Export frame">${icon("export", 14)}</button>
    `;
  }

  /* -------------------------------- lifecycle ------------------------------- */

  private tick = (now: number): void => {
    if (this.playing) {
      if (!this.lastTick) this.lastTick = now;
      const delta = Math.min(0.1, (now - this.lastTick) / 1000);
      this.lastTick = now;
      const comp = this.currentComp();
      let next = this.time + delta;
      if (next >= comp.duration) {
        if (this.loop) next = 0;
        else {
          next = comp.duration;
          this.playing = false;
          this.renderTransport();
        }
      }
      this.time = next;
      this.updatePlaybackUi();
      this.renderStage(true);
    } else {
      this.lastTick = 0;
    }
    requestAnimationFrame(this.tick);
  };

  private currentComp(): Composition {
    return compById(this.project, this.compId) ?? this.project.comps[0];
  }

  private currentLayer(): Layer | null {
    return layerById(this.currentComp(), this.selectedLayerId) ?? null;
  }

  private currentCamera(): Layer | null {
    const comp = this.currentComp();
    return comp.layers.find(layer => layer.kind === "camera" && layer.enabled && isLayerVisible(layer, this.time)) ?? null;
  }

  private propFor(layer: Layer, key: string): Prop | undefined {
    if (key in layer.transform) return layer.transform[key as keyof Layer["transform"]];
    if (layer.camera) {
      if (key === "zoom") return layer.camera.zoom;
      if (key === "focus") return layer.camera.focus;
      if (key === "aperture") return layer.camera.aperture;
    }
    if (layer.light && key === "intensity") return layer.light.intensity;
    return undefined;
  }

  private setTool(tool: Tool): void {
    this.tool = tool;
    this.buildToolbar();
    this.toast(`${TOOLS.find(item => item.id === tool)?.label ?? tool} tool`);
  }

  private setTime(time: number, refreshPanels = false): void {
    const comp = this.currentComp();
    this.time = clamp(time, 0, comp.duration);
    this.updatePlaybackUi();
    this.renderStage();
    if (refreshPanels) {
      this.renderRight();
      this.renderTimeline();
    }
  }

  private togglePlay(): void {
    this.playing = !this.playing;
    if (this.playing) {
      const comp = this.currentComp();
      if (this.time >= comp.duration - 1 / comp.fps) this.time = 0;
      this.lastTick = 0;
    }
    this.renderTransport();
    el("#ec-stage-live").classList.toggle("is-visible", this.playing);
    if (!this.playing) this.renderStage();
  }

  private updatePlaybackUi(): void {
    const comp = this.currentComp();
    const timeText = timecode(this.time, comp.fps);
    const timeElement = maybe<HTMLElement>("#ec-timecode");
    if (timeElement) timeElement.textContent = timeText;
    const playhead = maybe<HTMLElement>("#ec-playhead");
    if (playhead) playhead.style.transform = `translateX(${this.time * this.timelineZoom}px)`;
    const graphPlayhead = maybe<HTMLElement>("#ec-graph-playhead");
    if (graphPlayhead) graphPlayhead.style.transform = `translateX(${(this.time / comp.duration) * 100}%)`;
    const live = maybe<HTMLElement>("#ec-stage-live");
    if (live) live.classList.toggle("is-visible", this.playing);
    this.drawGraph();
  }

  private renderTransport(): void {
    const button = maybe<HTMLElement>("#ec-play-btn");
    if (button) button.innerHTML = this.playing ? icon("pause", 15) : icon("play", 15);
    const comp = this.currentComp();
    const duration = maybe<HTMLElement>("#ec-duration");
    if (duration) duration.textContent = timecode(comp.duration, comp.fps);
    this.updatePlaybackUi();
  }

  private renderAll(): void {
    this.renderTopbarState();
    this.renderToolbarState();
    this.renderViewerHead();
    this.renderLeft();
    this.renderRight();
    this.renderTimeline();
    this.renderTransport();
    this.updatePlaybackUi();
    this.renderStage();
    this.renderStatus();
  }

  private renderTopbarState(): void {
    const comp = this.currentComp();
    const name = maybe<HTMLElement>("#ec-comp-name");
    if (name) name.textContent = comp.name;
    const meta = maybe<HTMLElement>("#ec-comp-meta-chip");
    if (meta) meta.textContent = `${comp.width}×${comp.height} · ${Math.round(comp.duration)}s`;
    const badge = maybe<HTMLElement>("#ec-queue-badge");
    if (badge) badge.textContent = String(this.queue.filter(item => item.status !== "complete").length);
  }

  private renderToolbarState(): void {
    const meta = maybe<HTMLElement>("#ec-toolbar-meta");
    const comp = this.currentComp();
    if (meta) meta.textContent = `${comp.width} × ${comp.height} · ${comp.fps} fps · ${comp.layers.length} layers`;
    const toolbar = maybe("#ec-toolbar");
    if (toolbar) {
      for (const button of toolbar.querySelectorAll<HTMLElement>(".ec-tool-btn")) {
        button.classList.toggle("is-active", button.dataset.tool === this.tool);
      }
    }
  }

  private renderStatus(): void {
    const comp = this.currentComp();
    const layer = this.currentLayer();
    const stats = this.lastStats;
    el("#ec-status").innerHTML = `
      <span class="ec-status-section">${icon("sparkle", 12)} <strong>${escapeHtml(comp.name)}</strong></span>
      <span class="ec-status-divider"></span>
      <span class="ec-status-section">${comp.layers.length} layers</span>
      <span class="ec-status-section">${layer ? escapeHtml(layer.name) : "No layer selected"}</span>
      <span class="ec-status-spacer"></span>
      <span class="ec-status-section">${stats.layers} rendered · ${stats.effects} effects</span>
      <span class="ec-status-section ec-status-render">${stats.ms.toFixed(1)} ms</span>
      <span class="ec-status-section">${stats.threeD} × 3D</span>
      <span class="ec-status-section ec-status-mode">${this.tool.toUpperCase()}</span>
    `;
  }

  private renderStage(playback = false): void {
    const comp = this.currentComp();
    const scale = playback ? Math.min(this.previewScale, 0.3) : this.previewScale;
    const result = renderComposition(this.project, comp, this.time, scale);
    this.stageCanvas.width = result.width;
    this.stageCanvas.height = result.height;
    this.stageCtx.setTransform(1, 0, 0, 1, 0, 0);
    this.stageCtx.clearRect(0, 0, result.width, result.height);
    this.stageCtx.drawImage(result.canvas, 0, 0);
    this.lastStats = {
      ms: result.ms,
      layers: result.layers,
      effects: result.effects,
      threeD: result.threeDLayers
    };
    result.release();
    const meta = maybe<HTMLElement>("#ec-toolbar-meta");
    if (meta) {
      meta.textContent = `${comp.width} × ${comp.height} · ${comp.fps} fps · ${comp.layers.length} layers`;
    }
    const statusRender = maybe<HTMLElement>(".ec-status-render");
    if (statusRender) statusRender.textContent = `${this.lastStats.ms.toFixed(1)} ms`;
  }

  private layoutStage(): void {
    const comp = this.currentComp();
    const rect = this.stageWrap.getBoundingClientRect();
    const availableWidth = Math.max(120, rect.width - 56);
    const availableHeight = Math.max(80, rect.height - 48);
    const ratio = comp.width / comp.height;
    let displayWidth = availableWidth;
    let displayHeight = displayWidth / ratio;
    if (displayHeight > availableHeight) {
      displayHeight = availableHeight;
      displayWidth = displayHeight * ratio;
    }
    this.stageFit = displayWidth / comp.width;
    const frame = maybe<HTMLElement>("#ec-frame");
    const width = Math.round(displayWidth);
    const height = Math.round(displayHeight);
    if (frame && (this.stageSize.width !== width || this.stageSize.height !== height)) {
      frame.style.width = `${width}px`;
      frame.style.height = `${height}px`;
      this.stageSize = { width, height };
    }
    const zoom = maybe<HTMLElement>("#ec-stage-zoom");
    if (zoom) zoom.textContent = `${Math.round(this.stageFit * 100)}%`;
  }

  private applyLayout(): void {
    const app = el("#ec-app");
    app.style.setProperty("--ec-left-width", `${this.layout.left}px`);
    app.style.setProperty("--ec-right-width", `${this.layout.right}px`);
    app.style.setProperty("--ec-lower-height", `${this.layout.lower}px`);
    this.layoutStage();
    this.drawGraph();
  }

  private toast(message: string): void {
    let node = maybe<HTMLElement>(".ec-toast");
    if (!node) {
      node = document.createElement("div");
      node.className = "ec-toast";
      document.body.appendChild(node);
    }
    node.textContent = message;
    node.classList.add("is-visible");
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => node?.classList.remove("is-visible"), 2200);
  }

  private pushHistory(): void {
    this.history.push(JSON.stringify(this.project));
    if (this.history.length > 60) this.history.shift();
    this.future = [];
  }

  private beginGesture(): void {
    this.gestureSnapshot = JSON.stringify(this.project);
  }

  private endGesture(): void {
    if (!this.gestureSnapshot) return;
    if (this.gestureSnapshot !== JSON.stringify(this.project)) {
      this.history.push(this.gestureSnapshot);
      if (this.history.length > 60) this.history.shift();
      this.future = [];
    }
    this.gestureSnapshot = null;
  }

  private undo(): void {
    const snapshot = this.history.pop();
    if (!snapshot) {
      this.toast("Nothing to undo");
      return;
    }
    this.future.push(JSON.stringify(this.project));
    this.applySnapshot(snapshot);
    this.toast("Undo");
  }

  private redo(): void {
    const snapshot = this.future.pop();
    if (!snapshot) {
      this.toast("Nothing to redo");
      return;
    }
    this.history.push(JSON.stringify(this.project));
    this.applySnapshot(snapshot);
    this.toast("Redo");
  }

  private applySnapshot(snapshot: string): void {
    this.project = JSON.parse(snapshot) as Project;
    if (!compById(this.project, this.compId)) this.compId = this.project.comps[0].id;
    const comp = this.currentComp();
    if (!layerById(comp, this.selectedLayerId)) this.selectedLayerId = comp.layers[0]?.id ?? null;
    this.time = clamp(this.time, 0, comp.duration);
    this.renderAll();
  }

  private onFocusIn = (event: FocusEvent): void => {
    const target = event.target as HTMLElement;
    if (!this.editSnapshot && target.matches("input, textarea, select")) {
      this.editSnapshot = JSON.stringify(this.project);
    }
  };

  private onCommit = (): void => {
    if (!this.editSnapshot) return;
    if (this.editSnapshot !== JSON.stringify(this.project)) {
      this.history.push(this.editSnapshot);
      if (this.history.length > 60) this.history.shift();
      this.future = [];
    }
    this.editSnapshot = null;
  };

  /* ---------------------------------- panels -------------------------------- */

  private renderLeftTabs(): void {
    const tabs: Array<{ id: LeftTab; label: string; icon: string; count?: number }> = [
      { id: "project", label: "Project", icon: "folder" },
      { id: "effects", label: "Effects", icon: "effects", count: EFFECTS.length },
      { id: "queue", label: "Queue", icon: "render", count: this.queue.length }
    ];
    el("#ec-left-tabs").innerHTML = tabs
      .map(
        tab => `<button class="ec-panel-tab${this.leftTab === tab.id ? " is-active" : ""}" data-ltab="${tab.id}">${icon(
          tab.icon,
          13
        )}<span>${tab.label}</span>${tab.count !== undefined ? `<em>${tab.count}</em>` : ""}</button>`
      )
      .join("");
  }

  private renderLeft(): void {
    this.renderLeftTabs();
    const body = el("#ec-left-body");
    if (this.leftTab === "project") body.innerHTML = this.projectMarkup();
    else if (this.leftTab === "effects") body.innerHTML = this.effectsMarkup();
    else body.innerHTML = this.queueMarkup();
  }

  private thumbFor(comp: Composition): string {
    const cached = this.thumbs.get(comp.id);
    if (cached) return cached;
    this.queueThumbnail(comp);
    return PLACEHOLDER_THUMB;
  }

  private queueThumbnail(comp: Composition): void {
    if (this.thumbs.has(comp.id) || this.thumbQueue.includes(comp.id)) return;
    this.thumbQueue.push(comp.id);
    this.pumpThumbnails();
  }

  private pumpThumbnails(): void {
    if (this.thumbBusy || !this.thumbQueue.length) return;
    const id = this.thumbQueue.shift()!;
    const comp = this.project.comps.find(item => item.id === id);
    if (!comp) {
      this.pumpThumbnails();
      return;
    }
    this.thumbBusy = true;
    window.setTimeout(() => {
      this.thumbBusy = false;
      const live = this.project.comps.find(item => item.id === id);
      if (!live || this.thumbs.has(id)) {
        this.pumpThumbnails();
        return;
      }
      const url = compThumbnail(this.project, live, 280);
      this.thumbs.set(id, url);
      for (const image of document.querySelectorAll<HTMLImageElement>(`img[data-thumb="${id}"]`)) {
        image.src = url;
      }
      this.pumpThumbnails();
    }, 40);
  }

  private projectMarkup(): string {
    const search = this.projectSearch.trim().toLowerCase();
    const comps = this.project.comps.filter(comp => comp.name.toLowerCase().includes(search));
    const cards = comps
      .map(
        comp => `<button class="ec-comp-card${comp.id === this.compId ? " is-active" : ""}" data-comp-id="${comp.id}">
          <span class="ec-comp-thumb"><img data-thumb="${comp.id}" src="${this.thumbFor(comp)}" alt=""></span>
          <span class="ec-comp-card-name">${escapeHtml(comp.name)}</span>
          <span class="ec-comp-card-meta">${comp.width}×${comp.height} · ${Math.round(comp.duration)}s</span>
        </button>`
      )
      .join("");
    const footage = FOOTAGE_PRESETS.map(
      preset => `<button class="ec-footage-item" data-footage="${preset.id}" title="Add ${preset.label} as a layer">
        <span class="ec-footage-thumb ec-footage-thumb--${preset.id}"></span>
        <span class="ec-footage-label">${preset.label}</span>
      </button>`
    ).join("");
    return `
      <div class="ec-search">
        <span class="ec-search-icon">${icon("search", 13)}</span>
        <input data-search="project" placeholder="Search project…" value="${escapeHtml(this.projectSearch)}">
      </div>
      <div class="ec-section-head">
        <span>Compositions</span>
        <span class="ec-count">${this.project.comps.length}</span>
        <button class="ec-icon-btn" data-action="new-comp" title="New composition">${icon("plus", 13)}</button>
      </div>
      <div class="ec-project-grid">${cards || `<p class="ec-empty">No compositions match “${escapeHtml(search)}”.</p>`}</div>
      <div class="ec-section-head">
        <span>Footage</span>
        <span class="ec-count">${FOOTAGE_PRESETS.length}</span>
        <button class="ec-icon-btn" data-action="import-footage" title="Import footage">${icon("plus", 13)}</button>
      </div>
      <div class="ec-footage-list">${footage}</div>
      <div class="ec-panel-foot">
        <span>${this.project.comps.length} comps · ${this.project.comps.reduce(
          (total, comp) => total + comp.layers.length,
          0
        )} layers</span>
        <button class="ec-link-btn" data-action="queue-add">Add to Render Queue</button>
      </div>
    `;
  }

  private effectsMarkup(): string {
    const query = this.effectsSearch.trim().toLowerCase();
    const categories: Array<EffectCategory | "All"> = ["All", ...EFFECT_CATEGORY_ORDER];
    const chips = categories
      .map(category => {
        const count =
          category === "All" ? EFFECTS.length : EFFECTS.filter(effect => effect.category === category).length;
        return `<button class="ec-chip${this.effectCategory === category ? " is-active" : ""}" data-effect-category="${category}">${category}<em>${count}</em></button>`;
      })
      .join("");
    const filtered = EFFECTS.filter(effect => {
      if (this.effectCategory !== "All" && effect.category !== this.effectCategory) return false;
      if (!query) return true;
      return (
        effect.name.toLowerCase().includes(query) ||
        effect.category.toLowerCase().includes(query) ||
        effect.blurb.toLowerCase().includes(query)
      );
    });
    const layer = this.currentLayer();
    const groups = EFFECT_CATEGORY_ORDER.map(category => {
      const effects = filtered.filter(effect => effect.category === category);
      if (!effects.length) return "";
      return `<div class="ec-fx-group">
        <div class="ec-fx-group-head">${category}<em>${effects.length}</em></div>
        ${effects
          .map(
            effect => `<button class="ec-effect-item" data-effect-id="${effect.id}" title="${escapeHtml(effect.blurb)}">
              <span class="ec-effect-item-name">${escapeHtml(effect.name)}</span>
              <span class="ec-effect-item-meta">${effect.params.length} params</span>
            </button>`
          )
          .join("")}
      </div>`;
    }).join("");
    return `
      <div class="ec-search">
        <span class="ec-search-icon">${icon("search", 13)}</span>
        <input data-search="effects" placeholder="Search effects…" value="${escapeHtml(this.effectsSearch)}">
      </div>
      <div class="ec-target">
        <span class="ec-target-label">Add to</span>
        <span class="ec-target-name">${layer ? escapeHtml(layer.name) : "no layer selected"}</span>
      </div>
      <div class="ec-chips">${chips}</div>
      <div class="ec-fx-library">${groups || `<p class="ec-empty">No effects match “${escapeHtml(query)}”.</p>`}</div>
      <div class="ec-panel-foot">
        <span>${filtered.length} of ${EFFECTS.length} effects</span>
        <span class="ec-foot-hint">${layer ? "Click to add" : "Select a layer"}</span>
      </div>
    `;
  }

  private queueMarkup(): string {
    const items = this.queue
      .map(
        item => `<div class="ec-queue-item" data-queue-id="${item.id}">
          <div class="ec-queue-top">
            <span class="ec-queue-name">${escapeHtml(item.name)}</span>
            <span class="ec-status ec-status--${item.status}">${item.status === "complete" ? "Complete" : item.status === "rendering" ? "Rendering" : "Queued"}</span>
          </div>
          <div class="ec-queue-meta">${escapeHtml(item.output)} · PNG + .aeproj.json</div>
          <div class="ec-progress"><span style="width:${item.progress}%"></span></div>
          <div class="ec-queue-bottom">
            <span>${Math.round(item.progress)}%</span>
            <button class="ec-icon-btn" data-action="queue-remove" data-queue="${item.id}" title="Remove">${icon(
              "trash",
              12
            )}</button>
          </div>
        </div>`
      )
      .join("");
    return `
      <div class="ec-section-head">
        <span>Render Queue</span>
        <span class="ec-count">${this.queue.length}</span>
        <button class="ec-icon-btn" data-action="queue-add" title="Add current comp">${icon("plus", 13)}</button>
      </div>
      <div class="ec-queue-list">${items || `<p class="ec-empty">Queue a composition, then render a 4×3 contact sheet plus the project file.</p>`}</div>
      <div class="ec-queue-foot">
        <button class="ec-btn" data-action="queue-add">Add current comp</button>
        <button class="ec-btn ec-btn--primary" data-action="queue-render-all">Render</button>
      </div>
      <div class="ec-panel-foot">
        <span>${this.queue.filter(item => item.status === "complete").length} rendered</span>
        <button class="ec-link-btn" data-action="queue-clear">Clear completed</button>
      </div>
    `;
  }

  private renderRightTabs(): void {
    const tabs: Array<{ id: RightTab; label: string }> = [
      { id: "properties", label: "Properties" },
      { id: "controls", label: "Effect Controls" },
      { id: "info", label: "Info" }
    ];
    el("#ec-right-tabs").innerHTML = tabs
      .map(
        tab => `<button class="ec-panel-tab${this.rightTab === tab.id ? " is-active" : ""}" data-rtab="${tab.id}">${tab.label}</button>`
      )
      .join("");
  }

  private renderRight(): void {
    this.renderRightTabs();
    const body = el("#ec-right-body");
    if (this.rightTab === "properties") body.innerHTML = this.propertiesMarkup();
    else if (this.rightTab === "controls") body.innerHTML = this.effectControlsMarkup();
    else body.innerHTML = this.infoMarkup();
  }

  private propertiesMarkup(): string {
    const comp = this.currentComp();
    const layer = this.currentLayer();
    if (!layer) {
      return `
        <div class="ec-empty-panel">
          ${icon("layers", 22)}
          <p>No layer selected.</p>
          <p class="ec-muted">Select a layer in the timeline, or create one from the toolbar.</p>
          <button class="ec-btn" data-action="add-layer" data-kind="text">${icon("text", 13)} New text layer</button>
        </div>
        <div class="ec-group">
          <div class="ec-group-head">Composition</div>
          <div class="ec-kv"><span>Name</span><strong>${escapeHtml(comp.name)}</strong></div>
          <div class="ec-kv"><span>Frame size</span><strong>${comp.width} × ${comp.height}</strong></div>
          <div class="ec-kv"><span>Duration</span><strong>${comp.duration}s</strong></div>
          <div class="ec-kv"><span>Frame rate</span><strong>${comp.fps} fps</strong></div>
          <div class="ec-kv"><span>Layers</span><strong>${comp.layers.length}</strong></div>
          <div class="ec-kv"><span>3D shadows</span><strong>${comp.shadows ? "On" : "Off"}</strong></div>
        </div>
      `;
    }
    const transformRows = TRANSFORM_PROPS.map(meta => this.propRow(layer, meta)).join("");
    const cameraRows =
      layer.camera !== undefined
        ? `<div class="ec-group">
            <div class="ec-group-head">Camera Options</div>
            ${CAMERA_PROPS.map(meta => this.propRow(layer, meta)).join("")}
          </div>`
        : "";
    const lightRows =
      layer.light !== undefined
        ? `<div class="ec-group">
            <div class="ec-group-head">Light Options</div>
            ${LIGHT_PROPS.map(meta => this.propRow(layer, meta)).join("")}
            <div class="ec-field">
              <label>Type</label>
              <select data-light="type">
                ${["spot", "point", "parallel"]
                  .map(type => `<option value="${type}"${layer.light!.type === type ? " selected" : ""}>${type}</option>`)
                  .join("")}
              </select>
            </div>
            <div class="ec-field">
              <label>Color</label>
              <input type="color" data-light-color value="${layer.light.color}">
            </div>
            <label class="ec-check"><input type="checkbox" data-light-shadow ${
              layer.light.shadow ? "checked" : ""
            }><span>Cast shadows</span></label>
          </div>`
        : "";
    const parentOptions = comp.layers
      .filter(item => item.id !== layer.id && item.kind !== "camera" && item.kind !== "light")
      .map(item => `<option value="${item.id}"${layer.parent === item.id ? " selected" : ""}>${escapeHtml(item.name)}</option>`)
      .join("");
    return `
      <div class="ec-right-head">
        <span class="ec-layer-kind">${icon(this.kindIcon(layer.kind), 15)}</span>
        <input class="ec-layer-name-input" data-layer-name value="${escapeHtml(layer.name)}" aria-label="Layer name">
        <button class="ec-icon-btn" data-action="delete-layer" title="Delete layer">${icon("trash", 13)}</button>
      </div>
      <div class="ec-right-meta">
        <span class="ec-kind-chip">${escapeHtml(this.kindLabel(layer.kind))}</span>
        ${layer.threeD ? `<span class="ec-kind-chip">3D</span>` : ""}
        <span class="ec-kind-chip">${layer.effects.length} effects</span>
        <span class="ec-kind-chip">${layer.duration.toFixed(2)}s</span>
      </div>
      <div class="ec-group">
        <div class="ec-group-head">Transform <span class="ec-group-hint">${layer.parent ? "parented" : ""}</span></div>
        ${transformRows}
      </div>
      ${this.contentMarkup(layer)}
      ${cameraRows}
      ${lightRows}
      <div class="ec-group">
        <div class="ec-group-head">Layer</div>
        <div class="ec-field">
          <label>Blend mode</label>
          <select data-layer-blend>
            ${BLEND_MODES.map(
              mode => `<option value="${mode.id}"${layer.blend === mode.id ? " selected" : ""}>${mode.label}</option>`
            ).join("")}
          </select>
        </div>
        <div class="ec-field">
          <label>Track matte</label>
          <select data-layer-matte>
            ${MATTES.map(
              matte => `<option value="${matte.id}"${layer.matte === matte.id ? " selected" : ""}>${matte.label}</option>`
            ).join("")}
          </select>
        </div>
        <div class="ec-field">
          <label>Parent</label>
          <select data-layer-parent>
            <option value="">None</option>
            ${parentOptions}
          </select>
        </div>
        <div class="ec-field-row">
          <div class="ec-field">
            <label>In point</label>
            <input type="number" data-layer-time="start" value="${layer.start.toFixed(2)}" step="0.1" min="0">
          </div>
          <div class="ec-field">
            <label>Duration</label>
            <input type="number" data-layer-time="duration" value="${layer.duration.toFixed(2)}" step="0.1" min="0.1">
          </div>
        </div>
        <label class="ec-check"><input type="checkbox" data-layer-flag="threeD" ${
          layer.threeD ? "checked" : ""
        }><span>3D layer</span></label>
        <label class="ec-check"><input type="checkbox" data-layer-flag="motionBlur" ${
          layer.motionBlur ? "checked" : ""
        }><span>Motion blur</span></label>
        <label class="ec-check"><input type="checkbox" data-layer-flag="enabled" ${
          layer.enabled ? "checked" : ""
        }><span>Visible</span></label>
        <div class="ec-color-row">
          <span>Label color</span>
          ${LAYER_COLORS.map(
            color =>
              `<button class="ec-color-dot${layer.color === color.value ? " is-active" : ""}" style="--dot:${color.value}" data-layer-color="${color.value}" title="${color.label}"></button>`
          ).join("")}
        </div>
      </div>
      <div class="ec-right-actions">
        <button class="ec-btn" data-action="queue-add">${icon("render", 13)} Add comp to queue</button>
        <button class="ec-btn" data-action="duplicate-layer">${icon("copy", 13)} Duplicate</button>
      </div>
    `;
  }

  private propRow(layer: Layer, meta: ReturnType<typeof metaFor>): string {
    const target = this.propFor(layer, meta.key);
    if (!target) return "";
    const value = evaluateProp(target, this.time);
    const animated = target.keys.length > 0;
    const onKey = target.keys.some(key => Math.abs(key.time - this.time) <= 1 / FPS / 2);
    return `
      <div class="ec-prop${this.selectedPropKey === meta.key ? " is-selected" : ""}" data-prop-row="${meta.key}">
        <button class="ec-prop-label" data-action="select-prop" data-key="${meta.key}" title="Select for graph editor">${meta.label}</button>
        <div class="ec-prop-field">
          <input type="number" data-prop="${meta.key}" value="${formatNumber(value, meta.step)}" step="${meta.step}" min="${meta.min}" max="${meta.max}">
          <span class="ec-prop-unit">${meta.unit}</span>
        </div>
        <button class="ec-icon-btn ec-anim-btn${animated ? " is-on" : ""}" data-action="toggle-anim" data-key="${meta.key}" title="Toggle animation">${icon(
          "stopwatch",
          12
        )}</button>
        <button class="ec-icon-btn ec-kf-btn${onKey ? " is-on" : ""}" data-action="add-key" data-key="${meta.key}" title="Add / remove keyframe">${icon(
          onKey ? "keyframeFilled" : "keyframe",
          12
        )}</button>
        <button class="ec-fx-toggle${target.expressionOn ? " is-on" : ""}" data-action="toggle-expression" data-key="${meta.key}" title="Expression">fx</button>
      </div>
      ${
        target.expressionOn
          ? `<textarea class="ec-expression" data-expression="${meta.key}" rows="2" spellcheck="false" placeholder="e.g. wiggle(2, 30)">${escapeHtml(
              target.expression
            )}</textarea>`
          : ""
      }
    `;
  }

  private contentMarkup(layer: Layer): string {
    if (layer.kind === "text" && layer.text) {
      const text = layer.text;
      return `<div class="ec-group">
        <div class="ec-group-head">Text</div>
        <label class="ec-field ec-field--block">
          <span>Source text</span>
          <textarea data-content="text" rows="3" spellcheck="false">${escapeHtml(text.text)}</textarea>
        </label>
        ${this.numberField("size", "Size", text.size, 1, "px")}
        <div class="ec-field"><label>Font</label>
          <select data-content-select="weight">
            ${[300, 400, 500, 600, 700, 800, 900]
              .map(weight => `<option value="${weight}"${text.weight === weight ? " selected" : ""}>${weight}</option>`)
              .join("")}
          </select>
        </div>
        ${this.numberField("tracking", "Tracking", text.tracking, 1, "px")}
        ${this.numberField("leading", "Leading", text.leading, 1, "%")}
        <div class="ec-field"><label>Alignment</label>
          <select data-content-select="align">
            ${["left", "center", "right"]
              .map(align => `<option value="${align}"${text.align === align ? " selected" : ""}>${align}</option>`)
              .join("")}
          </select>
        </div>
        <div class="ec-field-row">
          <div class="ec-color-field"><label>Color</label><input type="color" data-content-color="color" value="${text.color}"></div>
          <div class="ec-color-field"><label>Gradient</label><input type="color" data-content-color="colorB" value="${text.colorB}"></div>
        </div>
        <label class="ec-check"><input type="checkbox" data-content-flag="gradient" ${text.gradient ? "checked" : ""}><span>Gradient fill</span></label>
      </div>`;
    }
    if (layer.kind === "shape" && layer.shape) {
      const shape = layer.shape;
      return `<div class="ec-group">
        <div class="ec-group-head">Shape</div>
        <div class="ec-field"><label>Type</label>
          <select data-content-select="shape">
            ${["rect", "ellipse", "star", "line"]
              .map(type => `<option value="${type}"${shape.shape === type ? " selected" : ""}>${type}</option>`)
              .join("")}
          </select>
        </div>
        ${this.numberField("width", "Width", shape.width, 1, "px")}
        ${this.numberField("height", "Height", shape.height, 1, "px")}
        ${shape.shape === "rect" ? this.numberField("radius", "Roundness", shape.radius, 1, "px") : ""}
        ${shape.shape === "star"
          ? `${this.numberField("points", "Points", shape.points, 1, "")}${this.numberField(
              "innerRatio",
              "Inner radius",
              shape.innerRatio,
              0.01,
              ""
            )}`
          : ""}
        <div class="ec-field-row">
          <div class="ec-color-field"><label>Fill A</label><input type="color" data-content-color="colorA" value="${shape.colorA}"></div>
          <div class="ec-color-field"><label>Fill B</label><input type="color" data-content-color="colorB" value="${shape.colorB}"></div>
        </div>
        ${this.numberField("angle", "Gradient angle", shape.angle, 1, "°")}
        <label class="ec-check"><input type="checkbox" data-content-flag="stroke" ${shape.stroke ? "checked" : ""}><span>Stroke only</span></label>
        ${shape.stroke ? this.numberField("strokeWidth", "Stroke width", shape.strokeWidth, 0.5, "px") : ""}
      </div>`;
    }
    if (layer.kind === "solid" && layer.solid) {
      return `<div class="ec-group">
        <div class="ec-group-head">Solid</div>
        <div class="ec-field-row">
          <div class="ec-color-field"><label>Color A</label><input type="color" data-content-color="colorA" value="${layer.solid.colorA}"></div>
          <div class="ec-color-field"><label>Color B</label><input type="color" data-content-color="colorB" value="${layer.solid.colorB}"></div>
        </div>
        ${this.numberField("angle", "Gradient angle", layer.solid.angle, 1, "°")}
      </div>`;
    }
    if (layer.kind === "footage") {
      return `<div class="ec-group">
        <div class="ec-group-head">Footage</div>
        <div class="ec-field"><label>Preset</label>
          <select data-footage-select>
            ${FOOTAGE_PRESETS.map(
              preset =>
                `<option value="${preset.id}"${layer.footage === preset.id ? " selected" : ""}>${preset.label}</option>`
            ).join("")}
          </select>
        </div>
        <div class="ec-field"><label>Imported</label><strong class="ec-muted">${
          layer.image ? "Yes" : "No"
        }</strong></div>
        <button class="ec-btn" data-action="import-footage">${icon("image", 13)} Replace with image…</button>
      </div>`;
    }
    if (layer.kind === "comp") {
      return `<div class="ec-group">
        <div class="ec-group-head">Pre-composition</div>
        <div class="ec-field"><label>Source</label>
          <select data-comp-source>
            ${this.project.comps
              .filter(comp => comp.id !== layer.compId)
              .map(comp => `<option value="${comp.id}"${layer.compId === comp.id ? " selected" : ""}>${escapeHtml(comp.name)}</option>`)
              .join("")}
          </select>
        </div>
      </div>`;
    }
    if (layer.kind === "adjustment") {
      return `<div class="ec-group">
        <div class="ec-group-head">Adjustment</div>
        <p class="ec-muted">Effects on this layer are applied to every layer below it in the stack.</p>
      </div>`;
    }
    return "";
  }

  private numberField(key: string, label: string, value: number, step: number, unit: string): string {
    return `<div class="ec-field">
      <label>${label}</label>
      <div class="ec-inline-input">
        <input type="number" data-content="${key}" value="${formatNumber(value, step)}" step="${step}">
        <span class="ec-prop-unit">${unit}</span>
      </div>
    </div>`;
  }

  private effectControlsMarkup(): string {
    const layer = this.currentLayer();
    if (!layer) {
      return `<div class="ec-empty-panel">
        ${icon("effects", 22)}
        <p>No layer selected.</p>
        <p class="ec-muted">Select a layer, then add effects from the Effects &amp; Presets panel.</p>
      </div>`;
    }
    if (!layer.effects.length) {
      return `<div class="ec-right-head">
        <span class="ec-layer-kind">${icon("effects", 15)}</span>
        <span class="ec-right-title">${escapeHtml(layer.name)}</span>
        <button class="ec-icon-btn" data-action="show-effects" title="Browse effects">${icon("plus", 14)}</button>
      </div>
      <div class="ec-empty-panel">
        ${icon("sparkle", 22)}
        <p>No effects on this layer yet.</p>
        <button class="ec-btn ec-btn--primary" data-action="show-effects">${icon("effects", 13)} Add an effect</button>
      </div>`;
    }
    const cards = layer.effects
      .map((effect, index) => {
        const def = effectById(effect.effectId);
        if (!def) {
          return `<div class="ec-effect-card is-missing" data-effect-row="${effect.id}">
            <header><span class="ec-effect-title">Missing effect</span>
            <button class="ec-icon-btn" data-action="fx-remove" data-fx="${effect.id}">${icon("close", 12)}</button></header>
            <p class="ec-muted">${escapeHtml(effect.effectId)}</p>
          </div>`;
        }
        const params = { ...defaultEffectParams(effect.effectId), ...effect.params };
        const controls = def.params
          .map(param => {
            const value = params[param.key] ?? param.value;
            return `<div class="ec-fx-param">
              <div class="ec-fx-param-head">
                <span>${escapeHtml(param.label)}</span>
                <span class="ec-fx-value" data-fxout="${effect.id}:${param.key}">${formatNumber(value, param.step)}${param.unit ?? ""}</span>
              </div>
              <div class="ec-fx-param-inputs">
                <input type="range" data-fx-param="${effect.id}:${param.key}" min="${param.min}" max="${param.max}" step="${param.step}" value="${value}">
                <input type="number" class="ec-fx-number" data-fx-number="${effect.id}:${param.key}" min="${param.min}" max="${param.max}" step="${param.step}" value="${formatNumber(value, param.step)}">
              </div>
            </div>`;
          })
          .join("");
        return `<div class="ec-effect-card" data-effect-row="${effect.id}">
          <header>
            <label class="ec-fx-enable"><input type="checkbox" data-fx-enabled="${effect.id}" ${
              effect.enabled ? "checked" : ""
            }><i></i></label>
            <span class="ec-effect-title">${escapeHtml(def.name)}</span>
            <span class="ec-effect-index">${index + 1}</span>
            <button class="ec-icon-btn" data-action="fx-up" data-fx="${effect.id}" title="Move up">${icon("chevronLeft", 12)}</button>
            <button class="ec-icon-btn" data-action="fx-down" data-fx="${effect.id}" title="Move down">${icon("chevronRight", 12)}</button>
            <button class="ec-icon-btn" data-action="fx-remove" data-fx="${effect.id}" title="Remove effect">${icon(
              "close",
              12
            )}</button>
          </header>
          <p class="ec-effect-blurb">${escapeHtml(def.blurb)}</p>
          <div class="ec-fx-params">${controls || `<p class="ec-muted">No parameters.</p>`}</div>
        </div>`;
      })
      .join("");
    return `<div class="ec-right-head">
        <span class="ec-layer-kind">${icon("effects", 15)}</span>
        <span class="ec-right-title">${escapeHtml(layer.name)}</span>
        <span class="ec-count">${layer.effects.length}</span>
        <button class="ec-icon-btn" data-action="show-effects" title="Add effect">${icon("plus", 14)}</button>
      </div>
      <div class="ec-fx-stack">${cards}</div>`;
  }

  private infoMarkup(): string {
    const comp = this.currentComp();
    const layer = this.currentLayer();
    const prop = layer ? this.propFor(layer, this.selectedPropKey) : undefined;
    const keyCount = prop?.keys.length ?? 0;
    return `
      <div class="ec-group">
        <div class="ec-group-head">Composition</div>
        <div class="ec-kv"><span>Name</span><strong>${escapeHtml(comp.name)}</strong></div>
        <div class="ec-kv"><span>Frame size</span><strong>${comp.width} × ${comp.height}</strong></div>
        <div class="ec-kv"><span>Duration</span><strong>${timecode(comp.duration, comp.fps)}</strong></div>
        <div class="ec-kv"><span>Frame rate</span><strong>${comp.fps} fps</strong></div>
        <div class="ec-kv"><span>Background</span><strong>${comp.transparent ? "Transparent" : comp.bg}</strong></div>
        <div class="ec-kv"><span>Shadows</span><strong>${comp.shadows ? "On" : "Off"}</strong></div>
      </div>
      <div class="ec-group">
        <div class="ec-group-head">Selection</div>
        <div class="ec-kv"><span>Layer</span><strong>${layer ? escapeHtml(layer.name) : "—"}</strong></div>
        <div class="ec-kv"><span>Kind</span><strong>${layer ? this.kindLabel(layer.kind) : "—"}</strong></div>
        <div class="ec-kv"><span>Property</span><strong>${prop ? escapeHtml(this.selectedPropKey) : "—"}</strong></div>
        <div class="ec-kv"><span>Keyframes</span><strong>${keyCount}</strong></div>
        <div class="ec-kv"><span>Effects</span><strong>${layer?.effects.length ?? 0}</strong></div>
      </div>
      <div class="ec-group">
        <div class="ec-group-head">Render</div>
        <div class="ec-kv"><span>Last frame</span><strong>${this.lastStats.ms.toFixed(2)} ms</strong></div>
        <div class="ec-kv"><span>Layers drawn</span><strong>${this.lastStats.layers}</strong></div>
        <div class="ec-kv"><span>Effects applied</span><strong>${this.lastStats.effects}</strong></div>
        <div class="ec-kv"><span>3D layers</span><strong>${this.lastStats.threeD}</strong></div>
        <div class="ec-kv"><span>Preview</span><strong>${Math.round(this.previewScale * 100)}%</strong></div>
      </div>
      <div class="ec-group">
        <div class="ec-group-head">Project</div>
        <div class="ec-kv"><span>Name</span><strong>${escapeHtml(this.project.name)}</strong></div>
        <div class="ec-kv"><span>Compositions</span><strong>${this.project.comps.length}</strong></div>
        <div class="ec-kv"><span>Effects library</span><strong>${EFFECTS.length}</strong></div>
        <div class="ec-kv"><span>Auto-keyframe</span><strong>${this.autoKey ? "On" : "Off"}</strong></div>
      </div>
      <div class="ec-group">
        <div class="ec-group-head">Expressions</div>
        <p class="ec-hint">Enable <strong>fx</strong> on any property, then use <code>time</code>, <code>value</code>, <code>wiggle(freq, amp)</code>, <code>loopOut()</code>, <code>linear()</code>, <code>ease()</code> or <code>clamp()</code>.</p>
      </div>
    `;
  }

  /* -------------------------------- timeline -------------------------------- */

  private renderTimeline(): void {
    const comp = this.currentComp();
    const zoom = this.timelineZoom;
    const trackWidth = Math.max(comp.duration * zoom, comp.duration * zoom);
    const tickStep = comp.duration > 12 ? 2 : 1;
    const ticks: string[] = [];
    for (let second = 0; second <= comp.duration + 0.001; second += tickStep) {
      ticks.push(`<span class="ec-tick" style="left:${second * zoom}px"><em>${second}s</em></span>`);
    }
    const rows = comp.layers
      .map(layer => this.layerRowMarkup(layer, zoom))
      .join("");
    const lower = maybe<HTMLElement>("#ec-lower");
    const lowerHeight = lower?.getBoundingClientRect().height ?? 330;
    el("#ec-timeline").innerHTML = `
      <div class="ec-tl-head">
        <div class="ec-tl-tabs">
          <button class="ec-tl-tab is-active">Timeline</button>
          <button class="ec-tl-tab${this.showGraph ? " is-active" : ""}" data-action="toggle-graph">Graph Editor</button>
        </div>
        <span class="ec-tl-comp">${escapeHtml(comp.name)}</span>
        <span class="ec-spacer"></span>
        <span class="ec-tl-keycount">${this.totalKeyframes(comp)} keyframes</span>
        <button class="ec-icon-btn" data-action="zoom-out" title="Zoom out">${icon("minus", 12)}</button>
        <input class="ec-tl-zoom" type="range" data-zoom min="28" max="260" step="1" value="${zoom}">
        <button class="ec-icon-btn" data-action="zoom-in" title="Zoom in">${icon("plus", 12)}</button>
        <button class="ec-icon-btn" data-action="add-layer-menu" title="New layer">${icon("plus", 13)}</button>
      </div>
      <div class="ec-tl-scroll" id="ec-tl-scroll" style="height:${Math.max(96, lowerHeight - (this.showGraph ? 196 : 40))}px">
        <div class="ec-tl-content" style="--ec-track-width:${trackWidth}px">
          <div class="ec-tl-ruler-row">
            <div class="ec-tl-corner"><span>Layers</span><span class="ec-tl-corner-count">${comp.layers.length}</span></div>
            <div class="ec-ruler" id="ec-ruler" data-zoom="${zoom}" style="width:${trackWidth}px">
              ${ticks.join("")}
            </div>
          </div>
          ${rows}
          <div class="ec-playhead" id="ec-playhead" style="left:300px;transform:translateX(${this.time * zoom}px)"></div>
        </div>
      </div>
      <div class="ec-graph" id="ec-graph-wrap"${this.showGraph ? "" : " hidden"}>
        <div class="ec-graph-head">
          <span class="ec-graph-title">${icon("graph", 12)} Graph Editor</span>
          <span class="ec-graph-prop">${this.graphLabel()}</span>
          <span class="ec-spacer"></span>
          <button class="ec-graph-mode${this.graphMode === "value" ? " is-active" : ""}" data-graph-mode="value">Value</button>
          <button class="ec-graph-mode${this.graphMode === "speed" ? " is-active" : ""}" data-graph-mode="speed">Speed</button>
        </div>
        <div class="ec-graph-body" id="ec-graph-body">
          <canvas id="ec-graph"></canvas>
          <div class="ec-graph-line" id="ec-graph-playhead"></div>
        </div>
      </div>
    `;
    this.drawGraph();
  }

  private totalKeyframes(comp: Composition): number {
    return comp.layers.reduce(
      (total, layer) =>
        total +
        Object.values(layer.transform).reduce((sum, item) => sum + item.keys.length, 0) +
        (layer.camera ? layer.camera.zoom.keys.length + layer.camera.focus.keys.length + layer.camera.aperture.keys.length : 0) +
        (layer.light ? layer.light.intensity.keys.length : 0),
      0
    );
  }

  private layerRowMarkup(layer: Layer, zoom: number): string {
    const selected = layer.id === this.selectedLayerId;
    const expanded = this.expandedLayers.has(layer.id);
    const props = [...TRANSFORM_PROPS];
    if (layer.camera) props.push(...CAMERA_PROPS);
    if (layer.light) props.push(...LIGHT_PROPS);
    const propRows = expanded
      ? props
          .map(meta => {
            const target = this.propFor(layer, meta.key);
            if (!target) return "";
            const value = evaluateProp(target, this.time);
            const keys = target.keys
              .map(
                key =>
                  `<button class="ec-kf" data-kf="${key.id}" data-key="${meta.key}" data-layer="${layer.id}" style="left:${
                    key.time * zoom
                  }px" title="${key.time.toFixed(2)}s · ${key.interp}"></button>`
              )
              .join("");
            return `<div class="ec-prop-row${this.selectedPropKey === meta.key && selected ? " is-selected" : ""}" data-prop-row="${meta.key}" data-layer="${layer.id}">
              <div class="ec-tl-name ec-tl-name--prop">
                <span class="ec-prop-dot"></span>
                <span class="ec-prop-name">${meta.label}</span>
                <span class="ec-prop-value">${formatNumber(value, meta.step)}${meta.unit}</span>
              </div>
              <div class="ec-tl-track"><div class="ec-kf-lane">${keys}</div></div>
            </div>`;
          })
          .join("")
      : "";
    return `<div class="ec-layer-row${selected ? " is-selected" : ""}${layer.enabled ? "" : " is-hidden"}" data-layer="${
      layer.id
    }" style="--ec-color:${layer.color}">
        <div class="ec-tl-name">
          <button class="ec-twirl" data-action="toggle-expand" data-layer="${layer.id}" title="Show properties">${icon(
            expanded ? "chevronDown" : "chevronRight",
            12
          )}</button>
          <span class="ec-layer-swatch"></span>
          <span class="ec-layer-type" title="${this.kindLabel(layer.kind)}">${icon(this.kindIcon(layer.kind), 12)}</span>
          <span class="ec-layer-label">${escapeHtml(layer.name)}</span>
          ${layer.effects.length ? `<span class="ec-layer-fx">${layer.effects.length}fx</span>` : ""}
          ${layer.threeD ? `<span class="ec-layer-3d">3D</span>` : ""}
          <span class="ec-layer-flags">
            <button class="ec-flag${layer.enabled ? " is-on" : ""}" data-action="toggle-visible" data-layer="${layer.id}" title="Toggle visibility">${icon(
              layer.enabled ? "eye" : "eyeOff",
              12
            )}</button>
            <button class="ec-flag${layer.locked ? " is-on" : ""}" data-action="toggle-lock" data-layer="${layer.id}" title="Lock">${icon(
              layer.locked ? "lock" : "unlock",
              12
            )}</button>
            <button class="ec-flag${layer.solo ? " is-on" : ""}" data-action="toggle-solo" data-layer="${layer.id}" title="Solo">${icon(
              "solo",
              12
            )}</button>
          </span>
        </div>
        <div class="ec-tl-track">
          <div class="ec-bar" data-bar="${layer.id}" data-layer="${layer.id}" style="left:${layer.start * zoom}px;width:${
            layer.duration * zoom
          }px">
            <span class="ec-bar-handle ec-bar-handle--left" data-trim="start" data-layer="${layer.id}"></span>
            <span class="ec-bar-label">${escapeHtml(layer.name)}</span>
            <span class="ec-bar-handle ec-bar-handle--right" data-trim="end" data-layer="${layer.id}"></span>
          </div>
        </div>
      </div>
      ${propRows}`;
  }

  private graphLabel(): string {
    const layer = this.currentLayer();
    if (!layer) return "select a layer";
    const meta = metaFor(this.selectedPropKey);
    return `${layer.name} · ${meta.label}${this.graphMode === "speed" ? " · speed" : ""}`;
  }

  private drawGraph(): void {
    const canvas = maybe<HTMLCanvasElement>("#ec-graph");
    if (!canvas) return;
    const body = maybe<HTMLElement>("#ec-graph-body");
    const width = body?.clientWidth ?? 0;
    const height = body?.clientHeight ?? 0;
    if (width < 8 || height < 8) return;
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }
    const ctx = canvas.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#101018";
    ctx.fillRect(0, 0, width, height);

    const layer = this.currentLayer();
    const target = layer ? this.propFor(layer, this.selectedPropKey) : undefined;
    const pad = { left: 40, right: 14, top: 14, bottom: 16 };
    const plotWidth = width - pad.left - pad.right;
    const plotHeight = height - pad.top - pad.bottom;

    ctx.strokeStyle = "rgba(255,255,255,0.06)";
    ctx.lineWidth = 1;
    for (let index = 0; index <= 4; index += 1) {
      const y = pad.top + (plotHeight / 4) * index;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(pad.left + plotWidth, y);
      ctx.stroke();
    }
    for (let index = 0; index <= 6; index += 1) {
      const x = pad.left + (plotWidth / 6) * index;
      ctx.beginPath();
      ctx.moveTo(x, pad.top);
      ctx.lineTo(x, pad.top + plotHeight);
      ctx.stroke();
    }

    if (!layer || !target) {
      ctx.fillStyle = "#6d6a84";
      ctx.font = "11px Inter, sans-serif";
      ctx.fillText("Select a layer and a property to edit its curve.", pad.left + 8, height / 2);
      return;
    }
    const comp = this.currentComp();
    const duration = Math.max(comp.duration, 0.1);
    const keys = target.keys;
    let samples: number[] = [];
    const points = 180;
    for (let index = 0; index <= points; index += 1) {
      const t = (index / points) * duration;
      samples.push(evaluateProp(target, t));
    }
    if (this.graphMode === "speed") {
      const speeds: number[] = [];
      for (let index = 0; index <= points; index += 1) {
        const t = (index / points) * duration;
        const dt = Math.max(1 / FPS, 0.01);
        speeds.push((evaluateProp(target, Math.min(duration, t + dt)) - evaluateProp(target, Math.max(0, t - dt))) / (2 * dt));
      }
      samples = speeds;
    }
    let min = Math.min(...samples);
    let max = Math.max(...samples);
    if (!Number.isFinite(min) || !Number.isFinite(max) || max - min < 1e-6) {
      min -= 1;
      max += 1;
    }
    const span = max - min;
    min -= span * 0.12;
    max += span * 0.12;
    const xFor = (t: number) => pad.left + (t / duration) * plotWidth;
    const yFor = (value: number) => pad.top + plotHeight - ((value - min) / (max - min)) * plotHeight;

    ctx.strokeStyle = "rgba(139,108,255,0.18)";
    ctx.beginPath();
    ctx.moveTo(xFor(0), yFor(samples[0]));
    samples.forEach((value, index) => ctx.lineTo(xFor((index / points) * duration), yFor(value)));
    ctx.lineTo(xFor(duration), pad.top + plotHeight);
    ctx.lineTo(xFor(0), pad.top + plotHeight);
    ctx.closePath();
    ctx.fillStyle = "rgba(139,108,255,0.1)";
    ctx.fill();

    const gradient = ctx.createLinearGradient(pad.left, 0, pad.left + plotWidth, 0);
    gradient.addColorStop(0, "#8b6cff");
    gradient.addColorStop(1, "#f45bd0");
    ctx.strokeStyle = gradient;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    samples.forEach((value, index) => {
      const x = xFor((index / points) * duration);
      const y = yFor(value);
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    for (const key of keys) {
      const x = xFor(key.time);
      const y = yFor(this.graphMode === "value" ? key.value : evaluateProp(target, key.time));
      ctx.fillStyle = "#0d0b17";
      ctx.strokeStyle = key.interp === "hold" ? "#ffc46b" : "#f45bd0";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y - 4);
      ctx.lineTo(x + 4, y);
      ctx.lineTo(x, y + 4);
      ctx.lineTo(x - 4, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.fillStyle = "#77728f";
    ctx.font = "10px Inter, sans-serif";
    ctx.fillText(max.toFixed(1), 6, pad.top + 4);
    ctx.fillText(min.toFixed(1), 6, pad.top + plotHeight);
    ctx.fillText(this.graphMode === "speed" ? "speed / s" : metaFor(this.selectedPropKey).unit, 6, pad.top - 4);
    const playheadX = xFor(this.time);
    ctx.strokeStyle = "rgba(255,255,255,0.5)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(playheadX, pad.top);
    ctx.lineTo(playheadX, pad.top + plotHeight);
    ctx.stroke();
  }

  private kindLabel(kind: LayerKind): string {
    switch (kind) {
      case "text":
        return "Text";
      case "shape":
        return "Shape";
      case "solid":
        return "Solid";
      case "footage":
        return "Footage";
      case "comp":
        return "Pre-comp";
      case "camera":
        return "Camera";
      case "light":
        return "Light";
      case "adjustment":
        return "Adjustment";
      default:
        return "Null";
    }
  }

  private kindIcon(kind: LayerKind): string {
    switch (kind) {
      case "text":
        return "text";
      case "shape":
        return "shape";
      case "solid":
        return "solid";
      case "footage":
        return "footage";
      case "comp":
        return "comp";
      case "camera":
        return "camera";
      case "light":
        return "light";
      case "adjustment":
        return "adjustment";
      default:
        return "null";
    }
  }

  /* --------------------------------- events -------------------------------- */

  private onClick = (event: MouseEvent): void => {
    const target = event.target as HTMLElement;
    const menuButton = target.closest<HTMLElement>("[data-menu]");
    if (menuButton) {
      this.toggleMenu(menuButton.dataset.menu ?? "");
      return;
    }
    const menuItem = target.closest<HTMLElement>("[data-menu-action]");
    if (menuItem) {
      const action = menuItem.dataset.menuAction ?? "";
      this.closeMenus();
      this.runAction(action, menuItem);
      return;
    }
    if (!target.closest(".ec-menu-pop") && !target.closest(".ec-add-pop")) this.closeMenus();
    if (target.closest("input, select, textarea")) return;

    const addPop = target.closest<HTMLElement>(".ec-add-pop [data-kind]");
    if (addPop) {
      this.closeMenus();
      this.addLayer(addPop.dataset.kind as LayerKind);
      return;
    }

    const ltab = target.closest<HTMLElement>("[data-ltab]");
    if (ltab?.dataset.ltab) {
      this.leftTab = ltab.dataset.ltab as LeftTab;
      this.renderLeft();
      return;
    }
    const rtab = target.closest<HTMLElement>("[data-rtab]");
    if (rtab?.dataset.rtab) {
      this.rightTab = rtab.dataset.rtab as RightTab;
      this.renderRight();
      return;
    }
    const compCard = target.closest<HTMLElement>("[data-comp-id]");
    if (compCard?.dataset.compId) {
      this.selectComp(compCard.dataset.compId);
      return;
    }
    const footage = target.closest<HTMLElement>("[data-footage]");
    if (footage?.dataset.footage) {
      const layer = this.addLayer("footage");
      if (layer) {
        layer.footage = footage.dataset.footage as FootagePreset;
        layer.name = FOOTAGE_PRESETS.find(preset => preset.id === layer.footage)?.label ?? "Footage";
        this.renderAll();
      }
      return;
    }
    const effectItem = target.closest<HTMLElement>("[data-effect-id]");
    if (effectItem?.dataset.effectId) {
      this.addEffect(effectItem.dataset.effectId);
      return;
    }
    const category = target.closest<HTMLElement>("[data-effect-category]");
    if (category?.dataset.effectCategory) {
      this.effectCategory = category.dataset.effectCategory as EffectCategory | "All";
      this.renderLeft();
      return;
    }
    const toolButton = target.closest<HTMLElement>("[data-tool]");
    if (toolButton?.dataset.tool) {
      this.setTool(toolButton.dataset.tool as Tool);
      return;
    }
    const graphMode = target.closest<HTMLElement>("[data-graph-mode]");
    if (graphMode?.dataset.graphMode) {
      this.graphMode = graphMode.dataset.graphMode as GraphMode;
      this.renderTimeline();
      return;
    }
    const actionTarget = target.closest<HTMLElement>("[data-action]");
    if (actionTarget?.dataset.action) {
      this.runAction(actionTarget.dataset.action, actionTarget);
      return;
    }
    const keyframe = target.closest<HTMLElement>(".ec-kf");
    if (keyframe?.dataset.kf) {
      const layer = layerById(this.currentComp(), keyframe.dataset.layer ?? "");
      if (layer) {
        this.selectLayer(layer.id);
        const key = this.propFor(layer, keyframe.dataset.key ?? "")?.keys.find(item => item.id === keyframe.dataset.kf);
        if (key) this.setTime(key.time, true);
      }
      return;
    }
    const layerRow = target.closest<HTMLElement>("[data-layer]");
    if (layerRow?.dataset.layer) {
      this.selectLayer(layerRow.dataset.layer);
    }
  };

  private onDoubleClick = (event: MouseEvent): void => {
    const target = event.target as HTMLElement;
    const keyframe = target.closest<HTMLElement>(".ec-kf");
    if (!keyframe?.dataset.kf) return;
    const layer = layerById(this.currentComp(), keyframe.dataset.layer ?? "");
    if (!layer) return;
    const targetProp = this.propFor(layer, keyframe.dataset.key ?? "");
    const key = targetProp?.keys.find(item => item.id === keyframe.dataset.kf);
    if (!targetProp || !key) return;
    const order: Interp[] = ["linear", "ease", "ease-in", "ease-out", "bezier", "hold"];
    const index = order.indexOf(key.interp);
    key.interp = order[(index + 1) % order.length];
    this.pushHistory();
    this.renderTimeline();
    this.renderRight();
    this.drawGraph();
    this.toast(`Keyframe interpolation: ${key.interp}`);
  };

  private onInput = (event: Event): void => {
    const target = event.target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
    if (target.matches("[data-search]")) {
      const key = target.dataset.search;
      if (key === "project") this.projectSearch = target.value;
      else this.effectsSearch = target.value;
      const caret = target instanceof HTMLInputElement ? target.selectionStart : null;
      this.renderLeft();
      const next = maybe<HTMLInputElement>(`[data-search="${key}"]`);
      if (next) {
        next.focus();
        if (caret !== null) next.setSelectionRange(caret, caret);
      }
      return;
    }
    if (target.matches("[data-zoom]")) {
      this.timelineZoom = Number(target.value);
      return;
    }
    if (target.matches("[data-prop]")) {
      this.setPropValue(target.dataset.prop ?? "", Number(target.value));
      return;
    }
    if (target.matches("[data-fx-param]") || target.matches("[data-fx-number]")) {
      const pair = (target.dataset.fxParam ?? target.dataset.fxNumber ?? "").split(":");
      if (pair.length === 2) this.setEffectParam(pair[0], pair[1], Number(target.value));
      return;
    }
    if (target.matches("[data-expression]")) {
      const layer = this.currentLayer();
      const targetProp = layer ? this.propFor(layer, target.dataset.expression ?? "") : undefined;
      if (layer && targetProp) {
        targetProp.expression = target.value;
        this.requestStageRender();
        this.drawGraph();
      }
      return;
    }
    if (target.matches("[data-content]")) {
      this.applyContentValue(target.dataset.content ?? "", target.value);
      return;
    }
    if (target.matches("[data-layer-name]")) {
      const layer = this.currentLayer();
      if (layer) {
        layer.name = target.value;
        this.renderTopbarState();
        this.renderViewerHead();
        const label = maybe<HTMLElement>(`[data-layer="${layer.id}"] .ec-layer-label`);
        if (label) label.textContent = layer.name;
      }
    }
  };

  private onChange = (event: Event): void => {
    const target = event.target as HTMLInputElement | HTMLSelectElement;
    if (target.matches("[data-zoom]")) {
      this.timelineZoom = Number(target.value);
      this.renderTimeline();
      return;
    }
    if (target.matches("[data-quality]")) {
      this.previewScale = Number(target.value);
      this.renderStage();
      return;
    }
    if (target.matches("[data-layer-blend]")) {
      const layer = this.currentLayer();
      if (layer) {
        this.pushHistory();
        layer.blend = target.value;
        this.renderStage();
      }
      return;
    }
    if (target.matches("[data-layer-matte]")) {
      const layer = this.currentLayer();
      if (layer) {
        this.pushHistory();
        layer.matte = target.value as MatteId;
        this.renderStage();
      }
      return;
    }
    if (target.matches("[data-layer-parent]")) {
      const layer = this.currentLayer();
      if (layer) {
        this.pushHistory();
        layer.parent = target.value || null;
        this.renderStage();
        this.renderRight();
      }
      return;
    }
    if (target.matches("[data-layer-time]")) {
      const layer = this.currentLayer();
      if (!layer) return;
      const comp = this.currentComp();
      const value = Number(target.value);
      if (target.dataset.layerTime === "start") {
        layer.start = clamp(value, 0, comp.duration - 0.1);
        layer.duration = Math.min(layer.duration, comp.duration - layer.start);
      } else {
        layer.duration = clamp(value, 0.1, comp.duration - layer.start);
      }
      this.renderTimeline();
      this.renderStage();
      return;
    }
    if (target.matches("[data-layer-flag]")) {
      const layer = this.currentLayer();
      if (!layer) return;
      this.pushHistory();
      const flag = target.dataset.layerFlag;
      const checked = (target as HTMLInputElement).checked;
      if (flag === "threeD") layer.threeD = checked;
      if (flag === "motionBlur") layer.motionBlur = checked;
      if (flag === "enabled") layer.enabled = checked;
      this.renderAll();
      return;
    }
    if (target.matches("[data-content-select]")) {
      this.applyContentValue(target.dataset.contentSelect ?? "", target.value);
      return;
    }
    if (target.matches("[data-content-flag]")) {
      this.applyContentFlag(target.dataset.contentFlag ?? "", (target as HTMLInputElement).checked);
      return;
    }
    if (target.matches("[data-content-color]")) {
      this.applyContentValue(target.dataset.contentColor ?? "", target.value);
      return;
    }
    if (target.matches("[data-footage-select]")) {
      const layer = this.currentLayer();
      if (layer?.footage) {
        this.pushHistory();
        layer.footage = target.value as FootagePreset;
        layer.image = undefined;
        this.renderStage();
      }
      return;
    }
    if (target.matches("[data-comp-source]")) {
      const layer = this.currentLayer();
      if (layer) {
        this.pushHistory();
        layer.compId = target.value;
        this.renderStage();
      }
      return;
    }
    if (target.matches("[data-light]")) {
      const layer = this.currentLayer();
      if (layer?.light) {
        this.pushHistory();
        layer.light.type = target.value as "spot" | "point" | "parallel";
        this.renderStage();
      }
      return;
    }
    if (target.matches("[data-light-color]")) {
      const layer = this.currentLayer();
      if (layer?.light) {
        layer.light.color = target.value;
        this.renderStage();
      }
      return;
    }
    if (target.matches("[data-light-shadow]")) {
      const layer = this.currentLayer();
      if (layer?.light) {
        this.pushHistory();
        layer.light.shadow = (target as HTMLInputElement).checked;
        this.renderStage();
      }
      return;
    }
    if (target.matches("[data-fx-enabled]")) {
      this.setEffectEnabled(target.dataset.fxEnabled ?? "", (target as HTMLInputElement).checked);
      return;
    }
    if (target.matches("[data-prop]") || target.matches("[data-fx-number]") || target.matches("[data-expression]")) {
      this.onCommit();
      this.renderTimeline();
      this.renderRight();
      this.renderStage();
      return;
    }
    if (target.matches("[data-layer-name]") || target.matches("[data-content]")) {
      this.onCommit();
      this.renderTimeline();
      this.renderStage();
    }
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    const target = event.target as HTMLElement;
    const typing = target.matches("input, textarea, select") || target.isContentEditable;
    if (event.key === "Escape") {
      this.closeMenus();
      document.querySelectorAll(".ec-modal").forEach(modal => modal.remove());
      return;
    }
    const command = event.metaKey || event.ctrlKey;
    if (command && event.key.toLowerCase() === "z") {
      event.preventDefault();
      if (event.shiftKey) this.redo();
      else this.undo();
      return;
    }
    if (command && event.key.toLowerCase() === "d") {
      event.preventDefault();
      this.duplicateSelectedLayer();
      return;
    }
    if (command && event.key.toLowerCase() === "s") {
      event.preventDefault();
      this.saveProject();
      return;
    }
    if (typing) return;
    if (event.code === "Space") {
      event.preventDefault();
      this.togglePlay();
      return;
    }
    if (event.key === "Home") {
      event.preventDefault();
      this.setTime(0, true);
      return;
    }
    if (event.key === "End") {
      event.preventDefault();
      this.setTime(this.currentComp().duration, true);
      return;
    }
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      const direction = event.key === "ArrowLeft" ? -1 : 1;
      const step = (event.shiftKey ? 10 : 1) / this.currentComp().fps;
      this.setTime(this.time + direction * step, true);
      return;
    }
    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      this.deleteSelectedLayer();
      return;
    }
    const toolKeys: Record<string, Tool> = {
      v: "select",
      h: "hand",
      z: "zoom",
      w: "rotate",
      o: "orbit",
      y: "panbehind",
      t: "text",
      q: "shape",
      g: "pen",
      c: "camera",
      l: "light",
      n: "null",
      a: "adjustment"
    };
    if (!command && toolKeys[event.key.toLowerCase()]) {
      this.setTool(toolKeys[event.key.toLowerCase()]);
    }
  };

  private onPointerDown = (event: PointerEvent): void => {
    if (event.button !== 0) return;
    const target = event.target as HTMLElement;
    if (target.closest(".ec-modal") || target.closest(".ec-menu-pop")) return;

    if (target.closest("#ec-split-left") || target.closest("#ec-split-right")) {
      this.drag = {
        ...this.drag,
        mode: "splitter-v",
        targetId: target.closest("#ec-split-left") ? "left" : "right",
        startX: event.clientX,
        startValueA: target.closest("#ec-split-left") ? this.layout.left : this.layout.right
      };
      return;
    }
    if (target.closest("#ec-split-viewer")) {
      this.drag = {
        ...this.drag,
        mode: "splitter",
        targetId: "lower",
        startY: event.clientY,
        startTop: this.layout.lower
      };
      return;
    }
    const keyframe = target.closest<HTMLElement>(".ec-kf");
    if (keyframe?.dataset.kf) {
      const layer = layerById(this.currentComp(), keyframe.dataset.layer ?? "");
      if (!layer) return;
      this.selectLayer(layer.id);
      const propKey = keyframe.dataset.key ?? "";
      const targetProp = this.propFor(layer, propKey);
      const key = targetProp?.keys.find(item => item.id === keyframe.dataset.kf);
      if (!targetProp || !key) return;
      this.beginGesture();
      this.drag = {
        ...this.drag,
        mode: "keyframe",
        targetId: key.id,
        startX: event.clientX,
        initialTime: key.time
      };
      this.selectedPropKey = propKey;
      return;
    }
    const trim = target.closest<HTMLElement>("[data-trim]");
    if (trim?.dataset.layer) {
      const layer = layerById(this.currentComp(), trim.dataset.layer);
      if (!layer || layer.locked) return;
      this.selectLayer(layer.id);
      this.beginGesture();
      this.drag = {
        ...this.drag,
        mode: trim.dataset.trim === "start" ? "trim-start" : "trim-end",
        targetId: layer.id,
        startX: event.clientX,
        startTime: layer.start,
        startDuration: layer.duration
      };
      return;
    }
    const bar = target.closest<HTMLElement>("[data-bar]");
    if (bar?.dataset.bar) {
      const layer = layerById(this.currentComp(), bar.dataset.bar);
      if (!layer) return;
      this.selectLayer(layer.id);
      if (layer.locked) return;
      this.beginGesture();
      this.drag = {
        ...this.drag,
        mode: "move",
        targetId: layer.id,
        startX: event.clientX,
        startTime: layer.start
      };
      return;
    }
    const ruler = target.closest<HTMLElement>("#ec-ruler");
    if (ruler) {
      const rect = ruler.getBoundingClientRect();
      this.drag = {
        ...this.drag,
        mode: "scrub",
        startX: event.clientX,
        initialTime: (event.clientX - rect.left) / this.timelineZoom
      };
      this.setTime(this.drag.initialTime);
      return;
    }
    const graph = target.closest<HTMLElement>("#ec-graph-body");
    if (graph) {
      const rect = graph.getBoundingClientRect();
      this.setTime(((event.clientX - rect.left) / rect.width) * this.currentComp().duration, true);
      return;
    }
    if (target.closest("#ec-stage")) {
      this.handleStagePointerDown(event);
      return;
    }
    if (target.closest("#ec-tl-scroll")) {
      const tracks = target.closest<HTMLElement>(".ec-tl-track");
      if (tracks) {
        const rect = tracks.getBoundingClientRect();
        this.drag = { ...this.drag, mode: "scrub", startX: event.clientX, initialTime: (event.clientX - rect.left) / this.timelineZoom };
        this.setTime(this.drag.initialTime);
      }
      return;
    }
  };

  private handleStagePointerDown(event: PointerEvent): void {
    const layer = this.currentLayer();
    const comp = this.currentComp();
    if (["text", "shape", "pen", "camera", "light", "null", "adjustment"].includes(this.tool)) {
      const point = this.stagePoint(event);
      this.addLayer(this.tool as LayerKind, point.x, point.y);
      this.setTool("select");
      return;
    }
    if (this.tool === "zoom") {
      this.previewScale = this.previewScale === 1 ? 0.5 : 1;
      this.renderStage();
      this.toast(`Preview resolution ${Math.round(this.previewScale * 100)}%`);
      return;
    }
    if (!layer) {
      this.toast("Select a layer first");
      return;
    }
    if (this.tool === "select") {
      this.beginGesture();
      this.drag = {
        ...this.drag,
        mode: "stage-move",
        startX: event.clientX,
        startY: event.clientY,
        startValueA: evaluateProp(layer.transform.positionX, this.time),
        startValueB: evaluateProp(layer.transform.positionY, this.time)
      };
      return;
    }
    if (this.tool === "rotate") {
      this.beginGesture();
      this.drag = {
        ...this.drag,
        mode: "stage-rotate",
        startX: event.clientX,
        startValueA: evaluateProp(layer.transform.rotation, this.time)
      };
      return;
    }
    if (this.tool === "orbit") {
      const camera = this.currentCamera();
      if (!camera) {
        this.toast("This composition has no camera — add one first");
        return;
      }
      this.beginGesture();
      this.drag = {
        ...this.drag,
        mode: "stage-orbit",
        startX: event.clientX,
        startY: event.clientY,
        startValueA: evaluateProp(camera.transform.rotationY, this.time),
        startValueB: evaluateProp(camera.transform.rotationX, this.time)
      };
      return;
    }
    if (this.tool === "panbehind") {
      this.beginGesture();
      this.drag = {
        ...this.drag,
        mode: "stage-move",
        startX: event.clientX,
        startY: event.clientY,
        startValueA: evaluateProp(layer.transform.anchorX, this.time),
        startValueB: evaluateProp(layer.transform.anchorY, this.time)
      };
      return;
    }
    if (comp.layers.length === 0) this.toast("No layers in this composition");
  }

  private onPointerMove = (event: PointerEvent): void => {
    const mode = this.drag.mode;
    if (!mode) return;
    const dx = event.clientX - this.drag.startX;
    const dy = event.clientY - this.drag.startY;
    if (mode === "splitter-v") {
      if (this.drag.targetId === "left") {
        this.layout.left = clamp(this.drag.startValueA + dx, 220, 420);
      } else {
        this.layout.right = clamp(this.drag.startValueA - dx, 240, 460);
      }
      this.applyLayout();
      return;
    }
    if (mode === "splitter") {
      this.layout.lower = clamp(this.drag.startTop - dy, 190, 560);
      this.applyLayout();
      this.renderTimeline();
      return;
    }
    if (mode === "scrub") {
      this.setTime(this.drag.initialTime + dx / this.timelineZoom);
      return;
    }
    const layer = this.drag.targetId ? layerById(this.currentComp(), this.drag.targetId) : null;
    if (mode === "move" && layer) {
      const comp = this.currentComp();
      layer.start = clamp(this.drag.startTime + dx / this.timelineZoom, 0, comp.duration - layer.duration);
      const bar = maybe<HTMLElement>(`[data-bar="${layer.id}"]`);
      if (bar) bar.style.left = `${layer.start * this.timelineZoom}px`;
      this.requestStageRender();
      return;
    }
    if (mode === "trim-start" && layer) {
      const newStart = clamp(this.drag.startTime + dx / this.timelineZoom, 0, this.drag.startTime + this.drag.startDuration - 0.1);
      layer.duration = this.drag.startDuration - (newStart - this.drag.startTime);
      layer.start = newStart;
      const bar = maybe<HTMLElement>(`[data-bar="${layer.id}"]`);
      if (bar) {
        bar.style.left = `${layer.start * this.timelineZoom}px`;
        bar.style.width = `${layer.duration * this.timelineZoom}px`;
      }
      this.requestStageRender();
      return;
    }
    if (mode === "trim-end" && layer) {
      const comp = this.currentComp();
      layer.duration = clamp(this.drag.startDuration + dx / this.timelineZoom, 0.1, comp.duration - layer.start);
      const bar = maybe<HTMLElement>(`[data-bar="${layer.id}"]`);
      if (bar) bar.style.width = `${layer.duration * this.timelineZoom}px`;
      this.requestStageRender();
      return;
    }
    if (mode === "keyframe") {
      const selected = this.currentLayer();
      const targetProp = selected ? this.propFor(selected, this.selectedPropKey) : undefined;
      const key = targetProp?.keys.find(item => item.id === this.drag.targetId);
      if (!targetProp || !key) return;
      key.time = clamp(this.drag.initialTime + dx / this.timelineZoom, 0, this.currentComp().duration);
      const diamond = maybe<HTMLElement>(`.ec-kf[data-kf="${key.id}"]`);
      if (diamond) diamond.style.left = `${key.time * this.timelineZoom}px`;
      this.drawGraph();
      return;
    }
    if (mode === "stage-move" && layer && this.currentLayer()) {
      const current = this.currentLayer()!;
      const target = this.tool === "panbehind" ? current : layer;
      const scale = this.stageFit || 0.5;
      if (this.tool === "panbehind") {
        current.transform.anchorX.value = this.drag.startValueA + dx / scale;
        current.transform.anchorY.value = this.drag.startValueB + dy / scale;
      } else {
        target.transform.positionX.value = this.drag.startValueA + dx / scale;
        target.transform.positionY.value = this.drag.startValueB + dy / scale;
      }
      this.requestStageRender();
      return;
    }
    if (mode === "stage-rotate" && layer) {
      layer.transform.rotation.value = this.drag.startValueA + dx * 0.6;
      this.requestStageRender();
      return;
    }
    if (mode === "stage-orbit") {
      const camera = this.currentCamera();
      if (camera) {
        camera.transform.rotationY.value = this.drag.startValueA + dx * 0.35;
        camera.transform.rotationX.value = clamp(this.drag.startValueB - dy * 0.35, -89, 89);
        this.requestStageRender();
      }
    }
  };

  private onPointerUp = (): void => {
    const mode = this.drag.mode;
    if (!mode) return;
    this.drag.mode = null;
    if (mode === "scrub") {
      this.renderTimeline();
      this.renderRight();
      return;
    }
    if (mode === "splitter" || mode === "splitter-v") return;
    this.endGesture();
    this.renderTimeline();
    this.renderRight();
    this.renderStage();
  };

  /* -------------------------------- actions -------------------------------- */

  private runAction(action: string, target: HTMLElement): void {
    if (action.startsWith("quick-effect:")) {
      this.addEffect(action.split(":")[1]);
      return;
    }
    if (action.startsWith("add-layer:")) {
      this.addLayer(action.split(":")[1] as LayerKind);
      return;
    }
    switch (action) {
      case "undo":
        this.undo();
        break;
      case "redo":
        this.redo();
        break;
      case "new-comp":
        this.openNewComp();
        break;
      case "comp-settings":
        this.openCompSettings();
        break;
      case "open-project":
        this.projectInput.click();
        break;
      case "save-project":
        this.saveProject();
        break;
      case "import-footage":
        this.imageInput.click();
        break;
      case "export-frame":
        this.exportFrame();
        break;
      case "queue-add":
        this.addToQueue();
        break;
      case "queue-render-all":
        void this.renderQueue();
        break;
      case "queue-clear":
        this.queue = this.queue.filter(item => item.status !== "complete");
        this.renderLeft();
        this.renderTopbarState();
        break;
      case "queue-remove":
        this.queue = this.queue.filter(item => item.id !== target.dataset.queue);
        this.renderLeft();
        this.renderTopbarState();
        break;
      case "duplicate-layer":
        this.duplicateSelectedLayer();
        break;
      case "delete-layer":
        this.deleteSelectedLayer();
        break;
      case "add-layer":
        this.addLayer((target.dataset.kind as LayerKind) ?? "text");
        break;
      case "add-layer-menu":
        this.openAddLayerPop(target);
        break;
      case "toggle-expand": {
        const id = target.dataset.layer ?? "";
        if (this.expandedLayers.has(id)) this.expandedLayers.delete(id);
        else this.expandedLayers.add(id);
        this.renderTimeline();
        break;
      }
      case "toggle-visible": {
        const layer = layerById(this.currentComp(), target.dataset.layer ?? "");
        if (layer) {
          this.pushHistory();
          layer.enabled = !layer.enabled;
          this.renderTimeline();
          this.renderStage();
        }
        break;
      }
      case "toggle-lock": {
        const layer = layerById(this.currentComp(), target.dataset.layer ?? "");
        if (layer) {
          layer.locked = !layer.locked;
          this.renderTimeline();
        }
        break;
      }
      case "toggle-solo": {
        const layer = layerById(this.currentComp(), target.dataset.layer ?? "");
        if (layer) {
          layer.solo = !layer.solo;
          this.renderTimeline();
          this.renderStage();
        }
        break;
      }
      case "toggle-anim":
        this.toggleAnimation(target.dataset.key ?? "");
        break;
      case "add-key":
        this.toggleKeyframe(target.dataset.key ?? "");
        break;
      case "toggle-expression":
        this.toggleExpression(target.dataset.key ?? "");
        break;
      case "select-prop":
        this.selectedPropKey = target.dataset.key ?? "";
        this.renderRight();
        this.renderTimeline();
        this.drawGraph();
        break;
      case "toggle-play":
        this.togglePlay();
        break;
      case "go-start":
        this.setTime(0, true);
        break;
      case "go-end":
        this.setTime(this.currentComp().duration, true);
        break;
      case "step-back":
        this.setTime(this.time - 1 / this.currentComp().fps, true);
        break;
      case "step-forward":
        this.setTime(this.time + 1 / this.currentComp().fps, true);
        break;
      case "toggle-loop":
        this.loop = !this.loop;
        this.toast(this.loop ? "Loop on" : "Loop off");
        break;
      case "toggle-guides":
        this.showGuides = !this.showGuides;
        maybe<HTMLElement>("#ec-safe")?.classList.toggle("is-visible", this.showGuides);
        this.buildToolbar();
        this.renderViewerHead();
        break;
      case "toggle-graph":
        this.showGraph = !this.showGraph;
        this.renderTimeline();
        break;
      case "toggle-autokey":
        this.autoKey = !this.autoKey;
        this.buildToolbar();
        this.toast(this.autoKey ? "Auto-keyframe on" : "Auto-keyframe off");
        break;
      case "fit-stage":
        this.layoutStage();
        this.toast("Composition fitted to window");
        break;
      case "zoom-in":
        this.previewScale = clamp(Number((this.previewScale + 0.25).toFixed(2)), 0.25, 1);
        this.renderStage();
        break;
      case "zoom-out":
        this.previewScale = clamp(Number((this.previewScale - 0.25).toFixed(2)), 0.25, 1);
        this.renderStage();
        break;
      case "fx-remove":
        this.removeEffect(target.dataset.fx ?? "");
        break;
      case "fx-up":
        this.moveEffect(target.dataset.fx ?? "", -1);
        break;
      case "fx-down":
        this.moveEffect(target.dataset.fx ?? "", 1);
        break;
      case "show-effects":
        this.leftTab = "effects";
        this.renderLeft();
        break;
      case "tab-project":
        this.leftTab = "project";
        this.renderLeft();
        break;
      case "tab-effects":
        this.leftTab = "effects";
        this.renderLeft();
        break;
      case "tab-queue":
        this.leftTab = "queue";
        this.renderLeft();
        break;
      case "tab-properties":
        this.rightTab = "properties";
        this.renderRight();
        break;
      case "tab-controls":
        this.rightTab = "controls";
        this.renderRight();
        break;
      case "tab-info":
        this.rightTab = "info";
        this.renderRight();
        break;
      case "about":
        this.openAbout();
        break;
      case "shortcuts":
        this.openShortcuts();
        break;
      case "docs":
        window.open("https://getartcraft.com/apps/effectcraft", "_blank", "noopener");
        break;
      default:
        break;
    }
  }

  private selectComp(id: string): void {
    const comp = compById(this.project, id);
    if (!comp) return;
    this.compId = comp.id;
    this.time = clamp(this.time, 0, comp.duration);
    this.selectedLayerId = comp.layers[0]?.id ?? null;
    this.selectedPropKey = this.selectedLayerId
      ? this.firstAnimatedProp(layerById(comp, this.selectedLayerId) ?? null) ?? "positionY"
      : "positionY";
    this.playing = false;
    this.renderAll();
    this.applyLayout();
  }

  private firstAnimatedProp(layer: Layer | null): string | null {
    if (!layer) return null;
    const entries: Array<[string, Prop]> = [
      ...Object.entries(layer.transform),
      ...(layer.camera ? Object.entries(layer.camera) : []),
      ...(layer.light ? [["intensity", layer.light.intensity] as [string, Prop]] : [])
    ];
    const found = entries.find(([, item]) => item.keys.length > 0);
    return found ? found[0] : null;
  }

  private selectLayer(id: string): void {
    const layer = layerById(this.currentComp(), id);
    if (!layer) return;
    this.selectedLayerId = id;
    const animated = this.firstAnimatedProp(layer);
    if (animated) this.selectedPropKey = animated;
    else if (!this.propFor(layer, this.selectedPropKey)) this.selectedPropKey = "positionX";
    this.renderTimeline();
    this.renderRight();
    this.drawGraph();
    this.renderStatus();
  }

  private setPropValue(key: string, value: number): void {
    const layer = this.currentLayer();
    if (!layer) return;
    const targetProp = this.propFor(layer, key);
    if (!targetProp) return;
    const meta = metaFor(key);
    const clamped = clamp(Number.isFinite(value) ? value : 0, meta.min, meta.max);
    const existing = targetProp.keys.length ? keyframeAt(targetProp, this.time) : null;
    if (existing) existing.value = clamped;
    else if (targetProp.keys.length > 0 && this.autoKey) {
      targetProp.keys.push({ id: makeId("kf"), time: this.time, value: clamped, interp: "ease" });
    } else if (targetProp.keys.length > 0) {
      this.toast("Property is animated — enable Auto-keyframe to add a key");
    } else {
      targetProp.value = clamped;
    }
    this.renderStage();
    this.drawGraph();
  }

  private toggleAnimation(key: string): void {
    const layer = this.currentLayer();
    const targetProp = layer ? this.propFor(layer, key) : undefined;
    if (!layer || !targetProp) return;
    this.pushHistory();
    if (targetProp.keys.length) {
      targetProp.value = evaluateProp(targetProp, this.time);
      targetProp.keys = [];
      this.toast("Animation removed");
    } else {
      targetProp.keys = [
        { id: makeId("kf"), time: this.time, value: evaluateProp(targetProp, this.time), interp: "ease" }
      ];
      this.toast("Animation enabled — move the playhead and change the value");
    }
    this.renderTimeline();
    this.renderRight();
    this.renderStage();
    this.drawGraph();
  }

  private toggleKeyframe(key: string): void {
    const layer = this.currentLayer();
    const targetProp = layer ? this.propFor(layer, key) : undefined;
    if (!layer || !targetProp) return;
    this.pushHistory();
    const existing = keyframeAt(targetProp, this.time);
    if (existing) {
      targetProp.keys = targetProp.keys.filter(item => item.id !== existing.id);
      if (!targetProp.keys.length) targetProp.value = existing.value;
      this.toast("Keyframe removed");
    } else {
      targetProp.keys.push({
        id: makeId("kf"),
        time: this.time,
        value: evaluateProp(targetProp, this.time),
        interp: "ease"
      });
      this.toast("Keyframe added");
    }
    targetProp.keys.sort((a, b) => a.time - b.time);
    this.renderTimeline();
    this.renderRight();
    this.renderStage();
    this.drawGraph();
  }

  private toggleExpression(key: string): void {
    const layer = this.currentLayer();
    const targetProp = layer ? this.propFor(layer, key) : undefined;
    if (!layer || !targetProp) return;
    this.pushHistory();
    targetProp.expressionOn = !targetProp.expressionOn;
    if (targetProp.expressionOn && !targetProp.expression.trim()) targetProp.expression = "value";
    this.rightTab = "properties";
    this.selectedPropKey = key;
    this.renderRight();
    this.renderStage();
    this.drawGraph();
    if (targetProp.expressionOn) {
      const textarea = maybe<HTMLTextAreaElement>(`[data-expression="${key}"]`);
      textarea?.focus();
      textarea?.setSelectionRange(0, textarea.value.length);
    }
  }

  private applyContentValue(key: string, value: string): void {
    const layer = this.currentLayer();
    if (!layer) return;
    if (layer.text) {
      const text: TextContent = layer.text;
      if (key === "text") text.text = value;
      else if (key === "size") text.size = Number(value);
      else if (key === "weight") text.weight = Number(value);
      else if (key === "tracking") text.tracking = Number(value);
      else if (key === "leading") text.leading = Number(value);
      else if (key === "align") text.align = value as TextContent["align"];
      else if (key === "color" || key === "colorB") text[key] = value;
    }
    if (layer.shape) {
      const shape: ShapeContent = layer.shape;
      if (key === "shape") shape.shape = value as ShapeContent["shape"];
      else if (key === "width") shape.width = Number(value);
      else if (key === "height") shape.height = Number(value);
      else if (key === "radius") shape.radius = Number(value);
      else if (key === "points") shape.points = Number(value);
      else if (key === "innerRatio") shape.innerRatio = Number(value);
      else if (key === "angle") shape.angle = Number(value);
      else if (key === "strokeWidth") shape.strokeWidth = Number(value);
      else if (key === "colorA" || key === "colorB") shape[key] = value;
    }
    if (layer.solid) {
      const solid = layer.solid;
      if (key === "colorA" || key === "colorB") solid[key] = value;
      else if (key === "angle") solid.angle = Number(value);
    }
    this.requestStageRender();
  }

  private applyContentFlag(key: string, checked: boolean): void {
    const layer = this.currentLayer();
    if (!layer) return;
    this.pushHistory();
    if (layer.text && key === "gradient") layer.text.gradient = checked;
    if (layer.shape && key === "stroke") layer.shape.stroke = checked;
    this.renderRight();
    this.renderStage();
  }

  private addEffect(effectId: string): void {
    const layer = this.currentLayer();
    if (!layer) {
      this.toast("Select a layer before adding an effect");
      return;
    }
    const def = effectById(effectId);
    if (!def) {
      this.toast(`Unknown effect: ${effectId}`);
      return;
    }
    this.pushHistory();
    const effect = makeEffect(effectId, defaultEffectParams(effectId));
    layer.effects.push(effect);
    this.rightTab = "controls";
    this.renderRight();
    this.renderTimeline();
    this.requestStageRender();
    this.toast(`${def.name} added to ${layer.name}`);
  }

  private removeEffect(fxId: string): void {
    const layer = this.currentLayer();
    if (!layer) return;
    this.pushHistory();
    layer.effects = layer.effects.filter(effect => effect.id !== fxId);
    this.renderRight();
    this.renderTimeline();
    this.renderStage();
  }

  private moveEffect(fxId: string, direction: number): void {
    const layer = this.currentLayer();
    if (!layer) return;
    const index = layer.effects.findIndex(effect => effect.id === fxId);
    const next = index + direction;
    if (index < 0 || next < 0 || next >= layer.effects.length) return;
    this.pushHistory();
    const [effect] = layer.effects.splice(index, 1);
    layer.effects.splice(next, 0, effect);
    this.renderRight();
    this.renderStage();
  }

  private setEffectEnabled(fxId: string, enabled: boolean): void {
    const effect = this.currentLayer()?.effects.find(item => item.id === fxId);
    if (!effect) return;
    effect.enabled = enabled;
    this.renderStage();
  }

  private setEffectParam(fxId: string, key: string, value: number): void {
    const effect = this.currentLayer()?.effects.find(item => item.id === fxId);
    if (!effect) return;
    effect.params = { ...defaultEffectParams(effect.effectId), ...effect.params, [key]: value };
    const output = maybe<HTMLElement>(`[data-fxout="${fxId}:${key}"]`);
    const def = effectById(effect.effectId);
    const param = def?.params.find(item => item.key === key);
    if (output && param) output.textContent = `${formatNumber(value, param.step)}${param.unit ?? ""}`;
    const range = maybe<HTMLInputElement>(`[data-fx-param="${fxId}:${key}"]`);
    if (range && Number(range.value) !== value) range.value = String(value);
    const number = maybe<HTMLInputElement>(`[data-fx-number="${fxId}:${key}"]`);
    if (number && Number(number.value) !== value) number.value = formatNumber(value, param?.step ?? 1);
    this.requestStageRender();
  }

  private addLayer(kind: LayerKind, x?: number, y?: number): Layer | null {
    const comp = this.currentComp();
    this.pushHistory();
    const layer = createLayer(this.project, comp, kind, comp.layers.length);
    if (x !== undefined && y !== undefined) {
      layer.transform.positionX.value = Math.round(x);
      layer.transform.positionY.value = Math.round(y);
    }
    if (kind === "camera" || kind === "light" || kind === "adjustment") layer.duration = comp.duration;
    if (kind === "light") {
      layer.transform.z.value = 520;
      layer.transform.positionX.value = -260;
      layer.transform.positionY.value = -240;
    }
    comp.layers.unshift(layer);
    this.selectedLayerId = layer.id;
    this.selectedPropKey = this.firstAnimatedProp(layer) ?? "positionX";
    this.thumbs.delete(comp.id);
    this.renderAll();
    this.toast(`${this.kindLabel(kind)} layer created`);
    return layer;
  }

  private deleteSelectedLayer(): void {
    const comp = this.currentComp();
    const layer = this.currentLayer();
    if (!layer) return;
    this.pushHistory();
    const index = comp.layers.findIndex(item => item.id === layer.id);
    comp.layers = comp.layers.filter(item => item.id !== layer.id);
    this.selectedLayerId = comp.layers[Math.max(0, index - 1)]?.id ?? comp.layers[0]?.id ?? null;
    this.thumbs.delete(comp.id);
    this.renderAll();
    this.toast(`${layer.name} deleted`);
  }

  private duplicateSelectedLayer(): void {
    const comp = this.currentComp();
    const layer = this.currentLayer();
    if (!layer) return;
    this.pushHistory();
    const copy = duplicateLayer(layer);
    copy.parent = layer.parent;
    for (const item of Object.values(copy.transform)) {
      for (const key of item.keys) key.id = makeId("kf");
    }
    if (copy.camera) {
      for (const item of Object.values(copy.camera)) {
        for (const key of item.keys) key.id = makeId("kf");
      }
    }
    if (copy.light) {
      for (const key of copy.light.intensity.keys) key.id = makeId("kf");
    }
    for (const effect of copy.effects) effect.id = makeId("fx");
    const index = comp.layers.findIndex(item => item.id === layer.id);
    comp.layers.splice(index, 0, copy);
    this.selectedLayerId = copy.id;
    this.renderAll();
    this.toast(`${layer.name} duplicated`);
  }

  private requestStageRender(): void {
    if (this.stageDirty) return;
    this.stageDirty = true;
    requestAnimationFrame(() => {
      this.stageDirty = false;
      this.renderStage();
      this.drawGraph();
    });
  }

  private stageDirty = false;
  private stageSize = { width: 0, height: 0 };

  private stagePoint(event: PointerEvent): { x: number; y: number } {
    const comp = this.currentComp();
    const rect = el("#ec-frame").getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * comp.width - comp.width / 2,
      y: ((event.clientY - rect.top) / rect.height) * comp.height - comp.height / 2
    };
  }

  /* --------------------------------- menus --------------------------------- */

  private toggleMenu(id: string): void {
    const existing = maybe<HTMLElement>(`.ec-menu-pop[data-menu-pop="${id}"]`);
    this.closeMenus();
    if (existing) return;
    const menu = MENUS.find(item => item.id === id);
    if (!menu) return;
    const pop = document.createElement("div");
    pop.className = "ec-menu-pop";
    pop.dataset.menuPop = id;
    pop.innerHTML = menu.items
      .map(item =>
        item.separator
          ? `<div class="ec-menu-sep"></div>`
          : `<button class="ec-menu-item" data-menu-action="${item.action}"><span>${item.label}</span>${
              item.shortcut ? `<em>${item.shortcut}</em>` : ""
            }</button>`
      )
      .join("");
    const slot = el("#ec-topbar-slot");
    const button = maybe<HTMLElement>(`[data-menu="${id}"]`);
    const rect = button?.getBoundingClientRect();
    const slotRect = slot.getBoundingClientRect();
    pop.style.left = `${(rect?.left ?? 0) - slotRect.left}px`;
    pop.style.top = `${(rect?.bottom ?? 0) - slotRect.top + 2}px`;
    slot.appendChild(pop);
  }

  private closeMenus(): void {
    document.querySelectorAll(".ec-menu-pop, .ec-add-pop").forEach(node => node.remove());
  }

  private openAddLayerPop(anchor: HTMLElement): void {
    this.closeMenus();
    const pop = document.createElement("div");
    pop.className = "ec-add-pop";
    const kinds: LayerKind[] = ["text", "shape", "solid", "footage", "comp", "null", "adjustment", "camera", "light"];
    pop.innerHTML = kinds
      .map(kind => `<button class="ec-menu-item" data-kind="${kind}">${icon(this.kindIcon(kind), 12)}<span>${this.kindLabel(
        kind
      )}</span></button>`)
      .join("");
    const rect = anchor.getBoundingClientRect();
    pop.style.left = `${rect.left}px`;
    pop.style.top = `${rect.bottom + 4}px`;
    document.body.appendChild(pop);
  }

  /* -------------------------------- dialogs -------------------------------- */

  private openDialog(title: string, body: string, footer: string): HTMLElement {
    const overlay = document.createElement("div");
    overlay.className = "ec-modal";
    overlay.innerHTML = `<div class="ec-dialog">
      <header class="ec-dialog-head"><span>${escapeHtml(title)}</span><button class="ec-icon-btn" data-close>${icon(
        "close",
        13
      )}</button></header>
      <div class="ec-dialog-body">${body}</div>
      <footer class="ec-dialog-foot">${footer}</footer>
    </div>`;
    overlay.addEventListener("click", event => {
      const target = event.target as HTMLElement;
      if (target === overlay || target.closest("[data-close]")) overlay.remove();
    });
    document.body.appendChild(overlay);
    return overlay;
  }

  private compForm(defaults: { name: string; width: number; height: number; duration: number; fps: number; bg: string }): string {
    return `<div class="ec-dialog-form">
      <label class="ec-field ec-field--block"><span>Composition name</span><input id="ec-cs-name" value="${escapeHtml(
        defaults.name
      )}"></label>
      <div class="ec-dialog-grid">
        <label class="ec-field"><span>Width</span><input id="ec-cs-width" type="number" min="16" max="4096" value="${defaults.width}"></label>
        <label class="ec-field"><span>Height</span><input id="ec-cs-height" type="number" min="16" max="4096" value="${defaults.height}"></label>
        <label class="ec-field"><span>Duration (s)</span><input id="ec-cs-duration" type="number" min="0.5" max="600" step="0.5" value="${defaults.duration}"></label>
        <label class="ec-field"><span>Frame rate</span><input id="ec-cs-fps" type="number" min="1" max="120" value="${defaults.fps}"></label>
      </div>
      <label class="ec-field ec-field--block"><span>Background</span><input id="ec-cs-bg" type="color" value="${defaults.bg}"></label>
    </div>`;
  }

  private openNewComp(): void {
    const defaults = {
      name: `Composition ${this.project.comps.length + 1}`,
      width: 1920,
      height: 1080,
      duration: 6,
      fps: 30,
      bg: "#05040c"
    };
    const dialog = this.openDialog(
      "New Composition",
      this.compForm(defaults),
      `<button class="ec-btn" data-close>Cancel</button><button class="ec-btn ec-btn--primary" id="ec-cs-create">Create</button>`
    );
    dialog.querySelector("#ec-cs-create")?.addEventListener("click", () => {
      const name = maybe<HTMLInputElement>("#ec-cs-name", dialog)?.value.trim() || defaults.name;
      const width = Number(maybe<HTMLInputElement>("#ec-cs-width", dialog)?.value ?? 1920);
      const height = Number(maybe<HTMLInputElement>("#ec-cs-height", dialog)?.value ?? 1080);
      const duration = Number(maybe<HTMLInputElement>("#ec-cs-duration", dialog)?.value ?? 6);
      const fps = Number(maybe<HTMLInputElement>("#ec-cs-fps", dialog)?.value ?? 30);
      const bg = maybe<HTMLInputElement>("#ec-cs-bg", dialog)?.value ?? "#05040c";
      this.pushHistory();
      const comp: Composition = {
        id: makeId("comp"),
        name,
        width: clamp(Math.round(width), 16, 4096),
        height: clamp(Math.round(height), 16, 4096),
        duration: clamp(duration, 0.5, 600),
        fps: clamp(Math.round(fps), 1, 120),
        bg,
        transparent: false,
        shadows: false,
        layers: []
      };
      this.project.comps.push(comp);
      this.compId = comp.id;
      this.selectedLayerId = null;
      this.time = 0;
      dialog.remove();
      this.renderAll();
      this.toast(`Created ${comp.name}`);
    });
  }

  private openCompSettings(): void {
    const comp = this.currentComp();
    const dialog = this.openDialog(
      "Composition Settings",
      this.compForm({ name: comp.name, width: comp.width, height: comp.height, duration: comp.duration, fps: comp.fps, bg: comp.bg }) +
        `<div class="ec-dialog-checks">
          <label class="ec-check"><input id="ec-cs-transparent" type="checkbox" ${comp.transparent ? "checked" : ""}><span>Transparent background</span></label>
          <label class="ec-check"><input id="ec-cs-shadows" type="checkbox" ${comp.shadows ? "checked" : ""}><span>3D soft shadows</span></label>
        </div>`,
      `<button class="ec-btn" data-close>Cancel</button><button class="ec-btn ec-btn--primary" id="ec-cs-apply">Apply</button>`
    );
    dialog.querySelector("#ec-cs-apply")?.addEventListener("click", () => {
      this.pushHistory();
      comp.name = maybe<HTMLInputElement>("#ec-cs-name", dialog)?.value.trim() || comp.name;
      comp.width = clamp(Math.round(Number(maybe<HTMLInputElement>("#ec-cs-width", dialog)?.value ?? comp.width)), 16, 4096);
      comp.height = clamp(Math.round(Number(maybe<HTMLInputElement>("#ec-cs-height", dialog)?.value ?? comp.height)), 16, 4096);
      comp.duration = clamp(Number(maybe<HTMLInputElement>("#ec-cs-duration", dialog)?.value ?? comp.duration), 0.5, 600);
      comp.fps = clamp(Math.round(Number(maybe<HTMLInputElement>("#ec-cs-fps", dialog)?.value ?? comp.fps)), 1, 120);
      comp.bg = maybe<HTMLInputElement>("#ec-cs-bg", dialog)?.value ?? comp.bg;
      comp.transparent = maybe<HTMLInputElement>("#ec-cs-transparent", dialog)?.checked ?? comp.transparent;
      comp.shadows = maybe<HTMLInputElement>("#ec-cs-shadows", dialog)?.checked ?? comp.shadows;
      this.thumbs.delete(comp.id);
      dialog.remove();
      this.renderAll();
      this.toast("Composition updated");
    });
  }

  private openAbout(): void {
    this.openDialog(
      "About EffectCraft",
      `<div class="ec-about">
        <div class="ec-about-brand">${icon("lightning", 22)}<div><strong>EffectCraft</strong><span>Motion graphics &amp; visual effects, in pure Canvas.</span></div></div>
        <p>A LiteGUI demo inspired by <a href="https://getartcraft.com/apps/effectcraft" target="_blank" rel="noreferrer">EffectCraft by ArtCraft</a>: compositions, layers, keyframes, expressions, ${EFFECTS.length} effects, a 3D camera, lights, soft shadows and a render queue — all running in the browser.</p>
        <ul>
          <li>Compositions, pre-comps and 9 layer types</li>
          <li>Bezier / eased / hold keyframes and a graph editor</li>
          <li>${EFFECTS.length} effects across ${EFFECT_CATEGORY_ORDER.length} categories</li>
          <li>Expressions: wiggle, loopOut, linear, ease, clamp</li>
          <li>Orbit / pan / dolly camera with soft shadows and DOF</li>
          <li>PNG frame export, contact-sheet render queue and JSON project files</li>
        </ul>
        <p class="ec-muted">Version 0.1.0 · Built with LiteGUI · MIT License</p>
      </div>`,
      `<button class="ec-btn ec-btn--primary" data-close>Close</button>`
    );
  }

  private openShortcuts(): void {
    const rows: Array<[string, string]> = [
      ["Space", "Play / pause"],
      ["← / →", "Step one frame"],
      ["Shift + ← / →", "Step ten frames"],
      ["Home / End", "Go to start / end"],
      ["V", "Selection tool"],
      ["T / Q", "Text / shape tool"],
      ["O", "Orbit camera tool"],
      ["W", "Rotation tool"],
      ["⌘Z / ⇧⌘Z", "Undo / redo"],
      ["⌘D", "Duplicate layer"],
      ["⌫", "Delete layer"],
      ["⌘S", "Save project JSON"],
      ["Double-click a keyframe", "Cycle interpolation"]
    ];
    this.openDialog(
      "Keyboard Shortcuts",
      `<table class="ec-shortcuts">${rows
        .map(([keys, action]) => `<tr><td><kbd>${keys}</kbd></td><td>${action}</td></tr>`)
        .join("")}</table>`,
      `<button class="ec-btn ec-btn--primary" data-close>Close</button>`
    );
  }

  /* -------------------------------- importing ------------------------------- */

  private handleImageImport(): void {
    const file = this.imageInput.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result ?? "");
      if (!url) return;
      const image = new Image();
      image.onload = () => {
        const id = makeId("img");
        registerImage(id, image);
        const comp = this.currentComp();
        this.pushHistory();
        const layer = createLayer(this.project, comp, "footage", comp.layers.length);
        layer.footage = undefined;
        layer.image = id;
        layer.name = file.name;
        layer.start = 0;
        layer.duration = comp.duration;
        comp.layers.unshift(layer);
        this.selectedLayerId = layer.id;
        this.thumbs.delete(comp.id);
        this.renderAll();
        this.toast(`Imported ${file.name}`);
      };
      image.src = url;
    };
    reader.readAsDataURL(file);
    this.imageInput.value = "";
  }

  private handleProjectImport(): void {
    const file = this.projectInput.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result ?? "")) as Project;
        if (!parsed || !Array.isArray(parsed.comps) || parsed.comps.length === 0) throw new Error("Invalid project");
        this.pushHistory();
        this.project = parsed;
        this.compId = parsed.comps[0].id;
        this.selectedLayerId = parsed.comps[0].layers[0]?.id ?? null;
        this.time = 0;
        this.thumbs.clear();
        this.preloadImages();
        this.renderAll();
        this.toast(`Opened ${parsed.name}`);
      } catch {
        this.toast("Could not open that project file");
      }
    };
    reader.readAsText(file);
    this.projectInput.value = "";
  }

  private preloadImages(): void {
    for (const comp of this.project.comps) {
      for (const layer of comp.layers) {
        if (!layer.image) continue;
        const image = new Image();
        image.onload = () => {
          registerImage(layer.image!, image);
          this.renderStage();
        };
        image.src = layer.image;
      }
    }
  }

  /* --------------------------------- exports -------------------------------- */

  private exportFrame(): void {
    const comp = this.currentComp();
    const url = renderFrameDataUrl(this.project, comp, this.time, 1);
    downloadUrl(url, `${slugify(comp.name)}-${timecode(this.time, comp.fps).replace(/:/g, "-")}.png`);
    this.toast("Frame exported as PNG");
  }

  private saveProject(): void {
    downloadText(JSON.stringify(this.project, null, 2), `${slugify(this.project.name)}.aeproj.json`);
    this.toast("Project saved");
  }

  private addToQueue(): void {
    const comp = this.currentComp();
    if (this.queue.some(item => item.compId === comp.id && item.status !== "complete")) {
      this.toast("Already in the render queue");
      return;
    }
    this.queue.push({
      id: makeId("queue"),
      compId: comp.id,
      name: comp.name,
      output: "Contact sheet 4×3",
      status: "queued",
      progress: 0
    });
    this.leftTab = "queue";
    this.renderLeft();
    this.renderTopbarState();
    this.toast(`${comp.name} added to the render queue`);
  }

  private async renderQueue(): Promise<void> {
    const pending = this.queue.filter(item => item.status !== "rendering" && item.status !== "complete");
    if (!pending.length) {
      this.toast("Nothing queued to render");
      return;
    }
    for (const item of pending) {
      await this.renderQueueItem(item);
    }
    this.toast("Render queue complete");
  }

  private async renderQueueItem(item: QueueItem): Promise<void> {
    item.status = "rendering";
    item.progress = 2;
    this.renderLeft();
    this.renderTopbarState();
    for (let step = 1; step <= 18; step += 1) {
      await nextFrame();
      item.progress = Math.min(94, step * 5);
      const bar = maybe<HTMLElement>(`[data-queue-id="${item.id}"] .ec-progress span`);
      if (bar) bar.style.width = `${item.progress}%`;
      const label = maybe<HTMLElement>(`[data-queue-id="${item.id}"] .ec-queue-bottom span`);
      if (label) label.textContent = `${Math.round(item.progress)}%`;
    }
    const comp = compById(this.project, item.compId);
    if (!comp) {
      item.status = "complete";
      item.progress = 100;
      this.renderLeft();
      return;
    }
    const sheet = renderContactSheet(this.project, comp, 4, 3, 480);
    downloadUrl(sheet, `${slugify(comp.name)}-contact-sheet.png`);
    downloadText(JSON.stringify(this.project, null, 2), `${slugify(this.project.name)}.aeproj.json`);
    item.status = "complete";
    item.progress = 100;
    this.renderLeft();
    this.renderTopbarState();
    this.toast(`${comp.name} rendered`);
  }


}

new EffectCraft().start();
