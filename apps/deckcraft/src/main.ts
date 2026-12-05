/**
 * DeckCraft 应用入口：把 Ribbon、画布编辑器、幻灯片导航、格式面板与放映模式串起来。
 *
 * 状态集中在 EditorState，渲染是「整体重绘」：任何结构变化调用 renderAll()，
 * 拖拽等高频交互只重绘画布。撤销历史保存 deck 的 JSON 快照。
 */
import "@gausszhou/litegui-components/style.css";
import "./style.css";

import {
  Container, HeaderBar 
} from "@gausszhou/litegui-components";
import { SlideCanvas } from "./canvas";
import {
  DEFAULT_SIZE,
  addComment,
  applyTheme,
  cloneElement,
  createChartElement,
  createDemoDeck,
  createImageElement,
  createShapeElement,
  createSlide,
  createTableElement,
  createTextElement,
  duplicateSlide as duplicateSlideInDeck,
  moveSlide,
  noShadow,
  noStroke,
  outlineText,
  parseDeck,
  serializeDeck,
  setDeckSize,
  slideTitle,
  softShadow,
  solidFill,
  themeFill,
  gradientFill
} from "./deck";
import { renderInspector } from "./inspector";
import { icon } from "./icons";
import { ANIMATION_BY_NAME, SHAPE_BY_ID, SLIDE_SIZES } from "./layouts";
import { SlideNavigator } from "./navigator";
import { paintSlideCanvas, renderSlideOffscreen, warmImage } from "./render";
import {
  decorateShapeTiles,
  layoutGallery,
  quickStyleGallery,
  renderRibbon,
  shapeGallery,
  smartArtGallery,
  tableSizePicker
} from "./ribbon";
import { Slideshow, type ShowResult } from "./slideshow";
import { GRADIENT_PRESETS, themeById } from "./themes";
import type {
  AnimationSpec,
  ChartSpec,
  DrawTool,
  EditorState,
  Fill,
  LayoutId,
  ShapeKind,
  Slide,
  SlideElement,
  TabId,
  TextSpec,
  ThemeId,
  ViewMode
} from "./types";
import {
  closeModal,
  closeSurface,
  el,
  openColorPicker,
  openConfirm,
  openMenu,
  openModal,
  openPanel,
  openPrompt,
  isSurfaceOpen,
  toast,
  type SurfaceAnchor
} from "./ui";

const APP_TITLE = "DeckCraft";

interface Snapshot {
  deck: string;
  slideIndex: number;
  selection: string[];
}

interface DomRefs {
  app: HTMLElement;
  topbar: HTMLElement;
  ribbon: HTMLElement;
  nav: HTMLElement;
  main: HTMLElement;
  canvasRoot: HTMLElement;
  notes: HTMLElement;
  notesInput: HTMLTextAreaElement;
  inspector: HTMLElement;
  status: HTMLElement;
  viewNormal: HTMLElement;
  viewSorter: HTMLElement;
  viewReading: HTMLElement;
  sorterGrid: HTMLElement;
  reading: HTMLElement;
  titleInput: HTMLInputElement;
  fileInput: HTMLInputElement;
  imageInput: HTMLInputElement;
  undoBtn: HTMLButtonElement;
  redoBtn: HTMLButtonElement;
}

interface PainterStyle {
  fill: Fill;
  stroke: ReturnType<typeof noStroke>;
  shadow: ReturnType<typeof noShadow>;
  text: TextSpec | null;
}

const SHELL = `<div class="dc-app" id="dc-app">
  <header class="dc-topbar" id="dc-topbar"></header>
  <div class="dc-ribbon" id="dc-ribbon"></div>
  <div class="dc-body" id="dc-body">
    <aside class="dc-nav" id="dc-nav"></aside>
    <main class="dc-main" id="dc-main">
      <section class="dc-view dc-view--normal" id="dc-view-normal">
        <div class="dc-workspace" id="dc-workspace">
          <div class="dc-canvas-scroll" id="dc-canvas-root"></div>
        </div>
        <div class="dc-notes" id="dc-notes">
          <div class="dc-notes__head"><span class="dc-notes__title">Notes</span><span class="dc-notes__hint">Click to add notes</span></div>
          <textarea class="dc-notes__input" id="dc-notes-input" spellcheck="true" placeholder="Click to add notes"></textarea>
        </div>
      </section>
      <section class="dc-view dc-view--sorter" id="dc-view-sorter" hidden>
        <div class="dc-sorter" id="dc-sorter-grid"></div>
      </section>
      <section class="dc-view dc-view--reading" id="dc-view-reading" hidden>
        <div class="dc-reading" id="dc-reading"></div>
      </section>
    </main>
    <aside class="dc-inspector" id="dc-inspector" hidden></aside>
  </div>
  <footer class="dc-status" id="dc-status"></footer>
  <input type="file" id="dc-file-input" accept=".deckcraft,.json,application/json" hidden />
  <input type="file" id="dc-image-input" accept="image/*" hidden />
</div>`;

class DeckCraftApp {
  state: EditorState = {
    deck: createDemoDeck("northern"),
    slideIndex: 3,
    selection: [],
    tab: "home",
    view: "normal",
    zoom: "fit",
    dark: false,
    inspectorOpen: false,
    notesOpen: true,
    gridlines: false,
    snap: true,
    search: "",
    tool: "select"
  };

  private showSetup = { presenter: false, loop: false };
  private history: Snapshot[] = [];
  private future: Snapshot[] = [];
  private clipboard: SlideElement[] = [];
  private painter: PainterStyle | null = null;
  private collapsedSections = new Set<string>();
  private currentShow: Slideshow | null = null;
  private imageTarget: SlideElement | null = null;
  private notesSnapshotTaken = false;
  private warmedImages = new Set<string>();
  private lastTab = "";
  private dom!: DomRefs;
  private canvas!: SlideCanvas;
  private navigator!: SlideNavigator;
  private topbar!: HeaderBar;

  constructor() {
    const appRoot = document.getElementById("app");
    if (!appRoot) throw new Error("#app missing");
    const container = new Container({ parent: appRoot });
    container.root.innerHTML = SHELL;
    this.dom = {
      app: document.getElementById("dc-app")!,
      topbar: document.getElementById("dc-topbar")!,
      ribbon: document.getElementById("dc-ribbon")!,
      nav: document.getElementById("dc-nav")!,
      main: document.getElementById("dc-main")!,
      canvasRoot: document.getElementById("dc-canvas-root")!,
      notes: document.getElementById("dc-notes")!,
      notesInput: document.getElementById("dc-notes-input") as HTMLTextAreaElement,
      inspector: document.getElementById("dc-inspector")!,
      status: document.getElementById("dc-status")!,
      viewNormal: document.getElementById("dc-view-normal")!,
      viewSorter: document.getElementById("dc-view-sorter")!,
      viewReading: document.getElementById("dc-view-reading")!,
      sorterGrid: document.getElementById("dc-sorter-grid")!,
      reading: document.getElementById("dc-reading")!,
      titleInput: document.createElement("input"),
      fileInput: document.getElementById("dc-file-input") as HTMLInputElement,
      imageInput: document.getElementById("dc-image-input") as HTMLInputElement,
      undoBtn: document.createElement("button"),
      redoBtn: document.createElement("button")
    };
    this.buildTopbar();
    this.buildCanvas();
    this.buildNavigator();
    this.bind();
    this.renderAll();
    // 供 e2e / 调试查看编辑器状态，不参与业务逻辑。
    window.deckcraft = { state: this.state };
  }

  /* ================================================================ 基础访问 */

  private slide(): Slide {
    return this.state.deck.slides[this.state.slideIndex] ?? this.state.deck.slides[0];
  }

  private theme() {
    return themeById(this.state.deck.themeId);
  }

  private selectedElements(): SlideElement[] {
    const ids = new Set(this.state.selection);
    return this.slide().elements.filter(element => ids.has(element.id));
  }

  private firstSelected(): SlideElement | null {
    return this.selectedElements()[0] ?? null;
  }

  /* ================================================================ 历史 */

  private snapshot(): void {
    this.history.push(this.currentSnapshot());
    if (this.history.length > 60) this.history.shift();
    this.future = [];
    this.updateHistoryButtons();
  }

  private currentSnapshot(): Snapshot {
    return {
      deck: JSON.stringify(this.state.deck),
      slideIndex: this.state.slideIndex,
      selection: [...this.state.selection]
    };
  }

  private undo(): void {
    const snapshot = this.history.pop();
    if (!snapshot) return;
    this.future.push(this.currentSnapshot());
    this.restore(snapshot);
  }

  private redo(): void {
    const snapshot = this.future.pop();
    if (!snapshot) return;
    this.history.push(this.currentSnapshot());
    this.restore(snapshot);
  }

  private restore(snapshot: Snapshot): void {
    const deck = parseDeck(snapshot.deck);
    if (!deck) return;
    this.state.deck = deck;
    this.state.slideIndex = clamp(snapshot.slideIndex, 0, deck.slides.length - 1);
    const ids = new Set(deck.slides[this.state.slideIndex].elements.map(element => element.id));
    this.state.selection = snapshot.selection.filter(id => ids.has(id));
    this.renderAll();
  }

  private updateHistoryButtons(): void {
    this.dom.undoBtn.disabled = this.history.length === 0;
    this.dom.redoBtn.disabled = this.future.length === 0;
  }

  /* ================================================================ 顶栏 */

  private buildTopbar(): void {
    this.topbar = new HeaderBar({ variant: "topbar", className: "dc-topbar-bar", height: 40 });
    this.topbar.appendTo(this.dom.topbar);

    const brand = el("button", "dc-brand");
    brand.type = "button";
    brand.dataset["top"] = "menu";
    brand.innerHTML = `<span class="dc-brand__mark">${icon(
      "brand",
      19
    )}</span><span class="dc-brand__name">${APP_TITLE}</span>`;
    brand.title = "File menu";

    const recent = topbarIcon("recent", "Recent and sample decks", "recent");
    this.dom.undoBtn = topbarIcon("undo", "Undo (Ctrl+Z)", "undo");
    this.dom.undoBtn.disabled = true;
    this.dom.redoBtn = topbarIcon("redo", "Redo (Ctrl+Shift+Z)", "redo");
    this.dom.redoBtn.disabled = true;
    const newButton = topbarIcon("file", "New presentation", "new");
    this.topbar.left.append(brand, recent, this.dom.undoBtn, this.dom.redoBtn, newButton);

    const title = el("input", "dc-title-input") as HTMLInputElement;
    title.id = "dc-title";
    title.value = this.state.deck.title;
    title.spellcheck = false;
    title.title = "Presentation title";
    this.dom.titleInput = title;
    this.topbar.center.appendChild(title);

    const search = topbarIcon("search", "Search slides", "search");
    const comments = topbarIcon("comments", "Comments", "comments");
    const share = topbarIcon("share", "Share", "share");
    const present = el("button", "dc-present-btn");
    present.type = "button";
    present.dataset["top"] = "present";
    present.innerHTML = `${icon("present", 15)}<span>Present</span>`;
    present.title = "Start the slide show (F5)";
    this.topbar.right.append(search, comments, share, present);
  }

  /* ================================================================ 画布与导航 */

  private buildCanvas(): void {
    this.canvas = new SlideCanvas(this.dom.canvasRoot, {
      deck: () => this.state.deck,
      slide: () => this.slide(),
      theme: () => this.theme(),
      selection: () => this.state.selection,
      zoom: () => this.state.zoom,
      gridlines: () => this.state.gridlines,
      snap: () => this.state.snap,
      tool: () => this.state.tool,
      snapshot: () => this.snapshot(),
      select: ids => this.setSelection(ids),
      live: () => this.canvas.render(),
      commit: () => this.renderAll(),
      toast,
      requestImage: element => this.requestImage(element),
      dropImage: (src, x, y) => this.dropImage(src, x, y),
      zoomStep: delta => this.zoomStep(delta)
    });
  }

  private buildNavigator(): void {
    this.navigator = new SlideNavigator(this.dom.nav, {
      deck: () => this.state.deck,
      slideIndex: () => this.state.slideIndex,
      theme: () => this.theme(),
      search: () => this.state.search,
      collapsedSections: () => this.collapsedSections,
      onSelect: index => this.goToSlide(index),
      onContextMenu: (index, x, y) => this.slideContextMenu(index, x, y),
      onMove: (from, to) => this.moveSlideTo(from, to),
      onToggleSection: name => {
        if (this.collapsedSections.has(name)) this.collapsedSections.delete(name);
        else this.collapsedSections.add(name);
      },
      onSearch: value => {
        this.state.search = value;
      },
      onAdd: () => this.addSlide()
    });
  }

  /* ================================================================ 绑定 */

  private bind(): void {
    this.dom.topbar.addEventListener("click", event => {
      const target = (event.target as HTMLElement).closest<HTMLElement>("[data-top]");
      if (!target) return;
      switch (target.dataset["top"]) {
        case "menu":
          this.openMenuFor("file", target);
          break;
        case "recent":
          this.openMenuFor("recent", target);
          break;
        case "undo":
          this.undo();
          break;
        case "redo":
          this.redo();
          break;
        case "new":
          this.newDeck();
          break;
        case "search":
          this.focusNavSearch();
          break;
        case "comments":
          this.showComments();
          break;
        case "share":
          this.share();
          break;
        case "present":
          this.startShow({ fromCurrent: true });
          break;
        default:
          break;
      }
    });

    this.dom.titleInput.addEventListener("focus", () => this.snapshot());
    this.dom.titleInput.addEventListener("change", () => {
      this.state.deck.title = this.dom.titleInput.value.trim() || "Untitled Presentation";
      this.renderAll();
    });

    this.dom.ribbon.addEventListener("click", this.onRibbonClick);
    this.dom.ribbon.addEventListener("change", this.onRibbonChange);

    this.dom.status.addEventListener("click", event => {
      const target = (event.target as HTMLElement).closest<HTMLElement>("[data-status]");
      if (!target) return;
      this.statusAction(target.dataset["status"] ?? "");
    });
    this.dom.status.addEventListener("input", event => {
      const target = event.target as HTMLInputElement;
      if (target.dataset["status"] !== "zoom") return;
      this.state.zoom = Number(target.value);
      this.canvas.render();
      const label = this.dom.status.querySelector<HTMLElement>(".dc-status__zoom");
      if (label) label.textContent = `${target.value}%`;
    });
    this.dom.status.addEventListener("change", event => {
      const target = event.target as HTMLInputElement;
      if (target.dataset["status"] === "zoom") this.renderAll();
    });

    this.dom.sorterGrid.addEventListener("click", event => {
      const item = (event.target as HTMLElement).closest<HTMLElement>("[data-sorter]");
      if (!item) return;
      this.goToSlide(Number(item.dataset["sorter"]));
    });
    this.dom.sorterGrid.addEventListener("dblclick", event => {
      const item = (event.target as HTMLElement).closest<HTMLElement>("[data-sorter]");
      if (!item) return;
      this.goToSlide(Number(item.dataset["sorter"]));
      this.setView("normal");
    });

    this.dom.reading.addEventListener("click", event => {
      const target = (event.target as HTMLElement).closest<HTMLElement>("[data-reading]");
      if (!target) return;
      const action = target.dataset["reading"];
      if (action === "prev") this.goToSlide(this.state.slideIndex - 1);
      else if (action === "next") this.goToSlide(this.state.slideIndex + 1);
      else if (action === "close") this.setView("normal");
    });

    this.dom.notesInput.addEventListener("focus", () => {
      if (this.notesSnapshotTaken) return;
      this.snapshot();
      this.notesSnapshotTaken = true;
    });
    this.dom.notesInput.addEventListener("blur", () => {
      this.notesSnapshotTaken = false;
    });
    this.dom.notesInput.addEventListener("input", () => {
      this.slide().notes = this.dom.notesInput.value;
    });

    this.dom.fileInput.addEventListener("change", () => {
      const file = this.dom.fileInput.files?.[0];
      this.dom.fileInput.value = "";
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== "string") return;
        const deck = parseDeck(reader.result);
        if (!deck) {
          toast("That file is not a DeckCraft presentation.", "warn");
          return;
        }
        if (this.canvas.isEditing()) this.canvas.cancelEditing();
        this.state.deck = deck;
        this.state.slideIndex = 0;
        this.state.selection = [];
        this.state.search = "";
        this.state.view = "normal";
        this.state.tab = "home";
        this.history = [];
        this.future = [];
        this.renderAll();
        toast(`Opened “${deck.title}”.`, "good");
      };
      reader.readAsText(file);
    });

    this.dom.imageInput.addEventListener("change", () => {
      const file = this.dom.imageInput.files?.[0];
      this.dom.imageInput.value = "";
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== "string") return;
        this.applyImageSource(reader.result);
      };
      reader.readAsDataURL(file);
    });

    document.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("resize", () => {
      if (this.state.view === "reading") this.renderReading();
    });
  }

  private onRibbonClick = (event: MouseEvent): void => {
    const target = event.target as HTMLElement;
    const tab = target.closest<HTMLElement>("[data-tab]");
    if (tab) {
      this.setTab(tab.dataset["tab"] as TabId);
      return;
    }
    const themeTile = target.closest<HTMLElement>("[data-theme]");
    if (themeTile) {
      this.setTheme(themeTile.dataset["theme"] as ThemeId);
      return;
    }
    const transition = target.closest<HTMLElement>("[data-transition]");
    if (transition) {
      this.setTransition(transition.dataset["transition"] as Slide["transition"]);
      return;
    }
    const animation = target.closest<HTMLElement>("[data-animation]");
    if (animation) {
      this.applyAnimation(animation.dataset["animation"] ?? "");
      return;
    }
    const variant = target.closest<HTMLElement>("[data-variant]");
    if (variant) {
      this.applyVariant(Number(variant.dataset["variant"]));
      return;
    }
    const action = target.closest<HTMLElement>("[data-action]");
    if (action) {
      this.runAction(action.dataset["action"] ?? "");
      return;
    }
    const menu = target.closest<HTMLElement>("[data-menu]");
    if (menu) this.openMenuFor(menu.dataset["menu"] ?? "", menu);
  };

  private onRibbonChange = (event: Event): void => {
    const target = event.target as HTMLInputElement | HTMLSelectElement;
    const field = target.dataset["field"];
    if (!field) return;
    switch (field) {
      case "fontFamily":
        this.withText(text => (text.fontFamily = target.value));
        break;
      case "fontSize":
        this.withText(text => (text.fontSize = Math.max(6, Number(target.value) || text.fontSize)));
        break;
      case "transitionDuration":
        this.snapshot();
        this.slide().transitionDuration = clamp(Number(target.value) || 0.7, 0.1, 5);
        this.renderAll();
        break;
      case "animationDuration": {
        const duration = clamp(Number(target.value) || 0.5, 0.1, 5);
        this.snapshot();
        this.selectedElements().forEach(element => {
          if (element.animation) element.animation.duration = duration;
        });
        this.renderAll();
        break;
      }
      case "usePresenter":
        this.showSetup.presenter = (target as HTMLInputElement).checked;
        toast(this.showSetup.presenter ? "Presenter View is on for the next show." : "Presenter View is off.");
        break;
      case "showLoop":
        this.showSetup.loop = (target as HTMLInputElement).checked;
        break;
      case "widthIn":
      case "heightIn": {
        const value = Number(target.value);
        if (!Number.isFinite(value) || value <= 0) return;
        this.snapshot();
        this.selectedElements().forEach(element => {
          if (field === "widthIn") element.w = Math.max(24, Math.round(value * 120));
          else element.h = Math.max(24, Math.round(value * 120));
        });
        this.renderAll();
        break;
      }
      default:
        break;
    }
  };

  /* ================================================================ 渲染 */

  private renderAll(): void {
    if (!this.state.deck.slides.length) return;
    this.state.slideIndex = clamp(this.state.slideIndex, 0, this.state.deck.slides.length - 1);
    if (this.state.tab === "shapeFormat" && !this.state.selection.length) this.state.tab = "home";
    document.documentElement.classList.toggle("dc-dark", this.state.dark);
    document.title = `LiteGUI - ${APP_TITLE} — ${this.state.deck.title}`;
    this.renderTopbar();
    const ribbonScroll = this.dom.ribbon.querySelector<HTMLElement>(".dc-ribbon-body")?.scrollLeft ?? 0;
    const sameTab = this.lastTab === this.state.tab;
    const ribbon = renderRibbon(this.state, this.selectedElements(), {
      presenter: this.showSetup.presenter
    });
    this.dom.ribbon.replaceChildren(ribbon.tabs, ribbon.body);
    if (sameTab) {
      const body = this.dom.ribbon.querySelector<HTMLElement>(".dc-ribbon-body");
      if (body) body.scrollLeft = ribbonScroll;
    }
    this.lastTab = this.state.tab;
    this.canvas.render();
    this.navigator.render();
    this.renderViewState();
    this.renderInspector();
    this.renderStatus();
    this.syncNotes();
    this.updateHistoryButtons();
    this.warmDeckImages();
  }

  private warmDeckImages(): void {
    for (const slide of this.state.deck.slides) {
      for (const element of slide.elements) {
        if (element.kind !== "image" || !element.src) continue;
        const src = element.src;
        if (this.warmedImages.has(src)) continue;
        this.warmedImages.add(src);
        warmImage(src, () => this.renderAll());
      }
    }
  }

  private renderTopbar(): void {
    if (document.activeElement !== this.dom.titleInput) this.dom.titleInput.value = this.state.deck.title;
    this.dom.undoBtn.disabled = this.history.length === 0;
    this.dom.redoBtn.disabled = this.future.length === 0;
  }

  private renderViewState(): void {
    const normal = this.state.view === "normal";
    this.dom.viewNormal.hidden = !normal;
    this.dom.viewSorter.hidden = this.state.view !== "sorter";
    this.dom.viewReading.hidden = this.state.view !== "reading";
    this.dom.notes.hidden = !(normal && this.state.notesOpen);
    this.dom.inspector.hidden = !this.state.inspectorOpen;
    this.dom.main.parentElement?.classList.toggle("has-inspector", this.state.inspectorOpen);
    if (this.state.view === "sorter") this.renderSorter();
    if (this.state.view === "reading") this.renderReading();
  }

  private renderInspector(): void {
    if (!this.state.inspectorOpen) return;
    const scrollTop = this.dom.inspector.scrollTop;
    renderInspector(this.dom.inspector, {
      state: () => this.state,
      elements: () => this.selectedElements(),
      theme: () => this.theme(),
      snapshot: () => this.snapshot(),
      renderCanvas: () => this.canvas.render(),
      refresh: () => this.renderAll(),
      action: name => this.runAction(name),
      toast
    });
    this.dom.inspector.scrollTop = scrollTop;
  }

  private renderStatus(): void {
    const deck = this.state.deck;
    const comments = deck.slides.reduce((sum, slide) => sum + slide.comments.length, 0);
    const zoomLabel = this.state.zoom === "fit" ? "Fit" : `${this.state.zoom}%`;
    const zoomValue = this.state.zoom === "fit" ? 100 : this.state.zoom;
    this.dom.status.innerHTML = `
      <div class="dc-status__group">
        <span class="dc-status__slide">Slide ${this.state.slideIndex + 1} of ${deck.slides.length}</span>
        <span class="dc-status__lang">English (United States)</span>
      </div>
      <div class="dc-status__spacer"></div>
      <div class="dc-status__group">
        <button type="button" class="dc-status-btn ${
          this.state.notesOpen ? "is-active" : ""
        }" data-status="notes">${icon("notes", 13)} Notes</button>
        <button type="button" class="dc-status-btn" data-status="comments">${icon("comment", 13)} Comments${
      comments ? ` (${comments})` : ""
    }</button>
        <span class="dc-status__divider"></span>
        <button type="button" class="dc-status-btn dc-status-btn--icon ${
          this.state.view === "normal" ? "is-active" : ""
        }" data-status="viewNormal" title="Normal view">${icon("normalView", 14)}</button>
        <button type="button" class="dc-status-btn dc-status-btn--icon ${
          this.state.view === "sorter" ? "is-active" : ""
        }" data-status="viewSorter" title="Slide sorter">${icon("sorterView", 14)}</button>
        <button type="button" class="dc-status-btn dc-status-btn--icon ${
          this.state.view === "reading" ? "is-active" : ""
        }" data-status="viewReading" title="Reading view">${icon("readingView", 14)}</button>
        <button type="button" class="dc-status-btn dc-status-btn--icon" data-status="present" title="Start slide show">${icon(
          "present",
          14
        )}</button>
        <span class="dc-status__divider"></span>
        <button type="button" class="dc-status-btn dc-status-btn--icon" data-status="zoomOut" title="Zoom out">${icon(
          "zoomOut",
          13
        )}</button>
        <input class="dc-status__zoom-slider" data-status="zoom" type="range" min="20" max="300" step="5" value="${zoomValue}" title="Zoom" />
        <span class="dc-status__zoom">${zoomLabel}</span>
        <button type="button" class="dc-status-btn dc-status-btn--icon" data-status="zoomIn" title="Zoom in">${icon(
          "zoomIn",
          13
        )}</button>
        <button type="button" class="dc-status-btn dc-status-btn--icon" data-status="fit" title="Fit slide to window">${icon(
          "fit",
          13
        )}</button>
      </div>`;
  }

  private syncNotes(): void {
    if (document.activeElement !== this.dom.notesInput) this.dom.notesInput.value = this.slide().notes;
  }

  private renderSorter(): void {
    const deck = this.state.deck;
    this.dom.sorterGrid.innerHTML = deck.slides
      .map((slide, index) => {
        const selected = index === this.state.slideIndex;
        return `<button type="button" class="dc-sorter-item ${
          selected ? "is-selected" : ""
        }" data-sorter="${index}" title="${escapeText(slideTitle(slide, index))}">
          <span class="dc-sorter-item__frame"><canvas class="dc-sorter-item__canvas"></canvas></span>
          <span class="dc-sorter-item__meta">
            <span class="dc-sorter-item__num">${index + 1}</span>
            <span class="dc-sorter-item__title">${escapeText(slideTitle(slide, index))}</span>
            <span class="dc-sorter-item__transition">${slide.transition === "none" ? "" : slide.transition}</span>
          </span>
        </button>`;
      })
      .join("");
    deck.slides.forEach((slide, index) => {
      const canvas = this.dom.sorterGrid.querySelector<HTMLCanvasElement>(
        `.dc-sorter-item[data-sorter="${index}"] canvas`
      );
      if (!canvas) return;
      paintSlideCanvas(canvas, slide, deck, 300, 169, "thumb", 1.5);
    });
  }

  private renderReading(): void {
    const deck = this.state.deck;
    const slide = this.slide();
    this.dom.reading.innerHTML = `<div class="dc-reading__stage">
        <canvas class="dc-reading__canvas"></canvas>
        <button type="button" class="dc-reading__nav dc-reading__nav--prev" data-reading="prev" title="Previous slide">${icon(
          "prev",
          20
        )}</button>
        <button type="button" class="dc-reading__nav dc-reading__nav--next" data-reading="next" title="Next slide">${icon(
          "next",
          20
        )}</button>
      </div>
      <div class="dc-reading__bar">
        <span>${this.state.slideIndex + 1} / ${deck.slides.length}</span>
        <span class="dc-reading__title">${escapeText(slideTitle(slide, this.state.slideIndex))}</span>
        <button type="button" class="dc-btn dc-btn--small" data-reading="close">Close reading view</button>
      </div>`;
    const canvas = this.dom.reading.querySelector<HTMLCanvasElement>(".dc-reading__canvas");
    if (canvas) paintSlideCanvas(canvas, slide, deck, 1080, 608, "show", 1.5);
  }

  /* ================================================================ 状态切换 */

  private setSelection(ids: string[]): void {
    const unique = [...new Set(ids)];
    if (this.painter && unique.length === 1) {
      const element = this.slide().elements.find(item => item.id === unique[0]);
      if (element && !element.locked) {
        this.snapshot();
        element.fill = { ...this.painter.fill };
        element.stroke = { ...this.painter.stroke };
        element.shadow = { ...this.painter.shadow };
        if (element.text && this.painter.text) {
          element.text.fontFamily = this.painter.text.fontFamily;
          element.text.fontSize = this.painter.text.fontSize;
          element.text.color = this.painter.text.color;
          element.text.bold = this.painter.text.bold;
          element.text.italic = this.painter.text.italic;
          element.text.underline = this.painter.text.underline;
          element.text.align = this.painter.text.align;
        }
        this.painter = null;
        toast("Format applied.", "good");
      }
    }
    this.state.selection = unique;
    if (this.state.tab === "shapeFormat" && !unique.length) this.state.tab = "home";
    this.renderAll();
  }

  private setTab(tab: TabId): void {
    if (tab === "shapeFormat" && !this.state.selection.length) return;
    this.state.tab = tab;
    this.renderAll();
  }

  private setView(view: ViewMode): void {
    if (this.canvas.isEditing()) this.canvas.commitEditing();
    this.state.view = view;
    this.renderAll();
  }

  private goToSlide(index: number): void {
    if (this.canvas.isEditing()) this.canvas.commitEditing();
    const next = clamp(index, 0, this.state.deck.slides.length - 1);
    if (next === this.state.slideIndex && this.state.view === "normal") {
      this.renderAll();
      return;
    }
    this.state.slideIndex = next;
    this.state.selection = [];
    if (this.state.tab === "shapeFormat") this.state.tab = "home";
    this.renderAll();
  }

  private setZoom(zoom: number | "fit"): void {
    this.state.zoom = zoom;
    this.renderAll();
  }

  private zoomStep(delta: number): void {
    const steps = [25, 50, 75, 100, 125, 150, 200, 300];
    const current = this.state.zoom === "fit" ? 100 : this.state.zoom;
    let index = steps.findIndex(step => step >= current);
    if (index === -1) index = steps.length - 1;
    index = clamp(index + delta, 0, steps.length - 1);
    this.setZoom(steps[index]);
  }

  /* ================================================================ Ribbon：动作 */

  private runAction(action: string): void {
    if (action.startsWith("theme:")) {
      this.setTheme(action.slice("theme:".length) as ThemeId);
      return;
    }
    if (action.startsWith("slideSize:")) {
      const [width, height] = action.slice("slideSize:".length).split("x").map(Number);
      if (Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0)
        this.changeSlideSize(width, height);
      return;
    }
    switch (action) {
      case "paste":
        this.paste();
        return;
      case "cut":
        this.cut();
        return;
      case "copy":
        this.copy();
        return;
      case "formatPainter":
        this.armPainter();
        return;
      case "newSlide":
        this.addSlide();
        return;
      case "reset":
        this.resetSlideLayout();
        return;
      case "growFont":
        this.withText(text => (text.fontSize = Math.min(400, text.fontSize + 2)));
        return;
      case "shrinkFont":
        this.withText(text => (text.fontSize = Math.max(6, text.fontSize - 2)));
        return;
      case "bold":
        this.toggleTextFlag("bold");
        return;
      case "italic":
        this.toggleTextFlag("italic");
        return;
      case "underline":
        this.toggleTextFlag("underline");
        return;
      case "strike":
        this.toggleTextFlag("strike");
        return;
      case "superscript":
      case "subscript":
        toast("Superscript and subscript need rich-text selection, which this demo does not implement.");
        return;
      case "alignLeft":
        this.withText(text => (text.align = "left"));
        return;
      case "alignCenter":
        this.withText(text => (text.align = "center"));
        return;
      case "alignRight":
        this.withText(text => (text.align = "right"));
        return;
      case "alignJustify":
        this.withText(text => (text.align = "justify"));
        return;
      case "bullets":
        this.withText(text => {
          text.bullets = !text.bullets;
          if (text.bullets) text.numbered = false;
        });
        return;
      case "numbering":
        this.withText(text => {
          text.numbered = !text.numbered;
          if (text.numbered) text.bullets = false;
        });
        return;
      case "textAlignTop":
        this.withText(text => (text.valign = "top"));
        return;
      case "textAlignMiddle":
        this.withText(text => (text.valign = "middle"));
        return;
      case "textAlignBottom":
        this.withText(text => (text.valign = "bottom"));
        return;
      case "picture":
      case "insertPicture":
        this.requestImage(null);
        return;
      case "textBox":
      case "insertTextBox":
        this.insertTextBox();
        return;
      case "insertChart":
        this.insertChart();
        return;
      case "insertWordArt":
        this.insertWordArt();
        return;
      case "insertDate":
        this.insertDate();
        return;
      case "insertLink":
        this.setHyperlink();
        return;
      case "insertComment":
      case "newComment":
        this.newComment();
        return;
      case "insertEquation":
        toast("Equations are not part of this demo.");
        return;
      case "insertHeaderFooter":
        this.showHeaderFooter();
        return;
      case "toolSelect":
      case "toolPen":
      case "toolHighlighter":
      case "toolEraser":
        this.setTool(action.replace("tool", "").toLowerCase() as DrawTool);
        return;
      case "clearInk":
        this.clearInk();
        return;
      case "applyTransitionAll":
        this.applyTransitionToAll();
        return;
      case "previewTransition":
        this.previewTransition();
        return;
      case "previewAnimation":
        toast("Animations play automatically in Slide Show (F5).");
        return;
      case "animationPane":
        this.showAnimationPane();
        return;
      case "removeAnimation":
        this.removeAnimation();
        return;
      case "showStart":
        this.startShow({ fromCurrent: false });
        return;
      case "showCurrent":
        this.startShow({ fromCurrent: true });
        return;
      case "showPresenter":
        this.startShow({ fromCurrent: true, presenter: true });
        return;
      case "rehearse":
        this.startShow({ fromCurrent: false, presenter: true, rehearse: true });
        return;
      case "hideSlide":
        this.toggleHideSlide();
        return;
      case "setupShow":
        this.openSetupShow();
        return;
      case "showComments":
        this.showComments();
        return;
      case "spellcheck":
        this.showSpellcheck();
        return;
      case "thesaurus":
        this.showThesaurus();
        return;
      case "accessibility":
        this.showAccessibility();
        return;
      case "compare":
        this.showCompare();
        return;
      case "viewNormal":
        this.setView("normal");
        return;
      case "viewSorter":
        this.setView("sorter");
        return;
      case "viewReading":
        this.setView("reading");
        return;
      case "toggleNotes":
        this.state.notesOpen = !this.state.notesOpen;
        this.renderAll();
        return;
      case "toggleGridlines":
        this.state.gridlines = !this.state.gridlines;
        this.renderAll();
        return;
      case "zoomFit":
        this.setZoom("fit");
        return;
      case "toggleDark":
        this.state.dark = !this.state.dark;
        this.renderAll();
        return;
      case "toggleInspector":
        this.state.inspectorOpen = !this.state.inspectorOpen;
        this.renderAll();
        return;
      case "designIdeas":
        this.showDesignIdeas();
        return;
      case "selectionPane":
        this.showSelectionPane();
        return;
      case "bringForward":
        this.reorderSelection("forward");
        return;
      case "sendBackward":
        this.reorderSelection("backward");
        return;
      case "bringToFront":
        this.reorderSelection("front");
        return;
      case "sendToBack":
        this.reorderSelection("back");
        return;
      case "objAlignLeft":
        this.alignSelection("left");
        return;
      case "objAlignCenter":
        this.alignSelection("center");
        return;
      case "objAlignRight":
        this.alignSelection("right");
        return;
      case "objAlignTop":
        this.alignSelection("top");
        return;
      case "objAlignMiddle":
        this.alignSelection("middle");
        return;
      case "objAlignBottom":
        this.alignSelection("bottom");
        return;
      case "rotate90":
        this.rotateSelection(90);
        return;
      case "rotate180":
        this.rotateSelection(180);
        return;
      case "rotateReset":
        this.rotateSelection("reset");
        return;
      case "closeInspector":
        this.state.inspectorOpen = false;
        this.renderAll();
        return;
      case "recordStart":
      case "recordCurrent":
      case "recordPresenter":
      case "recordNarration":
      case "recordCameo":
        toast("Recording is not part of this demo. Try Rehearse Timings instead.");
        return;
      default:
        toast(`“${action}” is not wired yet.`);
    }
  }

  /* ================================================================ 菜单 */

  private openMenuFor(kind: string, anchor: SurfaceAnchor): void {
    switch (kind) {
      case "file":
        this.fileMenu(anchor);
        return;
      case "recent":
        this.recentMenu(anchor);
        return;
      case "layout":
        this.layoutMenu(anchor);
        return;
      case "section":
        this.sectionMenu(anchor);
        return;
      case "lineSpacing":
        this.lineSpacingMenu(anchor);
        return;
      case "textDirection":
        openMenu(
          [
            {
              label: "Left to right",
              icon: "check",
              checked: true,
              action: () => toast("Text is laid out left to right.")
            },
            {
              label: "Right to left",
              icon: "textDirection",
              action: () => toast("Right-to-left layout is not part of this demo.")
            }
          ],
          anchor
        );
        return;
      case "shapes":
      case "insertShapes":
        this.openShapeGallery(anchor);
        return;
      case "insertIcons":
        this.openShapeGallery(anchor, "Symbols");
        return;
      case "arrange":
        openMenu(
          [
            { label: "Bring to Front", icon: "bringForward", action: () => this.reorderSelection("front") },
            { label: "Bring Forward", icon: "bringForward", action: () => this.reorderSelection("forward") },
            { label: "Send Backward", icon: "sendBackward", action: () => this.reorderSelection("backward") },
            { label: "Send to Back", icon: "sendBackward", action: () => this.reorderSelection("back") },
            { separator: true },
            { label: "Selection Pane…", icon: "selectionPane", action: () => this.showSelectionPane() }
          ],
          anchor
        );
        return;
      case "align":
        openMenu(
          [
            { label: "Align Left", icon: "alignLeft", action: () => this.alignSelection("left") },
            { label: "Align Center", icon: "alignCenter", action: () => this.alignSelection("center") },
            { label: "Align Right", icon: "alignRight", action: () => this.alignSelection("right") },
            { separator: true },
            { label: "Align Top", icon: "chevronDown", action: () => this.alignSelection("top") },
            { label: "Align Middle", icon: "minus", action: () => this.alignSelection("middle") },
            { label: "Align Bottom", icon: "chevronRight", action: () => this.alignSelection("bottom") },
            { separator: true },
            {
              label: "Distribute Horizontally",
              icon: "alignJustify",
              action: () => this.distributeSelection("horizontal")
            },
            { label: "Distribute Vertically", icon: "lineSpacing", action: () => this.distributeSelection("vertical") }
          ],
          anchor
        );
        return;
      case "rotate":
        openMenu(
          [
            { label: "Rotate 90° Clockwise", icon: "rotate", action: () => this.rotateSelection(90) },
            { label: "Rotate 180°", icon: "rotate", action: () => this.rotateSelection(180) },
            { label: "Reset Rotation", icon: "reset", action: () => this.rotateSelection("reset") }
          ],
          anchor
        );
        return;
      case "quickStyles":
        this.quickStylesPanel(anchor);
        return;
      case "shapeFill":
        this.fillMenu(anchor);
        return;
      case "shapeOutline":
        this.outlineMenu(anchor);
        return;
      case "shapeEffects":
        this.effectsMenu(anchor);
        return;
      case "fontColor":
        this.pickColor(anchor, this.firstSelected()?.text?.color || this.theme().text, color =>
          this.withText(text => (text.color = color))
        );
        return;
      case "highlight":
        this.pickColor(anchor, this.firstSelected()?.text?.highlight || "#fff3a3", color =>
          this.withText(text => (text.highlight = color))
        );
        return;
      case "insertTable":
        this.tablePicker(anchor);
        return;
      case "insertSmartArt":
        this.smartArtPicker(anchor);
        return;
      case "slideSize":
        openMenu(
          SLIDE_SIZES.map(size => ({
            label: size.label,
            icon: "slideSize",
            checked: this.state.deck.size.w === size.w && this.state.deck.size.h === size.h,
            action: () => this.changeSlideSize(size.w, size.h)
          })),
          anchor
        );
        return;
      case "background":
        this.backgroundMenu(anchor);
        return;
      case "zoom":
        openMenu(
          [
            ...[50, 75, 100, 125, 150, 200].map(value => ({
              label: `${value}%`,
              checked: this.state.zoom === value,
              action: () => this.setZoom(value)
            })),
            { separator: true },
            {
              label: "Fit to Window",
              icon: "fit",
              checked: this.state.zoom === "fit",
              action: () => this.setZoom("fit")
            }
          ],
          anchor
        );
        return;
      case "transitionOptions":
        openMenu(
          [
            ...[0.3, 0.5, 0.7, 1, 1.5].map(duration => ({
              label: `${duration.toFixed(1)} s`,
              checked: Math.abs(this.slide().transitionDuration - duration) < 0.01,
              action: () => this.setTransitionDuration(duration)
            }))
          ],
          anchor
        );
        return;
      default:
        toast(`Menu “${kind}” is not wired yet.`);
    }
  }

  private fileMenu(anchor: SurfaceAnchor): void {
    openMenu(
      [
        { label: "New Presentation", icon: "file", key: "Ctrl+N", action: () => this.newDeck() },
        { label: "Open…", icon: "open", key: "Ctrl+O", action: () => this.openFile() },
        { label: "Save a Copy", icon: "save", key: "Ctrl+S", action: () => this.saveFile() },
        { separator: true },
        { label: "Export Current Slide as PNG", icon: "image", action: () => this.exportCurrentPng() },
        { label: "Export All Slides as PNG", icon: "grid", action: () => this.exportAllPng() },
        { label: "Print / PDF", icon: "print", action: () => this.printDeck() },
        { label: "Export Outline (.txt)", icon: "file", action: () => this.exportOutline() },
        { separator: true },
        { label: "Restore Demo Deck", icon: "recent", action: () => this.restoreDemo() },
        { label: "About DeckCraft", icon: "help", action: () => this.showAbout() }
      ],
      anchor,
      { width: 268 }
    );
  }

  private recentMenu(anchor: SurfaceAnchor): void {
    openMenu(
      [
        {
          label: "Northern Lights",
          sublabel: "demo deck",
          icon: "present",
          action: () => this.restoreDemo()
        },
        { separator: true },
        { label: "Open a .deckcraft file…", icon: "open", action: () => this.openFile() }
      ],
      anchor,
      { width: 250 }
    );
  }

  private layoutMenu(anchor: SurfaceAnchor): void {
    openPanel(layoutGallery(), anchor, {
      className: "dc-gallery-surface dc-layout-surface",
      width: 592,
      onMount: root => {
        root.querySelectorAll<HTMLElement>(".dc-layout-tile").forEach(tile => {
          tile.addEventListener("click", () => {
            const layout = tile.dataset["layout"] as LayoutId | undefined;
            closeSurface();
            if (layout) this.applyLayout(layout);
          });
        });
      }
    });
  }

  private sectionMenu(anchor: SurfaceAnchor): void {
    openMenu(
      [
        { label: "Add Section…", icon: "section", action: () => this.addSection() },
        { label: "Rename Section…", icon: "edit", action: () => this.renameSection() },
        { separator: true },
        { label: "Remove Section", icon: "delete", danger: true, action: () => this.removeSection() }
      ],
      anchor
    );
  }

  private lineSpacingMenu(anchor: SurfaceAnchor): void {
    const current = this.firstSelected()?.text?.lineHeight ?? 1.4;
    openMenu(
      [
        ...[1, 1.15, 1.5, 2].map(value => ({
          label: value === 1 ? "Single" : `${value.toFixed(2)}`,
          checked: Math.abs(current - value) < 0.01,
          action: () => this.withText(text => (text.lineHeight = value))
        })),
        { separator: true },
        {
          label: "Remove Space After Paragraph",
          icon: "minus",
          action: () => this.withText(text => (text.spaceAfter = 0))
        }
      ],
      anchor
    );
  }

  private fillMenu(anchor: SurfaceAnchor): void {
    const theme = this.theme();
    const current = this.firstSelected()?.fill;
    openMenu(
      [
        {
          label: "No Fill",
          icon: "close",
          checked: current?.kind === "none",
          action: () => this.applyFill({ kind: "none" })
        },
        { label: "Solid Fill…", icon: "shapeFill", action: () => this.openFillColor(anchor) },
        { separator: true },
        ...theme.accents.map((color, index) => ({
          label: `Accent ${index + 1}`,
          icon: "circle",
          sublabel: color,
          checked: current?.kind === "theme" && (current.themeSlot ?? 0) === index,
          action: () => this.applyFill({ kind: "theme", themeSlot: index })
        })),
        { separator: true },
        { label: "Gradient Presets…", icon: "gradient", action: () => this.gradientPanel(anchor, "fill") }
      ],
      anchor,
      { width: 230 }
    );
  }

  private outlineMenu(anchor: SurfaceAnchor): void {
    const stroke = this.firstSelected()?.stroke;
    openMenu(
      [
        {
          label: "No Outline",
          icon: "close",
          checked: stroke?.kind === "none",
          action: () => this.applyStroke({ kind: "none" })
        },
        {
          label: "Outline Color…",
          icon: "shapeOutline",
          action: () =>
            this.pickColor(anchor, stroke?.color || this.theme().text, color =>
              this.applyStroke({ kind: "solid", color })
            )
        },
        { separator: true },
        {
          label: "Weight 1 pt",
          checked: stroke?.width === 1,
          action: () => this.applyStroke({ kind: "solid", width: 1 })
        },
        {
          label: "Weight 2 pt",
          checked: stroke?.width === 2,
          action: () => this.applyStroke({ kind: "solid", width: 2 })
        },
        {
          label: "Weight 3 pt",
          checked: stroke?.width === 3,
          action: () => this.applyStroke({ kind: "solid", width: 3 })
        },
        {
          label: "Weight 4.5 pt",
          checked: stroke?.width === 4.5,
          action: () => this.applyStroke({ kind: "solid", width: 4.5 })
        },
        { separator: true },
        {
          label: "Dashed",
          checked: stroke?.dash === "dash",
          action: () => this.applyStroke({ kind: "solid", dash: "dash" })
        },
        {
          label: "Dotted",
          checked: stroke?.dash === "dot",
          action: () => this.applyStroke({ kind: "solid", dash: "dot" })
        },
        {
          label: "Solid Line",
          checked: stroke?.dash === "solid",
          action: () => this.applyStroke({ kind: "solid", dash: "solid" })
        }
      ],
      anchor,
      { width: 228 }
    );
  }

  private effectsMenu(anchor: SurfaceAnchor): void {
    openMenu(
      [
        { label: "No Shadow", icon: "close", action: () => this.applyShadow({ enabled: false }) },
        { label: "Soft Shadow", icon: "shadow", action: () => this.applyShadow({ ...softShadow() }) },
        {
          label: "Medium Shadow",
          icon: "shadow",
          action: () =>
            this.applyShadow({ enabled: true, color: "rgba(15, 23, 42, 0.32)", blur: 22, offsetX: 0, offsetY: 10 })
        },
        {
          label: "Strong Shadow",
          icon: "shadow",
          action: () =>
            this.applyShadow({ enabled: true, color: "rgba(15, 23, 42, 0.5)", blur: 30, offsetX: 0, offsetY: 16 })
        }
      ],
      anchor
    );
  }

  private quickStylesPanel(anchor: SurfaceAnchor): void {
    const theme = this.theme();
    openPanel(quickStyleGallery(theme), anchor, {
      className: "dc-gallery-surface dc-quick-style-surface",
      width: 340,
      onMount: root => {
        root.querySelectorAll<HTMLElement>(".dc-quick-style").forEach(tile => {
          tile.addEventListener("click", () => {
            const index = Number(tile.dataset["quickStyle"]);
            closeSurface();
            this.applyQuickStyle(index);
          });
        });
      }
    });
  }

  private openShapeGallery(anchor: SurfaceAnchor, onlyGroup?: string): void {
    const theme = this.theme();
    openPanel(shapeGallery(onlyGroup), anchor, {
      className: "dc-gallery-surface dc-shape-surface",
      width: 584,
      onMount: root => {
        decorateShapeTiles(root, theme);
        root.querySelectorAll<HTMLElement>(".dc-shape-tile").forEach(tile => {
          tile.addEventListener("click", () => {
            const shape = tile.dataset["shape"] as ShapeKind | undefined;
            closeSurface();
            if (shape) this.insertShape(shape);
          });
        });
      }
    });
  }

  private tablePicker(anchor: SurfaceAnchor): void {
    openPanel(tableSizePicker(), anchor, {
      className: "dc-table-surface",
      width: 224,
      onMount: root => {
        root.querySelectorAll<HTMLElement>("[data-table-size]").forEach(cell => {
          cell.addEventListener("click", () => {
            const [columns, rows] = (cell.dataset["tableSize"] ?? "3x3").split("x").map(Number);
            closeSurface();
            this.insertTable(columns, rows);
          });
        });
      }
    });
  }

  private smartArtPicker(anchor: SurfaceAnchor): void {
    openPanel(smartArtGallery(), anchor, {
      className: "dc-gallery-surface dc-smartart-surface",
      width: 330,
      onMount: root => {
        root.querySelectorAll<HTMLElement>(".dc-smartart-tile").forEach(tile => {
          tile.addEventListener("click", () => {
            const kind = tile.dataset["smartart"] ?? "process";
            closeSurface();
            this.insertSmartArt(kind);
          });
        });
      }
    });
  }

  private gradientPanel(anchor: SurfaceAnchor, target: "fill" | "background"): void {
    const html = `<div class="dc-popover__title">Gradient presets</div>
      <div class="dc-gradient-presets">${GRADIENT_PRESETS.map(
        (preset, index) =>
          `<button type="button" class="dc-gradient-preset" data-grad="${index}" title="${preset.name}">
            <span style="background:linear-gradient(${preset.angle + 90}deg, ${preset.stops
            .map(stop => stop.color)
            .join(", ")})"></span>
          </button>`
      ).join("")}</div>`;
    openPanel(html, anchor, {
      className: "dc-gradient-surface",
      width: 252,
      onMount: root => {
        root.querySelectorAll<HTMLElement>("[data-grad]").forEach(button => {
          button.addEventListener("click", () => {
            const preset = GRADIENT_PRESETS[Number(button.dataset["grad"])];
            if (!preset) return;
            closeSurface();
            this.snapshot();
            if (target === "fill") {
              this.selectedElements().forEach(element => {
                element.fill = gradientFill({ angle: preset.angle, stops: preset.stops.map(stop => ({ ...stop })) });
              });
            } else {
              this.slide().background = {
                kind: "gradient",
                gradient: { angle: preset.angle, stops: preset.stops.map(stop => ({ ...stop })) }
              };
            }
            this.renderAll();
          });
        });
      }
    });
  }

  private backgroundMenu(anchor: SurfaceAnchor): void {
    openMenu(
      [
        {
          label: "Theme Background",
          icon: "theme",
          checked: this.slide().background.kind === "theme",
          action: () => this.setBackground({ kind: "theme" })
        },
        { label: "White", icon: "circle", action: () => this.setBackground({ kind: "solid", color: "#ffffff" }) },
        { label: "Cream", icon: "circle", action: () => this.setBackground({ kind: "solid", color: "#fbf7f0" }) },
        { label: "Deep Navy", icon: "circle", action: () => this.setBackground({ kind: "solid", color: "#132437" }) },
        { label: "Charcoal", icon: "circle", action: () => this.setBackground({ kind: "solid", color: "#151a22" }) },
        { separator: true },
        { label: "Gradient Presets…", icon: "gradient", action: () => this.gradientPanel(anchor, "background") },
        { separator: true },
        { label: "Apply to All Slides", icon: "grid", action: () => this.applyBackgroundToAll() }
      ],
      anchor,
      { width: 230 }
    );
  }

  /* ================================================================ 格式操作 */

  private withText(mutator: (text: TextSpec) => void): void {
    const elements = this.selectedElements().filter(element => element.text);
    if (!elements.length) {
      toast("Select a text box, or a shape with text, first.", "warn");
      return;
    }
    this.snapshot();
    elements.forEach(element => {
      if (element.text) mutator(element.text);
    });
    this.renderAll();
  }

  private toggleTextFlag(flag: "bold" | "italic" | "underline" | "strike"): void {
    const elements = this.selectedElements().filter(element => element.text);
    if (!elements.length) {
      toast("Select a text box first.", "warn");
      return;
    }
    const next = !elements.every(element => Boolean(element.text?.[flag]));
    this.snapshot();
    elements.forEach(element => {
      if (element.text) element.text[flag] = next;
    });
    this.renderAll();
  }

  private applyFill(patch: Partial<Fill> & { kind: Fill["kind"] }): void {
    const elements = this.selectedElements();
    if (!elements.length) {
      toast("Select an object first.", "warn");
      return;
    }
    this.snapshot();
    elements.forEach(element => {
      element.fill = { ...element.fill, ...patch, gradient: patch.gradient ?? element.fill.gradient };
    });
    this.renderAll();
  }

  private applyStroke(patch: Partial<ReturnType<typeof noStroke>> & { kind: "none" | "solid" }): void {
    const elements = this.selectedElements();
    if (!elements.length) {
      toast("Select an object first.", "warn");
      return;
    }
    this.snapshot();
    elements.forEach(element => {
      element.stroke = { ...element.stroke, ...patch };
    });
    this.renderAll();
  }

  private applyShadow(patch: Partial<SlideElement["shadow"]>): void {
    const elements = this.selectedElements();
    if (!elements.length) {
      toast("Select an object first.", "warn");
      return;
    }
    this.snapshot();
    elements.forEach(element => {
      element.shadow = { ...element.shadow, ...patch };
    });
    this.renderAll();
  }

  private openFillColor(anchor: SurfaceAnchor): void {
    const current = this.firstSelected()?.fill;
    const color =
      current?.kind === "theme"
        ? this.theme().accents[(current.themeSlot ?? 0) % 6]
        : current?.color || this.theme().accents[0];
    this.pickColor(anchor, color, value => this.applyFill({ kind: "solid", color: value }));
  }

  private pickColor(anchor: SurfaceAnchor, current: string, apply: (color: string) => void): void {
    openColorPicker(anchor, current, color => {
      this.snapshot();
      apply(color);
      this.renderAll();
    });
  }

  private applyQuickStyle(index: number): void {
    const elements = this.selectedElements();
    if (!elements.length) {
      toast("Select an object first.", "warn");
      return;
    }
    const theme = this.theme();
    this.snapshot();
    elements.forEach(element => {
      if (index <= 5) {
        element.fill = { ...element.fill, kind: "theme", themeSlot: index };
        element.stroke = { ...element.stroke, kind: "none" };
        element.shadow = { ...softShadow(), enabled: true };
      } else if (index === 6) {
        element.fill = { ...element.fill, kind: "solid", color: theme.surface };
        element.stroke = { ...element.stroke, kind: "none" };
        element.shadow = { ...noShadow() };
      } else {
        element.fill = { ...element.fill, kind: "none" };
        element.stroke = { ...element.stroke, kind: "solid", color: theme.accents[1], width: 2 };
        element.shadow = { ...noShadow() };
      }
    });
    this.renderAll();
  }

  private setTheme(themeId: ThemeId): void {
    if (this.state.deck.themeId === themeId) return;
    this.snapshot();
    applyTheme(this.state.deck, themeId);
    this.renderAll();
    toast(`Theme: ${themeById(themeId).name}.`);
  }

  private applyVariant(index: number): void {
    this.snapshot();
    const variants: Array<{ theme: ThemeId; background: Slide["background"] }> = [
      { theme: "northern", background: { kind: "theme" } },
      { theme: "editorial", background: { kind: "solid", color: "#ffffff" } },
      { theme: "slate", background: { kind: "solid", color: "#151a22" } },
      { theme: "mono", background: { kind: "solid", color: "#ffffff" } }
    ];
    const variant = variants[clamp(index, 0, variants.length - 1)];
    applyTheme(this.state.deck, variant.theme);
    this.state.deck.slides.forEach(slide => {
      slide.background = variant.background;
    });
    this.renderAll();
  }

  private applyLayout(layout: LayoutId): void {
    const slide = this.slide();
    this.snapshot();
    const fresh = createSlide(layout, this.state.deck.themeId, this.state.deck.size, slide.section);
    fresh.elements.forEach(element => {
      const match = slide.elements.find(
        item => item.placeholder && item.placeholder === element.placeholder && item.text
      );
      if (match?.text && element.text) element.text.content = match.text.content;
    });
    slide.elements = fresh.elements;
    slide.layout = layout;
    this.state.selection = [];
    this.renderAll();
  }

  private resetSlideLayout(): void {
    this.applyLayout(this.slide().layout);
    toast("Slide reset to its layout.");
  }

  private reorderSelection(mode: "forward" | "backward" | "front" | "back"): void {
    const elements = this.selectedElements();
    if (!elements.length) {
      toast("Select an object first.", "warn");
      return;
    }
    this.snapshot();
    const list = this.slide().elements;
    const selected = new Set(elements.map(element => element.id));
    if (mode === "front") {
      const moving = list.filter(element => selected.has(element.id));
      for (let index = list.length - 1; index >= 0; index -= 1) if (selected.has(list[index].id)) list.splice(index, 1);
      list.push(...moving);
    } else if (mode === "back") {
      const moving = list.filter(element => selected.has(element.id));
      for (let index = list.length - 1; index >= 0; index -= 1) if (selected.has(list[index].id)) list.splice(index, 1);
      list.unshift(...moving);
    } else if (mode === "forward") {
      for (let index = list.length - 2; index >= 0; index -= 1) {
        if (selected.has(list[index].id) && !selected.has(list[index + 1].id)) {
          [list[index], list[index + 1]] = [list[index + 1], list[index]];
        }
      }
    } else {
      for (let index = 1; index < list.length; index += 1) {
        if (selected.has(list[index].id) && !selected.has(list[index - 1].id)) {
          [list[index], list[index - 1]] = [list[index - 1], list[index]];
        }
      }
    }
    this.renderAll();
  }

  private alignSelection(mode: "left" | "center" | "right" | "top" | "middle" | "bottom"): void {
    const elements = this.selectedElements();
    if (!elements.length) {
      toast("Select an object first.", "warn");
      return;
    }
    this.snapshot();
    const deck = this.state.deck;
    const bounds =
      elements.length === 1
        ? { x: 0, y: 0, w: deck.size.w, h: deck.size.h }
        : {
            x: Math.min(...elements.map(element => element.x)),
            y: Math.min(...elements.map(element => element.y)),
            w: 0,
            h: 0
          };
    if (elements.length > 1) {
      const maxX = Math.max(...elements.map(element => element.x + element.w));
      const maxY = Math.max(...elements.map(element => element.y + element.h));
      bounds.w = maxX - bounds.x;
      bounds.h = maxY - bounds.y;
    }
    elements.forEach(element => {
      if (mode === "left") element.x = bounds.x;
      else if (mode === "right") element.x = bounds.x + bounds.w - element.w;
      else if (mode === "center") element.x = bounds.x + (bounds.w - element.w) / 2;
      else if (mode === "top") element.y = bounds.y;
      else if (mode === "bottom") element.y = bounds.y + bounds.h - element.h;
      else element.y = bounds.y + (bounds.h - element.h) / 2;
    });
    this.renderAll();
  }

  private distributeSelection(axis: "horizontal" | "vertical"): void {
    const elements = this.selectedElements();
    if (elements.length < 3) {
      toast("Select at least three objects to distribute.", "warn");
      return;
    }
    this.snapshot();
    const sorted = [...elements].sort((a, b) => (axis === "horizontal" ? a.x - b.x : a.y - b.y));
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    const span = axis === "horizontal" ? last.x + last.w - first.x : last.y + last.h - first.y;
    const totalSize = sorted.reduce((sum, element) => sum + (axis === "horizontal" ? element.w : element.h), 0);
    const gap = (span - totalSize) / (sorted.length - 1);
    let cursor = axis === "horizontal" ? first.x : first.y;
    sorted.forEach(element => {
      if (axis === "horizontal") {
        element.x = Math.round(cursor);
        cursor += element.w + gap;
      } else {
        element.y = Math.round(cursor);
        cursor += element.h + gap;
      }
    });
    this.renderAll();
  }

  private rotateSelection(degrees: number | "reset"): void {
    const elements = this.selectedElements();
    if (!elements.length) {
      toast("Select an object first.", "warn");
      return;
    }
    this.snapshot();
    elements.forEach(element => {
      element.rotation = degrees === "reset" ? 0 : (element.rotation + degrees) % 360;
    });
    this.renderAll();
  }

  /* ================================================================ 插入 */

  private insertShape(shape: ShapeKind): void {
    this.snapshot();
    const deck = this.state.deck;
    const slide = this.slide();
    const width = 320;
    const height = 220;
    const offset = (slide.elements.length % 5) * 20;
    const element = createShapeElement(
      shape,
      Math.round((deck.size.w - width) / 2 + offset),
      Math.round((deck.size.h - height) / 2 + offset),
      width,
      height,
      {
        name: SHAPE_BY_ID[shape]?.name ?? "Shape"
      }
    );
    slide.elements.push(element);
    this.state.selection = [element.id];
    this.renderAll();
  }

  private insertTextBox(): void {
    this.snapshot();
    const deck = this.state.deck;
    const element = createTextElement(
      Math.round(deck.size.w * 0.25),
      Math.round(deck.size.h * 0.4),
      Math.round(deck.size.w * 0.5),
      120,
      "",
      {
        name: "Text Box",
        text: { fontSize: 28 }
      }
    );
    this.slide().elements.push(element);
    this.state.selection = [element.id];
    this.renderAll();
    this.canvas.startEditing(element, true);
  }

  private insertWordArt(): void {
    this.snapshot();
    const deck = this.state.deck;
    const element = createTextElement(
      Math.round(deck.size.w * 0.15),
      Math.round(deck.size.h * 0.38),
      Math.round(deck.size.w * 0.7),
      160,
      "Your text here",
      {
        name: "WordArt",
        text: { fontSize: 72, bold: true, color: this.theme().accents[0], align: "center", valign: "middle" }
      }
    );
    this.slide().elements.push(element);
    this.state.selection = [element.id];
    this.renderAll();
  }

  private insertDate(): void {
    this.snapshot();
    const label = new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
    const element = createTextElement(
      Math.round(this.state.deck.size.w * 0.35),
      Math.round(this.state.deck.size.h * 0.85),
      Math.round(this.state.deck.size.w * 0.3),
      48,
      label,
      {
        name: "Date",
        text: { fontSize: 18, align: "center", subdued: true }
      }
    );
    this.slide().elements.push(element);
    this.state.selection = [element.id];
    this.renderAll();
  }

  private insertTable(columns: number, rows: number): void {
    this.snapshot();
    const deck = this.state.deck;
    const width = Math.min(900, deck.size.w * 0.72);
    const height = 80 + rows * 52;
    const table = {
      columns: Array.from({ length: columns }, (_, index) => `Column ${index + 1}`),
      rows: Array.from({ length: rows }, () => Array.from({ length: columns }, () => "")),
      headerFill: "",
      headerText: "#ffffff",
      banded: true
    };
    const element = createTableElement(
      Math.round((deck.size.w - width) / 2),
      Math.round((deck.size.h - height) / 2),
      Math.round(width),
      height,
      table
    );
    this.slide().elements.push(element);
    this.state.selection = [element.id];
    this.renderAll();
  }

  private insertChart(): void {
    this.snapshot();
    const deck = this.state.deck;
    const chart: ChartSpec = {
      type: "column",
      title: "Chart title",
      categories: ["Q1", "Q2", "Q3", "Q4"],
      series: [
        { name: "Series 1", color: "", themeSlot: 1, values: [8, 12, 9, 14] },
        { name: "Series 2", color: "", themeSlot: 0, values: [5, 7, 11, 8] }
      ],
      legend: true,
      gridlines: true,
      min: 0,
      max: 16
    };
    const width = Math.min(1000, deck.size.w * 0.76);
    const height = Math.min(560, deck.size.h * 0.62);
    const element = createChartElement(
      Math.round((deck.size.w - width) / 2),
      Math.round((deck.size.h - height) / 2 + 20),
      Math.round(width),
      Math.round(height),
      chart
    );
    this.slide().elements.push(element);
    this.state.selection = [element.id];
    this.renderAll();
  }

  private insertSmartArt(kind: string): void {
    this.snapshot();
    const deck = this.state.deck;
    const slide = this.slide();
    const cx = deck.size.w / 2;
    const cy = deck.size.h / 2;
    const created: SlideElement[] = [];
    const add = (element: SlideElement) => {
      slide.elements.push(element);
      created.push(element);
    };
    if (kind === "process") {
      const width = 260;
      const height = 130;
      for (let index = 0; index < 3; index += 1) {
        const x = cx - 470 + index * 330;
        add(
          createShapeElement("roundedRect", x, cy - height / 2, width, height, {
            name: `Step ${index + 1}`,
            fill: themeFill(index),
            text: {
              content: `Step ${index + 1}`,
              fontSize: 22,
              bold: true,
              color: "#ffffff",
              align: "center",
              valign: "middle"
            }
          })
        );
        if (index < 2) {
          add(
            createShapeElement("arrowRight", x + width + 10, cy - 26, 50, 52, {
              name: "Arrow",
              fill: solidFill(this.theme().muted),
              shadow: noShadow()
            })
          );
        }
      }
    } else if (kind === "cycle") {
      const positions: Array<[number, number]> = [
        [cx - 300, cy - 190],
        [cx + 60, cy - 190],
        [cx - 120, cy + 60]
      ];
      positions.forEach(([x, y], index) => {
        add(
          createShapeElement("ellipse", x, y, 240, 130, {
            name: `Stage ${index + 1}`,
            fill: themeFill(index),
            text: {
              content: `Stage ${index + 1}`,
              fontSize: 22,
              bold: true,
              color: "#ffffff",
              align: "center",
              valign: "middle"
            }
          })
        );
      });
    } else if (kind === "pyramid") {
      const widths = [0.36, 0.52, 0.68];
      widths.forEach((ratio, index) => {
        const width = deck.size.w * ratio;
        add(
          createShapeElement("trapezoid", cx - width / 2, cy - 210 + index * 130, width, 120, {
            name: `Level ${index + 1}`,
            fill: themeFill(index),
            text: {
              content: `Level ${index + 1}`,
              fontSize: 20,
              bold: true,
              color: "#ffffff",
              align: "center",
              valign: "middle"
            }
          })
        );
      });
    } else {
      const width = 620;
      for (let index = 0; index < 3; index += 1) {
        add(
          createShapeElement("roundedRect", cx - width / 2, cy - 210 + index * 140, width, 100, {
            name: `Item ${index + 1}`,
            fill: themeFill(index),
            text: {
              content: `List item ${index + 1}`,
              fontSize: 22,
              bold: true,
              color: "#ffffff",
              align: "left",
              valign: "middle"
            }
          })
        );
      }
    }
    this.state.selection = created.map(element => element.id);
    this.renderAll();
  }

  private clearInk(): void {
    const slide = this.slide();
    if (!slide.elements.some(element => element.kind === "ink")) {
      toast("There is no ink on this slide.");
      return;
    }
    this.snapshot();
    slide.elements = slide.elements.filter(element => element.kind !== "ink");
    this.renderAll();
  }

  private setTool(tool: DrawTool): void {
    this.state.tool = tool;
    this.renderAll();
    if (tool === "pen") toast("Pen: drag on the slide to draw.");
    else if (tool === "highlighter") toast("Highlighter: drag on the slide to mark it up.");
    else if (tool === "eraser") toast("Eraser: click an ink stroke to remove it.");
  }

  /* ================================================================ 图片 */

  private requestImage(element: SlideElement | null): void {
    this.imageTarget = element;
    this.dom.imageInput.click();
  }

  private applyImageSource(src: string): void {
    const slide = this.slide();
    this.snapshot();
    let target = this.imageTarget;
    if (!target || !slide.elements.includes(target)) target = null;
    if (target) {
      target.src = src;
      this.state.selection = [target.id];
      this.imageTarget = null;
      this.renderAll();
      return;
    }
    this.imageTarget = null;
    const image = new Image();
    image.onload = () => {
      const deck = this.state.deck;
      const maxW = deck.size.w * 0.55;
      const maxH = deck.size.h * 0.55;
      const ratio = Math.min(maxW / image.width, maxH / image.height);
      const width = Math.round(image.width * ratio);
      const height = Math.round(image.height * ratio);
      const picture = createImageElement(
        Math.round((deck.size.w - width) / 2),
        Math.round((deck.size.h - height) / 2),
        width,
        height,
        src
      );
      this.slide().elements.push(picture);
      this.state.selection = [picture.id];
      this.renderAll();
    };
    image.src = src;
  }

  private dropImage(src: string, x: number, y: number): void {
    this.snapshot();
    const picture = createImageElement(Math.round(x - 240), Math.round(y - 160), 480, 320, src);
    this.slide().elements.push(picture);
    this.state.selection = [picture.id];
    this.renderAll();
  }

  /* ================================================================ 幻灯片操作 */

  private addSlide(): void {
    this.snapshot();
    const current = this.slide();
    const slide = createSlide("titleContent", this.state.deck.themeId, this.state.deck.size, current.section);
    this.state.deck.slides.splice(this.state.slideIndex + 1, 0, slide);
    this.state.slideIndex += 1;
    this.state.selection = [];
    this.state.view = "normal";
    this.renderAll();
  }

  private deleteSlide(index = this.state.slideIndex): void {
    if (this.state.deck.slides.length <= 1) {
      toast("A presentation needs at least one slide.", "warn");
      return;
    }
    this.snapshot();
    this.state.deck.slides.splice(index, 1);
    this.state.slideIndex = clamp(this.state.slideIndex, 0, this.state.deck.slides.length - 1);
    this.state.selection = [];
    this.renderAll();
  }

  private duplicateSlideNow(index = this.state.slideIndex): void {
    this.snapshot();
    duplicateSlideInDeck(this.state.deck, index);
    this.state.slideIndex = clamp(index + 1, 0, this.state.deck.slides.length - 1);
    this.state.selection = [];
    this.renderAll();
  }

  private moveSlideTo(from: number, to: number): void {
    if (from === to) return;
    this.snapshot();
    moveSlide(this.state.deck, from, to);
    this.state.slideIndex = clamp(to, 0, this.state.deck.slides.length - 1);
    this.renderAll();
  }

  private slideContextMenu(index: number, x: number, y: number): void {
    this.goToSlide(index);
    openMenu(
      [
        { label: "New Slide After", icon: "newSlide", action: () => this.addSlide() },
        { label: "Duplicate Slide", icon: "duplicate", action: () => this.duplicateSlideNow(index) },
        { label: "Delete Slide", icon: "delete", danger: true, action: () => this.deleteSlide(index) },
        { separator: true },
        {
          label: this.state.deck.slides[index]?.hidden ? "Unhide Slide" : "Hide Slide",
          icon: "hideSlide",
          action: () => this.toggleHideSlide(index)
        },
        { label: "Set Transition…", icon: "transition", action: () => this.setTab("transitions") },
        { separator: true },
        { label: "Add Section…", icon: "section", action: () => this.addSection() },
        { label: "Rename Section…", icon: "edit", action: () => this.renameSection() }
      ],
      { x, y },
      { width: 236 }
    );
  }

  private addSection(): void {
    openPrompt("Add Section", "Section name", "New Section", value => {
      const name = value.trim() || "New Section";
      this.snapshot();
      this.slide().section = name;
      this.renderAll();
      toast(`Section “${name}” added.`, "good");
    });
  }

  private renameSection(): void {
    const current = this.slide().section;
    openPrompt("Rename Section", "Section name", current, value => {
      const name = value.trim();
      if (!name) return;
      this.snapshot();
      this.state.deck.slides.forEach(slide => {
        if (slide.section === current) slide.section = name;
      });
      this.renderAll();
    });
  }

  private removeSection(): void {
    const current = this.slide();
    const slide = current;
    const index = this.state.deck.slides.indexOf(slide);
    const previous = [...this.state.deck.slides.slice(0, index)].reverse().find(item => item.section !== slide.section);
    const target = previous?.section ?? "Default Section";
    openConfirm(
      "Remove Section",
      `Move “${slide.section}” slides into “${target}”?`,
      () => {
        this.snapshot();
        this.state.deck.slides.forEach(item => {
          if (item.section === slide.section) item.section = target;
        });
        this.renderAll();
      },
      "Remove"
    );
  }

  private toggleHideSlide(index = this.state.slideIndex): void {
    this.snapshot();
    const slide = this.state.deck.slides[index];
    if (!slide) return;
    slide.hidden = !slide.hidden;
    this.renderAll();
    toast(slide.hidden ? "Slide hidden from the show." : "Slide shown again.");
  }

  /* ================================================================ 剪贴板 */

  private copy(): void {
    const elements = this.selectedElements();
    if (!elements.length) {
      toast("Select something to copy first.", "warn");
      return;
    }
    this.clipboard = elements.map(element => cloneElement(element));
    toast(`${elements.length} object${elements.length > 1 ? "s" : ""} copied.`);
  }

  private cut(): void {
    if (!this.selectedElements().length) return;
    this.copy();
    this.deleteSelection();
  }

  private paste(): void {
    if (!this.clipboard.length) {
      toast("The clipboard is empty.", "warn");
      return;
    }
    this.snapshot();
    const slide = this.slide();
    const pasted = this.clipboard.map(element => {
      const copy = cloneElement(element);
      copy.x += 28;
      copy.y += 28;
      copy.id = `paste_${Math.random().toString(36).slice(2, 9)}`;
      slide.elements.push(copy);
      return copy;
    });
    this.state.selection = pasted.map(element => element.id);
    this.renderAll();
  }

  private armPainter(): void {
    const element = this.firstSelected();
    if (!element) {
      toast("Select the object whose style you want to copy.", "warn");
      return;
    }
    this.painter = {
      fill: { ...element.fill },
      stroke: { ...element.stroke },
      shadow: { ...element.shadow },
      text: element.text ? { ...element.text } : null
    };
    toast("Format Painter armed — click another object to apply the style.");
  }

  private deleteSelection(): void {
    const elements = this.selectedElements();
    if (!elements.length) return;
    this.snapshot();
    const ids = new Set(elements.map(element => element.id));
    this.slide().elements = this.slide().elements.filter(element => !ids.has(element.id));
    this.state.selection = [];
    this.renderAll();
  }

  private duplicateSelection(): void {
    const elements = this.selectedElements();
    if (!elements.length) {
      this.duplicateSlideNow();
      return;
    }
    this.snapshot();
    const copies = elements.map(element => {
      const copy = cloneElement(element);
      copy.x += 24;
      copy.y += 24;
      this.slide().elements.push(copy);
      return copy;
    });
    this.state.selection = copies.map(element => element.id);
    this.renderAll();
  }

  /* ================================================================ 切换与动画 */

  private setTransition(transition: Slide["transition"]): void {
    this.snapshot();
    this.slide().transition = transition;
    this.renderAll();
  }

  private setTransitionDuration(duration: number): void {
    this.snapshot();
    this.slide().transitionDuration = duration;
    this.renderAll();
  }

  private applyTransitionToAll(): void {
    this.snapshot();
    const { transition, transitionDuration } = this.slide();
    this.state.deck.slides.forEach(slide => {
      slide.transition = transition;
      slide.transitionDuration = transitionDuration;
    });
    toast("Transition applied to every slide.", "good");
    this.renderAll();
  }

  private previewTransition(): void {
    const canvas = this.canvas.root.querySelector<HTMLElement>(".dc-canvas");
    if (!canvas) return;
    const transition = this.slide().transition;
    canvas.classList.remove("dc-canvas--preview");
    void canvas.offsetWidth;
    canvas.dataset["transition"] = transition;
    canvas.classList.add("dc-canvas--preview");
    window.setTimeout(() => canvas.classList.remove("dc-canvas--preview"), 900);
  }

  private applyAnimation(name: string): void {
    const elements = this.selectedElements();
    if (!elements.length) {
      toast("Select an object, then choose an animation.", "warn");
      return;
    }
    const def = ANIMATION_BY_NAME[name];
    if (!def) return;
    this.snapshot();
    elements.forEach(element => {
      const animation: AnimationSpec = {
        name: def.name,
        category: def.category,
        icon: def.icon,
        duration: element.animation?.duration ?? 0.5,
        delay: element.animation?.delay ?? 0
      };
      element.animation = animation;
    });
    this.renderAll();
    toast(`${name} added.`);
  }

  private removeAnimation(): void {
    const elements = this.selectedElements();
    if (!elements.length) return;
    this.snapshot();
    elements.forEach(element => (element.animation = undefined));
    this.renderAll();
  }

  private showAnimationPane(): void {
    const elements = this.slide().elements.filter(element => element.animation);
    const body = el("div", "dc-pane-list");
    if (!elements.length) {
      body.innerHTML = `<p class="dc-insp-note">No animations on this slide yet. Select an object and pick one from the Animations tab.</p>`;
    } else {
      body.innerHTML = elements
        .map(
          element =>
            `<div class="dc-pane-row" data-anim-el="${element.id}">
              <button type="button" class="dc-pane-row__select" data-pane-select="${element.id}">
                <span class="dc-pane-row__icon">${icon(element.animation?.icon ?? "animation", 14)}</span>
                <span>${escapeText(element.name)}</span>
                <span class="dc-pane-row__meta">${element.animation?.name} · ${element.animation?.duration.toFixed(
              1
            )}s</span>
              </button>
              <button type="button" class="dc-icon-btn" data-pane-remove="${element.id}" title="Remove">${icon(
              "close",
              12
            )}</button>
            </div>`
        )
        .join("");
    }
    const modal = openModal({ title: "Animation Pane", body, width: 520 });
    modal.querySelectorAll<HTMLElement>("[data-pane-select]").forEach(button => {
      button.addEventListener("click", () => {
        closeModal();
        this.setSelection([button.dataset["paneSelect"] ?? ""]);
      });
    });
    modal.querySelectorAll<HTMLElement>("[data-pane-remove]").forEach(button => {
      button.addEventListener("click", () => {
        const id = button.dataset["paneRemove"];
        this.snapshot();
        const element = this.slide().elements.find(item => item.id === id);
        if (element) element.animation = undefined;
        closeModal();
        this.renderAll();
      });
    });
  }

  /* ================================================================ 放映 */

  private startShow(options: { fromCurrent: boolean; presenter?: boolean; rehearse?: boolean }): void {
    if (this.currentShow) return;
    if (this.canvas.isEditing()) this.canvas.commitEditing();
    const rehearse = Boolean(options.rehearse);
    const show = new Slideshow(
      this.state.deck,
      options.fromCurrent ? this.state.slideIndex : 0,
      {
        presenter: options.presenter ?? this.showSetup.presenter,
        loop: this.showSetup.loop,
        rehearse
      },
      result => {
        this.currentShow = null;
        if (rehearse) this.showRehearsal(result);
        else toast("Show ended.");
      }
    );
    this.currentShow = show;
    show.start();
  }

  private showRehearsal(result: ShowResult): void {
    const body = el("div", "dc-rehearsal");
    const rows = result.timings
      .map(
        (seconds, index) =>
          `<tr><td>${index + 1}</td><td>${escapeText(
            slideTitle(this.state.deck.slides[index], index)
          )}</td><td>${formatDuration(seconds)}</td></tr>`
      )
      .join("");
    body.innerHTML = `<table class="dc-table"><thead><tr><th>#</th><th>Slide</th><th>Time</th></tr></thead><tbody>${rows}</tbody></table>
      <p class="dc-insp-note">Total rehearsal time: ${formatDuration(result.total)}</p>`;
    openModal({ title: "Rehearsal Timings", body, width: 520 });
  }

  private openSetupShow(): void {
    const body = el("div", "dc-setup");
    body.innerHTML = `
      <label class="dc-insp-check"><input type="checkbox" data-setup="presenter" ${
        this.showSetup.presenter ? "checked" : ""
      }/> Use Presenter View</label>
      <label class="dc-insp-check"><input type="checkbox" data-setup="loop" ${
        this.showSetup.loop ? "checked" : ""
      }/> Loop until Esc</label>
      <p class="dc-insp-note">This demo always shows every slide, in order, starting from the current slide.</p>`;
    const done = el("button", "dc-btn dc-btn--primary", "Done");
    done.type = "button";
    done.addEventListener("click", () => {
      this.showSetup.presenter = Boolean(body.querySelector<HTMLInputElement>('[data-setup="presenter"]')?.checked);
      this.showSetup.loop = Boolean(body.querySelector<HTMLInputElement>('[data-setup="loop"]')?.checked);
      closeModal();
      this.renderAll();
    });
    openModal({ title: "Set Up Slide Show", body, footer: done, width: 420 });
  }

  /* ================================================================ 审阅 */

  private newComment(): void {
    openPrompt("New Comment", "Comment", "", value => {
      const text = value.trim();
      if (!text) return;
      this.snapshot();
      addComment(this.slide(), text);
      this.renderAll();
      toast("Comment added.", "good");
    });
  }

  private showComments(): void {
    const slide = this.slide();
    const body = el("div", "dc-comments");
    body.innerHTML = slide.comments.length
      ? slide.comments
          .map(
            comment => `<article class="dc-comment">
              <header><span class="dc-comment__author">${escapeText(
                comment.author
              )}</span><span class="dc-comment__time">${escapeText(comment.time)}</span></header>
              <p>${escapeText(comment.text)}</p>
            </article>`
          )
          .join("")
      : `<p class="dc-insp-note">No comments on this slide yet.</p>`;
    const add = el("button", "dc-btn dc-btn--primary", "Add Comment");
    add.type = "button";
    add.addEventListener("click", () => {
      closeModal();
      this.newComment();
    });
    openModal({ title: `Comments — Slide ${this.state.slideIndex + 1}`, body, footer: add, width: 480 });
  }

  private showSpellcheck(): void {
    const issues: Array<{ slide: number; text: string }> = [];
    this.state.deck.slides.forEach((slide, index) => {
      slide.elements.forEach(element => {
        const content = element.text?.content;
        if (!content) return;
        const words = content.split(/\s+/).filter(Boolean);
        for (let wordIndex = 1; wordIndex < words.length; wordIndex += 1) {
          const previous = words[wordIndex - 1].replace(/[^\p{L}']/gu, "").toLowerCase();
          const current = words[wordIndex].replace(/[^\p{L}']/gu, "").toLowerCase();
          if (previous && previous === current && previous.length > 2) {
            issues.push({ slide: index, text: `Repeated word “${words[wordIndex]}”` });
          }
        }
        if (/\s{2,}/.test(content)) issues.push({ slide: index, text: "Double space" });
      });
    });
    const body = el("div", "dc-check-list");
    body.innerHTML = issues.length
      ? issues
          .slice(0, 40)
          .map(
            issue =>
              `<button type="button" class="dc-check-row" data-jump="${issue.slide}"><span>${
                issue.text
              }</span><span>Slide ${issue.slide + 1}</span></button>`
          )
          .join("")
      : `<p class="dc-insp-note">No spelling issues found.</p>`;
    const modal = openModal({ title: "Spelling", body, width: 480 });
    modal.querySelectorAll<HTMLElement>("[data-jump]").forEach(row => {
      row.addEventListener("click", () => {
        closeModal();
        this.goToSlide(Number(row.dataset["jump"]));
      });
    });
  }

  private showAccessibility(): void {
    const issues: Array<{ slide: number; text: string }> = [];
    this.state.deck.slides.forEach((slide, index) => {
      const hasTitle = slide.elements.some(element => element.placeholder === "title" && element.text?.content.trim());
      if (!hasTitle) issues.push({ slide: index, text: "Slide has no title" });
      slide.elements.forEach(element => {
        if (element.kind === "image" && element.src) issues.push({ slide: index, text: "Picture needs alt text" });
        if (element.text && element.text.fontSize < 14)
          issues.push({ slide: index, text: `Text below 14 pt (“${element.name}”)` });
      });
    });
    const body = el("div", "dc-check-list");
    body.innerHTML = issues.length
      ? issues
          .slice(0, 40)
          .map(
            issue =>
              `<button type="button" class="dc-check-row" data-jump="${issue.slide}"><span>${
                issue.text
              }</span><span>Slide ${issue.slide + 1}</span></button>`
          )
          .join("")
      : `<p class="dc-insp-note">No accessibility issues found.</p>`;
    const modal = openModal({ title: "Accessibility Checker", body, width: 520 });
    modal.querySelectorAll<HTMLElement>("[data-jump]").forEach(row => {
      row.addEventListener("click", () => {
        closeModal();
        this.goToSlide(Number(row.dataset["jump"]));
      });
    });
  }

  private showThesaurus(): void {
    const dictionary: Record<string, string[]> = {
      fast: ["quick", "rapid", "swift", "brisk"],
      bright: ["luminous", "radiant", "vivid", "brilliant"],
      cold: ["chilly", "frigid", "crisp", "frosty"],
      dark: ["dim", "shadowy", "unlit", "murky"],
      light: ["glow", "radiance", "illumination", "shine"],
      sky: ["heavens", "firmament", "atmosphere", "air"],
      camera: ["body", "rig", "gear", "kit"],
      show: ["presentation", "display", "exhibit", "performance"]
    };
    openPrompt("Thesaurus", "Word", "bright", value => {
      const key = value.trim().toLowerCase();
      const words = dictionary[key];
      const body = el("div", "dc-thesaurus");
      body.innerHTML = words
        ? `<p class="dc-thesaurus__word">${escapeText(value)}</p><ul>${words
            .map(word => `<li>${word}</li>`)
            .join("")}</ul>`
        : `<p class="dc-insp-note">No offline synonyms for “${escapeText(
            value
          )}”. Try: bright, dark, light, sky, camera, show.</p>`;
      openModal({ title: "Thesaurus", body, width: 380 });
    });
  }

  private showCompare(): void {
    const body = el("div", "dc-about");
    body.innerHTML = `<p>Comparing two versions of a deck needs file history, which this demo does not keep.</p>
      <p>Use <b>Save a Copy</b> before big edits, then open both files side by side.</p>`;
    openModal({ title: "Compare", body, width: 440 });
  }

  private showHeaderFooter(): void {
    openPrompt("Header & Footer", "Footer text", "Northern Lights · DeckCraft", value => {
      const text = value.trim();
      if (!text) return;
      this.snapshot();
      this.state.deck.slides.forEach(slide => {
        const existing = slide.elements.find(element => element.name === "Footer");
        if (existing?.text) existing.text.content = text;
        else {
          slide.elements.push(
            createTextElement(
              Math.round(this.state.deck.size.w * 0.2),
              Math.round(this.state.deck.size.h * 0.93),
              Math.round(this.state.deck.size.w * 0.6),
              32,
              text,
              { name: "Footer", text: { fontSize: 12, align: "center", subdued: true } }
            )
          );
        }
      });
      this.renderAll();
      toast("Footer applied to all slides.", "good");
    });
  }

  /* ================================================================ 设计 / 选择窗格 */

  private showDesignIdeas(): void {
    const theme = this.theme();
    const body = el("div", "dc-ideas");
    body.innerHTML = `
      <p class="dc-insp-note">Four looks generated from the current deck. Pick one to apply it to this slide.</p>
      <div class="dc-ideas__grid">
        <button type="button" class="dc-idea" data-idea="aurora"><span class="dc-idea__preview" style="background:linear-gradient(135deg,${theme.accents[0]},${theme.accents[2]},${theme.accents[1]})"></span><b>Aurora gradient</b><small>Deep gradient background</small></button>
        <button type="button" class="dc-idea" data-idea="midnight"><span class="dc-idea__preview" style="background:#151a22"></span><b>Midnight</b><small>Dark stage, bright type</small></button>
        <button type="button" class="dc-idea" data-idea="statement"><span class="dc-idea__preview" style="background:#ffffff"><i style="font-size:22px;color:${theme.text}">Aa</i></span><b>Big statement</b><small>Oversized title</small></button>
        <button type="button" class="dc-idea" data-idea="split"><span class="dc-idea__preview" style="background:#ffffff"><i class="dc-idea__split"></i></span><b>Split layout</b><small>Two balanced columns</small></button>
      </div>`;
    const modal = openModal({ title: "Design Ideas", body, width: 620 });
    modal.querySelectorAll<HTMLElement>("[data-idea]").forEach(card => {
      card.addEventListener("click", () => {
        const idea = card.dataset["idea"];
        closeModal();
        if (idea === "aurora") {
          this.snapshot();
          this.slide().background = {
            kind: "gradient",
            gradient: {
              angle: 45,
              stops: [
                { color: this.theme().accents[0], position: 0 },
                { color: this.theme().accents[2], position: 55 },
                { color: this.theme().accents[1], position: 100 }
              ]
            }
          };
          this.renderAll();
        } else if (idea === "midnight") {
          this.snapshot();
          applyTheme(this.state.deck, "slate");
          this.slide().background = { kind: "solid", color: "#151a22" };
          this.renderAll();
        } else if (idea === "statement") {
          const title = this.slide().elements.find(element => element.placeholder === "title");
          if (!title?.text) {
            toast("This slide has no title placeholder.", "warn");
            return;
          }
          this.snapshot();
          title.text.fontSize = 84;
          title.text.align = "center";
          title.text.valign = "middle";
          title.x = Math.round(this.state.deck.size.w * 0.08);
          title.y = Math.round(this.state.deck.size.h * 0.3);
          title.w = Math.round(this.state.deck.size.w * 0.84);
          title.h = Math.round(this.state.deck.size.h * 0.34);
          this.renderAll();
        } else if (idea === "split") {
          this.applyLayout("comparison");
        }
      });
    });
  }

  private showSelectionPane(): void {
    const elements = [...this.slide().elements].reverse();
    const body = el("div", "dc-pane-list");
    body.innerHTML = elements.length
      ? elements
          .map(
            element =>
              `<div class="dc-pane-row">
                <button type="button" class="dc-pane-row__select" data-pane-el="${element.id}">
                  <span class="dc-pane-row__icon">${icon(
                    element.kind === "text"
                      ? "textBox"
                      : element.kind === "image"
                      ? "picture"
                      : element.kind === "chart"
                      ? "chart"
                      : element.kind === "table"
                      ? "table"
                      : "shapes",
                    14
                  )}</span>
                  <span>${escapeText(element.name)}</span>
                </button>
                <button type="button" class="dc-icon-btn" data-pane-lock="${element.id}" title="Lock / unlock">${icon(
                element.locked ? "lock" : "edit",
                13
              )}</button>
              </div>`
          )
          .join("")
      : `<p class="dc-insp-note">This slide is empty.</p>`;
    const modal = openModal({ title: "Selection Pane", body, width: 440 });
    modal.querySelectorAll<HTMLElement>("[data-pane-el]").forEach(button => {
      button.addEventListener("click", () => {
        closeModal();
        this.setSelection([button.dataset["paneEl"] ?? ""]);
      });
    });
    modal.querySelectorAll<HTMLElement>("[data-pane-lock]").forEach(button => {
      button.addEventListener("click", () => {
        const id = button.dataset["paneLock"];
        const element = this.slide().elements.find(item => item.id === id);
        if (!element) return;
        this.snapshot();
        element.locked = !element.locked;
        closeModal();
        this.renderAll();
      });
    });
  }

  /* ================================================================ 状态栏 */

  private statusAction(action: string): void {
    switch (action) {
      case "notes":
        this.state.notesOpen = !this.state.notesOpen;
        this.renderAll();
        return;
      case "comments":
        this.showComments();
        return;
      case "viewNormal":
        this.setView("normal");
        return;
      case "viewSorter":
        this.setView("sorter");
        return;
      case "viewReading":
        this.setView("reading");
        return;
      case "present":
        this.startShow({ fromCurrent: true });
        return;
      case "zoomIn":
        this.zoomStep(1);
        return;
      case "zoomOut":
        this.zoomStep(-1);
        return;
      case "fit":
        this.setZoom("fit");
        return;
      default:
        return;
    }
  }

  /* ================================================================ 文件 */

  private newDeck(): void {
    if (this.canvas.isEditing()) this.canvas.cancelEditing();
    const slide = createSlide("titleSlide", "northern", DEFAULT_SIZE, "Introduction");
    const title = slide.elements.find(element => element.placeholder === "title");
    if (title?.text) title.text.content = "Untitled Presentation";
    this.state.deck = {
      title: "Untitled Presentation",
      themeId: "northern",
      size: { ...DEFAULT_SIZE },
      slides: [slide]
    };
    this.state.slideIndex = 0;
    this.state.selection = [];
    this.state.search = "";
    this.state.tab = "home";
    this.state.view = "normal";
    this.state.inspectorOpen = false;
    this.history = [];
    this.future = [];
    this.renderAll();
    toast("New presentation created.");
  }

  private restoreDemo(): void {
    if (this.canvas.isEditing()) this.canvas.cancelEditing();
    this.state.deck = createDemoDeck("northern");
    this.state.slideIndex = 3;
    this.state.selection = [];
    this.state.search = "";
    this.state.view = "normal";
    this.state.tab = "home";
    this.history = [];
    this.future = [];
    this.renderAll();
    toast("Demo deck restored.", "good");
  }

  private openFile(): void {
    this.dom.fileInput.click();
  }

  private saveFile(): void {
    const blob = new Blob([serializeDeck(this.state.deck)], { type: "application/json" });
    downloadBlob(blob, `${safeFileName(this.state.deck.title)}.deckcraft`);
    toast("Presentation saved.", "good");
  }

  private exportCurrentPng(): void {
    const canvas = renderSlideOffscreen(
      this.slide(),
      this.state.deck,
      this.state.deck.size.w * 2,
      this.state.deck.size.h * 2,
      "export"
    );
    canvas.toBlob(blob => {
      if (blob) downloadBlob(blob, `${safeFileName(this.state.deck.title)}-slide-${this.state.slideIndex + 1}.png`);
    }, "image/png");
    toast("PNG exported.");
  }

  private exportAllPng(): void {
    this.state.deck.slides.forEach((slide, index) => {
      window.setTimeout(() => {
        const canvas = renderSlideOffscreen(
          slide,
          this.state.deck,
          this.state.deck.size.w * 2,
          this.state.deck.size.h * 2,
          "export"
        );
        canvas.toBlob(blob => {
          if (blob) downloadBlob(blob, `${safeFileName(this.state.deck.title)}-slide-${index + 1}.png`);
        }, "image/png");
      }, index * 350);
    });
    toast(`Exporting ${this.state.deck.slides.length} slides…`);
  }

  private printDeck(): void {
    const images = this.state.deck.slides.map(slide =>
      renderSlideOffscreen(
        slide,
        this.state.deck,
        this.state.deck.size.w * 2,
        this.state.deck.size.h * 2,
        "export"
      ).toDataURL("image/png")
    );
    const win = window.open("", "_blank");
    if (!win) {
      toast("The print window was blocked by the browser.", "warn");
      return;
    }
    win.document.write(`<!doctype html><html><head><title>${escapeText(this.state.deck.title)}</title>
      <style>@page{size:13.333in 7.5in;margin:0}body{margin:0}img{display:block;width:100%;height:auto;page-break-after:always}img:last-child{page-break-after:auto}</style>
      </head><body>${images.map(source => `<img src="${source}" alt="" />`).join("")}</body></html>`);
    win.document.close();
    win.focus();
    window.setTimeout(() => win.print(), 450);
  }

  private exportOutline(): void {
    const text = outlineText(this.state.deck);
    downloadBlob(new Blob([text], { type: "text/plain" }), `${safeFileName(this.state.deck.title)}-outline.txt`);
    toast("Outline exported.");
  }

  private share(): void {
    const url = window.location.href;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(url)
        .then(() => toast("Link copied to the clipboard.", "good"))
        .catch(() => toast("Could not copy the link.", "warn"));
    } else {
      toast("Copy the address bar to share this deck.");
    }
  }

  private showAbout(): void {
    const body = el("div", "dc-about");
    body.innerHTML = `<p class="dc-about__title">${APP_TITLE}</p>
      <p>Fast, dynamic slide presentations — a DeckCraft-style demo built with <b>LiteGUI</b>, no framework, pure TypeScript and Canvas.</p>
      <ul>
        <li>Slide masters are not modelled; 11 layouts stand in for them.</li>
        <li>${this.state.deck.slides.length} slides in the current deck, 37 preset shapes and 8 themes.</li>
        <li>Press <b>F5</b> to present, <b>Shift+F5</b> to start from this slide.</li>
      </ul>
      <p class="dc-insp-note">Files are saved as .deckcraft JSON; PNG and print-to-PDF export are supported.</p>`;
    openModal({ title: "About DeckCraft", body, width: 460 });
  }

  /* ================================================================ 尺寸 / 主题 */

  private changeSlideSize(width: number, height: number): void {
    if (width === this.state.deck.size.w && height === this.state.deck.size.h) return;
    this.snapshot();
    setDeckSize(this.state.deck, width, height);
    this.state.selection = [];
    this.renderAll();
  }

  private setBackground(background: Slide["background"]): void {
    this.snapshot();
    this.slide().background = background;
    this.renderAll();
  }

  private applyBackgroundToAll(): void {
    this.snapshot();
    const background = this.slide().background;
    this.state.deck.slides.forEach(slide => (slide.background = background));
    this.renderAll();
  }

  private focusNavSearch(): void {
    const input = this.dom.nav.querySelector<HTMLInputElement>(".dc-nav-search__input");
    input?.focus();
    input?.select();
  }

  private setHyperlink(): void {
    toast("Hyperlinks are not part of this demo — the deck is a static showcase.");
  }

  /* ================================================================ 键盘 */

  private onKeyDown = (event: KeyboardEvent): void => {
    const target = event.target as HTMLElement | null;
    const typing = Boolean(target?.closest("input, textarea, [contenteditable='true']"));
    const meta = event.ctrlKey || event.metaKey;

    if (this.currentShow) return;

    if (meta && event.key.toLowerCase() === "s") {
      event.preventDefault();
      this.saveFile();
      return;
    }
    if (meta && event.key.toLowerCase() === "o") {
      event.preventDefault();
      this.openFile();
      return;
    }
    if (meta && event.key.toLowerCase() === "n") {
      event.preventDefault();
      this.newDeck();
      return;
    }
    if (typing) return;

    if (event.key === "F5") {
      event.preventDefault();
      this.startShow({ fromCurrent: event.shiftKey });
      return;
    }
    if (meta && event.key.toLowerCase() === "z") {
      event.preventDefault();
      if (event.shiftKey) this.redo();
      else this.undo();
      return;
    }
    if (meta && event.key.toLowerCase() === "y") {
      event.preventDefault();
      this.redo();
      return;
    }
    if (meta && event.key.toLowerCase() === "a") {
      event.preventDefault();
      this.state.selection = this.slide().elements.map(element => element.id);
      this.renderAll();
      return;
    }
    if (meta && event.key.toLowerCase() === "c") {
      event.preventDefault();
      this.copy();
      return;
    }
    if (meta && event.key.toLowerCase() === "x") {
      event.preventDefault();
      this.cut();
      return;
    }
    if (meta && event.key.toLowerCase() === "v") {
      event.preventDefault();
      this.paste();
      return;
    }
    if (meta && event.key.toLowerCase() === "d") {
      event.preventDefault();
      this.duplicateSelection();
      return;
    }
    if (event.key === "Delete" || event.key === "Backspace") {
      if (this.state.selection.length) {
        event.preventDefault();
        this.deleteSelection();
      }
      return;
    }
    if (event.key === "Escape") {
      if (this.state.view === "reading") this.setView("normal");
      else if (this.state.tool !== "select") this.setTool("select");
      else if (isSurfaceOpen()) closeSurface();
      return;
    }
    if (event.key === "PageDown") {
      event.preventDefault();
      this.goToSlide(this.state.slideIndex + 1);
      return;
    }
    if (event.key === "PageUp") {
      event.preventDefault();
      this.goToSlide(this.state.slideIndex - 1);
      return;
    }
    if (event.key === "Home") {
      event.preventDefault();
      this.goToSlide(0);
      return;
    }
    if (event.key === "End") {
      event.preventDefault();
      this.goToSlide(this.state.deck.slides.length - 1);
      return;
    }
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key) && this.state.selection.length) {
      event.preventDefault();
      const step = event.shiftKey ? 10 : 1;
      const dx = event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0;
      const dy = event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0;
      this.snapshot();
      this.selectedElements().forEach(element => {
        element.x += dx;
        element.y += dy;
      });
      this.canvas.render();
      return;
    }
    if (!meta && (event.key === "b" || event.key === "i" || event.key === "u")) {
      if (!this.state.selection.length) return;
      event.preventDefault();
      if (event.key === "b") this.toggleTextFlag("bold");
      else if (event.key === "i") this.toggleTextFlag("italic");
      else this.toggleTextFlag("underline");
    }
  };
}

/* ================================================================== 辅助 */

function topbarIcon(name: string, title: string, action: string): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "dc-top-btn";
  button.title = title;
  button.dataset["top"] = action;
  button.innerHTML = icon(name, 16);
  return button;
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 3000);
}

function safeFileName(title: string): string {
  const cleaned = title
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned || "presentation";
}

function escapeText(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(total / 60);
  return `${minutes}:${String(total % 60).padStart(2, "0")}`;
}

declare global {
  interface Window {
    deckcraft?: { state: EditorState };
  }
}

new DeckCraftApp();
