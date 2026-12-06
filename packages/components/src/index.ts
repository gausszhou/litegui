import { LiteGUI } from "./litegui";
import { Inspector } from "./components/Inspector";
import { Tree } from "./components/Tree";

// Inspector/Tree 通过 LiteGUI 命名空间取 sizeToCSS、trigger、Dragger 等静态成员，
// 因此在这里挂载，而不是在 litegui.ts 里 import 组件（那会形成循环依赖，
// 在 ESM chunk 中触发 “Cannot access before initialization”）。
// @deprecated Inspector 计划在 2.0 移除，迁移见 docs/design/inspector-removal.md
LiteGUI.Inspector = Inspector;
LiteGUI.Tree = Tree;

export { LiteGUI };

// 命名导出便于 `import LiteGUI, { Table } from "@gausszhou/litegui-components"`；
// 按组件子路径（`@gausszhou/litegui-components/table`）仍然可用，适合只要单个组件的场景。
export { Area } from "./components/Area";
export { LiteBox } from "./components/Box";
export { Container } from "./components/Container";
export type { ContainerOptions, ContainerTheme } from "./components/Container";
export { Button } from "./components/Button";
export type { ButtonOptions } from "./components/Button";
export { Checkbox } from "./components/Checkbox";
export { ComplexList } from "./components/ComplexList";
export { Console } from "./components/Console";
export { ContextMenu } from "./components/ContextMenu";
export { Dialog } from "./components/Dialog";
export { Dragger } from "./components/Dragger";
/** @deprecated 自 1.2 起废弃、计划在 2.0 移除，请改用 {@link PropertyPanel}。 */
export { Inspector } from "./components/Inspector";
export { LineEditor } from "./components/LineEditor";
export { List } from "./components/List";
export { Menu } from "./components/Menu";
export { Outliner } from "./components/Outliner";
export type { OutlinerContextInfo, OutlinerNode, OutlinerOptions, OutlinerToggle } from "./components/Outliner";
export { Panel } from "./components/Panel";
export { SearchBox } from "./components/SearchBox";
export { Slider } from "./components/Slider";
export { Split } from "./components/Split";
export { Table } from "./components/Table";
export type { TableColumn, TableColumnOption, TableOptions } from "./components/Table";
export { Tabs } from "./components/Tabs";
export { HeaderBar } from "./components/HeaderBar";
export type { HeaderBarContent, HeaderBarOptions } from "./components/HeaderBar";
export { ImageEditor } from "./components/ImageEditor";
export type { ImageEditorOptions } from "./components/ImageEditor";
export { CanvasViewport } from "./components/CanvasViewport";
export type {
  CanvasViewportBackground,
  CanvasViewportOptions,
  CanvasViewportPoint,
  CanvasViewportSize,
  CanvasViewportState,
  CanvasViewportZoomOptions
} from "./components/CanvasViewport";
export {
  CurveEditor,
  IDENTITY_POINTS,
  LINEAR_BEZIER,
  bezierEasing,
  normalizeBezier,
  normalizePoints,
  sampleToneCurve
} from "./components/CurveEditor";
export type {
  BezierCurve,
  CurveEditorOptions,
  CurveEditorState,
  CurveMode,
  CurvePoint
} from "./components/CurveEditor";
export { TrackTimeline, formatTimecode } from "./components/TrackTimeline";
export type {
  ClipDragPayload,
  TrackTimelineClip,
  TrackTimelineOptions,
  TrackTimelineTrack
} from "./components/TrackTimeline";
export { Ruler, formatRulerValue } from "./components/Ruler";
export { ScopeView } from "./components/ScopeView";
export type { ScopeViewMode, ScopeViewOptions, ScopeViewSource } from "./components/ScopeView";
export type {
  RulerOptions,
  RulerOrientation,
  RulerRange,
  RulerSeekPayload,
  RulerUnit
} from "./components/Ruler";
export { CommandPalette } from "./components/CommandPalette";
export type { CommandPaletteItem, CommandPaletteOptions } from "./components/CommandPalette";
export { MenuBar } from "./components/MenuBar";
export type { MenuBarMenu, MenuBarOptions } from "./components/MenuBar";
export { DockPanel } from "./components/DockPanel";
export type { DockPanelOptions, DockPanelTab, DockSide } from "./components/DockPanel";
export { RibbonButton, RibbonGallery, RibbonGroup } from "./components/RibbonGroup";
export type {
  RibbonButtonOptions,
  RibbonButtonSize,
  RibbonGalleryItem,
  RibbonGalleryOptions,
  RibbonGroupItem,
  RibbonGroupOptions
} from "./components/RibbonGroup";
export { MediaGrid } from "./components/MediaGrid";
export type { MediaGridContextMenuPayload, MediaGridItem, MediaGridOptions } from "./components/MediaGrid";
export { ThumbnailStrip } from "./components/ThumbnailStrip";
export type {
  ThumbnailStripContextMenuPayload,
  ThumbnailStripItem,
  ThumbnailStripOptions
} from "./components/ThumbnailStrip";
export { NodeGraph, screenToWorld, worldToScreen, zoomAtPoint } from "./components/NodeGraph";
export type {
  NodeGraphContextMenuPayload,
  NodeGraphLink,
  NodeGraphNode,
  NodeGraphOptions,
  NodeGraphPort
} from "./components/NodeGraph";
// @deprecated NodeEditor 计划在 2.0 移除，迁移到 NodeGraph（docs/design/node-editor-removal.md）
export { NodeEditor } from "./components/NodeEditor";
export type { NodeEditorLink, NodeEditorNode, NodeEditorOptions, NodePort } from "./components/NodeEditor";
export { StatusBar } from "./components/StatusBar";
export type { StatusBarOptions } from "./components/StatusBar";
export { TextEditor } from "./components/TextEditor";
export type { TextEditorOptions, TextEditorTab } from "./components/TextEditor";
export { Timeline } from "./components/Timeline";
export type { TimelineOptions } from "./components/Timeline";
export { Toolbar } from "./components/Toolbar";
export type { ToolbarOptions, ToolbarTool } from "./components/Toolbar";
export { Tree } from "./components/Tree";

export { icon, iconMarkup, createIcon, registerIcons, unregisterIcon, hasIcon, listIcons, baseIcons } from "./components/Icons";
export type { IconOptions } from "./components/Icons";

export { ToastHost, toast, getToastHost, configureToast, dismissToast, dismissAllToasts } from "./components/Toast";
export type { ToastTone, ToastOptions, ToastHandle, ToastHostOptions } from "./components/Toast";

export { Popover } from "./components/Popover";
export type { PopoverAnchor, PopoverOptions, PopoverPlacement, PopoverPoint } from "./components/Popover";

export { PopupMenu, openPopupMenu } from "./components/PopupMenu";
export type { PopupMenuItem, PopupMenuOptions } from "./components/PopupMenu";

export { Modal, openModal, closeTopModal, closeAllModals, confirm, prompt } from "./components/Modal";
export type { ModalActionOptions, ModalActionTone, ModalOptions, ConfirmOptions, PromptOptions } from "./components/Modal";

export { NumberField } from "./components/NumberField";
export type { NumberFieldChangeMeta, NumberFieldOptions } from "./components/NumberField";

export { SliderRow } from "./components/SliderRow";

export { ColorPicker, SwatchGrid, openColorPicker, normalizeHex } from "./components/ColorPicker";
export type { ColorPaletteSection, ColorPickerOptions, ColorSwatch, SwatchGridOptions } from "./components/ColorPicker";

export { PropertyPanel } from "./components/PropertyPanel";
export type {
  PropertyFieldContext,
  PropertyFieldSchema,
  PropertyFieldType,
  PropertyPanelOptions,
  PropertySectionAction,
  PropertySectionSchema,
  PropertySelectOption,
  PropertyValueChange
} from "./components/PropertyPanel";
export type { SliderRowOptions } from "./components/SliderRow";

export { HistoryStore } from "@gausszhou/litegui-core";
export type { HistoryEntry, HistoryStoreOptions } from "@gausszhou/litegui-core";

export { Viewport } from "./components/Viewport";
export type {
  ViewportEditElement,
  ViewportObject,
  ViewportOptions,
  ViewportShading,
  ViewportTransform,
  ViewportVec3
} from "./components/Viewport";

export default LiteGUI;
