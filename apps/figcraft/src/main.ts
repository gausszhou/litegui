/**
 * FigCraft 应用入口：外壳（顶栏 / 工具栏 / 状态栏）、命令、快捷键、
 * 撤销栈、本地持久化、原型演示与导出。
 *
 * 画布交互在 stage.ts，检查器在 panels.ts，这里把它们接起来。
 */

import "@gausszhou/litegui-components/style.css";
import "./style.css";

import {
  Container, HeaderBar, MenuBar 
} from "@gausszhou/litegui-components";
import {
  TYPE_LABEL,
  cloneNode,
  createDocument,
  createInstance,
  createNode,
  currentPage,
  defaultAutoLayout,
  deserializeDocument,
  findNode,
  findParent,
  isContainer,
  round,
  serializeDocument,
  unionRects,
  uid,
  type AlignMode,
  type DistributeMode,
  type DocNode,
  type EditorMode,
  type FigDocument,
  type FigPage,
  type FigVariable,
  type Rect,
  type ThemeMode,
  type Tool,
  type VariableMode
} from "./model";
import { CanvasStage, type StageHost } from "./stage";
import { Sidebars, type PanelHost, type UiState } from "./panels";
import { icon } from "./icons";
import { createRidgelineDocument } from "./demo";
import {
  copyToClipboard,
  openCommandPalette,
  openDialog,
  openMenu,
  toPopupItems,
  promptText,
  showToast,
  type MenuItem,
  type PaletteCommand
} from "./overlay";
import { downloadPng, downloadText, frameToSvg } from "./codegen";
import { renderNode } from "./render";

const AUTOSAVE_KEY = "figcraft.autosave.v1";

const TOOL_LABEL: Record<Tool, string> = {
  move: "移动",
  hand: "抓手",
  frame: "画板",
  rect: "矩形",
  ellipse: "椭圆",
  line: "直线",
  pen: "钢笔",
  text: "文本",
  comment: "评论",
  zoom: "缩放"
};

const TOOL_KEYS: Record<string, Tool> = {
  v: "move",
  h: "hand",
  f: "frame",
  r: "rect",
  o: "ellipse",
  l: "line",
  p: "pen",
  t: "text",
  c: "comment",
  z: "zoom"
};

interface Snapshot {
  doc: string;
  selection: string[];
  label: string;
}

interface StoredState {
  doc: string;
  theme?: ThemeMode;
  ui?: Partial<UiState>;
}

export class FigCraftApp implements StageHost, PanelHost {
  doc: FigDocument;
  selection: string[] = [];
  tool: Tool = "move";
  mode: EditorMode = "design";
  theme: ThemeMode = "dark";
  ui: UiState = { leftTab: "file", rightTab: "design", layersQuery: "", codeTab: "css", assetQuery: "" };

  private stage!: CanvasStage;
  private sidebars!: Sidebars;
  private topbar!: HeaderBar;
  private railEl!: HTMLElement;
  private bottomEl!: HTMLElement;
  private statusEl!: HTMLElement;
  private canvasHost!: HTMLElement;
  private fileTabLabel!: HTMLElement;
  private history: Snapshot[] = [];
  private future: Snapshot[] = [];
  private pending: Snapshot | null = null;
  private saveTimer = 0;
  private fileInput!: HTMLInputElement;
  private presentation: { root: HTMLElement; cleanup: () => void } | null = null;
  private lastSavedAt = 0;

  constructor() {
    this.doc = this.loadStoredDocument() ?? createRidgelineDocument();
    this.theme = (document.documentElement.dataset.theme as ThemeMode) || "dark";
  }

  get page(): FigPage {
    return currentPage(this.doc);
  }

  get zoom(): number {
    return this.stage?.zoom ?? 1;
  }

  /* ------------------------------------------------------------------ */
  /* 启动                                                                */
  /* ------------------------------------------------------------------ */

  start(): void {
    const app = document.querySelector<HTMLElement>("#app");
    if (!app) throw new Error("缺少 #app 挂载点");
    const container = new Container({ parent: app });
container.root.innerHTML = `
      <div class="fc-app">
        <div class="fc-topbar-slot" id="fc-topbar"></div>
        <div class="fc-body">
          <nav class="fc-rail" id="fc-rail"></nav>
          <aside class="fc-sidebar" id="fc-sidebar-left"></aside>
          <main class="fc-canvas-host" id="fc-canvas-host"></main>
          <aside class="fc-inspector-panel" id="fc-sidebar-right"></aside>
        </div>
        <div class="fc-bottombar" id="fc-bottombar"></div>
        <footer class="fc-status" id="fc-status"></footer>
      </div>`;
    document.documentElement.dataset.theme = this.theme;
    this.canvasHost = app.querySelector<HTMLElement>("#fc-canvas-host")!;
    this.statusEl = app.querySelector<HTMLElement>("#fc-status")!;
    this.buildTopbar();
    this.buildRail();

    this.stage = new CanvasStage(this.canvasHost, this);
    this.sidebars = new Sidebars(
      app.querySelector<HTMLElement>("#fc-sidebar-left")!,
      app.querySelector<HTMLElement>("#fc-sidebar-right")!,
      this
    );
    this.buildBottomBar();
    this.sidebars.render();
    this.stage.render();
    this.notifyChrome();
    requestAnimationFrame(() => this.stage.zoomToFit());
    this.buildFileInput();
    this.bindKeys();
    this.scheduleAutosave();
  }

  private buildFileInput(): void {
    this.fileInput = document.createElement("input");
    this.fileInput.type = "file";
    this.fileInput.accept = ".json,.figcraft,application/json";
    this.fileInput.hidden = true;
    this.fileInput.addEventListener("change", () => {
      const file = this.fileInput.files?.[0];
      if (file) void this.openFile(file);
      this.fileInput.value = "";
    });
    document.body.appendChild(this.fileInput);
  }

  /* ------------------------------------------------------------------ */
  /* 外壳                                                                */
  /* ------------------------------------------------------------------ */

  private buildTopbar(): void {
    const slot = document.querySelector<HTMLElement>("#fc-topbar")!;
    this.topbar = new HeaderBar({ id: "fc-topbar-bar", className: "fc-topbar", variant: "topbar" });
    this.topbar.appendTo(slot);

    const logo = document.createElement("button");
    logo.type = "button";
    logo.className = "fc-logo";
    logo.innerHTML = icon("logo", 24);
    logo.title = "FigCraft 菜单";
    logo.addEventListener("click", () => this.openMainMenu(logo));
    this.topbar.left.appendChild(logo);

    const menus = document.createElement("div");
    menus.className = "fc-menubar";
    const menuDefs: Array<[string, () => MenuItem[]]> = [
      ["文件", () => this.fileMenu()],
      ["编辑", () => this.editMenu()],
      ["视图", () => this.viewMenu()],
      ["对象", () => this.objectMenu()],
      ["帮助", () => this.helpMenu()]
    ];
    const bar = new MenuBar({
      className: "fc-menubar-nav",
      itemClassName: "fc-menubar__item",
      menuOptions: { className: "fc-popup-menu", minWidth: 210, placement: "bottom-start" },
      menus: menuDefs.map(([label, items]) => ({ id: label, label, items: () => toPopupItems(items()) }))
    });
    menus.appendChild(bar.root);
    this.topbar.left.appendChild(menus);

    const fileTab = document.createElement("button");
    fileTab.type = "button";
    fileTab.className = "fc-file-tab";
    fileTab.innerHTML = `${icon("component", 13)}<span class="fc-file-tab__name"></span><span class="fc-file-tab__chevron">${icon(
      "chevronDown",
      10
    )}</span>`;
    fileTab.addEventListener("click", event => {
      openMenu(
        fileTab,
        [
          { header: "当前文件" },
          { label: "重命名文件…", icon: "text", action: () => void this.renameDocument() },
          { label: "保存到本地", icon: "download", shortcut: "⌘S", action: () => this.saveDocument() },
          { label: "打开文件…", icon: "upload", shortcut: "⌘O", action: () => this.fileInput.click() },
          { separator: true },
          { label: "重置为示例文件", icon: "reset", action: () => this.resetDemo() }
        ],
        { width: 240 }
      );
      void event;
    });
    this.topbar.left.appendChild(fileTab);
    this.fileTabLabel = fileTab.querySelector<HTMLElement>(".fc-file-tab__name")!;

    const plus = document.createElement("button");
    plus.type = "button";
    plus.className = "fc-top-icon fc-top-plus";
    plus.innerHTML = icon("plus", 14);
    plus.title = "新建";
    plus.addEventListener("click", () => {
      openMenu(plus, [
        { label: "新建文件", icon: "frame", action: () => void this.newDocument() },
        { label: "新建页面", icon: "pages", action: () => this.addPage() },
        { label: "新建画板", icon: "frame", shortcut: "F", action: () => this.setTool("frame") },
        { label: "新建矩形", icon: "rect", shortcut: "R", action: () => this.setTool("rect") }
      ]);
    });
    this.topbar.left.appendChild(plus);

    const right = this.topbar.right;
    const theme = document.createElement("button");
    theme.type = "button";
    theme.className = "fc-top-icon";
    theme.title = "切换明暗主题";
    theme.dataset.themeToggle = "true";
    theme.innerHTML = icon(this.theme === "dark" ? "sun" : "moon", 15);
    theme.addEventListener("click", () => this.toggleTheme());
    right.appendChild(theme);

    const help = document.createElement("button");
    help.type = "button";
    help.className = "fc-top-icon";
    help.title = "帮助与快捷键";
    help.innerHTML = icon("help", 15);
    help.addEventListener("click", () => this.showShortcuts());
    right.appendChild(help);

    this.updateFileTabLabel();
  }

  private buildRail(): void {
    this.railEl = document.querySelector<HTMLElement>("#fc-rail")!;
    const tabs: Array<{ id: UiState["leftTab"]; label: string; glyph: string; title: string }> = [
      { id: "file", label: "文件", glyph: "pages", title: "文件与图层" },
      { id: "assets", label: "资源", glyph: "assets", title: "组件资源" },
      { id: "variables", label: "变量", glyph: "variables", title: "设计变量" }
    ];
    for (const tab of tabs) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `fc-rail__item${this.ui.leftTab === tab.id ? " is-active" : ""}`;
      button.dataset.rail = tab.id;
      button.title = tab.title;
      button.innerHTML = `${icon(tab.glyph, 17)}<span>${tab.label}</span>`;
      button.addEventListener("click", () => {
        this.ui.leftTab = tab.id;
        this.updateRail();
        this.sidebars.render();
      });
      this.railEl.appendChild(button);
    }
    const foot = document.createElement("div");
    foot.className = "fc-rail__foot";
    const help = document.createElement("button");
    help.type = "button";
    help.className = "fc-rail__item fc-rail__item--foot";
    help.title = "命令面板 (⌘K)";
    help.innerHTML = `${icon("command", 16)}<span>命令</span>`;
    help.addEventListener("click", () => this.openPalette());
    foot.appendChild(help);
    this.railEl.appendChild(foot);
  }

  private updateRail(): void {
    for (const button of Array.from(this.railEl.querySelectorAll<HTMLElement>("[data-rail]"))) {
      button.classList.toggle("is-active", button.dataset.rail === this.ui.leftTab);
    }
  }

  private buildBottomBar(): void {
    this.bottomEl = document.querySelector<HTMLElement>("#fc-bottombar")!;
    const groups: Array<Array<{ tool: Tool; glyph: string; label: string; key: string }>> = [
      [
        { tool: "move", glyph: "move", label: "移动", key: "V" },
        { tool: "hand", glyph: "hand", label: "抓手", key: "H" }
      ],
      [
        { tool: "frame", glyph: "frame", label: "画板", key: "F" },
        { tool: "rect", glyph: "rect", label: "矩形", key: "R" },
        { tool: "ellipse", glyph: "ellipse", label: "椭圆", key: "O" },
        { tool: "line", glyph: "line", label: "直线", key: "L" }
      ],
      [
        { tool: "pen", glyph: "pen", label: "钢笔", key: "P" },
        { tool: "text", glyph: "text", label: "文本", key: "T" },
        { tool: "comment", glyph: "comment", label: "评论", key: "C" }
      ]
    ];
    const bar = document.createElement("div");
    bar.className = "fc-toolbar-pill";
    for (const group of groups) {
      const cluster = document.createElement("div");
      cluster.className = "fc-toolbar-pill__group";
      for (const tool of group) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = `fc-tool${this.tool === tool.tool ? " is-active" : ""}`;
        button.dataset.toolButton = tool.tool;
        button.title = `${tool.label} (${tool.key})`;
        button.innerHTML = icon(tool.glyph, 17);
        button.addEventListener("click", () => this.setTool(tool.tool));
        cluster.appendChild(button);
      }
      bar.appendChild(cluster);
    }
    const extra = document.createElement("div");
    extra.className = "fc-toolbar-pill__group";
    const componentButton = document.createElement("button");
    componentButton.type = "button";
    componentButton.className = "fc-tool";
    componentButton.title = "创建组件 (⌘⌥K)";
    componentButton.innerHTML = icon("component", 16);
    componentButton.addEventListener("click", () => this.createComponent());
    const layoutButton = document.createElement("button");
    layoutButton.type = "button";
    layoutButton.className = "fc-tool";
    layoutButton.title = "自动布局 (⇧A)";
    layoutButton.innerHTML = icon("layoutColumn", 16);
    layoutButton.addEventListener("click", () => this.addAutoLayout());
    extra.append(componentButton, layoutButton);
    bar.appendChild(extra);

    const rightGroup = document.createElement("div");
    rightGroup.className = "fc-toolbar-pill__group fc-toolbar-pill__group--right";
    const dev = document.createElement("button");
    dev.type = "button";
    dev.className = `fc-tool${this.mode === "dev" ? " is-active" : ""}`;
    dev.dataset.devToggle = "true";
    dev.title = "开发模式";
    dev.innerHTML = icon("dev", 16);
    dev.addEventListener("click", () => this.toggleDevMode());
    rightGroup.appendChild(dev);
    const help = document.createElement("button");
    help.type = "button";
    help.className = "fc-tool";
    help.title = "帮助";
    help.innerHTML = icon("help", 16);
    help.addEventListener("click", () => this.showShortcuts());
    rightGroup.appendChild(help);
    bar.appendChild(rightGroup);

    const zoom = document.createElement("button");
    zoom.type = "button";
    zoom.className = "fc-zoom-chip";
    zoom.id = "fc-zoom-chip";
    zoom.innerHTML = `${icon("zoom", 13)}<span class="fc-zoom-chip__value">100%</span>`;
    zoom.addEventListener("click", () => this.openZoomMenu(zoom));
    this.bottomEl.appendChild(zoom);
    this.bottomEl.appendChild(bar);
  }

  private openZoomMenu(anchor: HTMLElement): void {
    openMenu(anchor, [
      { label: "放大", icon: "zoomIn", shortcut: "⌘+", action: () => this.stage.zoomIn() },
      { label: "缩小", icon: "zoomOut", shortcut: "⌘-", action: () => this.stage.zoomOut() },
      { separator: true },
      { label: "100%", action: () => this.setZoom(1) },
      { label: "200%", action: () => this.setZoom(2) },
      { label: "50%", action: () => this.setZoom(0.5) },
      { separator: true },
      { label: "适配画布", icon: "fit", shortcut: "⌘0", action: () => this.zoomToFit() },
      { label: "缩放到选区", icon: "target", shortcut: "⌘2", action: () => this.zoomToSelection() }
    ]);
  }

  private updateToolButtons(): void {
    for (const button of Array.from(this.bottomEl.querySelectorAll<HTMLElement>("[data-tool-button]"))) {
      button.classList.toggle("is-active", button.dataset.toolButton === this.tool);
    }
  }

  private updateFileTabLabel(): void {
    if (this.fileTabLabel) this.fileTabLabel.textContent = this.doc.name;
  }

  /* ------------------------------------------------------------------ */
  /* 菜单                                                                */
  /* ------------------------------------------------------------------ */

  private openMainMenu(anchor: HTMLElement): void {
    openMenu(
      anchor,
      [
        ...this.fileMenu(),
        { separator: true },
        { header: "编辑" },
        ...this.editMenu().slice(1),
        { separator: true },
        { header: "视图" },
        ...this.viewMenu().slice(1)
      ],
      { width: 250 }
    );
  }

  private fileMenu(): MenuItem[] {
    return [
      { header: "文件" },
      { label: "新建文件", icon: "frame", action: () => void this.newDocument() },
      { label: "打开文件…", icon: "upload", shortcut: "⌘O", action: () => this.fileInput.click() },
      { label: "保存到本地", icon: "download", shortcut: "⌘S", action: () => this.saveDocument() },
      { separator: true },
      { label: "导出当前画板 SVG…", icon: "export", action: () => this.exportSelected("svg") },
      { label: "导出当前画板 PNG…", icon: "image", action: () => this.exportSelected("png") },
      { separator: true },
      { label: "分享链接", icon: "link", action: () => this.share() },
      { label: "重置为示例文件", icon: "reset", action: () => this.resetDemo() }
    ];
  }

  private editMenu(): MenuItem[] {
    return [
      { header: "编辑" },
      { label: "撤销", icon: "undo", shortcut: "⌘Z", disabled: !this.history.length, action: () => this.undo() },
      { label: "重做", icon: "redo", shortcut: "⇧⌘Z", disabled: !this.future.length, action: () => this.redo() },
      { separator: true },
      { label: "创建副本", icon: "duplicate", shortcut: "⌘D", action: () => this.duplicateSelection() },
      { label: "删除", icon: "trash", shortcut: "⌫", action: () => this.deleteSelection() },
      { label: "全选", icon: "grid", shortcut: "⌘A", action: () => this.selectAll() },
      { label: "取消选择", icon: "close", shortcut: "Esc", action: () => this.setSelection([]) }
    ];
  }

  private viewMenu(): MenuItem[] {
    return [
      { header: "视图" },
      { label: "适配画布", icon: "fit", shortcut: "⌘0", action: () => this.zoomToFit() },
      { label: "100%", shortcut: "⌘1", action: () => this.setZoom(1) },
      { label: "缩放到选区", icon: "target", shortcut: "⌘2", action: () => this.zoomToSelection() },
      { separator: true },
      { label: this.theme === "dark" ? "浅色主题" : "深色主题", icon: this.theme === "dark" ? "sun" : "moon", action: () => this.toggleTheme() },
      { label: "命令面板…", icon: "command", shortcut: "⌘K", action: () => this.openPalette() },
      { label: "原型模式", icon: "prototype", checked: this.mode === "prototype", action: () => this.setMode("prototype") },
      { label: "开发模式", icon: "dev", checked: this.mode === "dev", action: () => this.toggleDevMode() }
    ];
  }

  private objectMenu(): MenuItem[] {
    return [
      { header: "对象" },
      { label: "编组", icon: "group", shortcut: "⌘G", action: () => this.groupSelection() },
      { label: "取消编组", icon: "group", shortcut: "⇧⌘G", action: () => this.ungroupSelection() },
      { separator: true },
      { label: "创建组件", icon: "component", shortcut: "⌘⌥K", action: () => this.createComponent() },
      { label: "放置组件实例", icon: "instance", action: () => this.placeInstanceFromSelection() },
      { label: "分离实例", icon: "detach", action: () => this.detachInstance() },
      { separator: true },
      { label: "添加自动布局", icon: "layoutColumn", shortcut: "⇧A", action: () => this.addAutoLayout() },
      { label: "移除自动布局", icon: "layoutGrid", action: () => this.removeAutoLayout() },
      { separator: true },
      { label: "上移一层", icon: "arrowUp", shortcut: "⌘]", action: () => this.bringForward() },
      { label: "下移一层", icon: "arrowDown", shortcut: "⌘[", action: () => this.sendBackward() },
      { separator: true },
      { label: "导出选中 SVG", icon: "export", action: () => this.exportSelected("svg") }
    ];
  }

  private helpMenu(): MenuItem[] {
    return [
      { header: "帮助" },
      { label: "快捷键与手势", icon: "keyboard", shortcut: "?", action: () => this.showShortcuts() },
      { label: "命令面板", icon: "command", shortcut: "⌘K", action: () => this.openPalette() },
      { label: "关于 FigCraft", icon: "info", action: () => this.showAbout() }
    ];
  }

  /* ------------------------------------------------------------------ */
  /* 命令与快捷键                                                        */
  /* ------------------------------------------------------------------ */

  private commands(): PaletteCommand[] {
    return [
      { id: "file.new", title: "新建文件", category: "文件", run: () => void this.newDocument() },
      { id: "file.open", title: "打开文件", category: "文件", shortcut: "⌘O", run: () => this.fileInput.click() },
      { id: "file.save", title: "保存到本地", category: "文件", shortcut: "⌘S", run: () => this.saveDocument() },
      { id: "file.export-svg", title: "导出当前画板 SVG", category: "文件", run: () => this.exportSelected("svg") },
      { id: "file.export-png", title: "导出当前画板 PNG", category: "文件", run: () => this.exportSelected("png") },
      { id: "file.share", title: "复制分享链接", category: "文件", run: () => this.share() },
      { id: "edit.undo", title: "撤销", category: "编辑", shortcut: "⌘Z", run: () => this.undo() },
      { id: "edit.redo", title: "重做", category: "编辑", shortcut: "⇧⌘Z", run: () => this.redo() },
      { id: "edit.duplicate", title: "创建副本", category: "编辑", shortcut: "⌘D", run: () => this.duplicateSelection() },
      { id: "edit.delete", title: "删除选中图层", category: "编辑", shortcut: "⌫", run: () => this.deleteSelection() },
      { id: "edit.select-all", title: "全选图层", category: "编辑", shortcut: "⌘A", run: () => this.selectAll() },
      { id: "object.group", title: "编组", category: "对象", shortcut: "⌘G", run: () => this.groupSelection() },
      { id: "object.ungroup", title: "取消编组", category: "对象", shortcut: "⇧⌘G", run: () => this.ungroupSelection() },
      { id: "object.component", title: "创建组件", category: "对象", shortcut: "⌘⌥K", run: () => this.createComponent() },
      { id: "object.instance", title: "放置组件实例", category: "对象", run: () => this.placeInstanceFromSelection() },
      { id: "object.detach", title: "分离实例", category: "对象", run: () => this.detachInstance() },
      { id: "object.auto-layout", title: "添加自动布局", category: "对象", shortcut: "⇧A", run: () => this.addAutoLayout() },
      { id: "object.remove-auto-layout", title: "移除自动布局", category: "对象", run: () => this.removeAutoLayout() },
      { id: "object.forward", title: "上移一层", category: "对象", shortcut: "⌘]", run: () => this.bringForward() },
      { id: "object.backward", title: "下移一层", category: "对象", shortcut: "⌘[", run: () => this.sendBackward() },
      { id: "view.fit", title: "适配画布", category: "视图", shortcut: "⌘0", run: () => this.zoomToFit() },
      { id: "view.100", title: "缩放到 100%", category: "视图", shortcut: "⌘1", run: () => this.setZoom(1) },
      { id: "view.selection", title: "缩放到选区", category: "视图", shortcut: "⌘2", run: () => this.zoomToSelection() },
      { id: "view.zoom-in", title: "放大", category: "视图", shortcut: "⌘+", run: () => this.stage.zoomIn() },
      { id: "view.zoom-out", title: "缩小", category: "视图", shortcut: "⌘-", run: () => this.stage.zoomOut() },
      { id: "view.theme", title: "切换明暗主题", category: "视图", run: () => this.toggleTheme() },
      { id: "view.prototype", title: "切换到原型模式", category: "原型", run: () => this.setMode("prototype") },
      { id: "view.dev", title: "切换开发模式", category: "开发", run: () => this.toggleDevMode() },
      { id: "proto.present", title: "播放原型", category: "原型", shortcut: "⌘↵", run: () => this.startPrototype() },
      { id: "tool.move", title: "移动工具", category: "工具", shortcut: "V", run: () => this.setTool("move") },
      { id: "tool.hand", title: "抓手工具", category: "工具", shortcut: "H", run: () => this.setTool("hand") },
      { id: "tool.frame", title: "画板工具", category: "工具", shortcut: "F", run: () => this.setTool("frame") },
      { id: "tool.rect", title: "矩形工具", category: "工具", shortcut: "R", run: () => this.setTool("rect") },
      { id: "tool.ellipse", title: "椭圆工具", category: "工具", shortcut: "O", run: () => this.setTool("ellipse") },
      { id: "tool.pen", title: "钢笔工具", category: "工具", shortcut: "P", run: () => this.setTool("pen") },
      { id: "tool.text", title: "文本工具", category: "工具", shortcut: "T", run: () => this.setTool("text") },
      { id: "tool.comment", title: "评论工具", category: "工具", shortcut: "C", run: () => this.setTool("comment") },
      { id: "page.new", title: "新建页面", category: "页面", run: () => this.addPage() },
      { id: "help.shortcuts", title: "快捷键与手势", category: "帮助", shortcut: "?", run: () => this.showShortcuts() },
      { id: "help.about", title: "关于 FigCraft", category: "帮助", run: () => this.showAbout() }
    ];
  }

  private openPalette(): void {
    openCommandPalette(this.commands());
  }

  private bindKeys(): void {
    window.addEventListener("keydown", event => {
      const target = event.target as HTMLElement | null;
      const typing =
        !!target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (this.stage?.isEditingText()) return;
      if (typing) return;

      const mod = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();
      const shift = event.shiftKey;
      const alt = event.altKey;

      if (event.key === "Escape") {
        this.setSelection([]);
        return;
      }
      if (event.key === "Backspace" || event.key === "Delete") {
        if (mod || !this.selection.length) return;
        event.preventDefault();
        this.deleteSelection();
        return;
      }
      if (event.key.startsWith("Arrow") && this.selection.length) {
        event.preventDefault();
        const step = shift ? 10 : 1;
        const dx = event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0;
        const dy = event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0;
        this.nudgeSelection(dx, dy);
        return;
      }
      if (!mod && !alt && !shift) {
        const tool = TOOL_KEYS[key];
        if (tool) {
          event.preventDefault();
          this.setTool(tool);
          return;
        }
      }
      if (!mod && !alt && shift && (key === "?" || key === "/")) {
        this.showShortcuts();
        return;
      }
      if (mod && key === "z") {
        event.preventDefault();
        if (shift) this.redo();
        else this.undo();
        return;
      }
      if (mod && key === "s") {
        event.preventDefault();
        this.saveDocument();
        return;
      }
      if (mod && key === "o") {
        event.preventDefault();
        this.fileInput.click();
        return;
      }
      if (mod && key === "d") {
        event.preventDefault();
        this.duplicateSelection();
        return;
      }
      if (mod && key === "a") {
        event.preventDefault();
        this.selectAll();
        return;
      }
      if (mod && key === "g") {
        event.preventDefault();
        if (shift) this.ungroupSelection();
        else this.groupSelection();
        return;
      }
      if (mod && key === "k" && alt) {
        event.preventDefault();
        this.createComponent();
        return;
      }
      if (mod && (key === "k" || key === "/")) {
        event.preventDefault();
        this.openPalette();
        return;
      }
      if (mod && key === "0") {
        event.preventDefault();
        this.zoomToFit();
        return;
      }
      if (mod && key === "1") {
        event.preventDefault();
        this.setZoom(1);
        return;
      }
      if (mod && key === "2") {
        event.preventDefault();
        this.zoomToSelection();
        return;
      }
      if (mod && (key === "=" || key === "+")) {
        event.preventDefault();
        this.stage.zoomIn();
        return;
      }
      if (mod && key === "-") {
        event.preventDefault();
        this.stage.zoomOut();
        return;
      }
      if (mod && key === "]" && this.selection.length) {
        event.preventDefault();
        this.bringForward();
        return;
      }
      if (mod && key === "[" && this.selection.length) {
        event.preventDefault();
        this.sendBackward();
        return;
      }
      if (mod && key === "enter") {
        event.preventDefault();
        this.startPrototype();
        return;
      }
      if (mod && shift && key === "e") {
        event.preventDefault();
        this.exportSelected("png");
        return;
      }
      if (shift && key === "a" && !mod) {
        event.preventDefault();
        this.addAutoLayout();
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* 历史                                                                */
  /* ------------------------------------------------------------------ */

  private snapshot(): Snapshot {
    return { doc: serializeDocument(this.doc), selection: [...this.selection], label: "" };
  }

  private restore(snapshot: Snapshot): void {
    this.doc = deserializeDocument(snapshot.doc);
    this.selection = snapshot.selection.filter(id => !!findNode(currentPage(this.doc).children, id));
    this.pending = null;
    this.stage.render();
    this.sidebars.render();
    this.updateFileTabLabel();
    this.notifyChrome();
    this.scheduleAutosave();
  }

  beginTransaction(label: string): void {
    if (this.pending) return;
    this.pending = { doc: serializeDocument(this.doc), selection: [...this.selection], label };
  }

  endTransaction(changed: boolean): void {
    const pending = this.pending;
    this.pending = null;
    if (!pending || !changed) return;
    this.history.push(pending);
    if (this.history.length > 80) this.history.shift();
    this.future = [];
    this.scheduleAutosave();
  }

  undo(): void {
    const previous = this.history.pop();
    if (!previous) {
      this.toast("没有可撤销的操作");
      return;
    }
    this.future.push(this.snapshot());
    this.restore(previous);
    this.toast(`已撤销：${previous.label || "操作"}`);
  }

  redo(): void {
    const next = this.future.pop();
    if (!next) return;
    this.history.push(this.snapshot());
    this.restore(next);
  }

  edit(_label: string, mutate: () => void): void {
    this.beginTransaction(_label);
    mutate();
    this.endTransaction(true);
    this.refreshAll();
  }

  preview(): void {
    this.stage.render();
    this.notifyChrome();
  }

  refreshAll(): void {
    this.stage.render();
    this.sidebars.render();
    this.updateFileTabLabel();
    this.notifyChrome();
    this.scheduleAutosave();
  }

  refreshPanels(): void {
    this.sidebars.render();
    this.notifyChrome();
  }

  notifyPanels(): void {
    this.sidebars.render();
    this.notifyChrome();
  }

  notifyChrome(): void {
    this.updateToolButtons();
    const zoomChip = this.bottomEl?.querySelector<HTMLElement>("#fc-zoom-chip .fc-zoom-chip__value");
    if (zoomChip) zoomChip.textContent = `${Math.round(this.zoom * 100)}%`;
    const dev = this.bottomEl?.querySelector<HTMLElement>("[data-dev-toggle]");
    dev?.classList.toggle("is-active", this.mode === "dev");
    this.renderStatus();
    for (const button of Array.from(this.railEl?.querySelectorAll<HTMLElement>("[data-rail]") ?? [])) {
      button.classList.toggle("is-active", button.dataset.rail === this.ui.leftTab);
    }
  }

  private renderStatus(): void {
    if (!this.statusEl) return;
    const selected = this.selection.length;
    const node = selected === 1 ? findNode(this.page.children, this.selection[0]) : null;
    const left = node
      ? `${TYPE_LABEL[node.type]} · ${node.name}`
      : selected > 1
        ? `已选择 ${selected} 个图层`
        : `${TOOL_LABEL[this.tool]}工具`;
    const count = countPageNodes(this.page);
    this.statusEl.innerHTML = `
      <div class="fc-status__left">
        <span class="fc-status__tool">${icon(TOOL_KEYS_INVERSE[this.tool] ?? "move", 12)}${left}</span>
        <span class="fc-status__hint">${this.selection.length ? "双击文本进入编辑 · 按住空格平移画布" : "点击图层开始编辑 · ⌘K 打开命令面板"}</span>
      </div>
      <div class="fc-status__right">
        <span>${this.page.name}</span>
        <span class="fc-status__dot"></span>
        <span>${count} 个图层</span>
        <span class="fc-status__dot"></span>
        <span>${Math.round(this.zoom * 100)}%</span>
        <span class="fc-status__dot"></span>
        <span class="fc-status__save">${this.lastSavedAt ? "已自动保存" : "本地草稿"}</span>
        <span class="fc-status__brand">LiteGUI</span>
      </div>`;
  }

  /* ------------------------------------------------------------------ */
  /* StageHost                                                           */
  /* ------------------------------------------------------------------ */

  setSelection(ids: string[]): void {
    const unique = Array.from(new Set(ids)).filter(id => !!findNode(this.page.children, id));
    this.selection = unique;
    this.stage?.renderOverlay();
    this.sidebars?.render();
    this.notifyChrome();
  }

  setTool(tool: Tool): void {
    this.tool = tool;
    this.stage?.refreshToolCursor();
    this.updateToolButtons();
    this.renderStatus();
  }

  setMode(mode: EditorMode): void {
    this.mode = mode;
    this.ui.rightTab = mode;
    this.sidebars?.render();
    this.stage?.renderOverlay();
    this.notifyChrome();
  }

  toggleDevMode(): void {
    this.setMode(this.mode === "dev" ? "design" : "dev");
  }

  setUi(patch: Partial<UiState>): void {
    this.ui = { ...this.ui, ...patch };
    this.sidebars.render();
  }

  selectedNode(): DocNode | null {
    return this.selection.length === 1 ? findNode(this.page.children, this.selection[0]) : null;
  }

  pageRect(id: string): Rect {
    return this.stage.pageRect(id);
  }

  toast(message: string, tone: "info" | "success" | "error" = "info"): void {
    showToast(message, tone);
  }

  focusNode(id: string): void {
    const node = findNode(this.page.children, id);
    if (!node) {
      this.toast("图层不在当前页面");
      return;
    }
    this.setSelection([id]);
    this.stage.centerOn(id);
    if (node.type === "text") {
      requestAnimationFrame(() => this.stage.entryTextEdit(id));
    }
  }

  setZoom(zoom: number): void {
    this.stage.setZoom(zoom);
    this.notifyChrome();
  }

  zoomToFit(): void {
    this.stage.zoomToFit();
    this.notifyChrome();
  }

  zoomToSelection(): void {
    this.stage.zoomToSelection();
    this.notifyChrome();
  }

  /* ------------------------------------------------------------------ */
  /* 图层操作                                                            */
  /* ------------------------------------------------------------------ */

  selectAll(): void {
    this.setSelection(this.page.children.map(node => node.id));
  }

  nudgeSelection(dx: number, dy: number): void {
    const nodes = this.selection.map(id => findNode(this.page.children, id)).filter((node): node is DocNode => !!node);
    if (!nodes.length) return;
    this.edit("微移图层", () => {
      for (const node of nodes) {
        if (node.locked) continue;
        node.x = round(node.x + dx, 2);
        node.y = round(node.y + dy, 2);
      }
    });
  }

  deleteSelection(): void {
    if (!this.selection.length) return;
    this.edit("删除图层", () => {
      for (const id of this.selection) {
        removeFromPage(this.page, id);
      }
      this.selection = [];
    });
    this.notifyPanels();
  }

  duplicateSelection(): void {
    if (!this.selection.length) return;
    const created: string[] = [];
    this.edit("创建副本", () => {
      for (const id of this.selection) {
        const node = findNode(this.page.children, id);
        if (!node) continue;
        const parent = findParent(this.page.children, id);
        const list = parent ? parent.children : this.page.children;
        const index = list.findIndex(item => item.id === id);
        const copy = cloneNode(node, true);
        copy.name = `${node.name} 副本`;
        copy.x += 24;
        copy.y += 24;
        list.splice(index + 1, 0, copy);
        created.push(copy.id);
      }
      this.selection = created;
    });
    this.notifyPanels();
  }

  groupSelection(): void {
    const nodes = this.selection.map(id => findNode(this.page.children, id)).filter((node): node is DocNode => !!node);
    if (nodes.length < 2) {
      this.toast("至少选择两个图层才能编组");
      return;
    }
    const parents = new Set(nodes.map(node => findParent(this.page.children, node.id)?.id ?? "root"));
    if (parents.size > 1) {
      this.toast("跨容器的图层暂不支持编组");
      return;
    }
    const boxes = nodes.map(node => this.stage.pageRect(node.id));
    const bounds = unionRects(boxes);
    const parent = findParent(this.page.children, nodes[0].id);
    const list = parent ? parent.children : this.page.children;
    const parentBox = parent ? this.stage.pageRect(parent.id) : { x: 0, y: 0, width: 0, height: 0 };
    const insertAt = Math.max(...nodes.map(node => list.findIndex(item => item.id === node.id)));
    const group = createNode("group", {
      name: "编组",
      x: round(bounds.x - parentBox.x, 2),
      y: round(bounds.y - parentBox.y, 2),
      width: round(bounds.width, 2),
      height: round(bounds.height, 2),
      expanded: true
    });
    this.edit("编组", () => {
      for (const node of nodes) {
        const box = this.stage.pageRect(node.id);
        removeFromPage(this.page, node.id);
        node.x = round(box.x - bounds.x, 2);
        node.y = round(box.y - bounds.y, 2);
        group.children.push(node);
      }
      group.children.reverse();
      list.splice(Math.min(insertAt, list.length), 0, group);
      this.selection = [group.id];
    });
    this.notifyPanels();
  }

  ungroupSelection(): void {
    const groups = this.selection
      .map(id => findNode(this.page.children, id))
      .filter((node): node is DocNode => !!node && (node.type === "group" || node.type === "componentSet"));
    if (!groups.length) return;
    const created: string[] = [];
    this.edit("取消编组", () => {
      for (const group of groups) {
        const parent = findParent(this.page.children, group.id);
        const list = parent ? parent.children : this.page.children;
        const index = list.findIndex(item => item.id === group.id);
        if (index < 0) continue;
        const children = group.children.splice(0, group.children.length);
        for (const child of children) {
          child.x = round(child.x + group.x, 2);
          child.y = round(child.y + group.y, 2);
          list.splice(index + created.length, 0, child);
          created.push(child.id);
        }
        list.splice(list.findIndex(item => item.id === group.id), 1);
      }
      this.selection = created;
    });
    this.notifyPanels();
  }

  createComponent(): void {
    const node = this.selectedNode();
    if (!node) {
      this.toast("选择画板或编组后再创建组件");
      return;
    }
    if (!["frame", "group", "rect", "ellipse"].includes(node.type)) {
      this.toast("这个图层类型不能转换为组件");
      return;
    }
    this.edit("创建组件", () => {
      node.type = "component";
      node.name = node.name === "画板" || node.name === "编组" ? `组件 ${node.name}` : node.name;
    });
    this.notifyPanels();
    this.toast("已创建组件，可在「资源」面板复用");
  }

  placeInstanceFromSelection(): void {
    const node = this.selectedNode();
    if (!node) {
      this.toast("先在资源面板选择一个组件");
      return;
    }
    if (node.type === "component") this.createInstance(node);
    else if (node.type === "componentSet" && node.children[0]) this.createInstance(node.children[0]);
    else this.toast("请选择一个组件");
  }

  createInstance(component: DocNode): void {
    const instance = createInstance(component);
    const box = this.stage.pageRect(component.id);
    this.edit("放置组件实例", () => {
      instance.x = round(box.x + box.width + 56, 2);
      instance.y = round(box.y, 2);
      instance.name = component.name;
      this.page.children.push(instance);
      this.selection = [instance.id];
    });
    this.notifyPanels();
  }

  detachInstance(): void {
    const node = this.selectedNode();
    if (!node || node.type !== "instance") return;
    const master = node.componentId ? findNode(this.page.children, node.componentId) : null;
    this.edit("分离实例", () => {
      const children = master ? master.children.map(child => cloneNode(child, true)) : [];
      node.children = children;
      node.type = "frame";
      node.name = master?.name ?? node.name;
      node.fills = [...(master?.fills ?? node.fills)];
      delete node.componentId;
      delete node.overrides;
      delete node.variantProps;
    });
    this.notifyPanels();
  }

  bringForward(): void {
    this.reorder(1);
  }

  sendBackward(): void {
    this.reorder(-1);
  }

  private reorder(direction: 1 | -1): void {
    const node = this.selectedNode();
    if (!node) return;
    const parent = findParent(this.page.children, node.id);
    const list = parent ? parent.children : this.page.children;
    const index = list.findIndex(item => item.id === node.id);
    const next = index + direction;
    if (index < 0 || next < 0 || next >= list.length) return;
    this.edit(direction > 0 ? "上移一层" : "下移一层", () => {
      const [item] = list.splice(index, 1);
      list.splice(next, 0, item);
    });
  }

  addAutoLayout(): void {
    const nodes = this.selection.map(id => findNode(this.page.children, id)).filter((node): node is DocNode => !!node);
    if (!nodes.length) return;
    if (nodes.length === 1 && isContainer(nodes[0])) {
      const node = nodes[0];
      this.edit("添加自动布局", () => {
        node.autoLayout = defaultAutoLayout("column");
        node.widthMode = "hug";
        node.heightMode = "hug";
      });
      return;
    }
    if (nodes.length < 2) {
      this.toast("选择画板或多选图层后再添加自动布局");
      return;
    }
    const parents = new Set(nodes.map(node => findParent(this.page.children, node.id)?.id ?? "root"));
    if (parents.size > 1) {
      this.toast("跨容器的图层暂不支持自动布局");
      return;
    }
    const boxes = nodes.map(node => this.stage.pageRect(node.id));
    const bounds = unionRects(boxes);
    const parent = findParent(this.page.children, nodes[0].id);
    const list = parent ? parent.children : this.page.children;
    const parentBox = parent ? this.stage.pageRect(parent.id) : { x: 0, y: 0, width: 0, height: 0 };
    const frame = createNode("frame", {
      name: "自动布局",
      x: round(bounds.x - parentBox.x, 2),
      y: round(bounds.y - parentBox.y, 2),
      width: round(bounds.width, 2),
      height: round(bounds.height, 2),
      fills: [],
      clipsContent: false,
      autoLayout: { ...defaultAutoLayout("row"), gap: 12, padding: { top: 0, right: 0, bottom: 0, left: 0 } },
      widthMode: "hug",
      heightMode: "hug",
      expanded: true
    });
    this.edit("添加自动布局", () => {
      for (const node of nodes) {
        removeFromPage(this.page, node.id);
        frame.children.push(node);
      }
      list.push(frame);
      this.selection = [frame.id];
    });
  }

  removeAutoLayout(): void {
    const node = this.selectedNode();
    if (!node || !node.autoLayout) return;
    const localBoxes = new Map<string, Rect>();
    for (const child of node.children) localBoxes.set(child.id, this.stage.localRect(child.id));
    this.edit("移除自动布局", () => {
      for (const child of node.children) {
        const box = localBoxes.get(child.id);
        if (!box) continue;
        child.x = box.x;
        child.y = box.y;
        child.width = box.width;
        child.height = box.height;
      }
      node.autoLayout = null;
      node.widthMode = "fixed";
      node.heightMode = "fixed";
    });
  }

  align(mode: AlignMode): void {
    const nodes = this.selection.map(id => findNode(this.page.children, id)).filter((node): node is DocNode => !!node);
    if (!nodes.length) return;
    const parent = nodes.length === 1 ? findParent(this.page.children, nodes[0].id) : null;
    const target = nodes.length > 1 ? unionRects(nodes.map(node => this.stage.pageRect(node.id))) : parent ? this.stage.pageRect(parent.id) : null;
    if (!target) {
      this.toast("顶层图层没有可对齐的父容器");
      return;
    }
    this.edit("对齐图层", () => {
      for (const node of nodes) {
        if (node.locked) continue;
        if (findParent(this.page.children, node.id)?.autoLayout) continue;
        const box = this.stage.pageRect(node.id);
        let x = box.x;
        let y = box.y;
        if (mode === "left") x = target.x;
        if (mode === "hcenter") x = target.x + (target.width - box.width) / 2;
        if (mode === "right") x = target.x + target.width - box.width;
        if (mode === "top") y = target.y;
        if (mode === "vcenter") y = target.y + (target.height - box.height) / 2;
        if (mode === "bottom") y = target.y + target.height - box.height;
        const owner = findParent(this.page.children, node.id);
        const ownerBox = owner ? this.stage.pageRect(owner.id) : { x: 0, y: 0 };
        node.x = round(x - ownerBox.x, 2);
        node.y = round(y - ownerBox.y, 2);
      }
    });
  }

  distribute(axis: DistributeMode): void {
    const nodes = this.selection.map(id => findNode(this.page.children, id)).filter((node): node is DocNode => !!node);
    if (nodes.length < 3) {
      this.toast("至少选择三个图层才能分布");
      return;
    }
    const items = nodes
      .map(node => ({ node, box: this.stage.pageRect(node.id) }))
      .sort((a, b) => (axis === "horizontal" ? a.box.x - b.box.x : a.box.y - b.box.y));
    const first = items[0].box;
    const last = items[items.length - 1].box;
    const total = items.reduce((sum, item) => sum + (axis === "horizontal" ? item.box.width : item.box.height), 0);
    const span = axis === "horizontal" ? last.x + last.width - first.x : last.y + last.height - first.y;
    const gap = (span - total) / (items.length - 1);
    this.edit("分布图层", () => {
      let cursor = axis === "horizontal" ? first.x : first.y;
      for (const item of items) {
        const owner = findParent(this.page.children, item.node.id);
        const ownerBox = owner ? this.stage.pageRect(owner.id) : { x: 0, y: 0 };
        if (axis === "horizontal") {
          item.node.x = round(cursor - ownerBox.x, 2);
          cursor += item.box.width + gap;
        } else {
          item.node.y = round(cursor - ownerBox.y, 2);
          cursor += item.box.height + gap;
        }
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* 页面与变量                                                          */
  /* ------------------------------------------------------------------ */

  addPage(): void {
    const page: FigPage = { id: uid("p"), name: `Page ${this.doc.pages.length + 1}`, children: [] };
    this.edit("新建页面", () => {
      this.doc.pages.push(page);
      this.doc.currentPageId = page.id;
      this.selection = [];
    });
    this.stage.zoomToFit();
  }

  selectPage(id: string): void {
    if (!this.doc.pages.some(page => page.id === id)) return;
    this.doc.currentPageId = id;
    this.selection = [];
    this.stage.render();
    this.stage.zoomToFit();
    this.sidebars.render();
    this.notifyChrome();
  }

  renamePage(id: string, name: string): void {
    const page = this.doc.pages.find(item => item.id === id);
    if (!page) return;
    this.edit("重命名页面", () => {
      page.name = name;
    });
  }

  setVariableMode(mode: VariableMode): void {
    this.edit("切换变量模式", () => {
      this.doc.variableMode = mode;
    });
  }

  addVariable(): void {
    this.edit("新建变量", () => {
      this.doc.variables.push({
        id: uid("v"),
        name: `变量/${this.doc.variables.length + 1}`,
        light: "#ffffff",
        dark: "#111827",
        group: "自定义"
      });
    });
    this.ui.leftTab = "variables";
  }

  updateVariable(id: string, patch: Partial<FigVariable>): void {
    const variable = this.doc.variables.find(item => item.id === id);
    if (!variable) return;
    this.edit("修改颜色变量", () => {
      Object.assign(variable, patch);
    });
  }

  deleteVariable(id: string): void {
    this.edit("删除变量", () => {
      this.doc.variables = this.doc.variables.filter(item => item.id !== id);
      for (const page of this.doc.pages) {
        const visit = (nodes: DocNode[]) => {
          for (const node of nodes) {
            if (node.fills.some(fill => fill.variable === id)) {
              node.fills = node.fills.map(fill => (fill.variable === id ? { ...fill, variable: undefined } : fill));
            }
            if (node.strokes.some(stroke => stroke.variable === id)) {
              node.strokes = node.strokes.map(stroke => (stroke.variable === id ? { ...stroke, variable: undefined } : stroke));
            }
            visit(node.children);
          }
        };
        visit(page.children);
      }
    });
  }

  openNodeMenu(node: DocNode, anchor: HTMLElement): void {
    openMenu(anchor, [
      { header: node.name },
      { label: "重命名…", icon: "text", action: () => void this.renameNode(node) },
      { label: "创建副本", icon: "duplicate", action: () => this.duplicateSelection() },
      { label: "创建组件", icon: "component", action: () => this.createComponent() },
      ...(node.type === "instance" ? [{ label: "分离实例", icon: "detach", action: () => this.detachInstance() }] : []),
      { separator: true },
      { label: "编组", icon: "group", action: () => this.groupSelection() },
      { label: "取消编组", icon: "group", action: () => this.ungroupSelection() },
      { label: "添加自动布局", icon: "layoutColumn", action: () => this.addAutoLayout() },
      { separator: true },
      { label: "上移一层", icon: "arrowUp", action: () => this.bringForward() },
      { label: "下移一层", icon: "arrowDown", action: () => this.sendBackward() },
      { separator: true },
      { label: "在画布中显示", icon: "target", action: () => this.focusNode(node.id) },
      { label: "删除", icon: "trash", danger: true, action: () => this.deleteSelection() }
    ]);
  }

  private async renameNode(node: DocNode): Promise<void> {
    const name = await promptText({ title: "重命名图层", value: node.name });
    if (!name) return;
    this.edit("重命名图层", () => {
      node.name = name;
    });
  }

  /* ------------------------------------------------------------------ */
  /* 原型                                                                */
  /* ------------------------------------------------------------------ */

  startPrototype(): void {
    const frame = this.prototypeStartFrame();
    if (!frame) {
      this.toast("当前页面还没有可演示的画板");
      return;
    }
    this.present(frame.id);
  }

  private prototypeStartFrame(): DocNode | null {
    const selected = this.selectedNode();
    if (selected) {
      const frame = this.frameOf(selected);
      if (frame) return frame;
    }
    const first = this.page.children.find(node => node.type === "frame" && node.visible !== false);
    return first ?? null;
  }

  private frameOf(node: DocNode): DocNode | null {
    let current: DocNode | null = node;
    while (current) {
      if (current.type === "frame" || current.type === "component") return current;
      current = findParent(this.page.children, current.id);
    }
    return null;
  }

  present(frameId: string): void {
    const frame = findNode(this.page.children, frameId);
    if (!frame) {
      this.toast("找不到演示画板");
      return;
    }
    this.closePresentation();
    const startFrame = frame;
    const overlay = document.createElement("div");
    overlay.className = "fc-presentation";
    overlay.innerHTML = `
      <header class="fc-present__bar">
        <div class="fc-present__title">${icon("prototype", 14)}<span class="fc-present__name">${escapeHtml(frame.name)}</span><span class="fc-present__meta">原型演示</span></div>
        <div class="fc-present__actions">
          <button type="button" class="fc-present__button" data-present="hotspots">${icon("target", 13)} 热区</button>
          <button type="button" class="fc-present__button" data-present="restart">${icon("reset", 13)} 重新开始</button>
          <button type="button" class="fc-present__button fc-present__button--primary" data-present="exit">${icon("close", 13)} 退出</button>
        </div>
      </header>
      <div class="fc-present__stage"><div class="fc-present__device"></div></div>
      <footer class="fc-present__hint">点击热区导航 · ← → 切换画板 · Esc 退出</footer>`;
    document.body.appendChild(overlay);
    const device = overlay.querySelector<HTMLElement>(".fc-present__device")!;
    const nameEl = overlay.querySelector<HTMLElement>(".fc-present__name")!;
    const history: DocNode[] = [];
    let current = startFrame;
    let showHotspots = false;

    const fitDevice = () => {
      const stage = overlay.querySelector<HTMLElement>(".fc-present__stage")!;
      const rect = stage.getBoundingClientRect();
      const box = this.stage.pageRect(current.id);
      const width = box.width || current.width;
      const height = box.height || current.height;
      const scale = Math.min((rect.width - 120) / Math.max(width, 1), (rect.height - 80) / Math.max(height, 1), 1.6);
      device.style.width = `${width}px`;
      device.style.height = `${height}px`;
      device.style.transform = `scale(${scale})`;
      device.style.transformOrigin = "center center";
    };

    const renderFrame = (transition: string, direction: "forward" | "back") => {
      device.innerHTML = "";
      const element = renderNode(this.doc, current, { mode: "presentation", identify: true });
      element.style.position = "relative";
      element.style.left = "0";
      element.style.top = "0";
      device.appendChild(element);
      fitDevice();
      // 热区
      for (const child of collectWithInteractions(current)) {
        const target = element.querySelector<HTMLElement>(`[data-node-id="${child.id}"]`);
        if (!target) continue;
        const rect = this.relativeRect(target, element);
        const interaction = child.interactions[0];
        const hotspot = document.createElement("button");
        hotspot.type = "button";
        hotspot.className = "fc-hotspot";
        hotspot.style.left = `${rect.x}px`;
        hotspot.style.top = `${rect.y}px`;
        hotspot.style.width = `${rect.width}px`;
        hotspot.style.height = `${rect.height}px`;
        hotspot.title = interaction.action === "back" ? "返回" : "继续";
        hotspot.addEventListener("click", event => {
          event.stopPropagation();
          runInteraction(interaction);
        });
        device.appendChild(hotspot);
      }
      nameEl.textContent = current.name;
      device.classList.remove("is-enter-dissolve", "is-enter-slide-left", "is-enter-slide-right", "is-enter-slide-up", "is-enter-slide-down");
      if (transition !== "instant") {
        device.classList.add(`is-enter-${transition}`);
        void device.offsetWidth;
        device.classList.add("is-entering");
        window.setTimeout(() => device.classList.remove("is-entering"), 10);
        window.setTimeout(() => device.classList.remove(`is-enter-${transition}`), 460);
      }
      void direction;
      if (showHotspots) overlay.classList.add("show-hotspots");
      else overlay.classList.remove("show-hotspots");
    };

    const runInteraction = (interaction: DocNode["interactions"][number]) => {
      if (interaction.action === "back") {
        const previous = history.pop();
        if (previous) {
          current = previous;
          renderFrame(interaction.transition || "dissolve", "back");
        }
        return;
      }
      if (!interaction.targetId) return;
      const target = findNode(this.page.children, interaction.targetId);
      if (!target) {
        this.toast("目标画板不存在");
        return;
      }
      history.push(current);
      current = target;
      renderFrame(interaction.transition ?? "dissolve", "forward");
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      } else if (event.key === "ArrowRight") {
        const next = collectWithInteractions(current).find(node => node.interactions[0]?.targetId);
        if (next) runInteraction(next.interactions[0]);
      } else if (event.key === "ArrowLeft") {
        const previous = history.pop();
        if (previous) {
          current = previous;
          renderFrame("dissolve", "back");
        }
      }
    };
    const close = () => {
      window.removeEventListener("keydown", onKeyDown);
      overlay.classList.add("is-closing");
      window.setTimeout(() => overlay.remove(), 160);
      this.presentation = null;
    };

    overlay.addEventListener("click", event => {
      const action = (event.target as HTMLElement).closest<HTMLElement>("[data-present]")?.dataset.present;
      if (action === "exit") close();
      if (action === "restart") {
        history.length = 0;
        current = startFrame;
        renderFrame("instant", "back");
      }
      if (action === "hotspots") {
        showHotspots = !showHotspots;
        overlay.classList.toggle("show-hotspots", showHotspots);
      }
    });
    window.addEventListener("keydown", onKeyDown);
    this.presentation = { root: overlay, cleanup: close };
    renderFrame("instant", "forward");
  }

  private closePresentation(): void {
    this.presentation?.cleanup();
    this.presentation = null;
  }

  private relativeRect(element: HTMLElement, root: HTMLElement): Rect {
    const rootRect = root.getBoundingClientRect();
    const rect = element.getBoundingClientRect();
    return { x: rect.left - rootRect.left, y: rect.top - rootRect.top, width: rect.width, height: rect.height };
  }

  /* ------------------------------------------------------------------ */
  /* 导出与文件                                                          */
  /* ------------------------------------------------------------------ */

  exportSelected(format: "svg" | "png"): void {
    const node = this.selectedNode();
    const frame = node ? this.frameOf(node) : this.page.children.find(item => item.type === "frame") ?? null;
    if (!frame) {
      this.toast("请选择画板或画板里的图层");
      return;
    }
    this.exportFrame(frame, format);
  }

  exportFrame(node: DocNode, format: "svg" | "png"): void {
    try {
      const svg = frameToSvg(this.doc, node);
      const safeName = node.name.replace(/[\\/:*?"<>|]+/g, "-") || "figcraft";
      if (format === "svg") {
        downloadText(`${safeName}.svg`, svg, "image/svg+xml");
        this.toast(`已导出 ${safeName}.svg`, "success");
      } else {
        const rect = this.stage.pageRect(node.id);
        void downloadPng(svg, `${safeName}@2x.png`, rect.width, rect.height, 2)
          .then(() => this.toast(`已导出 ${safeName}@2x.png`, "success"))
          .catch(error => this.toast(String(error), "error"));
      }
    } catch (error) {
      this.toast(`导出失败：${String(error)}`, "error");
    }
  }

  copySvg(node: DocNode): void {
    try {
      void copyToClipboard(frameToSvg(this.doc, node));
    } catch (error) {
      this.toast(`复制失败：${String(error)}`, "error");
    }
  }

  saveDocument(): void {
    const name = this.doc.name.replace(/[\\/:*?"<>|]+/g, "-");
    downloadText(`${name}.figcraft.json`, serializeDocument(this.doc), "application/json");
    this.lastSavedAt = Date.now();
    this.notifyChrome();
    this.toast("文件已下载", "success");
  }

  private async openFile(file: File): Promise<void> {
    try {
      const text = await file.text();
      const doc = deserializeDocument(text);
      this.doc = doc;
      this.selection = [];
      this.history = [];
      this.future = [];
      this.stage.render();
      this.stage.zoomToFit();
      this.sidebars.render();
      this.updateFileTabLabel();
      this.notifyChrome();
      this.scheduleAutosave();
      this.toast(`已打开 ${doc.name}`, "success");
    } catch (error) {
      this.toast(`打开失败：${String(error)}`, "error");
    }
  }

  private async newDocument(): Promise<void> {
    const name = await promptText({ title: "新建文件", label: "文件名称", value: "未命名", confirmLabel: "创建" });
    if (!name) return;
    this.doc = createDocument(name);
    this.selection = [];
    this.history = [];
    this.future = [];
    this.stage.render();
    this.stage.zoomToFit();
    this.sidebars.render();
    this.updateFileTabLabel();
    this.notifyChrome();
    this.scheduleAutosave();
  }

  private async renameDocument(): Promise<void> {
    const name = await promptText({ title: "重命名文件", value: this.doc.name });
    if (!name) return;
    this.edit("重命名文件", () => {
      this.doc.name = name;
    });
    this.updateFileTabLabel();
  }

  private resetDemo(): void {
    openDialog({
      title: "重置为示例文件",
      body: "<p>当前修改会被丢弃，并重新载入 Ridgeline 登山应用示例。确定继续吗？</p>",
      actions: [
        { label: "取消" },
        {
          label: "重置",
          danger: true,
          onClick: close => {
            close();
            this.doc = createRidgelineDocument();
            this.selection = [];
            this.history = [];
            this.future = [];
            this.stage.render();
            this.stage.zoomToFit();
            this.sidebars.render();
            this.updateFileTabLabel();
            this.notifyChrome();
            this.scheduleAutosave();
            this.toast("示例文件已重新载入", "success");
          }
        }
      ]
    });
  }

  share(): void {
    const link = `https://figcraft.local/f/${this.doc.id}`;
    void copyToClipboard(link);
    openDialog({
      title: "分享此文件",
      icon: "users",
      width: 440,
      body: `<p class="fc-dialog__lead">任何拿到链接的人都以「可编辑」权限加入这个本地演示会话。</p>
        <div class="fc-share-link"><code>${escapeHtml(link)}</code></div>
        <div class="fc-share-row"><span class="fc-avatar fc-avatar--tiny">MC</span><span>Maya Chen</span><em>所有者</em></div>
        <p class="fc-hint">这是本地演示：链接与协作者都不会真正联网。</p>`,
      actions: [{ label: "完成", primary: true }]
    });
  }

  private toggleTheme(): void {
    this.theme = this.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = this.theme;
    const toggle = document.querySelector<HTMLElement>("[data-theme-toggle]");
    if (toggle) toggle.innerHTML = icon(this.theme === "dark" ? "sun" : "moon", 15);
    this.stage.render();
    this.sidebars.render();
    this.notifyChrome();
    this.scheduleAutosave();
  }

  private scheduleAutosave(): void {
    window.clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => this.persist(), 450);
  }

  private persist(): void {
    try {
      const state: StoredState = {
        doc: serializeDocument(this.doc),
        theme: this.theme,
        ui: { leftTab: this.ui.leftTab }
      };
      localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(state));
      this.lastSavedAt = Date.now();
      this.renderStatus();
    } catch {
      // 本地存储不可用时静默忽略，不影响编辑。
    }
  }

  private loadStoredDocument(): FigDocument | null {
    try {
      const raw = localStorage.getItem(AUTOSAVE_KEY);
      if (!raw) return null;
      const state = JSON.parse(raw) as StoredState;
      if (state.theme === "light" || state.theme === "dark") document.documentElement.dataset.theme = state.theme;
      if (state.ui?.leftTab) this.ui.leftTab = state.ui.leftTab;
      return deserializeDocument(state.doc);
    } catch {
      return null;
    }
  }

  /* ------------------------------------------------------------------ */
  /* 帮助                                                                */
  /* ------------------------------------------------------------------ */

  private showShortcuts(): void {
    const rows: Array<[string, string]> = [
      ["移动 / 抓手", "V / H"],
      ["画板 / 矩形 / 椭圆", "F / R / O"],
      ["钢笔 / 文本 / 评论", "P / T / C"],
      ["缩放工具", "Z"],
      ["平移画布", "空格 + 拖拽 / 触控板"],
      ["缩放画布", "⌘ + 滚轮"],
      ["编组 / 取消编组", "⌘G / ⇧⌘G"],
      ["创建组件", "⌘⌥K"],
      ["自动布局", "⇧A"],
      ["创建副本", "⌘D"],
      ["删除图层", "⌫"],
      ["撤销 / 重做", "⌘Z / ⇧⌘Z"],
      ["适配画布 / 100%", "⌘0 / ⌘1"],
      ["缩放到选区", "⌘2"],
      ["上移 / 下移一层", "⌘] / ⌘["],
      ["保存 / 打开", "⌘S / ⌘O"],
      ["命令面板", "⌘K"],
      ["演示原型", "⌘↵"],
      ["微移图层", "方向键（Shift 加速）"]
    ];
    openDialog({
      title: "快捷键与手势",
      icon: "keyboard",
      width: 520,
      body: `<div class="fc-shortcut-grid">${rows
        .map(([label, keys]) => `<div class="fc-shortcut-grid__row"><span>${label}</span><kbd>${keys}</kbd></div>`)
        .join("")}</div>`,
      actions: [{ label: "知道了", primary: true }]
    });
  }

  private showAbout(): void {
    openDialog({
      title: "关于 FigCraft",
      icon: "logo",
      width: 460,
      body: `<p class="fc-dialog__lead">FigCraft 是一个用 LiteGUI 构建的界面设计与原型工作台：画板、自动布局、组件与变体、变量、原型连线和开发模式都能在浏览器里直接跑。</p>
        <div class="fc-about-grid">
          <div><strong>纯 TypeScript</strong><span>无框架依赖，DOM 渲染，离线可用</span></div>
          <div><strong>数据可迁移</strong><span>设计稿可保存为 .figcraft.json</span></div>
          <div><strong>开发交付</strong><span>Inspect 面板生成 CSS / React / Tailwind</span></div>
          <div><strong>LiteGUI 驱动</strong><span>桌面式面板与工具条组件</span></div>
        </div>
        <p class="fc-hint">灵感来自 ArtCraft 的 FigCraft 设计工具。</p>`,
      actions: [{ label: "开始创作", primary: true }]
    });
  }

  /* ------------------------------------------------------------------ */
  /* 评论                                                                */
  /* ------------------------------------------------------------------ */

  addComment(text: string, x: number, y: number): void {
    this.edit("添加评论", () => {
      this.doc.comments.push({
        id: uid("c"),
        pageId: this.page.id,
        x,
        y,
        text,
        author: "Maya Chen",
        createdAt: Date.now(),
        resolved: false
      });
    });
  }

  resolveComment(id: string): void {
    const comment = this.doc.comments.find(item => item.id === id);
    if (!comment) return;
    this.edit("更新评论状态", () => {
      comment.resolved = !comment.resolved;
    });
  }

  deleteComment(id: string): void {
    this.edit("删除评论", () => {
      this.doc.comments = this.doc.comments.filter(item => item.id !== id);
    });
  }

  openCommentThread(id: string): void {
    this.stage.showCommentThread(id);
  }
}

/* ------------------------------------------------------------------ */
/* 工具函数                                                            */
/* ------------------------------------------------------------------ */

const TOOL_KEYS_INVERSE: Record<Tool, string> = {
  move: "move",
  hand: "hand",
  frame: "frame",
  rect: "rect",
  ellipse: "ellipse",
  line: "line",
  pen: "pen",
  text: "text",
  comment: "comment",
  zoom: "zoom"
};

function removeFromPage(page: FigPage, id: string): void {
  const index = page.children.findIndex(node => node.id === id);
  if (index >= 0) {
    page.children.splice(index, 1);
    return;
  }
  for (const node of page.children) {
    const nested = node.children.findIndex(child => child.id === id);
    if (nested >= 0) {
      node.children.splice(nested, 1);
      return;
    }
    removeNested(node, id);
  }
}

function removeNested(parent: DocNode, id: string): boolean {
  const index = parent.children.findIndex(child => child.id === id);
  if (index >= 0) {
    parent.children.splice(index, 1);
    return true;
  }
  return parent.children.some(child => removeNested(child, id));
}

function countPageNodes(page: FigPage): number {
  let total = 0;
  const visit = (nodes: DocNode[]) => {
    for (const node of nodes) {
      total += 1;
      visit(node.children);
    }
  };
  visit(page.children);
  return total;
}

function collectWithInteractions(frame: DocNode): DocNode[] {
  const result: DocNode[] = [];
  const visit = (node: DocNode) => {
    if ((node.interactions ?? []).length) result.push(node);
    for (const child of node.children) visit(child);
  };
  visit(frame);
  return result;
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

if (document.querySelector("#app")) {
  const app = new FigCraftApp();
  app.start();
  (window as unknown as Record<string, unknown>).__figcraft = app;
}
