import { EventMitter } from "@gausszhou/litegui-core";
import { CanvasViewport } from "./CanvasViewport";

export interface ImageEditorOptions {
  id?: string;
  className?: string;
  title?: string;
  subtitle?: string;
  src?: string;
  /** Show a checkerboard pattern behind the image (transparency). */
  checkerboard?: boolean;
  zoom?: number;
  minZoom?: number;
  maxZoom?: number;
  /** Automatically fit the image when it loads. */
  autoFit?: boolean;
  emptyText?: string;
}

/**
 * ImageEditor — image canvas with pan, wheel zoom, fit / 1:1 controls.
 * Shared by UV Editing (UV grid) and Rendering (Render Result).
 *
 * 视图数学（平移、以光标为锚点缩放、自适应、贴合尺寸）由 `CanvasViewport` 提供，
 * 这里只保留标题栏、缩放按钮与图片加载状态。
 *
 * BEM:
 *   .lg-image-editor
 *   .lg-image-editor__header | __title | __subtitle | __spacer | __zoom
 *   .lg-image-editor__btn | __viewport (CanvasViewport 根) | __image | __empty
 */
export class ImageEditor extends EventMitter {
  public root: HTMLElement;
  public header: HTMLElement;
  public titleElement: HTMLElement;
  public subtitleElement: HTMLElement;
  public zoomElement: HTMLElement;
  /** 视图原语；`stage` / 平移缩放全部交给它 */
  public viewport: CanvasViewport;
  public image: HTMLImageElement;
  public empty: HTMLElement;

  public minZoom: number;
  public maxZoom: number;

  private autoFit: boolean;
  private naturalWidth = 0;
  private naturalHeight = 0;

  constructor(options: ImageEditorOptions = {}) {
    super();
    this.minZoom = options.minZoom ?? 0.1;
    this.maxZoom = options.maxZoom ?? 8;
    this.autoFit = options.autoFit !== false;

    this.root = document.createElement("div");
    this.root.className = ["lg-image-editor", options.className || ""].filter(Boolean).join(" ");
    if (options.id) this.root.id = options.id;
    if (options.checkerboard) this.root.classList.add("lg-image-editor--checkerboard");

    this.header = document.createElement("div");
    this.header.className = "lg-image-editor__header";
    this.titleElement = document.createElement("span");
    this.titleElement.className = "lg-image-editor__title";
    this.subtitleElement = document.createElement("span");
    this.subtitleElement.className = "lg-image-editor__subtitle";
    this.header.append(this.titleElement, this.subtitleElement);
    const spacer = document.createElement("span");
    spacer.className = "lg-image-editor__spacer";
    this.header.appendChild(spacer);

    this.header.appendChild(this.createButton("−", "Zoom Out", () => this.setZoom(this.getZoom() / 1.25, true)));
    this.zoomElement = document.createElement("span");
    this.zoomElement.className = "lg-image-editor__zoom";
    this.header.appendChild(this.zoomElement);
    this.header.appendChild(this.createButton("+", "Zoom In", () => this.setZoom(this.getZoom() * 1.25, true)));
    this.header.appendChild(this.createButton("Fit", "Fit Image", () => this.fit(true)));
    this.header.appendChild(this.createButton("1:1", "Zoom 1:1", () => this.resetView(true)));
    this.root.appendChild(this.header);

    this.image = document.createElement("img");
    this.image.className = "lg-image-editor__image";
    this.image.draggable = false;
    this.image.alt = options.title || "Image";

    this.empty = document.createElement("div");
    this.empty.className = "lg-image-editor__empty";
    this.empty.textContent = options.emptyText || "No image";

    this.viewport = new CanvasViewport({
      className: "lg-image-editor__viewport",
      background: "plain",
      zoom: options.zoom ?? 1,
      minZoom: this.minZoom,
      maxZoom: this.maxZoom,
      initialView: "actual",
      fitPadding: 0,
      label: options.title || "Image",
      content: this.image
    });
    this.viewport.addOverlay(this.empty);
    this.root.appendChild(this.viewport.root);

    this.viewport.on("view", () => {
      this.updateZoomLabel();
      this.updateSubtitle();
    });

    this.setTitle(options.title || "Image", options.subtitle || "");
    this.bindImageEvents();
    if (options.src) this.setSource(options.src);
    this.updateZoomLabel();
  }

  /** 缩放舞台（内容坐标系），随 `viewport` 一同变化 */
  get stage(): HTMLElement {
    return this.viewport.stage;
  }

  get zoom(): number {
    return this.viewport.getZoom();
  }

  private createButton(label: string, title: string, onClick: () => void) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "lg-image-editor__btn";
    button.textContent = label;
    button.title = title;
    button.setAttribute("aria-label", title);
    button.addEventListener("click", onClick);
    return button;
  }

  private bindImageEvents() {
    this.image.addEventListener("load", () => {
      this.naturalWidth = this.image.naturalWidth || this.image.width;
      this.naturalHeight = this.image.naturalHeight || this.image.height;
      this.image.classList.add("lg-image-editor__image--loaded");
      this.empty.style.display = "none";
      this.viewport.setContentSize(this.naturalWidth, this.naturalHeight, false);
      if (this.autoFit) this.viewport.fit(false);
      this.updateZoomLabel();
      this.updateSubtitle();
    });
    this.image.addEventListener("error", () => {
      this.image.classList.remove("lg-image-editor__image--loaded");
      this.empty.style.display = "";
    });
  }

  setTitle(title: string, subtitle?: string) {
    this.titleElement.textContent = title;
    this.image.alt = title;
    this.viewport.root.setAttribute("aria-label", title);
    if (subtitle !== undefined) {
      this.subtitleElement.textContent = subtitle;
    } else {
      this.updateSubtitle();
    }
    return this;
  }

  private updateSubtitle() {
    if (this.naturalWidth && this.naturalHeight) {
      this.subtitleElement.textContent = `${this.naturalWidth} × ${this.naturalHeight} · ${Math.round(this.zoom * 100)}%`;
    }
  }

  setSource(src: string) {
    this.autoFit = true;
    this.image.classList.remove("lg-image-editor__image--loaded");
    this.empty.style.display = "";
    this.image.src = src;
    this.viewport.setPan({ x: 0, y: 0 }, false);
    this.emit("source", src);
    return this;
  }

  getSource() {
    return this.image.getAttribute("src") || "";
  }

  setZoom(value: number, emit = false) {
    this.viewport.setZoom(value, { emit: false });
    this.updateZoomLabel();
    this.updateSubtitle();
    if (emit) this.emit("zoom", this.getZoom());
    return this;
  }

  getZoom() {
    return this.viewport.getZoom();
  }

  fit(emit = false) {
    this.viewport.fit(false);
    this.updateZoomLabel();
    this.updateSubtitle();
    if (emit) this.emit("zoom", this.getZoom());
    return this;
  }

  resetView(emit = false) {
    this.viewport.reset(false);
    this.updateZoomLabel();
    this.updateSubtitle();
    if (emit) this.emit("zoom", this.getZoom());
    return this;
  }

  private updateZoomLabel() {
    this.zoomElement.textContent = `${Math.round(this.zoom * 100)}%`;
  }

  appendTo(parent: HTMLElement) {
    parent.appendChild(this.root);
    this.viewport.setViewportSize(this.viewport.root.clientWidth, this.viewport.root.clientHeight);
    return this;
  }
}

export default ImageEditor;
