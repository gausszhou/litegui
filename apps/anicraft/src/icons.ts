/**
 * AniCraft 图标集：全部为 24×24 视图框的内联 SVG，线条 1.6–1.8px，
 * 与参考工作台的细线工具图标保持一致。
 */

const ICONS: Record<string, string> = {
  /* 工具 */
  select: `<path d="M6 3.5l12 8.2-5.3 1.1-2.2 5.2z" fill="currentColor" stroke="none"/>`,
  subselect: `<path d="M6 3.5l12 8.2-5.3 1.1-2.2 5.2z" fill="none"/><circle cx="18" cy="17.5" r="1.8" fill="currentColor" stroke="none"/>`,
  transform: `<rect x="4.5" y="4.5" width="15" height="15" fill="none" stroke-dasharray="2.5 2"/><rect x="2.8" y="2.8" width="3.4" height="3.4" fill="currentColor" stroke="none"/><rect x="17.8" y="2.8" width="3.4" height="3.4" fill="currentColor" stroke="none"/><rect x="2.8" y="17.8" width="3.4" height="3.4" fill="currentColor" stroke="none"/><rect x="17.8" y="17.8" width="3.4" height="3.4" fill="currentColor" stroke="none"/>`,
  lasso: `<path d="M12 3.5c4.4 0 8 2.9 8 6.4 0 3.6-3.6 6.5-8 6.5-1.4 0-2.7-.3-3.8-.8-2.4 1-4.2 2.8-3.2 4.9"/><circle cx="4.6" cy="20" r="1.6"/>`,
  pen: `<path d="M12 3l6.5 8.4-2.1 8.3-4.4-3-4.4 3-2.1-8.3z"/><circle cx="12" cy="11.5" r="1.6"/>`,
  text: `<path d="M5 6V4h14v2"/><path d="M12 4v16"/><path d="M9 20h6"/>`,
  pencil: `<path d="M4 20l1.4-5.2L16.6 3.6a2 2 0 012.8 0l1 1a2 2 0 010 2.8L9.2 18.6z"/><path d="M15 5.2l3.8 3.8"/>`,
  brush: `<path d="M15.5 4.5l4 4-8.3 8.3-4.7.7.7-4.7z"/><path d="M5 21c1.6-.2 2.8-1 3.4-2.4"/>`,
  line: `<path d="M4 20L20 4"/>`,
  rect: `<rect x="4" y="6" width="16" height="12" rx="1"/>`,
  oval: `<ellipse cx="12" cy="12" rx="8" ry="6.5"/>`,
  star: `<path d="M12 3.5l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6-4.5-4.2 6.1-.7z"/>`,
  bucket: `<path d="M8 3l9.5 9.5-7 7a2 2 0 01-2.8 0L3.3 15a2 2 0 010-2.8z"/><path d="M6 5l4.5 4.5"/><path d="M19.5 14.5c1 1.6 1.5 2.9 1.5 3.7a1.8 1.8 0 11-3.6 0c0-.8.6-2.1 2.1-3.7z" fill="currentColor" stroke="none"/>`,
  eyedropper: `<path d="M4 20l1-3.5 8.8-8.8 2.5 2.5L7.5 19z"/><path d="M14.5 6.2l1.6-1.6a2.2 2.2 0 013.1 0l.2.2a2.2 2.2 0 010 3.1l-1.6 1.6"/>`,
  eraser: `<path d="M8.5 20h11"/><path d="M5.5 14.5l7-7a2 2 0 012.8 0l3.2 3.2a2 2 0 010 2.8l-5.3 5.3H9.5z"/><path d="M9 11l5 5"/>`,
  hand: `<path d="M8 12.5V6a1.6 1.6 0 013.2 0v5"/><path d="M11.2 11V4.8a1.6 1.6 0 013.2 0V11"/><path d="M14.4 11V6.6a1.6 1.6 0 013.2 0v7.2c0 3.4-2.4 6.2-5.8 6.2-2.6 0-4.2-1.3-5.6-3.6L4.6 13a1.6 1.6 0 012.5-2l.9 1.5"/>`,
  zoom: `<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/><path d="M7.8 10.5h5.4M10.5 7.8v5.4"/>`,

  /* 界面 */
  eye: `<path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>`,
  eyeOff: `<path d="M4 4l16 16"/><path d="M9.5 6.3A9.6 9.6 0 0112 6c6 0 9.5 6 9.5 6a17 17 0 01-3 3.6M6.3 8.2A16.7 16.7 0 002.5 12S6 18 12 18a9.6 9.6 0 003.3-.6"/><path d="M9.7 9.9a3 3 0 004.3 4.2"/>`,
  lock: `<rect x="5.5" y="10.5" width="13" height="9.5" rx="1.6"/><path d="M8.5 10.5V8a3.5 3.5 0 017 0v2.5"/>`,
  unlock: `<rect x="5.5" y="10.5" width="13" height="9.5" rx="1.6"/><path d="M8.5 10.5V8a3.5 3.5 0 016.7-1.4"/>`,
  plus: `<path d="M12 5v14M5 12h14"/>`,
  trash: `<path d="M4.5 7h15"/><path d="M9.5 7V4.8h5V7"/><path d="M6.5 7l.8 13h9.4l.8-13"/><path d="M10.5 10.5v6M13.5 10.5v6"/>`,
  chevronDown: `<path d="M6 9.5l6 6 6-6"/>`,
  chevronRight: `<path d="M9.5 6l6 6-6 6"/>`,
  chevronUp: `<path d="M6 14.5l6-6 6 6"/>`,
  chevronLeft: `<path d="M14.5 6l-6 6 6 6"/>`,
  play: `<path d="M8 5.2l11 6.8-11 6.8z" fill="currentColor" stroke="none"/>`,
  pause: `<rect x="7" y="5" width="3.4" height="14" rx="1" fill="currentColor" stroke="none"/><rect x="13.6" y="5" width="3.4" height="14" rx="1" fill="currentColor" stroke="none"/>`,
  stepBack: `<path d="M17 6.5l-8 5.5 8 5.5z" fill="currentColor" stroke="none"/><path d="M7 5.5v13"/>`,
  stepForward: `<path d="M7 6.5l8 5.5-8 5.5z" fill="currentColor" stroke="none"/><path d="M17 5.5v13"/>`,
  toStart: `<path d="M18.5 6.5l-8 5.5 8 5.5z" fill="currentColor" stroke="none"/><path d="M13 6.5l-8 5.5 8 5.5z" fill="currentColor" stroke="none"/><path d="M4 5.5v13"/>`,
  toEnd: `<path d="M5.5 6.5l8 5.5-8 5.5z" fill="currentColor" stroke="none"/><path d="M11 6.5l8 5.5-8 5.5z" fill="currentColor" stroke="none"/><path d="M20 5.5v13"/>`,
  onion: `<path d="M12 3.5c4.2 2.2 6.4 5.2 6.4 8.5s-2.2 6.3-6.4 8.5c-4.2-2.2-6.4-5.2-6.4-8.5S7.8 5.7 12 3.5z"/><path d="M12 7.2c2.2 1.3 3.3 3 3.3 4.8s-1.1 3.5-3.3 4.8"/>`,
  loop: `<path d="M4.5 10.5A5.5 5.5 0 0110 5h7l-2.4-2.4M19.5 13.5A5.5 5.5 0 0114 19H7l2.4 2.4"/>`,
  grid: `<rect x="4" y="4" width="16" height="16" rx="1.2"/><path d="M9.3 4v16M14.7 4v16M4 9.3h16M4 14.7h16"/>`,
  undo: `<path d="M8.5 6.5L4 11l4.5 4.5"/><path d="M4 11h9.5a5.5 5.5 0 010 11H11"/>`,
  redo: `<path d="M15.5 6.5L20 11l-4.5 4.5"/><path d="M20 11h-9.5a5.5 5.5 0 000 11H13"/>`,
  search: `<circle cx="10.8" cy="10.8" r="6.3"/><path d="M15.4 15.4L20.5 20.5"/>`,
  close: `<path d="M5.5 5.5l13 13M18.5 5.5l-13 13"/>`,
  check: `<path d="M4.5 12.5l5 5 10-11"/>`,
  more: `<circle cx="6" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.4" fill="currentColor" stroke="none"/>`,
  fit: `<path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/>`,
  folder: `<path d="M3.5 7.5h6l2-2.5h9v14h-17z"/>`,
  folderOpen: `<path d="M3.5 7.5h6l2-2.5h9v3.5"/><path d="M3.5 7.5v11.5h17l2.5-8.5H6z"/>`,
  arrowUp: `<path d="M12 5v14M6.5 10.5L12 5l5.5 5.5"/>`,
  arrowDown: `<path d="M12 19V5M6.5 13.5L12 19l5.5-5.5"/>`,
  symbol: `<rect x="4.5" y="4.5" width="15" height="15" rx="1.5"/><circle cx="9.5" cy="9" r="2"/><path d="M5.5 16.5l4-4 3 3 2.5-2 3.5 3.5"/>`,
  mask: `<rect x="4" y="4" width="16" height="16" rx="1.5"/><circle cx="12" cy="12" r="4.5" fill="currentColor" stroke="none"/>`,
  guide: `<path d="M4 12h16" stroke-dasharray="3 2.5"/><rect x="3" y="3" width="18" height="18" rx="1.5"/>`,
  gear: `<circle cx="12" cy="12" r="3.2"/><path d="M12 3.5v3M12 17.5v3M3.5 12h3M17.5 12h3M6 6l2.1 2.1M15.9 15.9L18 18M18 6l-2.1 2.1M8.1 15.9L6 18"/>`,
  download: `<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5"/><path d="M4.5 19.5h15"/>`,
  document: `<path d="M6 3.5h7l5 5v12H6z"/><path d="M13 3.5v5h5"/>`,
  alignLeft: `<path d="M4 4v16"/><rect x="7" y="7" width="11" height="4" rx="1"/><rect x="7" y="14" width="7" height="4" rx="1"/>`,
  alignHCenter: `<path d="M12 3v18"/><rect x="4.5" y="6.5" width="15" height="4" rx="1"/><rect x="7" y="14" width="10" height="4" rx="1"/>`,
  alignRight: `<path d="M20 4v16"/><rect x="6" y="7" width="11" height="4" rx="1"/><rect x="10" y="14" width="7" height="4" rx="1"/>`,
  alignTop: `<path d="M4 4h16"/><rect x="7" y="7" width="4" height="11" rx="1"/><rect x="14" y="7" width="4" height="7" rx="1"/>`,
  alignVCenter: `<path d="M3 12h18"/><rect x="6.5" y="4.5" width="4" height="15" rx="1"/><rect x="14" y="7" width="4" height="10" rx="1"/>`,
  alignBottom: `<path d="M4 20h16"/><rect x="7" y="6" width="4" height="11" rx="1"/><rect x="14" y="10" width="4" height="7" rx="1"/>`,
  distributeH: `<path d="M4 4v16M20 4v16"/><rect x="9" y="7" width="6" height="10" rx="1"/>`,
  distributeV: `<path d="M4 4h16M4 20h16"/><rect x="7" y="9" width="10" height="6" rx="1"/>`,
  timeline: `<rect x="3.5" y="5" width="17" height="14" rx="1.5"/><path d="M3.5 10h17M8 14v5M13 14v5M18 14v5"/>`,
  swap: `<path d="M4 8h13l-3-3M20 16H7l3 3"/>`,
  starFill: `<path d="M12 3.5l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6-4.5-4.2 6.1-.7z" fill="currentColor" stroke="none"/>`,
  keyboard: `<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 9.5h1M9.2 9.5h1M12.4 9.5h1M15.6 9.5h1M18.8 9.5h.2M7 13h1M10.2 13h1M13.4 13h1M16.6 13h.9M8 16h8"/>`
};

export function icon(name: string, size = 16, className = ""): string {
  const body = ICONS[name] ?? ICONS.more;
  return `<span class="ac-icon ${className}" aria-hidden="true"><svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${body}</svg></span>`;
}
