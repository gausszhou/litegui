/**
 * FigCraft 图标集：统一 24×24 线性图标（品牌 logo 为 32×32）。
 *
 * 所有线宽 1.6、端点与拐角圆角；颜色一律走 `currentColor`，因此同一份标记
 * 既能用在深色主题的工具栏，也能用在浅色主题的面板与检查器里，无需切换资源。
 * 少数“实心”图标（play、pause、starFilled、cursor、move…）用
 * `fill="currentColor"` 且不带描边，保持与线性图标同一套视觉密度。
 */
const stroke = 'fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"';

export const icons: Record<string, string> = {
  /* ── 品牌 ───────────────────────────────────────────── */
  logo: `<svg viewBox="0 0 32 32" aria-hidden="true">
    <defs>
      <linearGradient id="fc-logo-grad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#a78bfa"/>
        <stop offset="0.55" stop-color="#8b5cf6"/>
        <stop offset="1" stop-color="#6d28d9"/>
      </linearGradient>
    </defs>
    <rect x="1" y="1" width="30" height="30" rx="8.4" fill="url(#fc-logo-grad)"/>
    <path d="M11.6 24V8.6h8.8" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M11.6 15.8h6" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round"/>
    <circle cx="22.2" cy="21.6" r="2.2" fill="#fff" opacity=".92"/>
  </svg>`,
  figma: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.9H9.3a2.7 2.7 0 0 0 0 5.4H12Z" fill="currentColor"/><path d="M12 3.9h2.7a2.7 2.7 0 0 1 0 5.4H12Z" fill="currentColor"/><path d="M12 9.3H9.3a2.7 2.7 0 0 0 0 5.4H12Z" fill="currentColor"/><circle cx="14.7" cy="12" r="2.7" fill="currentColor"/><path d="M12 14.7H9.3a2.7 2.7 0 0 0 0 5.4H12Z" fill="currentColor"/></svg>`,
  github: `<svg viewBox="0 0 24 24" aria-hidden="true"><g transform="translate(2 2) scale(1.25)" fill="currentColor"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z"/></g></svg>`,
  discord: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.6 6.4a13.4 13.4 0 0 1 6.8 0c2.3 3 3 6.1 2.5 9.2a13.8 13.8 0 0 1-4.2 2.2l-.7-1.2a9.6 9.6 0 0 0 1.7-1l-.4-.3a9.8 9.8 0 0 1-9.4 0l-.4.3a9.6 9.6 0 0 0 1.7 1l-.7 1.2A13.8 13.8 0 0 1 3.9 15.6C3.4 12.5 4.1 9.4 6.4 6.4Z" ${stroke}/><circle cx="9.6" cy="12.6" r="1.3" fill="currentColor"/><circle cx="14.4" cy="12.6" r="1.3" fill="currentColor"/></svg>`,

  /* ── 工具 / 画布 ─────────────────────────────────────── */
  move: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.2 18.6 12l-5.4 1.4 2.5 6.2-2.6 1-2.5-6.2L6 18.2Z" fill="currentColor"/></svg>`,
  cursor: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.2 18.6 12l-5.4 1.4 2.5 6.2-2.6 1-2.5-6.2L6 18.2Z" ${stroke}/></svg>`,
  hand: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.2 12.4V7a1.6 1.6 0 0 1 3.2 0v4.6" ${stroke}/><path d="M10.4 11.4V4.8a1.6 1.6 0 0 1 3.2 0v6.6" ${stroke}/><path d="M13.6 11.6V6.4a1.6 1.6 0 0 1 3.2 0v5.2" ${stroke}/><path d="M16.8 10.4a1.6 1.6 0 0 1 3.2 0v6.6c0 2.9-2.2 5.2-5 5.2-2 0-3.4-.8-4.6-2.4l-3.4-4.2a1.5 1.5 0 0 1 2.2-2l1.6 1.6" ${stroke}/></svg>`,
  frame: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3.2v17.6M16 3.2v17.6M3.2 8h17.6M3.2 16h17.6" ${stroke}/></svg>`,
  rect: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.4" y="5" width="17.2" height="14" rx="1.2" ${stroke}/></svg>`,
  ellipse: `<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="12" rx="8.6" ry="7.2" ${stroke}/></svg>`,
  line: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.6 19.4 19.4 4.6" ${stroke}/><circle cx="4.6" cy="19.4" r="1.5" ${stroke}/><circle cx="19.4" cy="4.6" r="1.5" ${stroke}/></svg>`,
  pen: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.8 3.4h8.4l2.4 9.2L12 21 5.4 12.6Z" ${stroke}/><circle cx="12" cy="11" r="1.7" ${stroke}/><path d="M12 12.7v4.6" ${stroke}/></svg>`,
  text: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.2 6.8V4.4h13.6v2.4M12 4.4v15.2M8.8 19.6h6.4" ${stroke}/></svg>`,
  comment: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.2 5.2h15.6v10.4h-7.4L8 19.4v-3.8H4.2Z" ${stroke}/></svg>`,
  cursorChat: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.6 3.2 14.8 9.4l-3.8.9 1.8 4.6-2 .8-1.8-4.6-3.2 2.8Z" ${stroke}/><path d="M14.6 15.2h6v4.6h-2.8l-1.8 1.8v-1.8h-1.4Z" ${stroke}/></svg>`,
  zoomIn: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.6" cy="10.6" r="6.4" ${stroke}/><path d="m15.4 15.4 4.4 4.4M10.6 7.6v6M7.6 10.6h6" ${stroke}/></svg>`,
  zoomOut: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.6" cy="10.6" r="6.4" ${stroke}/><path d="m15.4 15.4 4.4 4.4M7.6 10.6h6" ${stroke}/></svg>`,
  fit: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.6 9V3.6h5.4M15 3.6h5.4V9M20.4 15v5.4H15M9 20.4H3.6V15" ${stroke}/><rect x="8.4" y="8.4" width="7.2" height="7.2" rx="1" ${stroke} opacity="0.6"/></svg>`,
  rotate: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.4 12a7.4 7.4 0 1 1-2.4-5.4" ${stroke}/><path d="M19.8 3.6v4.8H15" ${stroke}/></svg>`,
  reset: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.6 12a7.4 7.4 0 1 0 2.4-5.4" ${stroke}/><path d="M4.2 3.6v4.8h4.8" ${stroke}/></svg>`,
  measure: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.6 14.4 14.4 3.6l6 6L9.6 20.4Z" ${stroke}/><path d="m6.4 14.6 1.8-1.8M9.6 11.4l1.8-1.8M12.8 8.2l1.8-1.8" ${stroke}/></svg>`,
  distance: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.4 5v14M20.6 5v14" ${stroke}/><path d="M6 12h12" stroke-dasharray="2.4 2.6" ${stroke}/><path d="m8.4 9.6-2.4 2.4 2.4 2.4M15.6 9.6l2.4 2.4-2.4 2.4" ${stroke}/></svg>`,
  trail: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.2 17.4c3.4 0 3.8-4.4 7.2-4.4s4.4-3.6 8.4-3.6" stroke-dasharray="2.6 2.8" ${stroke}/><circle cx="4.2" cy="17.4" r="1.7" ${stroke}/><circle cx="19.6" cy="9.4" r="1.7" ${stroke}/></svg>`,

  /* ── 对象 / 结构 ─────────────────────────────────────── */
  component: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.8 3.4 3.4L12 9.6 8.6 6.2Z" ${stroke}/><path d="m18.2 9 3 3-3 3-3-3Z" ${stroke}/><path d="m5.8 9 3 3-3 3-3-3Z" ${stroke}/><path d="m12 14.4 3.4 3.4L12 21.2l-3.4-3.4Z" ${stroke}/></svg>`,
  instance: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3.2 8.8 8.8L12 20.8 3.2 12Z" ${stroke}/></svg>`,
  componentSet: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.8" y="2.8" width="18.4" height="18.4" rx="1.8" stroke-dasharray="2.6 2.6" ${stroke}/><path d="m12 7.4 4.6 4.6-4.6 4.6-4.6-4.6Z" ${stroke}/></svg>`,
  group: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.2 7.6V3.2h4.4M16.4 3.2h4.4v4.4M20.8 16.4v4.4h-4.4M7.6 20.8H3.2v-4.4" ${stroke}/><rect x="7.4" y="7.4" width="9.2" height="9.2" rx="1.2" ${stroke}/></svg>`,
  slice: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.2 8V3.2h4.8M16 3.2h4.8V8M20.8 16v4.8H16M8 20.8H3.2V16" ${stroke}/></svg>`,
  detach: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.8 3.4 3.4 9.8l4.6 4.6 6.4-6.4Z" ${stroke}/><path d="m14.6 14.6 6 6M15.8 20.6h4.8V15.8" ${stroke}/></svg>`,
  hierarchy: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8.8" y="2.8" width="6.4" height="4.6" rx="1" ${stroke}/><rect x="2.6" y="16.6" width="6.4" height="4.6" rx="1" ${stroke}/><rect x="15" y="16.6" width="6.4" height="4.6" rx="1" ${stroke}/><path d="M12 7.4v3.2M5.8 16.6v-3.4h12.4v3.4" ${stroke}/></svg>`,
  swap: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.2 8.4h14.6M15.4 5l3.4 3.4-3.4 3.4" ${stroke}/><path d="M19.8 15.6H5.2M8.6 12.2 5.2 15.6l3.4 3.4" ${stroke}/></svg>`,
  link: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.2 13.8a4.2 4.2 0 0 0 5.9 0l2.4-2.4a4.2 4.2 0 0 0-5.9-5.9l-1.3 1.3" ${stroke}/><path d="M13.8 10.2a4.2 4.2 0 0 0-5.9 0l-2.4 2.4a4.2 4.2 0 0 0 5.9 5.9l1.3-1.3" ${stroke}/></svg>`,
  unlink: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13.8a4.2 4.2 0 0 0 5.9 0l2.4-2.4a4.2 4.2 0 0 0-5.9-5.9" ${stroke}/><path d="M14 10.2a4.2 4.2 0 0 0-5.9 0l-2.4 2.4a4.2 4.2 0 0 0 5.9 5.9" ${stroke}/><path d="m3.4 3.4 17.2 17.2" ${stroke}/></svg>`,
  layers: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3.2 8.8 4.6L12 12.4 3.2 7.8Z" ${stroke}/><path d="m3.2 12.4 8.8 4.6 8.8-4.6M3.2 16.8l8.8 4.6 8.8-4.6" ${stroke}/></svg>`,
  pages: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="3.2" width="12" height="14.4" rx="1.4" ${stroke}/><path d="M5 6.6v12.4a1.8 1.8 0 0 0 1.8 1.8h9" ${stroke}/></svg>`,
  assets: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.2" y="3.2" width="7.6" height="7.6" rx="1.4" ${stroke}/><rect x="13.2" y="3.2" width="7.6" height="7.6" rx="1.4" ${stroke}/><rect x="3.2" y="13.2" width="7.6" height="7.6" rx="1.4" ${stroke}/><rect x="13.2" y="13.2" width="7.6" height="7.6" rx="1.4" ${stroke}/></svg>`,
  variables: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.6 3.4H8.2A2.6 2.6 0 0 0 5.6 6v3.4L4 12l1.6 2.6V18a2.6 2.6 0 0 0 2.6 2.6h1.4" ${stroke}/><path d="M14.4 3.4h1.4A2.6 2.6 0 0 1 18.4 6v3.4L20 12l-1.6 2.6V18a2.6 2.6 0 0 1-2.6 2.6h-1.4" ${stroke}/></svg>`,

  /* ── 布局 / 自动布局 ─────────────────────────────────── */
  layoutRow: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.2" y="6.2" width="17.6" height="11.6" rx="1.6" ${stroke}/><rect x="6.4" y="9.2" width="4.6" height="5.6" rx="0.8" ${stroke}/><rect x="13" y="9.2" width="4.6" height="5.6" rx="0.8" ${stroke}/></svg>`,
  layoutColumn: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.2" y="3.2" width="11.6" height="17.6" rx="1.6" ${stroke}/><rect x="9.2" y="6.4" width="5.6" height="4.6" rx="0.8" ${stroke}/><rect x="9.2" y="13" width="5.6" height="4.6" rx="0.8" ${stroke}/></svg>`,
  layoutWrap: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.2" y="3.6" width="17.6" height="16.8" rx="1.6" ${stroke}/><rect x="6.4" y="6.6" width="5" height="4" rx="0.8" ${stroke}/><rect x="13" y="6.6" width="5" height="4" rx="0.8" ${stroke}/><rect x="6.4" y="13.2" width="5" height="4" rx="0.8" ${stroke}/></svg>`,
  layoutGrid: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.2" y="3.6" width="17.6" height="16.8" rx="1.6" ${stroke}/><rect x="6.6" y="7" width="4.4" height="4.4" rx="0.8" ${stroke}/><rect x="13" y="7" width="4.4" height="4.4" rx="0.8" ${stroke}/><rect x="6.6" y="12.6" width="4.4" height="4.4" rx="0.8" ${stroke}/><rect x="13" y="12.6" width="4.4" height="4.4" rx="0.8" ${stroke}/></svg>`,
  padding: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.8" y="3.4" width="18.4" height="17.2" rx="1.4" ${stroke}/><rect x="7.4" y="8" width="9.2" height="8" rx="1" stroke-dasharray="2.4 2.4" ${stroke}/></svg>`,
  gap: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.6" y="7.4" width="6.6" height="9.2" rx="1" ${stroke}/><rect x="14.8" y="7.4" width="6.6" height="9.2" rx="1" ${stroke}/><path d="M9.6 12h4.8M11 10.4 9.4 12l1.6 1.6M13 10.4 14.6 12 13 13.6" ${stroke}/></svg>`,
  cornerRadius: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.4 20.6V11a7.6 7.6 0 0 1 7.6-7.6h9.6" ${stroke}/><circle cx="3.4" cy="20.6" r="1.2" fill="currentColor"/><circle cx="20.6" cy="3.4" r="1.2" fill="currentColor"/></svg>`,
  grid: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.4" y="3.4" width="17.2" height="17.2" rx="1.4" ${stroke}/><path d="M3.4 9.2h17.2M3.4 14.8h17.2M9.2 3.4v17.2M14.8 3.4v17.2" ${stroke} opacity="0.6"/></svg>`,
  pattern: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6.5" cy="6.5" r="1.4" fill="currentColor"/><circle cx="12" cy="6.5" r="1.4" fill="currentColor"/><circle cx="17.5" cy="6.5" r="1.4" fill="currentColor"/><circle cx="6.5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="17.5" cy="12" r="1.4" fill="currentColor"/><circle cx="6.5" cy="17.5" r="1.4" fill="currentColor"/><circle cx="12" cy="17.5" r="1.4" fill="currentColor"/><circle cx="17.5" cy="17.5" r="1.4" fill="currentColor"/></svg>`,

  /* ── 对齐 / 分布 ─────────────────────────────────────── */
  alignLeft: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.4 3.6v16.8" ${stroke}/><rect x="7" y="6.4" width="12.2" height="4.4" rx="0.8" ${stroke}/><rect x="7" y="13.2" width="8" height="4.4" rx="0.8" ${stroke}/></svg>`,
  alignCenterH: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.6v16.8" ${stroke}/><rect x="4.4" y="6.4" width="15.2" height="4.4" rx="0.8" ${stroke}/><rect x="7" y="13.2" width="10" height="4.4" rx="0.8" ${stroke}/></svg>`,
  alignRight: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.6 3.6v16.8" ${stroke}/><rect x="4.8" y="6.4" width="12.2" height="4.4" rx="0.8" ${stroke}/><rect x="9" y="13.2" width="8" height="4.4" rx="0.8" ${stroke}/></svg>`,
  alignTop: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.6 3.4h16.8" ${stroke}/><rect x="6.4" y="7" width="4.4" height="12.2" rx="0.8" ${stroke}/><rect x="13.2" y="7" width="4.4" height="8" rx="0.8" ${stroke}/></svg>`,
  alignCenterV: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.6 12h16.8" ${stroke}/><rect x="6.4" y="4.4" width="4.4" height="15.2" rx="0.8" ${stroke}/><rect x="13.2" y="7" width="4.4" height="10" rx="0.8" ${stroke}/></svg>`,
  alignBottom: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.6 20.6h16.8" ${stroke}/><rect x="6.4" y="4.8" width="4.4" height="12.2" rx="0.8" ${stroke}/><rect x="13.2" y="9" width="4.4" height="8" rx="0.8" ${stroke}/></svg>`,
  distributeH: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.2 4v16M20.8 4v16" ${stroke}/><rect x="6.4" y="7.2" width="4.2" height="9.6" rx="0.8" ${stroke}/><rect x="13.4" y="7.2" width="4.2" height="9.6" rx="0.8" ${stroke}/></svg>`,
  distributeV: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3.2h16M4 20.8h16" ${stroke}/><rect x="7.2" y="6.4" width="9.6" height="4.2" rx="0.8" ${stroke}/><rect x="7.2" y="13.4" width="9.6" height="4.2" rx="0.8" ${stroke}/></svg>`,

  /* ── 排版 ────────────────────────────────────────────── */
  textAlignLeft: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.2h16M4 12h10.4M4 17.8h13.4" ${stroke}/></svg>`,
  textAlignCenter: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.2h16M6.8 12h10.4M5.4 17.8h13.2" ${stroke}/></svg>`,
  textAlignRight: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.2h16M9.6 12h10.4M6.6 17.8h13.4" ${stroke}/></svg>`,
  textAlignJustify: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.2h16M4 12h16M4 17.8h16" ${stroke}/></svg>`,
  bold: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.4 4.2h5.8a3.7 3.7 0 0 1 0 7.4H7.4Z" ${stroke}/><path d="M7.4 11.6h6.6a4.1 4.1 0 0 1 0 8.2H7.4Z" ${stroke}/></svg>`,
  italic: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.4 4.2h7.4M6.2 19.8h7.4M14.4 4.2 9.6 19.8" ${stroke}/></svg>`,
  underline: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.8 4.2v7.2a5.2 5.2 0 0 0 10.4 0V4.2M5.2 19.8h13.6" ${stroke}/></svg>`,
  list: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.2 6.2h11M9.2 12h11M9.2 17.8h11" ${stroke}/><circle cx="4.8" cy="6.2" r="1.2" fill="currentColor"/><circle cx="4.8" cy="12" r="1.2" fill="currentColor"/><circle cx="4.8" cy="17.8" r="1.2" fill="currentColor"/></svg>`,

  /* ── 填充 / 描边 / 效果 ──────────────────────────────── */
  fill: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7.8" fill="currentColor"/></svg>`,
  stroke: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4.2" y="4.2" width="15.6" height="15.6" rx="1.8" ${stroke}/></svg>`,
  opacity: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.4 6.6 9a7.6 7.6 0 1 0 10.8 0Z" ${stroke}/><path d="M12 20.4a7.6 7.6 0 0 0 0-11.2Z" fill="currentColor" opacity="0.85"/></svg>`,
  blend: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9.2" cy="12" r="5.8" ${stroke}/><circle cx="14.8" cy="12" r="5.8" ${stroke}/></svg>`,
  effects: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m10.6 3.2 1.5 4.6 4.6 1.5-4.6 1.5-1.5 4.6-1.5-4.6L4.5 9.3l4.6-1.5Z" ${stroke}/><path d="m17.6 13.6.9 2.7 2.7.9-2.7.9-.9 2.7-.9-2.7-2.7-.9 2.7-.9Z" ${stroke}/></svg>`,
  sparkle: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.4 13.8 10.2 20.6 12 13.8 13.8 12 20.6 10.2 13.8 3.4 12 10.2 10.2Z" fill="currentColor"/></svg>`,
  imageFill: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.2" y="4.4" width="17.6" height="15.2" rx="1.6" ${stroke}/><path d="m4.8 17.4 4.4-4.6 3.2 3.2 2.8-2.8 4.6 4.2Z" fill="currentColor" opacity="0.55"/></svg>`,
  videoFill: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.2" y="4.8" width="17.6" height="14.4" rx="1.6" ${stroke}/><path d="M10.4 8.8 15.6 12l-5.2 3.2Z" fill="currentColor"/></svg>`,

  /* ── 通用操作 ────────────────────────────────────────── */
  plus: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5.2v13.6M5.2 12h13.6" ${stroke}/></svg>`,
  minus: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.2 12h13.6" ${stroke}/></svg>`,
  close: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6.4 6.4 11.2 11.2M17.6 6.4 6.4 17.6" ${stroke}/></svg>`,
  check: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4.8 12.4 4.8 4.8L19.4 7.6" ${stroke}/></svg>`,
  checkCircle: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.6" ${stroke}/><path d="m8.2 12.2 2.8 2.8 5-5.4" ${stroke}/></svg>`,
  plusCircle: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.6" ${stroke}/><path d="M12 8.2v7.6M8.2 12h7.6" ${stroke}/></svg>`,
  minusCircle: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.6" ${stroke}/><path d="M8.2 12h7.6" ${stroke}/></svg>`,
  alert: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.6 21.2 20H2.8Z" ${stroke}/><path d="M12 9.8v4.4" ${stroke}/><circle cx="12" cy="17.4" r="1" fill="currentColor"/></svg>`,
  search: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.6" cy="10.6" r="6.2" ${stroke}/><path d="m15.2 15.2 4.6 4.6" ${stroke}/></svg>`,
  filter: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.4 5h17.2l-6.8 8.2v6.6l-3.6-2.2v-4.4Z" ${stroke}/></svg>`,
  sliders: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7.8h9.4M18.6 7.8H20M4 16.2h3.4M12.6 16.2H20" ${stroke}/><circle cx="16" cy="7.8" r="2.4" ${stroke}/><circle cx="10" cy="16.2" r="2.4" ${stroke}/></svg>`,
  more: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5.4" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="12" cy="18.6" r="1.5" fill="currentColor"/></svg>`,
  moreH: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5.4" cy="12" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="18.6" cy="12" r="1.5" fill="currentColor"/></svg>`,
  share: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="17.4" cy="6" r="2.6" ${stroke}/><circle cx="6.6" cy="12" r="2.6" ${stroke}/><circle cx="17.4" cy="18" r="2.6" ${stroke}/><path d="m9 10.7 6-3.4M9 13.3l6 3.4" ${stroke}/></svg>`,
  eye: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.8 12S6.4 5.8 12 5.8 21.2 12 21.2 12 17.6 18.2 12 18.2 2.8 12 2.8 12Z" ${stroke}/><circle cx="12" cy="12" r="2.8" ${stroke}/></svg>`,
  eyeSmall: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.4 12S6.8 6.8 12 6.8 20.6 12 20.6 12 17.2 17.2 12 17.2 3.4 12 3.4 12Z" ${stroke}/><circle cx="12" cy="12" r="2" fill="currentColor"/></svg>`,
  eyeOff: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3.4 3.6 17.2 17.2" ${stroke}/><path d="M9.8 6.6a10 10 0 0 1 2.2-.8c5.6 0 9.2 6.2 9.2 6.2a17.4 17.4 0 0 1-3.6 4.2M6.4 8.2A18 18 0 0 0 2.8 12s3.6 6.2 9.2 6.2c1 0 1.9-.2 2.8-.5" ${stroke}/><path d="M9.8 10a3 3 0 0 0 4.2 4.2" ${stroke}/></svg>`,
  lock: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.4" width="14" height="9.8" rx="1.6" ${stroke}/><path d="M8 10.4V7.8a4 4 0 0 1 8 0v2.6" ${stroke}/></svg>`,
  unlock: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.4" width="14" height="9.8" rx="1.6" ${stroke}/><path d="M8 10.4V7.8a4 4 0 0 1 7.4-2.1" ${stroke}/></svg>`,
  trash: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.4 6.6h15.2M9.4 6.6V4.2h5.2v2.4M6.6 6.6l.9 13.2h9l.9-13.2M10.2 10.4v6.2M13.8 10.4v6.2" ${stroke}/></svg>`,
  copy: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8.4" y="8.4" width="11.2" height="11.2" rx="1.4" ${stroke}/><path d="M15.6 5.2H5.2v10.4" ${stroke}/></svg>`,
  duplicate: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7.8" y="7.8" width="12.4" height="12.4" rx="1.4" ${stroke}/><rect x="3.8" y="3.8" width="12.4" height="12.4" rx="1.4" ${stroke}/></svg>`,
  undo: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.4 7.2 4.4 12l5 4.8" ${stroke}/><path d="M4.6 12h9.2a5 5 0 0 1 0 10" ${stroke}/></svg>`,
  redo: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.6 7.2 19.6 12l-5 4.8" ${stroke}/><path d="M19.4 12h-9.2a5 5 0 0 0 0 10" ${stroke}/></svg>`,
  external: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.2 3.6h6.2v6.2M20.4 3.6l-8.6 8.6" ${stroke}/><path d="M9.6 5.4H5.2A1.6 1.6 0 0 0 3.6 7v11.8a1.6 1.6 0 0 0 1.6 1.6H17a1.6 1.6 0 0 0 1.6-1.6v-4.4" ${stroke}/></svg>`,
  download: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.4v12.2M7.4 11 12 15.6 16.6 11" ${stroke}/><path d="M4 16.6v2.6a1.6 1.6 0 0 0 1.6 1.6h12.8a1.6 1.6 0 0 0 1.6-1.6v-2.6" ${stroke}/></svg>`,
  upload: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15.6V3.4M7.4 8 12 3.4 16.6 8" ${stroke}/><path d="M4 16.6v2.6a1.6 1.6 0 0 0 1.6 1.6h12.8a1.6 1.6 0 0 0 1.6-1.6v-2.6" ${stroke}/></svg>`,
  export: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4.2" y="7.8" width="15.6" height="12.6" rx="1.8" ${stroke}/><path d="M12 13.2V2.8M8.6 6.2 12 2.8l3.4 3.4" ${stroke}/></svg>`,
  target: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7.6" ${stroke}/><circle cx="12" cy="12" r="2.6" ${stroke}/><path d="M12 2.2v3M12 18.8v3M2.2 12h3M18.8 12h3" ${stroke}/></svg>`,
  settings: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18.1 9.7 20.5 10v4l-2.4.3-.2.3 1.5 2-2.8 2.8-2-1.5-.3.2-.3 2.4h-4l-.3-2.4-.3-.2-2 1.5L4.6 16.6l1.5-2-.2-.3L3.5 14v-4l2.4-.3.2-.3-1.5-2 2.8-2.8 2 1.5.3-.2L10 3.5h4l.3 2.4.3.2 2-1.5 2.8 2.8-1.5 2Z" ${stroke}/><circle cx="12" cy="12" r="3" ${stroke}/></svg>`,
  help: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.6" ${stroke}/><path d="M9.6 9.6a2.5 2.5 0 1 1 3.6 2.4c-.8.4-1.2 1-1.2 1.9v.3" ${stroke}/><circle cx="12" cy="17" r="1" fill="currentColor"/></svg>`,
  keyboard: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.8" y="6" width="18.4" height="12" rx="2" ${stroke}/><path d="M6.4 9.6h1M10.2 9.6h1M14 9.6h1M17.8 9.6h1M6.4 12.6h1M10.2 12.6h1M14 12.6h1M17.8 12.6h1M8.2 15.6h7.6" ${stroke}/></svg>`,
  command: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="7" cy="7" r="2.8" ${stroke}/><circle cx="17" cy="7" r="2.8" ${stroke}/><circle cx="7" cy="17" r="2.8" ${stroke}/><circle cx="17" cy="17" r="2.8" ${stroke}/><path d="M9.8 7h4.4M9.8 17h4.4M7 9.8v4.4M17 9.8v4.4" ${stroke}/></svg>`,

  /* ── 用户 / 协作 / 内容 ──────────────────────────────── */
  user: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.2" r="3.8" ${stroke}/><path d="M4.6 20.4c.8-3.8 3.8-6 7.4-6s6.6 2.2 7.4 6" ${stroke}/></svg>`,
  users: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9.2" cy="8.6" r="3.4" ${stroke}/><path d="M2.8 19.6c.6-3.2 3.2-5 6.4-5s5.8 1.8 6.4 5" ${stroke}/><path d="M16 5.6a3.4 3.4 0 0 1 0 6.4M17.6 14.8c2 .6 3.4 2.2 3.8 4.8" ${stroke}/></svg>`,
  avatar: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.6" ${stroke}/><circle cx="12" cy="9.8" r="2.8" ${stroke}/><path d="M6.2 18.8a6.4 6.4 0 0 1 11.6 0" ${stroke}/></svg>`,
  chat: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.4h16v9.6h-9l-3.8 3.4v-3.4H4Z" ${stroke}/><circle cx="8.8" cy="10.2" r="1" fill="currentColor"/><circle cx="12" cy="10.2" r="1" fill="currentColor"/><circle cx="15.2" cy="10.2" r="1" fill="currentColor"/></svg>`,
  bell: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16.6V10.8a6 6 0 0 1 12 0v5.8l1.8 2.2H4.2Z" ${stroke}/><path d="M9.8 19.2a2.4 2.4 0 0 0 4.4 0" ${stroke}/></svg>`,
  heart: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.4 4.8 13.2a4.6 4.6 0 0 1 6.5-6.5l.7.7.7-.7a4.6 4.6 0 0 1 6.5 6.5Z" ${stroke}/></svg>`,
  bookmark: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.4 3.4h11.2v17.2L12 16.2l-5.6 4.4Z" ${stroke}/></svg>`,
  activity: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.8 12h4.4l2.4-6.2 3.6 12.4 2.4-6.2h5.6" ${stroke}/></svg>`,
  mapPin: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21.2c4.4-4.8 6.6-8.1 6.6-10.8a6.6 6.6 0 0 0-13.2 0c0 2.7 2.2 6 6.6 10.8Z" ${stroke}/><circle cx="12" cy="10.2" r="2.4" ${stroke}/></svg>`,
  compass: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.6" ${stroke}/><path d="m15.6 8.4-2.2 5.2-5.2 2.2 2.2-5.2Z" ${stroke}/></svg>`,
  mountain: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m2.6 19.6 6.6-11.2 4 6.8 2.4-3.8 6 8.2Z" ${stroke}/><circle cx="17.8" cy="6.4" r="2" ${stroke}/></svg>`,
  clock: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.6" ${stroke}/><path d="M12 6.8V12l3.4 2" ${stroke}/></svg>`,
  home: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.6 10.4 12 3.4l8.4 7v10.2h-5.6v-5.8H9.2v5.8H3.6Z" ${stroke}/></svg>`,
  book: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6.4C10.4 4.8 8.4 4.2 5.4 4.2H3.4v13.4h2c3 0 5 .6 6.6 2.2 1.6-1.6 3.6-2.2 6.6-2.2h2V4.2h-2c-3 0-5 .6-6.6 2.2Z" ${stroke}/><path d="M12 6.4v13.4" ${stroke}/></svg>`,
  cloud: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 18.6h10.2a3.9 3.9 0 0 0 .5-7.8 5.6 5.6 0 0 0-10.7 1 3.9 3.9 0 0 0 0 6.8Z" ${stroke}/></svg>`,
  terminal: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.8" y="4.4" width="18.4" height="15.2" rx="2" ${stroke}/><path d="m6.8 9.4 3 3-3 3M12.6 15.4h4.6" ${stroke}/></svg>`,
  sun: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2" ${stroke}/><path d="M12 2.4v2.6M12 19v2.6M2.4 12h2.6M19 12h2.6M5.2 5.2l1.8 1.8M17 17l1.8 1.8M18.8 5.2 17 7M7 17l-1.8 1.8" ${stroke}/></svg>`,
  moon: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.4 14.6A8.8 8.8 0 0 1 9.4 3.6a8.6 8.6 0 1 0 11 11Z" ${stroke}/></svg>`,
  star: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8 14.3 8.8 20.7 9.2 15.7 13.2 17.4 19.4 12 15.9 6.6 19.4 8.3 13.2 3.3 9.2 9.7 8.8Z" ${stroke}/></svg>`,
  starFilled: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8 14.3 8.8 20.7 9.2 15.7 13.2 17.4 19.4 12 15.9 6.6 19.4 8.3 13.2 3.3 9.2 9.7 8.8Z" fill="currentColor"/></svg>`,
  image: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.2" y="4.4" width="17.6" height="15.2" rx="1.6" ${stroke}/><circle cx="8.6" cy="9.4" r="1.6" ${stroke}/><path d="m4.6 17.4 4.4-4.6 3.2 3.2 3-3 4.2 4.4" ${stroke}/></svg>`,
  polygon: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8 20.4 8v8L12 21.2 3.6 16V8Z" ${stroke}/></svg>`,
  play: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.4 4.6 19.4 12 7.4 19.4Z" fill="currentColor"/></svg>`,
  pause: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.6" y="4.8" width="3.6" height="14.4" rx="1.2" fill="currentColor"/><rect x="13.8" y="4.8" width="3.6" height="14.4" rx="1.2" fill="currentColor"/></svg>`,
  present: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.8" y="4" width="18.4" height="12.8" rx="1.6" ${stroke}/><path d="M10.4 7.8 15 10.4l-4.6 2.6Z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/><path d="M12 16.8v3.4M8.4 20.2h7.2" ${stroke}/></svg>`,
  prototype: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m13.6 2.6-8.4 11.6h6.2l-1 7.2 8.4-11.6h-6.2Z" ${stroke}/></svg>`,
  dev: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8.8 7.8-4.2 4.2 4.2 4.2M15.2 7.8l4.2 4.2-4.2 4.2" ${stroke}/></svg>`,
  devMode: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.8" y="4.4" width="18.4" height="15.2" rx="2" ${stroke}/><path d="m9.8 9.6-2.8 2.4 2.8 2.4M14.2 9.6l2.8 2.4-2.8 2.4" ${stroke}/></svg>`,
  code: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8.4 8.2-4 3.8 4 3.8M15.6 8.2l4 3.8-4 3.8M13.2 4.8l-2.4 14.4" ${stroke}/></svg>`,
  annotate: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.2 5h15.6v9.4h-6.6L8.6 18v-3.6H4.2Z" ${stroke}/><path d="m12.6 11 4-4 1.4 1.4-4 4-1.8.4Z" ${stroke}/></svg>`,

  /* ── 方向 / 导航 ─────────────────────────────────────── */
  arrowLeft: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H4.2M10.4 5.4 3.8 12l6.6 6.6" ${stroke}/></svg>`,
  arrowRight: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15.8M13.6 5.4 20.2 12l-6.6 6.6" ${stroke}/></svg>`,
  arrowUp: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20V4.2M5.4 10.4 12 3.8l6.6 6.6" ${stroke}/></svg>`,
  arrowDown: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v15.8M5.4 13.6 12 20.2l6.6-6.6" ${stroke}/></svg>`,
  chevronDown: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9.4 6 5.4 6-5.4" ${stroke}/></svg>`,
  chevronUp: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 14.6 6-5.4 6 5.4" ${stroke}/></svg>`,
  chevronLeft: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.6 6-6 6.4 6 6.4" ${stroke}/></svg>`,
  chevronRight: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.4 6 6 6.4-6 6.4" ${stroke}/></svg>`,
  zoom: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.4" cy="10.4" r="6.2" ${stroke}/><path d="m15.2 15.2 4.8 4.8" ${stroke}/></svg>`,
};

export function icon(name: string, size = 16, className = ""): string {
  const svg = icons[name] ?? icons.rect;
  return `<span class="fc-icon${
    className ? ` ${className}` : ""
  }" style="width:${size}px;height:${size}px" aria-hidden="true">${svg}</span>`;
}

export type IconName = keyof typeof icons;
