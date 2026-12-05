/**
 * AniCraft 应用入口：菜单栏、场景/舞台、时间轴、右侧面板、快捷键、历史与导入导出。
 *
 * 数据流：交互 → controller 修改文档模型 → refresh() 重绘舞台/时间轴/面板。
 * 撤销采用「提交后快照」：beginEdit(label) 标记一次编辑，commitEdit() 把结果压入历史。
 */
import "@gausszhou/litegui-components/style.css";
import "./style.css";

import { EASE_PRESETS, type EaseId } from "./easing";
import { icon } from "./icons";
import {
  CommandPalette,
  Container,
  MenuBar,
  StatusBar,
  type CommandPaletteItem,
  type PopupMenuItem
} from "@gausszhou/litegui-components";
import type { MenuEntry, MenuSpec } from "./menus";

/** 命令面板的命令模型：分类路径 + 名称 + 快捷键 + 动作 */
interface Command {
  label: string;
  path: string[];
  key?: string;
  run: () => void;
}

/** 命令 → 面板条目（path → category，key → shortcut） */
function toPaletteItem(command: Command): CommandPaletteItem {
  return {
    label: command.label,
    category: command.path,
    shortcut: command.key,
    run: command.run
  };
}

/** 菜单条目：app 模型 → 组件条目（key → shortcut，danger 保留） */
function toPopupItem(entry: MenuEntry): PopupMenuItem {
  return {
    label: entry.label,
    shortcut: entry.key,
    checked: entry.checked,
    disabled: entry.disabled,
    separator: entry.separator,
    danger: entry.danger,
    action: entry.action
  };
}
import {
  LAYER_COLORS,
  activeScene,
  cloneDoc,
  cloneElement,
  createElement,
  createEmptyDoc,
  createKeyframe,
  createLayer,
  createSampleDoc,
  docDuration,
  findElement,
  keyframeAt,
  keyframeEnd,
  layerById,
  nextKeyframe,
  parseDoc,
  resolvedElements,
  serializeDoc,
  sortedKeyframes,
  starPolygon,
  symbolById,
  type Doc,
  type Element,
  type Keyframe,
  type Layer,
  type SymbolDef,
  type TweenKind
} from "./model";
import { SidePanels, type AlignKind, type PanelHooks, type PanelModel } from "./panels";
import { estimateDocBytes, frameToSvg, renderFrame } from "./render";
import { StageView, type Selection, type StageHooks, type ToolId } from "./stage";
import { TimelineView, type FrameCommand, type FrameRange, type TimelineHooks } from "./timeline";
import { closeMenu, el, openMenu, openModal, q, toast, type MenuItemSpec } from "./ui";

interface ToolSpec {
  id: ToolId;
  label: string;
  key: string;
  icon: string;
}

const TOOLS: ToolSpec[] = [
  { id: "select", label: "Selection", key: "V", icon: "select" },
  { id: "subselect", label: "Subselection", key: "A", icon: "subselect" },
  { id: "transform", label: "Free Transform", key: "Q", icon: "transform" },
  { id: "lasso", label: "Lasso", key: "L", icon: "lasso" },
  { id: "pen", label: "Pen", key: "P", icon: "pen" },
  { id: "text", label: "Text", key: "T", icon: "text" },
  { id: "line", label: "Line", key: "N", icon: "line" },
  { id: "rect", label: "Rectangle", key: "R", icon: "rect" },
  { id: "oval", label: "Oval", key: "O", icon: "oval" },
  { id: "star", label: "PolyStar", key: "S", icon: "star" },
  { id: "pencil", label: "Pencil", key: "Y", icon: "pencil" },
  { id: "brush", label: "Brush", key: "B", icon: "brush" },
  { id: "bucket", label: "Paint Bucket", key: "K", icon: "bucket" },
  { id: "eyedropper", label: "Eyedropper", key: "I", icon: "eyedropper" },
  { id: "eraser", label: "Eraser", key: "E", icon: "eraser" },
  { id: "hand", label: "Hand", key: "H", icon: "hand" },
  { id: "zoom", label: "Zoom", key: "Z", icon: "zoom" }
];

interface HistoryStep {
  label: string;
  doc: Doc;
  frame: number;
  layerId: string;
  selection: Selection | null;
  keyframeStart: number | null;
}

const ZOOM_STEPS = [25, 50, 68, 100, 200, 400];

class AniCraftApp {
  private doc: Doc = createSampleDoc();
  private frame = 1;
  private tool: ToolId = "select";
  private selection: Selection | null = null;
  private selectedLayerId = "";
  private selectedKeyframeStart: number | null = null;
  private frameRange: FrameRange | null = null;
  private zoom = 68;
  private zoomMode: "fit" | "manual" = "fit";
  private onion = false;
  private playing = false;
  private loopPlayback = true;
  private timelineZoom = 100;
  private fill = "#8a5ef9";
  private stroke = "#1f2430";
  private strokeWidth = 2;
  private toStage = true;
  private selectedSymbolId = "";
  private clipboard: Element | null = null;
  private pendingLabel: string | null = null;
  private lastTick = 0;
  private accumulator = 0;
  private rafId = 0;
  private defaultHint = "Welcome to AniCraft: Press Enter to play the sample animation.";

  private stage!: StageView;
  private timeline!: TimelineView;
  private panels!: SidePanels;
  private menubar!: MenuBar;
  private palette!: CommandPalette;
  private status!: StatusBar;
  private fileInput!: HTMLInputElement;
  private history: HistoryStep[] = [];
  private historyIndex = 0;

  start(): void {
    this.selectedLayerId = activeScene(this.doc).layers[0]?.id ?? "";
    this.selectedKeyframeStart = this.layerFirstKeyframe()?.start ?? null;
    this.selectedSymbolId = this.doc.symbols[0]?.id ?? "";
    this.history = [this.snapshot("Opened document")];

    this.mountShell();
    this.buildMenuBar();
    this.buildToolRail();
    this.buildStatus();
    this.buildStage();
    this.buildTimeline();
    this.buildPanels();
    this.bindGlobalEvents();
    this.palette = new CommandPalette({
      className: "ac-palette",
      title: "Command palette",
      placeholder: "Search commands",
      emptyText: "No matching commands",
      footer: "Up/Down choose · Enter run · Esc close",
      maxResults: 9,
      items: () => this.buildCommands().map(toPaletteItem)
    });
    this.fileInput = this.makeFileInput();

    this.zoom = this.stage.fitZoom();
    this.refresh();
    this.setHint(this.defaultHint);
    this.startLoop();
  }

  /* ------------------------------------------------------------------ 外壳 */

  private mountShell(): void {
    const app = q<HTMLElement>("#app");
    const container = new Container({ parent: app });
container.root.innerHTML = `
      <div class="ac-app">
        <header class="ac-menubar-slot" id="ac-menubar"></header>
        <div class="ac-subbar">
          <div class="ac-subbar__left">
            <label class="ac-scene">
              <select class="ac-scene__select" id="ac-scene" aria-label="Scene"></select>
            </label>
            <div class="ac-breadcrumb" id="ac-breadcrumb"></div>
          </div>
          <div class="ac-subbar__right">
            <span class="ac-doc-size" id="ac-doc-size">1280 × 720 px</span>
            <label class="ac-onion-toggle"><input type="checkbox" id="ac-onion" /><span>Onion skin</span></label>
            <label class="ac-zoom-select">
              <select class="ac-zoom-select__input" id="ac-zoom-select" aria-label="Zoom"></select>
            </label>
          </div>
        </div>
        <div class="ac-body">
          <aside class="ac-toolrail" id="ac-toolrail"></aside>
          <div class="ac-center">
            <div class="ac-stage-slot" id="ac-stage-slot"></div>
            <div class="ac-splitter" id="ac-splitter" title="Drag to resize the timeline"></div>
            <div class="ac-timeline-slot" id="ac-timeline-slot"></div>
          </div>
          <div class="ac-panels-slot" id="ac-panels-slot"></div>
        </div>
        <footer class="ac-status-slot" id="ac-status-slot"></footer>
        <input type="file" id="ac-open-file" accept=".anicraft,.json,application/json" hidden />
      </div>
    `;
  }

  private buildToolRail(): void {
    const rail = q<HTMLElement>("#ac-toolrail");
    rail.innerHTML = TOOLS.map(
      tool =>
        `<button class="ac-tool${tool.id === this.tool ? " is-active" : ""}" data-tool="${tool.id}" title="${
          tool.label
        } (${tool.key})">${icon(tool.icon, 17)}</button>`
    ).join("");
    rail.addEventListener("click", event => {
      const button = (event.target as HTMLElement).closest<HTMLElement>("[data-tool]");
      if (!button?.dataset.tool) return;
      this.setTool(button.dataset.tool as ToolId);
    });
  }

  private buildStatus(): void {
    this.status = new StatusBar({ className: "ac-status", left: this.defaultHint });
    q<HTMLElement>("#ac-status-slot").appendChild(this.status.root);
  }

  private buildStage(): void {
    const hooks: StageHooks = {
      state: () => ({
        doc: this.doc,
        frame: this.frame,
        tool: this.tool,
        selection: this.selection,
        selectedLayerId: this.selectedLayerId,
        zoom: this.zoom,
        onion: this.onion
      }),
      setZoom: zoom => this.setZoom(zoom),
      setSelection: selection => this.setSelection(selection),
      setSelectedLayer: layerId => this.setSelectedLayer(layerId),
      beginEdit: label => this.beginEdit(label),
      commitEdit: () => this.commitEdit(),
      mutateElement: (selection, mutate) => this.mutateElement(selection, mutate, true),
      addElement: (layerId, element, label) => this.addElement(layerId, element, label),
      removeElement: (selection, label) => this.removeElement(selection, label),
      fillColor: () => this.fill,
      strokeColor: () => this.stroke,
      strokeWidth: () => this.strokeWidth,
      setFill: color => {
        this.fill = color;
        this.panels.render();
      },
      setStroke: (color, width) => {
        this.stroke = color;
        if (width !== undefined) this.strokeWidth = width;
        this.panels.render();
      },
      setFrame: frame => this.setFrame(frame),
      refresh: () => this.refresh(),
      status: message => this.setHint(message),
      toast: message => toast(message),
      requestFitZoom: () => this.fitZoom()
    };
    this.stage = new StageView(q<HTMLElement>("#ac-stage-slot"), hooks);
  }

  private buildTimeline(): void {
    const hooks: TimelineHooks = {
      state: () => ({
        doc: this.doc,
        frame: this.frame,
        playing: this.playing,
        onion: this.onion,
        zoom: this.timelineZoom,
        selectedLayerId: this.selectedLayerId,
        selectedKeyframeStart: this.selectedKeyframeStart,
        selection: this.selection,
        frameRange: this.frameRange
      }),
      setFrame: frame => this.setFrame(frame),
      togglePlay: () => this.togglePlay(),
      goStart: () => this.setFrame(1),
      goEnd: () => this.setFrame(docDuration(this.doc)),
      step: delta => this.setFrame(this.frame + delta),
      setOnion: on => this.setOnion(on),
      setTimelineZoom: percent => {
        this.timelineZoom = Math.max(50, Math.min(200, Math.round(percent)));
        this.timeline.render();
      },
      selectLayer: (layerId, keyframeStart) => this.setSelectedLayer(layerId, keyframeStart),
      selectFrameRange: range => {
        this.frameRange = range;
        this.timeline.render();
      },
      frameCommand: command => this.runFrameCommand(command),
      setTween: kind => this.applyTween(kind),
      setEase: easeId => this.applyEase(easeId as EaseId),
      beginEdit: label => this.beginEdit(label),
      moveKeyframe: (layerId, fromStart, toStart) => this.moveKeyframe(layerId, fromStart, toStart),
      addLayer: () => this.addLayer(),
      deleteLayer: layerId => this.deleteLayer(layerId),
      moveLayer: (layerId, delta) => this.moveLayer(layerId, delta),
      toggleVisible: layerId => this.toggleLayerFlag(layerId, "visible"),
      toggleLock: layerId => this.toggleLayerFlag(layerId, "locked"),
      renameLayer: (layerId, name) => this.renameLayer(layerId, name),
      contextMenu: (event, layerId, frame) => this.openTimelineMenu(event, layerId, frame),
      status: message => this.setHint(message)
    };
    this.timeline = new TimelineView(q<HTMLElement>("#ac-timeline-slot"), hooks);
  }

  private buildPanels(): void {
    const hooks: PanelHooks = {
      model: () => this.panelModel(),
      beginEdit: label => this.beginEdit(label),
      commitEdit: () => this.commitEdit(),
      mutateElement: (mutate, live) => this.mutateSelected(mutate, live),
      updateDocument: patch =>
        this.edit("Document settings", () => {
          Object.assign(this.doc, patch);
          if (this.zoomMode === "fit") this.zoom = this.stage.fitZoom();
        }),
      setKeyframeLabel: label => this.edit("Label keyframe", () => (this.requireKeyframe().label = label)),
      setEase: (ease, curve) => this.applyEase(ease, curve),
      setTween: kind => this.applyTween(kind),
      align: kind => this.alignSelection(kind),
      setToStage: value => {
        this.toStage = value;
        this.panels.render();
      },
      placeSymbol: symbolId => this.placeSymbol(symbolId),
      selectSymbol: symbolId => {
        this.selectedSymbolId = symbolId;
        this.panels.render();
      },
      convertToSymbol: () => this.convertToSymbol(),
      breakApart: () => this.breakApart(),
      duplicateSelection: () => this.duplicateSelection(),
      deleteSelection: () => this.deleteSelection(),
      setFill: color => {
        this.fill = color;
        this.panels.render();
      },
      setStroke: (color, width) => {
        this.stroke = color;
        if (width !== undefined) this.strokeWidth = width;
        this.panels.render();
      },
      selectHistory: index => this.selectHistory(index)
    };
    this.panels = new SidePanels(q<HTMLElement>("#ac-panels-slot"), hooks);
  }

  /* ------------------------------------------------------------------ 菜单 */

  /* ------------------------------------------------------------------ 菜单 */

  private buildMenuBar(): void {
    const menus: MenuSpec[] = [
      { label: "File", items: () => this.fileMenu() },
      { label: "Edit", items: () => this.editMenu() },
      { label: "View", items: () => this.viewMenu() },
      { label: "Insert", items: () => this.insertMenu() },
      { label: "Modify", items: () => this.modifyMenu() },
      { label: "Control", items: () => this.controlMenu() },
      { label: "Window", items: () => this.windowMenu() },
      { label: "Help", items: () => this.helpMenu() }
    ];
    this.menubar = new MenuBar({
      className: "ac-menubar",
      itemClassName: "ac-menubar__item",
      menuOptions: { className: "ac-popup-menu", minWidth: 216, placement: "bottom-start" },
      menus: menus.map((menu, index) => ({
        id: `menu-${index}`,
        label: menu.label,
        items: () => menu.items().map(toPopupItem)
      }))
    });
    q<HTMLElement>("#ac-menubar").replaceChildren(this.menubar.root);
  }

  private fileMenu(): MenuEntry[] {
    return [
      { label: "New", key: "Ctrl+N", action: () => this.newDocument() },
      { label: "Open…", key: "Ctrl+O", action: () => this.openDocument() },
      { label: "Save", key: "Ctrl+S", action: () => this.saveDocument() },
      { separator: true },
      { label: "Export PNG…", key: "Ctrl+Shift+E", action: () => this.exportPng() },
      { label: "Export SVG…", action: () => this.exportSvg() },
      { label: "Export PNG sequence…", action: () => this.exportSequence() },
      { separator: true },
      { label: "Document Properties…", action: () => this.focusProperties() }
    ];
  }

  private editMenu(): MenuEntry[] {
    return [
      { label: "Undo", key: "Ctrl+Z", disabled: this.historyIndex === 0, action: () => this.undo() },
      {
        label: "Redo",
        key: "Ctrl+Shift+Z",
        disabled: this.historyIndex >= this.history.length - 1,
        action: () => this.redo()
      },
      { separator: true },
      { label: "Cut", key: "Ctrl+X", disabled: !this.selection, action: () => this.cutSelection() },
      { label: "Copy", key: "Ctrl+C", disabled: !this.selection, action: () => this.copySelection() },
      { label: "Paste", key: "Ctrl+V", disabled: !this.clipboard, action: () => this.pasteSelection() },
      { label: "Duplicate", key: "Ctrl+D", disabled: !this.selection, action: () => this.duplicateSelection() },
      { label: "Delete", key: "Delete", disabled: !this.selection, action: () => this.deleteSelection() },
      { separator: true },
      { label: "Select All", key: "Ctrl+A", action: () => this.selectAll() },
      { label: "Deselect All", key: "Ctrl+Shift+A", disabled: !this.selection, action: () => this.setSelection(null) }
    ];
  }

  private viewMenu(): MenuEntry[] {
    return [
      { label: "Zoom In", key: "Ctrl++", action: () => this.setZoom(this.zoom + 25) },
      { label: "Zoom Out", key: "Ctrl+-", action: () => this.setZoom(this.zoom - 25) },
      { label: "Fit in Window", key: "Ctrl+0", action: () => this.fitZoom() },
      { label: "100%", key: "Ctrl+1", action: () => this.setZoom(100) },
      { separator: true },
      { label: "Onion Skin", key: "Alt+O", checked: this.onion, action: () => this.setOnion(!this.onion) },
      { label: "Onion Skin Outlines", checked: false, disabled: true },
      { separator: true },
      { label: "Reset Timeline Zoom", action: () => this.setTimelineZoom(100) }
    ];
  }

  private insertMenu(): MenuEntry[] {
    return [
      { label: "Timeline › Frame", key: "F5", action: () => this.runFrameCommand("frame") },
      { label: "Timeline › Keyframe", key: "F6", action: () => this.runFrameCommand("keyframe") },
      { label: "Timeline › Blank Keyframe", key: "F7", action: () => this.runFrameCommand("blank") },
      { label: "Timeline › Clear Keyframe", key: "Shift+F6", action: () => this.runFrameCommand("clear-keyframe") },
      { label: "Timeline › Remove Frames", key: "Shift+F5", action: () => this.runFrameCommand("remove-frames") },
      { separator: true },
      { label: "Create Classic Tween", action: () => this.applyTween("classic") },
      { label: "Create Shape Tween", action: () => this.applyTween("shape") },
      { label: "Remove Tween", action: () => this.applyTween("none") },
      { separator: true },
      { label: "New Layer", action: () => this.addLayer() },
      { label: "New Scene", action: () => this.newScene() },
      { label: "Convert to Symbol…", key: "F8", disabled: !this.selection, action: () => this.convertToSymbol() }
    ];
  }

  private modifyMenu(): MenuEntry[] {
    return [
      { label: "Align › Left", action: () => this.alignSelection("left") },
      { label: "Align › Horizontal Center", action: () => this.alignSelection("hcenter") },
      { label: "Align › Right", action: () => this.alignSelection("right") },
      { label: "Align › Top", action: () => this.alignSelection("top") },
      { label: "Align › Vertical Center", action: () => this.alignSelection("vcenter") },
      { label: "Align › Bottom", action: () => this.alignSelection("bottom") },
      { separator: true },
      { label: "Arrange › Bring to Front", action: () => this.arrange("front"), disabled: !this.selection },
      { label: "Arrange › Send to Back", action: () => this.arrange("back"), disabled: !this.selection },
      { separator: true },
      { label: "Transform › Flip Horizontal", action: () => this.flip("x"), disabled: !this.selection },
      { label: "Transform › Flip Vertical", action: () => this.flip("y"), disabled: !this.selection },
      { label: "Transform › Rotate 90° CW", action: () => this.rotateBy(90), disabled: !this.selection },
      { label: "Transform › Rotate 90° CCW", action: () => this.rotateBy(-90), disabled: !this.selection },
      { separator: true },
      { label: "Convert to Symbol…", key: "F8", disabled: !this.selection, action: () => this.convertToSymbol() },
      { label: "Break Apart", key: "Ctrl+B", disabled: !this.selection, action: () => this.breakApart() }
    ];
  }

  private controlMenu(): MenuEntry[] {
    return [
      { label: this.playing ? "Stop" : "Play", key: "Enter", action: () => this.togglePlay() },
      { label: "Rewind", action: () => this.setFrame(1) },
      { label: "Step Forward", key: ".", action: () => this.setFrame(this.frame + 1) },
      { label: "Step Backward", key: ",", action: () => this.setFrame(this.frame - 1) },
      { separator: true },
      { label: "Loop Playback", checked: this.loopPlayback, action: () => (this.loopPlayback = !this.loopPlayback) },
      { label: "Onion Skin", key: "Alt+O", checked: this.onion, action: () => this.setOnion(!this.onion) }
    ];
  }

  private windowMenu(): MenuEntry[] {
    return [
      { label: "Properties", action: () => this.focusProperties() },
      { label: "Align", action: () => this.focusPanels() },
      { label: "Library", action: () => this.focusPanels() },
      { label: "History", action: () => this.focusPanels() },
      { separator: true },
      { label: "Command Palette…", key: "Ctrl+K", action: () => this.palette.toggle() },
      { label: "Reset Workspace", action: () => this.resetWorkspace() }
    ];
  }

  private helpMenu(): MenuEntry[] {
    return [
      { label: "Keyboard Shortcuts", key: "F1", action: () => this.showShortcuts() },
      {
        label: "AniCraft Documentation",
        action: () => window.open("https://craft.wiki/apps/anicraft/overview/", "_blank", "noopener")
      },
      { separator: true },
      { label: "About AniCraft", action: () => this.showAbout() }
    ];
  }

  /* ------------------------------------------------------------------ 命令面板 */

  private buildCommands(): Command[] {
    const commands: Command[] = [];
    const push = (path: string[], label: string, key: string | undefined, run: () => void) =>
      commands.push({ path, label, key, run });

    push(["File"], "New", "Ctrl+N", () => this.newDocument());
    push(["File"], "Open…", "Ctrl+O", () => this.openDocument());
    push(["File"], "Save", "Ctrl+S", () => this.saveDocument());
    push(["File"], "Export PNG…", "Ctrl+Shift+E", () => this.exportPng());
    push(["File"], "Export SVG…", undefined, () => this.exportSvg());
    push(["Edit"], "Undo", "Ctrl+Z", () => this.undo());
    push(["Edit"], "Redo", "Ctrl+Shift+Z", () => this.redo());
    push(["Edit"], "Duplicate", "Ctrl+D", () => this.duplicateSelection());
    push(["Edit"], "Delete", "Delete", () => this.deleteSelection());
    push(["Edit"], "Copy", "Ctrl+C", () => this.copySelection());
    push(["Edit"], "Paste", "Ctrl+V", () => this.pasteSelection());
    push(["Insert", "Timeline"], "Keyframe", "F6", () => this.runFrameCommand("keyframe"));
    push(["Insert", "Timeline"], "Blank Keyframe", "F7", () => this.runFrameCommand("blank"));
    push(["Insert", "Timeline"], "Frame", "F5", () => this.runFrameCommand("frame"));
    push(["Insert", "Timeline"], "Clear Keyframe", "Shift+F6", () => this.runFrameCommand("clear-keyframe"));
    push(["Insert", "Timeline"], "Create Classic Tween", undefined, () => this.applyTween("classic"));
    push(["Insert", "Timeline"], "Create Shape Tween", undefined, () => this.applyTween("shape"));
    push(["Insert", "Timeline"], "Remove Tween", undefined, () => this.applyTween("none"));
    push(["Insert"], "New Layer", undefined, () => this.addLayer());
    push(["Insert"], "New Scene", undefined, () => this.newScene());
    push(["Modify"], "Convert to Symbol", "F8", () => this.convertToSymbol());
    push(["Modify"], "Break Apart", "Ctrl+B", () => this.breakApart());
    push(["Modify"], "Bring to Front", undefined, () => this.arrange("front"));
    push(["Modify"], "Send to Back", undefined, () => this.arrange("back"));
    push(["View"], "Zoom In", "Ctrl++", () => this.setZoom(this.zoom + 25));
    push(["View"], "Zoom Out", "Ctrl+-", () => this.setZoom(this.zoom - 25));
    push(["View"], "Fit in Window", "Ctrl+0", () => this.fitZoom());
    push(["View"], "Onion Skin", "Alt+O", () => this.setOnion(!this.onion));
    push(["Control"], "Play", "Enter", () => this.togglePlay());
    push(["Control"], "Rewind", undefined, () => this.setFrame(1));
    push(["Window"], "Command Palette", "Ctrl+K", () => this.palette.toggle());
    push(["Help"], "Keyboard Shortcuts", "F1", () => this.showShortcuts());
    for (const tool of TOOLS) {
      push(["Tools"], tool.label, tool.key, () => this.setTool(tool.id));
    }
    return commands;
  }

  /* ------------------------------------------------------------------ 状态同步 */

  private refresh(): void {
    this.syncChrome();
    this.stage.render();
    this.timeline.render();
    this.panels.render();
    this.updateStatusStats();
  }

  /** 只刷新随帧变化的部分（播放与拖动播放头时用）。 */
  private syncFrameOnly(): void {
    this.timeline.syncFrame();
    this.stage.schedule();
    this.syncBreadcrumb();
    this.updateStatusStats();
  }

  private syncChrome(): void {
    q<HTMLElement>("#ac-doc-size").textContent = `${this.doc.width} × ${this.doc.height} px`;
    const onion = q<HTMLInputElement>("#ac-onion");
    onion.checked = this.onion;
    const sceneSelect = q<HTMLSelectElement>("#ac-scene");
    sceneSelect.innerHTML = this.doc.scenes
      .map((scene, index) => `<option value="${index}">${escapeHtml(scene.name)}</option>`)
      .join("");
    sceneSelect.value = String(this.doc.activeScene);
    const zoomSelect = q<HTMLSelectElement>("#ac-zoom-select");
    zoomSelect.innerHTML = [
      `<option value="fit">${this.zoomMode === "fit" ? `${Math.round(this.zoom)}%` : "Fit"}</option>`,
      ...ZOOM_STEPS.map(step => `<option value="${step}">${step}%</option>`)
    ].join("");
    zoomSelect.value = this.zoomMode === "fit" ? "fit" : String(this.nearestZoomStep());
    this.syncBreadcrumb();
    const rail = q<HTMLElement>("#ac-toolrail");
    rail.querySelectorAll<HTMLElement>("[data-tool]").forEach(button => {
      button.classList.toggle("is-active", button.dataset.tool === this.tool);
    });
    this.stage.root.dataset.tool = this.tool;
  }

  private syncBreadcrumb(): void {
    const crumb = q<HTMLElement>("#ac-breadcrumb");
    const scene = activeScene(this.doc);
    const layer = this.selectedLayer();
    const symbol = this.selection ? symbolById(this.doc, this.selectedResolved()?.symbolId ?? null) : undefined;
    const tail = symbol ? `${symbol.name} (Graphic)` : layer?.name ?? "";
    crumb.innerHTML = `<button class="ac-breadcrumb__scene" data-crumb="scene">${escapeHtml(scene.name)}</button>${
      tail
        ? `<span class="ac-breadcrumb__sep">›</span><span class="ac-breadcrumb__current">${escapeHtml(tail)}</span>`
        : ""
    }`;
    crumb.querySelector<HTMLElement>('[data-crumb="scene"]')?.addEventListener("click", () => {
      this.setSelection(null);
      this.setHint("Scene selected. Double-click a symbol on stage to edit it in place.");
    });
  }

  private updateStatusStats(): void {
    if (!this.status) return;
    const bytes = estimateDocBytes(this.doc);
    const memory =
      bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
    const layerCount = activeScene(this.doc).layers.length;
    const right = this.status.rightElement;
    right.innerHTML = "";
    const parts = [
      `render ${this.stage.lastRenderMs.toFixed(1)} ms`,
      "tiles 2/2",
      `cache ${layerCount} fr`,
      memory,
      "0% hit",
      `undo ${this.historyIndex}`,
      `${((bytes * layerCount) / 1024 / 1024).toFixed(1)} MB`
    ];
    for (const part of parts) {
      const span = el("span", "lg-status-bar__item", part);
      right.appendChild(span);
    }
  }

  private setHint(message: string): void {
    this.status?.setLeft(message);
  }

  /* ------------------------------------------------------------------ 状态访问器 */

  private selectedLayer(): Layer | null {
    return layerById(this.doc, this.selectedLayerId) ?? null;
  }

  private layerFirstKeyframe(): Keyframe | null {
    return this.selectedLayer()?.keyframes[0] ?? null;
  }

  private requireKeyframe(): Keyframe {
    const layer = this.selectedLayer();
    const keyframe = layer ? keyframeAt(layer, this.frame) : null;
    if (!keyframe) throw new Error("No keyframe at the current frame");
    this.selectedKeyframeStart = keyframe.start;
    return keyframe;
  }

  private selectedResolved(): Element | null {
    if (!this.selection) return null;
    const layer = layerById(this.doc, this.selection.layerId);
    if (!layer) return null;
    const { elements } = resolvedElements(this.doc, layer, this.frame);
    return elements.find(element => element.id === this.selection?.elementId) ?? null;
  }

  private panelModel(): PanelModel {
    const layer = this.selectedLayer();
    return {
      doc: this.doc,
      frame: this.frame,
      selection: this.selection,
      selectedLayer: layer,
      selectedElement: this.selectedResolved(),
      selectedKeyframe: layer ? keyframeAt(layer, this.frame) : null,
      fill: this.fill,
      stroke: this.stroke,
      strokeWidth: this.strokeWidth,
      toStage: this.toStage,
      historyLabels: this.history.map(step => step.label),
      historyIndex: this.historyIndex,
      selectedSymbolId: this.selectedSymbolId
    };
  }

  /* ------------------------------------------------------------------ 编辑原语 */

  private beginEdit(label: string): void {
    if (!this.pendingLabel) this.pendingLabel = label;
  }

  private commitEdit(): void {
    const label = this.pendingLabel;
    this.pendingLabel = null;
    if (!label) return;
    const next = this.snapshot(label);
    const current = this.history[this.historyIndex];
    if (current && JSON.stringify(current.doc) === JSON.stringify(next.doc)) {
      this.panels.render();
      return;
    }
    this.history = this.history.slice(0, this.historyIndex + 1);
    this.history.push(next);
    if (this.history.length > 80) this.history.shift();
    this.historyIndex = this.history.length - 1;
    this.panels.render();
    this.updateStatusStats();
  }

  private snapshot(label: string): HistoryStep {
    return {
      label,
      doc: cloneDoc(this.doc),
      frame: this.frame,
      layerId: this.selectedLayerId,
      selection: this.selection ? { ...this.selection } : null,
      keyframeStart: this.selectedKeyframeStart
    };
  }

  private edit(label: string, mutate: () => void): void {
    this.beginEdit(label);
    mutate();
    this.commitEdit();
    this.refresh();
  }

  private mutateElement(selection: Selection, mutate: (element: Element) => void, live = false): void {
    const found = findElement(this.doc, selection.layerId, selection.keyframeStart, selection.elementId);
    if (!found) return;
    mutate(found.element);
    this.afterMutation(live);
  }

  private mutateSelected(mutate: (element: Element) => void, live = false): void {
    if (!this.selection) return;
    this.mutateElement(this.selection, mutate, live);
  }

  private afterMutation(live = false): void {
    this.stage.schedule();
    this.timeline.render();
    if (!live) this.panels.render();
    this.updateStatusStats();
  }

  private addElement(layerId: string, element: Element, label: string): Selection | null {
    const layer = layerById(this.doc, layerId);
    if (!layer) return null;
    const keyframe = keyframeAt(layer, this.frame);
    if (!keyframe) {
      toast("No keyframe at this frame — press F6 first");
      return null;
    }
    this.edit(label, () => {
      keyframe.elements.push(cloneElement(element));
    });
    this.selectedLayerId = layer.id;
    this.selectedKeyframeStart = keyframe.start;
    return { layerId: layer.id, keyframeStart: keyframe.start, elementId: element.id };
  }

  private removeElement(selection: Selection, label: string): void {
    const found = findElement(this.doc, selection.layerId, selection.keyframeStart, selection.elementId);
    if (!found) return;
    this.edit(label, () => {
      found.keyframe.elements = found.keyframe.elements.filter(element => element.id !== selection.elementId);
    });
    this.selection = null;
  }

  private setSelectedLayer(layerId: string, keyframeStart?: number): void {
    const layer = layerById(this.doc, layerId);
    if (!layer) return;
    this.selectedLayerId = layerId;
    const keyframe =
      keyframeStart !== undefined
        ? layer.keyframes.find(kf => kf.start === keyframeStart)
        : keyframeAt(layer, this.frame);
    this.selectedKeyframeStart = keyframe?.start ?? null;
    if (keyframe && this.frame < keyframe.start) this.frame = keyframe.start;
    this.timeline.syncSelection();
    this.panels.render();
    this.syncBreadcrumb();
  }

  private setSelection(selection: Selection | null): void {
    this.selection = selection;
    if (selection) {
      this.selectedLayerId = selection.layerId;
      this.selectedKeyframeStart = selection.keyframeStart;
    }
    this.stage.render();
    this.timeline.render();
    this.panels.render();
    this.syncBreadcrumb();
    if (selection) {
      const element = this.selectedResolved();
      if (element) this.setHint(`Selected ${element.name}`);
    }
  }

  private setTool(tool: ToolId): void {
    if (tool !== this.tool) {
      if (this.tool === "pen" && this.stage.commitPenIfNeeded()) {
        // 切换工具时把未完成的钢笔路径落盘
      } else {
        this.stage.cancelPending();
      }
    }
    this.tool = tool;
    const spec = TOOLS.find(candidate => candidate.id === tool);
    this.syncChrome();
    this.setHint(`${spec?.label ?? tool} tool${spec ? ` (${spec.key})` : ""}`);
    this.stage.root.dataset.tool = tool;
    this.stage.render();
  }

  private setFrame(frame: number): void {
    const duration = docDuration(this.doc);
    const next = Math.max(1, Math.min(duration, Math.round(frame)));
    if (next === this.frame) return;
    this.frame = next;
    const layer = this.selectedLayer();
    const keyframe = layer ? keyframeAt(layer, next) : null;
    this.selectedKeyframeStart = keyframe?.start ?? null;
    this.syncFrameOnly();
    this.panels.render();
    this.timeline.render();
  }

  private setZoom(percent: number): void {
    this.zoom = Math.max(10, Math.min(400, Math.round(percent)));
    this.zoomMode = "manual";
    this.stage.resetPan();
    this.stage.render();
    this.syncChrome();
    this.setHint(`Zoom ${Math.round(this.zoom)}%`);
  }

  private nearestZoomStep(): number {
    let best = ZOOM_STEPS[0];
    for (const step of ZOOM_STEPS) if (Math.abs(step - this.zoom) < Math.abs(best - this.zoom)) best = step;
    return best;
  }

  private fitZoom(): void {
    this.zoom = this.stage.fitZoom();
    this.zoomMode = "fit";
    this.stage.resetPan();
    this.stage.render();
    this.syncChrome();
    this.setHint(`Fit in window · ${Math.round(this.zoom)}%`);
  }

  private setOnion(on: boolean): void {
    this.onion = on;
    this.stage.render();
    this.timeline.render();
    this.syncChrome();
    this.setHint(on ? "Onion skin on" : "Onion skin off");
  }

  private setTimelineZoom(percent: number): void {
    this.timelineZoom = Math.max(50, Math.min(200, Math.round(percent)));
    this.timeline.render();
  }

  /* ------------------------------------------------------------------ 播放 */

  private togglePlay(): void {
    this.playing = !this.playing;
    if (this.playing) {
      this.lastTick = performance.now();
      this.accumulator = 0;
      this.setHint("Playing — press Enter to stop");
    } else {
      this.setHint("Stopped");
    }
    this.timeline.render();
  }

  private startLoop(): void {
    const tick = (now: number) => {
      this.rafId = requestAnimationFrame(tick);
      if (!this.playing) {
        this.lastTick = now;
        return;
      }
      const delta = Math.min(0.25, (now - this.lastTick) / 1000);
      this.lastTick = now;
      this.accumulator += delta;
      const frameTime = 1 / Math.max(1, this.doc.fps);
      if (this.accumulator < frameTime) return;
      const steps = Math.floor(this.accumulator / frameTime);
      this.accumulator -= steps * frameTime;
      const duration = docDuration(this.doc);
      let next = this.frame + steps;
      if (next > duration) {
        if (this.loopPlayback) next = ((next - 1) % duration) + 1;
        else {
          next = duration;
          this.playing = false;
        }
      }
      this.frame = next;
      const layer = this.selectedLayer();
      this.selectedKeyframeStart = layer ? keyframeAt(layer, next)?.start ?? null : null;
      this.syncFrameOnly();
      if (!this.playing) this.timeline.render();
    };
    this.rafId = requestAnimationFrame(tick);
  }

  /* ------------------------------------------------------------------ 帧命令 */

  private runFrameCommand(command: FrameCommand): void {
    const layer = this.selectedLayer();
    if (!layer) {
      toast("Select a layer first");
      return;
    }
    switch (command) {
      case "frame":
        this.insertFrame(layer);
        break;
      case "keyframe":
        this.insertKeyframe(layer, false);
        break;
      case "blank":
        this.insertKeyframe(layer, true);
        break;
      case "clear-keyframe":
        this.clearKeyframe(layer);
        break;
      case "remove-frames":
        this.removeFrames(layer);
        break;
    }
  }

  private insertFrame(layer: Layer): void {
    const frame = this.frame;
    this.edit("Insert frame", () => {
      const containing = keyframeAt(layer, frame);
      if (containing) {
        // 在区间中间插入帧：后续关键帧整体右移一格，当前区间长度 +1
        for (const keyframe of layer.keyframes) {
          if (keyframe.start > frame) keyframe.start += 1;
        }
        containing.length += 1;
        return;
      }
      const last = sortedKeyframes(layer).at(-1);
      if (last) last.length = Math.max(last.length, frame - last.start + 1);
      else layer.keyframes.push(createKeyframe(frame, 1, []));
    });
    this.selectedKeyframeStart = keyframeAt(layer, frame)?.start ?? null;
    this.refresh();
    this.setHint(`Frame inserted at ${frame}`);
  }

  private insertKeyframe(layer: Layer, blank: boolean): void {
    const frame = this.frame;
    if (layer.keyframes.some(keyframe => keyframe.start === frame)) {
      toast("A keyframe already starts here");
      return;
    }
    const previous = keyframeAt(layer, frame);
    const next = sortedKeyframes(layer).find(keyframe => keyframe.start > frame) ?? null;
    const pose = blank ? [] : previous ? resolvedElements(this.doc, layer, frame).elements : [];
    const tween = previous?.tween ?? "none";
    const ease = previous?.ease ?? "linear";
    this.edit(blank ? "Insert blank keyframe" : "Insert keyframe", () => {
      // 新关键帧占据 [frame, next.start)，上一个关键帧收缩到 frame 之前
      if (previous) previous.length = Math.max(1, frame - previous.start);
      layer.keyframes.push(
        createKeyframe(frame, next ? Math.max(1, next.start - frame) : 1, pose.map(cloneElement), { tween, ease })
      );
      layer.keyframes.sort((a, b) => a.start - b.start);
    });
    this.selectedKeyframeStart = frame;
    this.refresh();
    this.setHint(`${blank ? "Blank keyframe" : "Keyframe"} at ${frame}`);
  }

  private clearKeyframe(layer: Layer): void {
    const keyframe = layer.keyframes.find(candidate => candidate.start === this.frame);
    if (!keyframe) {
      toast("No keyframe starts at this frame");
      return;
    }
    this.edit("Clear keyframe", () => {
      const index = layer.keyframes.indexOf(keyframe);
      const previous = index > 0 ? layer.keyframes[index - 1] : null;
      if (previous) previous.length = keyframe.start + keyframe.length - previous.start;
      layer.keyframes = layer.keyframes.filter(candidate => candidate !== keyframe);
    });
    this.selectedKeyframeStart = keyframeAt(layer, this.frame)?.start ?? null;
    this.refresh();
    this.setHint(`Cleared keyframe at ${this.frame}`);
  }

  private removeFrames(layer: Layer): void {
    const range = this.frameRange;
    this.edit("Remove frames", () => {
      const start = range ? Math.min(range.start, range.end) : this.frame;
      const end = range ? Math.max(range.start, range.end) : this.frame;
      const count = end - start + 1;
      for (const keyframe of layer.keyframes) {
        const kfEnd = keyframeEnd(keyframe);
        if (keyframe.start > end) {
          keyframe.start = Math.max(1, keyframe.start - count);
          continue;
        }
        if (kfEnd < start) continue;
        // 与删除区间相交：截掉右侧部分，整体左移
        const newStart = keyframe.start < start ? keyframe.start : start;
        const newEnd = kfEnd > end ? kfEnd - count : start - 1;
        if (newEnd < newStart) {
          keyframe.length = 0;
          continue;
        }
        keyframe.start = newStart;
        keyframe.length = newEnd - newStart + 1;
      }
      layer.keyframes = layer.keyframes.filter(keyframe => keyframe.length > 0).sort((a, b) => a.start - b.start);
    });
    this.frameRange = null;
    this.frame = Math.max(1, Math.min(this.frame, docDuration(this.doc)));
    this.selectedKeyframeStart = keyframeAt(layer, this.frame)?.start ?? null;
    this.refresh();
    this.setHint("Frames removed");
  }

  private applyTween(kind: TweenKind): void {
    const layer = this.selectedLayer();
    const keyframe = layer ? keyframeAt(layer, this.frame) : null;
    if (!layer || !keyframe) {
      toast("Select a layer with a keyframe first");
      return;
    }
    const hasNext = nextKeyframe(layer, keyframe);
    if (kind !== "none" && !hasNext) {
      toast("Add a keyframe after this one to create a tween");
      return;
    }
    this.edit(kind === "none" ? "Remove tween" : `Create ${kind} tween`, () => {
      keyframe.tween = kind;
      if (kind !== "none" && keyframe.ease === "linear") keyframe.ease = "in-out-quad";
    });
    this.refresh();
    this.setHint(kind === "none" ? "Tween removed" : `${kind === "shape" ? "Shape" : "Classic"} tween created`);
  }

  private applyEase(ease: EaseId, curve?: number[]): void {
    const layer = this.selectedLayer();
    const keyframe = layer ? keyframeAt(layer, this.frame) : null;
    if (!keyframe) return;
    this.beginEdit("Change ease");
    keyframe.ease = ease;
    if (curve && curve.length === 4) keyframe.curve = [...curve];
    if (!curve) {
      const preset = EASE_PRESETS.find(candidate => candidate.id === ease);
      if (preset) keyframe.curve = [...preset.curve];
    }
    if (curve) {
      // 曲线拖拽期间只刷新舞台与时间轴，避免重建正在拖动的 canvas
      this.stage.schedule();
      this.timeline.render();
      return;
    }
    this.afterMutation();
    this.commitEdit();
  }

  /* ------------------------------------------------------------------ 图层操作 */

  private addLayer(): void {
    const scene = activeScene(this.doc);
    const name = `Layer ${scene.layers.length + 1}`;
    const layer = createLayer(name, LAYER_COLORS[scene.layers.length % LAYER_COLORS.length], [
      createKeyframe(1, Math.max(1, docDuration(this.doc)), [])
    ]);
    this.edit("New layer", () => {
      scene.layers.unshift(layer);
    });
    this.selectedLayerId = layer.id;
    this.selectedKeyframeStart = 1;
    this.frame = 1;
    this.refresh();
    this.setHint(`Added ${name}`);
  }

  private deleteLayer(layerId: string): void {
    const scene = activeScene(this.doc);
    if (scene.layers.length <= 1) {
      toast("A document needs at least one layer");
      return;
    }
    const index = scene.layers.findIndex(layer => layer.id === layerId);
    if (index < 0) return;
    this.edit("Delete layer", () => {
      scene.layers.splice(index, 1);
    });
    const nextLayer = scene.layers[Math.min(index, scene.layers.length - 1)];
    this.selectedLayerId = nextLayer?.id ?? "";
    this.selectedKeyframeStart = nextLayer ? keyframeAt(nextLayer, this.frame)?.start ?? null : null;
    this.selection = null;
    this.refresh();
    this.setHint("Layer deleted");
  }

  private moveLayer(layerId: string, delta: number): void {
    const scene = activeScene(this.doc);
    const index = scene.layers.findIndex(layer => layer.id === layerId);
    const target = index + delta;
    if (index < 0 || target < 0 || target >= scene.layers.length) return;
    this.edit("Move layer", () => {
      const [layer] = scene.layers.splice(index, 1);
      scene.layers.splice(target, 0, layer);
    });
    this.refresh();
    this.setHint(delta < 0 ? "Moved layer up" : "Moved layer down");
  }

  private toggleLayerFlag(layerId: string, flag: "visible" | "locked"): void {
    const layer = layerById(this.doc, layerId);
    if (!layer) return;
    layer[flag] = !layer[flag];
    this.timeline.render();
    this.stage.render();
    this.panels.render();
    this.setHint(
      `${layer.name} ${
        flag === "visible" ? (layer.visible ? "shown" : "hidden") : layer.locked ? "locked" : "unlocked"
      }`
    );
  }

  private renameLayer(layerId: string, name: string): void {
    const layer = layerById(this.doc, layerId);
    if (!layer) return;
    this.edit("Rename layer", () => (layer.name = name));
    this.refresh();
  }

  private moveKeyframe(layerId: string, fromStart: number, toStart: number): void {
    const layer = layerById(this.doc, layerId);
    if (!layer) return;
    const keyframe = layer.keyframes.find(candidate => candidate.start === fromStart);
    if (!keyframe || toStart === fromStart) {
      this.refresh();
      return;
    }
    const previous = [...layer.keyframes]
      .filter(candidate => candidate !== keyframe && candidate.start < fromStart)
      .sort((a, b) => b.start - a.start)[0];
    const next = nextKeyframe(layer, keyframe);
    const originalEnd = keyframeEnd(keyframe);
    const minTarget = previous ? previous.start + 1 : 1;
    const maxTarget = next ? next.start - 1 : Math.max(originalEnd, toStart);
    const target = Math.max(minTarget, Math.min(toStart, maxTarget));
    this.edit("Move keyframe", () => {
      keyframe.start = target;
      keyframe.length = Math.max(1, (next ? next.start : originalEnd + (target - fromStart)) - target);
      if (previous) previous.length = Math.max(1, target - previous.start);
      layer.keyframes.sort((a, b) => a.start - b.start);
    });
    this.selectedKeyframeStart = keyframe.start;
    this.refresh();
    this.setHint(`Keyframe moved to ${keyframe.start}`);
  }

  private openTimelineMenu(event: MouseEvent, layerId: string, frame: number): void {
    const layer = layerById(this.doc, layerId);
    if (!layer) return;
    const keyframe = layer.keyframes.find(candidate => candidate.start === frame);
    const items: MenuItemSpec[] = [
      { label: "Insert Frame", key: "F5", action: () => this.runFrameCommand("frame") },
      { label: "Insert Keyframe", key: "F6", action: () => this.runFrameCommand("keyframe") },
      { label: "Insert Blank Keyframe", key: "F7", action: () => this.runFrameCommand("blank") },
      {
        label: "Clear Keyframe",
        key: "Shift+F6",
        disabled: !keyframe,
        action: () => this.runFrameCommand("clear-keyframe")
      },
      { label: "Remove Frames", key: "Shift+F5", action: () => this.runFrameCommand("remove-frames") },
      { separator: true },
      {
        label: "Create Classic Tween",
        checked: keyframe?.tween === "classic",
        action: () => this.applyTween("classic")
      },
      { label: "Create Shape Tween", checked: keyframe?.tween === "shape", action: () => this.applyTween("shape") },
      {
        label: "Remove Tween",
        disabled: keyframe?.tween === "none" || !keyframe,
        action: () => this.applyTween("none")
      },
      { separator: true },
      {
        label: layer.locked ? "Unlock Layer" : "Lock Layer",
        action: () => this.toggleLayerFlag(layerId, "locked")
      },
      {
        label: layer.visible ? "Hide Layer" : "Show Layer",
        action: () => this.toggleLayerFlag(layerId, "visible")
      }
    ];
    openMenu(items, { x: event.clientX, y: event.clientY });
  }

  /* ------------------------------------------------------------------ 元素操作 */

  private copySelection(): void {
    const element = this.selectedResolved();
    if (!element) return;
    this.clipboard = cloneElement(element);
    this.setHint(`Copied ${element.name}`);
  }

  private cutSelection(): void {
    this.copySelection();
    this.deleteSelection();
  }

  private pasteSelection(): void {
    if (!this.clipboard) {
      toast("Clipboard is empty");
      return;
    }
    const layer = this.selectedLayer();
    if (!layer) return;
    const element = cloneElement(this.clipboard);
    element.id = createElement("path").id;
    element.x += 24;
    element.y += 24;
    const selection = this.addElement(layer.id, element, "Paste");
    if (selection) this.setSelection({ ...selection, elementId: element.id });
    this.setHint("Pasted");
  }

  private duplicateSelection(): void {
    if (!this.selection) return;
    const element = this.selectedResolved();
    if (!element) return;
    const copy = cloneElement(element);
    copy.id = createElement("path").id;
    copy.x += 24;
    copy.y += 24;
    const selection = this.addElement(this.selection.layerId, copy, "Duplicate");
    if (selection) this.setSelection({ ...selection, elementId: copy.id });
    this.setHint("Duplicated element");
  }

  private deleteSelection(): void {
    if (!this.selection) {
      toast("Select an object on stage first");
      return;
    }
    this.removeElement(this.selection, "Delete");
    this.refresh();
    this.setHint("Deleted element");
  }

  private selectAll(): void {
    const layer = this.selectedLayer();
    const keyframe = layer ? keyframeAt(layer, this.frame) : null;
    if (!layer || !keyframe || keyframe.elements.length === 0) {
      toast("No objects on this layer");
      return;
    }
    this.setSelection({
      layerId: layer.id,
      keyframeStart: keyframe.start,
      elementId: keyframe.elements[0].id
    });
    this.setHint("Selected the first object on this layer");
  }

  private arrange(mode: "front" | "back"): void {
    if (!this.selection) return;
    const found = findElement(this.doc, this.selection.layerId, this.selection.keyframeStart, this.selection.elementId);
    if (!found) return;
    this.edit(mode === "front" ? "Bring to front" : "Send to back", () => {
      const list = found.keyframe.elements;
      const index = list.indexOf(found.element);
      list.splice(index, 1);
      if (mode === "front") list.push(found.element);
      else list.unshift(found.element);
    });
    this.refresh();
  }

  private flip(axis: "x" | "y"): void {
    if (!this.selection) return;
    this.edit(axis === "x" ? "Flip horizontal" : "Flip vertical", () => {
      this.mutateElement(this.selection!, element => {
        if (axis === "x") element.scaleX *= -1;
        else element.scaleY *= -1;
      });
    });
    this.refresh();
  }

  private rotateBy(degrees: number): void {
    if (!this.selection) return;
    this.edit("Rotate element", () => {
      this.mutateElement(this.selection!, element => {
        element.rotation = Math.round(element.rotation + degrees);
      });
    });
    this.refresh();
  }

  private alignSelection(kind: AlignKind): void {
    if (!this.selection) {
      toast("Select an object to align");
      return;
    }
    const element = this.selectedResolved();
    if (!element) return;
    const corners = stageBounds(element);
    const stage = { left: 0, top: 0, right: this.doc.width, bottom: this.doc.height };
    const dx = (() => {
      switch (kind) {
        case "left":
          return stage.left - corners.left;
        case "right":
          return stage.right - corners.right;
        case "hcenter":
          return (stage.left + stage.right) / 2 - (corners.left + corners.right) / 2;
        default:
          return 0;
      }
    })();
    const dy = (() => {
      switch (kind) {
        case "top":
          return stage.top - corners.top;
        case "bottom":
          return stage.bottom - corners.bottom;
        case "vcenter":
          return (stage.top + stage.bottom) / 2 - (corners.top + corners.bottom) / 2;
        default:
          return 0;
      }
    })();
    this.edit("Align to stage", () => {
      this.mutateElement(this.selection!, target => {
        target.x += dx;
        target.y += dy;
      });
    });
    this.refresh();
    this.setHint("Aligned to stage");
  }

  private convertToSymbol(): void {
    const element = this.selectedResolved();
    if (!element || !this.selection) {
      toast("Select an object to convert");
      return;
    }
    const name = `Symbol ${this.doc.symbols.length + 1}`;
    const symbolId = createElement("symbol").id;
    const child = cloneElement(element);
    child.x = 0;
    child.y = 0;
    child.rotation = 0;
    child.scaleX = 1;
    child.scaleY = 1;
    const layer = createLayer("Layer 1", LAYER_COLORS[0], [createKeyframe(1, 1, [child])]);
    const symbol: SymbolDef = { id: symbolId, name, type: "graphic", frames: 1, layers: [layer] };
    const instance = createElement("symbol", {
      name,
      x: element.x,
      y: element.y,
      w: Math.max(40, element.w),
      h: Math.max(40, element.h),
      rotation: element.rotation,
      scaleX: element.scaleX,
      scaleY: element.scaleY,
      alpha: element.alpha,
      symbolId
    });
    const selection = this.selection;
    this.edit("Convert to symbol", () => {
      const found = findElement(this.doc, selection.layerId, selection.keyframeStart, selection.elementId);
      if (!found) return;
      const index = found.keyframe.elements.indexOf(found.element);
      found.keyframe.elements.splice(index, 1, instance);
      this.doc.symbols.push(symbol);
    });
    this.selection = { ...selection, elementId: instance.id };
    this.refresh();
    toast(`${name} created`);
  }

  private breakApart(): void {
    const element = this.selectedResolved();
    if (!element || !this.selection) {
      toast("Select an object to break apart");
      return;
    }
    const selection = this.selection;
    if (element.kind === "symbol") {
      const symbol = symbolById(this.doc, element.symbolId);
      if (!symbol) return;
      const radians = (element.rotation * Math.PI) / 180;
      const cos = Math.cos(radians);
      const sin = Math.sin(radians);
      const children: Element[] = [];
      for (const layer of symbol.layers) {
        const { elements } = resolvedElements(this.doc, layer, 1);
        for (const child of elements) {
          const copy = cloneElement(child);
          const localX = child.x * element.scaleX;
          const localY = child.y * element.scaleY;
          copy.x = element.x + localX * cos - localY * sin;
          copy.y = element.y + localX * sin + localY * cos;
          copy.scaleX = child.scaleX * element.scaleX;
          copy.scaleY = child.scaleY * element.scaleY;
          copy.rotation = child.rotation + element.rotation;
          copy.alpha = child.alpha * element.alpha;
          children.push(copy);
        }
      }
      this.edit("Break apart", () => {
        const found = findElement(this.doc, selection.layerId, selection.keyframeStart, selection.elementId);
        if (!found) return;
        const index = found.keyframe.elements.indexOf(found.element);
        found.keyframe.elements.splice(index, 1, ...children);
      });
      this.selection = children[0]
        ? { layerId: selection.layerId, keyframeStart: selection.keyframeStart, elementId: children[0].id }
        : null;
    } else if (element.kind === "ellipse" || element.kind === "star" || element.kind === "rect") {
      const points =
        element.kind === "star"
          ? starPolygon(element.w, element.h)
          : element.kind === "ellipse"
          ? Array.from({ length: 32 }, (_, index) => {
              const angle = (index / 32) * Math.PI * 2;
              return { x: Math.cos(angle) * (element.w / 2), y: Math.sin(angle) * (element.h / 2) };
            })
          : [
              { x: -element.w / 2, y: -element.h / 2 },
              { x: element.w / 2, y: -element.h / 2 },
              { x: element.w / 2, y: element.h / 2 },
              { x: -element.w / 2, y: element.h / 2 }
            ];
      const path = createElement("path", {
        name: `${element.name} path`,
        x: element.x,
        y: element.y,
        w: element.w,
        h: element.h,
        points,
        closed: true,
        fill: element.fill,
        gradient: element.gradient,
        stroke: element.stroke,
        strokeWidth: element.strokeWidth,
        rotation: element.rotation,
        scaleX: element.scaleX,
        scaleY: element.scaleY,
        alpha: element.alpha
      });
      this.edit("Break apart", () => {
        const found = findElement(this.doc, selection.layerId, selection.keyframeStart, selection.elementId);
        if (!found) return;
        const index = found.keyframe.elements.indexOf(found.element);
        found.keyframe.elements.splice(index, 1, path);
      });
      this.selection = { ...selection, elementId: path.id };
    } else {
      toast("This object is already editable point by point");
      return;
    }
    this.refresh();
    this.setHint("Broken apart into editable shapes");
  }

  private placeSymbol(symbolId: string): void {
    const symbol = symbolById(this.doc, symbolId);
    const layer = this.selectedLayer();
    if (!symbol || !layer) {
      toast("Select a layer first");
      return;
    }
    const displays = symbol.layers.flatMap(symbolLayer => symbolLayer.keyframes.flatMap(keyframe => keyframe.elements));
    const width = displays.reduce((max, element) => Math.max(max, element.w), 100);
    const height = displays.reduce((max, element) => Math.max(max, element.h), 100);
    const instance = createElement("symbol", {
      name: symbol.name,
      x: this.doc.width / 2,
      y: this.doc.height / 2,
      w: width,
      h: height,
      symbolId,
      loop: "loop",
      firstFrame: 1
    });
    const selection = this.addElement(layer.id, instance, "Place symbol");
    if (selection) this.setSelection(selection);
    this.setHint(`Placed ${symbol.name} on stage`);
  }

  private newScene(): void {
    const id = createElement("path").id;
    const layer = createLayer("Layer 1", LAYER_COLORS[0], [createKeyframe(1, 24, [])]);
    this.edit("New scene", () => {
      this.doc.scenes.push({ id, name: `Scene ${this.doc.scenes.length + 1}`, layers: [layer] });
      this.doc.activeScene = this.doc.scenes.length - 1;
    });
    this.selectedLayerId = layer.id;
    this.selection = null;
    this.frame = 1;
    this.selectedKeyframeStart = 1;
    this.refresh();
    this.setHint("Scene created");
  }

  /* ------------------------------------------------------------------ 文件 */

  private makeFileInput(): HTMLInputElement {
    const input = q<HTMLInputElement>("#ac-open-file");
    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      if (!file) return;
      const text = await file.text();
      try {
        const doc = parseDoc(text);
        this.doc = doc;
        this.selectedLayerId = activeScene(doc).layers[0]?.id ?? "";
        this.selectedKeyframeStart = 1;
        this.selection = null;
        this.frame = 1;
        this.history = [this.snapshot("Opened document")];
        this.historyIndex = 0;
        this.refresh();
        toast(`Opened ${file.name}`);
      } catch {
        toast("That file is not an AniCraft document", "warn");
      } finally {
        input.value = "";
      }
    });
    return input;
  }

  private newDocument(): void {
    this.doc = createEmptyDoc();
    this.selectedLayerId = activeScene(this.doc).layers[0]?.id ?? "";
    this.selectedKeyframeStart = 1;
    this.selection = null;
    this.frame = 1;
    this.history = [this.snapshot("New document")];
    this.historyIndex = 0;
    this.zoom = this.stage.fitZoom();
    this.zoomMode = "fit";
    this.refresh();
    this.setHint("New document created — draw something on the stage");
  }

  private openDocument(): void {
    this.fileInput.click();
  }

  private saveDocument(): void {
    const blob = new Blob([serializeDoc(this.doc)], { type: "application/json" });
    this.download(blob, `${slug(this.doc.name)}.anicraft`);
    this.setHint("Saved as .anicraft");
    toast("Project saved");
  }

  private exportPng(): void {
    const canvas = renderFrame(this.doc, this.frame, 1);
    canvas.toBlob(blob => {
      if (!blob) return;
      this.download(blob, `${slug(this.doc.name)}-frame-${this.frame}.png`);
      this.setHint(`Exported PNG frame ${this.frame}`);
    }, "image/png");
  }

  private exportSvg(): void {
    const svg = frameToSvg(this.doc, this.frame);
    this.download(new Blob([svg], { type: "image/svg+xml" }), `${slug(this.doc.name)}-frame-${this.frame}.svg`);
    this.setHint(`Exported SVG frame ${this.frame}`);
  }

  private exportSequence(): void {
    const duration = docDuration(this.doc);
    for (let frame = 1; frame <= Math.min(duration, 48); frame++) {
      const canvas = renderFrame(this.doc, frame, 1);
      canvas.toBlob(blob => {
        if (blob) this.download(blob, `${slug(this.doc.name)}-${String(frame).padStart(4, "0")}.png`);
      }, "image/png");
    }
    this.setHint(`Exporting ${Math.min(duration, 48)} PNG frames`);
    toast("PNG sequence export started");
  }

  private download(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /* ------------------------------------------------------------------ 历史 */

  private undo(): void {
    if (this.historyIndex <= 0) {
      toast("Nothing to undo");
      return;
    }
    this.historyIndex -= 1;
    this.restoreHistory(this.history[this.historyIndex]);
    this.setHint(`Undo: ${this.history[this.historyIndex + 1]?.label ?? ""}`);
  }

  private redo(): void {
    if (this.historyIndex >= this.history.length - 1) {
      toast("Nothing to redo");
      return;
    }
    this.historyIndex += 1;
    this.restoreHistory(this.history[this.historyIndex]);
    this.setHint(`Redo: ${this.history[this.historyIndex].label}`);
  }

  private selectHistory(index: number): void {
    const step = this.history[index];
    if (!step) return;
    this.historyIndex = index;
    this.restoreHistory(step);
  }

  private restoreHistory(step: HistoryStep): void {
    const previousSelection = this.selection ? { ...this.selection } : null;
    this.doc = cloneDoc(step.doc);
    this.frame = Math.min(Math.max(1, step.frame), docDuration(this.doc));
    const layerExists = activeScene(this.doc).layers.some(layer => layer.id === step.layerId);
    this.selectedLayerId = layerExists ? step.layerId : activeScene(this.doc).layers[0]?.id ?? "";
    const selectionStillExists =
      previousSelection !== null &&
      findElement(this.doc, previousSelection.layerId, previousSelection.keyframeStart, previousSelection.elementId) !==
        null;
    this.selection = selectionStillExists ? previousSelection : step.selection ? { ...step.selection } : null;
    this.selectedKeyframeStart = this.selection?.keyframeStart ?? step.keyframeStart;
    this.refresh();
  }

  /* ------------------------------------------------------------------ 帮助 */

  private showShortcuts(): void {
    const rows: Array<[string, string]> = [
      ["Enter / Space", "Play or stop"],
      [", / .", "Step one frame back / forward"],
      ["F5 / F6 / F7", "Frame / Keyframe / Blank keyframe"],
      ["Shift+F5 / Shift+F6", "Remove frames / Clear keyframe"],
      ["F8", "Convert selection to symbol"],
      ["V A Q L P T N R O S Y B K I E H Z", "Tool shortcuts"],
      ["Ctrl+Z / Ctrl+Shift+Z", "Undo / Redo"],
      ["Ctrl+K", "Command palette"],
      ["Ctrl+S / Ctrl+O / Ctrl+N", "Save / Open / New document"],
      ["Ctrl+D / Delete", "Duplicate / Delete selection"],
      ["Ctrl+B", "Break apart"],
      ["Alt+O", "Toggle onion skin"],
      ["Ctrl+0 / Ctrl+±", "Fit in window / Zoom in-out"]
    ];
    const body = el("div", "ac-shortcuts");
    for (const [keys, label] of rows) {
      const row = el("div", "ac-shortcuts__row");
      row.appendChild(el("kbd", "ac-shortcuts__keys", keys));
      row.appendChild(el("span", "ac-shortcuts__label", label));
      body.appendChild(row);
    }
    openModal({ title: "Keyboard Shortcuts", subtitle: "AniCraft · LiteGUI", body, width: 460 });
  }

  private showAbout(): void {
    const body = el("div", "ac-about");
    body.innerHTML = `
      <p><strong>AniCraft</strong> — a 2D vector animation studio recreated with LiteGUI.</p>
      <p>Draw on the stage, key frames on the timeline and tween them with easing curves.</p>
      <p class="ac-about__meta">Sample scene: hills, sun, star and a bouncing ball, 48 frames at 24 fps.</p>
      <p class="ac-about__meta">Reference: getartcraft.com/apps/anicraft</p>
    `;
    openModal({ title: "About AniCraft", body, width: 420 });
  }

  private focusProperties(): void {
    this.setHint("Document & frame properties are in the Properties panel");
    this.panels.render();
  }

  private focusPanels(): void {
    this.setHint("Panels are on the right");
    this.panels.render();
  }

  private resetWorkspace(): void {
    this.timelineZoom = 100;
    this.frameRange = null;
    this.setSelection(null);
    this.fitZoom();
    this.refresh();
    this.setHint("Workspace reset");
  }

  /* ------------------------------------------------------------------ 全局事件 */

  private bindGlobalEvents(): void {
    q<HTMLSelectElement>("#ac-scene").addEventListener("change", event => {
      this.doc.activeScene = Number((event.target as HTMLSelectElement).value);
      const layer = activeScene(this.doc).layers[0];
      this.selectedLayerId = layer?.id ?? "";
      this.selection = null;
      this.frame = 1;
      this.selectedKeyframeStart = layer ? keyframeAt(layer, 1)?.start ?? null : null;
      this.refresh();
    });

    q<HTMLInputElement>("#ac-onion").addEventListener("change", event => {
      this.setOnion((event.target as HTMLInputElement).checked);
    });

    q<HTMLSelectElement>("#ac-zoom-select").addEventListener("change", event => {
      const value = (event.target as HTMLSelectElement).value;
      if (value === "fit") this.fitZoom();
      else this.setZoom(Number(value));
    });

    const splitter = q<HTMLElement>("#ac-splitter");
    splitter.addEventListener("pointerdown", event => {
      event.preventDefault();
      splitter.setPointerCapture(event.pointerId);
      const slot = q<HTMLElement>("#ac-timeline-slot");
      const startY = event.clientY;
      const startHeight = slot.getBoundingClientRect().height;
      const move = (moveEvent: PointerEvent) => {
        const next = Math.max(160, Math.min(window.innerHeight - 240, startHeight - (moveEvent.clientY - startY)));
        slot.style.height = `${Math.round(next)}px`;
        this.stage.render();
      };
      const up = () => {
        splitter.removeEventListener("pointermove", move);
        splitter.removeEventListener("pointerup", up);
        this.timeline.render();
      };
      splitter.addEventListener("pointermove", move);
      splitter.addEventListener("pointerup", up);
    });

    document.addEventListener("keydown", this.onKeyDown);

    window.addEventListener("pagehide", () => {
      if (this.rafId) cancelAnimationFrame(this.rafId);
    });

    this.stage.canvas.addEventListener("dblclick", () => {
      if (this.tool === "select" || this.tool === "subselect") {
        const element = this.selectedResolved();
        if (element?.kind === "text") {
          const value = window.prompt("Text", element.text);
          if (value !== null) {
            this.edit("Edit text", () => this.mutateSelected(target => (target.text = value)));
            this.refresh();
          }
        }
      }
    });

    const stopPlayback = () => {
      if (this.playing) this.togglePlay();
    };
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) stopPlayback();
    });
  }

  private onKeyDown = (event: KeyboardEvent) => {
    const target = event.target as HTMLElement;
    const typing =
      target.matches('input:not([type="checkbox"]):not([type="range"]), select, textarea') || target.isContentEditable;
    const modifier = event.ctrlKey || event.metaKey;

    if (event.key === "Escape") {
      if (document.querySelector(".ac-modal-backdrop")) return;
      if (this.palette.isOpen) return;
      if (this.menubar.isOpen) return;
      closeMenu();
      if (!this.stage.cancelPending()) {
        this.setSelection(null);
      }
      return;
    }
    if (modifier && event.key.toLowerCase() === "k") {
      event.preventDefault();
      this.palette.toggle();
      return;
    }
    if (modifier && event.shiftKey && event.key.toLowerCase() === "e") {
      event.preventDefault();
      this.exportPng();
      return;
    }
    if (modifier && event.key.toLowerCase() === "s") {
      event.preventDefault();
      this.saveDocument();
      return;
    }
    if (typing) return;

    if (modifier && event.key.toLowerCase() === "z") {
      event.preventDefault();
      if (event.shiftKey) this.redo();
      else this.undo();
      return;
    }
    if (modifier && event.key.toLowerCase() === "y") {
      event.preventDefault();
      this.redo();
      return;
    }
    if (modifier && event.key.toLowerCase() === "o") {
      event.preventDefault();
      this.openDocument();
      return;
    }
    if (modifier && event.key.toLowerCase() === "n") {
      event.preventDefault();
      this.newDocument();
      return;
    }
    if (modifier && event.key.toLowerCase() === "d") {
      event.preventDefault();
      this.duplicateSelection();
      return;
    }
    if (modifier && event.key.toLowerCase() === "b") {
      event.preventDefault();
      this.breakApart();
      return;
    }
    if (modifier && event.key.toLowerCase() === "a") {
      event.preventDefault();
      if (event.shiftKey) this.setSelection(null);
      else this.selectAll();
      return;
    }
    if (modifier && event.key.toLowerCase() === "c") {
      this.copySelection();
      return;
    }
    if (modifier && event.key.toLowerCase() === "x") {
      this.cutSelection();
      return;
    }
    if (modifier && event.key.toLowerCase() === "v") {
      this.pasteSelection();
      return;
    }
    if (modifier && (event.key === "=" || event.key === "+")) {
      event.preventDefault();
      this.setZoom(this.zoom + 25);
      return;
    }
    if (modifier && event.key === "-") {
      event.preventDefault();
      this.setZoom(this.zoom - 25);
      return;
    }
    if (modifier && event.key === "0") {
      event.preventDefault();
      this.fitZoom();
      return;
    }
    if (modifier && event.key === "1") {
      event.preventDefault();
      this.setZoom(100);
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      this.togglePlay();
      return;
    }
    if (event.key === "," || event.key === "ArrowLeft") {
      event.preventDefault();
      this.setFrame(this.frame - 1);
      return;
    }
    if (event.key === "." || event.key === "ArrowRight") {
      event.preventDefault();
      this.setFrame(this.frame + 1);
      return;
    }
    if (event.key === "Home") {
      this.setFrame(1);
      return;
    }
    if (event.key === "End") {
      this.setFrame(docDuration(this.doc));
      return;
    }
    if (event.key === "F5") {
      event.preventDefault();
      if (event.shiftKey) this.runFrameCommand("remove-frames");
      else this.runFrameCommand("frame");
      return;
    }
    if (event.key === "F6") {
      event.preventDefault();
      if (event.shiftKey) this.runFrameCommand("clear-keyframe");
      else this.runFrameCommand("keyframe");
      return;
    }
    if (event.key === "F7") {
      event.preventDefault();
      this.runFrameCommand("blank");
      return;
    }
    if (event.key === "F8") {
      event.preventDefault();
      this.convertToSymbol();
      return;
    }
    if (event.key === "F1") {
      event.preventDefault();
      this.showShortcuts();
      return;
    }
    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      this.deleteSelection();
      return;
    }
    if (event.altKey && event.key.toLowerCase() === "o") {
      event.preventDefault();
      this.setOnion(!this.onion);
      return;
    }
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const tool = TOOLS.find(candidate => candidate.key.toLowerCase() === event.key.toLowerCase());
    if (tool) {
      event.preventDefault();
      this.setTool(tool.id);
    }
  };
}

/* ------------------------------------------------------------------ 工具函数 */

function stageBounds(element: Element): { left: number; top: number; right: number; bottom: number } {
  const radians = (element.rotation * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const hw = element.w / 2;
  const hh = element.h / 2;
  const xs: number[] = [];
  const ys: number[] = [];
  for (const [lx, ly] of [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh]
  ] as const) {
    const sx = lx * element.scaleX;
    const sy = ly * element.scaleY;
    xs.push(element.x + sx * cos - sy * sin);
    ys.push(element.y + sx * sin + sy * cos);
  }
  return { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
}

function slug(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "anicraft"
  );
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

const app = new AniCraftApp();
app.start();
