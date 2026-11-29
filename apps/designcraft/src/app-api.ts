import type { Composition, Document, Frame, Page, Paragraph, ParagraphStyle, PreflightIssue } from "./types";

export type Tool =
  | "select"
  | "directSelect"
  | "pen"
  | "type"
  | "line"
  | "rectFrame"
  | "ellipseFrame"
  | "rectangle"
  | "ellipse"
  | "imageTool"
  | "gradient"
  | "eyedropper"
  | "hand"
  | "zoom";

export type DockTab = "properties" | "pages" | "layers" | "styles" | "swatches";
export type StylesTab = "paragraph" | "character" | "object";
export type FillTarget = "fill" | "stroke" | "text";
export type ExportPreset = "pdf" | "x4" | "a2b" | "png" | "html" | "text" | "package";
export type ExportPages = "all" | "spread";

export interface Snapshot {
  doc: string;
  activeId: string | null;
  selection: string[];
  activePageId: string;
}

export interface ObjectStyle {
  id: string;
  name: string;
  fillId: string | null;
  strokeId: string | null;
  strokeWeight: number;
}

export interface ExportState {
  preset: ExportPreset;
  filename: string;
  pages: ExportPages;
  bleed: boolean;
  marks: boolean;
  dpi: number;
  progress: number;
  status: string;
  exporting: boolean;
}

export interface CompositionLike {
  frames: Composition;
  flows: Array<{ storyId: string; frameIds: string[]; lineCount: number; wordCount: number; overset: boolean }>;
  issues: PreflightIssue[];
  stats: { characters: number; paragraphs: number; lines: number };
}

/**
 * Everything the panel and dialog renderers may read or ask the editor to do.
 * The editor class implements this; keeping the surface explicit avoids a
 * circular import between main.ts, panels.ts and dialogs.ts.
 */
export interface AppApi {
  doc: Document;
  layout: CompositionLike;
  selection: string[];
  activeId: string | null;
  activePageId: string;
  dockTab: DockTab;
  stylesTab: StylesTab;
  fillTarget: FillTarget;
  fillSwatchId: string | null;
  strokeSwatchId: string | null;
  showBaseline: boolean;
  showGuides: boolean;
  showMargins: boolean;
  showBleed: boolean;
  docVersion: number;
  objectStyles: ObjectStyle[];
  exportState: ExportState;

  spread(): Page[];
  activePage(): Page | null;
  activeFrame(): Frame | null;
  activeFrames(): Frame[];
  selectedStyle(): ParagraphStyle | null;
  styleOfFrame(frame: Frame | null): ParagraphStyle | null;

  renderAll(): void;
  renderDock(): void;
  renderCanvas(): void;
  reflow(): void;
  pushHistory(): void;
  toast(message: string): void;

  selectFrame(id: string | null, additive?: boolean): void;
  selectFrames(ids: string[]): void;
  gotoPage(pageId: string): void;
  gotoSpread(delta: number): void;

  applyParagraphStyle(styleId: string): void;
  applyCharacterStyle(styleId: string): void;
  applyObjectStyle(styleId: string): void;
  applySwatch(swatchId: string): void;
  setFillTarget(target: FillTarget): void;
  updateStyleField(prop: string, value: string | number | boolean): void;
  updateStylePatch(patch: Partial<ParagraphStyle>): void;
  updateFrameProp(prop: string, value: string | number | boolean): void;
  updateFramePatch(patch: Partial<Frame>): void;
  updateWrapProp(prop: string, value: string | number | boolean): void;
  updateDocumentField(field: string, value: string | number | boolean): void;

  toggleLayer(id: string, key: "visible" | "locked" | "print"): void;
  setActiveLayer(id: string): void;
  addLayer(): void;

  addPage(): void;
  deleteActivePage(): void;
  applyParentPage(parentId: string): void;
  toggleFacing(): void;

  duplicateSelected(): void;
  deleteSelected(): void;
  lockSelection(locked: boolean): void;
  bringToFront(): void;
  sendToBack(): void;
  alignSelection(align: string): void;
  fillWithPlaceholder(): void;

  openStoryEditor(): void;
  openStyleEditor(styleId?: string): void;
  openFrameOptions(): void;
  openPreflight(): void;
  openAgent(): void;
  openSwatchEditor(): void;
  openShortcuts(): void;

  updateStoryParagraphs(frameId: string, paragraphs: Paragraph[]): void;
  addParagraphStyle(patch: Partial<ParagraphStyle>): void;
  addCharacterStyle(name: string, baseId: string): void;
  addObjectStyle(name: string, baseId: string): void;
  addSwatch(name: string, cmyk: { c: number; m: number; y: number; k: number }, spot: boolean): void;
  runAgentCommand(input: string): Promise<unknown>;
  agentCommandList(): string[];
  pageThumb(page: Page): string;
  selectionFrameName(): string;
}
