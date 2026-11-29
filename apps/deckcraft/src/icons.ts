/**
 * DeckCraft icon set — inline SVG strings.
 *
 * Every glyph lives in a 24x24 viewBox with ~2px optical padding, so it stays
 * legible from 14px (toolbars) up to 32px (large ribbon buttons). The wrapper
 * supplies stroke/fill defaults; only solid accents (play triangle, star,
 * laser dot, filled swatches) override `fill`/`stroke` locally.
 */

const GLYPHS: Record<string, string> = {
  /* ── Chrome / general ─────────────────────────────────────────────── */
  brand: `<rect x="3" y="3.5" width="18" height="12.5" rx="2"/><path d="M12 16v4"/><path d="M8 20.5h8"/><circle cx="17.5" cy="7" r="1.1" fill="currentColor" stroke="none"/>`,
  home: `<path d="M3.5 11 12 3.5 20.5 11"/><path d="M6 9.6V20.5h12V9.6"/>`,
  recent: `<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3.2 2"/>`,
  undo: `<path d="M4.5 9.5h9.5a5 5 0 0 1 0 10H8.5"/><path d="M8.5 5.5 4 9.5l4.5 4"/>`,
  redo: `<path d="M19.5 9.5H10a5 5 0 0 0 0 10h5.5"/><path d="M15.5 5.5 20 9.5l-4.5 4"/>`,
  present: `<rect x="3" y="3.5" width="18" height="12.5" rx="2"/><path d="M12 16v4"/><path d="M8 20.5h8"/><path d="m10.5 7 4 2.8-4 2.8z" fill="currentColor" stroke="none"/>`,
  comment: `<rect x="3" y="4" width="18" height="12.5" rx="2"/><path d="M8 16.5v4L12.6 16.5"/>`,
  comments: `<rect x="3" y="3.5" width="18" height="13" rx="2"/><path d="M8 16.5v4l4.5-4"/><path d="M7 8h10M7 11.5h6"/>`,
  share: `<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="5.5" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="m8.4 10.9 7.3-4.1M8.4 13.1l7.3 4.1"/>`,
  search: `<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.4 15.4 5 5"/>`,
  settings: `<path d="M4 7h9M19 7h1M4 12h3M12 12h8M4 17h11"/><circle cx="16" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="18" cy="17" r="2"/>`,
  help: `<circle cx="12" cy="12" r="8.5"/><path d="M9.3 9.2a2.8 2.8 0 1 1 3.9 2.6c-.8.4-1.2 1-1.2 1.9v.4"/><circle cx="12" cy="17.3" r="1" fill="currentColor" stroke="none"/>`,
  more: `<circle cx="5" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.4" fill="currentColor" stroke="none"/>`,
  close: `<path d="M6 6 18 18M18 6 6 18"/>`,
  check: `<path d="m4.5 12.5 5 5 10-11"/>`,
  plus: `<path d="M12 4.5v15M4.5 12h15"/>`,
  minus: `<path d="M4.5 12h15"/>`,
  chevronDown: `<path d="m6 9.5 6 6 6-6"/>`,
  chevronRight: `<path d="m9.5 6 6 6-6 6"/>`,
  chevronLeft: `<path d="m14.5 6-6 6 6 6"/>`,
  drag: `<circle cx="9" cy="6" r="1.4" fill="currentColor" stroke="none"/><circle cx="15" cy="6" r="1.4" fill="currentColor" stroke="none"/><circle cx="9" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="9" cy="18" r="1.4" fill="currentColor" stroke="none"/><circle cx="15" cy="18" r="1.4" fill="currentColor" stroke="none"/>`,
  fullscreen: `<path d="M3.5 9V3.5H9M15 3.5h5.5V9M20.5 15v5.5H15M9 20.5H3.5V15"/>`,
  keyboard: `<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6.5 10.5h2M11 10.5h2M15.5 10.5h2M8 14h8"/>`,
  globe: `<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17"/><path d="M12 3.5c2.5 2.4 3.8 5.4 3.8 8.5S14.5 18.1 12 20.5C9.5 18.1 8.2 15.1 8.2 12S9.5 5.9 12 3.5z"/>`,
  file: `<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>`,
  save: `<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5.5h7V4"/><rect x="8" y="13" width="8" height="7"/>`,
  open: `<path d="M3 6.5h6l2 2.5h10v11H3z"/>`,
  export: `<path d="M12 15.5V3M8 7l4-4 4 4"/><path d="M4 14.5V21h16v-6.5"/>`,
  print: `<path d="M7 3.5h10V8H7z"/><rect x="3.5" y="8" width="17" height="8.5" rx="1.5"/><path d="M7 14h10v7H7z"/>`,
  edit: `<path d="M4.5 19.5h4L20 8l-4-4L4.5 15.5z"/><path d="m14 6 4 4"/>`,
  filter: `<path d="M3 4.5h18l-7 8.5v8l-4-2.5v-5.5z"/>`,
  grid: `<rect x="3.5" y="3.5" width="7" height="7" rx="1"/><rect x="13.5" y="3.5" width="7" height="7" rx="1"/><rect x="3.5" y="13.5" width="7" height="7" rx="1"/><rect x="13.5" y="13.5" width="7" height="7" rx="1"/>`,
  list: `<path d="M8.5 6h12M8.5 12h12M8.5 18h12"/><circle cx="4.5" cy="6" r="1.2" fill="currentColor" stroke="none"/><circle cx="4.5" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="4.5" cy="18" r="1.2" fill="currentColor" stroke="none"/>`,
  circle: `<circle cx="12" cy="12" r="8.5"/>`,
  square: `<rect x="3.5" y="3.5" width="17" height="17" rx="2"/>`,
  star: `<path d="m12 3 2.8 5.9 6.2.8-4.6 4.4 1.2 6.4L12 17.4 6.4 20.5l1.2-6.4L3 9.7l6.2-.8z" fill="currentColor" stroke="none"/>`,
  moon: `<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>`,
  sun: `<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.2 5.2l1.5 1.5M17.3 17.3l1.5 1.5M18.8 5.2l-1.5 1.5M6.7 17.3l-1.5 1.5"/>`,
  play: `<path d="M8.5 5.5v13L19 12z" fill="currentColor" stroke="none"/>`,
  pause: `<rect x="7" y="5" width="3.5" height="14" rx="1" fill="currentColor" stroke="none"/><rect x="13.5" y="5" width="3.5" height="14" rx="1" fill="currentColor" stroke="none"/>`,
  stop: `<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/>`,
  timer: `<circle cx="12" cy="13.5" r="7.5"/><path d="M12 13.5V9.5M9.5 2.5h5M12 3v3"/>`,
  next: `<path d="M6 6v12l8.5-6z" fill="currentColor" stroke="none"/><path d="M18 5.5v13"/>`,
  prev: `<path d="M18 6v12l-8.5-6z" fill="currentColor" stroke="none"/><path d="M6 5.5v13"/>`,
  skip: `<path d="M5 6.5v11l7-5.5z" fill="currentColor" stroke="none"/><path d="M12 6.5v11l7-5.5z" fill="currentColor" stroke="none"/>`,

  /* ── Clipboard / slides / text ────────────────────────────────────── */
  paste: `<path d="M9 5H5.5v16.5h13V5H15"/><rect x="8.5" y="2.5" width="7" height="4" rx="1.2"/><path d="M9 12h6M9 16h6"/>`,
  cut: `<circle cx="6" cy="6.5" r="2.5"/><circle cx="6" cy="17.5" r="2.5"/><path d="m8.2 7.8 11.3 10.7M19.5 6 8.2 16.2"/>`,
  copy: `<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 4.5H6A1.5 1.5 0 0 0 4.5 6v9.5"/>`,
  formatPainter: `<rect x="3.5" y="4" width="12" height="6" rx="1.5"/><path d="M15.5 7h3.5v5.5H10v4.5"/><rect x="8" y="17" width="4" height="4" rx="1"/>`,
  newSlide: `<rect x="2.5" y="5" width="12" height="14" rx="2"/><path d="M18 8.5v7M14.5 12h7"/>`,
  layout: `<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M9.5 9v11"/>`,
  reset: `<path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 3.5V9h-5.5"/>`,
  section: `<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M7 13.5h6M7 16.5h4"/>`,
  bold: `<path d="M8 4h4.5a4 4 0 0 1 0 8H8zM8 12h5.5a4 4 0 0 1 0 8H8z" stroke-width="2"/>`,
  italic: `<path d="M10 20 14.5 4" stroke-width="2.6"/><path d="M11.5 4h5M7.5 20h5"/>`,
  underline: `<path d="M7 4v7.5a5 5 0 0 0 10 0V4"/><path d="M5 20h14"/>`,
  strike: `<path d="M5.5 12h13"/><path d="M9 5.5 15 18.5"/>`,
  fontColor: `<path d="M5 15 11.5 4 18 15"/><path d="M7.8 11h7.4"/><rect x="3.5" y="18.5" width="17" height="3" rx="1.2" fill="currentColor" stroke="none"/>`,
  highlight: `<path d="M6.5 16.5 10 13l3.5 3.5-3.5 3.5z"/><path d="m9 12.5 3.5-3.5a1.5 1.5 0 0 1 2 0l2 2a1.5 1.5 0 0 1 0 2L13 16.5"/><path d="M3.5 20.5h17" stroke-width="2.6"/>`,
  superscript: `<path d="M4 20h10"/><rect x="15.5" y="3.5" width="5" height="5" rx="1"/>`,
  subscript: `<path d="M4 4h10"/><rect x="15.5" y="15.5" width="5" height="5" rx="1"/>`,
  alignLeft: `<path d="M4 6h16M4 12h10M4 18h14"/>`,
  alignCenter: `<path d="M4 6h16M7 12h10M5 18h14"/>`,
  alignRight: `<path d="M4 6h16M10 12h10M6 18h14"/>`,
  alignJustify: `<path d="M4 6h16M4 12h16M4 18h16"/>`,
  bullets: `<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.3" fill="currentColor" stroke="none"/><circle cx="4.5" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="4.5" cy="18" r="1.3" fill="currentColor" stroke="none"/>`,
  numbering: `<rect x="3" y="4.5" width="3" height="3" rx=".6"/><rect x="3" y="10.5" width="3" height="3" rx=".6"/><rect x="3" y="16.5" width="3" height="3" rx=".6"/><path d="M9.5 6h10.5M9.5 12h10.5M9.5 18h10.5"/>`,
  lineSpacing: `<path d="M3.5 5.5h10M3.5 12h10M3.5 18.5h10"/><path d="M18 4v16M15.5 7.2 18 4.5l2.5 2.7M15.5 16.8 18 19.5l2.5-2.7"/>`,
  textDirection: `<path d="M3.5 6h9M3.5 12h9M3.5 18h5"/><path d="M18.5 4v14M15.5 15 18.5 18l3-3"/>`,
  textBox: `<rect x="3" y="4.5" width="18" height="15" rx="2"/><path d="M7 9h7M7 12.5h5"/><path d="M16.5 8.5v8"/>`,
  wordart: `<path d="M4 19 9.5 6 15 19"/><path d="M6.2 14.5h6.6"/><path d="m18.5 5.5.9 2 2.1.3-1.5 1.5.3 2.1-1.8-1-1.8 1 .3-2.1-1.5-1.5 2.1-.3z" fill="currentColor" stroke="none"/>`,
  link: `<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.3 1.3"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.3-1.3"/>`,
  headerFooter: `<rect x="4" y="3.5" width="16" height="17" rx="2"/><path d="M4 8h16M4 16h16"/>`,
  date: `<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/><circle cx="12" cy="15" r="1.3" fill="currentColor" stroke="none"/>`,
  equation: `<path d="M3.5 12.5H6l2.5 6.5L12 4h8.5"/><path d="m14.5 11 4 5M18.5 11l-4 5"/>`,

  /* ── Insert / media ───────────────────────────────────────────────── */
  picture: `<rect x="3" y="4.5" width="18" height="15" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m4 18 5.5-6 4 4 3-3 4.5 5"/>`,
  image: `<rect x="3.5" y="3.5" width="17" height="17" rx="2"/><circle cx="12" cy="10" r="3"/><path d="M6.5 19c1.2-3 3-4.3 5.5-4.3s4.3 1.3 5.5 4.3"/>`,
  shapes: `<rect x="3" y="3.5" width="8" height="8" rx="1"/><circle cx="17" cy="7.5" r="4"/><path d="M7.5 13 3 21h9z"/>`,
  table: `<rect x="3" y="4.5" width="18" height="15" rx="2"/><path d="M3 9.5h18M3 14.5h18M9 9.5V19.5M15 9.5V19.5"/>`,
  chart: `<path d="M4 3.5v17h16.5"/><rect x="7" y="12.5" width="3" height="7" rx=".8" fill="currentColor" stroke="none"/><rect x="12" y="9" width="3" height="10.5" rx=".8" fill="currentColor" stroke="none"/><rect x="17" y="5.5" width="3" height="14" rx=".8" fill="currentColor" stroke="none"/>`,
  icons: `<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><circle cx="17" cy="7" r="3.5"/><path d="M7 13.5 10.5 21H3.5z" fill="currentColor" stroke="none"/><rect x="13.5" y="13.5" width="7" height="7" rx="3.5" fill="currentColor" stroke="none"/>`,
  smartart: `<rect x="3" y="9" width="5" height="6" rx="1"/><rect x="16" y="3" width="5" height="5" rx="1"/><rect x="16" y="16" width="5" height="5" rx="1"/><path d="M8 12h3.5V5.5H16M11.5 12v6.5H16"/>`,
  video: `<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10.5 5-3v9l-5-3z"/>`,
  audio: `<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path d="M15 8.5a5 5 0 0 1 0 7M18 6a9 9 0 0 1 0 12"/>`,
  brush: `<path d="m14 4 6 6-9 9H5v-6z"/><path d="M4 21c1.6 0 2.5-1.4 2.5-3"/>`,
  palette: `<path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 2-2 0-2 1.5-2.5 2.5-2.5H19a3 3 0 0 0 2-3A9 9 0 0 0 12 3z"/><circle cx="8" cy="9" r="1.3" fill="currentColor" stroke="none"/><circle cx="12" cy="7" r="1.3" fill="currentColor" stroke="none"/><circle cx="16" cy="9.5" r="1.3" fill="currentColor" stroke="none"/>`,

  /* ── Shapes / format ──────────────────────────────────────────────── */
  arrange: `<path d="M3 5.5h18M3 18.5h18"/><rect x="6" y="8.5" width="5" height="7" rx="1"/><circle cx="16" cy="12" r="3.5"/>`,
  quickStyles: `<rect x="3" y="4" width="11" height="16" rx="2"/><path d="m18.5 9.5.9 2 2.1.3-1.5 1.5.3 2.1-1.8-1-1.8 1 .3-2.1-1.5-1.5 2.1-.3z" fill="currentColor" stroke="none"/>`,
  shapeFill: `<rect x="3.5" y="3.5" width="17" height="17" rx="2" fill="currentColor"/>`,
  shapeOutline: `<rect x="3.5" y="3.5" width="17" height="17" rx="2" stroke-width="2.6"/>`,
  shapeEffects: `<rect x="3.5" y="3.5" width="13" height="13" rx="2"/><path d="M8 20.5h12.5V8"/>`,
  shadow: `<rect x="6.5" y="6.5" width="14" height="14" rx="2" fill="currentColor" stroke="none"/><rect x="2.5" y="2.5" width="14" height="14" rx="2"/>`,
  gradient: `<rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M3.5 14.5 14.5 3.5M8.5 20.5 20.5 8.5M15 20.5l5.5-5.5"/>`,
  transparency: `<rect x="3.5" y="3.5" width="17" height="17" rx="2"/><rect x="3.5" y="3.5" width="8.5" height="8.5" rx="1" fill="currentColor" stroke="none"/><rect x="12" y="12" width="8.5" height="8.5" rx="1" fill="currentColor" stroke="none"/>`,
  stack: `<rect x="3" y="9" width="12" height="12" rx="1.5"/><path d="M6.5 6h9a2 2 0 0 1 2 2v9"/><path d="M10 3h7a2.5 2.5 0 0 1 2.5 2.5v7"/>`,
  bringForward: `<rect x="2.5" y="8" width="12" height="12" rx="1.5"/><path d="M18 12V3M14.5 6.5 18 3l3.5 3.5"/>`,
  sendBackward: `<rect x="9.5" y="4" width="12" height="12" rx="1.5"/><path d="M6 12v9M2.5 17.5 6 21l3.5-3.5"/>`,
  group: `<path d="M3 7V3h4M17 3h4v4M21 17v4h-4M7 21H3v-4"/><rect x="8" y="8" width="8" height="8" rx="1"/>`,
  ungroup: `<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><path d="M12 4v3M12 17v3M4 12h3M17 12h3"/>`,
  rotate: `<path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 3.5V9h-5.5"/><rect x="9.5" y="9.5" width="5" height="5" rx="1"/>`,
  align: `<path d="M4 3v18"/><rect x="7" y="5" width="11" height="4.5" rx="1"/><rect x="7" y="14.5" width="7" height="4.5" rx="1"/>`,
  width: `<path d="M3 6v12M21 6v12"/><path d="M5 12h14M8 9l-3 3 3 3M16 9l3 3-3 3"/>`,
  height: `<path d="M6 3h12M6 21h12"/><path d="M12 5v14M9 8l3-3 3 3M9 16l3 3 3-3"/>`,
  lock: `<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8.5 10V7.5a3.5 3.5 0 0 1 7 0V10"/>`,
  selectionPane: `<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18"/><path d="M6.5 13h8M6.5 16.5h5"/>`,

  /* ── Themes / design / view ───────────────────────────────────────── */
  theme: `<rect x="3" y="3" width="8" height="8" rx="1.5" fill="currentColor" stroke="none"/><rect x="13" y="3" width="8" height="8" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/><circle cx="17" cy="17" r="4"/>`,
  variant: `<rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5" fill="currentColor" stroke="none"/><rect x="13" y="3" width="8" height="8" rx="1.5" fill="currentColor" stroke="none"/><rect x="13" y="13" width="8" height="8" rx="1.5"/>`,
  slideSize: `<rect x="4" y="3.5" width="16" height="9" rx="1.5"/><path d="M4 16.5h16M7 14.5l-3 2 3 2M17 14.5l3 2-3 2"/>`,
  background: `<rect x="3" y="4.5" width="18" height="15" rx="2"/><path d="M3 19.5 21 4.5v15z" fill="currentColor" stroke="none"/>`,
  designIdeas: `<path d="M9.5 17.5h5M10 20.5h4"/><path d="M12 3a6 6 0 0 0-3.5 10.8v3.7h7v-3.7A6 6 0 0 0 12 3z"/><path d="M19.5 3v3M18 4.5h3"/>`,
  formatPane: `<rect x="3" y="3.5" width="18" height="17" rx="2"/><path d="M14.5 3.5v17"/><path d="M6.5 8h4M6.5 12h4M6.5 16h4"/>`,
  gridlines: `<rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M3 9.3h18M3 14.6h18M9 4v16M15 4v16"/>`,
  normalView: `<rect x="2.5" y="3.5" width="6" height="17" rx="1.5"/><rect x="11" y="3.5" width="10.5" height="17" rx="1.5"/>`,
  sorterView: `<rect x="3" y="4" width="7.5" height="6" rx="1"/><rect x="13.5" y="4" width="7.5" height="6" rx="1"/><rect x="3" y="14" width="7.5" height="6" rx="1"/><rect x="13.5" y="14" width="7.5" height="6" rx="1"/>`,
  readingView: `<rect x="5" y="3.5" width="14" height="17" rx="1.5"/><path d="M8.5 8h7M8.5 12h7M8.5 16h4"/>`,
  notes: `<path d="M6 3.5h8l4 4v13H6z"/><path d="M14 3.5v4h4"/><path d="M9 12h6M9 15.5h6"/>`,
  zoomIn: `<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5M10.5 8v5M8 10.5h5"/>`,
  zoomOut: `<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5M8 10.5h5"/>`,
  fit: `<rect x="3" y="4" width="18" height="16" rx="2"/><rect x="7.5" y="8.5" width="9" height="7" rx="1"/>`,
  dark: `<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" fill="currentColor" stroke="none"/>`,
  light: `<circle cx="12" cy="12" r="4" fill="currentColor" stroke="none"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.2 5.2l1.5 1.5M17.3 17.3l1.5 1.5M18.8 5.2l-1.5 1.5M6.7 17.3l-1.5 1.5"/>`,

  /* ── Transitions / animations ─────────────────────────────────────── */
  transition: `<rect x="2.5" y="6" width="7" height="9" rx="1"/><rect x="14.5" y="9" width="7" height="9" rx="1"/><path d="M9.5 10.5h4M11.5 8.7l2 1.8-2 1.8"/>`,
  morph: `<circle cx="6" cy="12" r="3.5"/><rect x="14" y="8" width="8" height="8" rx="2"/><path d="M10.5 12h3M11.8 10.2l1.7 1.8-1.7 1.8"/>`,
  fade: `<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="7" cy="17" r=".9" fill="currentColor" stroke="none"/><circle cx="10" cy="14" r=".9" fill="currentColor" stroke="none"/><circle cx="13" cy="11" r=".9" fill="currentColor" stroke="none"/><circle cx="16" cy="8" r=".9" fill="currentColor" stroke="none"/>`,
  push: `<rect x="3" y="4" width="9" height="16" rx="1.5"/><path d="M15 12h5.5M18 9.5l2.5 2.5-2.5 2.5"/>`,
  wipe: `<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 12h18"/><path d="M3 12h18v8H3z" fill="currentColor" stroke="none"/>`,
  split: `<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16"/>`,
  cover: `<rect x="6" y="3.5" width="15" height="11" rx="1.5"/><rect x="3" y="8.5" width="14" height="11" rx="1.5"/>`,
  zoom: `<rect x="3" y="4" width="18" height="16" rx="2"/><rect x="8" y="8.5" width="8" height="7" rx="1"/><path d="M8 8.5 5.5 6M16 15.5l2.5 2.5"/>`,
  animation: `<rect x="3" y="4" width="14" height="11" rx="1.5"/><path d="m18.5 13.5.9 2 2.1.3-1.5 1.5.3 2.1-1.8-1-1.8 1 .3-2.1-1.5-1.5 2.1-.3z" fill="currentColor" stroke="none"/>`,
  entrance: `<rect x="4" y="7" width="16" height="13" rx="2"/><path d="M12 2.5v6M9 6l3 3 3-3"/>`,
  emphasis: `<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m12 7.5 1.4 2.9 3.1.4-2.3 2.2.6 3.2-2.8-1.5-2.8 1.5.6-3.2-2.3-2.2 3.1-.4z" fill="currentColor" stroke="none"/>`,
  exit: `<rect x="4" y="9" width="16" height="12" rx="2"/><path d="M12 7V2M9 5l3-3 3 3"/>`,
  motionPath: `<path d="M4 19c5 0 6-9 12-10"/><circle cx="4" cy="19" r="1.8"/><circle cx="18" cy="7" r="1.8"/>`,
  timing: `<circle cx="9" cy="13" r="6.5"/><path d="M9 9.5V13l2.5 1.5"/><path d="M16.5 4.5h5M16.5 8h3"/>`,
  animationPane: `<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 8.5h18"/><path d="m10 11.5 4.5 3-4.5 3z" fill="currentColor" stroke="none"/>`,

  /* ── Slide show / presenter ───────────────────────────────────────── */
  playStart: `<path d="M8 5v14" stroke-width="2.4"/><path d="M11 5.5v13L20 12z" fill="currentColor" stroke="none"/>`,
  playCurrent: `<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M10 8.5v7l6-3.5z" fill="currentColor" stroke="none"/>`,
  presenter: `<rect x="9.5" y="3.5" width="11.5" height="8" rx="1.5"/><circle cx="5.5" cy="7" r="2.5"/><path d="M2.5 20.5V19a3 3 0 0 1 6 0v1.5"/>`,
  rehearse: `<rect x="2.5" y="4" width="11" height="9" rx="1.5"/><circle cx="16.5" cy="16" r="5"/><path d="M16.5 13.2V16l2.2 1.4"/>`,
  hideSlide: `<path d="M2.5 12s3.5-5.5 9.5-5.5S21.5 12 21.5 12s-3.5 5.5-9.5 5.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.5"/><path d="M5 4.5 19 19.5"/>`,
  setupShow: `<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m8 12 3 3 5.5-6"/>`,
  black: `<rect x="3.5" y="3.5" width="17" height="11.5" rx="1.5" fill="currentColor" stroke="none"/><path d="M12 15v5M8 20.5h8"/>`,
  white: `<rect x="3.5" y="3.5" width="17" height="11.5" rx="1.5"/><path d="M12 15v5M8 20.5h8"/>`,
  allSlides: `<rect x="3" y="3.5" width="7" height="6" rx="1"/><rect x="14" y="3.5" width="7" height="6" rx="1"/><rect x="3" y="14" width="7" height="6" rx="1"/><path d="m15 14.5 5.5 3-5.5 3z" fill="currentColor" stroke="none"/>`,
  laser: `<path d="M4.5 19.5 14 10" stroke-width="2.4"/><circle cx="17.5" cy="6.5" r="3" fill="currentColor" stroke="none"/>`,
  pen: `<path d="M12 3.5 6.5 16.5l5.5-3 5.5 3z"/><path d="M12 13.5v7"/>`,
  highlighter: `<path d="M4 20.5h16" stroke-width="2.6"/><path d="m6.5 16.5 8.5-8.5 3 3-8.5 8.5H6.5z"/>`,
  eraser: `<path d="M7.5 18.5H4a1.5 1.5 0 0 1-1.5-1.5v-2L13 2.5 20.5 10 12 18.5z"/><path d="M8 20.5h12"/>`,
  lasso: `<path d="M12 3.5c4.7 0 8.5 2.6 8.5 5.8S16.7 15 12 15 3.5 12.5 3.5 9.3 7.3 3.5 12 3.5z"/><path d="M9 14.7c0 2.8 1.3 3.9 2.6 4.6"/><circle cx="11" cy="20.2" r="1.4"/>`,
  ruler: `<path d="M3 16.5 16.5 3l4.5 4.5L7.5 21z"/><path d="m7.5 12 2 2M10.5 9l2 2M13.5 6l2 2"/>`,
  cursor: `<path d="M5.5 3.5 18 13.5l-5.3 1L10 20z"/>`,
  hand: `<path d="M8 12.5V6a1.5 1.5 0 0 1 3 0v5"/><path d="M11 11V4.5a1.5 1.5 0 0 1 3 0V11"/><path d="M14 11V6.5a1.5 1.5 0 0 1 3 0V16a5 5 0 0 1-5 5h-1a5 5 0 0 1-4-2l-2.5-3.2a1.5 1.5 0 0 1 2.3-1.9L8 15"/>`,
  duplicate: `<rect x="3" y="7" width="13" height="13" rx="1.5"/><path d="M18.5 3v6M15.5 6h6"/>`,
  delete: `<path d="M4 6.5h16M9.5 6.5V4h5v2.5"/><path d="M6.5 6.5 7.5 21h9l1-14.5"/><path d="M10 10.5v6M14 10.5v6"/>`
};

const FALLBACK = `<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/>`;

/**
 * Render one icon as a complete inline SVG string.
 * Unknown names fall back to a neutral placeholder instead of throwing.
 */
export function icon(name: string, size = 16): string {
  const glyph = GLYPHS[name] ?? FALLBACK;
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${glyph}</svg>`;
}

/** Every implemented icon key, in ribbon order. */
export const ICON_NAMES: string[] = Object.keys(GLYPHS);
