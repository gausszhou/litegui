import "@gausszhou/litegui-components/style.css";
import "./style.css";

import {
  Container,
  CurveEditor,
  MenuBar,
  PopupMenu,
  PropertyPanel,
  type CurvePoint,
  type PopupMenuItem,
  type PropertyFieldSchema,
  type PropertySectionSchema
} from "@gausszhou/litegui-components";

import { ART_HEIGHT, ART_WIDTH, createArtwork, createEffectsOverlay, makeThumbnails } from "./artwork";
import { icon } from "./icons";
import { CanvasView, type ArtRect } from "./workspace";

/* ------------------------------------------------------------------ types */

interface Tool {
  id: string;
  name: string;
  key: string;
  icon: string;
  group: number;
}

interface Layer {
  id: string;
  name: string;
  kind: "pixel" | "text" | "adjustment";
  visible: boolean;
  locked: boolean;
  opacity: number;
  thumb: string;
}

interface MenuItem {
  label?: string;
  shortcut?: string;
  separator?: boolean;
  disabled?: boolean;
  checked?: boolean;
  action?: () => void;
}

interface MenuSpec {
  label: string;
  items: () => MenuItem[];
}

interface ChannelRow {
  id: string;
  name: string;
  color: string;
  visible: boolean;
}

interface PathRow {
  id: string;
  name: string;
  kind: string;
}

interface LayerSnapshot {
  active: string;
  layers: Array<{ id: string; visible: boolean }>;
}

/* ------------------------------------------------------------------ tools */

const TOOLS: Tool[] = [
  { id: "move", name: "Move Tool", key: "V", icon: "move", group: 0 },
  { id: "marquee", name: "Marquee Selection", key: "M", icon: "marquee", group: 1 },
  { id: "lasso", name: "Freehand Selection", key: "L", icon: "lasso", group: 1 },
  { id: "selectionBrush", name: "Selection Brush", key: "W", icon: "selectionBrush", group: 1 },
  { id: "crop", name: "Crop Tool", key: "C", icon: "crop", group: 2 },
  { id: "eyedropper", name: "Colour Picker", key: "I", icon: "eyedropper", group: 3 },
  { id: "brush", name: "Paint Brush", key: "B", icon: "brush", group: 4 },
  { id: "eraser", name: "Erase Brush", key: "E", icon: "eraser", group: 4 },
  { id: "clone", name: "Clone Brush", key: "S", icon: "clone", group: 4 },
  { id: "heal", name: "Healing Brush", key: "J", icon: "heal", group: 4 },
  { id: "gradient", name: "Gradient Tool", key: "G", icon: "gradient", group: 4 },
  { id: "text", name: "Frame Text", key: "T", icon: "text", group: 5 },
  { id: "shape", name: "Rectangle Tool", key: "U", icon: "shape", group: 5 },
  { id: "zoom", name: "Zoom Tool", key: "Z", icon: "zoom", group: 6 },
  { id: "hand", name: "Pan Tool", key: "H", icon: "hand", group: 6 },
];

const TOOL_BY_ID = new Map(TOOLS.map((tool) => [tool.id, tool]));

/* ------------------------------------------------------------------ state */

let activeTool = "move";
let activeLayer = "background";
let inspectorTab: "adjustments" | "properties" = "adjustments";
let layerTab: "layers" | "channels" | "paths" = "layers";
let spaceDown = false;
let persona = "Essentials";
let statusTimer = 0;
let showRulers = false;
let layerCounter = 3;

const undoStack: string[] = [];
const redoStack: string[] = [];

const art = createArtwork();
const effects = createEffectsOverlay();
const thumbs = makeThumbnails(art);

const layers: Layer[] = [
  { id: "effects", name: "Effects", kind: "adjustment", visible: true, locked: false, opacity: 100, thumb: thumbs.effects },
  { id: "caption", name: "Caption", kind: "text", visible: true, locked: false, opacity: 85, thumb: thumbs.caption },
  { id: "background", name: "Background", kind: "pixel", visible: true, locked: true, opacity: 100, thumb: thumbs.background },
];

const channels: ChannelRow[] = [
  { id: "composite", name: "Composite", color: "#b9c4cc", visible: true },
  { id: "red", name: "Red", color: "#c46a63", visible: true },
  { id: "green", name: "Green", color: "#6a9c72", visible: true },
  { id: "blue", name: "Blue", color: "#5f7fb5", visible: true },
  { id: "alpha", name: "Alpha", color: "#8d8d8d", visible: true },
];

const paths: PathRow[] = [
  { id: "wave", name: "Wave Outline", kind: "Curve" },
  { id: "selection", name: "Selection", kind: "Closed" },
  { id: "crest", name: "Crest Highlight", kind: "Curve" },
];

/* ------------------------------------------------------------------ helpers */

function q<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing element: ${selector}`);
  return element;
}

function defaultHint(): string {
  return "Ready · Wheel to zoom · Space-drag to pan · Right-click canvas for options";
}

function setStatus(text: string, timeout = 0): void {
  const el = document.querySelector<HTMLElement>("#status-hint");
  if (el) el.textContent = text;
  if (statusTimer) window.clearTimeout(statusTimer);
  if (timeout > 0) {
    statusTimer = window.setTimeout(() => {
      const current = document.querySelector<HTMLElement>("#status-hint");
      if (current) current.textContent = defaultHint();
    }, timeout);
  }
}

function updateZoomLabels(percent: number): void {
  for (const id of ["#zoom-label", "#zoom-hud", "#zoom-tab"]) {
    const el = document.querySelector<HTMLElement>(id);
    if (el) el.textContent = `${percent}%`;
  }
}

function updateLayerLabels(): void {
  const label = document.querySelector<HTMLElement>("#layers-label");
  if (label) label.textContent = `${layers.length} layer${layers.length === 1 ? "" : "s"}`;
}

function snapshot(): string {
  const data: LayerSnapshot = {
    active: activeLayer,
    layers: layers.map((layer) => ({ id: layer.id, visible: layer.visible })),
  };
  return JSON.stringify(data);
}

function pushHistory(): void {
  undoStack.push(snapshot());
  if (undoStack.length > 60) undoStack.shift();
  redoStack.length = 0;
}

function restoreSnapshot(raw: string): void {
  const data = JSON.parse(raw) as LayerSnapshot;
  for (const entry of data.layers) {
    const layer = layers.find((candidate) => candidate.id === entry.id);
    if (layer) layer.visible = entry.visible;
  }
  activeLayer = layers.some((layer) => layer.id === data.active) ? data.active : layers[0].id;
  renderLayerPanel();
  syncCanvasLayers();
}

/* --------------------------------------------------------------- popup menus */

let activeMenu: PopupMenu | null = null;

function closePopup(): void {
  activeMenu?.close();
  activeMenu = null;
  document.querySelectorAll(".pc-menu-btn.active, .pc-persona.active").forEach((el) => el.classList.remove("active"));
}

function toPopupItems(items: MenuItem[]): PopupMenuItem[] {
  return items.map(item => ({
    label: item.label,
    shortcut: item.shortcut,
    separator: item.separator,
    disabled: item.disabled,
    checked: item.checked,
    action: item.action
  }));
}

function showMenu(items: MenuItem[], target: HTMLElement | { x: number; y: number }): void {
  closePopup();
  const menu = new PopupMenu(toPopupItems(items), {
    className: "pc-popup-menu",
    minWidth: 208,
    placement: "bottom-start"
  });
  menu.on("close", () => {
    if (activeMenu !== menu) return;
    activeMenu = null;
    document
      .querySelectorAll(".pc-menu-btn.active, .pc-persona.active")
      .forEach((el) => el.classList.remove("active"));
  });
  menu.open(target);
  activeMenu = menu;
}

function openMenuAt(x: number, y: number, items: MenuItem[]): void {
  showMenu(items, { x, y });
}

function openMenuFrom(anchor: HTMLElement, items: MenuItem[]): void {
  const alreadyOpen = anchor.classList.contains("active");
  closePopup();
  if (alreadyOpen) return;
  showMenu(items, anchor);
  anchor.classList.add("active");
}

/* --------------------------------------------------------------- layer logic */

function findLayer(id: string): Layer | undefined {
  return layers.find((layer) => layer.id === id);
}

function kindLabel(layer: Layer): string {
  if (layer.kind === "text") return "Text Layer";
  if (layer.kind === "adjustment") return "Live Adjustment";
  return "Pixel Layer";
}

function syncCaptionVisibility(): void {
  const captionLayer = findLayer("caption");
  const caption = document.querySelector<HTMLElement>("#artwork-caption");
  if (caption) caption.classList.toggle("is-hidden", !captionLayer?.visible);
}

function syncCanvasLayers(): void {
  const background = findLayer("background")?.visible ?? true;
  const effectsVisible = findLayer("effects")?.visible ?? true;
  canvasView.setLayerVisibility(background, effectsVisible);
}

function selectLayer(id: string): void {
  const layer = findLayer(id);
  if (!layer) return;
  activeLayer = id;
  renderLayerPanel();
  setStatus(`${layer.name} layer selected`);
}

function toggleLayerVisibility(id: string): void {
  const layer = findLayer(id);
  if (!layer) return;
  layer.visible = !layer.visible;
  renderLayerPanel();
  syncCaptionVisibility();
  syncCanvasLayers();
  setStatus(`${layer.name} ${layer.visible ? "visible" : "hidden"}`);
}

function addLayer(): void {
  pushHistory();
  layerCounter += 1;
  const id = `layer-${layerCounter}`;
  layers.unshift({
    id,
    name: `Layer ${layerCounter}`,
    kind: "pixel",
    visible: true,
    locked: false,
    opacity: 100,
    thumb: thumbs.background,
  });
  activeLayer = id;
  renderLayerPanel();
  setStatus(`New Layer ${layerCounter} created`);
}

function duplicateLayer(): void {
  const source = findLayer(activeLayer);
  if (!source) return;
  pushHistory();
  layerCounter += 1;
  const id = `layer-${layerCounter}`;
  layers.unshift({ ...source, id, name: `${source.name} copy`, locked: false });
  activeLayer = id;
  renderLayerPanel();
  setStatus(`${source.name} duplicated`);
}

function deleteLayer(): void {
  const layer = findLayer(activeLayer);
  if (!layer) return;
  if (layer.locked) {
    setStatus(`${layer.name} is locked — unlock it to delete`);
    return;
  }
  if (layers.length <= 1) {
    setStatus("At least one layer must remain");
    return;
  }
  pushHistory();
  const index = layers.indexOf(layer);
  layers.splice(index, 1);
  activeLayer = layers[Math.min(index, layers.length - 1)].id;
  renderLayerPanel();
  syncCaptionVisibility();
  syncCanvasLayers();
  setStatus(`${layer.name} deleted`);
}

function undo(): void {
  const entry = undoStack.pop();
  if (!entry) {
    setStatus("Nothing to undo");
    return;
  }
  redoStack.push(snapshot());
  restoreSnapshot(entry);
  setStatus("Undo");
}

function redo(): void {
  const entry = redoStack.pop();
  if (!entry) {
    setStatus("Nothing to redo");
    return;
  }
  undoStack.push(snapshot());
  restoreSnapshot(entry);
  setStatus("Redo");
}

function flattenDocument(): void {
  pushHistory();
  for (const layer of layers) {
    if (layer.id !== "background") layer.visible = false;
  }
  renderLayerPanel();
  syncCaptionVisibility();
  syncCanvasLayers();
  setStatus("Document flattened (mock)");
}

/* --------------------------------------------------------------- shell */

const app = document.querySelector<HTMLDivElement>("#app");
if (!app) throw new Error("#app missing");

const container = new Container({ parent: app });
container.root.innerHTML = `
  <div class="pc-app">
    <header class="pc-menubar">
      <div class="pc-brand" title="Photocraft">${icon("logo", 18)}</div>
      <nav class="pc-menus" id="menubar" aria-label="Main menu"></nav>
      <div class="pc-doc">
        <span class="pc-doc-dot" title="Unsaved changes"></span>
        <span class="pc-doc-name">great-wave.jpg</span>
        <span class="pc-doc-meta">${ART_WIDTH} × ${ART_HEIGHT} px</span>
      </div>
      <div class="pc-top-right">
        <button type="button" class="pc-persona" id="persona-btn" title="Switch persona">
          <span class="pc-persona-name">Essentials</span>
          ${icon("chevron", 12)}
        </button>
        <button type="button" class="pc-icon-btn" id="help-btn" title="About Photocraft">${icon("info", 14)}</button>
      </div>
    </header>

    <div class="pc-main">
      <aside class="pc-tools" id="tools" aria-label="Tools"></aside>

      <section class="pc-stage">
        <div class="pc-docbar">
          <div class="pc-doc-tab active" id="doc-tab">
            <span class="pc-doc-tab-icon">${icon("adjust", 12)}</span>
            <span>great-wave.jpg</span>
            <button type="button" class="pc-doc-tab-close" id="doc-close" title="Close document">${icon("close", 10)}</button>
          </div>
          <button type="button" class="pc-tab-add" id="tab-add" title="New document">${icon("plus", 12)}</button>
          <span class="pc-docbar-spacer"></span>
          <button type="button" class="pc-icon-btn" id="zoom-out" title="Zoom Out">${icon("minus", 13)}</button>
          <button type="button" class="pc-zoom-readout" id="zoom-tab" title="Actual size">30%</button>
          <button type="button" class="pc-icon-btn" id="zoom-in" title="Zoom In">${icon("plus", 13)}</button>
          <button type="button" class="pc-icon-btn" id="zoom-fit" title="Fit to Window">${icon("fit", 13)}</button>
        </div>

        <div class="pc-canvas-wrap" id="canvas-wrap">
          <canvas class="pc-canvas" id="pc-canvas"></canvas>
          <div class="pc-artwork-caption" id="artwork-caption">
            <span class="pc-caption-title">The Great Wave</span>
            <span class="pc-caption-sub">Katsushika Hokusai · c. 1831</span>
          </div>
          <div class="pc-canvas-hud">
            <span id="zoom-hud">30%</span>
            <span class="pc-hud-sep"></span>
            <span>${ART_WIDTH} × ${ART_HEIGHT} px</span>
            <span class="pc-hud-sep"></span>
            <span>RGB</span>
          </div>
        </div>
      </section>

      <aside class="pc-inspector">
        <div class="pc-insp-tabs" id="insp-tabs">
          <button type="button" class="pc-insp-tab active" data-tab="adjustments">Adjustments</button>
          <button type="button" class="pc-insp-tab" data-tab="properties">Properties</button>
          <span class="pc-insp-spacer"></span>
          <button type="button" class="pc-icon-btn" id="insp-menu" title="Panel menu">${icon("dots", 14)}</button>
        </div>

        <div class="pc-insp-body" id="insp-body"></div>

        <section class="pc-layers" aria-label="Layers">
          <div class="pc-panel-tabs" id="layer-tabs">
            <button type="button" class="pc-panel-tab active" data-ptab="layers">Layers</button>
            <button type="button" class="pc-panel-tab" data-ptab="channels">Channels</button>
            <button type="button" class="pc-panel-tab" data-ptab="paths">Paths</button>
            <span class="pc-insp-spacer"></span>
            <button type="button" class="pc-icon-btn" id="layers-menu" title="Layer options">${icon("dots", 14)}</button>
          </div>
          <div class="pc-layer-list" id="layer-list"></div>
          <div class="pc-layer-tools">
            <button type="button" class="pc-icon-btn" data-layer-action="add" title="New Layer">${icon("plus", 13)}</button>
            <button type="button" class="pc-icon-btn" data-layer-action="group" title="New Group">${icon("group", 13)}</button>
            <button type="button" class="pc-icon-btn" data-layer-action="mask" title="Add Mask">${icon("mask", 13)}</button>
            <button type="button" class="pc-icon-btn" data-layer-action="adjustment" title="New Adjustment">${icon("adjust", 13)}</button>
            <span class="pc-insp-spacer"></span>
            <button type="button" class="pc-icon-btn" data-layer-action="delete" title="Delete Layer">${icon("trash", 13)}</button>
          </div>
        </section>
      </aside>
    </div>

    <footer class="pc-status">
      <span class="pc-status-hint" id="status-hint">Ready</span>
      <span class="pc-status-items">
        <span id="zoom-label">30%</span>
        <span class="pc-status-sep"></span>
        <span>RGB Color 8-bit</span>
        <span class="pc-status-sep"></span>
        <span id="size-label">${ART_WIDTH} × ${ART_HEIGHT} px</span>
        <span class="pc-status-sep"></span>
        <span id="layers-label">${layers.length} layers</span>
        <span class="pc-status-sep"></span>
        <span class="pc-status-file" id="file-label">great-wave.jpg — open</span>
        <span class="pc-status-app">Photocraft 2.1</span>
      </span>
    </footer>
  </div>
`;

/* --------------------------------------------------------------- rendering */

const toolsEl = q<HTMLElement>("#tools");
const menubarEl = q<HTMLElement>("#menubar");
const layerListEl = q<HTMLElement>("#layer-list");
const inspectorBodyEl = q<HTMLElement>("#insp-body");
const canvasWrap = q<HTMLElement>("#canvas-wrap");

function renderTools(): void {
  toolsEl.innerHTML = "";
  let lastGroup = -1;
  for (const tool of TOOLS) {
    if (lastGroup !== -1 && tool.group !== lastGroup) {
      const separator = document.createElement("div");
      separator.className = "pc-tools-sep";
      toolsEl.appendChild(separator);
    }
    lastGroup = tool.group;
    const button = document.createElement("button");
    button.type = "button";
    button.className = `pc-tool${tool.id === activeTool ? " active" : ""}`;
    button.dataset.tool = tool.id;
    button.title = `${tool.name} (${tool.key})`;
    button.setAttribute("aria-label", tool.name);
    button.setAttribute("aria-pressed", String(tool.id === activeTool));
    button.innerHTML = icon(tool.icon, 16);
    button.addEventListener("click", () => selectTool(tool.id));
    button.addEventListener("mouseenter", () => scheduleTooltip(button, tool));
    button.addEventListener("mouseleave", hideTooltip);
    toolsEl.appendChild(button);
  }
}

function selectTool(id: string): void {
  const tool = TOOL_BY_ID.get(id);
  if (!tool) return;
  activeTool = id;
  for (const button of toolsEl.querySelectorAll<HTMLElement>(".pc-tool")) {
    const isActive = button.dataset.tool === id;
    button.classList.toggle("active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  }
  canvasView.setTool(id);
  setStatus(`${tool.name} selected`);
  hideTooltip();
}

/* tooltip */

const tooltip = document.createElement("div");
tooltip.className = "pc-tooltip";
tooltip.hidden = true;
document.body.appendChild(tooltip);
let tooltipTimer = 0;

function scheduleTooltip(button: HTMLElement, tool: Tool): void {
  hideTooltip();
  tooltipTimer = window.setTimeout(() => {
    const rect = button.getBoundingClientRect();
    tooltip.innerHTML = `<span>${tool.name}</span><kbd>${tool.key}</kbd>`;
    tooltip.style.left = `${rect.right + 8}px`;
    tooltip.style.top = `${Math.round(rect.top + rect.height / 2 - 11)}px`;
    tooltip.hidden = false;
  }, 260);
}

function hideTooltip(): void {
  if (tooltipTimer) window.clearTimeout(tooltipTimer);
  tooltip.hidden = true;
}

/* layers panel */

function layerRow(layer: Layer): string {
  return `
    <div class="pc-layer-row${layer.id === activeLayer ? " selected" : ""}${layer.visible ? "" : " is-hidden"}" data-layer="${layer.id}">
      <button type="button" class="pc-layer-eye" data-eye="${layer.id}" aria-pressed="${layer.visible}" title="Toggle visibility">
        ${icon(layer.visible ? "eye" : "eyeOff", 13)}
      </button>
      <span class="pc-layer-lock">${layer.locked ? icon("lock", 11) : ""}</span>
      <span class="pc-layer-thumb" style="background-image:url(${layer.thumb})"></span>
      <span class="pc-layer-name">${layer.name}<small>${kindLabel(layer)} · ${layer.opacity}%</small></span>
      <span class="pc-layer-flag">${layer.kind === "adjustment" ? "fx" : ""}</span>
    </div>
  `;
}

function channelRow(row: ChannelRow): string {
  return `
    <div class="pc-channel-row${row.visible ? "" : " is-hidden"}" data-channel-row="${row.id}">
      <button type="button" class="pc-layer-eye" data-channel-eye="${row.id}" aria-pressed="${row.visible}" title="Toggle channel visibility">
        ${icon(row.visible ? "eye" : "eyeOff", 13)}
      </button>
      <span class="pc-channel-swatch" style="background:${row.color}"></span>
      <span class="pc-channel-name">${row.name}</span>
      <span class="pc-channel-meta">${row.id === "composite" ? "RGB" : "8-bit"}</span>
    </div>
  `;
}

function pathRow(row: PathRow): string {
  return `
    <div class="pc-path-row" data-path="${row.id}">
      <span class="pc-path-icon">${icon("paths", 13)}</span>
      <span class="pc-path-name">${row.name}</span>
      <span class="pc-path-meta">${row.kind}</span>
    </div>
  `;
}

function renderLayerPanel(): void {
  for (const tab of document.querySelectorAll<HTMLElement>(".pc-panel-tab")) {
    tab.classList.toggle("active", tab.dataset.ptab === layerTab);
  }

  if (layerTab === "layers") {
    layerListEl.innerHTML = layers.map(layerRow).join("");
    for (const row of layerListEl.querySelectorAll<HTMLElement>(".pc-layer-row")) {
      row.addEventListener("click", () => selectLayer(row.dataset.layer ?? ""));
      row.addEventListener("contextmenu", (event) => {
        event.preventDefault();
        selectLayer(row.dataset.layer ?? "");
        openMenuAt(event.clientX, event.clientY, [
          { label: "New Layer", action: addLayer },
          { label: "Duplicate Layer", action: duplicateLayer },
          { label: "Delete Layer", action: deleteLayer },
          { separator: true },
          { label: "Add Mask", action: () => setStatus("Layer mask added (mock)") },
          { label: "Merge Visible", action: () => setStatus("Merge Visible (mock)") },
        ]);
      });
    }
    for (const eye of layerListEl.querySelectorAll<HTMLElement>("[data-eye]")) {
      eye.addEventListener("click", (event) => {
        event.stopPropagation();
        toggleLayerVisibility(eye.dataset.eye ?? "");
      });
    }
  } else if (layerTab === "channels") {
    layerListEl.innerHTML = channels.map(channelRow).join("");
    for (const eye of layerListEl.querySelectorAll<HTMLElement>("[data-channel-eye]")) {
      eye.addEventListener("click", (event) => {
        event.stopPropagation();
        const row = channels.find((channel) => channel.id === eye.dataset.channelEye);
        if (!row) return;
        row.visible = !row.visible;
        renderLayerPanel();
        setStatus(`${row.name} channel ${row.visible ? "visible" : "hidden"}`);
      });
    }
  } else {
    layerListEl.innerHTML = paths.map(pathRow).join("");
    for (const row of layerListEl.querySelectorAll<HTMLElement>(".pc-path-row")) {
      row.addEventListener("click", () => {
        const path = paths.find((item) => item.id === row.dataset.path);
        if (path) setStatus(`Path "${path.name}" selected`);
      });
    }
  }
  updateLayerLabels();
}

/* inspector */

const LEVELS = { black: 0, gamma: 1, white: 255 };

/** 默认影调曲线（与原本的 CurvesPanel 初始点一致） */
const DEFAULT_CURVE: CurvePoint[] = [
  { x: 0, y: 0 },
  { x: 0.25, y: 0.21 },
  { x: 0.58, y: 0.71 },
  { x: 1, y: 1 }
];

/** 曲线预设：与旧 CurvesPanel 的选项保持一致 */
const CURVE_PRESETS: Record<string, CurvePoint[]> = {
  default: DEFAULT_CURVE,
  medium: [
    { x: 0, y: 0 },
    { x: 0.25, y: 0.2 },
    { x: 0.5, y: 0.52 },
    { x: 0.75, y: 0.82 },
    { x: 1, y: 1 }
  ],
  strong: [
    { x: 0, y: 0 },
    { x: 0.22, y: 0.14 },
    { x: 0.5, y: 0.5 },
    { x: 0.78, y: 0.9 },
    { x: 1, y: 1 }
  ],
  lift: [
    { x: 0, y: 0.09 },
    { x: 0.3, y: 0.32 },
    { x: 0.7, y: 0.78 },
    { x: 1, y: 1 }
  ],
  linear: [
    { x: 0, y: 0 },
    { x: 1, y: 1 }
  ]
};

const CURVE_PRESET_OPTIONS = [
  { value: "default", label: "Default" },
  { value: "medium", label: "Medium Contrast" },
  { value: "strong", label: "Strong Contrast" },
  { value: "lift", label: "Lift Shadows" },
  { value: "linear", label: "Linear" }
];

/** 色板条：与旧 properties 面板的示意图一致 */
const SWATCHES = ["#0b2b45", "#17536f", "#2f8ba1", "#8fd0d4", "#f0e6d2"];

/** 面板重建后要还原的滚动位置与折叠状态，否则切换标签页就跳回顶部。 */
let inspectorScrollTop = 0;
const collapsedSections = new Set<string>();
let curveChannel = "Master";
let levelMode: "RGB" | "Luminosity" = "RGB";
let curves: CurveEditor | null = null;
let curvesPoints: CurvePoint[] | null = null;

/** 64 桶示意直方图，用作曲线背景 */
function buildCurveHistogram(): number[] {
  const bins: number[] = [];
  for (let index = 0; index < 64; index += 1) {
    const shadows = 0.78 * Math.exp(-((index - 17) ** 2) / 88);
    const mids = 0.52 * Math.exp(-((index - 40) ** 2) / 70);
    const highlights = 0.34 * Math.exp(-((index - 53) ** 2) / 46);
    bins.push(Math.min(1, Math.max(0.03, shadows + mids + highlights + 0.05 + 0.03 * Math.sin(index * 0.8))));
  }
  return bins;
}

/**
 * 右侧属性面板：标签页仍是应用自己的 DOM（`#insp-tabs`），
 * 分区与字段交给 `PropertyPanel`（schema 驱动），行布局与控件由面板统一渲染。
 */
function renderInspector(): void {
  for (const tab of document.querySelectorAll<HTMLElement>(".pc-insp-tab")) {
    tab.classList.toggle("active", tab.dataset.tab === inspectorTab);
  }

  const previousPanel = inspectorBodyEl.querySelector<HTMLElement>(".lg-property-panel");
  if (previousPanel) inspectorScrollTop = previousPanel.scrollTop;
  inspectorBodyEl.textContent = "";

  const sections = inspectorTab === "adjustments" ? adjustmentSections() : propertySections();
  const panel = new PropertyPanel({
    className: "pc-insp-panel",
    sections: sections.map((section) => ({
      ...section,
      collapsed: collapsedSections.has(section.id ?? section.title)
    })),
    onSectionToggle: (id, isCollapsed) => {
      if (isCollapsed) collapsedSections.add(id);
      else collapsedSections.delete(id);
    }
  });

  inspectorBodyEl.appendChild(panel.root);
  panel.root.addEventListener(
    "scroll",
    () => (inspectorScrollTop = panel.root.scrollTop),
    { passive: true }
  );
  // 面板刚挂载时还没完成布局，直接赋值会被夹到 0；等布局稳定后再恢复。
  const restoreScroll = () => (panel.root.scrollTop = inspectorScrollTop);
  restoreScroll();
  if (inspectorScrollTop > 0) {
    requestAnimationFrame(restoreScroll);
    requestAnimationFrame(() => requestAnimationFrame(restoreScroll));
  }
}

/* ------------------------------------------------------------------ 字段工厂 */

function field(
  key: string,
  label: string,
  type: PropertyFieldSchema["type"],
  value: unknown,
  extra: Partial<PropertyFieldSchema> = {}
): PropertyFieldSchema {
  return { key, label, type, value, ...extra };
}

function readonlyField(key: string, label: string, value: string): PropertyFieldSchema {
  return field(key, label, "readonly", value);
}

/** 自定义控件（曲线编辑器、分段按钮、色板条、状态徽标…）；整行控件标签留空。 */
function customField(key: string, render: () => HTMLElement, label = ""): PropertyFieldSchema {
  // 外面再包一层：PropertyPanel 会给自定义元素加 `__custom`（flex 行），
  // 包一层后编辑器 / 芯片行等控件能保留各自的 display。
  return {
    key,
    label,
    type: "custom",
    render: () => {
      const wrapper = document.createElement("div");
      wrapper.className = "pc-insp-widget";
      wrapper.appendChild(render());
      return wrapper;
    }
  };
}

/* ------------------------------------------------------------------ 自定义控件 */

function curveChannelChips(): HTMLElement {
  const row = document.createElement("div");
  row.className = "pc-chip-row";
  for (const channel of ["Master", "Red", "Green", "Blue"]) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `pc-chip${channel === curveChannel ? " active" : ""}`;
    button.dataset.channel = channel;
    button.textContent = channel;
    button.addEventListener("click", () => {
      curveChannel = channel;
      for (const chip of row.querySelectorAll<HTMLElement>(".pc-chip")) {
        chip.classList.toggle("active", chip === button);
      }
      setStatus(`Curves channel: ${channel}`);
    });
    row.appendChild(button);
  }
  return row;
}

function levelModeRow(): HTMLElement {
  const row = document.createElement("div");
  row.className = "pc-mode-row";
  for (const mode of ["RGB", "Luminosity"] as const) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `pc-mode${mode === levelMode ? " active" : ""}`;
    button.dataset.levelMode = mode;
    button.textContent = mode;
    button.addEventListener("click", () => {
      levelMode = mode;
      for (const item of row.querySelectorAll<HTMLElement>(".pc-mode")) {
        item.classList.toggle("active", item === button);
      }
      setStatus(`Levels mode: ${mode}`);
    });
    row.appendChild(button);
  }
  return row;
}

function curveEditorWidget(): HTMLElement {
  const wrap = document.createElement("div");
  wrap.className = "pc-curves";

  const slot = document.createElement("div");
  slot.className = "pc-curves-slot";
  const readout = document.createElement("span");
  readout.id = "curves-readout";
  readout.className = "pc-readout";
  readout.textContent = "In 0 · Out 0";

  const editor = new CurveEditor({
    points: curvesPoints ?? DEFAULT_CURVE,
    histogram: buildCurveHistogram(),
    height: 132,
    label: "Tone curve",
    onChange: (state) => {
      curvesPoints = state.points.map((point) => ({ ...point }));
      const active = state.points[state.activeIndex] ?? state.points[0];
      readout.textContent = `In ${Math.round(active.x * 255)} · Out ${Math.round(active.y * 255)}`;
    }
  });
  // e2e 与外部脚本通过 #curves-canvas[data-points] 观察曲线点数
  editor.root.id = "curves-canvas";
  editor.root.classList.add("pc-curves-canvas");
  editor.appendTo(slot);
  curves = editor;

  const reset = document.createElement("button");
  reset.type = "button";
  reset.id = "curves-reset";
  reset.className = "pc-link";
  reset.textContent = "Reset";
  reset.addEventListener("click", () => {
    editor.setPoints([
      { x: 0, y: 0 },
      { x: 1, y: 1 }
    ]);
    setStatus("Curves reset");
  });

  const foot = document.createElement("div");
  foot.className = "pc-curves-foot";
  foot.append(readout, reset);

  wrap.append(slot, foot);
  return wrap;
}

function colourSwatchStrip(): HTMLElement {
  const strip = document.createElement("div");
  strip.className = "pc-swatch-strip";
  for (const colour of SWATCHES) {
    const swatch = document.createElement("span");
    swatch.style.background = colour;
    strip.appendChild(swatch);
  }
  return strip;
}

function openStatusBadge(): HTMLElement {
  const badge = document.createElement("span");
  badge.className = "pc-ok";
  badge.textContent = "Open";
  return badge;
}

/* ------------------------------------------------------------------ 标签页 schema */

function adjustmentSections(): PropertySectionSchema[] {
  return [
    {
      id: "curves",
      title: "Curves",
      fields: [
        field("curvePreset", "Preset", "select", "default", {
          options: CURVE_PRESET_OPTIONS,
          onChange: (value) => {
            const key = String(value);
            const points = CURVE_PRESETS[key] ?? CURVE_PRESETS.default;
            curves?.setPoints(points.map((point) => ({ ...point })));
            curvesPoints = points.map((point) => ({ ...point }));
            setStatus(`Curve preset: ${CURVE_PRESET_OPTIONS.find((option) => option.value === key)?.label ?? key}`);
          }
        }),
        customField("curveChannels", curveChannelChips),
        customField("curveEditor", curveEditorWidget)
      ]
    },
    {
      id: "levels",
      title: "Levels",
      fields: [
        field("levelBlack", "Black", "slider", LEVELS.black, {
          min: 0,
          max: 254,
          step: 1,
          onChange: (value) => setStatus(`Levels — black: ${value}`)
        }),
        field("levelGamma", "Gamma", "slider", LEVELS.gamma, {
          min: 0.1,
          max: 3,
          step: 0.01,
          precision: 2,
          onChange: (value) => setStatus(`Levels — gamma: ${Number(value).toFixed(2)}`)
        }),
        field("levelWhite", "White", "slider", LEVELS.white, {
          min: 1,
          max: 255,
          step: 1,
          onChange: (value) => setStatus(`Levels — white: ${value}`)
        }),
        customField("levelMode", levelModeRow)
      ]
    },
    {
      id: "white-balance",
      title: "White Balance",
      fields: [
        field("wbTemperature", "Temperature", "slider", 0, {
          min: -100,
          max: 100,
          step: 1,
          onChange: (value) => setStatus(`White Balance — temperature: ${value}`)
        }),
        field("wbTint", "Tint", "slider", 0, {
          min: -100,
          max: 100,
          step: 1,
          onChange: (value) => setStatus(`White Balance — tint: ${value}`)
        })
      ]
    }
  ];
}

function propertySections(): PropertySectionSchema[] {
  return [
    {
      id: "document",
      title: "Document",
      fields: [
        readonlyField("docName", "Name", "great-wave.jpg"),
        readonlyField("docFormat", "Format", "JPEG · 8-bit"),
        readonlyField("docDimensions", "Dimensions", `${ART_WIDTH} × ${ART_HEIGHT} px`),
        readonlyField("docResolution", "Resolution", "300 dpi"),
        readonlyField("docProfile", "Colour profile", "sRGB IEC61966-2.1"),
        readonlyField("docSize", "File size", "4.28 MB"),
        customField("docStatus", openStatusBadge, "Status")
      ]
    },
    {
      id: "colour",
      title: "Colour",
      fields: [
        readonlyField("colourSpace", "Colour space", "RGB / 8-bit"),
        readonlyField("colourIntent", "Rendering intent", "Perceptual"),
        readonlyField("colourBlack", "Black point", "0"),
        readonlyField("colourWhite", "White point", "255"),
        customField("colourSwatches", colourSwatchStrip)
      ]
    },
    {
      id: "document-setup",
      title: "Document Setup",
      fields: [
        field("docWidth", "Width", "number", ART_WIDTH, { unit: "px", disabled: true }),
        field("docHeight", "Height", "number", ART_HEIGHT, { unit: "px", disabled: true }),
        field("docDpi", "DPI", "number", 300, {
          unit: "dpi",
          min: 1,
          max: 9600,
          onCommit: (value) => setStatus(`Resolution set to ${value} dpi (mock)`)
        }),
        field("docBackground", "Background", "select", "White", {
          options: [
            { value: "White", label: "White" },
            { value: "Transparent", label: "Transparent" }
          ],
          onChange: (value) => setStatus(`Background: ${value}`)
        })
      ]
    },
    {
      id: "metadata",
      title: "Metadata",
      fields: [
        readonlyField("metaTitle", "Title", "The Great Wave"),
        readonlyField("metaCreator", "Creator", "Katsushika Hokusai"),
        readonlyField("metaDate", "Date", "c. 1831"),
        readonlyField("metaKeywords", "Keywords", "ukiyo-e, seascape, wave")
      ]
    }
  ];
}

/* --------------------------------------------------------------- canvas */

const canvasEl = q<HTMLCanvasElement>("#pc-canvas");
const canvasView = new CanvasView(canvasWrap, canvasEl, {
  art,
  effects,
  getTool: () => activeTool,
  isSpaceDown: () => spaceDown,
  onZoom: (percent) => updateZoomLabels(percent),
  onArtRect: (rect) => positionCaption(rect),
  onContextMenu: (x, y) => openCanvasMenu(x, y),
  onStatus: (text) => setStatus(text, 1600),
});

function positionCaption(rect: ArtRect): void {
  const caption = document.querySelector<HTMLElement>("#artwork-caption");
  if (!caption) return;
  let top = rect.top + rect.height + 10;
  if (top > canvasWrap.clientHeight - 46) top = rect.top + rect.height - 46;
  const left = Math.max(8, Math.min(canvasWrap.clientWidth - 300, rect.left + 2));
  caption.style.left = `${Math.round(left)}px`;
  caption.style.top = `${Math.round(top)}px`;
}

function openCanvasMenu(x: number, y: number): void {
  openMenuAt(x, y, [
    { label: "Fit to Window", shortcut: "Ctrl 0", action: () => viewFit() },
    { label: "Actual Size (100%)", shortcut: "Ctrl 1", action: () => viewActual() },
    { label: "Zoom In", shortcut: "Ctrl +", action: () => canvasView.zoomIn() },
    { label: "Zoom Out", shortcut: "Ctrl -", action: () => canvasView.zoomOut() },
    { separator: true },
    { label: "Deselect", action: () => canvasView.clearSelection() },
    { label: "Rotate 90° CW", action: () => rotateDocument(90) },
    { label: "Flip Horizontal", action: () => flipDocument() },
    { separator: true },
    { label: "Copy Merged", action: () => setStatus("Copy Merged (mock)") },
    { label: "Paste", action: () => setStatus("Paste is not available in this mock") },
  ]);
}

function viewFit(): void {
  canvasView.fit();
  setStatus("Fit to window");
}

function viewActual(): void {
  canvasView.actualSize();
  setStatus("Zoom 100%");
}

function rotateDocument(step: number): void {
  canvasView.rotate(step);
  setStatus(`Rotated ${step > 0 ? "90° clockwise" : "90° counter-clockwise"}`);
}

function flipDocument(): void {
  canvasView.flip();
  setStatus("Flipped horizontally");
}

/* --------------------------------------------------------------- menus */

function toggleTools(): void {
  const app = q<HTMLElement>(".pc-app");
  const hidden = app.classList.toggle("tools-hidden");
  setStatus(hidden ? "Tools panel hidden" : "Tools panel shown");
}

function toggleInspector(): void {
  const app = q<HTMLElement>(".pc-app");
  const hidden = app.classList.toggle("inspector-hidden");
  setStatus(hidden ? "Inspector hidden" : "Inspector shown");
}

function switchInspectorTab(tab: "adjustments" | "properties"): void {
  inspectorTab = tab;
  renderInspector();
  setStatus(tab === "adjustments" ? "Adjustments panel" : "Properties panel");
}

function switchLayerTab(tab: "layers" | "channels" | "paths"): void {
  layerTab = tab;
  renderLayerPanel();
  setStatus(`${tab.charAt(0).toUpperCase()}${tab.slice(1)} panel`);
}

function toggleCaptionLayer(): void {
  const layer = findLayer("caption");
  if (!layer) return;
  toggleLayerVisibility(layer.id);
}

function aboutPhotocraft(): void {
  setStatus("Photocraft 2.1 — Affinity Photo-style mock built with LiteGUI components", 5000);
}

function buildMenus(): MenuSpec[] {
  return [
    {
      label: "File",
      items: () => [
        { label: "New…", shortcut: "Ctrl N", action: () => setStatus("New document created (mock)") },
        { label: "Open…", shortcut: "Ctrl O", action: () => setStatus("Open File dialog is not implemented in this mock") },
        { label: "Open Recent", action: () => setStatus("No recent documents") },
        { label: "Place…", action: () => setStatus("Place image is not available in this mock") },
        { separator: true },
        { label: "Save", shortcut: "Ctrl S", action: () => setStatus("great-wave.jpg saved (mock)") },
        { label: "Save As…", shortcut: "Shift Ctrl S", action: () => setStatus("Save As is not implemented in this mock") },
        { label: "Export…", shortcut: "Ctrl Alt S", action: () => setStatus("Export Persona is not available in this mock") },
        { separator: true },
        { label: "Document Setup…", action: () => setStatus(`Document Setup — ${ART_WIDTH} × ${ART_HEIGHT} px · 300 dpi · sRGB`) },
        { label: "Print…", shortcut: "Ctrl P", action: () => setStatus("Print is not available in this mock") },
        { separator: true },
        { label: "Close", shortcut: "Ctrl W", action: () => setStatus("great-wave.jpg stays open in this demo") },
      ],
    },
    {
      label: "Edit",
      items: () => [
        { label: "Undo", shortcut: "Ctrl Z", action: undo },
        { label: "Redo", shortcut: "Shift Ctrl Z", action: redo },
        { separator: true },
        { label: "Cut", shortcut: "Ctrl X", action: () => setStatus("Cut (mock)") },
        { label: "Copy", shortcut: "Ctrl C", action: () => setStatus("Copy (mock)") },
        { label: "Paste", shortcut: "Ctrl V", action: () => setStatus("Paste is not available in this mock") },
        { separator: true },
        { label: "Select All", shortcut: "Ctrl A", action: () => setStatus("Select All (mock)") },
        { label: "Deselect", shortcut: "Ctrl D", action: () => { canvasView.clearSelection(); setStatus("Deselected"); } },
        { separator: true },
        { label: "Preferences…", action: () => setStatus("Preferences is not implemented in this mock") },
      ],
    },
    {
      label: "Image",
      items: () => [
        { label: "Resize Document…", action: () => setStatus("Resize Document — locked in this mock") },
        { label: "Canvas Size…", action: () => setStatus("Canvas Size — locked in this mock") },
        { label: "Crop to Selection", action: () => setStatus("Crop to Selection (mock)") },
        { separator: true },
        { label: "Rotate 90° CW", action: () => rotateDocument(90) },
        { label: "Rotate 90° CCW", action: () => rotateDocument(-90) },
        { label: "Flip Horizontal", action: () => flipDocument() },
        { separator: true },
        { label: "Flatten Document", action: flattenDocument },
        { label: "Trim Transparent Edges", action: () => setStatus("Trim performed (mock)") },
      ],
    },
    {
      label: "Layer",
      items: () => [
        { label: "New Layer", shortcut: "Shift Ctrl N", action: addLayer },
        { label: "New Group", action: () => setStatus("New Group created (mock)") },
        { label: "Duplicate Layer", shortcut: "Ctrl J", action: duplicateLayer },
        { label: "Delete Layer", action: deleteLayer },
        { separator: true },
        { label: "Add Mask", action: () => setStatus("Layer mask added (mock)") },
        { label: "Merge Down", action: () => setStatus("Merge Down (mock)") },
        { label: "Merge Visible", shortcut: "Shift Ctrl E", action: () => setStatus("Merge Visible (mock)") },
        { separator: true },
        { label: "New Curves Adjustment", action: () => { switchInspectorTab("adjustments"); setStatus("Curves adjustment selected"); } },
      ],
    },
    {
      label: "Type",
      items: () => [
        { label: "Fonts…", action: () => setStatus("Typography is not implemented in this mock") },
        { label: "Insert Character", action: () => setStatus("Glyph browser is not implemented in this mock") },
        { label: "Insert Placeholder Text", action: () => setStatus("Placeholder text inserted (mock)") },
        { separator: true },
        { label: "Text Styles…", action: () => setStatus("Text Styles is not implemented in this mock") },
      ],
    },
    {
      label: "Select",
      items: () => [
        { label: "Select All", shortcut: "Ctrl A", action: () => setStatus("Select All (mock)") },
        { label: "Deselect", shortcut: "Ctrl D", action: () => { canvasView.clearSelection(); setStatus("Deselected"); } },
        { label: "Invert Selection", shortcut: "Shift Ctrl I", action: () => setStatus("Inverted selection (mock)") },
        { separator: true },
        { label: "Grow", action: () => setStatus("Grow selection (mock)") },
        { label: "Shrink", action: () => setStatus("Shrink selection (mock)") },
        { label: "Feather…", action: () => setStatus("Feather (mock)") },
        { separator: true },
        { label: "Refine Edges…", action: () => setStatus("Refine Edges is not implemented in this mock") },
      ],
    },
    {
      label: "Filter",
      items: () => [
        { label: "Gaussian Blur…", action: () => setStatus("Gaussian Blur is not applied in this mock") },
        { label: "Sharpen…", action: () => setStatus("Sharpen is not applied in this mock") },
        { label: "Add Noise…", action: () => setStatus("Noise filter is not applied in this mock") },
        { label: "Distort…", action: () => setStatus("Distort filter is not applied in this mock") },
        { separator: true },
        { label: "Liquify…", action: () => setStatus("Liquify Persona is not available in this mock") },
        { label: "Develop…", action: () => setStatus("Develop Persona is not available in this mock") },
      ],
    },
    {
      label: "View",
      items: () => [
        { label: "Fit to Window", shortcut: "Ctrl 0", action: viewFit },
        { label: "Actual Size (100%)", shortcut: "Ctrl 1", action: viewActual },
        { label: "Zoom In", shortcut: "Ctrl +", action: () => { canvasView.zoomIn(); setStatus("Zoom in"); } },
        { label: "Zoom Out", shortcut: "Ctrl -", action: () => { canvasView.zoomOut(); setStatus("Zoom out"); } },
        { separator: true },
        { label: "Show Rulers", checked: showRulers, action: () => { showRulers = !showRulers; setStatus(showRulers ? "Rulers shown" : "Rulers hidden"); } },
        { label: "Show Caption", checked: findLayer("caption")?.visible ?? false, action: toggleCaptionLayer },
        { separator: true },
        { label: "Enter Full Screen", action: () => setStatus("Full screen is not available in this mock") },
      ],
    },
    {
      label: "Window",
      items: () => [
        { label: "Toggle Tools", shortcut: "Tab", action: toggleTools },
        { label: "Toggle Inspector", shortcut: "Ctrl Tab", action: toggleInspector },
        { label: "Reset Panels", action: () => { q<HTMLElement>(".pc-app").classList.remove("tools-hidden", "inspector-hidden"); setStatus("Panels reset"); } },
        { separator: true },
        { label: "Adjustments", checked: inspectorTab === "adjustments", action: () => switchInspectorTab("adjustments") },
        { label: "Properties", checked: inspectorTab === "properties", action: () => switchInspectorTab("properties") },
        { separator: true },
        { label: "Layers", checked: layerTab === "layers", action: () => switchLayerTab("layers") },
        { label: "Channels", checked: layerTab === "channels", action: () => switchLayerTab("channels") },
        { label: "Paths", checked: layerTab === "paths", action: () => switchLayerTab("paths") },
      ],
    },
    {
      label: "Help",
      items: () => [
        { label: "Help Topics", action: () => setStatus("Help topics are not implemented in this mock") },
        { label: "Keyboard Shortcuts", action: () => setStatus("Tools: V M L W C I B E S J G T U Z H · Ctrl 0 fit · Space pan") },
        { label: "Report an Issue", action: () => setStatus("Report an Issue (mock)") },
        { separator: true },
        { label: "About Photocraft", action: aboutPhotocraft },
      ],
    },
  ];
}

function renderMenubar(): void {
  const bar = new MenuBar({
    className: "pc-menubar-nav",
    itemClassName: "pc-menu-btn",
    menuOptions: { className: "pc-popup-menu", minWidth: 208, placement: "bottom-start" },
    menus: buildMenus().map(spec => ({
      id: spec.label,
      label: spec.label,
      items: () => toPopupItems(spec.items())
    }))
  });
  menubarEl.replaceChildren(bar.root);
}

/* --------------------------------------------------------------- chrome events */

renderTools();
renderMenubar();
renderInspector();
renderLayerPanel();
syncCaptionVisibility();
setStatus(defaultHint());

for (const tab of document.querySelectorAll<HTMLElement>(".pc-insp-tab")) {
  tab.addEventListener("click", () => switchInspectorTab(tab.dataset.tab === "properties" ? "properties" : "adjustments"));
}

for (const tab of document.querySelectorAll<HTMLElement>(".pc-panel-tab")) {
  tab.addEventListener("click", () => {
    const value = tab.dataset.ptab;
    switchLayerTab(value === "channels" ? "channels" : value === "paths" ? "paths" : "layers");
  });
}

for (const button of document.querySelectorAll<HTMLElement>("[data-layer-action]")) {
  button.addEventListener("click", () => {
    const action = button.dataset.layerAction;
    if (action === "add") addLayer();
    else if (action === "group") setStatus("New Group created (mock)");
    else if (action === "mask") setStatus("Layer mask added (mock)");
    else if (action === "adjustment") {
      switchInspectorTab("adjustments");
      setStatus("New Curves adjustment selected");
    } else if (action === "delete") deleteLayer();
  });
}

q<HTMLElement>("#zoom-in").addEventListener("click", () => { canvasView.zoomIn(); setStatus("Zoom in"); });
q<HTMLElement>("#zoom-out").addEventListener("click", () => { canvasView.zoomOut(); setStatus("Zoom out"); });
q<HTMLElement>("#zoom-fit").addEventListener("click", viewFit);
q<HTMLElement>("#zoom-tab").addEventListener("click", viewActual);
q<HTMLElement>("#doc-close").addEventListener("click", () => setStatus("great-wave.jpg stays open in this demo"));
q<HTMLElement>("#tab-add").addEventListener("click", () => setStatus("New document created (mock)"));
q<HTMLElement>("#help-btn").addEventListener("click", aboutPhotocraft);

const personaButton = q<HTMLElement>("#persona-btn");
personaButton.addEventListener("click", () => {
  const personas = ["Essentials", "Photo Persona", "Develop Persona", "Tone Mapping", "Liquify", "Export"];
  openMenuFrom(personaButton, personas.map((name) => ({
    label: name,
    checked: name === persona,
    action: () => {
      persona = name;
      const label = personaButton.querySelector<HTMLElement>(".pc-persona-name");
      if (label) label.textContent = name;
      setStatus(`Persona: ${name}`);
    },
  })));
});

q<HTMLElement>("#insp-menu").addEventListener("click", (event) => {
  const anchor = event.currentTarget as HTMLElement;
  openMenuFrom(anchor, [
    { label: "Expand All", action: () => setStatus("Panels expanded") },
    { label: "Collapse All", action: () => setStatus("Panels collapsed") },
    { separator: true },
    { label: "Reset Studio", action: () => setStatus("Studio layout reset") },
  ]);
});

q<HTMLElement>("#layers-menu").addEventListener("click", (event) => {
  const anchor = event.currentTarget as HTMLElement;
  openMenuFrom(anchor, [
    { label: "New Layer", action: addLayer },
    { label: "Duplicate Layer", action: duplicateLayer },
    { label: "Delete Layer", action: deleteLayer },
    { separator: true },
    { label: "Merge Visible", action: () => setStatus("Merge Visible (mock)") },
  ]);
});

/* --------------------------------------------------------------- keyboard */

const TOOL_KEYS = new Map(TOOLS.map((tool) => [tool.key.toLowerCase(), tool.id]));

window.addEventListener("keydown", (event) => {
  const target = event.target as HTMLElement | null;
  if (target && (target.tagName === "INPUT" || target.tagName === "SELECT" || target.tagName === "TEXTAREA")) return;

  if (event.code === "Space") {
    spaceDown = true;
    canvasView.setTool(activeTool);
    event.preventDefault();
    return;
  }
  if (event.ctrlKey || event.metaKey) {
    if (event.key === "0") { viewFit(); event.preventDefault(); }
    else if (event.key === "1") { viewActual(); event.preventDefault(); }
    else if (event.key === "z") { if (event.shiftKey) redo(); else undo(); event.preventDefault(); }
    else if (event.key === "j") { duplicateLayer(); event.preventDefault(); }
    else return;
    return;
  }
  if (event.key === "Escape") {
    closePopup();
    canvasView.clearSelection();
    hideTooltip();
    setStatus(defaultHint());
    return;
  }
  if (event.key === "+" || event.key === "=") { canvasView.zoomIn(); setStatus("Zoom in"); return; }
  if (event.key === "-" || event.key === "_") { canvasView.zoomOut(); setStatus("Zoom out"); return; }
  if (event.key === "Delete" || event.key === "Backspace") { deleteLayer(); event.preventDefault(); return; }

  const toolId = TOOL_KEYS.get(event.key.toLowerCase());
  if (toolId) {
    selectTool(toolId);
    event.preventDefault();
  }
});

window.addEventListener("keyup", (event) => {
  if (event.code === "Space") {
    spaceDown = false;
    canvasView.setTool(activeTool);
  }
});

window.addEventListener("blur", () => {
  spaceDown = false;
});

window.addEventListener("resize", () => {
  const caption = document.querySelector<HTMLElement>("#artwork-caption");
  if (caption) caption.style.display = "";
});
