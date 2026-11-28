const stroke = 'fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"';
const fill = 'fill="currentColor"';

const icons: Record<string, string> = {
  home: `<svg viewBox="0 0 24 24"><path d="M3.5 10.5 12 3l8.5 7.5" ${stroke}/><path d="M5.8 9.4V21h12.4V9.4M9.7 21v-6.4h4.6V21" ${stroke}/></svg>`,
  export: `<svg viewBox="0 0 24 24"><path d="M12 15V3M7.5 7.5 12 3l4.5 4.5" ${stroke}/><path d="M4 16.5V21h16v-4.5" ${stroke}/></svg>`,
  search: `<svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.2" ${stroke}/><path d="m15.2 15.2 5.3 5.3" ${stroke}/></svg>`,
  grid: `<svg viewBox="0 0 24 24"><rect x="4" y="4" width="6" height="6" ${stroke}/><rect x="14" y="4" width="6" height="6" ${stroke}/><rect x="4" y="14" width="6" height="6" ${stroke}/><rect x="14" y="14" width="6" height="6" ${stroke}/></svg>`,
  share: `<svg viewBox="0 0 24 24"><circle cx="18" cy="5" r="2.4" ${stroke}/><circle cx="6" cy="12" r="2.4" ${stroke}/><circle cx="18" cy="19" r="2.4" ${stroke}/><path d="M8.2 10.8 15.8 6.3M8.2 13.2l7.6 4.5" ${stroke}/></svg>`,
  bell: `<svg viewBox="0 0 24 24"><path d="M6 9.5a6 6 0 1 1 12 0c0 4 1.4 5.5 1.8 6H4.2c.4-.5 1.8-2 1.8-6Z" ${stroke}/><path d="M9.8 18.6a2.3 2.3 0 0 0 4.4 0" ${stroke}/></svg>`,
  fullscreen: `<svg viewBox="0 0 24 24"><path d="M3.5 9V3.5H9M15 3.5h5.5V9M20.5 15v5.5H15M9 20.5H3.5V15" ${stroke}/></svg>`,
  undo: `<svg viewBox="0 0 24 24"><path d="M4 8.5h9.5a5.5 5.5 0 1 1 0 11H8" ${stroke}/><path d="M8 4 3.5 8.5 8 13" ${stroke}/></svg>`,
  redo: `<svg viewBox="0 0 24 24"><path d="M20 8.5h-9.5a5.5 5.5 0 1 0 0 11H16" ${stroke}/><path d="M16 4l4.5 4.5L16 13" ${stroke}/></svg>`,
  plus: `<svg viewBox="0 0 24 24"><path d="M12 4v16M4 12h16" ${stroke}/></svg>`,
  minus: `<svg viewBox="0 0 24 24"><path d="M4 12h16" ${stroke}/></svg>`,
  close: `<svg viewBox="0 0 24 24"><path d="m5 5 14 14M19 5 5 19" ${stroke}/></svg>`,
  check: `<svg viewBox="0 0 24 24"><path d="m5 12 5 5L20 6" ${stroke}/></svg>`,
  more: `<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.4" ${fill}/><circle cx="12" cy="12" r="1.4" ${fill}/><circle cx="19" cy="12" r="1.4" ${fill}/></svg>`,
  folder: `<svg viewBox="0 0 24 24"><path d="M3 6.5h6l2 2h10v11H3v-13Z" ${stroke}/></svg>`,
  save: `<svg viewBox="0 0 24 24"><path d="M4 4h12l4 4v12H4V4Z" ${stroke}/><path d="M8 4v5h7V4M8 20v-6h8v6" ${stroke}/></svg>`,
  document: `<svg viewBox="0 0 24 24"><path d="M6 3h8l4 4v14H6V3Z" ${stroke}/><path d="M14 3v4h4M9 12h6M9 16h6" ${stroke}/></svg>`,
  pdf: `<svg viewBox="0 0 24 24"><path d="M6 3h8l4 4v14H6V3Z" ${stroke}/><path d="M14 3v4h4" ${stroke}/><path d="M9 17v-4h1.4a1.3 1.3 0 0 1 0 2.6H9M13.5 17v-4h1.2a2 2 0 0 1 0 4h-1.2Z" ${stroke}/></svg>`,
  image: `<svg viewBox="0 0 24 24"><rect x="3.5" y="4.5" width="17" height="15" rx="1.5" ${stroke}/><circle cx="9" cy="9.5" r="1.6" ${stroke}/><path d="m5 18 5-5 3.5 3.5 2.5-2.5 4 4" ${stroke}/></svg>`,
  html: `<svg viewBox="0 0 24 24"><path d="M4 5h16M4 19h16" ${stroke}/><path d="m9 9-3 3 3 3M15 9l3 3-3 3" ${stroke}/></svg>`,
  txt: `<svg viewBox="0 0 24 24"><path d="M4 6h16M8 6v13M16 6v13" ${stroke}/><path d="M6 19h4M14 19h4" ${stroke}/></svg>`,
  eye: `<svg viewBox="0 0 24 24"><path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z" ${stroke}/><circle cx="12" cy="12" r="2.6" ${stroke}/></svg>`,
  eyeOff: `<svg viewBox="0 0 24 24"><path d="M4 4l16 16M9.2 5.7A10.8 10.8 0 0 1 12 6c6 0 9.5 6 9.5 6a15 15 0 0 1-3 3.4M6.4 7.3C4 9 2.5 12 2.5 12s3.4 6 9.5 6c1.3 0 2.5-.3 3.5-.7" ${stroke}/></svg>`,
  lock: `<svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="10" rx="1.4" ${stroke}/><path d="M8.2 10V7.2a3.8 3.8 0 0 1 7.6 0V10" ${stroke}/></svg>`,
  unlock: `<svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="10" rx="1.4" ${stroke}/><path d="M8.2 10V7.2a3.8 3.8 0 0 1 7.3-1.3" ${stroke}/></svg>`,
  chevronDown: `<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6" ${stroke}/></svg>`,
  chevronUp: `<svg viewBox="0 0 24 24"><path d="m6 15 6-6 6 6" ${stroke}/></svg>`,
  chevronLeft: `<svg viewBox="0 0 24 24"><path d="m15 6-6 6 6 6" ${stroke}/></svg>`,
  chevronRight: `<svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6" ${stroke}/></svg>`,
  trash: `<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" ${stroke}/></svg>`,
  copy: `<svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="1.5" ${stroke}/><path d="M16 8V4H4v12h4" ${stroke}/></svg>`,
  duplicate: `<svg viewBox="0 0 24 24"><rect x="4" y="4" width="11" height="11" rx="1.4" ${stroke}/><rect x="9" y="9" width="11" height="11" rx="1.4" ${stroke}/></svg>`,
  settings: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.2" ${stroke}/><path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6" ${stroke}/></svg>`,
  info: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5" ${stroke}/><path d="M12 11v6M12 7.5v.2" ${stroke}/></svg>`,
  zoomIn: `<svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.2" ${stroke}/><path d="m15.2 15.2 5.3 5.3M8 10.5h5M10.5 8v5" ${stroke}/></svg>`,
  zoomOut: `<svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.2" ${stroke}/><path d="m15.2 15.2 5.3 5.3M8 10.5h5" ${stroke}/></svg>`,
  fit: `<svg viewBox="0 0 24 24"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" ${stroke}/><rect x="8" y="8" width="8" height="8" ${stroke}/></svg>`,
  hand: `<svg viewBox="0 0 24 24"><path d="M8 12V6.5a1.5 1.5 0 0 1 3 0V11m0-5.5a1.5 1.5 0 0 1 3 0V11m0-4.5a1.5 1.5 0 0 1 3 0V13m0-3.5a1.5 1.5 0 0 1 3 0V15c0 3.5-2.3 6-6 6h-1.5c-2 0-3.4-1-4.5-2.8L5 14.5a1.7 1.7 0 0 1 2.8-1.9L8 13" ${stroke}/></svg>`,

  /* tools */
  select: `<svg viewBox="0 0 24 24"><path d="m5 3 13 9-5.7 1.2L9 19 5 3Z" fill="currentColor"/></svg>`,
  directSelect: `<svg viewBox="0 0 24 24"><path d="m5 3 13 9-5.7 1.2L9 19 5 3Z" ${stroke}/></svg>`,
  pen: `<svg viewBox="0 0 24 24"><path d="m4 20 3-9L16 2l6 6-9 9-9 3Z" ${stroke}/><path d="m13 5 6 6M7 11l6 6" ${stroke}/></svg>`,
  type: `<svg viewBox="0 0 24 24"><path d="M4 6h16M12 6v13M8 19h8" ${stroke}/></svg>`,
  line: `<svg viewBox="0 0 24 24"><path d="m4 20 16-16" ${stroke}/><circle cx="4" cy="20" r="1.6" ${fill}/><circle cx="20" cy="4" r="1.6" ${fill}/></svg>`,
  rectFrame: `<svg viewBox="0 0 24 24"><path d="M4 4h4M10 4h4M16 4h4v4M20 10v4M20 16v4h-4M14 20h-4M8 20H4v-4M4 14v-4M4 8V4" ${stroke}/><path d="M8 8v8h8V8H8Z" ${stroke}/></svg>`,
  ellipseFrame: `<svg viewBox="0 0 24 24"><path d="M4 4h4M10 4h4M16 4h4v4M20 10v4M20 16v4h-4M14 20h-4M8 20H4v-4M4 14v-4M4 8V4" ${stroke}/><ellipse cx="12" cy="12" rx="4" ry="4" ${stroke}/></svg>`,
  rectangle: `<svg viewBox="0 0 24 24"><rect x="3.5" y="5.5" width="17" height="13" ${stroke}/></svg>`,
  ellipse: `<svg viewBox="0 0 24 24"><ellipse cx="12" cy="12" rx="8.5" ry="6.5" ${stroke}/></svg>`,
  imageTool: `<svg viewBox="0 0 24 24"><rect x="3.5" y="4.5" width="17" height="15" ${stroke}/><path d="m5 17 4.5-4.5 3 3 2-2L20 18" ${stroke}/><circle cx="8.5" cy="9" r="1.4" ${stroke}/></svg>`,
  gradient: `<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" ${stroke}/><path d="M4 20 20 4" ${stroke}/><path d="M4 20h16V4L4 20Z" fill="currentColor" opacity=".25"/></svg>`,
  measure: `<svg viewBox="0 0 24 24"><path d="m3 15 12-12 6 6L9 21l-6-6Z" ${stroke}/><path d="m7 11 2 2M10 8l2 2M13 5l2 2" ${stroke}/></svg>`,
  eyedropper: `<svg viewBox="0 0 24 24"><path d="m14 4 6 6-8 8H6v-6l8-8Z" ${stroke}/><path d="m12 6 6 6M4 20l2-2" ${stroke}/></svg>`,
  scissors: `<svg viewBox="0 0 24 24"><circle cx="6" cy="7" r="2.2" ${stroke}/><circle cx="6" cy="17" r="2.2" ${stroke}/><path d="M8 7.6 20 17M8 16.4 20 7" ${stroke}/></svg>`,
  swap: `<svg viewBox="0 0 24 24"><path d="M4 8h13l-3-3M20 16H7l3 3" ${stroke}/></svg>`,

  /* panels */
  layers: `<svg viewBox="0 0 24 24"><path d="m12 3 9 5-9 5-9-5 9-5Z" ${stroke}/><path d="m3 13 9 5 9-5M3 17l9 5 9-5" ${stroke}/></svg>`,
  pages: `<svg viewBox="0 0 24 24"><rect x="3.5" y="4" width="17" height="16" rx="1.4" ${stroke}/><path d="M12 4v16M3.5 9h17" ${stroke}/></svg>`,
  properties: `<svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16" ${stroke}/><circle cx="9" cy="7" r="1.7" fill="#1d1d1d" stroke="currentColor" stroke-width="1.4"/><circle cx="15" cy="12" r="1.7" fill="#1d1d1d" stroke="currentColor" stroke-width="1.4"/><circle cx="8" cy="17" r="1.7" fill="#1d1d1d" stroke="currentColor" stroke-width="1.4"/></svg>`,
  styles: `<svg viewBox="0 0 24 24"><path d="M4 5h9M8.5 5v14M5 19h7" ${stroke}/><path d="M15 8h5M15 13h5M15 18h5" ${stroke}/></svg>`,
  swatches: `<svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="8" height="8" ${stroke}/><rect x="12.5" y="3.5" width="8" height="8" ${stroke}/><rect x="3.5" y="12.5" width="8" height="8" ${stroke}/><rect x="12.5" y="12.5" width="8" height="8" ${stroke}/></svg>`,
  wrap: `<svg viewBox="0 0 24 24"><path d="M3 6h18M3 18h18" ${stroke}/><path d="M3 12h5.5a3.5 3.5 0 1 1 0 7H7" ${stroke}/><path d="m9 16-2 3 2 3" ${stroke}/></svg>`,
  text: `<svg viewBox="0 0 24 24"><path d="M4 5h16M4 10h12M4 15h16M4 20h9" ${stroke}/></svg>`,
  paragraph: `<svg viewBox="0 0 24 24"><path d="M13 4H9a4 4 0 0 0 0 8h4V4ZM13 12v9M17 4v17" ${stroke}/></svg>`,

  /* alignment */
  alignLeft: `<svg viewBox="0 0 24 24"><path d="M4 6h16M4 10h10M4 14h16M4 18h10" ${stroke}/></svg>`,
  alignCenter: `<svg viewBox="0 0 24 24"><path d="M4 6h16M7 10h10M4 14h16M7 18h10" ${stroke}/></svg>`,
  alignRight: `<svg viewBox="0 0 24 24"><path d="M4 6h16M10 10h10M4 14h16M10 18h10" ${stroke}/></svg>`,
  alignJustify: `<svg viewBox="0 0 24 24"><path d="M4 6h16M4 10h16M4 14h16M4 18h16" ${stroke}/></svg>`,
  alignTop: `<svg viewBox="0 0 24 24"><path d="M4 4h16M6 8v12M12 8v8M18 8v12" ${stroke}/></svg>`,
  alignMiddle: `<svg viewBox="0 0 24 24"><path d="M4 12h16M6 6v4M6 16v2M12 6v4M12 14v4M18 6v2M18 16v4" ${stroke}/></svg>`,
  alignBottom: `<svg viewBox="0 0 24 24"><path d="M4 20h16M6 4v12M12 8v8M18 4v12" ${stroke}/></svg>`,
  distributeH: `<svg viewBox="0 0 24 24"><path d="M4 4v16M20 4v16M9 7h6v10H9z" ${stroke}/></svg>`,

  /* text wrap modes */
  wrapNone: `<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" ${stroke}/><path d="M4 20 20 4" ${stroke}/></svg>`,
  wrapBox: `<svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" ${stroke}/><path d="M2 9h2M2 15h2M20 9h2M20 15h2M9 2v2M15 2v2M9 20v2M15 20v2" ${stroke}/></svg>`,
  wrapShape: `<svg viewBox="0 0 24 24"><path d="M12 3 21 12l-9 9-9-9 9-9Z" ${stroke}/><path d="M2 9h2M2 15h2M20 9h2M20 15h2" ${stroke}/></svg>`,
  wrapJump: `<svg viewBox="0 0 24 24"><rect x="8" y="5" width="8" height="14" ${stroke}/><path d="M2 7h4M2 17h4M18 7h4M18 17h4" ${stroke}/></svg>`,
  wrapInvert: `<svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="17" height="17" ${stroke}/><rect x="8" y="8" width="8" height="8" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2 2" fill="none"/></svg>`,

  /* objects / misc */
  group: `<svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="17" height="17" stroke="currentColor" stroke-width="1.3" stroke-dasharray="3 2" fill="none"/><rect x="7" y="7" width="6" height="6" ${stroke}/><rect x="13" y="13" width="6" height="6" ${stroke}/></svg>`,
  ungroup: `<svg viewBox="0 0 24 24"><rect x="3" y="3" width="8" height="8" ${stroke}/><rect x="13" y="13" width="8" height="8" ${stroke}/><path d="m14 4 6 6M20 4l-6 6" ${stroke}/></svg>`,
  bringFront: `<svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" ${stroke}/><path d="M4 4h12v12H4z" ${stroke}/></svg>`,
  sendBack: `<svg viewBox="0 0 24 24"><rect x="4" y="4" width="12" height="12" ${stroke}/><path d="M8 8h12v12H8z" ${stroke}/></svg>`,
  link: `<svg viewBox="0 0 24 24"><path d="M9.5 14.5 14.5 9.5M8 11 5.8 13.2a3.6 3.6 0 0 0 5.1 5.1L13 16M16 13l2.2-2.2a3.6 3.6 0 0 0-5.1-5.1L11 8" ${stroke}/></svg>`,
  unlink: `<svg viewBox="0 0 24 24"><path d="M9.5 14.5 14.5 9.5M8 11 5.8 13.2a3.6 3.6 0 0 0 5.1 5.1L13 16M16 13l2.2-2.2a3.6 3.6 0 0 0-5.1-5.1L11 8" ${stroke}/><path d="m4 4 16 16" ${stroke}/></svg>`,
  thread: `<svg viewBox="0 0 24 24"><rect x="3" y="5" width="7" height="6" ${stroke}/><rect x="14" y="13" width="7" height="6" ${stroke}/><path d="M10 8c4 0 4 5 4 5" ${stroke}/></svg>`,
  story: `<svg viewBox="0 0 24 24"><path d="M5 4h14v16H5z" ${stroke}/><path d="M8 8h8M8 12h8M8 16h5" ${stroke}/></svg>`,
  preflight: `<svg viewBox="0 0 24 24"><path d="m5 12 4 4L19 6" ${stroke}/><circle cx="12" cy="12" r="9" ${stroke} opacity=".4"/></svg>`,
  agent: `<svg viewBox="0 0 24 24"><path d="M12 3v3M12 18v3M3 12h3M18 12h3M6 6l2 2M16 16l2 2M18 6l-2 2M8 16l-2 2" ${stroke}/><circle cx="12" cy="12" r="3.4" ${stroke}/></svg>`,
  master: `<svg viewBox="0 0 24 24"><rect x="3.5" y="4" width="17" height="16" rx="1.4" ${stroke}/><path d="M3.5 8h17M7 12h4M7 16h7" ${stroke}/></svg>`,
  columns: `<svg viewBox="0 0 24 24"><rect x="3.5" y="4" width="17" height="16" ${stroke}/><path d="M9.5 4v16M15 4v16" ${stroke}/></svg>`,
  baseline: `<svg viewBox="0 0 24 24"><path d="M3 5h18M3 9h18M3 13h18M3 17h18M3 21h18" ${stroke} opacity=".45"/><path d="M8 5v16M12 5v16" ${stroke}/></svg>`,
  guides: `<svg viewBox="0 0 24 24"><path d="M3 6h18M3 18h18M6 3v18M18 3v18" stroke="currentColor" stroke-width="1" stroke-dasharray="2 2" fill="none"/><rect x="6" y="6" width="12" height="12" ${stroke}/></svg>`,
  rotate: `<svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.4-5.7" ${stroke}/><path d="M20 4v4h-4" ${stroke}/></svg>`,
  flipH: `<svg viewBox="0 0 24 24"><path d="M12 3v18" stroke="currentColor" stroke-width="1" stroke-dasharray="2 2" fill="none"/><path d="M9 7 4 12l5 5V7ZM15 7l5 5-5 5V7Z" ${stroke}/></svg>`,
  flipV: `<svg viewBox="0 0 24 24"><path d="M3 12h18" stroke="currentColor" stroke-width="1" stroke-dasharray="2 2" fill="none"/><path d="M7 9 12 4l5 5H7ZM7 15l5 5 5-5H7Z" ${stroke}/></svg>`,
  sparkle: `<svg viewBox="0 0 24 24"><path d="m12 3 2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2L12 3Z" ${stroke}/></svg>`,
  print: `<svg viewBox="0 0 24 24"><path d="M6 8V3h12v5M6 17H3V9h18v8h-3" ${stroke}/><rect x="6" y="14" width="12" height="7" ${stroke}/></svg>`
};

export function icon(name: keyof typeof icons | string, size = 16, className = ""): string {
  return `<span class="dc-icon${
    className ? ` ${className}` : ""
  }" style="width:${size}px;height:${size}px" aria-hidden="true">${icons[name] ?? ""}</span>`;
}

export type IconName = keyof typeof icons;
