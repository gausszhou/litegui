import type { Theme, ThemeId } from "./types";

/**
 * 八套内置主题。主题只描述"设计语言"（背景、文字、六个强调色、标题/正文字体），
 * 幻灯片里的元素用 `fill.kind = "theme"` 或空色值来跟随主题，切换主题时自动重着色。
 */
export const THEMES: Theme[] = [
  {
    id: "northern",
    name: "Northern Lights",
    mood: "White · aurora accents",
    background: "#ffffff",
    surface: "#f5f7fb",
    text: "#1d1f24",
    muted: "#6b7280",
    accents: ["#e2711d", "#2f6fdb", "#8b5cf6", "#2f9e63", "#0e7490", "#d6336c"],
    headingFont: "Segoe UI",
    bodyFont: "Segoe UI"
  },
  {
    id: "ember",
    name: "Ember",
    mood: "Charcoal · warm glow",
    background: "#14100e",
    surface: "#221a15",
    text: "#f5ede6",
    muted: "#b8a79c",
    accents: ["#ff6b35", "#f7b32b", "#d64550", "#9a4c95", "#c97b4e", "#f25c54"],
    headingFont: "Georgia",
    bodyFont: "Segoe UI"
  },
  {
    id: "ocean",
    name: "Deep Ocean",
    mood: "Navy · cool currents",
    background: "#0b1b2b",
    surface: "#12293e",
    text: "#e8f1f8",
    muted: "#8fa9bf",
    accents: ["#38bdf8", "#22d3ee", "#6366f1", "#2dd4bf", "#0ea5e9", "#a78bfa"],
    headingFont: "Segoe UI",
    bodyFont: "Segoe UI"
  },
  {
    id: "editorial",
    name: "Editorial",
    mood: "Cream · print serif",
    background: "#fbf7f0",
    surface: "#f2ebdd",
    text: "#2a2118",
    muted: "#77685a",
    accents: ["#b4552d", "#2e5e4e", "#c99a2e", "#5b4b8a", "#7a3b2e", "#4a6fa5"],
    headingFont: "Georgia",
    bodyFont: "Georgia"
  },
  {
    id: "forest",
    name: "Forest",
    mood: "Deep green · moss",
    background: "#101a14",
    surface: "#17261c",
    text: "#e9f2ea",
    muted: "#9db3a2",
    accents: ["#7cb342", "#2e7d32", "#1b998b", "#c9a227", "#5c8d89", "#a3c9a8"],
    headingFont: "Trebuchet MS",
    bodyFont: "Trebuchet MS"
  },
  {
    id: "mono",
    name: "Monochrome",
    mood: "Paper · ink",
    background: "#ffffff",
    surface: "#f2f2f2",
    text: "#111111",
    muted: "#777777",
    accents: ["#111111", "#333333", "#555555", "#777777", "#999999", "#c4c4c4"],
    headingFont: "Helvetica Neue",
    bodyFont: "Helvetica Neue"
  },
  {
    id: "sunset",
    name: "Sunset",
    mood: "Peach · coral",
    background: "#fff6f0",
    surface: "#ffe9dd",
    text: "#33212a",
    muted: "#8a6b72",
    accents: ["#ff7a59", "#ff4d6d", "#c9184a", "#ffb703", "#8338ec", "#fb8500"],
    headingFont: "Segoe UI",
    bodyFont: "Segoe UI"
  },
  {
    id: "slate",
    name: "Slate Pro",
    mood: "Graphite · neon",
    background: "#1e2530",
    surface: "#2a3340",
    text: "#e6eaf0",
    muted: "#9aa6b5",
    accents: ["#5b8def", "#43c6ac", "#f4a261", "#e76f51", "#a78bfa", "#2a9d8f"],
    headingFont: "Inter",
    bodyFont: "Inter"
  }
];

export const THEME_IDS: ThemeId[] = THEMES.map(theme => theme.id);

export function themeById(id: ThemeId): Theme {
  return THEMES.find(theme => theme.id === id) ?? THEMES[0];
}

/** 字体下拉里的选项；全部是系统可用字体，避免演示页面引入额外字体资源。 */
export const FONT_CHOICES = [
  "Segoe UI",
  "Inter",
  "Helvetica Neue",
  "Arial",
  "Georgia",
  "Times New Roman",
  "Trebuchet MS",
  "Verdana",
  "Tahoma",
  "Garamond",
  "Palatino Linotype",
  "Courier New"
];

/** 取色板：中性色 + Office 风格的标准色 + 主题强调色。 */
export const PALETTE_ROWS: string[][] = [
  ["#000000", "#1f1f1f", "#3f3f3f", "#5f5f5f", "#8a8a8a", "#b8b8b8", "#dcdcdc", "#ffffff"],
  ["#c00000", "#e03131", "#ff6b35", "#ffa94d", "#ffd43b", "#a9e34b", "#51cf66", "#0ca678"],
  ["#1971c2", "#339af0", "#22b8cf", "#3bc9db", "#845ef7", "#9775fa", "#e64980", "#f06595"],
  ["#e2711d", "#2f6fdb", "#8b5cf6", "#2f9e63", "#0e7490", "#d6336c", "#f4a261", "#2a9d8f"]
];

export const STANDARD_COLORS = [
  "#ffffff",
  "#f8f9fa",
  "#e9ecef",
  "#adb5bd",
  "#6c757d",
  "#343a40",
  "#000000",
  "#e2711d",
  "#2f6fdb",
  "#8b5cf6",
  "#2f9e63",
  "#d6336c",
  "#0e7490",
  "#ffd43b"
];

export const GRADIENT_PRESETS: GradientFillPreset[] = [
  {
    name: "Aurora",
    angle: 0,
    stops: [
      { color: "#e2711d", position: 0 },
      { color: "#8b5cf6", position: 50 },
      { color: "#2f6fdb", position: 100 }
    ]
  },
  {
    name: "Sunrise",
    angle: 45,
    stops: [
      { color: "#ffb703", position: 0 },
      { color: "#fb8500", position: 55 },
      { color: "#c9184a", position: 100 }
    ]
  },
  {
    name: "Ocean",
    angle: 90,
    stops: [
      { color: "#0ea5e9", position: 0 },
      { color: "#6366f1", position: 100 }
    ]
  },
  {
    name: "Haze",
    angle: 0,
    stops: [
      { color: "#f8f9fa", position: 0 },
      { color: "#adb5bd", position: 100 }
    ]
  },
  {
    name: "Nebula",
    angle: 30,
    stops: [
      { color: "#2f2b4d", position: 0 },
      { color: "#8b5cf6", position: 100 }
    ]
  },
  {
    name: "Mint",
    angle: 90,
    stops: [
      { color: "#2f9e63", position: 0 },
      { color: "#a9e34b", position: 100 }
    ]
  }
];

export interface GradientFillPreset {
  name: string;
  angle: number;
  stops: Array<{ color: string; position: number }>;
}
