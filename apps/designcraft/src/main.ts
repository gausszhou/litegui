import "@gausszhou/litegui-components/style.css";
import "./style.css";

import { DockPanel, HeaderBar } from "@gausszhou/litegui-components";
import { icon } from "./icons";
import { composeDocument, type CompositionResult } from "./text";
import { pageThumbnail, renderSpread } from "./render";
import { dockPanelHtml } from "./panels";
import {
  openAbout,
  openAgentConsole,
  openCharacterStyleCreator,
  openFrameOptions,
  openObjectStyleCreator,
  openPreflight,
  openShortcuts,
  openStoryEditor,
  openStyleEditor,
  openSwatchEditor
} from "./dialogs";
import { renderExportView } from "./exporter";
import { escapeHtml, openPopover, toast, type MenuItem } from "./ui";
import {
  characterStyleById,
  cloneDocument,
  createSampleDocument,
  documentSummary,
  frameById,
  newId,
  pageById,
  paragraphStyleById,
  parentPageById,
  spreadIndexForPage,
  spreadLabel,
  spreadPages,
  storyById,
  textFramesOfStory
} from "./document";
import { PT_PER_CM, clamp, cmykToCss, parsePica, swatchById } from "./color";
import type { AppApi, DockTab, ExportState, FillTarget, ObjectStyle, Snapshot, StylesTab, Tool } from "./app-api";
import type { Document, Frame, Page, Paragraph, Story } from "./types";

type View = "layout" | "export";

interface DragState {
  mode: "none" | "move" | "resize" | "create" | "marquee" | "pan";
  startX: number;
  startY: number;
  startDocX: number;
  startDocY: number;
  handle: string;
  frameStart: Map<string, { x: number; y: number; w: number; h: number }>;
  createId: string;
  moved: boolean;
  viewStartX: number;
  viewStartY: number;
}

const TOOLS: Array<{ id: Tool; label: string; key: string; icon: string }> = [
  { id: "select", label: "Selection", key: "V", icon: "select" },
  { id: "directSelect", label: "Direct Selection", key: "A", icon: "directSelect" },
  { id: "pen", label: "Pen", key: "P", icon: "pen" },
  { id: "type", label: "Type", key: "T", icon: "type" },
  { id: "line", label: "Line", key: "\\", icon: "line" },
  { id: "rectFrame", label: "Rectangle Frame", key: "R", icon: "rectFrame" },
  { id: "rectangle", label: "Rectangle", key: "M", icon: "rectangle" },
  { id: "ellipse", label: "Ellipse", key: "L", icon: "ellipse" },
  { id: "imageTool", label: "Place Image", key: "I", icon: "imageTool" },
  { id: "gradient", label: "Gradient Swatch", key: "G", icon: "gradient" },
  { id: "eyedropper", label: "Eyedropper", key: "K", icon: "eyedropper" },
  { id: "hand", label: "Hand", key: "H", icon: "hand" },
  { id: "zoom", label: "Zoom", key: "Z", icon: "zoom" }
];

const WORKSPACES = ["Essentials", "Layout", "Type", "Print"] as const;
type WorkspaceName = (typeof WORKSPACES)[number];

const MOUNT = `<div class="dc-app">
  <header class="dc-topbar-slot" id="dc-topbar"></header>
  <div class="dc-docbar">
    <div class="dc-doc-tabs" id="dc-doc-tabs"></div>
    <div class="dc-doc-actions" id="dc-doc-actions"></div>
  </div>
  <div class="dc-body">
    <div class="dc-toolrail" id="dc-toolrail"></div>
    <div class="dc-stage">
      <div class="dc-ruler-corner" id="dc-ruler-corner">cm</div>
      <div class="dc-ruler-top"><canvas id="dc-ruler-top"></canvas></div>
      <div class="dc-ruler-left"><canvas id="dc-ruler-left"></canvas></div>
      <div class="dc-canvas-wrap" id="dc-canvas-wrap">
        <canvas id="dc-canvas"></canvas>
        <div class="dc-marquee" id="dc-marquee" hidden></div>
        <div class="dc-link-hint" id="dc-link-hint" hidden>Click a text frame to link the story · Esc to cancel</div>
      </div>
    </div>
    <aside class="dc-dock" id="dc-dock"></aside>
  </div>
  <footer class="dc-status" id="dc-status"></footer>
  <div class="dc-export-view" id="dc-export-view" hidden></div>
  <div class="dc-modal-root" id="dc-modal-root"></div>
</div>`;

export class DesignCraft implements AppApi {
  doc = createSampleDocument();
  layout!: CompositionResult;
  selection: string[] = [];
  activeId: string | null = null;
  activePageId = "page-3";
  dockTab: DockTab = "properties";
  dock!: DockPanel;
  stylesTab: StylesTab = "paragraph";
  fillTarget: FillTarget = "fill";
  fillSwatchId: string | null = "sw-plum";
  strokeSwatchId: string | null = "sw-black";
  showBaseline = false;
  showGuides = true;
  showMargins = true;
  showBleed = false;
  showFrames = true;
  preview = false;
  docVersion = 0;
  objectStyles: ObjectStyle[] = [
    { id: "object-photo", name: "Photo frame", fillId: "sw-black", strokeId: null, strokeWeight: 0.5 },
    { id: "object-text", name: "Text frame", fillId: null, strokeId: null, strokeWeight: 0.5 },
    { id: "object-rule", name: "Hairline rule", fillId: null, strokeId: "sw-plum", strokeWeight: 0.5 },
    { id: "object-box", name: "Sand panel", fillId: "sw-sand", strokeId: null, strokeWeight: 0.5 }
  ];
  exportState: ExportState = {
    preset: "pdf",
    filename: "quarterly-spring-issue.pdf",
    pages: "all",
    bleed: true,
    marks: true,
    dpi: 300,
    progress: 0,
    status: "Ready to export",
    exporting: false
  };

  private view: View = "layout";
  private tool: Tool = "select";
  private workspace: WorkspaceName = "Essentials";
  private scale = 0.62;
  private offsetX = 0;
  private offsetY = 0;
  private fitMode = true;
  private activeSpreadIndex = 1;
  private history: Snapshot[] = [];
  private future: Snapshot[] = [];
  private frameClipboard: Frame[] = [];
  private thumbs = new Map<string, { version: number; url: string }>();
  private drag: DragState = {
    mode: "none",
    startX: 0,
    startY: 0,
    startDocX: 0,
    startDocY: 0,
    handle: "",
    frameStart: new Map(),
    createId: "",
    moved: false,
    viewStartX: 0,
    viewStartY: 0
  };
  private spaceDown = false;
  private hoverId: string | null = null;
  private linkSourceId: string | null = null;
  private topbar!: HeaderBar;
  private canvas!: HTMLCanvasElement;
  private canvasWrap!: HTMLElement;
  private exportHost!: HTMLElement;
  private openInput!: HTMLInputElement;
  private rangeDirty = false;
  private resizeObserver!: ResizeObserver;
  private frameCounter = 0;

  start(): void {
    document.querySelector<HTMLElement>("#app")!.innerHTML = MOUNT;
    this.canvas = document.querySelector<HTMLCanvasElement>("#dc-canvas")!;
    this.canvasWrap = document.querySelector<HTMLElement>("#dc-canvas-wrap")!;
    this.exportHost = document.querySelector<HTMLElement>("#dc-export-view")!;
    this.openInput = document.createElement("input");
    this.openInput.type = "file";
    this.openInput.accept = ".designcraft,.json,application/json";
    this.openInput.hidden = true;
    this.openInput.addEventListener("change", () => this.handleOpen());
    document.body.appendChild(this.openInput);

    this.layout = composeDocument(this.doc);
    this.activeId = "frame-body-page-3";
    this.selection = [this.activeId];
    this.activePageId = "page-3";
    this.activeSpreadIndex = spreadIndexForPage(this.doc, "page-3");

    this.buildTopbar();
    this.buildDock();
    this.buildToolrail();
    this.bindEvents();
    this.installAgentApi();
    this.renderAll();
    this.fitSpread();
    this.renderAll();
    if (this.activeId) this.selectFrame(this.activeId);
  }

  /* ------------------------------------------------------------------ */
  /* Shell                                                               */
  /* ------------------------------------------------------------------ */

  private buildTopbar(): void {
    this.topbar = new HeaderBar({ id: "dc-topbar-bar", className: "dc-topbar", variant: "topbar" });
    this.topbar.appendTo(document.querySelector<HTMLElement>("#dc-topbar")!);

    const home = document.createElement("button");
    home.className = "dc-home";
    home.dataset.action = "home";
    home.title = "Home";
    home.innerHTML = icon("home", 16);
    this.topbar.left.appendChild(home);

    const menubar = document.createElement("nav");
    menubar.className = "dc-menubar";
    for (const [id, label] of [
      ["file", "File"],
      ["edit", "Edit"],
      ["layout", "Layout"],
      ["type", "Type"],
      ["object", "Object"],
      ["view", "View"],
      ["window", "Window"],
      ["help", "Help"]
    ] as const) {
      const button = document.createElement("button");
      button.className = "dc-menubar-item";
      button.dataset.menu = id;
      button.textContent = label;
      menubar.appendChild(button);
    }
    this.topbar.left.appendChild(menubar);

    const title = document.createElement("div");
    title.className = "dc-top-title";
    title.innerHTML = `DesignCraft <span>— Quarterly · Spring Issue</span>`;
    this.topbar.center.appendChild(title);

    const exportButton = document.createElement("button");
    exportButton.className = "dc-top-export";
    exportButton.dataset.action = "export-view";
    exportButton.innerHTML = `${icon("export", 14)}<span>Export</span>`;
    this.topbar.right.appendChild(exportButton);

    const workspace = document.createElement("button");
    workspace.className = "dc-workspace";
    workspace.dataset.action = "workspace";
    workspace.innerHTML = `<span id="dc-workspace-label">Essentials</span>${icon("chevronDown", 12)}`;
    this.topbar.right.appendChild(workspace);

    const search = document.createElement("label");
    search.className = "dc-search";
    search.innerHTML = `${icon(
      "search",
      13
    )}<input placeholder="Search text and objects" data-top-search spellcheck="false" />`;
    this.topbar.right.appendChild(search);

    for (const [action, iconName, label] of [
      ["share", "share", "Share"],
      ["notifications", "bell", "Notifications"],
      ["fullscreen", "fullscreen", "Full screen"]
    ] as const) {
      const button = document.createElement("button");
      button.className = "dc-top-icon";
      button.dataset.action = action;
      button.title = label;
      button.innerHTML = icon(iconName, 15);
      this.topbar.right.appendChild(button);
    }
  }

  private buildToolrail(): void {
    const rail = document.querySelector<HTMLElement>("#dc-toolrail")!;
    const fill = swatchById(this.doc, this.fillSwatchId);
    const stroke = swatchById(this.doc, this.strokeSwatchId);
    rail.innerHTML = `<div class="dc-tools">
        ${TOOLS.map(
          tool =>
            `<button class="dc-tool-btn${this.tool === tool.id ? " is-active" : ""}" data-tool="${tool.id}" title="${
              tool.label
            } (${tool.key})">${icon(tool.icon, 17)}</button>`
        ).join("")}
      </div>
      <div class="dc-fill-stroke">
        <button class="dc-fill-chip" data-action="focus-fill" title="Fill: ${escapeHtml(
          fill?.name ?? "[None]"
        )}" style="background:${fill && fill.kind !== "none" ? cmykToCss(fill.cmyk) : "transparent"}"></button>
        <button class="dc-stroke-chip" data-action="focus-stroke" title="Stroke: ${escapeHtml(
          stroke?.name ?? "[None]"
        )}" style="border-color:${stroke && stroke.kind !== "none" ? cmykToCss(stroke.cmyk) : "#888"}"></button>
        <button class="dc-fill-swap" data-action="swap-fill-stroke" title="Swap fill and stroke">${icon(
          "swap",
          13
        )}</button>
        <button class="dc-fill-default" data-action="default-fill-stroke" title="Default fill and stroke"></button>
      </div>`;
  }

  private renderDocbar(): void {
    const tabs = document.querySelector<HTMLElement>("#dc-doc-tabs")!;
    tabs.innerHTML = `<button class="dc-doc-tab is-active"><span class="dc-doc-tab-dot"></span><span class="dc-doc-tab-name">${escapeHtml(
      this.doc.name
    )}</span><span class="dc-doc-tab-zoom">@ ${this.zoomPercent()}%</span><span class="dc-doc-close" data-action="close-document" title="Close">${icon(
      "close",
      11
    )}</span></button>
      <button class="dc-doc-new" data-action="new-document" title="New document">${icon("plus", 13)}</button>`;
    const actions = document.querySelector<HTMLElement>("#dc-doc-actions")!;
    actions.innerHTML = `<button class="dc-doc-action${
      this.preview ? " is-active" : ""
    }" data-action="toggle-preview" title="Preview mode (W)">${icon("eye", 14)}<span>Preview</span></button>
      <button class="dc-doc-action" data-action="story-editor" title="Story editor">${icon(
        "story",
        14
      )}<span>Story</span></button>
      <button class="dc-doc-action" data-action="preflight" title="Preflight">${icon(
        "preflight",
        14
      )}<span>Preflight</span></button>
      <button class="dc-doc-action" data-action="agent-console" title="Agent console">${icon(
        "agent",
        14
      )}<span>Agent</span></button>`;
  }

  private zoomPercent(): string {
    const percent = this.scale * 100;
    return percent < 10 ? percent.toFixed(1) : `${Math.round(percent)}`;
  }

  private renderStatus(): void {
    const host = document.querySelector<HTMLElement>("#dc-status")!;
    const overset = Object.values(this.layout.frames).filter(frame => frame.overset).length;
    const issues = this.layout.issues.length;
    host.innerHTML = `<div class="dc-status-group">
        <button class="dc-status-zoom" data-action="zoom-menu" title="Zoom level">${this.zoomPercent()}%</button>
        <input class="dc-status-slider" type="range" min="8" max="400" step="1" value="${Math.round(
          this.scale * 100
        )}" data-zoom-slider title="Zoom" />
        <span class="dc-status-sep"></span>
        <button class="dc-status-step" data-action="spread-prev" title="Previous spread">${icon(
          "chevronLeft",
          11
        )}</button>
        <span class="dc-status-spread" id="dc-status-spread">${spreadLabel(this.spread())}</span>
        <button class="dc-status-step" data-action="spread-next" title="Next spread">${icon(
          "chevronRight",
          11
        )}</button>
        <span class="dc-status-sep"></span>
        <span class="dc-status-document">${escapeHtml(this.selectionFrameName())}</span>
      </div>
      <span class="dc-spacer"></span>
      <button class="dc-status-preflight${issues ? " has-issues" : ""}" data-action="preflight">${
      issues ? `${issues} issue${issues === 1 ? "" : "s"}` : "No errors"
    }</button>
      <span class="dc-status-sep"></span>
      <span class="dc-compose-stats" id="dc-compose-stats">${this.layout.stats.lines} lines · ${overset} overset · ${
      this.layout.stats.paragraphs
    } ¶</span>
      <span class="dc-status-sep"></span>
      <button class="dc-status-agent" data-action="agent-console" title="JSON control channel">${icon(
        "agent",
        12
      )} JSON</button>`;
  }

  /* ------------------------------------------------------------------ */
  /* Layout helpers                                                      */
  /* ------------------------------------------------------------------ */

  spread(): Page[] {
    return spreadPages(this.doc)[this.activeSpreadIndex] ?? spreadPages(this.doc)[0] ?? [];
  }

  activePage(): Page | null {
    return pageById(this.doc, this.activePageId);
  }

  activeFrame(): Frame | null {
    return this.activeId ? frameById(this.doc, this.activeId) : null;
  }

  activeFrames(): Frame[] {
    return this.selection.map(id => frameById(this.doc, id)).filter((frame): frame is Frame => Boolean(frame));
  }

  styleOfFrame(frame: Frame | null): import("./types").ParagraphStyle | null {
    if (!frame?.storyId) return null;
    const story = storyById(this.doc, frame.storyId);
    const paragraph = story?.paragraphs[0];
    return paragraph ? paragraphStyleById(this.doc, paragraph.styleId) : null;
  }

  selectedStyle(): import("./types").ParagraphStyle | null {
    return this.styleOfFrame(this.activeFrame());
  }

  selectionFrameName(): string {
    const frames = this.activeFrames();
    if (frames.length === 0) return "No selection";
    if (frames.length > 1) return `${frames.length} objects selected`;
    return frames[0].name;
  }

  pageThumb(page: Page): string {
    const cached = this.thumbs.get(page.id);
    if (cached && cached.version === this.docVersion) return cached.url;
    const url = pageThumbnail(this.doc, this.layout.frames, page, 132);
    this.thumbs.set(page.id, { version: this.docVersion, url });
    return url;
  }

  private buildDock(): void {
    const host = document.querySelector<HTMLElement>("#dc-dock")!;
    this.dock = new DockPanel({
      side: "right",
      tabs: [
        { id: "properties", label: "Properties", icon: "properties" },
        { id: "pages", label: "Pages", icon: "pages" },
        { id: "layers", label: "Layers", icon: "layers" },
        { id: "styles", label: "Styles", icon: "styles" },
        { id: "swatches", label: "Swatches", icon: "swatches" }
      ].map(tab => ({ ...tab, attrs: { "data-action": "dock-tab" } })),
      activeTab: this.dockTab,
      resizable: false,
      collapsible: false,
      onTabChange: id => {
        this.dockTab = id as DockTab;
        // 构造期间也会触发首次 tabchange，此时 this.dock 还没赋值
        if (this.dock) this.renderDock();
        if (this.dock) this.dock.body.scrollTop = 0;
        this.renderStatus();
      }
    });
    this.dock.root.classList.add("dc-dock-panel");
    host.append(this.dock.root);
  }

  renderAll(): void {
    this.renderCanvas();
    this.renderRulers();
    this.renderDock();
    this.renderDocbar();
    this.renderStatus();
    this.buildToolrail();
  }

  renderDock(): void {
    this.dock.setContent(dockPanelHtml(this));
  }

  reflow(): void {
    this.layout = composeDocument(this.doc);
    this.docVersion += 1;
  }

  pushHistory(): void {
    this.history.push({
      doc: JSON.stringify(this.doc),
      activeId: this.activeId,
      selection: [...this.selection],
      activePageId: this.activePageId
    });
    if (this.history.length > 60) this.history.shift();
    this.future = [];
  }

  toast(message: string): void {
    toast(message);
  }

  /* ------------------------------------------------------------------ */
  /* Canvas                                                              */
  /* ------------------------------------------------------------------ */

  private dpr(): number {
    return Math.max(1, window.devicePixelRatio || 1);
  }

  renderCanvas(): void {
    renderSpread(this.canvas, {
      doc: this.doc,
      composition: this.layout.frames,
      spread: this.spread(),
      view: { scale: this.scale, offsetX: this.offsetX, offsetY: this.offsetY, dpr: this.dpr() },
      showGuides: this.showGuides && !this.preview,
      showMargins: this.showMargins && !this.preview,
      showBaseline: this.showBaseline && !this.preview,
      showFrames: this.showFrames && !this.preview,
      preview: this.preview,
      selection: this.preview ? [] : this.selection,
      activeId: this.preview ? null : this.activeId,
      hoverId: this.preview ? null : this.hoverId,
      linkSourceId: this.preview ? null : this.linkSourceId,
      showBleed: this.showBleed && !this.preview
    });
  }

  private renderRulers(): void {
    const top = document.querySelector<HTMLCanvasElement>("#dc-ruler-top");
    const left = document.querySelector<HTMLCanvasElement>("#dc-ruler-left");
    if (top) this.paintRuler(top, "horizontal");
    if (left) this.paintRuler(left, "vertical");
    const corner = document.querySelector<HTMLElement>("#dc-ruler-corner");
    if (corner) corner.textContent = "cm";
  }

  private paintRuler(canvas: HTMLCanvasElement, axis: "horizontal" | "vertical"): void {
    const dpr = this.dpr();
    const width = axis === "horizontal" ? Math.max(1, this.canvasWrap.clientWidth) : 18;
    const height = axis === "horizontal" ? 18 : Math.max(1, this.canvasWrap.clientHeight);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#1b1b1b";
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = "#3a3a3a";
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (axis === "horizontal") {
      ctx.moveTo(0, height - 0.5);
      ctx.lineTo(width, height - 0.5);
    } else {
      ctx.moveTo(width - 0.5, 0);
      ctx.lineTo(width - 0.5, height);
    }
    ctx.stroke();
    ctx.font = '8px Inter, "Segoe UI", sans-serif';
    ctx.fillStyle = "#9a9a9a";
    ctx.strokeStyle = "#6d6d6d";
    const offset = axis === "horizontal" ? this.offsetX : this.offsetY;
    const size = axis === "horizontal" ? width : height;
    const startDoc = -offset / this.scale;
    const endDoc = (size - offset) / this.scale;
    const firstCm = Math.floor(startDoc / PT_PER_CM);
    const lastCm = Math.ceil(endDoc / PT_PER_CM);
    ctx.textAlign = axis === "horizontal" ? "left" : "center";
    ctx.textBaseline = "top";
    for (let cm = firstCm; cm <= lastCm; cm += 1) {
      const position = offset + cm * PT_PER_CM * this.scale;
      const major = cm % 5 === 0;
      ctx.beginPath();
      if (axis === "horizontal") {
        ctx.moveTo(position + 0.5, height);
        ctx.lineTo(position + 0.5, height - (major ? 8 : 4));
      } else {
        ctx.moveTo(width, position + 0.5);
        ctx.lineTo(width - (major ? 8 : 4), position + 0.5);
      }
      ctx.stroke();
      if (major) {
        if (axis === "horizontal") ctx.fillText(`${cm}`, position + 3, 2);
        else {
          ctx.save();
          ctx.translate(5, position + 2);
          ctx.rotate(-Math.PI / 2);
          ctx.fillText(`${cm}`, 0, 0);
          ctx.restore();
        }
      }
    }
    for (const frame of this.activeFrames()) {
      const page = pageById(this.doc, frame.pageId);
      if (!page) continue;
      const pageIndex = this.spread().findIndex(item => item.id === page.id);
      if (pageIndex < 0) continue;
      const start = (axis === "horizontal" ? pageIndex * this.doc.pageWidth + frame.x : frame.y) * this.scale + offset;
      const length = (axis === "horizontal" ? frame.w : frame.h) * this.scale;
      ctx.fillStyle = "rgba(91, 156, 255, 0.55)";
      if (axis === "horizontal") ctx.fillRect(start, height - 3, length, 3);
      else ctx.fillRect(width - 3, start, 3, length);
    }
  }

  private fitSpread(): void {
    const rect = this.canvasWrap.getBoundingClientRect();
    const spread = this.spread();
    if (!rect.width || !rect.height || spread.length === 0) return;
    const width = spread.length * this.doc.pageWidth;
    const usableW = Math.max(240, rect.width - 96);
    const usableH = Math.max(240, rect.height - 96);
    this.scale = clamp(Math.min(usableW / width, usableH / this.doc.pageHeight), 0.08, 4);
    this.offsetX = (rect.width - width * this.scale) / 2;
    this.offsetY = (rect.height - this.doc.pageHeight * this.scale) / 2;
    this.fitMode = true;
  }

  private zoomTo(percent: number, anchor?: { x: number; y: number }): void {
    const next = clamp(percent / 100, 0.08, 4);
    if (anchor) this.zoomAt(anchor.x, anchor.y, next / this.scale);
    else {
      const rect = this.canvasWrap.getBoundingClientRect();
      this.zoomAt(rect.width / 2, rect.height / 2, next / this.scale);
    }
    this.fitMode = false;
    this.renderAll();
  }

  private zoomAt(canvasX: number, canvasY: number, factor: number): void {
    const next = clamp(this.scale * factor, 0.08, 4);
    const docX = (canvasX - this.offsetX) / this.scale;
    const docY = (canvasY - this.offsetY) / this.scale;
    this.scale = next;
    this.offsetX = canvasX - docX * next;
    this.offsetY = canvasY - docY * next;
    this.fitMode = false;
  }

  private centerSpread(): void {
    const rect = this.canvasWrap.getBoundingClientRect();
    const width = this.spread().length * this.doc.pageWidth;
    this.offsetX = (rect.width - width * this.scale) / 2;
    this.offsetY = (rect.height - this.doc.pageHeight * this.scale) / 2;
  }

  private docPointFromEvent(event: { clientX: number; clientY: number }): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left - this.offsetX) / this.scale,
      y: (event.clientY - rect.top - this.offsetY) / this.scale
    };
  }

  private screenPointFromEvent(event: { clientX: number; clientY: number }): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  private pageAndFrameAt(point: { x: number; y: number }): { page: Page; frame: Frame } | null {
    const spread = this.spread();
    const pageIndex = Math.floor(point.x / this.doc.pageWidth);
    const page = spread[pageIndex];
    if (!page) return null;
    const localX = point.x - pageIndex * this.doc.pageWidth;
    const pageFrames = this.doc.frames.filter(frame => frame.pageId === page.id);
    for (let index = pageFrames.length - 1; index >= 0; index -= 1) {
      const frame = pageFrames[index];
      const layer = this.doc.layers.find(item => item.id === frame.layerId);
      if (frame.hidden || (layer && !layer.visible)) continue;
      if (localX >= frame.x && localX <= frame.x + frame.w && point.y >= frame.y && point.y <= frame.y + frame.h) {
        return { page, frame };
      }
    }
    return null;
  }

  private frameScreenRect(frame: Frame): { x: number; y: number; w: number; h: number } | null {
    const page = pageById(this.doc, frame.pageId);
    if (!page) return null;
    const index = this.spread().findIndex(item => item.id === page.id);
    if (index < 0) return null;
    return {
      x: this.offsetX + (index * this.doc.pageWidth + frame.x) * this.scale,
      y: this.offsetY + frame.y * this.scale,
      w: frame.w * this.scale,
      h: frame.h * this.scale
    };
  }

  private handleAt(screen: { x: number; y: number }): string {
    const frame = this.activeFrame();
    if (!frame || frame.locked) return "";
    const rect = this.frameScreenRect(frame);
    if (!rect) return "";
    const near = 7;
    const positions: Array<[string, number, number]> = [
      ["nw", rect.x, rect.y],
      ["n", rect.x + rect.w / 2, rect.y],
      ["ne", rect.x + rect.w, rect.y],
      ["e", rect.x + rect.w, rect.y + rect.h / 2],
      ["se", rect.x + rect.w, rect.y + rect.h],
      ["s", rect.x + rect.w / 2, rect.y + rect.h],
      ["sw", rect.x, rect.y + rect.h],
      ["w", rect.x, rect.y + rect.h / 2]
    ];
    for (const [name, x, y] of positions) {
      if (Math.abs(screen.x - x) <= near && Math.abs(screen.y - y) <= near) return name;
    }
    return "";
  }

  private portAt(screen: { x: number; y: number }): { frame: Frame; port: "in" | "out" } | null {
    const inset = 11;
    for (const frame of this.activeFrames()) {
      if (frame.kind !== "text") continue;
      const rect = this.frameScreenRect(frame);
      if (!rect) continue;
      if (Math.hypot(screen.x - (rect.x + rect.w - inset), screen.y - (rect.y + rect.h - inset)) <= 9) {
        return { frame, port: "out" };
      }
      if (Math.hypot(screen.x - (rect.x + inset), screen.y - (rect.y + inset)) <= 9) {
        return { frame, port: "in" };
      }
    }
    for (const frame of this.doc.frames) {
      if (frame.kind !== "text") continue;
      const rect = this.frameScreenRect(frame);
      if (!rect) continue;
      if (Math.hypot(screen.x - (rect.x + rect.w - inset), screen.y - (rect.y + rect.h - inset)) <= 8) {
        return { frame, port: "out" };
      }
    }
    return null;
  }

  private updateLinkHint(): void {
    const hint = document.querySelector<HTMLElement>("#dc-link-hint");
    if (hint) hint.hidden = !this.linkSourceId;
  }

  /* ------------------------------------------------------------------ */
  /* Selection and navigation                                            */
  /* ------------------------------------------------------------------ */

  selectFrame(id: string | null, additive = false): void {
    if (!id) {
      this.selection = [];
      this.activeId = null;
      this.renderAll();
      return;
    }
    const frame = frameById(this.doc, id);
    if (!frame) return;
    if (additive) {
      this.selection = this.selection.includes(id)
        ? this.selection.filter(item => item !== id)
        : [...this.selection, id];
      this.activeId = this.selection.includes(id) ? id : this.selection[this.selection.length - 1] ?? null;
    } else {
      this.selection = [id];
      this.activeId = id;
    }
    this.activePageId = frame.pageId;
    if (frame.fillId) this.fillSwatchId = frame.fillId;
    if (frame.strokeId) this.strokeSwatchId = frame.strokeId;
    const spreadIndex = spreadIndexForPage(this.doc, frame.pageId);
    if (spreadIndex >= 0 && spreadIndex !== this.activeSpreadIndex) {
      this.activeSpreadIndex = spreadIndex;
      if (this.fitMode) this.fitSpread();
      else this.centerSpread();
    }
    this.renderAll();
  }

  selectFrames(ids: string[]): void {
    this.selection = [...ids];
    this.activeId = ids[ids.length - 1] ?? null;
    this.renderAll();
  }

  gotoPage(pageId: string): void {
    const page = pageById(this.doc, pageId);
    if (!page) return;
    this.activePageId = pageId;
    this.activeSpreadIndex = Math.max(0, spreadIndexForPage(this.doc, pageId));
    if (this.fitMode) this.fitSpread();
    else this.centerSpread();
    this.renderAll();
  }

  gotoSpread(delta: number): void {
    const spreads = spreadPages(this.doc);
    const next = clamp(this.activeSpreadIndex + delta, 0, spreads.length - 1);
    const page = spreads[next]?.[0];
    if (page) this.gotoPage(page.id);
  }

  /* ------------------------------------------------------------------ */
  /* Editing                                                             */
  /* ------------------------------------------------------------------ */

  private refresh(): void {
    this.reflow();
    this.renderAll();
  }

  updateStyleField(prop: string, value: string | number | boolean): void {
    const style = this.selectedStyle();
    if (!style) return;
    this.pushHistory();
    switch (prop) {
      case "font":
        style.font = String(value) as typeof style.font;
        break;
      case "size": {
        const size = Number(value);
        if (!Number.isFinite(size) || size < 1) return;
        style.size = size;
        break;
      }
      case "leading": {
        const leading = Number(value);
        if (!Number.isFinite(leading) || leading < 1) return;
        style.leading = leading;
        break;
      }
      case "tracking": {
        const tracking = Number(value);
        if (!Number.isFinite(tracking)) return;
        style.tracking = tracking;
        break;
      }
      case "firstLineIndent":
        style.firstLineIndent = parsePica(String(value)) ?? style.firstLineIndent;
        break;
      case "spaceBefore": {
        const before = Number(value);
        if (!Number.isFinite(before)) return;
        style.spaceBefore = before;
        break;
      }
      case "spaceAfter": {
        const after = Number(value);
        if (!Number.isFinite(after)) return;
        style.spaceAfter = after;
        break;
      }
      case "hyphenate":
        style.hyphenate = Boolean(value);
        break;
      case "opticalMargin":
        style.opticalMargin = Boolean(value);
        break;
      case "composer":
        style.composer = value === "single" ? "single" : "adobe";
        break;
      default:
        return;
    }
    this.refresh();
  }

  updateStylePatch(patch: import("./types").ParagraphStyle | Partial<import("./types").ParagraphStyle>): void {
    const style = this.selectedStyle();
    if (!style) return;
    this.pushHistory();
    Object.assign(style, patch);
    this.refresh();
  }

  updateFrameProp(prop: string, value: string | number | boolean): void {
    const frames = this.activeFrames();
    if (frames.length === 0) return;
    const frame = frames[0];
    if (frame.locked) return;
    this.pushHistory();
    const number = typeof value === "number" ? value : Number(value);
    switch (prop) {
      case "x":
      case "y":
      case "w":
      case "h": {
        const parsed = parsePica(String(value));
        if (parsed === null) return;
        frame[prop] = prop === "w" || prop === "h" ? Math.max(4, parsed) : parsed;
        break;
      }
      case "rotation":
        if (!Number.isFinite(number)) return;
        frame.rotation = number;
        break;
      case "strokeWeight":
        if (!Number.isFinite(number)) return;
        frame.strokeWeight = Math.max(0, number);
        break;
      case "opacity":
        if (!Number.isFinite(number)) return;
        frame.opacity = clamp(number / 100, 0, 1);
        break;
      case "columns":
        if (!Number.isFinite(number)) return;
        frame.columns = clamp(Math.round(number), 1, 8);
        break;
      case "gutter":
        frame.gutter = parsePica(String(value)) ?? frame.gutter;
        break;
      case "inset-top":
      case "inset-right":
      case "inset-bottom":
      case "inset-left": {
        const index = ["top", "right", "bottom", "left"].indexOf(prop.replace("inset-", ""));
        const inset = [...(frame.inset ?? [0, 0, 0, 0])] as [number, number, number, number];
        inset[index] = parsePica(String(value)) ?? inset[index];
        frame.inset = inset;
        break;
      }
      case "alignBaseline":
        frame.alignBaseline = Boolean(value);
        break;
      default:
        return;
    }
    this.refresh();
  }

  updateFramePatch(patch: Partial<Frame>): void {
    const frames = this.activeFrames();
    if (frames.length === 0) return;
    this.pushHistory();
    for (const frame of frames) Object.assign(frame, patch);
    this.refresh();
  }

  updateWrapProp(prop: string, value: string | number | boolean): void {
    const frame = this.activeFrame();
    if (!frame) return;
    this.pushHistory();
    if (prop === "offset") frame.wrap.offset = parsePica(String(value)) ?? frame.wrap.offset;
    else if (prop === "sides") frame.wrap.sides = value as typeof frame.wrap.sides;
    this.refresh();
  }

  updateDocumentField(field: string, value: string | number | boolean): void {
    this.pushHistory();
    if (field.startsWith("margin-")) {
      const side = field.replace("margin-", "") as keyof typeof this.doc.margins;
      const parsed = parsePica(String(value));
      if (parsed !== null) this.doc.margins[side] = Math.max(0, parsed);
    } else if (field === "columns") {
      this.doc.columns = clamp(Math.round(Number(value)), 1, 8);
    } else if (field === "gutter") {
      this.doc.gutter = parsePica(String(value)) ?? this.doc.gutter;
    } else if (field === "bleed") {
      this.doc.bleed = Math.max(0, parsePica(String(value)) ?? this.doc.bleed);
    } else if (field === "baseline-grid") {
      const grid = Number(value);
      if (!Number.isFinite(grid) || grid < 2) return;
      this.doc.baselineGrid = grid;
    } else if (field === "baseline-offset") {
      this.doc.baselineOffset = parsePica(String(value)) ?? this.doc.baselineOffset;
    } else {
      return;
    }
    this.refresh();
  }

  applyParagraphStyle(styleId: string): void {
    const frame = this.activeFrame();
    if (!frame?.storyId) {
      toast("Select a text frame to apply a paragraph style.");
      return;
    }
    const story = storyById(this.doc, frame.storyId);
    if (!story) return;
    this.pushHistory();
    for (const paragraph of story.paragraphs) paragraph.styleId = styleId;
    this.refresh();
    toast(`Applied “${paragraphStyleById(this.doc, styleId)?.name ?? styleId}”.`);
  }

  applyCharacterStyle(charStyleId: string): void {
    const frame = this.activeFrame();
    if (!frame?.storyId) {
      toast("Select a text frame to apply a character style.");
      return;
    }
    const story = storyById(this.doc, frame.storyId);
    const style = characterStyleById(this.doc, charStyleId);
    if (!story || !style) return;
    this.pushHistory();
    for (const paragraph of story.paragraphs) {
      paragraph.runs = paragraph.text ? [{ start: 0, end: paragraph.text.length, charStyleId }] : [];
    }
    this.refresh();
    toast(`Applied character style “${style.name}”.`);
  }

  applyObjectStyle(styleId: string): void {
    const style = this.objectStyles.find(item => item.id === styleId);
    const frames = this.activeFrames();
    if (!style || frames.length === 0) {
      toast("Select an object to apply an object style.");
      return;
    }
    this.pushHistory();
    for (const frame of frames) {
      frame.fillId = style.fillId;
      frame.strokeId = style.strokeId;
      frame.strokeWeight = style.strokeWeight;
    }
    this.refresh();
    toast(`Applied object style “${style.name}”.`);
  }

  applySwatch(swatchId: string): void {
    const swatch = swatchById(this.doc, swatchId);
    if (!swatch) return;
    if (this.fillTarget === "text") {
      const style = this.selectedStyle();
      if (!style) {
        toast("Select a text frame to colour its type.");
        return;
      }
      this.pushHistory();
      style.fillId = swatchId;
      this.refresh();
      toast(`Type colour: ${swatch.name}.`);
      return;
    }
    const frames = this.activeFrames();
    if (frames.length === 0) {
      toast("Select a frame first.");
      return;
    }
    this.pushHistory();
    for (const frame of frames) {
      if (this.fillTarget === "fill") frame.fillId = swatchId;
      else frame.strokeId = swatchId;
    }
    if (this.fillTarget === "fill") this.fillSwatchId = swatchId;
    else this.strokeSwatchId = swatchId;
    this.refresh();
    toast(`${this.fillTarget === "fill" ? "Fill" : "Stroke"}: ${swatch.name}.`);
  }

  setFillTarget(target: FillTarget): void {
    this.fillTarget = target;
    this.renderDock();
  }

  addSwatch(name: string, cmyk: { c: number; m: number; y: number; k: number }, spot: boolean): void {
    this.pushHistory();
    this.doc.swatches.push({ id: newId("sw"), name, cmyk, kind: spot ? "spot" : "process" });
    this.refresh();
    this.toast(`Swatch “${name}” added.`);
  }

  addParagraphStyle(patch: Partial<import("./types").ParagraphStyle>): void {
    const base = this.doc.paragraphStyles[0];
    const style = {
      ...base,
      ...patch,
      id: newId("style"),
      name: patch.name?.trim() || "New Paragraph Style"
    };
    this.pushHistory();
    this.doc.paragraphStyles.push(style);
    const story = storyById(this.doc, this.activeFrame()?.storyId);
    if (story) for (const paragraph of story.paragraphs) paragraph.styleId = style.id;
    this.refresh();
  }

  addCharacterStyle(name: string, baseId: string): void {
    const base = characterStyleById(this.doc, baseId) ?? this.doc.characterStyles[0];
    this.pushHistory();
    this.doc.characterStyles.push({ ...base, id: newId("char"), name });
    this.renderDock();
    this.toast(`Character style “${name}” created.`);
  }

  addObjectStyle(name: string, baseId: string): void {
    const base = this.objectStyles.find(item => item.id === baseId) ?? this.objectStyles[0];
    this.objectStyles.push({ ...base, id: newId("object"), name });
    this.renderDock();
    this.toast(`Object style “${name}” created.`);
  }

  updateStoryParagraphs(frameId: string, paragraphs: Paragraph[]): void {
    const frame = frameById(this.doc, frameId);
    const story = storyById(this.doc, frame?.storyId);
    if (!frame || !story) return;
    this.pushHistory();
    story.paragraphs = paragraphs;
    this.refresh();
  }

  addPage(): void {
    this.pushHistory();
    const current = this.activePage() ?? this.doc.pages[this.doc.pages.length - 1];
    const page: Page = {
      id: newId("page"),
      number: 0,
      parentId: current?.parentId ?? null
    };
    const index = current ? this.doc.pages.findIndex(item => item.id === current.id) + 1 : this.doc.pages.length;
    this.doc.pages.splice(index, 0, page);
    this.doc.pages.forEach((item, pageIndex) => {
      item.number = pageIndex + 1;
    });
    this.activePageId = page.id;
    this.activeSpreadIndex = Math.max(0, spreadIndexForPage(this.doc, page.id));
    this.fitMode = true;
    this.refresh();
    this.fitSpread();
    this.renderAll();
    this.toast(`Page ${page.number} added.`);
  }

  deleteActivePage(): void {
    if (this.doc.pages.length <= 1) {
      this.toast("A document needs at least one page.");
      return;
    }
    this.pushHistory();
    const index = this.doc.pages.findIndex(page => page.id === this.activePageId);
    this.doc.frames = this.doc.frames.filter(frame => frame.pageId !== this.activePageId);
    this.doc.pages.splice(index, 1);
    this.doc.pages.forEach((page, pageIndex) => {
      page.number = pageIndex + 1;
    });
    const next = this.doc.pages[Math.max(0, Math.min(index, this.doc.pages.length - 1))];
    this.activePageId = next.id;
    this.activeSpreadIndex = Math.max(0, spreadIndexForPage(this.doc, next.id));
    this.selection = [];
    this.activeId = null;
    this.fitMode = true;
    this.refresh();
    this.fitSpread();
    this.renderAll();
    this.toast("Page deleted.");
  }

  applyParentPage(parentId: string): void {
    const page = this.activePage();
    const parent = parentPageById(this.doc, parentId);
    if (!page || !parent) return;
    this.pushHistory();
    page.parentId = page.parentId === parentId ? null : parentId;
    this.refresh();
    this.toast(page.parentId ? `Applied ${parent.name}.` : "Parent page removed.");
  }

  toggleFacing(): void {
    this.pushHistory();
    this.doc.facing = !this.doc.facing;
    const page = this.activePage();
    this.activeSpreadIndex = page ? Math.max(0, spreadIndexForPage(this.doc, page.id)) : 0;
    this.fitMode = true;
    this.refresh();
    this.fitSpread();
    this.renderAll();
  }

  duplicateSelected(): void {
    const frames = this.activeFrames();
    if (frames.length === 0) return;
    this.pushHistory();
    const copies = frames.map(frame => {
      const copy: Frame = JSON.parse(JSON.stringify(frame));
      copy.id = newId("frame");
      copy.name = `${frame.name} copy`;
      copy.x += 12;
      copy.y += 12;
      copy.locked = false;
      if (copy.storyId) {
        const thread = textFramesOfStory(this.doc, copy.storyId);
        copy.threadIndex = Math.max(0, ...thread.map(item => item.threadIndex ?? 0)) + 1;
      }
      this.doc.frames.push(copy);
      return copy;
    });
    this.selection = copies.map(frame => frame.id);
    this.activeId = copies[0].id;
    this.refresh();
    this.toast(`Duplicated ${copies.length} object${copies.length === 1 ? "" : "s"}.`);
  }

  deleteSelected(): void {
    if (this.selection.length === 0) return;
    this.pushHistory();
    const removed = new Set(this.selection);
    this.doc.frames = this.doc.frames.filter(frame => !removed.has(frame.id) || frame.locked);
    this.selection = [];
    this.activeId = null;
    this.refresh();
    this.toast("Deleted selection.");
  }

  lockSelection(locked: boolean): void {
    const frames = this.activeFrames();
    if (!frames.length) return;
    this.pushHistory();
    for (const frame of frames) frame.locked = locked;
    this.refresh();
    this.toast(locked ? "Selection locked." : "Selection unlocked.");
  }

  bringToFront(): void {
    if (!this.selection.length) return;
    this.pushHistory();
    const selected = this.doc.frames.filter(frame => this.selection.includes(frame.id));
    this.doc.frames = [...this.doc.frames.filter(frame => !this.selection.includes(frame.id)), ...selected];
    this.refresh();
  }

  sendToBack(): void {
    if (!this.selection.length) return;
    this.pushHistory();
    const selected = this.doc.frames.filter(frame => this.selection.includes(frame.id));
    this.doc.frames = [...selected, ...this.doc.frames.filter(frame => !this.selection.includes(frame.id))];
    this.refresh();
  }

  alignSelection(align: string): void {
    const frames = this.activeFrames();
    if (frames.length < 2) {
      this.toast("Select at least two objects to align.");
      return;
    }
    this.pushHistory();
    const left = Math.min(...frames.map(frame => frame.x));
    const right = Math.max(...frames.map(frame => frame.x + frame.w));
    const top = Math.min(...frames.map(frame => frame.y));
    const bottom = Math.max(...frames.map(frame => frame.y + frame.h));
    const centerX = (left + right) / 2;
    const centerY = (top + bottom) / 2;
    if (align === "distribute") {
      const sorted = frames.slice().sort((a, b) => a.x - b.x);
      const gap =
        sorted.length > 1 ? (right - left - sorted.reduce((sum, frame) => sum + frame.w, 0)) / (sorted.length - 1) : 0;
      let cursor = left;
      for (const frame of sorted) {
        frame.x = cursor;
        cursor += frame.w + gap;
      }
    } else {
      for (const frame of frames) {
        if (align === "left") frame.x = left;
        else if (align === "right") frame.x = right - frame.w;
        else if (align === "center") frame.x = centerX - frame.w / 2;
        else if (align === "top") frame.y = top;
        else if (align === "bottom") frame.y = bottom - frame.h;
        else if (align === "middle") frame.y = centerY - frame.h / 2;
      }
    }
    this.refresh();
  }

  fillWithPlaceholder(): void {
    const frame = this.activeFrame();
    const story = storyById(this.doc, frame?.storyId);
    if (!frame || !story) {
      toast("Select a text frame to fill.");
      return;
    }
    this.pushHistory();
    const styleId = story.paragraphs[0]?.styleId ?? "style-body";
    const lorem = [
      "The quiet machinery of the page begins with the grid. Once the margins are set and the columns are in step, every other decision has something to answer to.",
      "Type sets the pace: a measure that is too wide tires the eye, a measure that is too narrow breaks the thought. The composer finds the balance, line by line.",
      "Colour, when it arrives, should feel inevitable rather than added — one spot ink, warmed by paper, can carry a whole issue."
    ];
    story.paragraphs = lorem.map(text => ({ id: newId("p"), styleId, text, runs: [] }));
    this.refresh();
    this.toast("Frame filled with placeholder text.");
  }

  updateDocumentFromPatch(patch: Partial<typeof this.doc>): void {
    Object.assign(this.doc, patch);
    this.refresh();
  }

  /* ------------------------------------------------------------------ */
  /* Dialogs                                                             */
  /* ------------------------------------------------------------------ */

  openStoryEditor(): void {
    openStoryEditor(this);
  }

  openStyleEditor(styleId?: string): void {
    openStyleEditor(this, styleId ?? this.selectedStyle()?.id);
  }

  openFrameOptions(): void {
    openFrameOptions(this);
  }

  openPreflight(): void {
    openPreflight(this);
  }

  openAgent(): void {
    openAgentConsole(this);
  }

  openSwatchEditor(): void {
    openSwatchEditor(this);
  }

  openShortcuts(): void {
    openShortcuts(this);
  }

  /* ------------------------------------------------------------------ */
  /* Agent channel                                                       */
  /* ------------------------------------------------------------------ */

  private installAgentApi(): void {
    const api = {
      version: "0.21.1-web",
      commands: this.agentCommandList(),
      run: (input: string | Record<string, unknown>) =>
        this.runAgentCommand(typeof input === "string" ? input : JSON.stringify(input)),
      getDocument: () => this.agentDocumentSummary()
    };
    (window as Window & { designcraft?: typeof api }).designcraft = api;
  }

  agentCommandList(): string[] {
    return [
      "getDocument",
      "listFrames",
      "getFrame",
      "select",
      "setFrame",
      "setText",
      "applyStyle",
      "setWrap",
      "getComposition",
      "setZoom",
      "getView",
      "addPage",
      "getStyles"
    ];
  }

  private agentDocumentSummary(): Record<string, unknown> {
    return {
      ...documentSummary(this.doc),
      spread: spreadLabel(this.spread()),
      activePage: this.activePage()?.number ?? 1,
      selection: this.selection,
      stats: this.layout.stats
    };
  }

  async runAgentCommand(input: string): Promise<unknown> {
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(input) as Record<string, unknown>;
    } catch {
      throw new Error('Command must be JSON, for example {"command":"getDocument"}');
    }
    const command = String(parsed.command ?? "");
    switch (command) {
      case "getDocument":
        return this.agentDocumentSummary();
      case "listFrames":
        return this.doc.frames.map(frame => ({
          id: frame.id,
          name: frame.name,
          kind: frame.kind,
          page: pageById(this.doc, frame.pageId)?.number ?? null,
          storyId: frame.storyId ?? null,
          x: Math.round(frame.x * 10) / 10,
          y: Math.round(frame.y * 10) / 10,
          w: Math.round(frame.w * 10) / 10,
          h: Math.round(frame.h * 10) / 10
        }));
      case "getFrame": {
        const frame = frameById(this.doc, String(parsed.id ?? ""));
        return frame ?? { error: "Frame not found" };
      }
      case "select": {
        const frame = frameById(this.doc, String(parsed.id ?? ""));
        if (!frame) return { error: "Frame not found" };
        this.selectFrame(frame.id);
        return { selected: frame.id, name: frame.name };
      }
      case "setFrame": {
        const frame = frameById(this.doc, String(parsed.id ?? ""));
        if (!frame) return { error: "Frame not found" };
        this.pushHistory();
        const geometry = frame as unknown as Record<string, number>;
        for (const key of ["x", "y", "w", "h", "rotation", "columns", "gutter", "opacity"]) {
          if (typeof parsed[key] === "number") geometry[key] = parsed[key] as number;
        }
        if (typeof parsed.fillId === "string") frame.fillId = parsed.fillId;
        if (typeof parsed.name === "string") frame.name = parsed.name;
        this.refresh();
        return { frame };
      }
      case "setText": {
        const frame = frameById(this.doc, String(parsed.frameId ?? parsed.id ?? ""));
        const story = storyById(this.doc, frame?.storyId);
        if (!frame || !story) return { error: "Text frame not found" };
        this.pushHistory();
        const text = String(parsed.text ?? "");
        const styleId = story.paragraphs[0]?.styleId ?? "style-body";
        story.paragraphs = text
          .split(/\n\s*\n/)
          .filter(Boolean)
          .map(paragraph => ({
            id: newId("p"),
            styleId,
            text: paragraph.replace(/\s+/g, " ").trim(),
            runs: []
          }));
        if (story.paragraphs.length === 0) {
          story.paragraphs = [{ id: newId("p"), styleId, text: "", runs: [] }];
        }
        this.refresh();
        return { frameId: frame.id, paragraphs: story.paragraphs.length };
      }
      case "applyStyle": {
        const frame = frameById(this.doc, String(parsed.frameId ?? parsed.id ?? ""));
        const styleId = String(parsed.styleId ?? "");
        const story = storyById(this.doc, frame?.storyId);
        if (!frame || !story || !paragraphStyleById(this.doc, styleId)) return { error: "Frame or style not found" };
        this.pushHistory();
        for (const paragraph of story.paragraphs) paragraph.styleId = styleId;
        this.refresh();
        return { frameId: frame.id, styleId };
      }
      case "setWrap": {
        const frame = frameById(this.doc, String(parsed.frameId ?? parsed.id ?? ""));
        if (!frame) return { error: "Frame not found" };
        this.pushHistory();
        frame.wrap.mode = (parsed.mode as Frame["wrap"]["mode"]) ?? "box";
        if (typeof parsed.offset === "number") frame.wrap.offset = parsed.offset;
        this.refresh();
        return { frameId: frame.id, wrap: frame.wrap };
      }
      case "getComposition": {
        const frame = frameById(this.doc, String(parsed.frameId ?? parsed.id ?? ""));
        const composed = frame ? this.layout.frames[frame.id] : undefined;
        if (!frame || !composed) return { error: "Frame not found" };
        return {
          frameId: frame.id,
          lines: composed.lines.length,
          overset: composed.overset,
          firstLines: composed.lines.slice(0, 4).map(line => line.parts.map(part => part.text).join(" ")),
          maxBaseline: Math.round(Math.max(0, ...composed.lines.map(line => line.baseline)) * 10) / 10,
          parts: composed.lines
            .slice(0, 6)
            .map(line => line.parts.map(part => ({ text: part.text, x: Math.round(part.x * 10) / 10 }))),
          detail: composed.lines.slice(0, 200).map(line => ({
            baseline: Math.round(line.baseline * 10) / 10,
            x: line.parts[0] ? Math.round(line.parts[0].x * 10) / 10 : null,
            endX: line.parts.length ? Math.round((line.parts[line.parts.length - 1].x + line.width) * 10) / 10 : null,
            width: Math.round(line.width * 10) / 10,
            text: line.parts.map(part => part.text).join(" "),
            wrapped: line.wrapped ?? false
          }))
        };
      }
      case "setZoom": {
        const percent = Number(parsed.percent ?? 100);
        this.zoomTo(Number.isFinite(percent) ? percent : 100);
        return { zoom: this.zoomPercent() };
      }
      case "getView":
        return {
          zoom: Math.round(this.scale * 1000) / 10,
          scale: this.scale,
          offsetX: this.offsetX,
          offsetY: this.offsetY,
          spread: this.spread().map(page => page.id),
          preview: this.preview,
          showGuides: this.showGuides,
          showFrames: this.showFrames,
          activePage: this.activePage()?.number,
          canvas: { width: this.canvasWrap.clientWidth, height: this.canvasWrap.clientHeight }
        };
      case "addPage":
        this.addPage();
        return { pages: this.doc.pages.length, activePage: this.activePage()?.number };
      case "getStyles":
        return {
          paragraph: this.doc.paragraphStyles,
          character: this.doc.characterStyles,
          object: this.objectStyles
        };
      default:
        return { error: `Unknown command “${command}”`, commands: this.agentCommandList() };
    }
  }

  /* ------------------------------------------------------------------ */
  /* Interaction                                                         */
  /* ------------------------------------------------------------------ */

  private bindEvents(): void {
    document.addEventListener("click", this.onClick);
    document.addEventListener("pointerdown", this.onPointerDown, true);
    document.addEventListener("pointermove", this.onPointerMove);
    document.addEventListener("pointerup", this.onPointerUp);
    document.addEventListener("keydown", this.onKeyDown);
    document.addEventListener("keyup", this.onKeyUp);
    document.addEventListener("input", this.onInput);
    document.addEventListener("change", this.onChange);
    document.addEventListener("dblclick", this.onDoubleClick);
    this.canvasWrap.addEventListener("wheel", this.onWheel, { passive: false });
    this.canvasWrap.addEventListener("contextmenu", this.onContextMenu);
    this.canvasWrap.addEventListener("pointerleave", () => {
      if (this.hoverId) {
        this.hoverId = null;
        this.renderCanvas();
      }
    });
    this.resizeObserver = new ResizeObserver(() => {
      if (this.fitMode) this.fitSpread();
      this.renderCanvas();
      this.renderRulers();
    });
    this.resizeObserver.observe(this.canvasWrap);
  }

  private onClick = (event: MouseEvent): void => {
    const target = event.target as HTMLElement;
    const menuButton = target.closest<HTMLElement>("[data-menu]");
    if (menuButton) {
      this.openMainMenu(menuButton.dataset.menu ?? "", menuButton.getBoundingClientRect());
      return;
    }
    const action = target.closest<HTMLElement>("[data-action]");
    if (action?.dataset.action) {
      if (target.closest("input[type='checkbox'], input[type='range']") && action !== target) return;
      this.runAction(action.dataset.action, action);
      return;
    }
    const tool = target.closest<HTMLElement>("[data-tool]");
    if (tool?.dataset.tool) {
      this.setTool(tool.dataset.tool as Tool);
      return;
    }
    if (document.querySelector(".dc-menu")) return;
    if (target.closest("#dc-dock, #dc-topbar, .dc-status, .dc-docbar, .dc-toolrail")) return;
  };

  private onInput = (event: Event): void => {
    const target = event.target as HTMLInputElement;
    if (target.matches("[data-zoom-slider]")) {
      this.zoomTo(Number(target.value));
      return;
    }
    if (target.matches("[data-prop='opacity']") && this.activeFrame()) {
      if (!this.rangeDirty) {
        this.pushHistory();
        this.rangeDirty = true;
      }
      this.activeFrame()!.opacity = clamp(Number(target.value) / 100, 0, 1);
      const output = target.closest(".dc-row")?.querySelector<HTMLElement>("[data-opacity-value]");
      if (output) output.textContent = `${target.value}%`;
      this.renderCanvas();
      return;
    }
  };

  private onChange = (event: Event): void => {
    const target = event.target as HTMLInputElement | HTMLSelectElement;
    if (target.matches("[data-zoom-slider]")) {
      this.zoomTo(Number(target.value));
      return;
    }
    if (target.matches("[data-style-select]")) {
      this.applyParagraphStyle(target.value);
      return;
    }
    if (target.matches("[data-style-prop]")) {
      const prop = target.dataset.styleProp ?? "";
      if (target instanceof HTMLInputElement && target.type === "checkbox") this.updateStyleField(prop, target.checked);
      else this.updateStyleField(prop, target.value);
      return;
    }
    if (target.matches("[data-wrap-prop]")) {
      this.updateWrapProp(target.dataset.wrapProp ?? "", target.value);
      return;
    }
    if (target.matches("[data-doc-field]")) {
      this.updateDocumentField(target.dataset.docField ?? "", target.value);
      return;
    }
    if (target.matches("[data-prop]")) {
      if (target.dataset.prop === "opacity") {
        this.rangeDirty = false;
        return;
      }
      this.rangeDirty = false;
      if (target instanceof HTMLInputElement && target.type === "checkbox") {
        this.updateFrameProp(target.dataset.prop ?? "", target.checked);
      } else {
        this.updateFrameProp(target.dataset.prop ?? "", target.value);
      }
      return;
    }
    if (target.matches("[data-top-search]")) return;
  };

  private onDoubleClick = (event: MouseEvent): void => {
    if (this.view !== "layout") return;
    const point = this.docPointFromEvent(event);
    const hit = this.pageAndFrameAt(point);
    if (hit?.frame.kind === "text") {
      this.selectFrame(hit.frame.id);
      this.openStoryEditor();
    }
  };

  private onWheel = (event: WheelEvent): void => {
    event.preventDefault();
    if (event.ctrlKey || event.metaKey) {
      const screen = this.screenPointFromEvent(event);
      this.zoomAt(screen.x, screen.y, event.deltaY < 0 ? 1.12 : 0.89);
      this.fitMode = false;
      this.renderCanvas();
      this.renderRulers();
      this.renderStatus();
      this.renderDocbar();
      return;
    }
    this.offsetX -= event.deltaX;
    this.offsetY -= event.deltaY;
    this.fitMode = false;
    this.renderCanvas();
    this.renderRulers();
  };

  private onContextMenu = (event: MouseEvent): void => {
    event.preventDefault();
    if (this.view !== "layout") return;
    const point = this.docPointFromEvent(event);
    const hit = this.pageAndFrameAt(point);
    if (hit) {
      if (!this.selection.includes(hit.frame.id)) this.selectFrame(hit.frame.id);
      const frame = hit.frame;
      openPopover(event.clientX, event.clientY, [
        { label: "Text Frame Options…", disabled: frame.kind !== "text", action: () => this.openFrameOptions() },
        { separator: true },
        { label: "Text Wrap: None", checked: frame.wrap.mode === "none", action: () => this.setWrapMode("none") },
        { label: "Text Wrap: Around Box", checked: frame.wrap.mode === "box", action: () => this.setWrapMode("box") },
        { label: "Jump Object", checked: frame.wrap.mode === "jump", action: () => this.setWrapMode("jump") },
        { separator: true },
        { label: "Bring to Front", action: () => this.bringToFront() },
        { label: "Send to Back", action: () => this.sendToBack() },
        { separator: true },
        { label: "Duplicate", shortcut: "⌘D", action: () => this.duplicateSelected() },
        { label: "Delete", shortcut: "⌫", action: () => this.deleteSelected() }
      ]);
    } else {
      openPopover(event.clientX, event.clientY, [
        { label: "Select All", shortcut: "⌘A", action: () => this.selectAll() },
        { label: "Deselect", shortcut: "Esc", action: () => this.selectFrame(null) },
        { separator: true },
        { label: "Fit Spread", shortcut: "⌘0", action: () => this.fitSpreadAndRender() },
        { label: "Actual Size", shortcut: "⌘1", action: () => this.zoomTo(100) },
        { separator: true },
        { label: this.showBaseline ? "Hide Baseline Grid" : "Show Baseline Grid", action: () => this.toggleBaseline() }
      ]);
    }
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    const target = event.target as HTMLElement;
    if (target.closest("input, textarea, select, [contenteditable='true']")) {
      if (event.key === "Enter" && target.matches("[data-top-search]")) {
        this.searchDocument((target as HTMLInputElement).value);
        target.blur();
      }
      return;
    }
    if (document.querySelector("#dc-modal-root .dc-modal")) return;
    if (this.view === "export") {
      if (event.key === "Escape") this.setView("layout");
      return;
    }
    const meta = event.metaKey || event.ctrlKey;
    const key = event.key.toLowerCase();
    if (event.code === "Space") {
      if (!this.spaceDown) {
        this.spaceDown = true;
        this.canvasWrap.classList.add("is-panning");
        this.canvasWrap.style.cursor = "grab";
      }
      event.preventDefault();
      return;
    }
    if (meta && key === "z") {
      event.preventDefault();
      if (event.shiftKey) this.redo();
      else this.undo();
      return;
    }
    if (meta && key === "y") {
      event.preventDefault();
      this.redo();
      return;
    }
    if (meta && key === "s") {
      event.preventDefault();
      this.saveDocument();
      return;
    }
    if (meta && key === "o") {
      event.preventDefault();
      this.openInput.click();
      return;
    }
    if (meta && key === "e") {
      event.preventDefault();
      this.setView("export");
      return;
    }
    if (meta && key === "d") {
      event.preventDefault();
      this.duplicateSelected();
      return;
    }
    if (meta && key === "c") {
      event.preventDefault();
      this.frameClipboard = this.activeFrames().map(frame => JSON.parse(JSON.stringify(frame)) as Frame);
      if (this.frameClipboard.length) this.toast(`Copied ${this.frameClipboard.length} object(s).`);
      return;
    }
    if (meta && key === "v") {
      event.preventDefault();
      this.pasteFrames();
      return;
    }
    if (meta && key === "x") {
      event.preventDefault();
      this.frameClipboard = this.activeFrames().map(frame => JSON.parse(JSON.stringify(frame)) as Frame);
      this.deleteSelected();
      return;
    }
    if (meta && key === "a") {
      event.preventDefault();
      this.selectAll();
      return;
    }
    if (meta && (key === "0" || event.key === ")")) {
      event.preventDefault();
      this.fitSpreadAndRender();
      return;
    }
    if (meta && (key === "1" || event.key === "!")) {
      event.preventDefault();
      this.zoomTo(100);
      return;
    }
    if (meta && (event.key === "=" || event.key === "+")) {
      event.preventDefault();
      this.zoomTo(this.scale * 100 * 1.25);
      return;
    }
    if (meta && event.key === "-") {
      event.preventDefault();
      this.zoomTo(this.scale * 100 * 0.8);
      return;
    }
    if (event.key === "Escape") {
      this.linkSourceId = null;
      this.updateLinkHint();
      this.selectFrame(null);
      return;
    }
    if (key === "delete" || key === "backspace") {
      this.deleteSelected();
      return;
    }
    if (event.key.startsWith("Arrow")) {
      event.preventDefault();
      this.nudge(event.key, event.shiftKey ? 10 : 1);
      return;
    }
    if (key === "w") {
      this.preview = !this.preview;
      this.renderAll();
      return;
    }
    if (key === "v") return this.setTool("select");
    if (key === "a") return this.setTool("directSelect");
    if (key === "p") return this.setTool("pen");
    if (key === "t") return this.setTool("type");
    if (key === "r") return this.setTool("rectFrame");
    if (key === "m") return this.setTool("rectangle");
    if (key === "l") return this.setTool("ellipse");
    if (key === "i") return this.setTool("imageTool");
    if (key === "g") return this.setTool("gradient");
    if (key === "k") return this.setTool("eyedropper");
    if (key === "h") return this.setTool("hand");
    if (key === "z") return this.setTool("zoom");
  };

  private onKeyUp = (event: KeyboardEvent): void => {
    if (event.code === "Space") {
      this.spaceDown = false;
      this.canvasWrap.classList.remove("is-panning");
      this.applyCursor();
    }
  };

  private nudge(key: string, step: number): void {
    const frames = this.activeFrames();
    if (!frames.length) return;
    this.pushHistory();
    for (const frame of frames) {
      if (frame.locked) continue;
      if (key === "ArrowLeft") frame.x -= step;
      if (key === "ArrowRight") frame.x += step;
      if (key === "ArrowUp") frame.y -= step;
      if (key === "ArrowDown") frame.y += step;
    }
    this.refresh();
  }

  private selectAll(): void {
    const pageIds = new Set(this.spread().map(page => page.id));
    this.selectFrames(
      this.doc.frames.filter(frame => pageIds.has(frame.pageId) && !frame.hidden).map(frame => frame.id)
    );
  }

  private pasteFrames(): void {
    if (!this.frameClipboard.length) return;
    this.pushHistory();
    const copies = this.frameClipboard.map(frame => {
      const copy: Frame = JSON.parse(JSON.stringify(frame));
      copy.id = newId("frame");
      copy.name = `${frame.name} copy`;
      copy.pageId = this.activePageId;
      copy.x += 16;
      copy.y += 16;
      this.doc.frames.push(copy);
      return copy;
    });
    this.selection = copies.map(frame => frame.id);
    this.activeId = copies[0].id;
    this.refresh();
    this.toast(`Pasted ${copies.length} object(s).`);
  }

  private setTool(tool: Tool): void {
    this.tool = tool;
    if (tool === "pen" || tool === "gradient" || tool === "eyedropper") {
      this.toast(`${TOOLS.find(item => item.id === tool)?.label} is illustrative in the web demo.`);
    }
    this.buildToolrail();
    this.applyCursor();
  }

  private applyCursor(): void {
    if (this.spaceDown) {
      this.canvasWrap.style.cursor = "grab";
      return;
    }
    const cursors: Partial<Record<Tool, string>> = {
      hand: "grab",
      zoom: "zoom-in",
      type: "text",
      pen: "crosshair",
      line: "crosshair",
      rectFrame: "crosshair",
      ellipseFrame: "crosshair",
      rectangle: "crosshair",
      ellipse: "crosshair",
      imageTool: "crosshair"
    };
    this.canvasWrap.style.cursor = cursors[this.tool] ?? "default";
  }

  private onPointerDown = (event: PointerEvent): void => {
    if (this.view !== "layout") return;
    if (event.button === 2) return;
    if (!this.canvasWrap.contains(event.target as Node)) return;
    if ((event.target as HTMLElement).closest(".dc-link-hint")) return;
    const screen = this.screenPointFromEvent(event);
    const point = this.docPointFromEvent(event);
    const pan = event.button === 1 || this.spaceDown || this.tool === "hand";
    if (pan) {
      this.drag.mode = "pan";
      this.drag.startX = screen.x;
      this.drag.startY = screen.y;
      this.drag.viewStartX = this.offsetX;
      this.drag.viewStartY = this.offsetY;
      this.canvasWrap.style.cursor = "grabbing";
      event.preventDefault();
      return;
    }
    if (this.tool === "zoom") {
      this.zoomAt(screen.x, screen.y, event.altKey ? 0.8 : 1.25);
      this.fitMode = false;
      this.renderAll();
      return;
    }
    if (this.tool !== "select" && this.tool !== "directSelect") {
      this.startCreate(point, event);
      return;
    }
    const port = this.portAt(screen);
    if (port?.port === "out") {
      this.linkSourceId = this.linkSourceId === port.frame.id ? null : port.frame.id;
      this.updateLinkHint();
      this.selectFrame(port.frame.id);
      this.toast(this.linkSourceId ? "Click a text frame to thread the story." : "Link cancelled.");
      return;
    }
    const handle = this.handleAt(screen);
    if (handle) {
      const frame = this.activeFrame();
      if (!frame) return;
      this.pushHistory();
      this.drag = {
        ...this.drag,
        mode: "resize",
        startX: screen.x,
        startY: screen.y,
        startDocX: point.x,
        startDocY: point.y,
        handle,
        frameStart: new Map([[frame.id, { x: frame.x, y: frame.y, w: frame.w, h: frame.h }]]),
        moved: false
      };
      event.preventDefault();
      return;
    }
    const hit = this.pageAndFrameAt(point);
    if (hit) {
      if (this.linkSourceId && hit.frame.kind === "text" && hit.frame.id !== this.linkSourceId) {
        this.linkFrames(this.linkSourceId, hit.frame.id);
        return;
      }
      if (event.shiftKey) {
        this.selectFrame(hit.frame.id, true);
      } else if (!this.selection.includes(hit.frame.id)) {
        this.selectFrame(hit.frame.id);
      }
      this.drag = {
        ...this.drag,
        mode: "move",
        startX: screen.x,
        startY: screen.y,
        startDocX: point.x,
        startDocY: point.y,
        handle: "",
        frameStart: new Map(
          this.activeFrames().map(frame => [frame.id, { x: frame.x, y: frame.y, w: frame.w, h: frame.h }])
        ),
        moved: false
      };
      event.preventDefault();
      return;
    }
    if (this.linkSourceId) {
      this.createLinkedFrame(this.linkSourceId, point);
      return;
    }
    this.drag = {
      ...this.drag,
      mode: "marquee",
      startX: screen.x,
      startY: screen.y,
      startDocX: point.x,
      startDocY: point.y,
      moved: false
    };
    event.preventDefault();
  };

  private onPointerMove = (event: PointerEvent): void => {
    if (this.view !== "layout") return;
    if (this.drag.mode === "none" && !this.canvasWrap.contains(event.target as Node)) return;
    const screen = this.screenPointFromEvent(event);
    if (this.drag.mode === "pan") {
      this.offsetX = this.drag.viewStartX + (screen.x - this.drag.startX);
      this.offsetY = this.drag.viewStartY + (screen.y - this.drag.startY);
      this.renderCanvas();
      this.renderRulers();
      return;
    }
    if (this.drag.mode === "move" || this.drag.mode === "resize") {
      const point = this.docPointFromEvent(event);
      const dx = point.x - this.drag.startDocX;
      const dy = point.y - this.drag.startDocY;
      if (this.drag.mode === "move" && !this.drag.moved) this.pushHistory();
      this.drag.moved = true;
      if (this.drag.mode === "move") {
        for (const frame of this.activeFrames()) {
          if (frame.locked) continue;
          const start = this.drag.frameStart.get(frame.id);
          if (!start) continue;
          frame.x = start.x + dx;
          frame.y = event.shiftKey ? start.y : start.y + dy;
          if (event.shiftKey) frame.x = start.x + dx;
        }
      } else {
        const frame = this.activeFrame();
        const start = frame ? this.drag.frameStart.get(frame.id) : null;
        if (frame && start) this.resizeFrame(frame, start, this.drag.handle, dx, dy, event.shiftKey);
      }
      this.renderCanvas();
      this.renderRulers();
      return;
    }
    if (this.drag.mode === "create") {
      const point = this.docPointFromEvent(event);
      const frame = frameById(this.doc, this.drag.createId);
      if (!frame) return;
      const page = pageById(this.doc, frame.pageId);
      if (!page) return;
      const pageIndex = this.spread().findIndex(item => item.id === page.id);
      const localX = point.x - Math.max(0, pageIndex) * this.doc.pageWidth;
      if (this.tool === "line") {
        frame.x = Math.min(this.drag.startDocX - pageIndex * this.doc.pageWidth, localX);
        frame.w = Math.max(1, Math.abs(localX - (this.drag.startDocX - pageIndex * this.doc.pageWidth)));
        frame.y = this.drag.startDocY;
      } else {
        frame.x = Math.min(this.drag.startDocX - pageIndex * this.doc.pageWidth, localX);
        frame.y = Math.min(this.drag.startDocY, point.y);
        frame.w = Math.max(1, Math.abs(localX - (this.drag.startDocX - pageIndex * this.doc.pageWidth)));
        frame.h = Math.max(1, Math.abs(point.y - this.drag.startDocY));
      }
      this.drag.moved = true;
      this.renderCanvas();
      return;
    }
    if (this.drag.mode === "marquee") {
      const marquee = document.querySelector<HTMLElement>("#dc-marquee");
      if (!marquee) return;
      const x = Math.min(this.drag.startX, screen.x);
      const y = Math.min(this.drag.startY, screen.y);
      marquee.hidden = false;
      marquee.style.left = `${x}px`;
      marquee.style.top = `${y}px`;
      marquee.style.width = `${Math.abs(screen.x - this.drag.startX)}px`;
      marquee.style.height = `${Math.abs(screen.y - this.drag.startY)}px`;
      this.drag.moved = true;
      return;
    }
    if (this.drag.mode === "none") {
      const point = this.docPointFromEvent(event);
      const hit = this.pageAndFrameAt(point);
      const nextHover = hit?.frame.id ?? null;
      if (nextHover !== this.hoverId) {
        this.hoverId = nextHover;
        this.renderCanvas();
      }
      if (this.portAt(screen)) this.canvasWrap.style.cursor = "crosshair";
      else this.applyCursor();
    }
  };

  private onPointerUp = (): void => {
    if (this.drag.mode === "pan") this.applyCursor();
    if (this.drag.mode === "marquee" && this.drag.moved) this.selectMarquee();
    const marquee = document.querySelector<HTMLElement>("#dc-marquee");
    if (marquee) {
      marquee.hidden = true;
      marquee.style.width = "0px";
      marquee.style.height = "0px";
    }
    if (this.drag.mode === "create") {
      const frame = frameById(this.doc, this.drag.createId);
      if (frame) {
        const tiny = frame.w < 6 || frame.h < 6;
        if (tiny) {
          frame.x += 2;
          frame.y += 2;
          frame.w = frame.kind === "line" ? 140 : frame.kind === "image" ? 240 : 180;
          frame.h = frame.kind === "line" ? 0 : frame.kind === "image" ? 160 : 110;
        }
        this.selectFrame(frame.id);
        this.refresh();
      }
      this.linkSourceId = null;
      this.updateLinkHint();
    } else if (this.drag.mode === "move" || this.drag.mode === "resize") {
      if (this.drag.moved) this.refresh();
      else this.renderAll();
    }
    this.drag.mode = "none";
    this.drag.moved = false;
    this.drag.createId = "";
    this.applyCursor();
  };

  private selectMarquee(): void {
    const marquee = document.querySelector<HTMLElement>("#dc-marquee");
    if (!marquee || marquee.hidden) return;
    const left = parseFloat(marquee.style.left);
    const top = parseFloat(marquee.style.top);
    const right = left + parseFloat(marquee.style.width || "0");
    const bottom = top + parseFloat(marquee.style.height || "0");
    const pageIds = new Set(this.spread().map(page => page.id));
    const selected = this.doc.frames
      .filter(frame => pageIds.has(frame.pageId))
      .filter(frame => {
        const rect = this.frameScreenRect(frame);
        if (!rect) return false;
        return rect.x < right && rect.x + rect.w > left && rect.y < bottom && rect.y + rect.h > top;
      })
      .map(frame => frame.id);
    this.selectFrames(selected);
  }

  private resizeFrame(
    frame: Frame,
    start: { x: number; y: number; w: number; h: number },
    handle: string,
    dx: number,
    dy: number,
    keepRatio: boolean
  ): void {
    let { x, y, w, h } = start;
    if (handle.includes("e")) w = Math.max(6, start.w + dx);
    if (handle.includes("s")) h = Math.max(6, start.h + dy);
    if (handle.includes("w")) {
      w = Math.max(6, start.w - dx);
      x = start.x + start.w - w;
    }
    if (handle.includes("n")) {
      h = Math.max(6, start.h - dy);
      y = start.y + start.h - h;
    }
    if (keepRatio && start.w > 0 && start.h > 0) {
      const ratio = start.w / start.h;
      if (Math.abs(dx) > Math.abs(dy)) h = w / ratio;
      else w = h * ratio;
      if (handle.includes("w")) x = start.x + start.w - w;
      if (handle.includes("n")) y = start.y + start.h - h;
    }
    frame.x = x;
    frame.y = y;
    frame.w = w;
    frame.h = h;
  }

  private startCreate(point: { x: number; y: number }, event: PointerEvent): void {
    const pageIndex = Math.floor(point.x / this.doc.pageWidth);
    const page = this.spread()[pageIndex];
    if (!page) return;
    const localX = point.x - pageIndex * this.doc.pageWidth;
    const kindMap: Partial<Record<Tool, Frame["kind"]>> = {
      type: "text",
      rectFrame: "text",
      rectangle: "rect",
      ellipse: "ellipse",
      line: "line",
      imageTool: "image"
    };
    const kind = kindMap[this.tool];
    if (!kind) return;
    this.pushHistory();
    this.frameCounter += 1;
    const frame: Frame = {
      id: newId("frame"),
      pageId: page.id,
      kind,
      name:
        kind === "text"
          ? `Text frame ${this.frameCounter}`
          : kind === "image"
          ? `Image ${this.frameCounter}`
          : `Object ${this.frameCounter}`,
      x: localX,
      y: point.y,
      w: 1,
      h: kind === "line" ? 0 : 1,
      layerId: kind === "text" ? "layer-type" : kind === "image" ? "layer-art" : this.doc.activeLayerId,
      fillId: kind === "text" ? null : kind === "image" ? null : this.fillSwatchId,
      strokeId: kind === "line" ? this.strokeSwatchId : null,
      strokeWeight: 1,
      opacity: 1,
      rotation: 0,
      corner: "none",
      wrap: { mode: "none", offset: 9, invert: false, sides: "both" },
      locked: false,
      hidden: false
    };
    if (kind === "text") {
      const story: Story = {
        id: newId("story"),
        name: frame.name,
        paragraphs: [{ id: newId("p"), styleId: "style-basic", text: "Start typing…", runs: [] }]
      };
      this.doc.stories.push(story);
      frame.storyId = story.id;
      frame.threadIndex = 0;
      frame.columns = 1;
      frame.gutter = 12;
      frame.inset = [0, 0, 0, 0];
      frame.verticalAlign = "top";
    }
    if (kind === "image") frame.art = "hills";
    this.doc.frames.push(frame);
    this.selection = [frame.id];
    this.activeId = frame.id;
    this.drag = {
      ...this.drag,
      mode: "create",
      startX: this.screenPointFromEvent(event).x,
      startY: this.screenPointFromEvent(event).y,
      startDocX: point.x,
      startDocY: point.y,
      createId: frame.id,
      moved: false
    };
    this.linkSourceId = null;
    this.updateLinkHint();
    this.refresh();
  }

  private linkFrames(sourceId: string, targetId: string): void {
    const source = frameById(this.doc, sourceId);
    const target = frameById(this.doc, targetId);
    if (!source?.storyId || !target || target.kind !== "text") return;
    this.pushHistory();
    target.storyId = source.storyId;
    const thread = textFramesOfStory(this.doc, source.storyId).filter(frame => frame.id !== target.id);
    const sourceIndex = thread.findIndex(frame => frame.id === source.id);
    thread.splice(sourceIndex + 1, 0, target);
    thread.forEach((frame, index) => {
      frame.threadIndex = index;
    });
    this.linkSourceId = null;
    this.updateLinkHint();
    this.selectFrame(target.id);
    this.toast("Story threaded into the selected frame.");
  }

  private createLinkedFrame(sourceId: string, point: { x: number; y: number }): void {
    const source = frameById(this.doc, sourceId);
    if (!source?.storyId) return;
    const pageIndex = Math.floor(point.x / this.doc.pageWidth);
    const page = this.spread()[pageIndex];
    if (!page) return;
    this.pushHistory();
    this.frameCounter += 1;
    const frame: Frame = {
      id: newId("frame"),
      pageId: page.id,
      kind: "text",
      name: `Text frame ${this.frameCounter}`,
      x: point.x - pageIndex * this.doc.pageWidth,
      y: point.y,
      w: 180,
      h: 120,
      layerId: "layer-type",
      fillId: null,
      strokeId: null,
      strokeWeight: 0.5,
      opacity: 1,
      rotation: 0,
      corner: "none",
      wrap: { mode: "none", offset: 9, invert: false, sides: "both" },
      locked: false,
      hidden: false,
      storyId: source.storyId,
      columns: 1,
      gutter: 12,
      inset: [0, 0, 0, 0],
      verticalAlign: "top"
    };
    this.doc.frames.push(frame);
    const thread = textFramesOfStory(this.doc, source.storyId);
    frame.threadIndex = Math.max(0, ...thread.map(item => item.threadIndex ?? 0)) + 1;
    this.linkSourceId = null;
    this.updateLinkHint();
    this.selectFrame(frame.id);
    this.refresh();
    this.toast("New frame created and threaded.");
  }

  private setWrapMode(mode: Frame["wrap"]["mode"]): void {
    const frame = this.activeFrame();
    if (!frame) return;
    this.pushHistory();
    frame.wrap.mode = mode;
    this.refresh();
    this.toast(mode === "none" ? "Text wrap off." : `Text wrap: ${mode}.`);
  }

  private openMainMenu(name: string, rect: DOMRect): void {
    openPopover(rect.left, rect.bottom + 4, this.menuItems(name), { minWidth: 248 });
  }

  private menuItems(name: string): MenuItem[] {
    const selectedStyle = this.selectedStyle();
    const frame = this.activeFrame();
    switch (name) {
      case "file":
        return [
          { label: "New Document", shortcut: "⌘N", action: () => this.newDocument() },
          { label: "Open…", shortcut: "⌘O", action: () => this.openInput.click() },
          { separator: true },
          { label: "Save", shortcut: "⌘S", action: () => this.saveDocument() },
          { label: "Save a Copy…", action: () => this.saveDocument(true) },
          { separator: true },
          { label: "Export…", shortcut: "⌘E", action: () => this.setView("export") },
          { label: "Preflight…", action: () => this.openPreflight() },
          { separator: true },
          { label: "Document Setup…", action: () => this.setDockTab("properties") }
        ];
      case "edit":
        return [
          { label: "Undo", shortcut: "⌘Z", disabled: this.history.length === 0, action: () => this.undo() },
          { label: "Redo", shortcut: "⇧⌘Z", disabled: this.future.length === 0, action: () => this.redo() },
          { separator: true },
          { label: "Cut", shortcut: "⌘X", action: () => this.cutFrames() },
          { label: "Copy", shortcut: "⌘C", action: () => this.copyFrames() },
          { label: "Paste", shortcut: "⌘V", action: () => this.pasteFrames() },
          { label: "Duplicate", shortcut: "⌘D", action: () => this.duplicateSelected() },
          { separator: true },
          { label: "Select All", shortcut: "⌘A", action: () => this.selectAll() },
          { label: "Deselect", shortcut: "Esc", action: () => this.selectFrame(null) }
        ];
      case "layout":
        return [
          { label: "Add Page", action: () => this.addPage() },
          { label: "Delete Page", action: () => this.deleteActivePage() },
          { separator: true },
          { label: "Next Spread", action: () => this.gotoSpread(1) },
          { label: "Previous Spread", action: () => this.gotoSpread(-1) },
          { separator: true },
          { label: "Margins and Columns…", action: () => this.setDockTab("properties") },
          { label: "Facing Pages", checked: this.doc.facing, action: () => this.toggleFacing() },
          { label: "Baseline Grid", checked: this.showBaseline, action: () => this.toggleBaseline() },
          { separator: true },
          { label: "Show Guides", checked: this.showGuides, action: () => this.toggleGuides() },
          { label: "Show Margins", checked: this.showMargins, action: () => this.toggleMargins() },
          { label: "Show Bleed", checked: this.showBleed, action: () => this.toggleBleed() }
        ];
      case "type":
        return [
          { label: "Story Editor…", action: () => this.openStoryEditor() },
          { separator: true },
          { label: "Paragraph Styles", action: () => this.setDockTab("styles") },
          { label: "Edit Paragraph Style…", disabled: !selectedStyle, action: () => this.openStyleEditor() },
          { label: "New Paragraph Style…", action: () => openStyleEditor(this) },
          { separator: true },
          {
            label: "Adobe Paragraph Composer",
            checked: selectedStyle?.composer === "adobe",
            disabled: !selectedStyle,
            action: () => selectedStyle && this.updateStyleField("composer", "adobe")
          },
          {
            label: "Single-line Composer",
            checked: selectedStyle?.composer === "single",
            disabled: !selectedStyle,
            action: () => selectedStyle && this.updateStyleField("composer", "single")
          },
          {
            label: "Hyphenation",
            checked: selectedStyle?.hyphenate ?? false,
            disabled: !selectedStyle,
            action: () => selectedStyle && this.updateStyleField("hyphenate", !selectedStyle.hyphenate)
          },
          {
            label: "Optical Margin Alignment",
            checked: selectedStyle?.opticalMargin ?? false,
            disabled: !selectedStyle,
            action: () => selectedStyle && this.updateStyleField("opticalMargin", !selectedStyle.opticalMargin)
          },
          { separator: true },
          {
            label: "Fill with Placeholder Text",
            disabled: frame?.kind !== "text",
            action: () => this.fillWithPlaceholder()
          }
        ];
      case "object":
        return [
          { label: "Text Frame Options…", disabled: frame?.kind !== "text", action: () => this.openFrameOptions() },
          { separator: true },
          { label: "Text Wrap: None", checked: frame?.wrap.mode === "none", action: () => this.setWrapMode("none") },
          {
            label: "Text Wrap: Around Box",
            checked: frame?.wrap.mode === "box",
            action: () => this.setWrapMode("box")
          },
          {
            label: "Text Wrap: Around Shape",
            checked: frame?.wrap.mode === "shape",
            action: () => this.setWrapMode("shape")
          },
          {
            label: "Text Wrap: Jump Object",
            checked: frame?.wrap.mode === "jump",
            action: () => this.setWrapMode("jump")
          },
          {
            label: "Text Wrap: Invert",
            checked: frame?.wrap.mode === "invert",
            action: () => this.setWrapMode("invert")
          },
          { separator: true },
          { label: "Bring to Front", action: () => this.bringToFront() },
          { label: "Send to Back", action: () => this.sendToBack() },
          { separator: true },
          { label: "Duplicate", shortcut: "⌘D", action: () => this.duplicateSelected() },
          { label: "Delete", shortcut: "⌫", action: () => this.deleteSelected() }
        ];
      case "view":
        return [
          { label: "Fit Spread", shortcut: "⌘0", action: () => this.fitSpreadAndRender() },
          { label: "Actual Size", shortcut: "⌘1", action: () => this.zoomTo(100) },
          { label: "Zoom In", shortcut: "⌘+", action: () => this.zoomTo(this.scale * 125) },
          { label: "Zoom Out", shortcut: "⌘−", action: () => this.zoomTo(this.scale * 80) },
          { separator: true },
          { label: "Preview Mode", shortcut: "W", checked: this.preview, action: () => this.togglePreview() },
          { separator: true },
          { label: "Show Guides", checked: this.showGuides, action: () => this.toggleGuides() },
          { label: "Show Margins", checked: this.showMargins, action: () => this.toggleMargins() },
          { label: "Show Baseline Grid", checked: this.showBaseline, action: () => this.toggleBaseline() },
          { label: "Show Bleed", checked: this.showBleed, action: () => this.toggleBleed() }
        ];
      case "window":
        return [
          { label: "Properties", checked: this.dockTab === "properties", action: () => this.setDockTab("properties") },
          { label: "Pages", checked: this.dockTab === "pages", action: () => this.setDockTab("pages") },
          { label: "Layers", checked: this.dockTab === "layers", action: () => this.setDockTab("layers") },
          { label: "Styles", checked: this.dockTab === "styles", action: () => this.setDockTab("styles") },
          { label: "Swatches", checked: this.dockTab === "swatches", action: () => this.setDockTab("swatches") },
          { separator: true },
          { label: "Story Editor…", action: () => this.openStoryEditor() },
          { label: "Agent Console…", action: () => this.openAgent() },
          { label: "Preflight…", action: () => this.openPreflight() },
          { separator: true },
          { label: "Keyboard Shortcuts…", action: () => this.openShortcuts() }
        ];
      case "help":
        return [
          {
            label: "DesignCraft Documentation",
            action: () => window.open("https://craft.wiki/apps/designcraft/overview/", "_blank", "noopener")
          },
          { label: "Keyboard Shortcuts…", action: () => this.openShortcuts() },
          { separator: true },
          { label: "About DesignCraft", action: () => openAbout(this) }
        ];
      case "workspace":
        return WORKSPACES.map(workspace => ({
          label: workspace,
          checked: this.workspace === workspace,
          action: () => this.setWorkspace(workspace)
        }));
      default:
        return [];
    }
  }

  private setDockTab(tab: DockTab): void {
    if (this.dockTab === tab) {
      this.renderDock();
      this.dock.body.scrollTop = 0;
      return;
    }
    this.dock.setActiveTab(tab);
  }

  private setWorkspace(name: WorkspaceName): void {
    this.workspace = name;
    const label = document.querySelector<HTMLElement>("#dc-workspace-label");
    if (label) label.textContent = name;
    this.dockTab =
      name === "Layout" ? "pages" : name === "Type" ? "styles" : name === "Print" ? "swatches" : "properties";
    if (name === "Print") this.showBleed = true;
    this.renderAll();
  }

  private toggleGuides(): void {
    this.showGuides = !this.showGuides;
    this.renderCanvas();
    this.renderStatus();
    this.renderDock();
  }

  private toggleMargins(): void {
    this.showMargins = !this.showMargins;
    this.renderCanvas();
    this.renderDock();
  }

  private toggleBaseline(): void {
    this.showBaseline = !this.showBaseline;
    this.renderCanvas();
    this.renderDock();
    this.renderStatus();
  }

  private toggleBleed(): void {
    this.showBleed = !this.showBleed;
    this.renderCanvas();
    this.renderDock();
  }

  private togglePreview(): void {
    this.preview = !this.preview;
    this.renderAll();
  }

  private fitSpreadAndRender(): void {
    this.fitSpread();
    this.renderAll();
  }

  private searchDocument(query: string): void {
    const text = query.trim().toLowerCase();
    if (!text) return;
    const frame = this.doc.frames.find(item => item.name.toLowerCase().includes(text));
    if (frame) {
      this.selectFrame(frame.id);
      this.toast(`Selected “${frame.name}”.`);
      return;
    }
    for (const story of this.doc.stories) {
      if (story.paragraphs.some(paragraph => paragraph.text.toLowerCase().includes(text))) {
        const owner = this.doc.frames.find(item => item.storyId === story.id);
        if (owner) {
          this.selectFrame(owner.id);
          this.toast(`Found in “${owner.name}”.`);
          return;
        }
      }
    }
    const style = this.doc.paragraphStyles.find(item => item.name.toLowerCase().includes(text));
    if (style) {
      this.setDockTab("styles");
      this.toast(`Style “${style.name}”.`);
      return;
    }
    this.toast(`No match for “${query}”.`);
  }

  /* ------------------------------------------------------------------ */
  /* Commands                                                            */
  /* ------------------------------------------------------------------ */

  private runAction(action: string, anchor: HTMLElement): void {
    switch (action) {
      case "home":
        this.setView("layout");
        this.fitSpreadAndRender();
        break;
      case "workspace":
        this.openMainMenu("workspace", anchor.getBoundingClientRect());
        break;
      case "export-view":
        this.setView("export");
        break;
      case "toggle-preview":
        this.togglePreview();
        break;
      case "styles-tab":
        this.stylesTab = (anchor.dataset.tab as StylesTab) ?? "paragraph";
        this.renderDock();
        break;
      case "select-frame":
        if (anchor.dataset.frameId) this.selectFrame(anchor.dataset.frameId, false);
        break;
      case "goto-page":
        if (anchor.dataset.pageId) this.gotoPage(anchor.dataset.pageId);
        break;
      case "spread-prev":
        this.gotoSpread(-1);
        break;
      case "spread-next":
        this.gotoSpread(1);
        break;
      case "page-add":
        this.addPage();
        break;
      case "page-delete":
        this.deleteActivePage();
        break;
      case "apply-parent":
        if (anchor.dataset.parentId) this.applyParentPage(anchor.dataset.parentId);
        break;
      case "pages-menu":
        openPopover(anchor.getBoundingClientRect().left, anchor.getBoundingClientRect().bottom + 4, [
          { label: "Add Page", action: () => this.addPage() },
          { label: "Delete Page", action: () => this.deleteActivePage() },
          { separator: true },
          { label: "Facing Pages", checked: this.doc.facing, action: () => this.toggleFacing() },
          { label: "Apply A-Master", action: () => this.applyParentPage("parent-a") },
          { label: "Apply B-Text", action: () => this.applyParentPage("parent-b") }
        ]);
        break;
      case "document-menu":
        openPopover(anchor.getBoundingClientRect().left, anchor.getBoundingClientRect().bottom + 4, [
          { label: "Add Page", action: () => this.addPage() },
          { label: "Facing Pages", checked: this.doc.facing, action: () => this.toggleFacing() },
          { label: "Preflight…", action: () => this.openPreflight() },
          { separator: true },
          { label: "Save Document", action: () => this.saveDocument() }
        ]);
        break;
      case "styles-menu":
        openPopover(anchor.getBoundingClientRect().left, anchor.getBoundingClientRect().bottom + 4, [
          { label: "New Paragraph Style…", action: () => openStyleEditor(this) },
          { label: "Edit Paragraph Style…", action: () => this.openStyleEditor() },
          { label: "New Character Style…", action: () => openCharacterStyleCreator(this) },
          { label: "New Object Style…", action: () => openObjectStyleCreator(this) }
        ]);
        break;
      case "transform-menu":
        openPopover(anchor.getBoundingClientRect().left, anchor.getBoundingClientRect().bottom + 4, [
          { label: "Centre on Page", action: () => this.centerOnPage() },
          { label: "Fill Page", action: () => this.fillPage() },
          { label: "Reset Rotation", action: () => this.updateFrameProp("rotation", 0) }
        ]);
        break;
      case "appearance-menu":
        openPopover(anchor.getBoundingClientRect().left, anchor.getBoundingClientRect().bottom + 4, [
          { label: "Opacity 100%", action: () => this.updateFrameProp("opacity", 100) },
          { label: "Opacity 50%", action: () => this.updateFrameProp("opacity", 50) },
          { separator: true },
          { label: "Remove Stroke", action: () => this.updateFramePatch({ strokeId: null }) }
        ]);
        break;
      case "layer-active":
        if (anchor.dataset.layerId) this.setActiveLayer(anchor.dataset.layerId);
        break;
      case "layer-toggle":
        if (anchor.dataset.layerId) {
          this.toggleLayer(
            anchor.dataset.layerId,
            (anchor.dataset.layerKey as "visible" | "locked" | "print") ?? "visible"
          );
        }
        break;
      case "layer-add":
        this.addLayer();
        break;
      case "apply-style":
        if (anchor.dataset.styleId) this.applyParagraphStyle(anchor.dataset.styleId);
        break;
      case "apply-character-style":
        if (anchor.dataset.charStyleId) this.applyCharacterStyle(anchor.dataset.charStyleId);
        break;
      case "apply-object-style":
        if (anchor.dataset.objectStyleId) this.applyObjectStyle(anchor.dataset.objectStyleId);
        break;
      case "fill-target":
        this.setFillTarget((anchor.dataset.target as FillTarget) ?? "fill");
        break;
      case "apply-swatch":
        if (anchor.dataset.swatchId) this.applySwatch(anchor.dataset.swatchId);
        break;
      case "new-swatch":
        this.openSwatchEditor();
        break;
      case "focus-fill":
        this.fillTarget = "fill";
        this.setDockTab("swatches");
        break;
      case "focus-stroke":
        this.fillTarget = "stroke";
        this.setDockTab("swatches");
        break;
      case "text-colour":
        this.fillTarget = "text";
        this.setDockTab("swatches");
        break;
      case "choose-fill":
        this.fillTarget = "fill";
        this.setDockTab("swatches");
        break;
      case "choose-stroke":
        this.fillTarget = "stroke";
        this.setDockTab("swatches");
        break;
      case "clear-fill":
        this.updateFramePatch({ fillId: null });
        break;
      case "swap-fill-stroke": {
        const frame = this.activeFrame();
        if (frame) {
          this.pushHistory();
          const fill = frame.fillId;
          frame.fillId = frame.strokeId;
          frame.strokeId = fill;
          this.refresh();
        }
        break;
      }
      case "default-fill-stroke":
        this.fillSwatchId = "sw-plum";
        this.strokeSwatchId = "sw-black";
        this.buildToolrail();
        break;
      case "toggle-frame-lock": {
        const frame = this.activeFrame();
        if (frame) {
          this.pushHistory();
          frame.locked = !frame.locked;
          this.refresh();
        }
        break;
      }
      case "duplicate-selected":
        this.duplicateSelected();
        break;
      case "delete-selected":
        this.deleteSelected();
        break;
      case "bring-front":
        this.bringToFront();
        break;
      case "send-back":
        this.sendToBack();
        break;
      case "lock-selected":
        this.lockSelection(true);
        break;
      case "fill-placeholder":
        this.fillWithPlaceholder();
        break;
      case "align-selection":
        if (anchor.dataset.align) this.alignSelection(anchor.dataset.align);
        break;
      case "wrap-mode":
        if (anchor.dataset.mode) this.setWrapMode(anchor.dataset.mode as Frame["wrap"]["mode"]);
        break;
      case "corner": {
        const frame = this.activeFrame();
        if (frame && anchor.dataset.corner) this.updateFramePatch({ corner: anchor.dataset.corner as Frame["corner"] });
        break;
      }
      case "valign":
        if (anchor.dataset.valign)
          this.updateFramePatch({ verticalAlign: anchor.dataset.valign as "top" | "center" | "bottom" });
        break;
      case "text-align": {
        const style = this.selectedStyle();
        if (style && anchor.dataset.align) this.updateStylePatch({ align: anchor.dataset.align as typeof style.align });
        break;
      }
      case "rotate-cw":
      case "rotate-ccw": {
        const frame = this.activeFrame();
        if (frame) this.updateFrameProp("rotation", frame.rotation + (action === "rotate-cw" ? 90 : -90));
        break;
      }
      case "text-frame-options":
        this.openFrameOptions();
        break;
      case "story-editor":
        this.openStoryEditor();
        break;
      case "edit-style":
        this.openStyleEditor();
        break;
      case "new-paragraph-style":
        openStyleEditor(this);
        break;
      case "new-character-style":
        openCharacterStyleCreator(this);
        break;
      case "new-object-style":
        openObjectStyleCreator(this);
        break;
      case "preflight":
        this.openPreflight();
        break;
      case "agent-console":
        this.openAgent();
        break;
      case "shortcuts":
        this.openShortcuts();
        break;
      case "toggle-guides":
        this.toggleGuides();
        break;
      case "toggle-margins":
        this.toggleMargins();
        break;
      case "toggle-baseline":
        this.toggleBaseline();
        break;
      case "toggle-bleed":
        this.toggleBleed();
        break;
      case "toggle-facing":
        this.toggleFacing();
        break;
      case "zoom-menu":
        openPopover(anchor.getBoundingClientRect().left, anchor.getBoundingClientRect().top - 8, [
          { label: "Fit Spread", shortcut: "⌘0", action: () => this.fitSpreadAndRender() },
          { label: "Actual Size", shortcut: "⌘1", action: () => this.zoomTo(100) },
          { label: "200%", action: () => this.zoomTo(200) },
          { label: "400%", action: () => this.zoomTo(400) }
        ]);
        break;
      case "close-document":
        this.toast("The demo document stays open.");
        break;
      case "new-document":
        this.newDocument();
        break;
      case "save":
        this.saveDocument();
        break;
      case "share":
        void navigator.clipboard?.writeText(location.href).catch(() => undefined);
        this.toast("Link copied to clipboard.");
        break;
      case "notifications":
        this.toast("No new notifications.");
        break;
      case "fullscreen":
        if (document.fullscreenElement) void document.exitFullscreen();
        else void document.documentElement.requestFullscreen().catch(() => this.toast("Fullscreen is unavailable."));
        break;
      default:
        this.toast(action);
    }
  }

  private centerOnPage(): void {
    const frame = this.activeFrame();
    if (!frame) return;
    this.pushHistory();
    frame.x = (this.doc.pageWidth - frame.w) / 2;
    this.refresh();
  }

  private fillPage(): void {
    const frame = this.activeFrame();
    if (!frame) return;
    this.pushHistory();
    frame.x = 0;
    frame.y = 0;
    frame.w = this.doc.pageWidth;
    frame.h = this.doc.pageHeight;
    this.refresh();
  }

  setActiveLayer(id: string): void {
    if (!this.doc.layers.some(layer => layer.id === id)) return;
    this.doc.activeLayerId = id;
    this.renderDock();
    this.buildToolrail();
  }

  toggleLayer(id: string, key: "visible" | "locked" | "print"): void {
    const layer = this.doc.layers.find(item => item.id === id);
    if (!layer) return;
    this.pushHistory();
    layer[key] = !layer[key];
    this.refresh();
  }

  addLayer(): void {
    this.pushHistory();
    const palette = ["#4b9ad1", "#e0b04a", "#8a7bd8", "#6fbf8b", "#d17b7b"];
    this.doc.layers.push({
      id: newId("layer"),
      name: `Layer ${this.doc.layers.length + 1}`,
      color: palette[this.doc.layers.length % palette.length],
      visible: true,
      locked: false,
      print: true
    });
    this.refresh();
    this.toast("Layer added.");
  }

  private undo(): void {
    const snapshot = this.history.pop();
    if (!snapshot) {
      this.toast("Nothing to undo.");
      return;
    }
    this.future.push({
      doc: JSON.stringify(this.doc),
      activeId: this.activeId,
      selection: [...this.selection],
      activePageId: this.activePageId
    });
    this.applySnapshot(snapshot);
    this.toast("Undo");
  }

  private redo(): void {
    const snapshot = this.future.pop();
    if (!snapshot) {
      this.toast("Nothing to redo.");
      return;
    }
    this.history.push({
      doc: JSON.stringify(this.doc),
      activeId: this.activeId,
      selection: [...this.selection],
      activePageId: this.activePageId
    });
    this.applySnapshot(snapshot);
    this.toast("Redo");
  }

  private applySnapshot(snapshot: Snapshot): void {
    this.doc = JSON.parse(snapshot.doc) as typeof this.doc;
    this.selection = snapshot.selection.filter(id => Boolean(frameById(this.doc, id)));
    this.activeId =
      snapshot.activeId && frameById(this.doc, snapshot.activeId) ? snapshot.activeId : this.selection[0] ?? null;
    this.activePageId = pageById(this.doc, snapshot.activePageId)?.id ?? this.doc.pages[0]?.id ?? "";
    this.activeSpreadIndex = Math.max(0, spreadIndexForPage(this.doc, this.activePageId));
    this.fitMode = true;
    this.refresh();
    this.fitSpread();
    this.renderAll();
  }

  private copyFrames(): void {
    this.frameClipboard = this.activeFrames().map(frame => JSON.parse(JSON.stringify(frame)) as Frame);
    if (this.frameClipboard.length) this.toast(`Copied ${this.frameClipboard.length} object(s).`);
  }

  private cutFrames(): void {
    this.copyFrames();
    if (this.frameClipboard.length) this.deleteSelected();
  }

  private saveDocument(copy = false): void {
    const payload = {
      format: "designcraft-web",
      version: "0.21.1-web",
      savedAt: new Date().toISOString(),
      document: this.doc
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    const slug =
      this.doc.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || "designcraft";
    anchor.href = url;
    anchor.download = copy ? `${slug}-copy.designcraft` : `${slug}.designcraft`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    this.toast(copy ? "Copy saved." : "Document saved.");
  }

  private handleOpen(): void {
    const file = this.openInput.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as { document?: Document };
        const doc = parsed.document ?? (parsed as unknown as Document);
        if (!Array.isArray(doc.pages) || !Array.isArray(doc.frames) || !Array.isArray(doc.stories)) {
          throw new Error("Not a DesignCraft document");
        }
        this.doc = cloneDocument(doc);
        this.history = [];
        this.future = [];
        this.activePageId = this.doc.pages[0]?.id ?? "";
        this.activeSpreadIndex = 0;
        this.selection = [];
        this.activeId = null;
        this.fitMode = true;
        this.refresh();
        this.fitSpread();
        this.renderAll();
        this.toast(`Opened “${this.doc.name}”.`);
      } catch (error) {
        this.toast(`Could not open file: ${error instanceof Error ? error.message : String(error)}`);
      }
    };
    reader.readAsText(file);
    this.openInput.value = "";
  }

  private newDocument(): void {
    this.doc = createSampleDocument();
    this.layout = composeDocument(this.doc);
    this.history = [];
    this.future = [];
    this.selection = ["frame-body-page-3"];
    this.activeId = "frame-body-page-3";
    this.activePageId = "page-3";
    this.activeSpreadIndex = spreadIndexForPage(this.doc, "page-3");
    this.docVersion += 1;
    this.fitMode = true;
    this.renderAll();
    this.fitSpread();
    this.renderAll();
    this.toast("New document created from the Quarterly sample.");
  }

  setView(view: View): void {
    this.view = view;
    const app = document.querySelector<HTMLElement>(".dc-app")!;
    app.classList.toggle("is-export", view === "export");
    this.exportHost.hidden = view !== "export";
    if (view === "export") {
      this.exportHost.onclick = null;
      renderExportView(this, this.exportHost, () => this.setView("layout"));
    } else {
      this.renderAll();
    }
  }
}

const app = new DesignCraft();
app.start();
