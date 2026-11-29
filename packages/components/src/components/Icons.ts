/**
 * Icons — 共享 SVG 图标注册表。
 *
 * 18 个 demo 应用里有 17 份各自的 `icons.ts`（约 2k 行），同名图标（plus/close/check…）
 * 被重复绘制了 9–16 次。这里提供一套 24×24、1.6px 描边的基础图标，并允许应用按名称覆盖：
 *
 * ```ts
 * import { icon, registerIcons } from "@gausszhou/litegui-components/icons";
 *
 * registerIcons({ cube: '<path d="M12 2l9 5v10l-9 5-9-5V7z"/>' });
 * button.innerHTML = icon("cube", { size: 18 });   // 返回 SVG 字符串
 * host.appendChild(createIcon("plus", { title: "添加" }));
 * ```
 *
 * 图标以 `currentColor` 绘制，颜色跟随所在元素；需要品牌图标时注册覆盖即可。
 */

export interface IconOptions {
  /** 边长，数字按 px 处理，默认 16 */
  size?: number | string;
  /** 附加 class（挂在 `<svg>` 上） */
  className?: string;
  /** 无障碍标题；提供时设置 `role="img"` 与 `<title>` */
  title?: string;
  /** 描边宽度，默认 1.6 */
  strokeWidth?: number;
  /** 默认 `0 0 24 24` */
  viewBox?: string;
}

const DEFAULT_VIEW_BOX = "0 0 24 24";
const DEFAULT_STROKE = 1.6;

/** 基础图标集：均为 24×24 坐标、`fill="none"` + `currentColor` 描边。 */
const BASE_ICONS: Record<string, string> = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M4.5 12.5l5 5 10-10"/>',
  search: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5.5 5.5"/>',
  settings:
    '<circle cx="12" cy="12" r="3.2"/><path d="M12 3.2v2.4M12 18.4v2.4M3.2 12h2.4M18.4 12h2.4M6.2 6.2l1.7 1.7M16.1 16.1l1.7 1.7M17.8 6.2l-1.7 1.7M7.9 16.1l-1.7 1.7"/>',
  more: '<circle cx="5.5" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="18.5" cy="12" r="1.4" fill="currentColor" stroke="none"/>',
  undo: '<path d="M9 5L4 10l5 5"/><path d="M4 10h9a6 6 0 016 6v1"/>',
  redo: '<path d="M15 5l5 5-5 5"/><path d="M20 10h-9a6 6 0 00-6 6v1"/>',
  eye: '<path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  "eye-off":
    '<path d="M4 4l16 16"/><path d="M9.5 6.3A9.6 9.6 0 0112 6c6 0 9.5 6 9.5 6a17 17 0 01-3 3.6M6.3 8.2A16.7 16.7 0 002.5 12S6 18 12 18a9.6 9.6 0 003.3-.6"/><path d="M9.7 9.9a3 3 0 004.3 4.2"/>',
  lock: '<rect x="5.5" y="10.5" width="13" height="9.5" rx="1.6"/><path d="M8.5 10.5V8a3.5 3.5 0 017 0v2.5"/>',
  unlock: '<rect x="5.5" y="10.5" width="13" height="9.5" rx="1.6"/><path d="M8.5 10.5V8a3.5 3.5 0 016.7-1.4"/>',
  trash:
    '<path d="M4.5 7h15"/><path d="M9.5 7V4.8h5V7"/><path d="M6.5 7l.8 13h9.4l.8-13"/><path d="M10.5 10.5v6M13.5 10.5v6"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="1.6"/><path d="M15 9V5.5A1.5 1.5 0 0013.5 4H5.5A1.5 1.5 0 004 5.5v8A1.5 1.5 0 005.5 15H9"/>',
  save: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4"/><path d="M8 20v-6h8v6"/>',
  download: '<path d="M12 3.5v11"/><path d="M7.5 10.5L12 15l4.5-4.5"/><path d="M4.5 20h15"/>',
  upload: '<path d="M12 15V4"/><path d="M7.5 8.5L12 4l4.5 4.5"/><path d="M4.5 20h15"/>',
  play: '<path d="M8 5.2l11 6.8-11 6.8z" fill="currentColor" stroke="none"/>',
  pause: '<rect x="7" y="5" width="3.4" height="14" rx="1" fill="currentColor" stroke="none"/><rect x="13.6" y="5" width="3.4" height="14" rx="1" fill="currentColor" stroke="none"/>',
  stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="1.6" fill="currentColor" stroke="none"/>',
  "skip-back": '<path d="M17 6.5l-8 5.5 8 5.5z" fill="currentColor" stroke="none"/><path d="M7 5.5v13"/>',
  "skip-forward": '<path d="M7 6.5l8 5.5-8 5.5z" fill="currentColor" stroke="none"/><path d="M17 5.5v13"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5"/><circle cx="12" cy="8" r="1" fill="currentColor" stroke="none"/>',
  warning: '<path d="M12 4l8.5 15h-17z"/><path d="M12 10v4"/><circle cx="12" cy="17" r="1" fill="currentColor" stroke="none"/>',
  error: '<circle cx="12" cy="12" r="8.5"/><path d="M9 9l6 6M15 9l-6 6"/>',
  success: '<circle cx="12" cy="12" r="8.5"/><path d="M8 12.5l2.8 2.8L16.5 9"/>',
  "chevron-down": '<path d="M6 9.5l6 6 6-6"/>',
  "chevron-up": '<path d="M6 14.5l6-6 6 6"/>',
  "chevron-left": '<path d="M14.5 6l-6 6 6 6"/>',
  "chevron-right": '<path d="M9.5 6l6 6-6 6"/>',
  "arrow-up": '<path d="M12 19V5"/><path d="M6 11l6-6 6 6"/>',
  "arrow-down": '<path d="M12 5v14"/><path d="M18 13l-6 6-6-6"/>',
  grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1"/>',
  "zoom-in": '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5.5 5.5"/><path d="M7.8 10.5h5.4M10.5 7.8v5.4"/>',
  "zoom-out": '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5.5 5.5"/><path d="M7.8 10.5h5.4"/>',
  fit: '<path d="M4 9V4h5"/><path d="M20 9V4h-5"/><path d="M4 15v5h5"/><path d="M20 15v5h-5"/>',
  hand: '<path d="M8 12.5V6a1.6 1.6 0 013.2 0v5"/><path d="M11.2 11V4.8a1.6 1.6 0 013.2 0V11"/><path d="M14.4 11V6.6a1.6 1.6 0 013.2 0v7.2c0 3.4-2.4 6.2-5.8 6.2-2.6 0-4.2-1.3-5.6-3.6L4.6 13a1.6 1.6 0 012.5-2l.9 1.5"/>',
  pen: '<path d="M12 3l6.5 8.4-2.1 8.3-4.4-3-4.4 3-2.1-8.3z"/><circle cx="12" cy="11.5" r="1.6"/>',
  text: '<path d="M5 6V4h14v2"/><path d="M12 4v16"/><path d="M9 20h6"/>',
  folder: '<path d="M3.5 6.5h6l2 2.5h9v10.5h-17z"/>',
  file: '<path d="M6 3.5h8l4 4v13H6z"/><path d="M14 3.5V8h4"/>',
  refresh: '<path d="M20 12a8 8 0 11-2.4-5.7"/><path d="M20 3.5V8h-4.5"/>',
  filter: '<path d="M4 5h16l-6.5 7.5V20l-3-2v-5.5z"/>',
  star: '<path d="M12 3.5l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6-4.5-4.2 6.1-.7z"/>',
  color: '<path d="M12 3.5c4.7 0 8.5 3.8 8.5 8.5 0 2.5-1.6 4-3.6 4h-1.2a1.7 1.7 0 00-1.3 2.8c.5.7.2 1.7-.7 1.7A8.5 8.5 0 1112 3.5z"/><circle cx="8" cy="10" r="1.2" fill="currentColor" stroke="none"/><circle cx="12" cy="7.6" r="1.2" fill="currentColor" stroke="none"/><circle cx="16" cy="10" r="1.2" fill="currentColor" stroke="none"/>',
  link: '<path d="M10 14a4.5 4.5 0 006.4 0l3-3a4.5 4.5 0 00-6.4-6.4l-1.5 1.5"/><path d="M14 10a4.5 4.5 0 00-6.4 0l-3 3a4.5 4.5 0 006.4 6.4l1.5-1.5"/>',
  external: '<path d="M14 4h6v6"/><path d="M20 4L11 13"/><path d="M18 14.5V20H4V6h5.5"/>',
  layers: '<path d="M12 3.5l8.5 4.5L12 12.5 3.5 8z"/><path d="M3.5 12L12 16.5 20.5 12"/><path d="M3.5 16L12 20.5 20.5 16"/>',
  list: '<path d="M8.5 6.5h12M8.5 12h12M8.5 17.5h12"/><circle cx="4.5" cy="6.5" r="1.1" fill="currentColor" stroke="none"/><circle cx="4.5" cy="12" r="1.1" fill="currentColor" stroke="none"/><circle cx="4.5" cy="17.5" r="1.1" fill="currentColor" stroke="none"/>',
  drag: '<circle cx="9" cy="6" r="1.2" fill="currentColor" stroke="none"/><circle cx="15" cy="6" r="1.2" fill="currentColor" stroke="none"/><circle cx="9" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="9" cy="18" r="1.2" fill="currentColor" stroke="none"/><circle cx="15" cy="18" r="1.2" fill="currentColor" stroke="none"/>',
  "rotate-ccw": '<path d="M4 12a8 8 0 112.4 5.7"/><path d="M4 20.5V16h4.5"/>',
  "rotate-cw": '<path d="M20 12a8 8 0 10-2.4 5.7"/><path d="M20 20.5V16h-4.5"/>'
};

const registry = new Map<string, string>(Object.entries(BASE_ICONS));

/** 注册或覆盖图标（值为 `<svg>` 内部的路径/图形标记） */
export function registerIcons(icons: Record<string, string>): void {
  for (const [name, markup] of Object.entries(icons)) {
    if (typeof markup === "string") registry.set(name, markup);
  }
}

/** 移除已注册图标 */
export function unregisterIcon(name: string): boolean {
  return registry.delete(name);
}

/** 是否存在同名图标 */
export function hasIcon(name: string): boolean {
  return registry.has(name);
}

/** 已注册的图标名（排序） */
export function listIcons(): string[] {
  return [...registry.keys()].sort();
}

function toLength(value: number | string): string {
  return typeof value === "number" ? `${value}px` : value;
}

function escapeAttr(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

/**
 * 返回图标的 SVG 字符串（用于 `innerHTML`）。
 *
 * 未注册的图标返回空字符串，调用方可据此回退到文字标签。
 */
export function iconMarkup(name: string, options: IconOptions = {}): string {
  const markup = registry.has(name) ? registry.get(name)! : "";
  if (!markup) return "";

  const size = toLength(options.size ?? 16);
  const strokeWidth = options.strokeWidth ?? DEFAULT_STROKE;
  const viewBox = options.viewBox ?? DEFAULT_VIEW_BOX;
  const className = options.className ? ` class="${escapeAttr(`lg-icon ${options.className}`.trim())}"` : ' class="lg-icon"';
  const title = options.title ? ` role="img" aria-label="${escapeAttr(options.title)}"` : ' aria-hidden="true"';
  const titleMarkup = options.title ? `<title>${escapeAttr(options.title)}</title>` : "";

  return (
    `<svg${className}${title} viewBox="${viewBox}" width="${size}" height="${size}" ` +
    `fill="none" stroke="currentColor" stroke-width="${strokeWidth}" ` +
    `stroke-linecap="round" stroke-linejoin="round">${titleMarkup}${markup}</svg>`
  );
}

/** `iconMarkup` 的短别名 */
export const icon = iconMarkup;

/** 创建独立的 `<svg>` 元素（挂到 DOM 用） */
export function createIcon(name: string, options: IconOptions = {}): SVGSVGElement {
  const template = document.createElement("template");
  template.innerHTML = iconMarkup(name, options);
  const svg = template.content.firstElementChild as SVGSVGElement | null;
  if (!svg) {
    const fallback = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    fallback.setAttribute("class", "lg-icon lg-icon--missing");
    fallback.setAttribute("width", toLength(options.size ?? 16));
    fallback.setAttribute("height", toLength(options.size ?? 16));
    return fallback;
  }
  return svg;
}

export const baseIcons = BASE_ICONS;
export default iconMarkup;