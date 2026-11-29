import "@gausszhou/litegui-components/style.css";
import "./style.css";

import { HeaderBar } from "@gausszhou/litegui-components";
import {
  BRUSHES,
  GENERATORS,
  METAL_MATERIALS,
  SMART_MATERIALS,
  drawBrushTile,
  drawMaterialBall,
  drawMaterialTile,
  findMaterial,
  type MaterialDef
} from "./assets";
import { icon } from "./icons";
import { FallbackViewport } from "./fallback";
import {
  buildModel,
  modelBounds,
  projectPointToFaces,
  uvScaleForFace,
  type MeshPart,
  type RayHit,
  type UVRect,
  type Vec3
} from "./model";
import {
  BLEND_MODES,
  CHANNELS,
  channelComposite,
  cloneLayerTree,
  compositeAux,
  compositeColor,
  createDemoSets,
  createFillLayer,
  createFolder,
  createPaintLayer,
  displayResolution,
  drawLayerThumbnail,
  findLayer,
  findParent,
  flattenLayers,
  invalidate,
  layerMemoryMB,
  paintTarget,
  setResolution,
  stampBrush,
  type BlendMode,
  type ChannelId,
  type LayerNode,
  type TextureSet
} from "./texture";
import { button, contextMenu, el, iconButton, openMenu, openModal, slider, toast, type SliderHandle } from "./ui";
import { UVView, type UVPaintPoint } from "./uvview";
import { Viewport3D } from "./viewport3d";

type Mode = "painting" | "bake" | "render";
type ToolId = "paint" | "eraser" | "projection" | "polygon" | "smudge" | "clone" | "path" | "geometry-mask" | "picker";
type AssetTab = "materials" | "smart" | "generators" | "brushes";
type LayerTab = "layers" | "settings";
type PanelId = "assets" | "layers" | "properties" | "options" | "status" | "toolrail";

const TOOLS: Array<{ id: ToolId; label: string; key: string; icon: string }> = [
  { id: "paint", label: "Paint", key: "1", icon: "brush" },
  { id: "eraser", label: "Eraser", key: "2", icon: "eraser" },
  { id: "projection", label: "Projection", key: "3", icon: "projection" },
  { id: "polygon", label: "Polygon fill", key: "4", icon: "polygon" },
  { id: "smudge", label: "Smudge", key: "5", icon: "smudge" },
  { id: "clone", label: "Clone", key: "6", icon: "clone" },
  { id: "path", label: "Path", key: "7", icon: "path" },
  { id: "geometry-mask", label: "Geometry mask", key: "8", icon: "geometryMask" },
  { id: "picker", label: "Color picker", key: "P", icon: "picker" }
];

const CAMERA_VIEWS: Array<{ id: string; label: string; yaw: number; pitch: number; distance: number }> = [
  { id: "default", label: "Default camera", yaw: 0.4, pitch: 0.14, distance: 11.4 },
  { id: "front", label: "Front", yaw: 0, pitch: 0.07, distance: 10.4 },
  { id: "three-quarter", label: "Three-quarter", yaw: 0.78, pitch: 0.2, distance: 11.8 },
  { id: "right", label: "Right side", yaw: Math.PI / 2, pitch: 0.1, distance: 10.6 },
  { id: "top", label: "Top", yaw: 0.2, pitch: 1.05, distance: 11.2 },
  { id: "back", label: "Back", yaw: Math.PI, pitch: 0.12, distance: 11.4 }
];

const PREVIEW_CHANNELS: Array<{ id: ChannelId; label: string }> = [
  { id: "color", label: "Material" },
  { id: "color", label: "Base color" },
  { id: "rough", label: "Roughness" },
  { id: "metal", label: "Metallic" },
  { id: "height", label: "Height" }
];

const MOUNT = `<div class="tc-app" id="tc-app" data-theme="dark" data-mode="painting" data-layout="split">
  <div class="tc-topbar-slot" id="tc-topbar"></div>
  <div class="tc-options" id="tc-options">
    <div class="tc-brush-slots" id="tc-brush-slots"></div>
    <div class="tc-options__fields" id="tc-options-fields"></div>
    <div class="tc-options__toggles" id="tc-options-toggles"></div>
    <span class="tc-spacer"></span>
    <div class="tc-options__views" id="tc-view-buttons"></div>
    <div class="tc-options__panels" id="tc-panel-buttons"></div>
  </div>
  <div class="tc-body" id="tc-body">
    <nav class="tc-toolrail" id="tc-toolrail"></nav>
    <aside class="tc-left" id="tc-left"></aside>
    <main class="tc-center" id="tc-center">
      <div class="tc-views" id="tc-views">
        <section class="tc-view tc-view--3d" id="tc-view3d">
          <div class="tc-view__chips">
            <button class="tc-chip" id="tc-camera-chip" data-act="camera-menu"></button>
            <button class="tc-chip" id="tc-preview-chip" data-act="preview-menu">Material</button>
          </div>
          <div class="tc-view__host" id="tc-host3d"></div>
        </section>
        <div class="tc-splitter" id="tc-splitter" title="Resize views"></div>
        <section class="tc-view tc-view--2d" id="tc-view2d">
          <div class="tc-view__chips">
            <button class="tc-chip" data-act="camera-menu">Default camera</button>
            <button class="tc-chip" data-act="preview-menu">Material</button>
          </div>
          <div class="tc-view__host" id="tc-host2d"></div>
        </section>
      </div>
      <div class="tc-bakebar" id="tc-bakebar" hidden>
        <button class="tc-btn tc-btn--primary" data-act="bake-selected" id="tc-bake-button">Bake selected textures</button>
        <button class="tc-btn" data-act="return-painting">Return to painting mode</button>
      </div>
      <div class="tc-render-card" id="tc-render-card" hidden></div>
    </main>
    <aside class="tc-right" id="tc-right">
      <div class="tc-set-panel" id="tc-set-panel"></div>
      <div class="tc-layer-panel" id="tc-layer-panel"></div>
      <div class="tc-props" id="tc-props"></div>
    </aside>
    <nav class="tc-panelrail" id="tc-panelrail"></nav>
  </div>
  <footer class="tc-status" id="tc-status"></footer>
</div>
<div class="tc-modal-layer" id="tc-modal-layer" hidden></div>
<div class="tc-toasts" id="tc-toasts"></div>`;

interface StrokeState {
  set: TextureSet;
  layer: LayerNode;
  canvas: HTMLCanvasElement;
  before: ImageData;
  isMask: boolean;
  dabs: number;
}

interface HistoryEntry {
  label: string;
  undo: () => void;
  redo: () => void;
}

interface DebugApi {
  mode: () => Mode;
  strokes: () => number;
  undoCount: () => number;
  redoCount: () => number;
  activeSet: () => string;
  activeLayer: () => string | null;
  layerNames: () => string[];
  webgl: () => boolean;
  colorAt: (u: number, v: number) => string;
  snapshotTexture: () => string;
  textureHash: () => number;
  pickAt: (x: number, y: number) => { part: string; textured: boolean; u: number; v: number } | null;
  undo: () => void;
  redo: () => void;
}

class TextureCraft {
  private app: HTMLElement;
  private parts: MeshPart[];
  private bounds: ReturnType<typeof modelBounds>;
  private sets: TextureSet[] = [];
  private activeSetId = "plastic-shell";
  private mode: Mode = "painting";
  private tool: ToolId = "paint";
  private brushIndex = 0;
  private brushSize = 26;
  private flow = 100;
  private strokeOpacity = 100;
  private spacing = 10;
  private brushColor = "#c4453d";
  private materialId = "copper";
  private previewChannel: ChannelId = "color";
  private assetTab: AssetTab = "materials";
  private assetQuery = "";
  private layerTab: LayerTab = "layers";
  private symmetry = false;
  private lazyMouse = false;
  private particleBrush = false;
  private quickMask = false;
  private theme: "dark" | "light" = "dark";
  private layout: "split" | "3d" | "2d" = "split";
  private splitRatio = 0.54;
  private panels: Record<PanelId, boolean> = {
    assets: true,
    layers: true,
    properties: true,
    options: true,
    status: true,
    toolrail: true
  };
  private viewport!: Viewport3D;
  private uvView!: UVView;
  private topbar!: HeaderBar;
  private sizeSlider!: SliderHandle;
  private flowSlider!: SliderHandle;
  private opacitySlider!: SliderHandle;
  private spacingSlider!: SliderHandle;
  private stroke: StrokeState | null = null;
  private undoStack: HistoryEntry[] = [];
  private redoStack: HistoryEntry[] = [];
  private textureFrame: number | null = null;
  private strokeCount = 0;
  private cameraViewId = "default";
  private webglAvailable = true;
  private baked = false;
  private renderTimer: number | null = null;
  private renderSamples = 0;
  private renderTotal = 256;
  private renderBounces = 6;
  private denoise = true;
  private cpuRender = false;
  private gpuName = "WebGL2";

  constructor() {
    const host = document.querySelector<HTMLDivElement>("#app");
    if (!host) throw new Error("#app is missing");
    host.innerHTML = MOUNT;
    this.app = document.querySelector<HTMLElement>("#tc-app")!;
    this.parts = buildModel();
    this.bounds = modelBounds(this.parts);
    this.sets = createDemoSets();

    this.buildTopbar();
    this.buildOptions();
    this.buildToolrail();
    this.buildViews();
    this.buildPanelRail();
    this.buildStatus();
    this.bindGlobal();
    this.renderAll();
    this.syncAllTextures();
    this.frameCamera("default");
    this.startClock();
    this.installDebugApi();
    this.app.dataset.ready = "1";
  }

  /* ------------------------------------------------------------ shell */

  private buildTopbar(): void {
    this.topbar = new HeaderBar({ className: "tc-topbar", variant: "topbar" });
    document.querySelector<HTMLElement>("#tc-topbar")!.appendChild(this.topbar.root);
    const menus: Array<{ id: string; label: string; build: () => import("./ui").MenuEntry[] }> = [
      { id: "file", label: "File", build: () => this.fileMenu() },
      { id: "edit", label: "Edit", build: () => this.editMenu() },
      { id: "mode", label: "Mode", build: () => this.modeMenu() },
      { id: "window", label: "Window", build: () => this.windowMenu() },
      { id: "viewport", label: "Viewport", build: () => this.viewportMenu() },
      { id: "help", label: "Help", build: () => this.helpMenu() }
    ];
    const menuBar = el("nav", "tc-menubar");
    for (const menu of menus) {
      const trigger = el("button", "tc-menubar__item");
      trigger.type = "button";
      trigger.textContent = menu.label;
      trigger.dataset.menu = menu.id;
      trigger.setAttribute("aria-haspopup", "menu");
      trigger.addEventListener("click", () => {
        trigger.classList.add("is-open");
        openMenu(trigger, menu.build());
        const clear = () => {
          trigger.classList.remove("is-open");
          document.removeEventListener("pointerdown", clear, true);
          document.removeEventListener("keydown", clear);
        };
        document.addEventListener("pointerdown", clear, true);
        document.addEventListener("keydown", clear);
      });
      menuBar.appendChild(trigger);
    }
    this.topbar.left.appendChild(menuBar);

    const modeLabel = el("span", "tc-mode-label", "Painting");
    modeLabel.id = "tc-mode-label";
    this.topbar.right.appendChild(modeLabel);
    for (const [name, label] of [
      ["windowMin", "Minimize"],
      ["windowMax", "Maximize"],
      ["windowClose", "Close"]
    ] as const) {
      const control = el("button", "tc-window-btn");
      control.type = "button";
      control.title = label;
      control.innerHTML = icon(name, 12);
      control.addEventListener("click", () => toast(`${label} is disabled in the web build.`, 1800));
      this.topbar.right.appendChild(control);
    }
  }

  private buildOptions(): void {
    const slots = document.querySelector<HTMLElement>("#tc-brush-slots")!;
    for (let i = 0; i < 6; i++) {
      const preset = BRUSHES[i];
      const slot = el("button", "tc-brush-slot");
      slot.type = "button";
      slot.dataset.brushSlot = String(i);
      slot.title = preset.name;
      const canvas = document.createElement("canvas");
      canvas.width = 20;
      canvas.height = 20;
      drawBrushTile(canvas, preset);
      slot.appendChild(canvas);
      slots.appendChild(slot);
    }

    const fields = document.querySelector<HTMLElement>("#tc-options-fields")!;
    this.sizeSlider = slider({
      label: "Size",
      min: 1,
      max: 200,
      value: this.brushSize,
      onInput: value => {
        this.brushSize = value;
        this.updateBrushCursors();
      }
    });
    this.flowSlider = slider({
      label: "Flow",
      min: 1,
      max: 100,
      value: this.flow,
      onInput: value => {
        this.flow = value;
      }
    });
    this.opacitySlider = slider({
      label: "Stroke opacity",
      min: 1,
      max: 100,
      value: this.strokeOpacity,
      onInput: value => {
        this.strokeOpacity = value;
      }
    });
    this.spacingSlider = slider({
      label: "Spacing",
      min: 1,
      max: 100,
      value: this.spacing,
      onInput: value => {
        this.spacing = value;
      }
    });
    fields.append(this.sizeSlider.root, this.flowSlider.root, this.opacitySlider.root, this.spacingSlider.root);

    const toggles = document.querySelector<HTMLElement>("#tc-options-toggles")!;
    for (const [id, name, title] of [
      ["symmetry", "symmetry", "Symmetry (X)"],
      ["lazy", "smudge", "Lazy mouse"],
      ["particle", "noise", "Particle brush"]
    ] as const) {
      const toggle = iconButton(name, title, 15, "tc-toggle");
      toggle.dataset.toggle = id;
      toggles.appendChild(toggle);
    }

    const views = document.querySelector<HTMLElement>("#tc-view-buttons")!;
    for (const [id, name, title] of [
      ["3d", "view3d", "3D view"],
      ["split", "split", "3D and 2D views"],
      ["2d", "view2d", "2D UV view"]
    ] as const) {
      const viewButton = iconButton(name, title, 15, "tc-segment");
      viewButton.dataset.viewLayout = id;
      views.appendChild(viewButton);
    }

    const panelButtons = document.querySelector<HTMLElement>("#tc-panel-buttons")!;
    for (const [id, name, title] of [
      ["assets", "panelLeft", "Toggle Assets"],
      ["layers", "layers", "Toggle Layers"],
      ["properties", "settings", "Toggle Properties"],
      ["help", "help", "Keyboard shortcuts"]
    ] as const) {
      const panelButton = iconButton(name, title, 15, "tc-panel-toggle");
      if (id === "help") panelButton.dataset.act = "shortcuts";
      else panelButton.dataset.panelToggle = id;
      panelButtons.appendChild(panelButton);
    }
  }

  private buildToolrail(): void {
    const rail = document.querySelector<HTMLElement>("#tc-toolrail")!;
    TOOLS.forEach(tool => {
      const toolButton = el("button", "tc-tool");
      toolButton.type = "button";
      toolButton.dataset.toolId = tool.id;
      toolButton.title = `${tool.label} (${tool.key})`;
      toolButton.innerHTML = icon(tool.icon, 17);
      rail.appendChild(toolButton);
    });
    rail.appendChild(el("div", "tc-toolrail__sep"));
    const symmetry = iconButton("symmetry", "Symmetry (X)", 16, "tc-tool tc-tool--toggle");
    symmetry.dataset.toggle = "symmetry";
    const quickMask = iconButton("quickmask", "Quick mask (Y)", 16, "tc-tool tc-tool--toggle");
    quickMask.dataset.toggle = "quick-mask";
    rail.append(symmetry, quickMask);
    rail.appendChild(el("span", "tc-spacer"));
    const settings = iconButton("settings", "Brush settings", 16, "tc-tool tc-tool--toggle");
    settings.dataset.act = "brush-settings";
    rail.appendChild(settings);
  }

  private buildViews(): void {
    const host = document.querySelector<HTMLElement>("#tc-host3d")!;
    const forceFallback = new URLSearchParams(window.location.search).has("nogl");
    if (forceFallback) {
      this.webglAvailable = false;
      this.viewport = new FallbackViewport(host, "WebGL2 was disabled for this preview.") as unknown as Viewport3D;
    } else {
      try {
        this.viewport = new Viewport3D({
          container: host,
          parts: this.parts,
          bounds: this.bounds,
          onStrokeStart: hit => this.beginStroke(hit, null),
          onStrokeMove: hit => this.continueStroke(hit, null),
          onStrokeEnd: () => this.endStroke(),
          onHover: hit => this.onHover(hit),
          onCameraChange: () => {
            this.cameraViewId = "custom";
            this.updateCameraChip();
          }
        });
      } catch (error) {
        console.warn("TextureCraft fell back to the 2D preview:", error);
        // A partially constructed WebGL viewport may already be in the DOM; drop it so the
        // fallback canvas is the only 3D viewport in the document.
        host.replaceChildren();
        this.webglAvailable = false;
        this.viewport = new FallbackViewport(
          host,
          "This browser could not create a WebGL2 context. 3D painting is disabled."
        ) as unknown as Viewport3D;
        toast("WebGL2 is unavailable — running the 2D fallback preview.", 3600);
      }
    }
    this.app.dataset.webgl = this.webglAvailable ? "1" : "0";
    this.gpuName = this.viewport.rendererName();

    this.uvView = new UVView({
      container: document.querySelector<HTMLElement>("#tc-host2d")!,
      getTexture: () => this.uvDisplayCanvas(),
      getIslands: () => this.activeIslands(),
      onStrokeStart: point => this.beginUVStroke(point),
      onStrokeMove: point => this.continueUVStroke(point),
      onStrokeEnd: () => this.endStroke()
    });

    const splitter = document.querySelector<HTMLElement>("#tc-splitter")!;
    let dragging = false;
    splitter.addEventListener("pointerdown", event => {
      dragging = true;
      splitter.setPointerCapture(event.pointerId);
      event.preventDefault();
    });
    splitter.addEventListener("pointermove", event => {
      if (!dragging) return;
      const container = document.querySelector<HTMLElement>("#tc-views")!;
      const rect = container.getBoundingClientRect();
      const ratio = (event.clientX - rect.left) / rect.width;
      this.splitRatio = Math.max(0.25, Math.min(0.78, ratio));
      this.applyLayout();
      this.viewport.render();
      this.uvView.invalidate();
    });
    const stop = (event: PointerEvent) => {
      dragging = false;
      if (splitter.hasPointerCapture(event.pointerId)) splitter.releasePointerCapture(event.pointerId);
    };
    splitter.addEventListener("pointerup", stop);
    splitter.addEventListener("pointercancel", stop);
    this.applyLayout();
    this.updateCameraChip();
  }

  private buildPanelRail(): void {
    const rail = document.querySelector<HTMLElement>("#tc-panelrail")!;
    const entries: Array<[PanelId, string, string]> = [
      ["assets", "panelLeft", "Assets"],
      ["layers", "layers", "Layers"],
      ["properties", "settings", "Properties"],
      ["options", "brush", "Tool options"],
      ["status", "info", "Status bar"]
    ];
    for (const [id, name, title] of entries) {
      const railButton = iconButton(name, title, 16, "tc-rail-btn");
      railButton.dataset.panelToggle = id;
      rail.appendChild(railButton);
    }
    const help = iconButton("help", "Help", 16, "tc-rail-btn");
    help.dataset.act = "shortcuts";
    rail.appendChild(help);
  }

  private buildStatus(): void {
    const status = document.querySelector<HTMLElement>("#tc-status")!;
    status.innerHTML = `
      <span class="tc-status__item" id="tc-ui-ms">UI 0.0 ms</span>
      <span class="tc-status__item" id="tc-layer-memory">Layer memory: 0 MB</span>
      <span class="tc-status__hint" id="tc-status-hint"></span>
      <span class="tc-spacer"></span>
      <span class="tc-status__item tc-status__version" id="tc-status-version">Version: 0.2.0</span>`;
    this.updateStatus();
  }

  private bindGlobal(): void {
    this.app.addEventListener("click", this.onClick);
    this.app.addEventListener("change", this.onChange);
    this.app.addEventListener("input", this.onInput);
    this.app.addEventListener("dblclick", this.onDoubleClick);
    this.app.addEventListener("contextmenu", this.onContextMenu);
    window.addEventListener("keydown", this.onKeyDown);
  }

  private startClock(): void {
    window.setInterval(() => {
      const ms = document.querySelector<HTMLElement>("#tc-ui-ms");
      if (ms) {
        const frame = this.viewport.lastFrameMs;
        ms.textContent = `UI ${(frame > 0 ? frame : 0.9).toFixed(1)} ms`;
      }
    }, 700);
  }

  /* --------------------------------------------------------- state utils */

  private get activeSet(): TextureSet {
    return this.sets.find(set => set.id === this.activeSetId) ?? this.sets[0];
  }

  private activeLayer(): LayerNode | null {
    return findLayer(this.activeSet.layers, this.activeSet.activeLayerId);
  }

  private brush() {
    return BRUSHES[this.brushIndex] ?? BRUSHES[0];
  }

  private layerIndexName(prefix: string): string {
    let index = 1;
    const names = flattenLayers(this.activeSet.layers).map(layer => layer.name);
    while (names.includes(`${prefix} ${index}`)) index++;
    return `${prefix} ${index}`;
  }

  private pushHistory(label: string, undo: () => void, redo: () => void): void {
    this.undoStack.push({ label, undo, redo });
    if (this.undoStack.length > 24) this.undoStack.shift();
    this.redoStack = [];
  }

  private undo(): void {
    const entry = this.undoStack.pop();
    if (!entry) {
      toast("Nothing to undo.");
      return;
    }
    entry.undo();
    this.redoStack.push(entry);
    this.renderAll();
    this.syncAllTextures();
    toast(`Undo: ${entry.label}`, 1500);
  }

  private redo(): void {
    const entry = this.redoStack.pop();
    if (!entry) {
      toast("Nothing to redo.");
      return;
    }
    entry.redo();
    this.undoStack.push(entry);
    this.renderAll();
    this.syncAllTextures();
    toast(`Redo: ${entry.label}`, 1500);
  }

  /* ------------------------------------------------------------- render */

  private renderAll(): void {
    this.app.dataset.mode = this.mode;
    this.app.dataset.layout = this.mode === "painting" ? this.layout : "3d";
    this.app.dataset.theme = this.theme;
    this.renderOptionsState();
    this.renderToolrail();
    this.renderLeft();
    this.renderSetList();
    this.renderLayerPanel();
    this.renderProperties();
    this.renderPanelButtons();
    this.renderBakeBar();
    this.renderRenderCard();
    this.applyPanels();
    this.updateStatus();
    this.updateCameraChip();
  }

  private renderOptionsState(): void {
    const label = document.querySelector<HTMLElement>("#tc-mode-label");
    if (label) label.textContent = this.mode === "bake" ? "Baking" : this.mode === "render" ? "Rendering" : "Painting";
    document.querySelectorAll<HTMLElement>("[data-brush-slot]").forEach(slot => {
      slot.classList.toggle("is-active", Number(slot.dataset.brushSlot) === this.brushIndex);
    });
    document.querySelectorAll<HTMLElement>("[data-toggle]").forEach(toggle => {
      const id = toggle.dataset.toggle;
      const active =
        (id === "symmetry" && this.symmetry) ||
        (id === "lazy" && this.lazyMouse) ||
        (id === "particle" && this.particleBrush) ||
        (id === "quick-mask" && this.quickMask);
      toggle.classList.toggle("is-active", active);
    });
    document.querySelectorAll<HTMLElement>("[data-view-layout]").forEach(view => {
      view.classList.toggle("is-active", view.dataset.viewLayout === this.layout);
    });
    this.sizeSlider?.set(this.brushSize);
    this.flowSlider?.set(this.flow);
    this.opacitySlider?.set(this.strokeOpacity);
    this.spacingSlider?.set(this.spacing);
    const slotTitle = document.querySelector<HTMLElement>("#tc-brush-slots");
    if (slotTitle) slotTitle.title = this.brush().name;
  }

  private renderToolrail(): void {
    document.querySelectorAll<HTMLElement>("[data-tool-id]").forEach(tool => {
      tool.classList.toggle("is-active", tool.dataset.toolId === this.tool);
    });
  }

  private renderPanelButtons(): void {
    document.querySelectorAll<HTMLElement>("[data-panel-toggle]").forEach(panel => {
      const id = panel.dataset.panelToggle as PanelId;
      panel.classList.toggle("is-active", Boolean(this.panels[id]));
    });
  }

  private applyPanels(): void {
    const mapping: Array<[PanelId, string]> = [
      ["assets", "#tc-left"],
      ["layers", "#tc-right"],
      ["properties", "#tc-props"],
      ["options", "#tc-options"],
      ["status", "#tc-status"],
      ["toolrail", "#tc-toolrail"]
    ];
    for (const [id, selector] of mapping) {
      const element = document.querySelector<HTMLElement>(selector);
      if (element) element.dataset.hidden = this.panels[id] ? "0" : "1";
    }
  }

  private applyLayout(): void {
    const view3d = document.querySelector<HTMLElement>("#tc-view3d")!;
    const view2d = document.querySelector<HTMLElement>("#tc-view2d")!;
    const splitter = document.querySelector<HTMLElement>("#tc-splitter")!;
    const showSplit = this.mode === "painting" && this.layout === "split";
    const show3d = this.mode !== "painting" ? true : this.layout !== "2d";
    const show2d = this.mode === "painting" && this.layout !== "3d";
    view3d.hidden = !show3d;
    view2d.hidden = !show2d;
    splitter.hidden = !showSplit;
    if (showSplit) {
      view3d.style.flex = `0 0 ${this.splitRatio * 100}%`;
      view2d.style.flex = "1 1 0";
    } else {
      view3d.style.flex = "1 1 0";
      view2d.style.flex = "1 1 0";
    }
    if (show2d) this.uvView?.invalidate();
    if (show3d) this.viewport?.render();
    this.app.dataset.show3d = show3d ? "1" : "0";
    this.app.dataset.show2d = show2d ? "1" : "0";
  }

  /* -------------------------------------------------------------- status */

  private updateStatus(): void {
    const memory = document.querySelector<HTMLElement>("#tc-layer-memory");
    if (memory) memory.textContent = `Layer memory: ${layerMemoryMB(this.sets)} MB`;
    const version = document.querySelector<HTMLElement>("#tc-status-version");
    if (version) {
      version.textContent = `Version: 0.2.0 (${this.gpuName})`;
      version.title = this.gpuName;
    }
    const hint = document.querySelector<HTMLElement>("#tc-status-hint");
    if (hint) {
      hint.textContent =
        this.mode === "bake"
          ? "Select the mesh maps to bake, then choose Bake selected textures."
          : "Right-drag to orbit · Middle-drag to pan · Scroll to zoom · F to frame";
    }
  }

  /* -------------------------------------------------------------- camera */

  private frameCamera(viewId: string): void {
    const view = CAMERA_VIEWS.find(entry => entry.id === viewId) ?? CAMERA_VIEWS[0];
    this.cameraViewId = view.id;
    this.viewport.camera.yaw = view.yaw;
    this.viewport.camera.pitch = view.pitch;
    this.viewport.camera.distance = view.distance;
    this.viewport.camera.target = [this.bounds.center[0], this.bounds.center[1] + 0.05, this.bounds.center[2]];
    this.viewport.render();
    this.updateCameraChip();
  }

  private updateCameraChip(): void {
    const chip = document.querySelector<HTMLElement>("#tc-camera-chip");
    if (!chip) return;
    const view = CAMERA_VIEWS.find(entry => entry.id === this.cameraViewId);
    chip.innerHTML = `${view?.label ?? "Custom view"}<span class="tc-chip__caret">${icon("chevronDown", 11)}</span>`;
  }

  /* -------------------------------------------------------------- menus */

  private fileMenu(): import("./ui").MenuEntry[] {
    return [
      { label: "New project…", shortcut: "Ctrl+N", icon: "plus", action: () => this.openNewProject() },
      { label: "Open project…", shortcut: "Ctrl+O", icon: "folder", action: () => this.openProjectFile() },
      { label: "Save project", shortcut: "Ctrl+S", icon: "save", action: () => this.saveProject() },
      { label: "Save project as…", icon: "download", action: () => this.saveProject() },
      { separator: true },
      {
        label: "Export textures…",
        shortcut: "Ctrl+Shift+E",
        icon: "export",
        action: () => this.openExportDialog()
      },
      { separator: true },
      { label: "Close", icon: "close", action: () => toast("The web build stays open — close the tab instead.") }
    ];
  }

  private editMenu(): import("./ui").MenuEntry[] {
    return [
      { label: "Undo", shortcut: "Ctrl+Z", icon: "undo", disabled: !this.undoStack.length, action: () => this.undo() },
      {
        label: "Redo",
        shortcut: "Ctrl+Shift+Z",
        icon: "redo",
        disabled: !this.redoStack.length,
        action: () => this.redo()
      },
      { separator: true },
      { label: "Duplicate layer", shortcut: "Ctrl+D", icon: "duplicate", action: () => this.duplicateLayer() },
      { label: "Group layers", shortcut: "Ctrl+G", icon: "folder", action: () => this.groupActiveLayer() },
      { label: "Delete layer", shortcut: "Delete", icon: "trash", action: () => this.deleteActiveLayer() },
      { separator: true },
      { label: "Preferences…", icon: "settings", action: () => this.openPreferences() },
      { label: "Keyboard shortcuts…", shortcut: "?", icon: "help", action: () => this.openShortcuts() }
    ];
  }

  private modeMenu(): import("./ui").MenuEntry[] {
    return [
      { label: "Painting", shortcut: "F9", checked: this.mode === "painting", action: () => this.setMode("painting") },
      {
        label: "Bake mesh maps",
        shortcut: "F8",
        checked: this.mode === "bake",
        action: () => this.setMode("bake")
      },
      {
        label: "Rendering (path traced)",
        shortcut: "F10",
        checked: this.mode === "render",
        action: () => this.setMode("render")
      },
      { separator: true },
      { label: "Bake selected textures", icon: "bake", action: () => this.bakeSelected() }
    ];
  }

  private windowMenu(): import("./ui").MenuEntry[] {
    const toggle =
      (id: PanelId): (() => void) =>
      () => {
        this.panels[id] = !this.panels[id];
        this.renderAll();
      };
    return [
      { label: "Assets", checked: this.panels.assets, action: toggle("assets") },
      { label: "Layers", checked: this.panels.layers, action: toggle("layers") },
      { label: "Properties", checked: this.panels.properties, action: toggle("properties") },
      { label: "Tool options", checked: this.panels.options, action: toggle("options") },
      { label: "Tool shelf", checked: this.panels.toolrail, action: toggle("toolrail") },
      { label: "Status bar", checked: this.panels.status, action: toggle("status") },
      { separator: true },
      {
        label: "Light theme",
        checked: this.theme === "light",
        action: () => {
          this.theme = this.theme === "light" ? "dark" : "light";
          this.renderAll();
          toast(`${this.theme === "light" ? "Light" : "Dark"} theme`, 1200);
        }
      },
      {
        label: "Reset layout",
        action: () => {
          this.panels = { assets: true, layers: true, properties: true, options: true, status: true, toolrail: true };
          this.layout = "split";
          this.splitRatio = 0.54;
          this.applyLayout();
          this.renderAll();
        }
      }
    ];
  }

  private viewportMenu(): import("./ui").MenuEntry[] {
    return [
      { label: "Frame", shortcut: "F", icon: "fit", action: () => this.frameCamera("default") },
      { label: "Front", action: () => this.frameCamera("front") },
      { label: "Three-quarter", action: () => this.frameCamera("three-quarter") },
      { label: "Right side", action: () => this.frameCamera("right") },
      { label: "Top", action: () => this.frameCamera("top") },
      { separator: true },
      { label: "Reset lighting", icon: "light", action: () => this.viewport.resetLight() },
      { label: "Split view", checked: this.layout === "split", action: () => this.setLayout("split") },
      {
        label: "Brush cursor",
        checked: this.tool === "paint" || this.tool === "eraser",
        action: () => this.toggleBrushCursor()
      }
    ];
  }

  private helpMenu(): import("./ui").MenuEntry[] {
    return [
      {
        label: "Documentation",
        icon: "info",
        action: () => window.open("https://craft.wiki/apps/texturecraft/overview/", "_blank", "noopener")
      },
      { label: "Keyboard shortcuts", shortcut: "?", icon: "help", action: () => this.openShortcuts() },
      { separator: true },
      { label: "About TextureCraft", icon: "texture", action: () => this.openAbout() }
    ];
  }

  /* -------------------------------------------------------------- left */

  private renderLeft(): void {
    if (this.mode === "bake") {
      this.renderBakePanel();
      return;
    }
    this.renderAssets();
  }

  private renderAssets(): void {
    const panel = document.querySelector<HTMLElement>("#tc-left")!;
    const tabs: Array<[AssetTab, string]> = [
      ["materials", "Materials"],
      ["smart", "Smart"],
      ["generators", "Gen"],
      ["brushes", "Brushes"]
    ];
    panel.innerHTML = `
      <div class="tc-panel-head">
        <span class="tc-panel-title">Assets</span>
        <div class="tc-panel-head__actions">
          ${iconButton("plus", "Create material", 14).outerHTML}
          ${iconButton("import", "Import assets", 14).outerHTML}
          ${iconButton("filter", "Filter", 14).outerHTML}
          ${iconButton("save", "Save shelf", 14).outerHTML}
        </div>
      </div>
      <div class="tc-asset-search">
        ${icon("search", 13)}
        <input type="search" id="tc-asset-search" placeholder="Search all assets" value="${this.assetQuery}" />
      </div>
      <div class="tc-asset-tabs">
        ${tabs
          .map(
            ([id, label]) =>
              `<button class="tc-asset-tab${
                id === this.assetTab ? " is-active" : ""
              }" data-asset-tab="${id}">${label}</button>`
          )
          .join("")}
      </div>
      <div class="tc-asset-scroll" id="tc-asset-scroll"></div>`;
    this.renderAssetGrid();
  }

  private renderAssetGrid(): void {
    const scroll = document.querySelector<HTMLElement>("#tc-asset-scroll");
    if (!scroll) return;
    const query = this.assetQuery.trim().toLowerCase();
    if (this.assetTab === "brushes") {
      const items = BRUSHES.filter(brush => !query || brush.name.toLowerCase().includes(query));
      scroll.innerHTML = `<div class="tc-asset-group-title">Brushes</div><div class="tc-asset-grid"></div>`;
      const grid = scroll.querySelector<HTMLElement>(".tc-asset-grid")!;
      for (const brush of items) {
        const card = el("button", "tc-asset");
        card.type = "button";
        card.title = `${brush.name} · hardness ${Math.round(brush.hardness * 100)}%`;
        const canvas = document.createElement("canvas");
        canvas.width = 66;
        canvas.height = 66;
        drawBrushTile(canvas, brush);
        const label = el("span", "tc-asset__name", brush.name);
        card.append(canvas, label);
        if (BRUSHES[this.brushIndex].id === brush.id) card.classList.add("is-active");
        card.addEventListener("click", () => {
          this.brushIndex = BRUSHES.findIndex(entry => entry.id === brush.id);
          this.renderOptionsState();
          this.renderAssetGrid();
          toast(`Brush: ${brush.name}`, 1200);
        });
        grid.appendChild(card);
      }
      return;
    }
    const source =
      this.assetTab === "smart" ? SMART_MATERIALS : this.assetTab === "generators" ? GENERATORS : METAL_MATERIALS;
    const items = source.filter(material => !query || material.name.toLowerCase().includes(query));
    const groupLabel =
      this.assetTab === "materials" ? "Metal" : this.assetTab === "smart" ? "Smart materials" : "Generators";
    scroll.innerHTML = `<div class="tc-asset-group-title">${groupLabel}</div><div class="tc-asset-grid"></div>`;
    const grid = scroll.querySelector<HTMLElement>(".tc-asset-grid")!;
    for (const material of items) {
      const card = el("button", "tc-asset");
      card.type = "button";
      card.dataset.asset = material.id;
      card.title = `${material.name}${
        material.detail ? ` — ${material.detail}` : ""
      }\nClick to set the brush colour, double-click to apply to the selected fill layer.`;
      const canvas = document.createElement("canvas");
      canvas.width = 66;
      canvas.height = 66;
      if (this.assetTab === "materials") drawMaterialBall(canvas, material);
      else drawMaterialTile(canvas, material);
      const label = el("span", "tc-asset__name", material.name);
      card.append(canvas, label);
      if (this.materialId === material.id) card.classList.add("is-active");
      grid.appendChild(card);
    }
    if (!items.length) {
      scroll.innerHTML += `<p class="tc-empty">No assets match “${this.assetQuery}”.</p>`;
    }
  }

  private selectMaterial(material: MaterialDef): void {
    this.materialId = material.id;
    this.brushColor = material.color;
    this.brushIndex = 0;
    this.renderAssetGrid();
    this.renderProperties();
    this.updateBrushCursors();
    toast(`Material: ${material.name}`, 1400);
  }

  private applyMaterialToFill(material: MaterialDef): void {
    const layer = this.activeLayer();
    if (!layer || layer.kind !== "fill") {
      this.selectMaterial(material);
      toast(`${material.name} loaded — select a fill layer to apply it.`, 1900);
      return;
    }
    this.mutate(`Apply ${material.name}`, () => {
      layer.color = material.color;
      layer.metallic = material.metallic;
      layer.roughness = material.roughness;
    });
    this.selectMaterial(material);
    toast(`Applied ${material.name} to ${layer.name}`, 1600);
  }

  private renderBakePanel(): void {
    const panel = document.querySelector<HTMLElement>("#tc-left")!;
    const sets = this.sets
      .map(
        set => `<label class="tc-bake-set">
          <input type="checkbox" checked data-bake-set="${set.id}" />
          <span class="tc-bake-set__name">${set.name}</span>
          <span class="tc-bake-set__res">(${displayResolution(set)}×${displayResolution(set)})</span>
        </label>`
      )
      .join("");
    const bakers = [
      "Normal",
      "World space normal",
      "ID",
      "Ambient occlusion",
      "Curvature",
      "Position",
      "Thickness",
      "Height",
      "Bent normals",
      "Opacity",
      "Color map",
      "World space direction"
    ]
      .map(
        (name, index) => `<label class="tc-bake-map">
          <input type="checkbox" ${index < 7 ? "checked" : ""} data-bake-map="${name}" />
          <span>${name}</span>
        </label>`
      )
      .join("");
    panel.innerHTML = `
      <div class="tc-panel-head"><span class="tc-panel-title">Bake Mesh Maps</span></div>
      <div class="tc-bake-scroll">
        <div class="tc-bake-group">Texture set list</div>
        <div class="tc-bake-sets">${sets}</div>
        <div class="tc-bake-group">Mesh map bakers</div>
        <div class="tc-bake-maps">${bakers}</div>
        <div class="tc-bake-group">Common parameters</div>
        <div class="tc-bake-fields">
          <div class="tc-bake-row"><span>Output size</span><input class="tc-input" value="1024" data-bake-output /></div>
          <div class="tc-bake-row"><span>Antialiasing</span>
            <select class="tc-select" data-bake-aa><option>None</option><option selected>Subsampling 2×</option><option>Subsampling 4×</option></select>
          </div>
          <div class="tc-bake-row"><span>Dilation width</span><input class="tc-input" value="32" data-bake-dilation /></div>
          <div class="tc-bake-row tc-bake-row--stack"><span>High definition meshes</span>
            <p class="tc-muted">None — the low poly is its own high definition mesh.</p>
            <button class="tc-link">+ Add high definition mesh</button>
          </div>
          <label class="tc-check"><input type="checkbox" checked /> Use low poly mesh as high definition mesh</label>
          <div class="tc-bake-row"><span>Match</span><select class="tc-select"><option>Always</option><option>By name</option></select></div>
        </div>
      </div>`;
    const bakeButton = document.querySelector<HTMLButtonElement>("#tc-bake-button");
    if (bakeButton) bakeButton.textContent = `Bake selected textures (${this.sets.length})`;
  }

  /* ------------------------------------------------------------ set list */

  private renderSetList(): void {
    const panel = document.querySelector<HTMLElement>("#tc-set-panel")!;
    const rows = this.sets
      .map(
        set => `<div class="tc-set${set.id === this.activeSetId ? " is-active" : ""}" data-set="${set.id}">
          <button class="tc-set__eye tc-eye${set.visible ? "" : " is-off"}" data-set-eye="${set.id}" title="${
          set.visible ? "Hide" : "Show"
        } texture set">${icon(set.visible ? "eye" : "eyeOff", 13)}</button>
          <span class="tc-set__name">${set.name}</span>
          <span class="tc-set__res">${displayResolution(set)}×${displayResolution(set)}</span>
          <span class="tc-set__shader">${set.shader}</span>
        </div>`
      )
      .join("");
    panel.innerHTML = `
      <div class="tc-panel-head">
        <span class="tc-panel-title">Texture Set List</span>
        <div class="tc-panel-head__actions">${iconButton("plus", "Add texture set", 13).outerHTML}</div>
      </div>
      <div class="tc-set-list">${rows}</div>`;
  }

  /* ---------------------------------------------------------- layer panel */

  private renderLayerPanel(): void {
    const panel = document.querySelector<HTMLElement>("#tc-layer-panel")!;
    const set = this.activeSet;
    const tabs = `<div class="tc-tabs">
      <button class="tc-tab${this.layerTab === "layers" ? " is-active" : ""}" data-layer-tab="layers">Layers</button>
      <button class="tc-tab${
        this.layerTab === "settings" ? " is-active" : ""
      }" data-layer-tab="settings">Texture Set Settings</button>
    </div>`;
    if (this.layerTab === "settings") {
      panel.innerHTML = `${tabs}
        <div class="tc-layer-settings">${this.renderSetSettings(set)}</div>`;
      return;
    }
    const channel = CHANNELS.find(entry => entry.id === set.channel) ?? CHANNELS[0];
    const channelOptions = CHANNELS.filter(entry => entry.paintable)
      .map(entry => `<option value="${entry.id}"${entry.id === set.channel ? " selected" : ""}>${entry.label}</option>`)
      .join("");
    panel.innerHTML = `${tabs}
      <div class="tc-channel-bar">
        <span class="tc-channel-arrow">${icon("chevronRight", 11)}</span>
        <select class="tc-channel-select" data-channel-select aria-label="Channel">${channelOptions}</select>
        <span class="tc-channel-label">${channel.label}</span>
        <span class="tc-spacer"></span>
        <button class="tc-mini" title="Blend mode">${icon("blend", 13)}</button>
        <button class="tc-mini" data-act="add-mask" title="Add mask">${icon("maskAdd", 13)}</button>
        <button class="tc-mini" data-act="add-effects" title="Add effect">${icon("fx", 13)}</button>
        <button class="tc-mini" data-act="add-folder" title="Add folder">${icon("folder", 13)}</button>
        <button class="tc-mini" data-act="add-fill" title="Add fill layer">${icon("image", 13)}</button>
        <button class="tc-mini" data-act="add-paint" title="Add paint layer">${icon("plus", 13)}</button>
        <button class="tc-mini" data-act="delete-layer" title="Delete layer">${icon("trash", 13)}</button>
      </div>
      <div class="tc-layer-list" id="tc-layer-list">${this.renderLayerRows(set.layers)}</div>`;
    this.paintLayerThumbnails();
  }

  private renderSetSettings(set: TextureSet): string {
    const sizes = [256, 512, 1024, 2048, 4096, 8192];
    return `
      <div class="tc-settings">
        <div class="tc-setting-row"><span>Texture size</span>
          <select class="tc-select" data-set-size>
            ${sizes
              .map(
                size =>
                  `<option value="${size}"${size === set.resolution ? " selected" : ""}>${size} × ${size}</option>`
              )
              .join("")}
          </select>
        </div>
        <div class="tc-setting-row"><span>Channels</span></div>
        <div class="tc-channel-list">
          ${CHANNELS.map(
            entry =>
              `<label class="tc-check${entry.paintable ? "" : " is-dim"}">
                <input type="checkbox" ${entry.paintable ? "checked" : ""} ${
                entry.paintable ? "" : 'data-disabled-channel="1"'
              } /> ${entry.label}
              </label>`
          ).join("")}
        </div>
        <div class="tc-setting-row"><span>Normal map format</span>
          <select class="tc-select" data-normal-format><option selected>OpenGL</option><option>DirectX</option></select>
        </div>
        <div class="tc-setting-row"><span>Padding</span>
          <select class="tc-select"><option selected>Dilation infinite</option><option>Dilation 16 px</option></select>
        </div>
        <p class="tc-muted">Every layer stores all channels at once. Painted roughness, metallic and height are previewed live on the model.</p>
      </div>`;
  }

  private renderLayerRows(layers: LayerNode[], depth = 0): string {
    return layers
      .map(layer => {
        const hasChildren = Boolean(layer.children?.length);
        const expanded = layer.expanded !== false;
        const blend = BLEND_MODES.find(mode => mode.id === layer.blend)?.label ?? "Norm";
        const chevron = hasChildren
          ? `<button class="tc-layer__chevron" data-layer-chevron="${layer.id}" title="${
              expanded ? "Collapse" : "Expand"
            }">${icon(expanded ? "chevronDown" : "chevronRight", 11)}</button>`
          : `<span class="tc-layer__chevron tc-layer__chevron--empty"></span>`;
        const eye =
          layer.kind === "folder" || layer.kind === "fill" || layer.kind === "paint"
            ? `<button class="tc-eye${layer.visible ? "" : " is-off"}" data-layer-eye="${layer.id}" title="${
                layer.visible ? "Hide layer" : "Show layer"
              }">${icon(layer.visible ? "eye" : "eyeOff", 13)}</button>`
            : `<span class="tc-layer__fx">${icon("fx", 12)}</span>`;
        const mask = layer.masked
          ? `<span class="tc-layer__mask" title="Masked by child strokes">${icon("mask", 12)}</span>`
          : "";
        return `<div class="tc-layer tc-layer--${layer.kind}${
          layer.id === this.activeSet.activeLayerId ? " is-active" : ""
        }" data-layer-id="${layer.id}" style="--depth:${depth}">
          ${chevron}
          ${eye}
          <canvas class="tc-layer__thumb" width="24" height="24" data-layer-thumb="${layer.id}"></canvas>
          <span class="tc-layer__name" title="${layer.name}">${layer.name}</span>
          ${mask}
          <span class="tc-layer__meta">
            <button class="tc-layer__blend" data-layer-blend-button="${layer.id}">${blend} ${icon(
          "chevronDown",
          9
        )}</button>
            <input class="tc-layer__opacity" type="number" min="0" max="100" value="${Math.round(
              layer.opacity
            )}" data-layer-opacity="${layer.id}" title="Opacity" />
          </span>
        </div>${
          hasChildren && expanded
            ? `<div class="tc-layer-children">${this.renderLayerRows(layer.children ?? [], depth + 1)}</div>`
            : ""
        }`;
      })
      .join("");
  }

  private paintLayerThumbnails(): void {
    document.querySelectorAll<HTMLCanvasElement>("[data-layer-thumb]").forEach(canvas => {
      const layer = findLayer(this.activeSet.layers, canvas.dataset.layerThumb ?? "");
      if (layer) drawLayerThumbnail(canvas, layer);
    });
  }

  /* ----------------------------------------------------------- properties */

  private renderProperties(): void {
    const panel = document.querySelector<HTMLElement>("#tc-props")!;
    const layer = this.activeLayer();
    const set = this.activeSet;
    if (!layer) {
      panel.innerHTML = `<div class="tc-props__body"><p class="tc-empty">No layer selected.</p></div>`;
      return;
    }
    const kindLabel =
      layer.kind === "fill"
        ? "Fill"
        : layer.kind === "paint"
        ? "Paint"
        : layer.kind === "folder"
        ? "Group"
        : layer.kind === "generator"
        ? "Generator"
        : "Filter";
    let body: string;
    if (layer.kind === "fill") {
      body = this.fillProperties(layer);
    } else if (layer.kind === "paint") {
      body = this.paintProperties(layer);
    } else if (layer.kind === "folder") {
      body = this.folderProperties(layer);
    } else {
      body = this.generatorProperties(layer);
    }
    panel.innerHTML = `
      <div class="tc-props__head">
        <span class="tc-props__title">Properties - ${kindLabel}</span>
        <span class="tc-props__hint">${layer.name}</span>
      </div>
      <div class="tc-props__body">${body}</div>`;
    this.mountPropertyControls(set, layer);
  }

  private fillProperties(layer: LayerNode): string {
    const channelChips = ["color", "metal", "rough", "nrm", "height", "sheen", "sheen rough"]
      .map(
        id =>
          `<button class="tc-chiplet${id === this.activeSet.channel ? " is-active" : ""}" ${
            id === "color" || id === "metal" || id === "rough" || id === "height" ? "" : "disabled"
          } data-channel-chip="${id}">${id}</button>`
      )
      .join("");
    return `
      <section class="tc-prop-section">
        <header class="tc-prop-section__head">Fill</header>
        <div class="tc-prop-row"><span class="tc-prop-label">Projection</span>
          <select class="tc-select tc-select--wide" data-fill-projection>
            ${["UV projection", "Tri-planar", "Planar", "Spherical", "Cylindrical", "Decal"]
              .map(
                value =>
                  `<option${(layer.projection ?? "UV projection") === value ? " selected" : ""}>${value}</option>`
              )
              .join("")}
          </select>
        </div>
        <div class="tc-prop-row"><span class="tc-prop-label">Scale / tiling</span>
          <input class="tc-input tc-input--num" type="number" step="0.05" min="0.05" max="8" value="${(
            layer.scale ?? 1
          ).toFixed(2)}" data-fill-scale />
        </div>
        <input class="tc-inline-range" type="range" min="0.1" max="8" step="0.05" value="${
          layer.scale ?? 1
        }" data-fill-scale-range aria-label="Scale and tiling" />
        <div class="tc-prop-row"><span class="tc-prop-label">Rotation</span>
          <input class="tc-input tc-input--num" type="number" step="1" min="-180" max="180" value="${Math.round(
            layer.rotation ?? 0
          )}" data-fill-rotation />
        </div>
      </section>
      <section class="tc-prop-section">
        <header class="tc-prop-section__head">Material</header>
        <div class="tc-chip-row">${channelChips}</div>
        <div class="tc-prop-row"><span class="tc-prop-label">Base color</span>
          <span class="tc-prop-hex">${(layer.color ?? "#e7dfc9").toUpperCase()}</span>
        </div>
        <label class="tc-color-bar" data-color-bar style="background:${layer.color ?? "#e7dfc9"}">
          <input class="tc-color-bar__input" type="color" value="${layer.color ?? "#e7dfc9"}" data-fill-color />
        </label>
        <div class="tc-prop-row"><span class="tc-prop-label">Metallic</span>
          <input class="tc-input tc-input--num" type="number" min="0" max="1" step="0.01" value="${(
            layer.metallic ?? 0
          ).toFixed(2)}" data-fill-metallic />
        </div>
        <div class="tc-prop-row"><span class="tc-prop-label">Roughness</span>
          <input class="tc-input tc-input--num" type="number" min="0" max="1" step="0.01" value="${(
            layer.roughness ?? 0.5
          ).toFixed(2)}" data-fill-roughness />
        </div>
        <div class="tc-prop-row"><span class="tc-prop-label">Height</span>
          <input class="tc-input tc-input--num" type="number" min="0" max="1" step="0.01" value="${(
            layer.height ?? 0.5
          ).toFixed(2)}" data-fill-height />
        </div>
      </section>`;
  }

  private paintProperties(layer: LayerNode): string {
    return `
      <section class="tc-prop-section">
        <header class="tc-prop-section__head">Brush</header>
        <div class="tc-prop-row"><span class="tc-prop-label">Preset</span>
          <select class="tc-select tc-select--wide" data-paint-brush>
            ${BRUSHES.map(
              brush =>
                `<option value="${brush.id}"${brush.id === this.brush().id ? " selected" : ""}>${brush.name}</option>`
            ).join("")}
          </select>
        </div>
        <div class="tc-prop-row"><span class="tc-prop-label">Color</span>
          <input class="tc-input tc-input--color" type="color" value="${this.brushColor}" data-paint-color />
          <span class="tc-prop-hex">${this.brushColor.toUpperCase()}</span>
        </div>
        <div class="tc-prop-row"><span class="tc-prop-label">Size</span>
          <input class="tc-input tc-input--num" type="number" min="1" max="200" value="${
            this.brushSize
          }" data-paint-size />
        </div>
        <div class="tc-prop-row"><span class="tc-prop-label">Flow</span>
          <input class="tc-input tc-input--num" type="number" min="1" max="100" value="${this.flow}" data-paint-flow />
        </div>
        <div class="tc-prop-row"><span class="tc-prop-label">Stroke opacity</span>
          <input class="tc-input tc-input--num" type="number" min="1" max="100" value="${
            this.strokeOpacity
          }" data-paint-opacity />
        </div>
      </section>
      <section class="tc-prop-section">
        <header class="tc-prop-section__head">Layer</header>
        <div class="tc-prop-row"><span class="tc-prop-label">Blend mode</span>
          <select class="tc-select tc-select--wide" data-props-blend>
            ${BLEND_MODES.map(
              mode => `<option value="${mode.id}"${mode.id === layer.blend ? " selected" : ""}>${mode.label}</option>`
            ).join("")}
          </select>
        </div>
        <div class="tc-prop-row"><span class="tc-prop-label">Opacity</span>
          <input class="tc-input tc-input--num" type="number" min="0" max="100" value="${Math.round(
            layer.opacity
          )}" data-props-opacity />
        </div>
        <p class="tc-muted">${
          layer.canvas && layer.canvas.width
            ? `Painted content · ${layer.canvas.width} × ${layer.canvas.height}`
            : "No strokes yet — paint on the model."
        }</p>
      </section>`;
  }

  private folderProperties(layer: LayerNode): string {
    return `
      <section class="tc-prop-section">
        <header class="tc-prop-section__head">Group</header>
        <div class="tc-prop-row"><span class="tc-prop-label">Blend mode</span>
          <select class="tc-select tc-select--wide" data-props-blend>
            ${BLEND_MODES.map(
              mode => `<option value="${mode.id}"${mode.id === layer.blend ? " selected" : ""}>${mode.label}</option>`
            ).join("")}
          </select>
        </div>
        <div class="tc-prop-row"><span class="tc-prop-label">Opacity</span>
          <input class="tc-input tc-input--num" type="number" min="0" max="100" value="${Math.round(
            layer.opacity
          )}" data-props-opacity />
        </div>
        <p class="tc-muted">Groups keep their own blend and opacity for every channel, and can be masked.</p>
      </section>`;
  }

  private generatorProperties(layer: LayerNode): string {
    return `
      <section class="tc-prop-section">
        <header class="tc-prop-section__head">${layer.kind === "filter" ? "Filter" : "Generator"}</header>
        <div class="tc-prop-row"><span class="tc-prop-label">Type</span><span class="tc-prop-value">${
          layer.generator ?? "noise"
        }</span></div>
        <div class="tc-prop-row"><span class="tc-prop-label">Scale</span>
          <input class="tc-input tc-input--num" type="number" value="4" data-generator-scale />
        </div>
        <div class="tc-prop-row"><span class="tc-prop-label">Contrast</span>
          <input class="tc-input tc-input--num" type="number" value="0.5" data-generator-contrast />
        </div>
        <p class="tc-muted">Generators read the baked mesh maps; bake them in Bake mode first.</p>
      </section>`;
  }

  private mountPropertyControls(set: TextureSet, layer: LayerNode): void {
    const colorBar = document.querySelector<HTMLElement>("[data-color-bar]");
    const colorInput = document.querySelector<HTMLInputElement>("[data-fill-color]");
    if (colorInput) {
      colorInput.addEventListener("input", () => {
        layer.color = colorInput.value;
        if (colorBar) colorBar.style.background = colorInput.value;
        this.invalidateActive();
      });
      colorInput.addEventListener("change", () => {
        this.renderLayersAndProperties();
      });
    }
    document
      .querySelectorAll<HTMLInputElement>(
        "[data-fill-metallic], [data-fill-roughness], [data-fill-height], [data-fill-scale], [data-fill-rotation]"
      )
      .forEach(input => {
        input.addEventListener("input", () => {
          const value = Number(input.value);
          if (!Number.isFinite(value)) return;
          if (input.dataset.fillMetallic !== undefined) {
            layer.metallic = Math.max(0, Math.min(1, value));
            set.metallic = layer.metallic ?? set.metallic;
          }
          if (input.dataset.fillRoughness !== undefined) {
            layer.roughness = Math.max(0, Math.min(1, value));
            set.roughness = layer.roughness ?? set.roughness;
          }
          if (input.dataset.fillHeight !== undefined) layer.height = Math.max(0, Math.min(1, value));
          if (input.dataset.fillScale !== undefined) layer.scale = value;
          if (input.dataset.fillRotation !== undefined) layer.rotation = value;
          this.invalidateActive();
        });
      });
    const scaleRange = document.querySelector<HTMLInputElement>("[data-fill-scale-range]");
    const scaleNumber = document.querySelector<HTMLInputElement>("[data-fill-scale]");
    if (scaleRange && scaleNumber) {
      scaleRange.addEventListener("input", () => {
        layer.scale = Number(scaleRange.value);
        scaleNumber.value = layer.scale.toFixed(2);
        this.invalidateActive();
      });
      scaleNumber.addEventListener("input", () => {
        const value = Number(scaleNumber.value);
        if (!Number.isFinite(value)) return;
        scaleRange.value = String(value);
      });
    }
    const projection = document.querySelector<HTMLSelectElement>("[data-fill-projection]");
    projection?.addEventListener("change", () => {
      this.mutate("Change projection", () => {
        layer.projection = projection.value;
      });
    });
    const brushSelect = document.querySelector<HTMLSelectElement>("[data-paint-brush]");
    brushSelect?.addEventListener("change", () => {
      this.brushIndex = BRUSHES.findIndex(brush => brush.id === brushSelect.value);
      this.renderOptionsState();
      this.renderProperties();
    });
    const paintColor = document.querySelector<HTMLInputElement>("[data-paint-color]");
    paintColor?.addEventListener("input", () => {
      this.brushColor = paintColor.value;
      this.updateBrushCursors();
      this.renderProperties();
    });
    for (const [selector, key] of [
      ["[data-paint-size]", "size"],
      ["[data-paint-flow]", "flow"],
      ["[data-paint-opacity]", "opacity"]
    ] as const) {
      const input = document.querySelector<HTMLInputElement>(selector);
      input?.addEventListener("input", () => {
        const value = Number(input.value);
        if (!Number.isFinite(value)) return;
        if (key === "size") this.brushSize = Math.max(1, Math.min(200, value));
        if (key === "flow") this.flow = Math.max(1, Math.min(100, value));
        if (key === "opacity") this.strokeOpacity = Math.max(1, Math.min(100, value));
        this.renderOptionsState();
        this.updateBrushCursors();
      });
    }
    const blend = document.querySelector<HTMLSelectElement>("[data-props-blend]");
    blend?.addEventListener("change", () => {
      this.mutate("Change blend mode", () => {
        layer.blend = blend.value as BlendMode;
      });
    });
    const opacity = document.querySelector<HTMLInputElement>("[data-props-opacity]");
    opacity?.addEventListener("change", () => {
      const value = Math.max(0, Math.min(100, Number(opacity.value)));
      this.mutate("Change opacity", () => {
        layer.opacity = value;
      });
    });
    document.querySelectorAll<HTMLButtonElement>("[data-channel-chip]").forEach(chip => {
      chip.addEventListener("click", () => {
        if (chip.disabled) {
          toast("That channel is display-only in this LiteGUI demo.", 1800);
          return;
        }
        document.querySelectorAll("[data-channel-chip]").forEach(other => other.classList.remove("is-active"));
        chip.classList.add("is-active");
        this.activeSet.channel = chip.dataset.channelChip as ChannelId;
        this.renderLayerPanel();
        this.renderProperties();
        this.invalidateUV();
        toast(`Painting channel: ${chip.dataset.channelChip}`, 1200);
      });
    });
  }

  /* ---------------------------------------------------------------- bake */

  private renderBakeBar(): void {
    const bar = document.querySelector<HTMLElement>("#tc-bakebar");
    if (bar) bar.hidden = this.mode !== "bake";
    const buttonElement = document.querySelector<HTMLButtonElement>("#tc-bake-button");
    if (buttonElement) {
      buttonElement.textContent = this.baked
        ? `Rebake selected textures (${this.sets.length})`
        : `Bake selected textures (${this.sets.length})`;
    }
  }

  private bakeSelected(): void {
    const buttonElement = document.querySelector<HTMLButtonElement>("#tc-bake-button");
    if (!buttonElement) {
      this.setMode("bake");
      return;
    }
    if (buttonElement.dataset.busy === "1") return;
    buttonElement.dataset.busy = "1";
    const maps = document.querySelectorAll<HTMLInputElement>("[data-bake-map]:checked").length;
    let progress = 0;
    const timer = window.setInterval(() => {
      progress = Math.min(100, progress + 9);
      buttonElement.textContent = `Baking ${maps} maps… ${progress}%`;
      if (progress >= 100) {
        window.clearInterval(timer);
        buttonElement.dataset.busy = "0";
        this.baked = true;
        this.addBakedLayers();
        this.renderBakeBar();
        toast(`Baked ${maps} mesh maps for ${this.sets.length} texture sets.`, 2400);
        this.updateStatus();
      }
    }, 70);
  }

  private addBakedLayers(): void {
    for (const set of this.sets) {
      if (flattenLayers(set.layers).some(layer => layer.name === "Ambient occlusion")) continue;
      const fill = createFillLayer("Ambient occlusion", "#4f5148", {
        masked: true,
        blend: "mul",
        opacity: 32,
        metallic: 0,
        roughness: 0.8
      });
      const mask = createPaintLayer("Baked AO strokes", "#ffffff");
      mask.canvas!.width = set.resolution;
      mask.canvas!.height = set.resolution;
      const ctx = mask.canvas!.getContext("2d")!;
      const rand = mulberry32Local(77);
      for (let i = 0; i < 90; i++) {
        const x = rand() * set.resolution;
        const y = rand() * set.resolution;
        const r = 6 + rand() * 26;
        const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
        gradient.addColorStop(0, "rgba(255,255,255,0.55)");
        gradient.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      fill.children = [mask];
      set.layers.unshift(fill);
      invalidate(set);
    }
    this.renderAll();
    this.syncAllTextures();
  }

  /* -------------------------------------------------------------- render */

  private renderRenderCard(): void {
    const card = document.querySelector<HTMLElement>("#tc-render-card");
    if (!card) return;
    card.hidden = this.mode !== "render";
    if (this.mode !== "render") return;
    card.innerHTML = `
      <header class="tc-render-card__head">RENDERING</header>
      <p class="tc-render-card__status" id="tc-render-status">Done on GPU: ${this.renderSamples} / ${
      this.renderTotal
    } samples, 0.8 s</p>
      <div class="tc-progress"><span id="tc-render-progress" style="width:${
        (this.renderSamples / this.renderTotal) * 100
      }%"></span></div>
      <div class="tc-render-row"><span>Samples</span><input class="tc-input tc-input--num" type="number" min="1" max="4096" value="${
        this.renderTotal
      }" data-render-samples /></div>
      <div class="tc-render-row"><span>Bounces</span><input class="tc-input tc-input--num" type="number" min="1" max="32" value="${
        this.renderBounces
      }" data-render-bounces /></div>
      <label class="tc-check"><input type="checkbox" ${
        this.denoise ? "checked" : ""
      } data-render-denoise /> Denoise</label>
      <label class="tc-check"><input type="checkbox" ${
        this.cpuRender ? "checked" : ""
      } data-render-cpu /> Render on the CPU</label>
      <div class="tc-render-actions">
        <button class="tc-btn" data-act="save-render">Save render…</button>
        <button class="tc-btn" data-act="return-painting">Back to painting</button>
      </div>`;
    document.querySelector<HTMLInputElement>("[data-render-samples]")?.addEventListener("change", event => {
      const value = Number((event.target as HTMLInputElement).value);
      this.renderTotal = Math.max(1, Math.min(4096, value || 256));
      this.renderSamples = 0;
      this.renderRenderCard();
      this.runRender();
    });
    document.querySelector<HTMLInputElement>("[data-render-bounces]")?.addEventListener("change", event => {
      this.renderBounces = Math.max(1, Math.min(32, Number((event.target as HTMLInputElement).value) || 6));
    });
    document.querySelector<HTMLInputElement>("[data-render-denoise]")?.addEventListener("change", event => {
      this.denoise = (event.target as HTMLInputElement).checked;
    });
    document.querySelector<HTMLInputElement>("[data-render-cpu]")?.addEventListener("change", event => {
      this.cpuRender = (event.target as HTMLInputElement).checked;
      toast(this.cpuRender ? "CPU rendering selected (slower)." : "GPU rendering selected.", 1400);
    });
  }

  private runRender(): void {
    if (this.renderTimer) window.clearInterval(this.renderTimer);
    this.renderSamples = 0;
    this.renderTimer = window.setInterval(() => {
      this.renderSamples = Math.min(this.renderTotal, this.renderSamples + Math.ceil(this.renderTotal / 32));
      const status = document.querySelector<HTMLElement>("#tc-render-status");
      if (status) {
        status.textContent = `Done on GPU: ${this.renderSamples} / ${this.renderTotal} samples, ${(
          (this.renderSamples / this.renderTotal) *
          0.8
        ).toFixed(1)} s`;
      }
      const progress = document.querySelector<HTMLElement>("#tc-render-progress");
      if (progress) progress.style.width = `${(this.renderSamples / this.renderTotal) * 100}%`;
      if (this.renderSamples >= this.renderTotal) {
        window.clearInterval(this.renderTimer!);
        this.renderTimer = null;
      }
    }, 55);
  }

  private saveRender(): void {
    const data = this.viewport.snapshot();
    download(data, "texturecraft-render.png");
    toast("Saved render to texturecraft-render.png", 2000);
  }

  /* --------------------------------------------------------------- modes */

  private setMode(mode: Mode): void {
    if (this.mode === mode) return;
    this.mode = mode;
    this.viewport.setQuality(mode === "render" ? "render" : "painting");
    this.viewport.setBrushCursor(this.brushSize, mode === "painting" && this.paintTool());
    this.renderAll();
    this.applyLayout();
    if (mode === "render") {
      this.runRender();
      toast("Rendering mode — path traced preview with denoiser.", 2200);
    } else if (mode === "bake") {
      this.viewport.render();
      toast("Bake mode — select the maps and bake.", 2000);
    } else {
      toast("Painting mode.", 1200);
    }
    this.updateBrushCursors();
  }

  private setLayout(layout: "split" | "3d" | "2d"): void {
    this.layout = layout;
    this.applyLayout();
    this.renderAll();
  }

  private setTool(tool: ToolId): void {
    this.tool = tool;
    this.renderToolrail();
    this.renderOptionsState();
    this.updateBrushCursors();
    if (
      tool === "projection" ||
      tool === "polygon" ||
      tool === "smudge" ||
      tool === "clone" ||
      tool === "path" ||
      tool === "geometry-mask"
    ) {
      toast(
        `${
          TOOLS.find(entry => entry.id === tool)?.label
        } is previewed in the UI; Paint, Eraser, Fill and Picker are live.`,
        2600
      );
    }
    if (tool === "picker") toast("Click the model to pick a colour.", 1600);
  }

  private toggleBrushCursor(): void {
    const visible = this.paintTool();
    this.viewport.setBrushCursor(this.brushSize, visible);
    this.uvView.setBrushCursor(this.brushSize, visible);
    toast(`Brush cursor ${visible ? "enabled" : "hidden"} for this tool.`, 1200);
  }

  private paintTool(): boolean {
    return this.tool === "paint" || this.tool === "eraser";
  }

  private updateBrushCursors(): void {
    const show = this.paintTool() && this.mode === "painting";
    this.viewport.setBrushCursor(this.brushSize, show);
    this.uvView.setBrushCursor(this.brushSize, show);
    this.renderOptionsState();
  }

  /* ------------------------------------------------------------- strokes */

  private onHover(hit: RayHit | null): void {
    if (!hit) return;
    this.app.dataset.hoverPart = hit.part.name;
  }

  private ensureTextureCache(set: TextureSet): void {
    if (!set.cache.color) compositeColor(set);
  }

  private brushWorldRadius(): number {
    const canvas = this.viewport.canvas;
    const height = Math.max(1, canvas.clientHeight);
    const visibleHeight = 2 * Math.tan(this.viewport.camera.fov / 2) * this.viewport.camera.distance;
    return (this.brushSize / height) * visibleHeight * 0.5;
  }

  private beginStroke(hit: RayHit, point: UVPaintPoint | null): void {
    if (this.mode !== "painting") return;
    if (!this.paintTool() && this.tool !== "picker") return;
    if (!hit.part.material.textured) {
      toast(`${hit.part.name} uses a flat material, not a texture set. Paint the shell, knobs or handle.`, 2600);
      return;
    }
    const set = this.sets.find(entry => entry.id === hit.part.setId);
    if (set && set.id !== this.activeSetId) this.setActiveSet(set.id);
    if (this.tool === "picker") {
      this.pickColor(hit);
      return;
    }
    const target = paintTarget(this.activeSet);
    if (!target) {
      toast("Select a paint layer or crayon layer to start painting.", 2200);
      return;
    }
    this.ensureTextureCache(this.activeSet);
    const ctx = target.canvas.getContext("2d")!;
    this.stroke = {
      set: this.activeSet,
      layer: target.layer,
      canvas: target.canvas,
      before: ctx.getImageData(0, 0, target.canvas.width, target.canvas.height),
      isMask: target.isMask,
      dabs: 0
    };
    this.continueStroke(hit, point);
  }

  private beginUVStroke(point: UVPaintPoint): void {
    if (this.mode !== "painting" || !this.paintTool()) return;
    const target = paintTarget(this.activeSet);
    if (!target) {
      toast("Select a paint layer to paint in the 2D view.", 2000);
      return;
    }
    this.ensureTextureCache(this.activeSet);
    const ctx = target.canvas.getContext("2d")!;
    this.stroke = {
      set: this.activeSet,
      layer: target.layer,
      canvas: target.canvas,
      before: ctx.getImageData(0, 0, target.canvas.width, target.canvas.height),
      isMask: target.isMask,
      dabs: 0
    };
    this.continueUVStroke(point);
  }

  private strokeColor(): string {
    return this.stroke?.isMask ? "#ffffff" : this.tool === "eraser" ? "#000000" : this.brushColor;
  }

  private displayColor(): string {
    const layer = this.activeLayer();
    if (this.stroke?.isMask) {
      const parent = findParent(this.stroke.set.layers, this.stroke.layer.id);
      return parent?.color ?? this.brushColor;
    }
    return this.tool === "eraser"
      ? "#000000"
      : layer?.kind === "fill"
      ? layer.color ?? this.brushColor
      : this.brushColor;
  }

  private continueStroke(hit: RayHit, _point: UVPaintPoint | null): void {
    if (!this.stroke) return;
    if (!hit.part.material.textured || hit.part.setId !== this.stroke.set.id) return;
    const set = this.stroke.set;
    if (this.tool === "eraser") {
      this.eraseProjection(hit, set);
      return;
    }
    const radius = this.brushWorldRadius();
    const projections = projectPointToFaces(hit.part, hit.point, radius);
    const stamps: Array<{ u: number; v: number; rx: number; ry: number }> = projections.map(projection => {
      const [rx, ry] = uvScaleForFace(projection.face, radius);
      return { u: projection.u, v: projection.v, rx, ry };
    });
    if (!stamps.length) stamps.push({ u: hit.u, v: hit.v, rx: radius * 0.12, ry: radius * 0.12 });
    if (this.symmetry) {
      const mirrored: Vec3 = [-hit.point[0], hit.point[1], hit.point[2]];
      for (const projection of projectPointToFaces(hit.part, mirrored, radius)) {
        const [rx, ry] = uvScaleForFace(projection.face, radius);
        stamps.push({ u: projection.u, v: projection.v, rx, ry });
      }
    }
    const alpha = this.stampAlpha();
    for (const stamp of stamps) {
      stampBrush(
        this.stroke.canvas,
        stamp.u,
        stamp.v,
        stamp.rx,
        stamp.ry,
        this.strokeColor(),
        alpha,
        this.brush(),
        this.stroke.dabs + 1
      );
      if (set.channel === "color" && !this.stroke.isMask) {
        const composite = set.cache.color;
        if (composite) {
          stampBrush(
            composite,
            stamp.u,
            stamp.v,
            stamp.rx,
            stamp.ry,
            this.displayColor(),
            alpha * 0.85,
            this.brush(),
            this.stroke.dabs + 2
          );
        }
      }
    }
    this.stroke.dabs++;
    this.strokeCount++;
    this.app.dataset.dabCount = String(this.stroke.dabs);
    this.touchTexture(set);
  }

  private continueUVStroke(point: UVPaintPoint): void {
    if (!this.stroke) return;
    const set = this.stroke.set;
    const alpha = this.stampAlpha();
    const radius = Math.max(0.002, point.radius);
    if (this.tool === "eraser") {
      const ctx = this.stroke.canvas.getContext("2d")!;
      ctx.save();
      ctx.globalCompositeOperation = "destination-out";
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(
        point.u * this.stroke.canvas.width,
        (1 - point.v) * this.stroke.canvas.height,
        radius * this.stroke.canvas.width,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.restore();
    } else {
      stampBrush(
        this.stroke.canvas,
        point.u,
        point.v,
        radius,
        radius,
        this.strokeColor(),
        alpha,
        this.brush(),
        this.stroke.dabs + 1
      );
      if (set.channel === "color" && !this.stroke.isMask) {
        const composite = set.cache.color;
        if (composite) {
          stampBrush(
            composite,
            point.u,
            point.v,
            radius,
            radius,
            this.displayColor(),
            alpha * 0.85,
            this.brush(),
            this.stroke.dabs + 2
          );
        }
      }
    }
    this.stroke.dabs++;
    this.strokeCount++;
    this.app.dataset.dabCount = String(this.stroke.dabs);
    this.touchTexture(set);
  }

  private stampAlpha(): number {
    const base = (this.flow / 100) * (this.strokeOpacity / 100);
    return Math.max(0.02, Math.min(1, base * 0.55));
  }

  private eraseProjection(hit: RayHit, set: TextureSet): void {
    if (!this.stroke) return;
    const radius = this.brushWorldRadius();
    const ctx = this.stroke.canvas.getContext("2d")!;
    const projections = projectPointToFaces(hit.part, hit.point, radius);
    const stamps = projections.length
      ? projections.map(projection => {
          const [rx, ry] = uvScaleForFace(projection.face, radius);
          return { u: projection.u, v: projection.v, rx, ry };
        })
      : [{ u: hit.u, v: hit.v, rx: 0.01, ry: 0.01 }];
    for (const stamp of stamps) {
      ctx.save();
      ctx.globalCompositeOperation = "destination-out";
      ctx.globalAlpha = 0.5 * (this.flow / 100);
      ctx.beginPath();
      ctx.ellipse(
        stamp.u * this.stroke.canvas.width,
        (1 - stamp.v) * this.stroke.canvas.height,
        Math.max(2, stamp.rx * this.stroke.canvas.width),
        Math.max(2, stamp.ry * this.stroke.canvas.height),
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.restore();
      if (set.cache.color) {
        const compositeCtx = set.cache.color.getContext("2d")!;
        compositeCtx.save();
        compositeCtx.globalCompositeOperation = "destination-out";
        compositeCtx.globalAlpha = 0.5;
        compositeCtx.beginPath();
        compositeCtx.ellipse(
          stamp.u * set.cache.color.width,
          (1 - stamp.v) * set.cache.color.height,
          Math.max(2, stamp.rx * set.cache.color.width),
          Math.max(2, stamp.ry * set.cache.color.height),
          0,
          0,
          Math.PI * 2
        );
        compositeCtx.fill();
        compositeCtx.restore();
      }
    }
    this.stroke.dabs++;
    this.strokeCount++;
    this.touchTexture(set);
  }

  private endStroke(): void {
    if (!this.stroke) return;
    const stroke = this.stroke;
    this.stroke = null;
    const ctx = stroke.canvas.getContext("2d")!;
    let after: ImageData | null = null;
    this.invalidateSet(stroke.set);
    this.pushHistory(
      stroke.dabs > 0 ? `Stroke on ${stroke.layer.name}` : "Stroke",
      () => {
        after = ctx.getImageData(0, 0, stroke.canvas.width, stroke.canvas.height);
        ctx.putImageData(stroke.before, 0, 0);
        this.invalidateSet(stroke.set);
        this.syncAllTextures();
      },
      () => {
        if (after) ctx.putImageData(after, 0, 0);
        this.invalidateSet(stroke.set);
        this.syncAllTextures();
      }
    );
    this.paintLayerThumbnails();
    this.syncAllTextures();
    if (stroke.dabs > 0) {
      toast(`Stroke on ${stroke.layer.name} · ${stroke.dabs} dabs`, 1100);
    }
  }

  private pickColor(hit: RayHit): void {
    const set = this.sets.find(entry => entry.id === hit.part.setId) ?? this.activeSet;
    const composite = compositeColor(set);
    const ctx = composite.getContext("2d")!;
    const u = Math.max(0, Math.min(0.999, hit.u));
    const v = Math.max(0, Math.min(0.999, hit.v));
    const data = ctx.getImageData(Math.floor(u * composite.width), Math.floor((1 - v) * composite.height), 1, 1).data;
    const hex = `#${[data[0], data[1], data[2]].map(value => value.toString(16).padStart(2, "0")).join("")}`;
    this.brushColor = hex;
    this.renderProperties();
    toast(`Picked ${hex.toUpperCase()}`, 1400);
  }

  private fillLayerCanvas(): void {
    const target = paintTarget(this.activeSet);
    if (!target) {
      toast("Select a paint layer to fill.", 1600);
      return;
    }
    const ctx = target.canvas.getContext("2d")!;
    const before = ctx.getImageData(0, 0, target.canvas.width, target.canvas.height);
    const color = target.isMask ? "#ffffff" : this.brushColor;
    const alpha = this.flow / 100;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, target.canvas.width, target.canvas.height);
    ctx.restore();
    this.invalidateSet(this.activeSet);
    const after = ctx.getImageData(0, 0, target.canvas.width, target.canvas.height);
    this.pushHistory(
      `Fill ${target.layer.name}`,
      () => {
        ctx.putImageData(before, 0, 0);
        this.invalidateSet(this.activeSet);
        this.syncAllTextures();
      },
      () => {
        ctx.putImageData(after, 0, 0);
        this.invalidateSet(this.activeSet);
        this.syncAllTextures();
      }
    );
    this.syncAllTextures();
    this.paintLayerThumbnails();
    toast(`Filled ${target.layer.name}`, 1200);
  }

  /* ------------------------------------------------------------ textures */

  private invalidateActive(): void {
    this.invalidateSet(this.activeSet);
  }

  private invalidateSet(set: TextureSet): void {
    invalidate(set);
    this.touchTexture(set);
  }

  private touchTexture(set: TextureSet): void {
    set.revision++;
    if (this.textureFrame !== null) return;
    this.textureFrame = requestAnimationFrame(() => {
      this.textureFrame = null;
      this.syncTextures();
    });
  }

  private syncTextures(): void {
    for (const set of this.sets) {
      const color = compositeColor(set);
      const rough = compositeAux(set, "rough");
      const metal = compositeAux(set, "metal");
      const height = compositeAux(set, "height");
      this.viewport.setTexture(set.id, { color, rough, metal, height, visible: set.visible }, set.revision);
    }
    this.invalidateUV();
  }

  private syncAllTextures(): void {
    for (const set of this.sets) invalidate(set);
    this.syncTextures();
  }

  private invalidateUV(): void {
    const set = this.activeSet;
    const canvas = channelComposite(set, this.previewChannel) ?? compositeColor(set);
    this.uvView.invalidate(canvas);
  }

  private uvDisplayCanvas(): HTMLCanvasElement {
    const set = this.activeSet;
    const composite = channelComposite(set, this.previewChannel);
    if (composite) return composite;
    return compositeColor(set);
  }

  private activeIslands(): UVRect[] {
    const set = this.activeSetId;
    const seen = new Set<string>();
    const islands: UVRect[] = [];
    for (const part of this.parts) {
      if (part.setId !== set || !part.material.textured) continue;
      for (const face of part.faces) {
        const rect = face.rect;
        const key = `${rect.x},${rect.y},${rect.w},${rect.h}`;
        if (seen.has(key)) continue;
        seen.add(key);
        islands.push(rect);
      }
    }
    return islands;
  }

  /* ---------------------------------------------------------------- sets */

  private setActiveSet(id: string): void {
    if (!this.sets.some(set => set.id === id)) return;
    this.activeSetId = id;
    this.renderSetList();
    this.renderLayerPanel();
    this.renderProperties();
    this.syncTextures();
    this.updateStatus();
  }

  private toggleSetVisibility(id: string): void {
    const set = this.sets.find(entry => entry.id === id);
    if (!set) return;
    set.visible = !set.visible;
    this.renderSetList();
    this.syncTextures();
    this.viewport.render();
  }

  /* -------------------------------------------------------------- layers */

  private mutate(label: string, change: () => void): void {
    const set = this.activeSet;
    const before = cloneLayerTree(set.layers);
    const beforeActive = set.activeLayerId;
    change();
    this.invalidateSet(set);
    const after = cloneLayerTree(set.layers);
    this.pushHistory(
      label,
      () => {
        set.layers = cloneLayerTree(before);
        set.activeLayerId = beforeActive;
        this.invalidateSet(set);
        this.renderAll();
        this.syncAllTextures();
      },
      () => {
        set.layers = cloneLayerTree(after);
        this.invalidateSet(set);
        this.renderAll();
        this.syncAllTextures();
      }
    );
    this.renderAll();
    this.syncAllTextures();
  }

  private addPaintLayer(): void {
    const layer = createPaintLayer(this.layerIndexName("Paint layer"), this.brushColor);
    layer.canvas!.width = this.activeSet.resolution;
    layer.canvas!.height = this.activeSet.resolution;
    this.mutate(`Add ${layer.name}`, () => {
      this.activeSet.layers.unshift(layer);
      this.activeSet.activeLayerId = layer.id;
    });
    toast(`Added ${layer.name}`, 1200);
  }

  private addFillLayer(): void {
    const layer = createFillLayer(this.layerIndexName("Fill"), this.brushColor, {
      roughness: 0.5,
      metallic: 0.1
    });
    this.mutate(`Add ${layer.name}`, () => {
      this.activeSet.layers.unshift(layer);
      this.activeSet.activeLayerId = layer.id;
    });
    toast(`Added ${layer.name}`, 1200);
  }

  private addFolder(): void {
    const layer = createFolder(this.layerIndexName("Group"), []);
    this.mutate(`Add ${layer.name}`, () => {
      this.activeSet.layers.unshift(layer);
      this.activeSet.activeLayerId = layer.id;
    });
  }

  private deleteActiveLayer(): void {
    const set = this.activeSet;
    const layer = this.activeLayer();
    if (!layer) return;
    const parent = findParent(set.layers, layer.id);
    this.mutate(`Delete ${layer.name}`, () => {
      if (parent?.children) parent.children = parent.children.filter(child => child.id !== layer.id);
      else set.layers = set.layers.filter(entry => entry.id !== layer.id);
      set.activeLayerId = set.layers[0]?.id ?? "";
    });
    toast(`Deleted ${layer.name}`, 1200);
  }

  private duplicateLayer(source?: LayerNode): void {
    const set = this.activeSet;
    const layer = source ?? this.activeLayer();
    if (!layer) return;
    const copy = deepCopyLayer(layer);
    copy.name = `${layer.name} copy`;
    this.mutate(`Duplicate ${layer.name}`, () => {
      const parent = findParent(set.layers, layer.id);
      if (parent?.children) parent.children.unshift(copy);
      else set.layers.unshift(copy);
      set.activeLayerId = copy.id;
    });
    toast(`Duplicated ${layer.name}`, 1200);
  }

  private groupActiveLayer(): void {
    const set = this.activeSet;
    const layer = this.activeLayer();
    if (!layer) return;
    const group = createFolder(`${layer.name} group`, []);
    this.mutate(`Group ${layer.name}`, () => {
      const parent = findParent(set.layers, layer.id);
      const list = parent?.children ?? set.layers;
      const index = list.findIndex(entry => entry.id === layer.id);
      if (index >= 0) {
        list.splice(index, 1);
        group.children = [layer];
        list.splice(index, 0, group);
      }
      set.activeLayerId = group.id;
    });
  }

  private instantiateAcrossSets(): void {
    const layer = this.activeLayer();
    if (!layer) return;
    for (const set of this.sets) {
      if (set.id === this.activeSetId) continue;
      const copy = deepCopyLayer(layer);
      copy.name = `${layer.name} (instance)`;
      set.layers.unshift(copy);
      invalidate(set);
    }
    this.syncAllTextures();
    toast(`Instantiated ${layer.name} across texture sets.`, 1800);
  }

  private renameLayer(layer: LayerNode): void {
    const input = el("input", "tc-input tc-input--wide");
    input.value = layer.name;
    const handle = openModal({
      title: "Rename layer",
      icon: "path",
      body: input,
      footer: [
        button("Cancel", "tc-btn", () => handle.close()),
        button("Rename", "tc-btn tc-btn--primary", () => {
          if (input.value.trim()) {
            this.mutate(`Rename ${layer.name}`, () => {
              layer.name = input.value.trim();
            });
          }
          handle.close();
        })
      ]
    });
    window.setTimeout(() => input.select(), 30);
  }

  private renderLayersAndProperties(): void {
    this.renderLayerPanel();
    this.renderProperties();
    this.syncAllTextures();
  }

  /* ------------------------------------------------------------- dialogs */

  private openNewProject(): void {
    const body = el("div", "tc-form");
    body.innerHTML = `
      <div class="tc-form__row"><label>Name</label><input class="tc-input tc-input--wide" value="Untitled project" data-new-name /></div>
      <div class="tc-form__row"><label>3D mesh</label>
        <select class="tc-select tc-select--wide" data-new-mesh>
          <option>Retro TV (built in)</option><option>Boot (built in)</option><option>Crate (built in)</option><option>Sphere (built in)</option>
        </select>
      </div>
      <div class="tc-form__row"><label>Project template</label>
        <select class="tc-select tc-select--wide" data-new-template>
          <option value="sample">TextureCraft sample</option>
          <option value="blank">Blank material</option>
        </select>
      </div>
      <div class="tc-form__row"><label>Document resolution</label>
        <select class="tc-select tc-select--wide" data-new-resolution>
          <option value="512">512 × 512</option><option value="1024">1024 × 1024</option>
          <option value="2048" selected>2048 × 2048</option><option value="4096">4096 × 4096</option>
        </select>
      </div>
      <div class="tc-form__row"><label>UV tiles (UDIM)</label>
        <select class="tc-select tc-select--wide"><option>Automatic (from the mesh UVs)</option><option>1001–1010</option></select>
      </div>`;
    const handle = openModal({
      title: "New project",
      icon: "plus",
      body,
      footer: [
        button("Cancel", "tc-btn", () => handle.close()),
        button("Create", "tc-btn tc-btn--primary", () => {
          const name = body.querySelector<HTMLInputElement>("[data-new-name]")!.value || "Untitled project";
          const template = body.querySelector<HTMLSelectElement>("[data-new-template]")!.value;
          const resolution = Number(body.querySelector<HTMLSelectElement>("[data-new-resolution]")!.value);
          handle.close();
          this.createProject(name, template, resolution);
        })
      ]
    });
  }

  private createProject(name: string, template: string, resolution: number): void {
    this.sets = template === "sample" ? createDemoSets() : this.blankSets(resolution);
    if (template === "sample") {
      for (const set of this.sets) setResolution(set, resolution);
    }
    this.activeSetId = this.sets[0].id;
    this.undoStack = [];
    this.redoStack = [];
    this.baked = false;
    this.strokeCount = 0;
    this.setMode("painting");
    this.renderAll();
    this.syncAllTextures();
    toast(`Created “${name}” · ${resolution} × ${resolution}`, 2200);
  }

  private blankSets(resolution: number): TextureSet[] {
    const set = (id: string, name: string, color: string, metallic: number, roughness: number): TextureSet => {
      const fill = createFillLayer(`${name} base`, color, { metallic, roughness });
      return {
        id,
        name,
        resolution,
        shader: "Main shader",
        visible: true,
        layers: [fill],
        activeLayerId: fill.id,
        channel: "color",
        metallic,
        roughness,
        cache: {},
        hasAux: {},
        revision: 0
      };
    };
    return [
      set("plastic-shell", "Plastic shell", "#e7dfc9", 0.02, 0.56),
      set("carry-handle", "Carry handle", "#e3e8ee", 1, 0.14),
      set("knobs-and-chrome", "Knobs and chrome", "#df7c2f", 0.22, 0.36)
    ];
  }

  private saveProject(): void {
    const payload = {
      format: "texturecraft-litegui",
      version: 1,
      name: "Untitled — Retro TV",
      activeSetId: this.activeSetId,
      sets: this.sets.map(set => ({
        id: set.id,
        name: set.name,
        resolution: set.resolution,
        shader: set.shader,
        visible: set.visible,
        channel: set.channel,
        metallic: set.metallic,
        roughness: set.roughness,
        layers: serializeLayers(set.layers)
      }))
    };
    download(
      `data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(payload))}`,
      "retro-tv.tcraft.json"
    );
    toast("Saved project as retro-tv.tcraft.json", 2200);
  }

  private openProjectFile(): void {
    const input = el("input");
    input.type = "file";
    input.accept = ".json,.tcraft";
    input.addEventListener("change", () => {
      const file = input.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.addEventListener("load", () => {
        try {
          const data = JSON.parse(String(reader.result)) as { sets?: unknown; activeSetId?: string };
          if (!Array.isArray(data.sets)) throw new Error("missing texture sets");
          this.loadProject(data as Parameters<TextureCraft["loadProject"]>[0]);
          toast(`Opened ${file.name}`, 2200);
        } catch (error) {
          toast(`Could not open the project: ${(error as Error).message}`, 3200);
        }
      });
      reader.readAsText(file);
    });
    input.click();
  }

  private loadProject(data: {
    activeSetId?: string;
    sets: Array<{
      id: string;
      name: string;
      resolution: number;
      shader: string;
      visible: boolean;
      channel: ChannelId;
      metallic: number;
      roughness: number;
      layers: unknown;
    }>;
  }): void {
    const sets: TextureSet[] = [];
    for (const set of data.sets) {
      const layers = deserializeLayers(set.layers);
      sets.push({
        id: set.id,
        name: set.name,
        resolution: set.resolution,
        shader: set.shader ?? "Main shader",
        visible: set.visible !== false,
        layers,
        activeLayerId: layers[0]?.id ?? "",
        channel: set.channel ?? "color",
        metallic: set.metallic ?? 0,
        roughness: set.roughness ?? 0.5,
        cache: {},
        hasAux: {},
        revision: 0
      });
    }
    if (!sets.length) return;
    this.sets = sets;
    this.activeSetId =
      data.activeSetId && sets.some(set => set.id === data.activeSetId) ? data.activeSetId : sets[0].id;
    this.undoStack = [];
    this.redoStack = [];
    this.renderAll();
    this.syncAllTextures();
    window.setTimeout(() => {
      this.renderAll();
      this.syncAllTextures();
    }, 500);
  }

  private openExportDialog(): void {
    const setRows = this.sets
      .map(
        set =>
          `<label class="tc-check"><input type="checkbox" checked data-export-set="${set.id}" /> ${set.name}</label>`
      )
      .join("");
    const body = el("div", "tc-export");
    body.innerHTML = `
      <nav class="tc-export__tabs">
        <button class="tc-export__tab is-active" data-export-tab="settings">Settings</button>
        <button class="tc-export__tab" data-export-tab="templates">Output templates</button>
        <button class="tc-export__tab" data-export-tab="list">List of exports</button>
      </nav>
      <div class="tc-export__pane" data-export-pane="settings">
        <div class="tc-export__cols">
          <section class="tc-export__col"><h4>Texture sets</h4>${setRows}</section>
          <section class="tc-export__col tc-export__col--wide">
            <h4>General export parameters</h4>
            <div class="tc-export__row"><span>Output directory</span><input class="tc-input tc-input--wide" value="D:/Projects/Retro TV/textures" data-export-dir /></div>
            <div class="tc-export__row"><span>Output template</span>
              <select class="tc-select tc-select--wide" data-export-template>
                <option>Document channels + Normal + AO</option>
                <option>Unreal Engine (packed)</option>
                <option>Unity (metallic smoothness)</option>
                <option>Godot 4</option>
                <option>glTF 2.0</option>
                <option>OpenPBR</option>
              </select>
            </div>
            <div class="tc-export__row"><span>File type</span>
              <select class="tc-select tc-select--wide" data-export-type><option>PNG</option><option>JPEG</option><option>TGA</option><option>TIFF</option><option>EXR</option></select>
            </div>
            <div class="tc-export__row"><span>Size</span>
              <select class="tc-select tc-select--wide"><option>Based on each texture set's size</option><option>Document resolution</option><option>2048 × 2048</option></select>
            </div>
            <div class="tc-export__row"><span>Padding</span>
              <select class="tc-select tc-select--wide"><option>Dilation infinite</option><option>Dilation 32 px</option><option>None</option></select>
            </div>
            <div class="tc-export__row"><span>Normal map format</span>
              <select class="tc-select tc-select--wide"><option>From template / project</option><option>OpenGL</option><option>DirectX</option></select>
            </div>
          </section>
        </div>
      </div>
      <div class="tc-export__pane" data-export-pane="templates" hidden>
        <div class="tc-template-list">
          ${[
            "Unreal Engine (packed)",
            "Unity (metallic smoothness)",
            "Godot 4",
            "glTF 2.0",
            "OpenPBR",
            "Custom output template"
          ]
            .map(
              (name, index) =>
                `<label class="tc-template${index === 0 ? " is-active" : ""}"><input type="radio" name="tc-template" ${
                  index === 0 ? "checked" : ""
                } /> <strong>${name}</strong><span>${
                  index === 0
                    ? "BaseColor · Normal · OcclusionRoughnessMetallic"
                    : index === 1
                    ? "Albedo · Normal · MetallicSmoothness"
                    : index === 2
                    ? "Albedo · Normal · ORM"
                    : "Separate channel files"
                }</span></label>`
            )
            .join("")}
        </div>
      </div>
      <div class="tc-export__pane" data-export-pane="list" hidden>
        <div class="tc-export__list" id="tc-export-list"></div>
      </div>`;

    body.querySelector(".tc-export__tabs")!.addEventListener("click", event => {
      const tab = (event.target as HTMLElement).closest<HTMLElement>("[data-export-tab]");
      if (!tab) return;
      body.querySelectorAll("[data-export-tab]").forEach(entry => entry.classList.remove("is-active"));
      tab.classList.add("is-active");
      body.querySelectorAll<HTMLElement>("[data-export-pane]").forEach(pane => {
        pane.hidden = pane.dataset.exportPane !== tab.dataset.exportTab;
      });
      if (tab.dataset.exportTab === "list") this.renderExportList(body);
    });

    const handle = openModal({
      title: "Export textures",
      icon: "export",
      width: 820,
      body,
      footer: [
        button("Reset all", "tc-btn tc-btn--ghost", () => {
          body.querySelectorAll<HTMLInputElement>("[data-export-set]").forEach(input => (input.checked = true));
        }),
        (() => {
          const spacer = el("span", "tc-spacer");
          spacer.style.flex = "1";
          return spacer;
        })(),
        button("Cancel", "tc-btn", () => handle.close()),
        button("Export", "tc-btn tc-btn--primary", () => {
          const selected = Array.from(body.querySelectorAll<HTMLInputElement>("[data-export-set]:checked")).map(
            input => input.dataset.exportSet ?? ""
          );
          const fileType = body.querySelector<HTMLSelectElement>("[data-export-type]")?.value ?? "PNG";
          this.exportSets(selected, fileType);
          handle.close();
        })
      ]
    });
    this.renderExportList(body);
  }

  private renderExportList(body: HTMLElement): void {
    const list = body.querySelector<HTMLElement>("#tc-export-list");
    if (!list) return;
    const checked = Array.from(body.querySelectorAll<HTMLInputElement>("[data-export-set]:checked")).map(
      input => input.dataset.exportSet ?? ""
    );
    const type = body.querySelector<HTMLSelectElement>("[data-export-type]")?.value ?? "PNG";
    const rows: string[] = [];
    for (const set of this.sets.filter(entry => checked.includes(entry.id))) {
      const base = set.name.replace(/\s+/g, "_");
      rows.push(`${base}_BaseColor.${type.toLowerCase()}`);
      rows.push(`${base}_Roughness.${type.toLowerCase()}`);
      rows.push(`${base}_Normal.${type.toLowerCase()}`);
    }
    list.innerHTML = rows.length
      ? rows.map(row => `<div class="tc-export__file">${icon("image", 13)} ${row}</div>`).join("")
      : `<p class="tc-empty">Select at least one texture set.</p>`;
  }

  private exportSets(ids: string[], fileType = "PNG"): void {
    const selected = this.sets.filter(set => ids.includes(set.id));
    if (!selected.length) {
      toast("Nothing selected — choose a texture set first.", 1800);
      return;
    }
    const normalized = fileType.toLowerCase();
    const supported = normalized === "jpeg" || normalized === "webp" || normalized === "png";
    const mime = normalized === "jpeg" ? "image/jpeg" : normalized === "webp" ? "image/webp" : "image/png";
    const extension = normalized === "jpeg" ? "jpg" : normalized === "webp" ? "webp" : "png";
    if (!supported) {
      toast(`${fileType} is not available in the web build — writing PNG instead.`, 2600);
    }
    let delay = 0;
    for (const set of selected) {
      const composite = compositeColor(set);
      const size = displayResolution(set);
      const output = document.createElement("canvas");
      output.width = size;
      output.height = size;
      const ctx = output.getContext("2d");
      if (!ctx) continue;
      if (mime === "image/jpeg") {
        ctx.fillStyle = "#e7dfc9";
        ctx.fillRect(0, 0, size, size);
      }
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(composite, 0, 0, size, size);
      const data = output.toDataURL(supported ? mime : "image/png", 0.92);
      window.setTimeout(() => {
        download(data, `${set.name.replace(/\s+/g, "_")}_BaseColor.${supported ? extension : "png"}`);
      }, delay);
      delay += 320;
    }
    toast(
      `Exported ${selected.length} texture set${selected.length > 1 ? "s" : ""} as ${supported ? fileType : "PNG"}.`,
      2600
    );
  }

  private openPreferences(): void {
    const body = el("div", "tc-form");
    body.innerHTML = `
      <div class="tc-form__row"><label>Theme</label>
        <select class="tc-select tc-select--wide" data-pref-theme>
          <option value="dark"${this.theme === "dark" ? " selected" : ""}>Dark</option>
          <option value="light"${this.theme === "light" ? " selected" : ""}>Light</option>
        </select>
      </div>
      <div class="tc-form__row"><label>Brush cursor</label><input type="checkbox" checked /></div>
      <div class="tc-form__row"><label>Autosave</label><input type="checkbox" checked /></div>
      <div class="tc-form__row"><label>GPU</label><span class="tc-prop-value">${this.gpuName}</span></div>`;
    const handle = openModal({
      title: "Preferences",
      icon: "settings",
      body,
      footer: [button("Done", "tc-btn tc-btn--primary", () => handle.close())]
    });
    body.querySelector<HTMLSelectElement>("[data-pref-theme]")?.addEventListener("change", event => {
      this.theme = (event.target as HTMLSelectElement).value === "light" ? "light" : "dark";
      this.app.dataset.theme = this.theme;
    });
  }

  private openShortcuts(): void {
    const shortcuts: Array<[string, string]> = [
      ["1 … 8", "Paint, Eraser, Projection, Polygon, Smudge, Clone, Path, Geometry mask"],
      ["P", "Color picker"],
      ["B / E", "Paint / Eraser"],
      ["F8 / F9 / F10", "Bake mode / Painting mode / Rendering mode"],
      ["F", "Frame the model"],
      ["[ / ]", "Decrease / increase brush size"],
      ["Ctrl+Z / Ctrl+Shift+Z", "Undo / redo"],
      ["Ctrl+D / Ctrl+G", "Duplicate layer / group layer"],
      ["Ctrl+Shift+D", "Instantiate layer across texture sets"],
      ["Delete", "Delete the selected layer"],
      ["Ctrl+S / Ctrl+O", "Save project / open project"],
      ["Ctrl+Shift+E", "Export textures"],
      ["Ctrl+N", "New project"],
      ["Right-drag / Alt+drag", "Orbit the camera"],
      ["Middle-drag", "Pan the view"],
      ["Shift+right-drag", "Turn the lighting"],
      ["Scroll", "Zoom"]
    ];
    const body = el("div", "tc-shortcuts");
    body.innerHTML = shortcuts.map(([key, label]) => `<kbd>${key}</kbd><span>${label}</span>`).join("");
    const handle = openModal({
      title: "Keyboard shortcuts",
      icon: "help",
      width: 620,
      body,
      footer: [button("Close", "tc-btn tc-btn--primary", () => handle.close())]
    });
  }

  private openAbout(): void {
    const body = el("div", "tc-about");
    body.innerHTML = `
      <div class="tc-about__brand">${icon(
        "texture",
        22
      )}<div><strong>TextureCraft</strong><span>3D texture painting · LiteGUI demo</span></div></div>
      <p>A TextureCraft-style 3D texture painting workbench rebuilt with LiteGUI, native DOM and WebGL2. Paint PBR layers straight onto a retro TV, bake mesh maps, and export textures.</p>
      <ul>
        <li>WebGL2 viewport with orbit/pan/zoom and cross-seam 3D painting</li>
        <li>Layer stacks with masks, generators, blend modes and per-channel opacity</li>
        <li>Bake mode, path-traced-looking render mode and PNG export</li>
      </ul>
      <p class="tc-muted">Inspired by ArtCraft TextureCraft — <a href="https://getartcraft.com/apps/texturecraft" target="_blank" rel="noopener">getartcraft.com/apps/texturecraft</a>. This is an independent UI demo, not the original application.</p>`;
    const handle = openModal({
      title: "About TextureCraft",
      icon: "info",
      body,
      footer: [button("Close", "tc-btn tc-btn--primary", () => handle.close())]
    });
  }

  /* --------------------------------------------------------------- events */

  private onClick = (event: MouseEvent): void => {
    const target = event.target as HTMLElement;
    if (target.closest("input, select, textarea")) return;

    const tool = target.closest<HTMLElement>("[data-tool-id]");
    if (tool) {
      this.setTool((tool.dataset.toolId as ToolId) ?? "paint");
      return;
    }
    const brushSlot = target.closest<HTMLElement>("[data-brush-slot]");
    if (brushSlot) {
      this.brushIndex = Number(brushSlot.dataset.brushSlot ?? 0);
      this.renderOptionsState();
      this.renderAssetGrid();
      this.renderProperties();
      toast(`Brush: ${this.brush().name}`, 1200);
      return;
    }
    const toggle = target.closest<HTMLElement>("[data-toggle]");
    if (toggle) {
      const id = toggle.dataset.toggle;
      if (id === "symmetry") this.symmetry = !this.symmetry;
      if (id === "lazy") this.lazyMouse = !this.lazyMouse;
      if (id === "particle") this.particleBrush = !this.particleBrush;
      if (id === "quick-mask") this.quickMask = !this.quickMask;
      this.renderOptionsState();
      this.renderToolrail();
      const label =
        id === "symmetry"
          ? "Symmetry"
          : id === "lazy"
          ? "Lazy mouse"
          : id === "particle"
          ? "Particle brush"
          : "Quick mask";
      const enabled =
        id === "symmetry"
          ? this.symmetry
          : id === "lazy"
          ? this.lazyMouse
          : id === "particle"
          ? this.particleBrush
          : this.quickMask;
      toast(`${label} ${enabled ? "enabled" : "disabled"}`, 1300);
      return;
    }
    const view = target.closest<HTMLElement>("[data-view-layout]");
    if (view) {
      this.setLayout((view.dataset.viewLayout as "split" | "3d" | "2d") ?? "split");
      return;
    }
    const panelToggle = target.closest<HTMLElement>("[data-panel-toggle]");
    if (panelToggle) {
      const id = panelToggle.dataset.panelToggle as PanelId;
      this.panels[id] = !this.panels[id];
      this.renderAll();
      return;
    }
    const assetTab = target.closest<HTMLElement>("[data-asset-tab]");
    if (assetTab) {
      this.assetTab = (assetTab.dataset.assetTab as AssetTab) ?? "materials";
      this.renderAssets();
      return;
    }
    const asset = target.closest<HTMLElement>("[data-asset]");
    if (asset) {
      const material = findMaterial(asset.dataset.asset ?? "");
      if (material) this.selectMaterial(material);
      return;
    }
    const setEye = target.closest<HTMLElement>("[data-set-eye]");
    if (setEye) {
      this.toggleSetVisibility(setEye.dataset.setEye ?? "");
      return;
    }
    const setRow = target.closest<HTMLElement>("[data-set]");
    if (setRow) {
      this.setActiveSet(setRow.dataset.set ?? "");
      return;
    }
    const layerTab = target.closest<HTMLElement>("[data-layer-tab]");
    if (layerTab) {
      this.layerTab = (layerTab.dataset.layerTab as LayerTab) ?? "layers";
      this.renderLayerPanel();
      return;
    }
    const layerEye = target.closest<HTMLElement>("[data-layer-eye]");
    if (layerEye) {
      const layer = findLayer(this.activeSet.layers, layerEye.dataset.layerEye ?? "");
      if (layer) {
        this.mutate(`${layer.visible ? "Hide" : "Show"} ${layer.name}`, () => {
          layer.visible = !layer.visible;
        });
      }
      return;
    }
    const chevron = target.closest<HTMLElement>("[data-layer-chevron]");
    if (chevron) {
      const layer = findLayer(this.activeSet.layers, chevron.dataset.layerChevron ?? "");
      if (layer) {
        layer.expanded = layer.expanded === false;
        this.renderLayerPanel();
      }
      return;
    }
    const blendButton = target.closest<HTMLElement>("[data-layer-blend-button]");
    if (blendButton) {
      const layer = findLayer(this.activeSet.layers, blendButton.dataset.layerBlendButton ?? "");
      if (layer) {
        const rect = blendButton.getBoundingClientRect();
        contextMenu(
          rect.left,
          rect.bottom + 2,
          BLEND_MODES.map(mode => ({
            label: mode.label,
            checked: mode.id === layer.blend,
            action: () =>
              this.mutate(`Change blend of ${layer.name}`, () => {
                layer.blend = mode.id;
              })
          }))
        );
      }
      return;
    }
    const layerRow = target.closest<HTMLElement>("[data-layer-id]");
    if (layerRow) {
      this.activeSet.activeLayerId = layerRow.dataset.layerId ?? "";
      this.renderLayerPanel();
      this.renderProperties();
      return;
    }
    const act = target.closest<HTMLElement>("[data-act]")?.dataset.act;
    if (act) {
      this.runAction(act);
      return;
    }
    if (target.closest("#tc-camera-chip")) {
      this.openCameraMenu();
      return;
    }
    if (target.closest("#tc-preview-chip")) {
      this.openPreviewMenu();
      return;
    }
  };

  private onChange = (event: Event): void => {
    const target = event.target as HTMLInputElement | HTMLSelectElement;
    if (target.matches("[data-channel-select]")) {
      this.activeSet.channel = target.value as ChannelId;
      this.renderLayerPanel();
      this.invalidateUV();
      return;
    }
    if (target.matches("[data-set-size]")) {
      const resolution = Number(target.value);
      this.mutate(`Texture size ${resolution}`, () => {
        setResolution(this.activeSet, resolution);
      });
      toast(`Texture set resized to ${resolution} × ${resolution}`, 1800);
      return;
    }
    if (target.matches("[data-normal-format]")) {
      toast(`Normal map format: ${target.value}`, 1400);
      return;
    }
    if (target.matches("[data-export-set]")) {
      const body = target.closest(".tc-export");
      if (body) this.renderExportList(body as HTMLElement);
      return;
    }
    if (target.matches("[data-layer-opacity]")) {
      const layer = findLayer(this.activeSet.layers, target.dataset.layerOpacity ?? "");
      if (layer) {
        layer.opacity = Math.max(0, Math.min(100, Number(target.value)));
        this.invalidateSet(this.activeSet);
        this.syncTextures();
        this.paintLayerThumbnails();
      }
    }
  };

  private onInput = (event: Event): void => {
    const target = event.target as HTMLInputElement;
    if (target.matches("#tc-asset-search")) {
      this.assetQuery = target.value;
      this.renderAssetGrid();
      return;
    }
    if (target.matches("[data-layer-opacity]")) {
      const layer = findLayer(this.activeSet.layers, target.dataset.layerOpacity ?? "");
      if (layer) {
        layer.opacity = Math.max(0, Math.min(100, Number(target.value)));
        this.invalidateSet(this.activeSet);
        this.syncTextures();
      }
    }
  };

  private onDoubleClick = (event: MouseEvent): void => {
    const target = event.target as HTMLElement;
    const asset = target.closest<HTMLElement>("[data-asset]");
    if (asset) {
      const material = findMaterial(asset.dataset.asset ?? "");
      if (material) this.applyMaterialToFill(material);
      return;
    }
    const layerRow = target.closest<HTMLElement>("[data-layer-id]");
    if (layerRow) {
      const layer = findLayer(this.activeSet.layers, layerRow.dataset.layerId ?? "");
      if (layer) this.renameLayer(layer);
    }
  };

  private onContextMenu = (event: MouseEvent): void => {
    const layerRow = (event.target as HTMLElement).closest<HTMLElement>("[data-layer-id]");
    if (!layerRow) return;
    event.preventDefault();
    const layer = findLayer(this.activeSet.layers, layerRow.dataset.layerId ?? "");
    if (!layer) return;
    this.activeSet.activeLayerId = layer.id;
    this.renderLayerPanel();
    this.renderProperties();
    const entries = [
      { label: "Rename…", icon: "path", action: () => this.renameLayer(layer) },
      { label: "Duplicate", shortcut: "Ctrl+D", icon: "duplicate", action: () => this.duplicateLayer(layer) },
      { label: "Group", shortcut: "Ctrl+G", icon: "folder", action: () => this.groupActiveLayer() },
      { separator: true },
      {
        label: layer.visible ? "Hide layer" : "Show layer",
        icon: layer.visible ? "eyeOff" : "eye",
        action: () =>
          this.mutate(`${layer.visible ? "Hide" : "Show"} ${layer.name}`, () => {
            layer.visible = !layer.visible;
          })
      },
      { label: "Add mask", icon: "maskAdd", action: () => this.runAction("add-mask") },
      { label: "Paste as instance", icon: "link", action: () => this.instantiateAcrossSets() },
      {
        label: "Instantiate across texture sets",
        shortcut: "Ctrl+Shift+D",
        icon: "copy",
        action: () => this.instantiateAcrossSets()
      },
      { separator: true },
      { label: "Delete", shortcut: "Delete", icon: "trash", action: () => this.deleteActiveLayer() }
    ];
    contextMenu(event.clientX, event.clientY, entries);
  };

  private runAction(act: string): void {
    switch (act) {
      case "camera-menu":
        this.openCameraMenu();
        break;
      case "preview-menu":
        this.openPreviewMenu();
        break;
      case "shortcuts":
        this.openShortcuts();
        break;
      case "add-paint":
        this.addPaintLayer();
        break;
      case "add-fill":
        this.addFillLayer();
        break;
      case "add-folder":
        this.addFolder();
        break;
      case "delete-layer":
        this.deleteActiveLayer();
        break;
      case "add-mask": {
        const layer = this.activeLayer();
        if (!layer) return;
        this.mutate(`Add mask to ${layer.name}`, () => {
          layer.masked = !layer.masked;
          if (layer.masked && !layer.children?.length) {
            const mask = createPaintLayer("Mask strokes", "#ffffff");
            mask.canvas!.width = this.activeSet.resolution;
            mask.canvas!.height = this.activeSet.resolution;
            const ctx = mask.canvas!.getContext("2d")!;
            ctx.fillStyle = "rgba(255,255,255,0.9)";
            ctx.fillRect(0, 0, mask.canvas!.width, mask.canvas!.height);
            layer.children = [mask, ...(layer.children ?? [])];
          }
        });
        toast(layer.masked ? "Mask added" : "Mask removed", 1400);
        break;
      }
      case "add-effects":
        toast("Effects stack — try the Specks layer for a generator example.", 2000);
        break;
      case "brush-settings":
        this.panels.options = !this.panels.options;
        this.renderAll();
        toast(`Tool options ${this.panels.options ? "shown" : "hidden"}`, 1200);
        break;
      case "bake-selected":
        this.bakeSelected();
        break;
      case "return-painting":
        this.setMode("painting");
        break;
      case "save-render":
        this.saveRender();
        break;
      default:
        break;
    }
  }

  private openCameraMenu(): void {
    const chip = document.querySelector<HTMLElement>("#tc-camera-chip")!;
    openMenu(
      chip,
      CAMERA_VIEWS.map(view => ({
        label: view.label,
        checked: this.cameraViewId === view.id,
        action: () => this.frameCamera(view.id)
      }))
    );
  }

  private openPreviewMenu(): void {
    const chip = document.querySelector<HTMLElement>("#tc-preview-chip")!;
    openMenu(
      chip,
      PREVIEW_CHANNELS.map(channel => ({
        label: channel.label,
        checked: this.previewChannel === channel.id && chip.textContent?.includes(channel.label),
        action: () => {
          this.previewChannel = channel.id;
          chip.textContent = channel.label;
          this.invalidateUV();
        }
      }))
    );
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    const target = event.target as HTMLElement;
    if (target.matches("input, select, textarea") || target.isContentEditable) return;
    const mod = event.ctrlKey || event.metaKey;
    if (mod && event.key.toLowerCase() === "z") {
      event.preventDefault();
      if (event.shiftKey) this.redo();
      else this.undo();
      return;
    }
    if (mod && event.key.toLowerCase() === "y") {
      event.preventDefault();
      this.redo();
      return;
    }
    if (mod && event.key.toLowerCase() === "s") {
      event.preventDefault();
      this.saveProject();
      return;
    }
    if (mod && event.key.toLowerCase() === "o") {
      event.preventDefault();
      this.openProjectFile();
      return;
    }
    if (mod && event.key.toLowerCase() === "n") {
      event.preventDefault();
      this.openNewProject();
      return;
    }
    if (mod && event.shiftKey && event.key.toLowerCase() === "e") {
      event.preventDefault();
      this.openExportDialog();
      return;
    }
    if (mod && event.key.toLowerCase() === "d") {
      event.preventDefault();
      if (event.shiftKey) this.instantiateAcrossSets();
      else this.duplicateLayer();
      return;
    }
    if (mod && event.key.toLowerCase() === "g") {
      event.preventDefault();
      this.groupActiveLayer();
      return;
    }
    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      this.deleteActiveLayer();
      return;
    }
    if (event.key === "F8") {
      event.preventDefault();
      this.setMode("bake");
      return;
    }
    if (event.key === "F9") {
      event.preventDefault();
      this.setMode("painting");
      return;
    }
    if (event.key === "F10") {
      event.preventDefault();
      this.setMode("render");
      return;
    }
    if (event.key === "f" || event.key === "F") {
      this.frameCamera("default");
      return;
    }
    if (event.key === "[") {
      this.brushSize = Math.max(1, this.brushSize - 4);
      this.updateBrushCursors();
      return;
    }
    if (event.key === "]") {
      this.brushSize = Math.min(200, this.brushSize + 4);
      this.updateBrushCursors();
      return;
    }
    if (event.key === "?") {
      this.openShortcuts();
      return;
    }
    const digit = Number(event.key);
    if (!mod && digit >= 1 && digit <= TOOLS.length) {
      this.setTool(TOOLS[digit - 1].id);
      return;
    }
    if (!mod && event.key.toLowerCase() === "p") {
      this.setTool("picker");
      return;
    }
    if (!mod && event.key.toLowerCase() === "b") {
      this.setTool("paint");
      return;
    }
    if (!mod && event.key.toLowerCase() === "e") {
      this.setTool("eraser");
      return;
    }
    if (!mod && event.key.toLowerCase() === "g") {
      this.fillLayerCanvas();
      return;
    }
    if (!mod && event.key.toLowerCase() === "y") {
      this.quickMask = !this.quickMask;
      this.renderToolrail();
      this.renderOptionsState();
      toast(`Quick mask ${this.quickMask ? "enabled" : "disabled"}`, 1200);
    }
  };

  /* ---------------------------------------------------------------- debug */

  private installDebugApi(): void {
    const api: DebugApi = {
      mode: () => this.mode,
      strokes: () => this.strokeCount,
      undoCount: () => this.undoStack.length,
      redoCount: () => this.redoStack.length,
      activeSet: () => this.activeSetId,
      activeLayer: () => this.activeLayer()?.name ?? null,
      webgl: () => this.webglAvailable,
      layerNames: () => flattenLayers(this.activeSet.layers).map(layer => layer.name),
      colorAt: (u: number, v: number) => {
        const canvas = compositeColor(this.activeSet);
        const ctx = canvas.getContext("2d")!;
        const data = ctx.getImageData(Math.floor(u * canvas.width), Math.floor((1 - v) * canvas.height), 1, 1).data;
        return `#${[data[0], data[1], data[2]].map(value => value.toString(16).padStart(2, "0")).join("")}`;
      },
      snapshotTexture: () => compositeColor(this.activeSet).toDataURL("image/png"),
      textureHash: () => {
        const canvas = compositeColor(this.activeSet);
        const data = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height).data;
        let hash = 2166136261;
        for (let i = 0; i < data.length; i += 997) {
          hash ^= data[i];
          hash = Math.imul(hash, 16777619);
        }
        return hash >>> 0;
      },
      pickAt: (x: number, y: number) => {
        const hit = this.viewport.pick(x, y);
        if (!hit) return null;
        return { part: hit.part.name, textured: hit.part.material.textured, u: hit.u, v: hit.v };
      },
      undo: () => this.undo(),
      redo: () => this.redo()
    };
    (window as unknown as { __texturecraft: DebugApi }).__texturecraft = api;
  }

  /** Called by Playwright after a resize so the canvas reflows even without pointer input. */
  refresh(): void {
    this.viewport.render();
    this.uvView.invalidate();
  }
}

function mulberry32Local(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function deepCopyLayer(layer: LayerNode): LayerNode {
  const copy: LayerNode = {
    ...layer,
    id: `layer-copy-${Math.random().toString(36).slice(2, 9)}`,
    children: layer.children?.map(deepCopyLayer),
    aux: layer.aux ? { ...layer.aux } : undefined
  };
  const copyCanvas = (source: HTMLCanvasElement): HTMLCanvasElement => {
    const canvas = document.createElement("canvas");
    canvas.width = source.width;
    canvas.height = source.height;
    canvas.getContext("2d")?.drawImage(source, 0, 0);
    return canvas;
  };
  if (layer.canvas) copy.canvas = copyCanvas(layer.canvas);
  if (layer.maskCanvas) copy.maskCanvas = copyCanvas(layer.maskCanvas);
  if (layer.aux) {
    copy.aux = {};
    for (const [channel, canvas] of Object.entries(layer.aux)) {
      if (canvas) copy.aux[channel as ChannelId] = copyCanvas(canvas);
    }
  }
  if (copy.children) copy.children = copy.children.map(child => child);
  return copy;
}

function serializeLayers(layers: LayerNode[]): unknown[] {
  return layers.map(layer => ({
    id: layer.id,
    name: layer.name,
    kind: layer.kind,
    blend: layer.blend,
    opacity: layer.opacity,
    visible: layer.visible,
    expanded: layer.expanded,
    color: layer.color,
    metallic: layer.metallic,
    roughness: layer.roughness,
    height: layer.height,
    projection: layer.projection,
    scale: layer.scale,
    rotation: layer.rotation,
    masked: layer.masked,
    maskState: layer.maskState,
    generator: layer.generator,
    canvas: layer.canvas ? layer.canvas.toDataURL("image/png") : undefined,
    maskCanvas: layer.maskCanvas ? layer.maskCanvas.toDataURL("image/png") : undefined,
    aux: layer.aux
      ? Object.fromEntries(
          Object.entries(layer.aux)
            .filter(([, canvas]) => Boolean(canvas))
            .map(([channel, canvas]) => [channel, canvas!.toDataURL("image/png")])
        )
      : undefined,
    children: layer.children ? serializeLayers(layer.children) : undefined
  }));
}

function canvasFromDataUrl(dataUrl: unknown): HTMLCanvasElement | undefined {
  if (typeof dataUrl !== "string") return undefined;
  const canvas = document.createElement("canvas");
  const image = new Image();
  image.src = dataUrl;
  image.addEventListener("load", () => {
    canvas.width = Math.max(1, image.naturalWidth);
    canvas.height = Math.max(1, image.naturalHeight);
    canvas.getContext("2d")?.drawImage(image, 0, 0);
  });
  return canvas;
}

function deserializeLayers(input: unknown): LayerNode[] {
  if (!Array.isArray(input)) return [];
  return input.map((raw): LayerNode => {
    const data = raw as Record<string, unknown>;
    const canvas = canvasFromDataUrl(data.canvas);
    const maskCanvas = canvasFromDataUrl(data.maskCanvas);
    const aux: Partial<Record<ChannelId, HTMLCanvasElement>> = {};
    if (data.aux && typeof data.aux === "object") {
      for (const [channel, value] of Object.entries(data.aux as Record<string, unknown>)) {
        const auxCanvas = canvasFromDataUrl(value);
        if (auxCanvas) aux[channel as ChannelId] = auxCanvas;
      }
    }
    return {
      id: typeof data.id === "string" ? data.id : `layer-${Math.random().toString(36).slice(2, 9)}`,
      name: typeof data.name === "string" ? data.name : "Layer",
      kind: (data.kind as LayerNode["kind"]) ?? "fill",
      blend: (data.blend as BlendMode) ?? "norm",
      opacity: typeof data.opacity === "number" ? data.opacity : 100,
      visible: data.visible !== false,
      expanded: data.expanded !== false,
      color: typeof data.color === "string" ? data.color : undefined,
      metallic: typeof data.metallic === "number" ? data.metallic : 0,
      roughness: typeof data.roughness === "number" ? data.roughness : 0.5,
      height: typeof data.height === "number" ? data.height : 0.5,
      projection: typeof data.projection === "string" ? data.projection : "UV projection",
      scale: typeof data.scale === "number" ? data.scale : 1,
      rotation: typeof data.rotation === "number" ? data.rotation : 0,
      masked: Boolean(data.masked),
      maskState: data.maskState === "black" ? "black" : "white",
      generator: typeof data.generator === "string" ? data.generator : undefined,
      canvas,
      maskCanvas,
      aux: Object.keys(aux).length ? aux : undefined,
      children: deserializeLayers(data.children)
    };
  });
}

function download(dataUrl: string, filename: string): void {
  const anchor = document.createElement("a");
  anchor.href = dataUrl;
  anchor.download = filename;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

const app = new TextureCraft();
window.addEventListener("resize", () => app.refresh());
