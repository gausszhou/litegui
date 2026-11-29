/**
 * MaterialCraft 的线性图标集：全部是 24×24、`currentColor` 描边的内联 SVG，
 * 与参考界面的细线工具图标保持一致（不引入图标字体或第三方依赖）。
 */

const PATHS: Record<string, string> = {
  logo: `<circle cx="12" cy="12" r="8.2" /><path d="M5.2 9.4c2.2 1.1 4.4-1.3 6.8-1.3 2.3 0 4.5 2.4 6.8 1.3" /><path d="M4.6 13.6c2.4 1 4.6-1.4 7.4-1.4s5 2.4 7.4 1.4" />`,
  home: `<path d="M4 11 12 4l8 7" /><path d="M6.5 9.5V20h11V9.5" />`,
  file: `<path d="M7 3.5h7l3.5 3.5v13.5H7z" /><path d="M13.5 3.5V7H17" />`,
  filePlus: `<path d="M7 3.5h7l3.5 3.5v13.5H7z" /><path d="M13.5 3.5V7H17" /><path d="M12 11v6M9 14h6" />`,
  folder: `<path d="M3.5 7.5h6l2 2h9v9.5h-17z" />`,
  folderOpen: `<path d="M3.5 7.5h6l2 2h9l-2 9h-15z" /><path d="M3.5 7.5V6h6l2 2h7v1.5" />`,
  save: `<path d="M4.5 4.5h12l3 3v12h-15z" /><path d="M8 4.5v5h7v-5" /><path d="M8 19.5v-6h8v6" />`,
  undo: `<path d="M9.5 14.5 4.5 9.5l5-5" /><path d="M4.5 9.5h9a5.2 5.2 0 0 1 0 10.4H11" />`,
  redo: `<path d="M14.5 14.5l5-5-5-5" /><path d="M19.5 9.5h-9a5.2 5.2 0 0 0 0 10.4H13" />`,
  export: `<path d="M12 15.5V4.5" /><path d="m8 8 4-4 4 4" /><path d="M5 14v6h14v-6" />`,
  import: `<path d="M12 4.5v11" /><path d="m8 12 4 4 4-4" /><path d="M5 14v6h14v-6" />`,
  select: `<path d="m6 4 9.5 8.6-4.6.7 2.6 5.2-2.1 1-2.6-5.2L6 17z" />`,
  pan: `<path d="M8.5 12V6.5a1.5 1.5 0 0 1 3 0V11" /><path d="M11.5 11V5.5a1.5 1.5 0 0 1 3 0V12" /><path d="M14.5 12V7.5a1.5 1.5 0 0 1 3 0v7.2c0 2.6-1.2 4.1-2.6 5.1-1 .7-2 .7-3 .4l-4.1-1.2a2.4 2.4 0 0 1-1.4-3l1.1-3.3" />`,
  zoom: `<circle cx="10.5" cy="10.5" r="6" /><path d="m15 15 5 5" /><path d="M8 10.5h5M10.5 8v5" />`,
  zoomOut: `<circle cx="10.5" cy="10.5" r="6" /><path d="m15 15 5 5" /><path d="M8 10.5h5" />`,
  fit: `<path d="M4 9V4.5h5M20 9V4.5h-5M4 15v4.5h5M20 15v4.5h-5" />`,
  grid: `<path d="M4 4h16v16H4z" /><path d="M4 9.3h16M4 14.6h16M9.3 4v16M14.6 4v16" />`,
  addNode: `<rect x="4" y="4" width="12" height="12" rx="1.5" /><path d="M17 14v7M13.5 17.5h7" />`,
  frame: `<rect x="4" y="4" width="16" height="16" rx="1.5" stroke-dasharray="3 3" /><path d="M8 8h8v8H8z" />`,
  comment: `<path d="M4.5 5h15v11h-8l-4.5 3.5V16h-2.5z" />`,
  reroute: `<circle cx="12" cy="12" r="3.2" /><path d="M4 12h4.8M15.2 12H20" />`,
  layout: `<rect x="3.5" y="4.5" width="5" height="4.5" rx="1" /><rect x="15.5" y="4.5" width="5" height="4.5" rx="1" /><rect x="9.5" y="14.5" width="5" height="4.5" rx="1" /><path d="M6 9v3h12V9M12 12v2.5" />`,
  settings: `<circle cx="12" cy="12" r="3" /><path d="M12 3v2.2M12 18.8V21M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M3 12h2.2M18.8 12H21M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6" />`,
  search: `<circle cx="10.5" cy="10.5" r="6" /><path d="m15 15 5 5" />`,
  chevronDown: `<path d="m7 10 5 5 5-5" />`,
  chevronRight: `<path d="m10 7 5 5-5 5" />`,
  plus: `<path d="M12 5v14M5 12h14" />`,
  minus: `<path d="M5 12h14" />`,
  close: `<path d="m6 6 12 12M18 6 6 18" />`,
  check: `<path d="m5 12.5 4.5 4.5L19 7.5" />`,
  dots: `<circle cx="6" cy="12" r="1.4" /><circle cx="12" cy="12" r="1.4" /><circle cx="18" cy="12" r="1.4" />`,
  eye: `<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="3" />`,
  image: `<rect x="3.5" y="4.5" width="17" height="15" rx="1.5" /><circle cx="9" cy="10" r="1.8" /><path d="m4.5 17 5-4.5 3.5 3 3-2.5 4.5 4" />`,
  trash: `<path d="M5 7h14M9 7V4.5h6V7M7 7l1 13h8l1-13" />`,
  copy: `<rect x="8.5" y="8.5" width="11" height="11" rx="1.5" /><path d="M5.5 15.5h-2v-11h11v2" />`,
  download: `<path d="M12 4.5v10" /><path d="m8 11 4 4 4-4" /><path d="M4.5 19.5h15" />`,
  refresh: `<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" /><path d="M19.5 4.5v4h-4" />`,
  dice: `<rect x="4" y="4" width="16" height="16" rx="2.5" /><circle cx="9" cy="9" r="1.2" /><circle cx="15" cy="15" r="1.2" /><circle cx="15" cy="9" r="1.2" /><circle cx="9" cy="15" r="1.2" />`,
  sun: `<circle cx="12" cy="12" r="4" /><path d="M12 2.5v2.3M12 19.2v2.3M2.5 12h2.3M19.2 12h2.3M5.2 5.2l1.6 1.6M17.2 17.2l1.6 1.6M5.2 18.8l1.6-1.6M17.2 6.8l1.6-1.6" />`,
  cube: `<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z" /><path d="m4 7.5 8 4.5 8-4.5M12 12v9" />`,
  camera: `<rect x="3.5" y="7" width="17" height="12" rx="2" /><circle cx="12" cy="13" r="3.4" /><path d="M9 7 10.2 4.5h3.6L15 7" />`,
  sliders: `<path d="M5 6h14M5 12h14M5 18h14" /><circle cx="9" cy="6" r="2" /><circle cx="15" cy="12" r="2" /><circle cx="10" cy="18" r="2" />`,
  display: `<rect x="3.5" y="4.5" width="17" height="12" rx="1.5" /><path d="M9 20h6M12 16.5V20" />`,
  chip: `<rect x="6" y="6" width="12" height="12" rx="1.5" /><path d="M9.5 2.5v3.5M14.5 2.5v3.5M9.5 18v3.5M14.5 18v3.5M2.5 9.5H6M2.5 14.5H6M18 9.5h3.5M18 14.5h3.5" />`,
  eyeDropper: `<path d="m14 6 4 4" /><path d="M4 20l1.2-4.2L15.5 5.5a2.1 2.1 0 0 1 3 3L8.2 18.8z" />`,
  keyboard: `<rect x="2.5" y="6.5" width="19" height="11" rx="2" /><path d="M6 10h.01M9 10h.01M12 10h.01M15 10h.01M18 10h.01M6 13h.01M9 13h.01M12 13h.01M15 13h.01M18 13h.01M8 16h8" />`,
  info: `<circle cx="12" cy="12" r="8.5" /><path d="M12 11v6M12 7.6v.2" />`,
  alignLeft: `<path d="M4 5h16M4 9.5h10M4 14h16M4 18.5h10" />`,
  lock: `<rect x="5" y="10" width="14" height="10" rx="2" /><path d="M8 10V7.5a4 4 0 0 1 8 0V10" />`,
  tile: `<rect x="4" y="4" width="7" height="7" rx="1" /><rect x="13" y="4" width="7" height="7" rx="1" /><rect x="4" y="13" width="7" height="7" rx="1" /><rect x="13" y="13" width="7" height="7" rx="1" />`,
  vector: `<path d="m5 18 7-13 7 13z" /><circle cx="5" cy="18" r="1.6" /><circle cx="12" cy="5" r="1.6" /><circle cx="19" cy="18" r="1.6" />`,
  link: `<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7L11.5 6.8" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.5-1.5" />`
};

export function icon(name: string, size = 16): string {
  const body = PATHS[name] ?? PATHS.file;
  return `<svg class="mc-icon" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

export const NODE_CATEGORY_ICONS: Record<string, string> = {
  atomic: "sun",
  items: "comment",
  generators: "cube",
  patterns: "grid",
  noises: "sun",
  filters: "sliders",
  adjustments: "eyeDropper",
  blending: "copy",
  channels: "tile",
  blurs: "eye",
  effects: "vector",
  normal: "cube",
  tiling: "tile",
  transforms: "frame",
  floodfill: "image",
  material: "chip",
  pbr: "link"
};
