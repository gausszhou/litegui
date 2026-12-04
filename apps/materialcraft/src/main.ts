/**
 * MaterialCraft 应用入口：菜单 / 工具栏 / 资源管理器 / 节点库 / 节点图 / 2D + 3D 预览 / 属性面板。
 *
 * 数据流：任意编辑 → 就地修改当前 MaterialGraph → GraphView 或属性面板回调 →
 * 记一次历史快照、调度一次 cook（拖动时 256px，空闲后 512px）→ 把结果推给
 * 节点缩略图、2D 视图、3D 视图与状态栏。整个应用不依赖框架，也不用外部图片。
 */
import "@gausszhou/litegui-components/style.css";
import "./style.css";

import {
  Container, HeaderBar, MenuBar, StatusBar 
} from "@gausszhou/litegui-components";
import { MaterialEngine, textureToDataUrl, type CookResult, type Texture } from "./engine";
import { GraphView, type GraphChangeReason, type GraphTool } from "./graph";
import { icon, NODE_CATEGORY_ICONS } from "./icons";
import {
  CATEGORIES,
  MATERIAL_CHANNELS,
  NODE_DEFS,
  TEMPLATES,
  autoLayout,
  categoryColor,
  categoryLabel,
  cloneGraph,
  createDefaultPackage,
  createGraphFromTemplate,
  createNode,
  nodeById,
  nodeDef,
  outputNode,
  uid,
  type ChannelId,
  type GraphNode,
  type MaterialGraph,
  type MaterialPackage,
  type NodeKind,
  type ParamValue,
  type TemplateId
} from "./project";
import { Preview2D } from "./preview2d";
import { PropertiesPanel } from "./properties";
import { closeMenu, el, escapeHtml, iconButton, openMenu, openModal, q, toast, toPopupItems, type MenuItemSpec } from "./ui";
import {
  MaterialViewer,
  type ViewerEnvironment,
  type ViewerShape,
  type ViewerShading,
  type ViewerTonemap
} from "./viewer";

const APP_VERSION = "0.1.0";
const STORAGE_KEY = "materialcraft.package.v1";
const INTERACTIVE_SIZE = 256;
const FINAL_SIZE = 512;
const THREADS = Math.max(1, navigator.hardwareConcurrency || 4);

type PreviewTarget = { kind: "node"; nodeId: string; portId: string } | { kind: "channel"; channel: ChannelId };

const TOOLBAR_ICON_GROUPS: Array<Array<{ action: string; icon: string; label: string; key?: string }>> = [
  [
    { action: "new-graph", icon: "filePlus", label: "New graph", key: "Ctrl+N" },
    { action: "open", icon: "folderOpen", label: "Open package", key: "Ctrl+O" },
    { action: "save", icon: "save", label: "Save package", key: "Ctrl+S" },
    { action: "undo", icon: "undo", label: "Undo", key: "Ctrl+Z" },
    { action: "redo", icon: "redo", label: "Redo", key: "Ctrl+Shift+Z" },
    { action: "export", icon: "export", label: "Export maps", key: "Ctrl+E" }
  ],
  [
    { action: "tool-select", icon: "select", label: "Selection tool", key: "V" },
    { action: "tool-pan", icon: "pan", label: "Pan tool", key: "H" },
    { action: "tool-zoom", icon: "zoom", label: "Zoom tool", key: "Z" },
    { action: "frame-all", icon: "fit", label: "Frame all", key: "F" },
    { action: "toggle-grid", icon: "grid", label: "Toggle grid", key: "G" }
  ],
  [
    { action: "add-node", icon: "addNode", label: "Add node", key: "Space" },
    { action: "add-comment", icon: "comment", label: "Add comment" },
    { action: "add-reroute", icon: "reroute", label: "Add reroute" },
    { action: "auto-layout", icon: "layout", label: "Auto layout", key: "Ctrl+L" }
  ]
];

const SHAPE_LABELS: Record<ViewerShape, string> = {
  roundedCube: "Rounded cube",
  sphere: "Sphere",
  plane: "Plane",
  cylinder: "Cylinder"
};

const ENVIRONMENT_LABELS: Record<ViewerEnvironment, string> = {
  studio: "Studio",
  sunset: "Sunset",
  night: "Night",
  neutral: "Neutral"
};

const SHADING_LABELS: Record<ViewerShading, string> = {
  lit: "Lit",
  unlit: "Base color",
  normal: "Normal",
  roughness: "Roughness",
  metallic: "Metallic",
  ao: "Ambient occlusion",
  height: "Height"
};

const MOUNT = `<div class="mc-app">
  <header class="mc-menubar-slot" id="mc-menubar"></header>
  <div class="mc-toolbar" id="mc-toolbar"></div>
  <div class="mc-body">
    <aside class="mc-left" id="mc-left">
      <section class="mc-panel mc-explorer">
        <header class="mc-panel__head">
          <span class="mc-panel__title">Explorer</span>
          <span class="mc-spacer"></span>
          <span class="mc-panel__actions" id="mc-explorer-actions"></span>
        </header>
        <div class="mc-explorer__body" id="mc-explorer-tree"></div>
      </section>
      <div class="mc-hsplit" id="mc-left-split" role="separator" aria-orientation="horizontal"></div>
      <section class="mc-panel mc-library">
        <header class="mc-panel__head">
          <span class="mc-panel__title">Library</span>
          <span class="mc-spacer"></span>
          <span class="mc-panel__actions" id="mc-library-actions"></span>
        </header>
        <div class="mc-library__search">
          <label class="mc-search">${icon(
            "search",
            13
          )}<input id="mc-library-search" type="search" placeholder="Search" spellcheck="false" /></label>
          <button class="mc-icon-btn" id="mc-library-view" title="Toggle grid / list">${icon("grid", 14)}</button>
        </div>
        <div class="mc-library__body">
          <nav class="mc-library__cats" id="mc-library-cats"></nav>
          <div class="mc-library__grid" id="mc-library-grid"></div>
        </div>
      </section>
    </aside>
    <div class="mc-vsplit" id="mc-split-left" role="separator" aria-orientation="vertical"></div>
    <main class="mc-center">
      <section class="mc-graph-panel" id="mc-graph-host"></section>
      <div class="mc-hsplit" id="mc-split-preview" role="separator" aria-orientation="horizontal"></div>
      <div class="mc-previews" id="mc-previews">
        <section class="mc-panel mc-view3d">
          <header class="mc-panel__head">
            <span class="mc-panel__title" id="mc-view3d-title">Rounded cube — 3D view</span>
            <span class="mc-spacer"></span>
            <button class="mc-icon-btn" data-action="view3d-menu" title="3D view options">${icon("dots", 14)}</button>
          </header>
          <div class="mc-view3d__tabs" id="mc-view3d-tabs">
            <button type="button" data-menu="scene">Scene</button>
            <button type="button" data-menu="camera">Camera</button>
            <button type="button" data-menu="environment">Environment</button>
            <button type="button" data-menu="display">Display</button>
            <button type="button" data-menu="renderer">Renderer</button>
          </div>
          <div class="mc-view3d__body">
            <canvas id="mc-3d-canvas"></canvas>
            <div class="mc-view3d__time" id="mc-3d-time">Render time: — ms</div>
          </div>
          <footer class="mc-panel__foot mc-view3d__foot">
            <select class="mc-mini-select" id="mc-shape-select" aria-label="Preview shape"></select>
            <span class="mc-spacer"></span>
            <span class="mc-view3d__color" id="mc-3d-color">sRGB / ACES</span>
          </footer>
        </section>
        <div class="mc-vsplit" id="mc-split-views" role="separator" aria-orientation="vertical"></div>
        <div class="mc-view2d-host" id="mc-view2d-host"></div>
      </div>
    </main>
    <div class="mc-vsplit" id="mc-split-right" role="separator" aria-orientation="vertical"></div>
    <div class="mc-props-host" id="mc-props-host"></div>
  </div>
  <footer class="mc-status-slot" id="mc-status"></footer>
</div>`;

class MaterialCraft {
  private pkg: MaterialPackage;
  private graph: MaterialGraph;
  private activeIndex = 0;
  private selectedNodeId: string | null = null;
  private previewTarget: PreviewTarget | null = null;

  private engine = new MaterialEngine();
  private graphView!: GraphView;
  private viewer: MaterialViewer | null = null;
  private preview2d!: Preview2D;
  private properties!: PropertiesPanel;
  private statusBar!: StatusBar;
  private header!: HeaderBar;

  private history: MaterialGraph[] = [];
  private future: MaterialGraph[] = [];
  private baseline: MaterialGraph;
  private dirty = false;

  private tool: GraphTool = "select";
  private gridVisible = true;
  private zoom = 1;
  private libraryCategory: string = "all";
  private libraryView: "grid" | "list" = "grid";
  private libraryQuery = "";
  private shape: ViewerShape = "roundedCube";
  private environment: ViewerEnvironment = "studio";
  private tonemap: ViewerTonemap = "aces";
  private shading: ViewerShading = "lit";
  private textureTiling = 1;
  private previewSize = FINAL_SIZE;
  private lastCook: CookResult | null = null;

  private cookTimer = 0;
  private finalTimer = 0;
  private saveTimer = 0;
  private exporting = false;
  private libraryThumbs = new Map<NodeKind, string>();
  private libraryThumbQueue: NodeKind[] = [];
  private templateThumbs = new Map<TemplateId, string>();
  private fileInput!: HTMLInputElement;
  private palette: HTMLElement | null = null;
  private initialised = false;

  constructor() {
    const loaded = this.loadStoredPackage();
    this.pkg = loaded ?? createDefaultPackage();
    this.graph = this.pkg.graphs[0];
    this.baseline = cloneGraph(this.graph);
  }

  start(): void {
    const container = new Container({ parent: document.querySelector<HTMLElement>("#app")! });
    container.root.innerHTML = MOUNT;
    this.fileInput = el("input", "mc-hidden-input");
    this.fileInput.type = "file";
    this.fileInput.accept = ".json,.mcpack,application/json";
    this.fileInput.addEventListener("change", () => this.openPackageFromFile());
    document.body.appendChild(this.fileInput);

    this.buildMenubar();
    this.buildToolbar();
    this.buildExplorerActions();
    this.buildLibrary();
    this.buildGraph();
    this.buildView3D();
    this.buildPreview2D();
    this.buildProperties();
    this.buildStatusBar();
    this.bindSplitter("mc-split-left", "--mc-left-width", 180, 420, "x");
    this.bindSplitter("mc-split-right", "--mc-right-width", 220, 480, "x", true);
    this.bindSplitter("mc-split-preview", "--mc-preview-height", 160, 640, "y", true);
    this.bindSplitter("mc-split-views", "--mc-view-split", 22, 78, "x", false, true);
    this.bindSplitter("mc-left-split", "--mc-explorer-size", 16, 70, "y", false, true);
    this.bindGlobal();
    this.renderExplorer();
    this.renderLibrary();
    this.properties.render(null, this.graph);
    this.switchGraph(0, false);
    this.queueLibraryThumbs();
    this.initialised = true;
    this.cook(this.previewSize);
  }

  /* ------------------------------------------------------------------ 顶栏与工具栏 */

  private buildMenubar(): void {
    this.header = new HeaderBar({ id: "mc-menubar", className: "mc-topbar", variant: "topbar", height: 28 });
    this.header.appendTo(q("#mc-menubar"));
    const menuDefs: Array<[string, () => MenuItemSpec[]]> = [
      ["File", () => this.fileMenu()],
      ["Edit", () => this.editMenu()],
      ["Tools", () => this.toolsMenu()],
      ["Windows", () => this.windowsMenu()],
      ["Help", () => this.helpMenu()]
    ];
    const menus = new MenuBar({
      className: "mc-menubar-nav",
      itemClassName: "mc-menubar__item",
      menuOptions: { className: "mc-popup-menu", placement: "bottom-start" },
      menus: menuDefs.map(([label, build]) => ({ id: label, label, items: () => toPopupItems(build()) }))
    });
    this.header.left.appendChild(menus.root);

    const brand = el("div", "mc-brand");
    brand.innerHTML = `${icon("logo", 15)}<span>MaterialCraft</span>`;
    this.header.right.appendChild(brand);
  }

  private buildToolbar(): void {
    const host = q<HTMLElement>("#mc-toolbar");
    host.innerHTML = "";
    for (const [groupIndex, group] of TOOLBAR_ICON_GROUPS.entries()) {
      if (groupIndex > 0) host.appendChild(el("div", "mc-toolbar__sep"));
      for (const item of group) {
        const button = iconButton(
          item.icon,
          item.key ? `${item.label} (${item.key})` : item.label,
          { action: item.action },
          16
        );
        button.classList.add("mc-tool");
        host.appendChild(button);
      }
    }
    host.appendChild(el("div", "mc-toolbar__sep"));

    const zoomLabel = el("button", "mc-toolbar__zoom", "100%");
    zoomLabel.type = "button";
    zoomLabel.id = "mc-toolbar-zoom";
    zoomLabel.title = "Reset zoom (0)";
    zoomLabel.addEventListener("click", () => {
      this.graphView.setZoom(1);
      this.updateZoomLabel();
    });
    host.appendChild(zoomLabel);

    const spacer = el("div", "mc-spacer");
    host.appendChild(spacer);

    const parentSize = el("div", "mc-parent-size");
    parentSize.innerHTML = `<span class="mc-parent-size__label">Parent size:</span>`;
    const sizes = [256, 512, 1024, 2048, 4096];
    for (const [dimension, label] of [
      ["width", "x"],
      ["height", "y"]
    ] as Array<["width" | "height", string]>) {
      const select = el("select", "mc-mini-select");
      select.dataset.parentSize = dimension;
      select.title = "Parent graph size in pixels";
      for (const size of sizes) {
        const option = el("option", "", `${size} px`);
        option.value = String(size);
        select.appendChild(option);
      }
      select.addEventListener("change", () => {
        const size = Number(select.value);
        this.graph.width = size;
        this.graph.height = size;
        this.syncParentSizeSelects();
        this.pushHistory();
        this.scheduleCook("final");
        this.properties.render(this.currentNode(), this.graph);
      });
      parentSize.append(select, el("span", "mc-parent-size__x", label));
    }
    const chevron = iconButton("chevronDown", "More graph settings", {}, 12);
    chevron.dataset.action = "graph-settings";
    parentSize.appendChild(chevron);
    host.appendChild(parentSize);

    host.addEventListener("click", event => {
      const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-action]");
      if (!button || !host.contains(button)) return;
      const action = button.dataset.action;
      if (!action) return;
      this.runAction(action);
    });
  }

  private runAction(action: string): void {
    switch (action) {
      case "new-graph":
        this.openNewGraphDialog();
        break;
      case "open":
        this.fileInput.click();
        break;
      case "save":
        this.savePackage();
        break;
      case "undo":
        this.undo();
        break;
      case "redo":
        this.redo();
        break;
      case "export":
        this.openExportDialog();
        break;
      case "tool-select":
        this.setTool("select");
        break;
      case "tool-pan":
        this.setTool("pan");
        break;
      case "tool-zoom":
        this.setTool("zoom");
        break;
      case "frame-all":
        this.graphView.frameAll();
        break;
      case "toggle-grid":
        this.gridVisible = !this.gridVisible;
        this.graphView.setGridVisible(this.gridVisible);
        this.renderToolbarState();
        break;
      case "add-node":
        this.openNodePalette(window.innerWidth / 2 - 160, 160, null);
        break;
      case "add-comment":
        this.addNodeToGraph("comment");
        break;
      case "add-reroute":
        this.addNodeToGraph("reroute");
        break;
      case "auto-layout":
        this.autoLayoutGraph();
        break;
      case "graph-settings":
        this.graphSettingsMenu();
        break;
      case "view3d-menu":
        this.view3DMenu();
        break;
      default:
        break;
    }
  }

  private renderToolbarState(): void {
    for (const button of document.querySelectorAll<HTMLButtonElement>("#mc-toolbar [data-action^='tool-']")) {
      const tool = button.dataset.action?.replace("tool-", "") as GraphTool;
      button.classList.toggle("is-active", tool === this.tool);
    }
    const grid = document.querySelector<HTMLButtonElement>("#mc-toolbar [data-action='toggle-grid']");
    grid?.classList.toggle("is-active", this.gridVisible);
    const undo = document.querySelector<HTMLButtonElement>("#mc-toolbar [data-action='undo']");
    if (undo) undo.disabled = this.history.length === 0;
    const redo = document.querySelector<HTMLButtonElement>("#mc-toolbar [data-action='redo']");
    if (redo) redo.disabled = this.future.length === 0;
    this.syncParentSizeSelects();
  }

  private syncParentSizeSelects(): void {
    for (const select of document.querySelectorAll<HTMLSelectElement>("[data-parent-size]")) {
      select.value = String(select.dataset.parentSize === "height" ? this.graph.height : this.graph.width);
    }
  }

  /* ------------------------------------------------------------------ 菜单 */

  private fileMenu(): MenuItemSpec[] {
    return [
      { label: "New graph…", key: "Ctrl+N", action: () => this.openNewGraphDialog() },
      { label: "Open package…", key: "Ctrl+O", action: () => this.fileInput.click() },
      { label: "Save package", key: "Ctrl+S", action: () => this.savePackage() },
      { separator: true },
      { label: "Export maps…", key: "Ctrl+E", action: () => this.openExportDialog() },
      { label: "Export as PNG (2D view)", action: () => this.exportPreviewPng() },
      { label: "Export material (.mcmat)", action: () => this.exportMaterial() },
      { separator: true },
      {
        label: "Close graph",
        disabled: this.pkg.graphs.length <= 1,
        action: () => this.deleteGraph(this.activeIndex, true)
      }
    ];
  }

  private editMenu(): MenuItemSpec[] {
    const node = this.currentNode();
    return [
      { label: "Undo", key: "Ctrl+Z", disabled: this.history.length === 0, action: () => this.undo() },
      { label: "Redo", key: "Ctrl+Shift+Z", disabled: this.future.length === 0, action: () => this.redo() },
      { separator: true },
      { label: "Duplicate node", key: "Ctrl+D", disabled: !node, action: () => this.graphView.duplicateSelected() },
      { label: "Delete node", key: "Del", disabled: !node, action: () => this.graphView.deleteSelected() },
      { label: "Rename graph…", action: () => this.renameActiveGraph() },
      { separator: true },
      { label: "Auto layout", key: "Ctrl+L", action: () => this.autoLayoutGraph() },
      { label: "New random seed", action: () => this.randomizeSeed() }
    ];
  }

  private toolsMenu(): MenuItemSpec[] {
    return [
      {
        label: "Node search…",
        key: "Space",
        action: () => this.openNodePalette(window.innerWidth / 2 - 160, 160, null)
      },
      { label: "Frame all", key: "F", action: () => this.graphView.frameAll() },
      { label: "Zoom in", key: "+", action: () => this.graphView.zoomBy(1.2) },
      { label: "Zoom out", key: "−", action: () => this.graphView.zoomBy(1 / 1.2) },
      { label: "Reset zoom", key: "0", action: () => this.graphView.setZoom(1) },
      { separator: true },
      {
        label: "Preview resolution: 256 px",
        checked: this.previewSize === 256,
        action: () => this.setPreviewSize(256)
      },
      {
        label: "Preview resolution: 512 px",
        checked: this.previewSize === 512,
        action: () => this.setPreviewSize(512)
      },
      { separator: true },
      { label: "Recompute graph", action: () => this.cook(this.previewSize) }
    ];
  }

  private windowsMenu(): MenuItemSpec[] {
    const left = q<HTMLElement>("#mc-left");
    const props = q<HTMLElement>("#mc-props-host");
    const previews = q<HTMLElement>("#mc-previews");
    return [
      {
        label: "Explorer & Library",
        checked: !left.classList.contains("is-hidden"),
        action: () => left.classList.toggle("is-hidden")
      },
      {
        label: "Properties",
        checked: !props.classList.contains("is-hidden"),
        action: () => props.classList.toggle("is-hidden")
      },
      {
        label: "2D & 3D previews",
        checked: !previews.classList.contains("is-hidden"),
        action: () => previews.classList.toggle("is-hidden")
      },
      { separator: true },
      { label: "Toggle 3D / 2D split", action: () => this.swapPreviewSplit() }
    ];
  }

  private helpMenu(): MenuItemSpec[] {
    return [
      { label: "Keyboard shortcuts", key: "?", action: () => this.openShortcutsDialog() },
      {
        label: "MaterialCraft documentation",
        action: () => window.open("https://craft.wiki/apps/materialcraft/overview/", "_blank")
      },
      { label: "Reference app", action: () => window.open("https://getartcraft.com/apps/materialcraft", "_blank") },
      { separator: true },
      { label: `About MaterialCraft ${APP_VERSION}`, action: () => this.openAboutDialog() }
    ];
  }

  private graphSettingsMenu(): void {
    const anchor = document.querySelector<HTMLElement>("#mc-toolbar .mc-parent-size");
    if (!anchor) return;
    openMenu(
      [
        {
          label: "Parent size: 1024 px",
          checked: this.graph.width === 1024,
          action: () => this.setParentSize(1024)
        },
        { label: "Parent size: 2048 px", checked: this.graph.width === 2048, action: () => this.setParentSize(2048) },
        { label: "Parent size: 512 px", checked: this.graph.width === 512, action: () => this.setParentSize(512) },
        { separator: true },
        {
          label: "Output format: 8 bpc",
          checked: this.graph.outputFormat === "8",
          action: () => this.setOutputFormat("8")
        },
        {
          label: "Output format: 16 bpc",
          checked: this.graph.outputFormat === "16",
          action: () => this.setOutputFormat("16")
        },
        {
          label: "Output format: 32 bpc",
          checked: this.graph.outputFormat === "32",
          action: () => this.setOutputFormat("32")
        }
      ],
      anchor
    );
  }

  private setParentSize(size: number): void {
    this.graph.width = size;
    this.graph.height = size;
    this.syncParentSizeSelects();
    this.pushHistory();
    this.scheduleCook("final");
    this.properties.render(this.currentNode(), this.graph);
  }

  private setOutputFormat(format: MaterialGraph["outputFormat"]): void {
    this.graph.outputFormat = format;
    this.pushHistory();
    this.preview2d.setFormat(format);
    this.scheduleCook("final");
    this.properties.render(this.currentNode(), this.graph);
  }

  /* ------------------------------------------------------------------ 资源管理器 */

  private buildExplorerActions(): void {
    const host = q<HTMLElement>("#mc-explorer-actions");
    host.append(
      iconButton("filePlus", "New graph", { action: "new-graph" }, 14),
      iconButton("plus", "New package template", { action: "new-graph" }, 14),
      iconButton("folder", "Reveal graphs", { action: "reveal" }, 14)
    );
    host.addEventListener("click", event => {
      const action = (event.target as HTMLElement).closest<HTMLElement>("[data-action]")?.dataset.action;
      if (action === "new-graph") this.openNewGraphDialog();
      if (action === "reveal") toast(`${this.pkg.graphs.length} graphs in ${this.pkg.name}`);
    });
  }

  private renderExplorer(): void {
    const tree = q<HTMLElement>("#mc-explorer-tree");
    tree.innerHTML = "";
    const pkgRow = el("button", "mc-tree__row mc-tree__row--package");
    pkgRow.type = "button";
    pkgRow.innerHTML = `<span class="mc-tree__chevron">${icon(
      "chevronDown",
      12
    )}</span><span class="mc-tree__icon">${icon("folder", 14)}</span><span class="mc-tree__name">${escapeHtml(
      this.pkg.name
    )}${this.dirty ? "*" : ""}</span>`;
    pkgRow.addEventListener("contextmenu", event => {
      event.preventDefault();
      openMenu(
        [
          { label: "Save package", action: () => this.savePackage() },
          { label: "Open package…", action: () => this.fileInput.click() },
          { separator: true },
          { label: "Rename package…", action: () => this.renamePackage() }
        ],
        { x: event.clientX, y: event.clientY }
      );
    });
    tree.appendChild(pkgRow);

    const children = el("div", "mc-tree__children");
    this.pkg.graphs.forEach((graph, index) => {
      const row = el("button", `mc-tree__row${index === this.activeIndex ? " is-active" : ""}`);
      row.type = "button";
      row.dataset.graphIndex = String(index);
      row.innerHTML = `<span class="mc-tree__chevron mc-tree__chevron--spacer"></span><span class="mc-tree__icon">${icon(
        "file",
        13
      )}</span><span class="mc-tree__name">${escapeHtml(graph.name)}</span>`;
      row.addEventListener("click", () => this.switchGraph(index));
      row.addEventListener("dblclick", () => this.switchGraph(index));
      row.addEventListener("contextmenu", event => {
        event.preventDefault();
        openMenu(
          [
            { label: "Open", action: () => this.switchGraph(index) },
            { label: "Rename…", action: () => this.renameGraph(index) },
            { label: "Duplicate", action: () => this.duplicateGraph(index) },
            { label: "Export maps…", action: () => this.openExportDialog() },
            { separator: true },
            {
              label: "Delete graph",
              danger: true,
              disabled: this.pkg.graphs.length <= 1,
              action: () => this.deleteGraph(index)
            }
          ],
          { x: event.clientX, y: event.clientY }
        );
      });
      children.appendChild(row);
    });
    tree.appendChild(children);

    const footer = el("div", "mc-tree__footer");
    footer.innerHTML = `<span>${this.pkg.graphs.length} graph${this.pkg.graphs.length === 1 ? "" : "s"}</span><span>${
      this.graph.nodes.length
    } nodes</span>`;
    tree.appendChild(footer);
  }

  private switchGraph(index: number, cook = true): void {
    if (index < 0 || index >= this.pkg.graphs.length) return;
    this.activeIndex = index;
    this.graph = this.pkg.graphs[index];
    this.baseline = cloneGraph(this.graph);
    this.history = [];
    this.future = [];
    const out = outputNode(this.graph);
    const baseLink = out ? this.graph.links.find(link => link.to === out.id && link.toPort === "basecolor") : undefined;
    const baseSource = baseLink ? nodeById(this.graph, baseLink.from) : undefined;
    const generator = this.graph.nodes.find(node => nodeDef(node.kind).category === "generators");
    this.selectedNodeId = (generator ?? baseSource ?? out ?? this.graph.nodes[0])?.id ?? null;
    this.previewTarget =
      baseSource && baseLink ? { kind: "node", nodeId: baseSource.id, portId: baseLink.fromPort } : null;
    this.graphView.setGraph(this.graph);
    this.graphView.setInfo({ size: this.previewSize, outputFormat: this.graph.outputFormat });
    this.graphView.setSelected(this.selectedNodeId);
    this.properties.render(this.currentNode(), this.graph);
    this.preview2d.setFormat(this.graph.outputFormat);
    this.renderExplorer();
    this.renderToolbarState();
    this.syncParentSizeSelects();
    if (cook) this.scheduleCook("final");
  }

  private renamePackage(): void {
    this.prompt("Rename package", this.pkg.name, value => {
      this.pkg.name = value;
      this.dirty = true;
      this.renderExplorer();
      this.persist();
    });
  }

  private renameActiveGraph(): void {
    this.renameGraph(this.activeIndex);
  }

  private renameGraph(index: number): void {
    const graph = this.pkg.graphs[index];
    if (!graph) return;
    this.prompt("Rename graph", graph.name, value => {
      graph.name = value;
      this.dirty = true;
      this.renderExplorer();
      if (index === this.activeIndex) this.properties.render(this.currentNode(), this.graph);
      this.persist();
    });
  }

  private duplicateGraph(index: number): void {
    const source = this.pkg.graphs[index];
    if (!source) return;
    const copy = cloneGraph(source);
    copy.id = uid("graph");
    copy.name = `${source.name}_copy`;
    this.pkg.graphs.splice(index + 1, 0, copy);
    this.dirty = true;
    this.renderExplorer();
    this.switchGraph(index + 1);
    toast(`Duplicated ${source.name}`, "success");
  }

  private deleteGraph(index: number, closeActive = false): void {
    if (this.pkg.graphs.length <= 1) {
      toast("The package needs at least one graph", "error");
      return;
    }
    const graph = this.pkg.graphs[index];
    if (!graph) return;
    this.pkg.graphs.splice(index, 1);
    this.dirty = true;
    const next = Math.min(index, this.pkg.graphs.length - 1);
    this.renderExplorer();
    if (index === this.activeIndex || closeActive) this.switchGraph(next);
    toast(`Closed ${graph.name}`);
  }

  /* ------------------------------------------------------------------ 节点库 */

  private buildLibrary(): void {
    q<HTMLInputElement>("#mc-library-search").addEventListener("input", event => {
      this.libraryQuery = (event.target as HTMLInputElement).value.trim().toLowerCase();
      this.renderLibrary();
    });
    q<HTMLButtonElement>("#mc-library-view").addEventListener("click", () => {
      this.libraryView = this.libraryView === "grid" ? "list" : "grid";
      q<HTMLButtonElement>("#mc-library-view").innerHTML = icon(this.libraryView === "grid" ? "grid" : "alignLeft", 14);
      this.renderLibrary();
    });
    const actions = q<HTMLElement>("#mc-library-actions");
    actions.innerHTML = "";
    const filterButton = iconButton("filter", "Filter library", {}, 14);
    filterButton.dataset.action = "mc-lib-filter";
    filterButton.addEventListener("click", () => {
      this.libraryCategory = "all";
      this.libraryQuery = "";
      q<HTMLInputElement>("#mc-library-search").value = "";
      this.renderLibrary();
    });
    const listButton = iconButton("alignLeft", "Switch grid / list", {}, 14);
    listButton.dataset.action = "mc-lib-list";
    listButton.addEventListener("click", () => {
      this.libraryView = this.libraryView === "grid" ? "list" : "grid";
      q<HTMLButtonElement>("#mc-library-view").innerHTML = icon(this.libraryView === "grid" ? "grid" : "alignLeft", 14);
      this.renderLibrary();
    });
    actions.append(filterButton, listButton);
  }

  private renderLibrary(): void {
    const cats = q<HTMLElement>("#mc-library-cats");
    cats.innerHTML = "";
    const entries: Array<[string, string]> = [
      ["all", "All nodes"],
      ["package", "This package"],
      ...CATEGORIES.map(category => [category.id, category.label] as [string, string])
    ];
    for (const [id, label] of entries) {
      const button = el("button", `mc-library__cat${id === this.libraryCategory ? " is-active" : ""}`, label);
      button.type = "button";
      button.dataset.category = id;
      button.addEventListener("click", () => {
        this.libraryCategory = id;
        this.renderLibrary();
      });
      cats.appendChild(button);
    }

    const grid = q<HTMLElement>("#mc-library-grid");
    grid.innerHTML = "";
    grid.classList.toggle("is-list", this.libraryView === "list");

    const kinds = this.visibleLibraryKinds();
    if (!kinds.length) {
      grid.innerHTML = `<div class="mc-library__empty">No nodes match “${escapeHtml(this.libraryQuery)}”.</div>`;
      return;
    }
    for (const kind of kinds) {
      grid.appendChild(this.libraryCard(kind));
    }
  }

  private visibleLibraryKinds(): NodeKind[] {
    const all = Object.keys(NODE_DEFS) as NodeKind[];
    let kinds: NodeKind[];
    if (this.libraryCategory === "all") kinds = all;
    else if (this.libraryCategory === "package") {
      const used = new Set(this.graph.nodes.map(node => node.kind));
      kinds = all.filter(kind => used.has(kind));
    } else {
      kinds = all.filter(kind => nodeDef(kind).category === this.libraryCategory);
    }
    const query = this.libraryQuery;
    if (query) {
      kinds = kinds.filter(kind => {
        const def = nodeDef(kind);
        return (
          def.title.toLowerCase().includes(query) ||
          def.description.toLowerCase().includes(query) ||
          categoryLabel(def.category).toLowerCase().includes(query) ||
          kind.includes(query)
        );
      });
    }
    return kinds.sort((a, b) => nodeDef(a).title.localeCompare(nodeDef(b).title));
  }

  private libraryCard(kind: NodeKind): HTMLElement {
    const def = nodeDef(kind);
    const card = el("button", `mc-lib-card mc-lib-card--${this.libraryView}`);
    card.type = "button";
    card.title = `${def.title} — ${def.description}`;
    card.dataset.kind = kind;
    const accent = categoryColor(def.category);
    card.style.setProperty("--mc-card-accent", accent);
    card.innerHTML = `<span class="mc-lib-card__thumb"></span><span class="mc-lib-card__body"><span class="mc-lib-card__name">${escapeHtml(
      def.title
    )}</span><span class="mc-lib-card__cat">${escapeHtml(categoryLabel(def.category))}</span></span>`;
    const thumbHost = q(".mc-lib-card__thumb", card);
    const cached = this.libraryThumbs.get(kind);
    if (cached) {
      thumbHost.appendChild(this.libraryThumbImage(cached));
    } else {
      thumbHost.innerHTML = `<span class="mc-lib-card__icon" style="color:${accent}">${icon(
        NODE_CATEGORY_ICONS[def.category] ?? "cube",
        18
      )}</span>`;
    }

    const addAtCenter = () => {
      this.graphView.addNodeAtCenter(kind);
      this.afterGraphAdd();
    };

    card.addEventListener("click", () => {
      if (this.suppressLibraryClick) {
        this.suppressLibraryClick = false;
        return;
      }
      addAtCenter();
    });

    card.addEventListener("pointerdown", event => {
      if (event.button !== 0) return;
      const startX = event.clientX;
      const startY = event.clientY;
      let dragging = false;
      let ghost: HTMLElement | null = null;

      const onMove = (moveEvent: PointerEvent) => {
        if (!dragging && Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY) > 6) {
          dragging = true;
          ghost = el("div", "mc-lib-ghost");
          ghost.innerHTML = `<span style="color:${accent}">${icon(
            NODE_CATEGORY_ICONS[def.category] ?? "cube",
            16
          )}</span><span>${escapeHtml(def.title)}</span>`;
          document.body.appendChild(ghost);
        }
        if (ghost) {
          ghost.style.left = `${moveEvent.clientX + 12}px`;
          ghost.style.top = `${moveEvent.clientY + 10}px`;
        }
      };

      const onUp = (upEvent: PointerEvent) => {
        document.removeEventListener("pointermove", onMove);
        document.removeEventListener("pointerup", onUp);
        ghost?.remove();
        if (!dragging) return;
        this.suppressLibraryClick = true;
        const graphHost = q<HTMLElement>("#mc-graph-host");
        const rect = graphHost.getBoundingClientRect();
        if (
          upEvent.clientX >= rect.left &&
          upEvent.clientX <= rect.right &&
          upEvent.clientY >= rect.top &&
          upEvent.clientY <= rect.bottom
        ) {
          const point = this.graphView.screenToGraph(upEvent.clientX, upEvent.clientY);
          this.graphView.addNodeAt(kind, point.x, point.y);
          this.afterGraphAdd();
        }
      };

      document.addEventListener("pointermove", onMove);
      document.addEventListener("pointerup", onUp);
    });

    return card;
  }

  private suppressLibraryClick = false;

  private afterGraphAdd(): void {
    this.selectedNodeId = this.graphView.getSelected();
    this.properties.render(this.currentNode(), this.graph);
  }

  private queueLibraryThumbs(): void {
    this.libraryThumbQueue = (Object.keys(NODE_DEFS) as NodeKind[]).filter(
      kind => kind !== "comment" && kind !== "output"
    );
    const step = () => {
      const kind = this.libraryThumbQueue.shift();
      if (!kind) return;
      const thumb = this.makeLibraryThumb(kind);
      if (thumb) {
        this.libraryThumbs.set(kind, thumb);
        this.patchLibraryThumb(kind, thumb);
      }
      window.setTimeout(step, 12);
    };
    window.setTimeout(step, 220);
  }

  private libraryThumbImage(dataUrl: string): HTMLImageElement {
    const img = el("img", "mc-lib-card__canvas");
    img.src = dataUrl;
    img.alt = "";
    img.draggable = false;
    return img;
  }

  private patchLibraryThumb(kind: NodeKind, dataUrl: string): void {
    const card = q<HTMLElement>("#mc-library-grid").querySelector<HTMLElement>(`[data-kind="${kind}"]`);
    if (!card) return;
    const host = q(".mc-lib-card__thumb", card);
    host.replaceChildren(this.libraryThumbImage(dataUrl));
  }

  private makeLibraryThumb(kind: NodeKind): string | null {
    const node = createNode(kind, 0, 0);
    const graph: MaterialGraph = {
      id: `lib-${kind}`,
      name: kind,
      width: 512,
      height: 512,
      outputFormat: "8",
      seed: 0,
      meta: { category: "", description: "", author: "", tags: "" },
      nodes: [node],
      links: [],
      template: "empty"
    };
    try {
      const result = this.engine.cook(graph, { size: 64 });
      const source = result.previews.get(node.id);
      if (!source) return null;
      const canvas = el("canvas", "mc-lib-card__canvas");
      canvas.width = 64;
      canvas.height = 64;
      canvas.getContext("2d")?.drawImage(source, 0, 0, 64, 64);
      return canvas.toDataURL("image/png");
    } catch {
      return null;
    }
  }

  /* ------------------------------------------------------------------ 节点图 */

  private buildGraph(): void {
    this.graphView = new GraphView(q<HTMLElement>("#mc-graph-host"), {
      onSelect: nodeId => {
        this.selectedNodeId = nodeId;
        if (!nodeId) {
          this.previewTarget = null;
        } else {
          const node = nodeById(this.graph, nodeId);
          if (node && node.kind === "output") {
            this.previewTarget = { kind: "channel", channel: "basecolor" };
          } else if (node && node.kind !== "comment") {
            const port = nodeDef(node.kind).outputs[0];
            if (port) this.previewTarget = { kind: "node", nodeId: node.id, portId: port.id };
          }
        }
        this.properties.render(this.currentNode(), this.graph);
        this.updatePreviewFromCook();
      },
      onGraphChange: reason => this.handleGraphChange(reason),
      onNodeContextMenu: (nodeId, x, y) => this.nodeContextMenu(nodeId, x, y),
      onLinkContextMenu: (linkId, x, y) =>
        openMenu([{ label: "Disconnect", danger: true, action: () => this.graphView.disconnectLink(linkId) }], {
          x,
          y
        }),
      onCanvasContextMenu: (x, y, graphX, graphY) =>
        openMenu(
          [
            { label: "Add node…", key: "Space", action: () => this.openNodePalette(x, y, { x: graphX, y: graphY }) },
            { label: "Frame all", key: "F", action: () => this.graphView.frameAll() },
            { label: "Auto layout", key: "Ctrl+L", action: () => this.autoLayoutGraph() },
            { separator: true },
            { label: "Reset zoom", key: "0", action: () => this.graphView.setZoom(1) }
          ],
          { x, y }
        ),
      onNodeDoubleClick: nodeId => {
        const node = nodeById(this.graph, nodeId);
        if (!node) return;
        if (node.kind === "comment") {
          this.selectedNodeId = node.id;
          this.properties.render(node, this.graph);
          return;
        }
        const port = nodeDef(node.kind).outputs[0];
        if (port) this.setPreviewTarget({ kind: "node", nodeId: node.id, portId: port.id });
        this.graphView.centerOn(node.id);
      },
      onRequestNodeSearch: (clientX, clientY, graphX, graphY) =>
        this.openNodePalette(clientX, clientY, { x: graphX, y: graphY }),
      onZoomChange: zoom => {
        this.zoom = zoom;
        this.updateZoomLabel();
      }
    });
    this.graphView.setGridVisible(this.gridVisible);
    this.renderToolbarState();
  }

  private currentNode(): GraphNode | null {
    return this.selectedNodeId ? nodeById(this.graph, this.selectedNodeId) ?? null : null;
  }

  private handleGraphChange(reason: GraphChangeReason): void {
    this.dirty = true;
    this.pushHistory();
    if (reason !== "move") {
      this.scheduleCook("interactive");
      this.scheduleCook("final");
      this.selectedNodeId = this.graphView.getSelected();
      this.properties.render(this.currentNode(), this.graph);
      this.renderExplorer();
    }
    this.updateZoomLabel();
    this.persistSoon();
  }

  private updateZoomLabel(): void {
    const label = document.querySelector<HTMLElement>("#mc-toolbar-zoom");
    if (label) label.textContent = `${Math.round(this.zoom * 100)}%`;
  }

  private nodeContextMenu(nodeId: string, x: number, y: number): void {
    const node = nodeById(this.graph, nodeId);
    if (!node) return;
    const items: MenuItemSpec[] = [];
    if (nodeDef(node.kind).outputs.length) {
      items.push({
        label: "Preview in 2D",
        action: () => {
          const port = nodeDef(node.kind).outputs[0];
          if (port) this.setPreviewTarget({ kind: "node", nodeId, portId: port.id });
        }
      });
    }
    items.push(
      { label: "Frame node", action: () => this.graphView.centerOn(nodeId) },
      { label: "Duplicate", key: "Ctrl+D", action: () => this.graphView.duplicateSelected() },
      { label: "Disconnect inputs", action: () => this.disconnectNodeInputs(nodeId) },
      { separator: true },
      { label: "Delete", key: "Del", danger: true, action: () => this.graphView.removeNodeById(nodeId) }
    );
    openMenu(items, { x, y });
  }

  private disconnectNodeInputs(nodeId: string): void {
    const links = this.graph.links.filter(link => link.to === nodeId);
    if (!links.length) return;
    this.graph.links = this.graph.links.filter(link => link.to !== nodeId);
    this.pushHistory();
    this.graphView.refresh();
    this.scheduleCook("final");
    this.persistSoon();
  }

  private setTool(tool: GraphTool): void {
    this.tool = tool;
    this.graphView.setTool(tool);
    this.renderToolbarState();
  }

  private addNodeToGraph(kind: NodeKind): void {
    const node = this.graphView.addNodeAtCenter(kind);
    this.selectedNodeId = node.id;
    this.properties.render(node, this.graph);
    this.scheduleCook("final");
  }

  private autoLayoutGraph(): void {
    autoLayout(this.graph);
    this.graphView.setGraph(this.graph);
    this.graphView.frameAll();
    this.pushHistory();
    this.scheduleCook("final");
    this.renderExplorer();
    toast("Graph laid out");
  }

  private openNodePalette(clientX: number, clientY: number, graphPoint: { x: number; y: number } | null): void {
    this.closePalette();
    const palette = el("div", "mc-palette");
    palette.innerHTML = `<input class="mc-palette__input" type="search" placeholder="Search nodes…" spellcheck="false" aria-label="Search nodes" />
      <div class="mc-palette__list" role="listbox"></div>
      <div class="mc-palette__foot"><span>↑↓ navigate</span><span>Enter add</span><span>Esc close</span></div>`;
    document.body.appendChild(palette);
    const rect = { width: 320, height: 360 };
    palette.style.left = `${Math.min(Math.max(8, clientX), window.innerWidth - rect.width - 8)}px`;
    palette.style.top = `${Math.min(Math.max(8, clientY), window.innerHeight - rect.height - 8)}px`;
    const input = q<HTMLInputElement>(".mc-palette__input", palette);
    const list = q<HTMLElement>(".mc-palette__list", palette);
    let active = 0;
    let options: NodeKind[] = [];

    const render = () => {
      const query = input.value.trim().toLowerCase();
      options = (Object.keys(NODE_DEFS) as NodeKind[])
        .filter(kind => kind !== "output" || !this.graph.nodes.some(node => node.kind === "output"))
        .filter(kind => {
          const def = nodeDef(kind);
          if (!query) return true;
          return (
            def.title.toLowerCase().includes(query) ||
            categoryLabel(def.category).toLowerCase().includes(query) ||
            def.description.toLowerCase().includes(query)
          );
        })
        .sort((a, b) => nodeDef(a).title.localeCompare(nodeDef(b).title))
        .slice(0, 40);
      active = Math.min(active, Math.max(0, options.length - 1));
      list.innerHTML = "";
      options.forEach((kind, index) => {
        const def = nodeDef(kind);
        const row = el("button", `mc-palette__row${index === active ? " is-active" : ""}`);
        row.type = "button";
        row.style.setProperty("--mc-card-accent", categoryColor(def.category));
        row.innerHTML = `<span class="mc-palette__icon" style="color:${categoryColor(def.category)}">${icon(
          NODE_CATEGORY_ICONS[def.category] ?? "cube",
          14
        )}</span><span class="mc-palette__name">${escapeHtml(
          def.title
        )}</span><span class="mc-palette__cat">${escapeHtml(categoryLabel(def.category))}</span>`;
        row.addEventListener("click", () => choose(kind));
        list.appendChild(row);
      });
    };

    const choose = (kind: NodeKind) => {
      const point = graphPoint ?? this.graphView.getCanvasCenterInGraph();
      const node = this.graphView.addNodeAt(kind, point.x, point.y);
      this.selectedNodeId = node.id;
      this.properties.render(node, this.graph);
      this.closePalette();
      this.scheduleCook("final");
    };

    const close = () => this.closePalette();
    input.addEventListener("input", () => {
      active = 0;
      render();
    });
    input.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        active = Math.min(active + 1, options.length - 1);
        render();
        q<HTMLElement>(".mc-palette__row.is-active", palette)?.scrollIntoView({ block: "nearest" });
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        active = Math.max(0, active - 1);
        render();
        q<HTMLElement>(".mc-palette__row.is-active", palette)?.scrollIntoView({ block: "nearest" });
      } else if (event.key === "Enter") {
        event.preventDefault();
        const kind = options[active];
        if (kind) choose(kind);
      }
    });
    const onOutside = (event: PointerEvent) => {
      if (!palette.contains(event.target as Node)) close();
    };
    window.addEventListener("pointerdown", onOutside, true);
    this.palette = palette;
    this.paletteCleanup = () => window.removeEventListener("pointerdown", onOutside, true);
    render();
    requestAnimationFrame(() => input.focus());
  }

  private paletteCleanup: (() => void) | null = null;

  private closePalette(): void {
    this.paletteCleanup?.();
    this.paletteCleanup = null;
    this.palette?.remove();
    this.palette = null;
  }

  /* ------------------------------------------------------------------ 3D 视图 */

  private buildView3D(): void {
    const canvas = q<HTMLCanvasElement>("#mc-3d-canvas");
    try {
      const viewer = new MaterialViewer({
        canvas,
        onRender: ms => {
          const time = document.querySelector<HTMLElement>("#mc-3d-time");
          if (time) time.textContent = `Render time: ${ms.toFixed(1)} ms`;
        }
      });
      viewer.setTonemap(this.tonemap);
      viewer.setShading(this.shading);
      viewer.setEnvironment(this.environment);
      this.viewer = viewer;
    } catch (error) {
      canvas.replaceWith(el("div", "mc-view3d__error", `3D preview unavailable: ${String(error)}`));
      this.viewer = null;
    }

    const select = q<HTMLSelectElement>("#mc-shape-select");
    for (const shape of Object.keys(SHAPE_LABELS) as ViewerShape[]) {
      const option = el("option", "", SHAPE_LABELS[shape]);
      option.value = shape;
      select.appendChild(option);
    }
    select.value = this.shape;
    select.addEventListener("change", () => this.setShape(select.value as ViewerShape));

    q<HTMLElement>("#mc-view3d-tabs").addEventListener("click", event => {
      const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-menu]");
      if (!button) return;
      this.view3DMenu(button.dataset.menu, button);
    });
    q<HTMLElement>('[data-action="view3d-menu"]').addEventListener("click", event =>
      this.view3DMenu(undefined, event.currentTarget as HTMLElement)
    );
    this.updateView3DTitle();
  }

  private setShape(shape: ViewerShape): void {
    this.shape = shape;
    this.viewer?.setShape(shape);
    this.updateView3DTitle();
    const select = document.querySelector<HTMLSelectElement>("#mc-shape-select");
    if (select) select.value = shape;
  }

  private setTonemap(tonemap: ViewerTonemap): void {
    this.tonemap = tonemap;
    this.viewer?.setTonemap(tonemap);
    const label = document.querySelector<HTMLElement>("#mc-3d-color");
    if (label) label.textContent = tonemap === "aces" ? "sRGB / ACES" : "sRGB";
  }

  private setEnvironment(environment: ViewerEnvironment): void {
    this.environment = environment;
    this.viewer?.setEnvironment(environment);
  }

  private setShading(shading: ViewerShading): void {
    this.shading = shading;
    this.viewer?.setShading(shading);
  }

  private updateView3DTitle(): void {
    const title = document.querySelector<HTMLElement>("#mc-view3d-title");
    if (title) title.textContent = `${SHAPE_LABELS[this.shape]} — 3D view`;
  }

  private view3DMenu(section?: string, anchor?: HTMLElement): void {
    const target = anchor ?? q<HTMLElement>("#mc-view3d-tabs [data-menu='scene']");
    if (!section) {
      openMenu(
        [
          { label: "Scene…", action: () => this.view3DMenu("scene", target) },
          { label: "Environment…", action: () => this.view3DMenu("environment", target) },
          { label: "Display…", action: () => this.view3DMenu("display", target) },
          { separator: true },
          { label: "Reset camera", action: () => this.viewer?.resetView() }
        ],
        target
      );
      return;
    }
    if (section === "scene") {
      openMenu(
        [
          ...(Object.keys(SHAPE_LABELS) as ViewerShape[]).map(shape => ({
            label: SHAPE_LABELS[shape],
            checked: this.shape === shape,
            action: () => this.setShape(shape)
          })),
          { separator: true },
          ...[1, 2, 3, 4].map(repeat => ({
            label: `Texture tiling ${repeat}×`,
            checked: this.textureTiling === repeat,
            action: () => {
              this.textureTiling = repeat;
              this.viewer?.setTextureTiling(repeat);
            }
          }))
        ],
        target
      );
    } else if (section === "camera") {
      openMenu(
        [
          { label: "Reset view", action: () => this.viewer?.resetView() },
          { label: "Frame object", action: () => this.viewer?.frame() }
        ],
        target
      );
    } else if (section === "environment") {
      openMenu(
        [
          ...(Object.keys(ENVIRONMENT_LABELS) as ViewerEnvironment[]).map(environment => ({
            label: ENVIRONMENT_LABELS[environment],
            checked: this.environment === environment,
            action: () => this.setEnvironment(environment)
          })),
          { separator: true },
          ...[0.6, 1, 1.4].map(value => ({
            label: `Intensity ${Math.round(value * 100)}%`,
            action: () => this.viewer?.setEnvironmentIntensity(value)
          }))
        ],
        target
      );
    } else if (section === "display") {
      openMenu(
        [
          { label: "sRGB", checked: this.tonemap === "srgb", action: () => this.setTonemap("srgb") },
          { label: "sRGB / ACES", checked: this.tonemap === "aces", action: () => this.setTonemap("aces") },
          { separator: true },
          ...(Object.keys(SHADING_LABELS) as ViewerShading[]).map(shading => ({
            label: SHADING_LABELS[shading],
            checked: this.shading === shading,
            action: () => this.setShading(shading)
          })),
          { separator: true },
          ...[0.7, 1, 1.4].map(exposure => ({
            label: `Exposure ${exposure.toFixed(1)}×`,
            action: () => this.viewer?.setExposure(exposure)
          }))
        ],
        target
      );
    } else {
      openMenu(
        [
          { label: `Engine: CPU preview`, disabled: true },
          { label: `${THREADS} threads`, disabled: true },
          { separator: true },
          { label: "Recompute graph", action: () => this.cook(this.previewSize) }
        ],
        target
      );
    }
  }

  /* ------------------------------------------------------------------ 2D 视图 */

  private buildPreview2D(): void {
    this.preview2d = new Preview2D(q<HTMLElement>("#mc-view2d-host"), {
      onExport: () => this.exportPreviewPng()
    });
    this.preview2d.setFormat(this.graph.outputFormat);
  }

  private setPreviewTarget(target: PreviewTarget): void {
    this.previewTarget = target;
    this.updatePreviewFromCook();
  }

  private resolvePreviewTexture(): { texture: Texture | null; name: string; portLabel: string } {
    const result = this.lastCook;
    const target = this.previewTarget ?? { kind: "channel", channel: "basecolor" as ChannelId };
    if (target.kind === "node") {
      const node = nodeById(this.graph, target.nodeId);
      const def = node ? nodeDef(node.kind) : null;
      const port = def?.outputs.find(item => item.id === target.portId) ?? def?.outputs[0];
      const texture = result?.outputs.get(target.nodeId)?.[target.portId] ?? null;
      return { texture, name: node?.title ?? "Node", portLabel: port?.name ?? target.portId };
    }
    const channel = MATERIAL_CHANNELS.find(item => item.id === target.channel);
    const link = this.graph.links.find(
      item => item.to === outputNode(this.graph)?.id && item.toPort === target.channel
    );
    if (link) {
      const source = nodeById(this.graph, link.from);
      const texture = result?.outputs.get(link.from)?.[link.fromPort] ?? null;
      return { texture, name: source?.title ?? "Output", portLabel: channel?.label ?? target.channel };
    }
    return {
      texture: this.channelFallbackTexture(target.channel),
      name: outputNode(this.graph)?.title ?? "Material output",
      portLabel: channel?.label ?? target.channel
    };
  }

  private channelFallbackTexture(channel: ChannelId): Texture | null {
    const size = this.lastCook?.size ?? 128;
    const spec = MATERIAL_CHANNELS.find(item => item.id === channel);
    if (!spec) return null;
    const color =
      spec.type === "color"
        ? hexToRgb(String(spec.fallback))
        : [Number(spec.fallback), Number(spec.fallback), Number(spec.fallback)];
    const data = new Float32Array(size * size * 4);
    for (let index = 0; index < data.length; index += 4) {
      data[index] = color[0];
      data[index + 1] = color[1];
      data[index + 2] = color[2];
      data[index + 3] = 1;
    }
    return { width: size, height: size, data };
  }

  private updatePreviewFromCook(): void {
    const resolved = this.resolvePreviewTexture();
    this.preview2d.setSource({
      texture: resolved.texture,
      name: resolved.name,
      portLabel: resolved.portLabel,
      format: this.graph.outputFormat
    });
    this.preview2d.setFormat(this.graph.outputFormat);
  }

  /* ------------------------------------------------------------------ 属性面板 */

  private buildProperties(): void {
    this.properties = new PropertiesPanel(q<HTMLElement>("#mc-props-host"), {
      onParamChange: (nodeId, paramId, value, commit) => this.changeNodeParam(nodeId, paramId, value, commit),
      onTitleChange: (nodeId, title) => this.changeNodeTitle(nodeId, title),
      onGraphChange: (patch, commit) => this.changeGraph(patch, commit),
      onPreviewNode: (nodeId, portId) => {
        this.selectedNodeId = nodeId;
        this.graphView.setSelected(nodeId);
        const node = nodeById(this.graph, nodeId);
        const port = portId ?? (node ? nodeDef(node.kind).outputs[0]?.id : undefined);
        if (port) this.setPreviewTarget({ kind: "node", nodeId, portId: port });
      },
      onPreviewChannel: channel => this.setPreviewTarget({ kind: "channel", channel }),
      onRandomSeed: () => this.randomizeSeed(),
      onSelectNode: nodeId => {
        this.selectedNodeId = nodeId;
        this.graphView.setSelected(nodeId);
        if (nodeId) this.graphView.centerOn(nodeId);
      },
      onFrameNode: nodeId => this.graphView.centerOn(nodeId),
      onDuplicateNode: () => this.graphView.duplicateSelected(),
      onDeleteNode: () => this.graphView.deleteSelected()
    });
  }

  private changeNodeParam(nodeId: string, paramId: string, value: ParamValue, commit: boolean): void {
    const node = nodeById(this.graph, nodeId);
    if (!node) return;
    node.params[paramId] = value;
    this.graphView.updateNode(nodeId, { params: { [paramId]: value } });
    this.dirty = true;
    if (commit) {
      this.pushHistory();
      this.scheduleCook("final");
      this.persistSoon();
      this.graphView.refresh();
    } else {
      this.scheduleCook("interactive");
    }
  }

  private changeNodeTitle(nodeId: string, title: string): void {
    const node = nodeById(this.graph, nodeId);
    if (!node) return;
    node.title = title;
    this.graphView.setNodeTitle(nodeId, title);
    this.pushHistory();
    this.properties.render(node, this.graph);
    this.persistSoon();
  }

  private changeGraph(
    patch: Partial<Pick<MaterialGraph, "name" | "width" | "height" | "outputFormat" | "seed">> & {
      meta?: Partial<MaterialGraph["meta"]>;
    },
    commit: boolean
  ): void {
    if (patch.width !== undefined || patch.height !== undefined) {
      const size = patch.width ?? patch.height ?? this.graph.width;
      this.graph.width = size;
      this.graph.height = size;
    }
    if (patch.seed !== undefined) this.graph.seed = patch.seed;
    if (patch.name !== undefined) this.graph.name = patch.name;
    if (patch.outputFormat !== undefined) this.graph.outputFormat = patch.outputFormat;
    if (patch.meta) this.graph.meta = { ...this.graph.meta, ...patch.meta };
    this.dirty = true;
    this.syncParentSizeSelects();
    this.renderExplorer();
    this.preview2d.setFormat(this.graph.outputFormat);
    if (commit) {
      this.pushHistory();
      this.scheduleCook("final");
      this.persistSoon();
    } else {
      this.scheduleCook("interactive");
    }
  }

  private randomizeSeed(): void {
    const node = this.currentNode();
    const seed = Math.floor(Math.random() * 1000);
    if (node && Object.prototype.hasOwnProperty.call(node.params, "seed")) {
      node.params.seed = seed;
      this.properties.render(node, this.graph);
    } else {
      this.graph.seed = seed;
      this.properties.render(node, this.graph);
    }
    this.pushHistory();
    this.scheduleCook("final");
    this.persistSoon();
    toast(`Random seed → ${seed}`);
  }

  /* ------------------------------------------------------------------ 状态栏 */

  private buildStatusBar(): void {
    this.statusBar = new StatusBar({ className: "mc-statusbar" });
    this.statusBar.appendTo(q("#mc-status"));
    this.statusBar.setLeft("Ready");
    this.updateStatusItems();
  }

  private updateStatusItems(): void {
    const ms = this.lastCook ? Math.round(this.lastCook.ms) : 0;
    const cache = this.lastCook ? this.lastCook.cacheBytes / (1024 * 1024) : 0;
    this.statusBar.setRight([
      `Engine: CPU (${THREADS} threads)`,
      `Last compute: ${ms} ms`,
      `Preview: ${this.previewSize} px`,
      `Cache: ${cache.toFixed(0)} MB`,
      `Version ${APP_VERSION}`
    ]);
  }

  private setStatusHint(text: string): void {
    this.statusBar.setLeft(text);
  }

  private setPreviewSize(size: number): void {
    this.previewSize = size;
    this.graphView.setInfo({ size, outputFormat: this.graph.outputFormat });
    this.scheduleCook("final");
  }

  /* ------------------------------------------------------------------ 调度与 cook */

  private scheduleCook(mode: "interactive" | "final"): void {
    if (mode === "interactive") {
      window.clearTimeout(this.cookTimer);
      const size = Math.min(INTERACTIVE_SIZE, this.previewSize);
      this.cookTimer = window.setTimeout(() => this.cook(size), 28);
    }
    window.clearTimeout(this.finalTimer);
    this.finalTimer = window.setTimeout(() => this.cook(this.previewSize), mode === "interactive" ? 360 : 60);
  }

  private cook(size: number): void {
    if (!this.initialised) return;
    let result: CookResult;
    try {
      result = this.engine.cook(this.graph, { size });
    } catch (error) {
      this.setStatusHint(`Cook failed: ${String(error)}`);
      toast(`Cook failed: ${String(error)}`, "error");
      return;
    }
    this.lastCook = result;
    this.applyCook(result);
  }

  private applyCook(result: CookResult): void {
    this.graphView.setInfo({ size: result.size, outputFormat: this.graph.outputFormat });
    this.graphView.setThumbnails(result.previews);
    this.graphView.refresh();
    this.preview2d.setBusy(false);
    this.updatePreviewFromCook();
    if (result.maps) this.viewer?.setMaps(result.maps);
    this.updateStatusItems();
    this.setStatusHint(
      result.error
        ? `Cook error: ${result.error}`
        : `Cooked ${result.cooked} node${result.cooked === 1 ? "" : "s"} in ${Math.round(result.ms)} ms (${
            result.cached
          } cached)`
    );
  }

  /* ------------------------------------------------------------------ 历史 / 持久化 */

  private pushHistory(): void {
    this.history.push(this.baseline);
    if (this.history.length > 80) this.history.shift();
    this.future = [];
    this.baseline = cloneGraph(this.graph);
    this.dirty = true;
    this.renderToolbarState();
  }

  private undo(): void {
    const previous = this.history.pop();
    if (!previous) return;
    this.future.push(cloneGraph(this.graph));
    this.restoreGraph(previous);
    toast("Undo");
  }

  private redo(): void {
    const next = this.future.pop();
    if (!next) return;
    this.history.push(cloneGraph(this.graph));
    this.restoreGraph(next);
    toast("Redo");
  }

  private restoreGraph(graph: MaterialGraph): void {
    this.pkg.graphs[this.activeIndex] = graph;
    this.graph = graph;
    this.baseline = cloneGraph(graph);
    this.selectedNodeId = this.selectedNodeId && nodeById(graph, this.selectedNodeId) ? this.selectedNodeId : null;
    this.graphView.setGraph(graph);
    this.graphView.setSelected(this.selectedNodeId);
    this.properties.render(this.currentNode(), this.graph);
    this.renderExplorer();
    this.renderToolbarState();
    this.syncParentSizeSelects();
    this.preview2d.setFormat(graph.outputFormat);
    this.scheduleCook("final");
    this.persistSoon();
  }

  private persistSoon(): void {
    window.clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => this.persist(), 500);
  }

  private persist(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ format: "mcpack", version: 1, package: this.pkg }));
    } catch {
      /* 隐私模式下 localStorage 可能不可用 */
    }
  }

  private loadStoredPackage(): MaterialPackage | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw) as { package?: MaterialPackage };
      const pkg = data.package;
      if (!pkg || !Array.isArray(pkg.graphs) || !pkg.graphs.length) return null;
      for (const graph of pkg.graphs) {
        if (!Array.isArray(graph.nodes) || !Array.isArray(graph.links)) return null;
        graph.meta = {
          category: graph.meta?.category ?? "",
          description: graph.meta?.description ?? "",
          author: graph.meta?.author ?? "",
          tags: graph.meta?.tags ?? ""
        };
        graph.outputFormat = graph.outputFormat ?? "16";
      }
      return pkg;
    } catch {
      return null;
    }
  }

  /* ------------------------------------------------------------------ 文件与导出 */

  private download(name: string, mime: string, content: string): void {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = el("a", "mc-hidden-input");
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  private savePackage(): void {
    this.persist();
    this.download(
      `${this.pkg.name || "package"}.mcpack.json`,
      "application/json",
      JSON.stringify({ format: "mcpack", version: 1, app: "MaterialCraft", package: this.pkg }, null, 2)
    );
    this.dirty = false;
    this.renderExplorer();
    toast("Package saved", "success");
  }

  private openPackageFromFile(): void {
    const file = this.fileInput.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result)) as { package?: MaterialPackage };
        const pkg = data.package;
        if (!pkg || !Array.isArray(pkg.graphs) || !pkg.graphs.length) throw new Error("Not a MaterialCraft package");
        for (const graph of pkg.graphs) {
          if (!Array.isArray(graph.nodes) || !Array.isArray(graph.links)) throw new Error("Invalid graph");
          graph.meta = {
            category: graph.meta?.category ?? "",
            description: graph.meta?.description ?? "",
            author: graph.meta?.author ?? "",
            tags: graph.meta?.tags ?? ""
          };
          graph.outputFormat = (graph.outputFormat ?? "16") as MaterialGraph["outputFormat"];
        }
        this.pkg = pkg;
        this.activeIndex = 0;
        this.dirty = false;
        this.renderExplorer();
        this.switchGraph(0);
        toast(`Opened ${pkg.name}`, "success");
      } catch (error) {
        toast(`Could not open package: ${String(error)}`, "error");
      } finally {
        this.fileInput.value = "";
      }
    };
    reader.readAsText(file);
  }

  private exportMaterial(): void {
    this.download(
      `${this.graph.name}.mcmat.json`,
      "application/json",
      JSON.stringify(
        {
          format: "mcmat",
          version: 1,
          name: this.graph.name,
          width: this.graph.width,
          height: this.graph.height,
          outputFormat: this.graph.outputFormat,
          channels: MATERIAL_CHANNELS.map(channel => channel.id),
          graph: this.graph
        },
        null,
        2
      )
    );
    toast("Material description exported (.mcmat)", "success");
  }

  private exportPreviewPng(): void {
    const texture = this.preview2d.getTexture();
    if (!texture) {
      toast("Nothing to export — select a node with an output", "error");
      return;
    }
    const targetNode =
      this.previewTarget?.kind === "node" ? nodeById(this.graph, this.previewTarget.nodeId)?.title ?? "node" : "output";
    const name = `${this.graph.name}_${targetNode}_${Preview2D.channelLabel(this.preview2d.getChannel())}.png`;
    const dataUrl = textureToDataUrl(texture, texture.width);
    const link = el("a", "mc-hidden-input");
    link.href = dataUrl;
    link.download = sanitizeFilename(name);
    document.body.appendChild(link);
    link.click();
    link.remove();
    toast("PNG exported", "success");
  }

  private openExportDialog(): void {
    const body = el("div", "mc-export");
    const name = el("div", "mc-export__name", this.graph.name);
    name.innerHTML = `<span class="mc-export__dot"></span><span>${escapeHtml(this.graph.name)}</span>`;
    body.appendChild(name);

    const selection = new Set<ChannelId>(MATERIAL_CHANNELS.map(channel => channel.id));
    const list = el("div", "mc-export__channels");
    for (const channel of MATERIAL_CHANNELS) {
      const row = el("label", "mc-export__channel");
      const input = el("input", "mc-prop__toggle");
      input.type = "checkbox";
      input.checked = true;
      input.dataset.channel = channel.id;
      input.addEventListener("change", () => {
        if (input.checked) selection.add(channel.id);
        else selection.delete(channel.id);
      });
      row.append(input, el("span", "mc-prop__toggle-mark"), el("span", "", channel.label));
      list.appendChild(row);
    }
    body.appendChild(list);

    const options = el("div", "mc-export__options");
    options.innerHTML = `<label class="mc-export__field"><span>Resolution</span><select class="mc-mini-select" id="mc-export-size">
      <option value="512">512 × 512</option>
      <option value="1024">1024 × 1024</option>
      <option value="2048">2048 × 2048</option>
      <option value="parent">Parent size (${this.graph.width} px)</option>
    </select></label>
    <label class="mc-export__field"><span>Format</span><select class="mc-mini-select" id="mc-export-format">
      <option value="png">PNG</option>
    </select></label>`;
    body.appendChild(options);
    const note = el(
      "p",
      "mc-export__note",
      "Maps are cooked from the graph at the chosen resolution and downloaded one by one. The .mcmat material description can be written from File › Export material."
    );
    body.appendChild(note);

    const footer = el("div", "mc-export__footer");
    const cancel = el("button", "mc-btn", "Cancel");
    cancel.type = "button";
    footer.appendChild(cancel);
    const confirm = el("button", "mc-btn mc-btn--primary", "Export");
    confirm.type = "button";
    footer.appendChild(confirm);

    const modal = openModal({ title: "Export maps", icon: "export", width: 440, body, footer });
    cancel.addEventListener("click", () => modal.close());
    confirm.addEventListener("click", () => {
      const sizeSelect = modal.body.querySelector<HTMLSelectElement>("#mc-export-size");
      const requested = sizeSelect?.value === "parent" ? this.graph.width : Number(sizeSelect?.value ?? 512);
      const size = Math.min(4096, Math.max(64, requested || 512));
      modal.close();
      void this.exportMaps([...selection], size);
    });
  }

  private async exportMaps(channels: ChannelId[], size: number): Promise<void> {
    if (this.exporting) return;
    this.exporting = true;
    toast(`Cooking ${channels.length} maps at ${size} px…`);
    try {
      const result = this.engine.cook(this.graph, { size, useCache: this.lastCook?.size === size });
      let index = 0;
      for (const channel of channels) {
        const canvas = result.maps[channel];
        if (!canvas) continue;
        const dataUrl = canvas.toDataURL("image/png");
        const link = el("a", "mc-hidden-input");
        link.href = dataUrl;
        link.download = sanitizeFilename(`${this.graph.name}_${channel}.png`);
        document.body.appendChild(link);
        link.click();
        link.remove();
        index += 1;
        await new Promise(resolve => window.setTimeout(resolve, 120));
      }
      toast(`Exported ${index} map${index === 1 ? "" : "s"}`, "success");
    } catch (error) {
      toast(`Export failed: ${String(error)}`, "error");
    } finally {
      this.exporting = false;
      this.scheduleCook("final");
    }
  }

  /* ------------------------------------------------------------------ 新建图与模板 */

  private openNewGraphDialog(): void {
    let selected: TemplateId = "brick";
    const body = el("div", "mc-newgraph");
    const left = el("div", "mc-newgraph__templates");
    const grid = el("div", "mc-newgraph__grid");
    left.appendChild(el("div", "mc-newgraph__label", "Templates"));
    left.appendChild(grid);
    body.appendChild(left);

    const right = el("div", "mc-newgraph__form");
    right.innerHTML = `<label class="mc-export__field"><span>Graph name</span><input class="mc-props__input" id="mc-newgraph-name" type="text" value="New_graph" spellcheck="false" /></label>
      <label class="mc-export__field"><span>Size</span><select class="mc-mini-select" id="mc-newgraph-size">
        <option value="512">512 px</option>
        <option value="1024" selected>1024 px</option>
        <option value="2048">2048 px</option>
      </select></label>
      <div class="mc-newgraph__target"><span>Create graph in</span><strong>${escapeHtml(this.pkg.name)}</strong></div>
      <button class="mc-btn mc-btn--primary" id="mc-newgraph-create" type="button">Create</button>`;
    body.appendChild(right);

    const cards = new Map<TemplateId, HTMLElement>();
    for (const template of TEMPLATES) {
      const card = el("button", "mc-template");
      card.type = "button";
      card.dataset.template = template.id;
      card.innerHTML = `<span class="mc-template__thumb"></span><span class="mc-template__label">${escapeHtml(
        template.label
      )}</span>`;
      card.addEventListener("click", () => {
        selected = template.id;
        for (const [id, item] of cards) item.classList.toggle("is-active", id === selected);
        const nameInput = modal.body.querySelector<HTMLInputElement>("#mc-newgraph-name");
        if (nameInput && nameInput.value === "New_graph") {
          nameInput.value =
            template.label
              .replace(/[^A-Za-z0-9 _-]/g, "")
              .trim()
              .replace(/ /g, "_") || "New_graph";
        }
      });
      cards.set(template.id, card);
      grid.appendChild(card);
    }

    const footer = el("div", "mc-export__footer");
    const cancel = el("button", "mc-btn", "Cancel");
    cancel.type = "button";
    footer.appendChild(cancel);

    const modal = openModal({
      title: "New graph",
      icon: "filePlus",
      width: 620,
      body,
      footer
    });
    cancel.addEventListener("click", () => modal.close());
    cards.get(selected)?.classList.add("is-active");

    const nameInput = modal.body.querySelector<HTMLInputElement>("#mc-newgraph-name");
    requestAnimationFrame(() => {
      if (nameInput) {
        nameInput.focus();
        nameInput.select();
      }
    });

    const create = () => {
      const name = (nameInput?.value || "New_graph").trim() || "New_graph";
      const size = Number(modal.body.querySelector<HTMLSelectElement>("#mc-newgraph-size")?.value ?? 1024);
      const graph = createGraphFromTemplate(selected, name);
      graph.width = size;
      graph.height = size;
      graph.id = uid("graph");
      this.pkg.graphs.push(graph);
      this.dirty = true;
      modal.close();
      this.renderExplorer();
      this.switchGraph(this.pkg.graphs.length - 1);
      toast(`Created ${graph.name}`, "success");
    };
    modal.body.querySelector<HTMLButtonElement>("#mc-newgraph-create")?.addEventListener("click", create);
    nameInput?.addEventListener("keydown", event => {
      if (event.key === "Enter") create();
    });

    // 惰性渲染模板球体缩略图
    this.fillTemplateThumbs(grid);
  }

  private fillTemplateThumbs(grid: HTMLElement): void {
    const templates = [...TEMPLATES];
    const step = () => {
      const template = templates.shift();
      if (!template) return;
      let thumb = this.templateThumbs.get(template.id);
      if (!thumb) {
        thumb = this.makeTemplateThumb(template.id) ?? undefined;
        if (thumb) this.templateThumbs.set(template.id, thumb);
      }
      if (thumb) {
        const host = grid.querySelector<HTMLElement>(`[data-template="${template.id}"] .mc-template__thumb`);
        if (host) {
          const img = el("img", "mc-template__canvas");
          img.src = thumb;
          img.alt = "";
          img.draggable = false;
          host.replaceChildren(img);
        }
      }
      window.setTimeout(step, 10);
    };
    window.setTimeout(step, 30);
  }

  private makeTemplateThumb(template: TemplateId): string | null {
    try {
      const graph = TEMPLATES.find(item => item.id === template)!.build("Preview");
      const result = this.engine.cook(graph, { size: 80 });
      const map = result.maps.basecolor;
      const canvas = el("canvas", "mc-template__canvas");
      canvas.width = 112;
      canvas.height = 112;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.fillStyle = "#232427";
      ctx.fillRect(0, 0, 112, 112);
      const size = 92;
      const x = (112 - size) / 2;
      const y = (112 - size) / 2;
      ctx.save();
      ctx.beginPath();
      ctx.arc(56, 56, size / 2, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(map, x, y, size, size);
      const light = ctx.createRadialGradient(40, 34, 2, 56, 56, 58);
      light.addColorStop(0, "rgba(255,255,255,0.45)");
      light.addColorStop(0.5, "rgba(255,255,255,0.06)");
      light.addColorStop(1, "rgba(0,0,0,0.55)");
      ctx.fillStyle = light;
      ctx.fillRect(x, y, size, size);
      ctx.restore();
      ctx.beginPath();
      ctx.arc(56, 56, size / 2 - 0.5, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255,255,255,0.16)";
      ctx.lineWidth = 1;
      ctx.stroke();
      return canvas.toDataURL("image/png");
    } catch {
      return null;
    }
  }

  /* ------------------------------------------------------------------ 对话框 */

  private prompt(title: string, value: string, onAccept: (value: string) => void): void {
    const body = el("div", "mc-prompt");
    const input = el("input", "mc-props__input");
    input.type = "text";
    input.value = value;
    body.appendChild(input);
    const footer = el("div", "mc-export__footer");
    const cancel = el("button", "mc-btn", "Cancel");
    cancel.type = "button";
    footer.appendChild(cancel);
    const confirm = el("button", "mc-btn mc-btn--primary", "OK");
    confirm.type = "button";
    footer.appendChild(confirm);
    const modal = openModal({ title, icon: "file", width: 380, body, footer });
    cancel.addEventListener("click", () => modal.close());
    const accept = () => {
      const next = input.value.trim();
      if (!next) return;
      modal.close();
      onAccept(next);
    };
    confirm.addEventListener("click", accept);
    input.addEventListener("keydown", event => {
      if (event.key === "Enter") accept();
    });
    requestAnimationFrame(() => {
      input.focus();
      input.select();
    });
  }

  private openShortcutsDialog(): void {
    const rows: Array<[string, string]> = [
      ["Ctrl+N", "New graph"],
      ["Ctrl+O", "Open package"],
      ["Ctrl+S", "Save package"],
      ["Ctrl+E", "Export maps"],
      ["Ctrl+Z / Ctrl+Shift+Z", "Undo / redo"],
      ["Ctrl+D", "Duplicate selected node"],
      ["Delete", "Delete selected node or wire"],
      ["Space", "Node search at pointer"],
      ["F", "Frame all"],
      ["+ / − / 0", "Zoom in / out / reset"],
      ["V / H / Z", "Select / pan / zoom tool"],
      ["G", "Toggle grid"],
      ["Ctrl+L", "Auto layout"],
      ["Wheel", "Zoom at pointer"],
      ["Drag empty", "Pan the graph"],
      ["Double-click node", "Center it and preview"]
    ];
    const table = el("table", "mc-shortcuts");
    for (const [key, label] of rows) {
      const tr = el("tr", "");
      tr.innerHTML = `<td><kbd>${escapeHtml(key)}</kbd></td><td>${escapeHtml(label)}</td>`;
      table.appendChild(tr);
    }
    openModal({ title: "Keyboard shortcuts", icon: "keyboard", width: 460, body: table });
  }

  private openAboutDialog(): void {
    const body = el("div", "mc-about");
    body.innerHTML = `<div class="mc-about__logo">${icon("logo", 44)}</div>
      <h3>MaterialCraft</h3>
      <p>Procedural materials, node by node.</p>
      <p class="mc-about__meta">LiteGUI demo app · version ${APP_VERSION}</p>
      <p class="mc-about__text">A node-based procedural PBR material designer built with LiteGUI: cook noise, pattern and filter nodes on the CPU, preview the result in 2D and on a shaded 3D model, then export the maps. Inspired by <a href="https://getartcraft.com/apps/materialcraft" target="_blank" rel="noreferrer">ArtCraft MaterialCraft</a>.</p>`;
    openModal({ title: "About MaterialCraft", icon: "info", width: 420, body });
  }

  private swapPreviewSplit(): void {
    const previews = q<HTMLElement>("#mc-previews");
    const style = getComputedStyle(previews);
    const current = parseFloat(style.getPropertyValue("--mc-view-split")) || 50;
    const next = current < 50 ? 65 : 35;
    previews.style.setProperty("--mc-view-split", `${next}%`);
    window.dispatchEvent(new Event("resize"));
  }

  /* ------------------------------------------------------------------ 面板拖动 */

  private bindSplitter(
    id: string,
    variable: string,
    min: number,
    max: number,
    axis: "x" | "y",
    reverse = false,
    percent = false
  ): void {
    const handle = document.getElementById(id);
    if (!handle) return;
    const target = q<HTMLElement>(".mc-app");
    handle.addEventListener("pointerdown", event => {
      if (event.button !== 0) return;
      event.preventDefault();
      handle.classList.add("is-dragging");
      document.body.classList.add(axis === "x" ? "mc-resizing-x" : "mc-resizing-y");
      const start = axis === "x" ? event.clientX : event.clientY;
      const computed = getComputedStyle(target).getPropertyValue(variable);
      const startValue = parseFloat(computed) || (percent ? 50 : 260);

      const onMove = (moveEvent: PointerEvent) => {
        const delta = (axis === "x" ? moveEvent.clientX : moveEvent.clientY) - start;
        let value = startValue + (reverse ? -delta : delta);
        if (variable === "--mc-preview-height") {
          // 预览高度从底部量起
          value = startValue - delta;
        }
        value = Math.min(max, Math.max(min, value));
        target.style.setProperty(variable, percent ? `${value}%` : `${value}px`);
      };
      const onUp = () => {
        handle.classList.remove("is-dragging");
        document.body.classList.remove("mc-resizing-x", "mc-resizing-y");
        document.removeEventListener("pointermove", onMove);
        document.removeEventListener("pointerup", onUp);
        window.dispatchEvent(new Event("resize"));
      };
      document.addEventListener("pointermove", onMove);
      document.addEventListener("pointerup", onUp);
    });
  }

  /* ------------------------------------------------------------------ 快捷键 */

  private bindGlobal(): void {
    document.addEventListener("keydown", event => {
      if (event.defaultPrevented) return;
      const target = event.target as HTMLElement;
      if (target.closest("input, textarea, select, [contenteditable='true']")) return;
      const mod = event.ctrlKey || event.metaKey;

      if (mod && event.key.toLowerCase() === "n") {
        event.preventDefault();
        this.openNewGraphDialog();
        return;
      }
      if (mod && event.key.toLowerCase() === "o") {
        event.preventDefault();
        this.fileInput.click();
        return;
      }
      if (mod && event.key.toLowerCase() === "s") {
        event.preventDefault();
        this.savePackage();
        return;
      }
      if (mod && event.key.toLowerCase() === "e") {
        event.preventDefault();
        this.openExportDialog();
        return;
      }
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
      if (mod && event.key.toLowerCase() === "d") {
        event.preventDefault();
        this.graphView.duplicateSelected();
        return;
      }
      if (mod && event.key.toLowerCase() === "l") {
        event.preventDefault();
        this.autoLayoutGraph();
        return;
      }
      if (event.key === "Escape") {
        this.closePalette();
        closeMenu();
        return;
      }
      if (event.key === "?" || (event.shiftKey && event.key === "/")) {
        event.preventDefault();
        this.openShortcutsDialog();
        return;
      }
      switch (event.key.toLowerCase()) {
        case "v":
          this.setTool("select");
          break;
        case "h":
          this.setTool("pan");
          break;
        case "z":
          this.setTool("zoom");
          break;
        case "f":
          this.graphView.frameAll();
          break;
        case "g":
          this.gridVisible = !this.gridVisible;
          this.graphView.setGridVisible(this.gridVisible);
          this.renderToolbarState();
          break;
        case "+":
        case "=":
          this.graphView.zoomBy(1.2);
          break;
        case "-":
          this.graphView.zoomBy(1 / 1.2);
          break;
        case "0":
          this.graphView.setZoom(1);
          break;
        default:
          break;
      }
    });

    window.addEventListener("beforeunload", () => this.persist());
    window.addEventListener("resize", () => {
      this.preview2d?.render();
    });
  }
}

/* ------------------------------------------------------------------ 工具函数 */

function hexToRgb(hex: string): [number, number, number] {
  const value = hex.replace("#", "");
  const full = value.length === 3 ? value.replace(/(.)/g, "$1$1") : value;
  const number = parseInt(full, 16);
  if (Number.isNaN(number)) return [0.5, 0.5, 0.5];
  return [((number >> 16) & 255) / 255, ((number >> 8) & 255) / 255, (number & 255) / 255];
}

function sanitizeFilename(name: string): string {
  return name.replace(/[\\/:*?"<>|]+/g, "_").replace(/\s+/g, "_");
}

/* 供调试与 e2e 使用 */
declare global {
  interface Window {
    materialcraft?: MaterialCraft;
  }
}

const app = new MaterialCraft();
app.start();
window.materialcraft = app;
