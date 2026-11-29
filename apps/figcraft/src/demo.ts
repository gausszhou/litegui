/**
 * Ridgeline 示例文档。
 *
 * 三个手机画板（浅色首页、路线详情、深色首页）+ 一个组件基础页：
 * 按钮九变体（3 风格 × 3 状态）、难度徽章三变体、开关、搜索框和图标组件，
 * 以及首页 → 详情 → 返回的原型交互与一条开发批注。
 * 所有内容都是真实节点，用户可以直接在画布上继续编辑。
 */

import {
  createDocument,
  createInstance,
  createNode,
  createText,
  defaultAutoLayout,
  type AutoLayout,
  type DocNode,
  type Effect,
  type EdgePadding,
  type FigDocument,
  type FigPage,
  type Fill,
  type Stroke
} from "./model";

/* ------------------------------------------------------------------ */
/* 色板                                                                */
/* ------------------------------------------------------------------ */

interface Palette {
  canvas: string;
  surface: string;
  card: string;
  text: string;
  muted: string;
  line: string;
  brand: string;
  brandSoft: string;
  skyTop: string;
  skyBottom: string;
  sun: string;
  mountainFar: string;
  mountainMid: string;
  mountainNear: string;
  snow: string;
}

const LIGHT: Palette = {
  canvas: "#EFF1EE",
  surface: "#FFFFFF",
  card: "#FFFFFF",
  text: "#111C17",
  muted: "#64716B",
  line: "#E2E6E1",
  brand: "#0B7A5C",
  brandSoft: "#E3F4EE",
  skyTop: "#C9E4F5",
  skyBottom: "#F5EDE0",
  sun: "#F7CF8A",
  mountainFar: "#A9BDD1",
  mountainMid: "#7E9DB8",
  mountainNear: "#5F8C7A",
  snow: "#F7FAFF"
};

const DARK: Palette = {
  canvas: "#0B111B",
  surface: "#121B26",
  card: "#16212E",
  text: "#F2F7F5",
  muted: "#93A4AD",
  line: "#22303C",
  brand: "#38D6A4",
  brandSoft: "#123C33",
  skyTop: "#1B2846",
  skyBottom: "#5B3A63",
  sun: "#F3B85C",
  mountainFar: "#3C4E6B",
  mountainMid: "#2C3D57",
  mountainNear: "#1E3B3C",
  snow: "#E9F1F7"
};

/* ------------------------------------------------------------------ */
/* 小工具                                                              */
/* ------------------------------------------------------------------ */

function solid(color: string, variable?: string, opacity = 1): Fill {
  return { id: `f${Math.random().toString(36).slice(2, 8)}`, type: "solid", color, opacity, visible: true, variable };
}

function gradient(stops: Array<[number, string]>, angle = 180): Fill {
  return {
    id: `g${Math.random().toString(36).slice(2, 8)}`,
    type: "linear",
    color: stops[0][1],
    opacity: 1,
    visible: true,
    angle,
    stops: stops.map(([offset, color]) => ({ offset, color }))
  };
}

function stroke(color: string, width = 1, variable?: string): Stroke {
  return { id: `s${Math.random().toString(36).slice(2, 8)}`, color, width, opacity: 1, visible: true, variable };
}

function dropShadow(y = 12, blur = 32, opacity = 0.14, color = "#0B1F18"): Effect[] {
  return [
    {
      id: `e${Math.random().toString(36).slice(2, 8)}`,
      type: "drop-shadow",
      x: 0,
      y,
      blur,
      spread: 0,
      color,
      opacity,
      visible: true
    }
  ];
}

function pad(value: number | [number, number] | [number, number, number, number]): EdgePadding {
  if (typeof value === "number") return { top: value, right: value, bottom: value, left: value };
  if (value.length === 2) return { top: value[0], right: value[1], bottom: value[0], left: value[1] };
  return { top: value[0], right: value[1], bottom: value[2], left: value[3] };
}

function frame(
  name: string,
  x: number,
  y: number,
  width: number,
  height: number,
  options: {
    fill?: Fill[] | null;
    stroke?: Stroke | null;
    radius?: number;
    shadow?: Effect[];
    clip?: boolean;
    auto?: Partial<AutoLayout>;
    padding?: number | [number, number] | [number, number, number, number];
    gap?: number;
    widthMode?: "fixed" | "hug" | "fill";
    heightMode?: "fixed" | "hug" | "fill";
    visible?: boolean;
    effects?: Effect[];
  } = {},
  children: DocNode[] = []
): DocNode {
  const node = createNode("frame", {
    name,
    x,
    y,
    width,
    height,
    fills: options.fill ?? [],
    strokes: options.stroke ? [options.stroke] : [],
    cornerRadius: options.radius ?? 0,
    clipsContent: options.clip ?? false,
    effects: options.effects ?? options.shadow ?? [],
    widthMode: options.widthMode ?? "fixed",
    heightMode: options.heightMode ?? "fixed"
  });
  if (options.auto) {
    node.autoLayout = {
      ...defaultAutoLayout(options.auto.direction ?? "column"),
      ...options.auto,
      padding: options.auto.padding ?? pad(options.padding ?? 0),
      gap: options.auto.gap ?? options.gap ?? 0
    };
    if (options.heightMode === undefined) node.heightMode = height > 0 ? "fixed" : "hug";
  }
  node.children = children;
  return node;
}

function autoColumn(
  name: string,
  x: number,
  y: number,
  width: number,
  options: {
    gap?: number;
    padding?: number | [number, number] | [number, number, number, number];
    fill?: Fill[] | null;
    radius?: number;
    shadow?: Effect[];
    clip?: boolean;
    align?: AutoLayout["align"];
    justify?: AutoLayout["justify"];
    height?: number;
    stroke?: Stroke;
    widthMode?: "fixed" | "hug" | "fill";
  } = {},
  children: DocNode[] = []
): DocNode {
  return frame(
    name,
    x,
    y,
    width,
    options.height ?? 0,
    {
      fill: options.fill,
      radius: options.radius,
      shadow: options.shadow,
      clip: options.clip,
      stroke: options.stroke,
      widthMode: options.widthMode,
      auto: {
        direction: "column",
        gap: options.gap ?? 0,
        padding: pad(options.padding ?? 0),
        align: options.align ?? "stretch",
        justify: options.justify ?? "start"
      }
    },
    children
  );
}

function autoRow(
  name: string,
  x: number,
  y: number,
  width: number,
  options: {
    gap?: number;
    padding?: number | [number, number] | [number, number, number, number];
    fill?: Fill[] | null;
    radius?: number;
    shadow?: Effect[];
    stroke?: Stroke;
    height?: number;
    align?: AutoLayout["align"];
    justify?: AutoLayout["justify"];
    clip?: boolean;
    widthMode?: "fixed" | "hug" | "fill";
  } = {},
  children: DocNode[] = []
): DocNode {
  return frame(
    name,
    x,
    y,
    width,
    options.height ?? 0,
    {
      fill: options.fill,
      radius: options.radius,
      shadow: options.shadow,
      stroke: options.stroke,
      widthMode: options.widthMode,
      clip: options.clip,
      auto: {
        direction: "row",
        gap: options.gap ?? 0,
        padding: pad(options.padding ?? 0),
        align: options.align ?? "center",
        justify: options.justify ?? "start"
      }
    },
    children
  );
}

function text(
  value: string,
  width: number,
  options: {
    size?: number;
    weight?: number;
    color?: string;
    lineHeight?: number;
    letterSpacing?: number;
    align?: "left" | "center" | "right";
    widthMode?: "fixed" | "hug" | "fill";
    name?: string;
    variable?: string;
  } = {}
): DocNode {
  const node = createText(value, {
    name: options.name ?? value.slice(0, 24),
    width,
    heightMode: "hug",
    widthMode: options.widthMode ?? "fixed",
    fontSize: options.size ?? 14,
    fontWeight: options.weight ?? 400,
    lineHeight: options.lineHeight ?? 136,
    letterSpacing: options.letterSpacing ?? 0,
    textAlign: options.align ?? "left",
    fills: [solid(options.color ?? "#111C17", options.variable)]
  });
  return node;
}

function circle(name: string, x: number, y: number, size: number, color: string, opacity = 1): DocNode {
  return createNode("ellipse", {
    name,
    x,
    y,
    width: size,
    height: size,
    fills: [solid(color, undefined, opacity)]
  });
}

function effectlessFill(color: string): Fill[] {
  return [solid(color)];
}

/* ------------------------------------------------------------------ */
/* 图标（24 网格）                                                      */
/* ------------------------------------------------------------------ */

const ICON_PATHS: Record<string, string> = {
  search: "M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13Z M15.5 15.5 20 20",
  sliders: "M4 7h8M17 7h3M4 17h3M11 17h9",
  pin: "M12 21s6-5.2 6-10a6 6 0 1 0-12 0c0 4.8 6 10 6 10Z M12 9.4v2.6",
  clock: "M12 3.4a8.6 8.6 0 1 0 0 17.2 8.6 8.6 0 0 0 0-17.2Z M12 7v5.2l3.2 2",
  distance: "M4 19c3.4 0 3.4-3 6.8-3s3.4-3 6.8-3 3-2.4 3-4",
  star: "m12 2.8 2.8 6 6.5.6-4.9 4.3 1.5 6.3-5.9-3.4-5.9 3.4 1.5-6.3L3 9.4l6.5-.6Z",
  chevronRight: "m9 4.8 7.2 7.2L9 19.2",
  chevronLeft: "m15 4.8-7.2 7.2L15 19.2",
  heart: "M12 20.4S4.4 15.6 4.4 9.9A4.2 4.2 0 0 1 12 7.2a4.2 4.2 0 0 1 7.6 2.7c0 5.7-7.6 10.5-7.6 10.5Z",
  compass: "M12 3.6a8.4 8.4 0 1 0 0 16.8 8.4 8.4 0 0 0 0-16.8Z M15.4 8.6l-2 5.2-5.2 2 2-5.2Z",
  bookmark: "M7 3.8h10v16.4l-5-4.2-5 4.2Z",
  activity: "M3 12h3.6l2.2-5.4L13 17l2.2-5H21",
  user: "M12 3.6a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z M4.6 20.4c0-3.6 3.4-6 7.4-6s7.4 2.4 7.4 6",
  trail: "M4 20 10 5l3.4 7.2L16 8l4 12Z",
  wifi: "M2.8 9.2a13 13 0 0 1 18.4 0M6 12.6a8.4 8.4 0 0 1 12 0M9.4 16a4 4 0 0 1 5.2 0",
  battery: "M3 8h15v8H3Z M20 10.4v3.2",
  mountain: "M2.6 19.4 9 7l3.8 7.2L15 10.6l6.4 8.8Z",
  leaves: "M12 20c0-6 2-10 8-12-1 7-4 10-8 12Z M12 20c0-4-2-6-7-8 1 6 4 8 7 8Z"
};

function icon(
  name: keyof typeof ICON_PATHS,
  color: string,
  size = 20,
  options: { strokeWidth?: number; filled?: boolean; opacity?: number; x?: number; y?: number } = {}
): DocNode {
  const pathData = ICON_PATHS[name];
  const filled = options.filled ?? (name === "star" || name === "heart");
  const node = createNode("vector", {
    name: `icon/${name}`,
    x: options.x ?? 0,
    y: options.y ?? 0,
    width: size,
    height: size,
    pathData,
    viewBox: 24,
    fills: filled ? [solid(color, undefined, options.opacity ?? 1)] : [],
    strokes: filled ? [] : [stroke(color, options.strokeWidth ?? 1.7)],
    vectorStroke: !filled,
    opacity: options.opacity ?? 1
  });
  return node;
}

/* ------------------------------------------------------------------ */
/* 通用小块                                                            */
/* ------------------------------------------------------------------ */

function pill(label: string, options: { bg: string; color: string; size?: number; weight?: number; radius?: number; padX?: number; padY?: number }): DocNode {
  const node = autoRow(
    `Pill/${label}`,
    0,
    0,
    0,
    {
      gap: 4,
      padding: [options.padY ?? 5, options.padX ?? 11],
      fill: effectlessFill(options.bg),
      radius: options.radius ?? 999,
      widthMode: "hug",
      height: 26
    },
    [text(label, 0, { size: options.size ?? 11, weight: options.weight ?? 600, color: options.color, widthMode: "hug" })]
  );
  node.heightMode = "hug";
  return node;
}

function avatar(initials: string, bg: string, color: string, size = 44): DocNode {
  const node = autoRow(`Avatar/${initials}`, 0, 0, size, {
    fill: effectlessFill(bg),
    radius: size / 2,
    height: size,
    justify: "center",
    align: "center",
    padding: 0
  }, [text(initials, 32, { size: 14, weight: 600, color, align: "center", widthMode: "hug" })]);
  node.clipsContent = true;
  return node;
}

function navItem(glyph: keyof typeof ICON_PATHS, label: string, color: string, active: boolean): DocNode {
  const item = autoColumn(`Nav/${label}`, 0, 0, 52, { gap: 5, align: "center", justify: "center" }, [
    icon(glyph, color, 20, { strokeWidth: active ? 1.9 : 1.6 }),
    text(label, 0, { size: 9.5, weight: active ? 600 : 500, color, widthMode: "hug" })
  ]);
  item.widthMode = "hug";
  item.heightMode = "hug";
  return item;
}

/* ------------------------------------------------------------------ */
/* 组件库                                                              */
/* ------------------------------------------------------------------ */

interface ComponentLibrary {
  buttonSet: DocNode;
  buttonPrimary: DocNode;
  buttonTextId: string;
  badgeSet: DocNode;
  foundations: DocNode;
}

const BUTTON_STYLES = ["Primary", "Tonal", "Outline"] as const;
const BUTTON_STATES = ["Default", "Hover", "Disabled"] as const;
type ButtonStyle = (typeof BUTTON_STYLES)[number];
type ButtonState = (typeof BUTTON_STATES)[number];

function buttonColors(style: ButtonStyle, state: ButtonState): { bg: string; text: string; border?: string } {
  if (style === "Primary") {
    if (state === "Hover") return { bg: "#09624B", text: "#FFFFFF" };
    if (state === "Disabled") return { bg: "#E7ECE9", text: "#A9B5AE" };
    return { bg: "#0B7A5C", text: "#FFFFFF" };
  }
  if (style === "Tonal") {
    if (state === "Hover") return { bg: "#D2EDE1", text: "#0B7A5C" };
    if (state === "Disabled") return { bg: "#F2F5F2", text: "#B7C1BB" };
    return { bg: "#E3F4EE", text: "#0B7A5C" };
  }
  if (state === "Hover") return { bg: "#F1F8F4", text: "#0B7A5C", border: "#9FB8AA" };
  if (state === "Disabled") return { bg: "#FFFFFF", text: "#B7C1BB", border: "#E3E8E4" };
  return { bg: "#FFFFFF", text: "#0B7A5C", border: "#B9C9C0" };
}

function buildComponents(variables: { brand?: string; surface?: string; brandSoft?: string } = {}): ComponentLibrary {
  const masters: DocNode[] = [];
  let buttonPrimary: DocNode | null = null;
  let buttonTextId = "";
  for (const style of BUTTON_STYLES) {
    for (const state of BUTTON_STATES) {
      const colors = buttonColors(style, state);
      const fillVariable = style === "Outline" ? variables.surface : style === "Tonal" ? variables.brandSoft : variables.brand;
      const textVariable = style === "Primary" ? undefined : variables.brand;
      const label = text("Start hike", 0, {
        size: 13.5,
        weight: 600,
        color: colors.text,
        widthMode: "hug",
        variable: textVariable
      });
      const master = createNode("component", {
        name: `${style} / ${state}`,
        width: 140,
        height: 44,
        cornerRadius: 10,
        fills: [solid(colors.bg, fillVariable)],
        strokes: colors.border ? [stroke(colors.border)] : [],
        clipsContent: true,
        autoLayout: {
          direction: "row",
          wrap: false,
          grid: false,
          gridColumns: 2,
          gap: 8,
          padding: pad(0),
          align: "center",
          justify: "center"
        },
        variantProps: { Style: style, State: state }
      });
      master.children = [icon("trail", colors.text, 18, { filled: true }), label];
      if (style === "Primary" && state === "Default") {
        buttonPrimary = master;
        buttonTextId = label.id;
      }
      masters.push(master);
    }
  }

  const buttonSet = createNode("componentSet", {
    name: "Button",
    x: 64,
    y: 172,
    width: 440,
    height: 152,
    fills: [],
    autoLayout: {
      direction: "row",
      wrap: true,
      grid: false,
      gridColumns: 3,
      gap: 10,
      padding: pad(0),
      align: "start",
      justify: "start"
    },
    widthMode: "fixed",
    heightMode: "hug",
    variantProperties: [
      { id: "v1", name: "Style", values: [...BUTTON_STYLES] },
      { id: "v2", name: "State", values: [...BUTTON_STATES] }
    ]
  });
  buttonSet.children = masters;

  /* 难度徽章：三个变体 */
  const badgeDefs: Array<{ name: string; bg: string; fg: string }> = [
    { name: "Easy", bg: "#E7F4EA", fg: "#3E7A4B" },
    { name: "Moderate", bg: "#FBF0DC", fg: "#9A6B1D" },
    { name: "Hard", bg: "#FBE7E3", fg: "#B04A35" }
  ];
  const badgeMasters = badgeDefs.map(def => {
    const master = createNode("component", {
      name: `Difficulty / ${def.name}`,
      width: 84,
      height: 26,
      cornerRadius: 13,
      fills: [solid(def.bg)],
      autoLayout: {
        direction: "row",
        wrap: false,
        grid: false,
        gridColumns: 2,
        gap: 4,
        padding: pad(0),
        align: "center",
        justify: "center"
      },
      variantProps: { Difficulty: def.name }
    });
    master.children = [icon("leaves", def.fg, 12, { filled: true }), text(def.name, 0, { size: 10.5, weight: 600, color: def.fg, widthMode: "hug" })];
    return master;
  });
  const badgeSet = createNode("componentSet", {
    name: "Difficulty",
    x: 220,
    y: 392,
    width: 268,
    height: 26,
    fills: [],
    autoLayout: {
      direction: "row",
      wrap: false,
      grid: false,
      gridColumns: 3,
      gap: 8,
      padding: pad(0),
      align: "center",
      justify: "start"
    },
    widthMode: "hug",
    heightMode: "hug",
    variantProperties: [{ id: "v3", name: "Difficulty", values: badgeDefs.map(def => def.name) }]
  });
  badgeSet.children = badgeMasters;

  /* 开关 */
  const toggle = createNode("component", {
    name: "Toggle",
    x: 64,
    y: 392,
    width: 96,
    height: 44,
    cornerRadius: 22,
    fills: [solid("#0B7A5C", variables.brand)],
    clipsContent: true
  });
  toggle.children = [circle("Knob", 56, 6, 32, "#FFFFFF")];

  /* 搜索框 */
  const search = createNode("component", {
    name: "Search field",
    x: 520,
    y: 392,
    width: 280,
    height: 48,
    cornerRadius: 14,
    fills: [solid("#FFFFFF", variables.surface)],
    strokes: [stroke("#DCEEE5")],
    autoLayout: {
      direction: "row",
      wrap: false,
      grid: false,
      gridColumns: 2,
      gap: 9,
      padding: pad([0, 14]),
      align: "center",
      justify: "start"
    }
  });
  search.children = [icon("search", "#7A8A82", 18), text("Search trails, peaks, lakes", 0, { size: 13, color: "#93A49B", widthMode: "hug" })];

  /* 图标组件 */
  const iconMasters: DocNode[] = [];
  const iconDefs: Array<[keyof typeof ICON_PATHS, string, number, number]> = [
    ["search", "search", 64, 502],
    ["compass", "compass", 144, 502],
    ["bookmark", "bookmark", 224, 502],
    ["activity", "activity", 304, 502],
    ["user", "user", 384, 502],
    ["chevronRight", "chevron", 464, 502]
  ];
  for (const [glyph, label, x, y] of iconDefs) {
    const master = createNode("component", {
      name: `Icon / ${label}`,
      x,
      y,
      width: 68,
      height: 68,
      cornerRadius: 16,
      fills: [solid("#F7F9F7")],
      autoLayout: {
        direction: "row",
        wrap: false,
        grid: false,
        gridColumns: 1,
        gap: 0,
        padding: pad(0),
        align: "center",
        justify: "center"
      }
    });
    master.children = [icon(glyph, "#33413A", 24, { strokeWidth: 1.7 })];
    iconMasters.push(master);
  }

  /* 颜色样式 */
  const colorStyles = [
    { name: "Brand / Primary", color: "#0B7A5C", x: 64 },
    { name: "Surface", color: "#FFFFFF", x: 204 },
    { name: "Canvas", color: "#EFF1EE", x: 344 },
    { name: "Text / Primary", color: "#111C17", x: 484 },
    { name: "Text / Muted", color: "#64716B", x: 624 }
  ];
  const colorRow = autoRow(
    "Colors",
    64,
    620,
    700,
    { gap: 20, align: "start" },
    colorStyles.map(style => {
      const item = autoColumn(`Color/${style.name}`, style.x, 0, 100, { gap: 8, align: "start" }, [
        circle(style.name, 0, 0, 36, style.color),
        text(style.name, 100, { size: 11, weight: 500, color: "#33413A" })
      ]);
      item.widthMode = "hug";
      item.heightMode = "hug";
      return item;
    })
  );

  const foundations = frame("Foundations — Ridgeline UI", 0, 0, 1120, 720, {
    fill: [solid("#FFFFFF", variables.surface)],
    auto: undefined
  });
  foundations.children = [
    text("Foundations", 600, { size: 36, weight: 700, color: "#0F1C16", lineHeight: 120, name: "Title", variable: "var-text" }),
    text("Ridgeline UI · buttons, controls and icons for the hiking companion app.", 720, {
      size: 14,
      color: "#64716B",
      lineHeight: 150,
      name: "Subtitle",
      variable: "var-text-muted"
    }),
    text("Buttons", 300, { size: 18, weight: 600, color: "#0F1C16", name: "Section/Buttons", variable: "var-text" }),
    buttonSet,
    text("Controls", 300, { size: 18, weight: 600, color: "#0F1C16", name: "Section/Controls", variable: "var-text" }),
    toggle,
    badgeSet,
    search,
    text("Icons", 300, { size: 18, weight: 600, color: "#0F1C16", name: "Section/Icons", variable: "var-text" }),
    ...iconMasters,
    text("Colors", 300, { size: 18, weight: 600, color: "#0F1C16", name: "Section/Colors", variable: "var-text" }),
    colorRow,
    text("9 button variants · Style × State. Components stay editable in the Assets panel.", 640, {
      size: 12,
      color: "#7A8A82",
      name: "Caption/Buttons",
      variable: "var-text-muted"
    })
  ];
  // 手工定位（Foundations 是自由布局的画板）。
  const place = (name: string, x: number, y: number, node: DocNode) => {
    node.name = name;
    node.x = x;
    node.y = y;
  };
  place("Title", 64, 48, foundations.children[0]);
  place("Subtitle", 64, 100, foundations.children[1]);
  place("Section/Buttons", 64, 140, foundations.children[2]);
  place("Section/Controls", 64, 360, foundations.children[4]);
  place("Section/Icons", 64, 470, foundations.children[8]);
  place("Section/Colors", 64, 588, foundations.children[15]);
  place("Caption/Buttons", 64, 330, foundations.children[17]);

  if (!buttonPrimary) throw new Error("缺少 Primary 按钮组件");
  return { buttonSet, buttonPrimary, buttonTextId, badgeSet, foundations };
}

/* ------------------------------------------------------------------ */
/* 首页                                                                */
/* ------------------------------------------------------------------ */

function statusBar(palette: Palette): DocNode {
  return autoRow(
    "Status bar",
    0,
    0,
    390,
    {
      gap: 6,
      padding: [12, 24],
      height: 44,
      justify: "space-between",
      fill: null
    },
    [
      text("9:41", 80, { size: 13, weight: 600, color: palette.text }),
      autoRow("Status icons", 0, 0, 0, { gap: 5, align: "center", widthMode: "hug", fill: null }, [
        icon("wifi", palette.text, 16, { strokeWidth: 1.8 }),
        icon("battery", palette.text, 22, { strokeWidth: 1.5 })
      ])
    ]
  );
}

function searchField(palette: Palette): DocNode {
  return autoRow(
    "Search",
    20,
    132,
    350,
    {
      gap: 10,
      padding: [0, 14],
      height: 50,
      fill: effectlessFill(palette.surface),
      radius: 14,
      stroke: stroke(palette.line),
      widthMode: "fixed"
    },
    [
      icon("search", palette.muted, 18),
      text("Search trails, peaks, lakes", 0, { size: 13, color: palette.muted, widthMode: "fill" }),
      icon("sliders", palette.text, 18)
    ]
  );
}

function chipsRow(palette: Palette): DocNode {
  const chips: DocNode[] = [];
  const labels = ["All trails", "Hikes", "Lakes", "Summits"];
  for (const [index, label] of labels.entries()) {
    const active = index === 0;
    const chip = autoRow(
      `Chip/${label}`,
      0,
      0,
      0,
      {
        padding: [0, 12],
        gap: 4,
        height: 34,
        widthMode: "hug",
        radius: 17,
        fill: effectlessFill(active ? palette.brand : palette.surface),
        stroke: active ? undefined : stroke(palette.line)
      },
      [text(label, 0, { size: 12, weight: 500, color: active ? "#FFFFFF" : palette.text, widthMode: "hug" })]
    );
    chips.push(chip);
  }
  const row = autoRow("Chips", 20, 194, 350, { gap: 8, height: 34, fill: null }, chips);
  return row;
}

function heroImage(palette: Palette, width: number, height: number, name = "Hero image"): DocNode {
  const image = frame(name, 0, 0, width, height, {
    fill: [gradient([
      [0, palette.skyTop],
      [1, palette.skyBottom]
    ])],
    clip: true
  });
  const sun = circle("Sun", width - 96, 44, 60, palette.sun);
  const far = createNode("vector", {
    name: "Far range",
    x: 0,
    y: 0,
    width,
    height,
    fills: [solid(palette.mountainFar)],
    pathData: `M0 ${height * 0.72} L${width * 0.18} ${height * 0.5} L${width * 0.34} ${height * 0.66} L${width * 0.52} ${height * 0.42} L${width * 0.72} ${height * 0.66} L${width * 0.88} ${height * 0.52} L${width} ${height * 0.7} L${width} ${height} L0 ${height} Z`,
    closed: true
  });
  const mid = createNode("vector", {
    name: "Mid range",
    x: 0,
    y: 0,
    width,
    height,
    fills: [solid(palette.mountainMid)],
    pathData: `M0 ${height * 0.86} L${width * 0.16} ${height * 0.6} L${width * 0.38} ${height * 0.8} L${width * 0.6} ${height * 0.56} L${width * 0.82} ${height * 0.78} L${width} ${height * 0.64} L${width} ${height} L0 ${height} Z`,
    closed: true
  });
  const near = createNode("vector", {
    name: "Near ridge",
    x: 0,
    y: 0,
    width,
    height,
    fills: [solid(palette.mountainNear)],
    pathData: `M0 ${height * 0.94} L${width * 0.2} ${height * 0.72} L${width * 0.42} ${height * 0.88} L${width * 0.66} ${height * 0.7} L${width} ${height * 0.92} L${width} ${height} L0 ${height} Z`,
    closed: true
  });
  const snow = createNode("vector", {
    name: "Snow cap",
    x: width * 0.46,
    y: height * 0.44,
    width: Math.max(20, width * 0.09),
    height: Math.max(12, height * 0.08),
    fills: [solid(palette.snow)],
    pathData: "M0 18 L10 0 L20 18 L14 13 L10 18 L4 13 Z",
    closed: true
  });
  image.children = [sun, far, mid, near, snow];
  return image;
}

function featuredCard(palette: Palette, trailId: string): DocNode {
  const card = frame("Featured trail card", 20, 282, 350, 316, {
    fill: effectlessFill(palette.card),
    radius: 20,
    clip: true,
    shadow: dropShadow(16, 36, 0.16)
  });
  card.interactions = [
    {
      id: "i-featured",
      trigger: "click",
      action: "navigate",
      targetId: trailId,
      transition: "slide-left",
      duration: 340,
      preserveScroll: false
    }
  ];
  const image = heroImage(palette, 350, 178, "Card image");
  image.x = 0;
  image.y = 0;

  const badges = autoRow("Card badges", 14, 14, 0, { gap: 6, widthMode: "hug", fill: null }, [
    pill("Moderate", { bg: "rgba(255,255,255,0.86)", color: "#5A4A25", size: 10.5 }),
    pill("Loop", { bg: "rgba(255,255,255,0.86)", color: "#33514B", size: 10.5 }),
    pill("Larches", { bg: "rgba(255,255,255,0.86)", color: "#33514B", size: 10.5 })
  ]);

  const heart = autoRow("Favorite", 306, 14, 34, {
    height: 34,
    fill: effectlessFill("rgba(255,255,255,0.86)"),
    radius: 17,
    justify: "center",
    align: "center"
  }, [icon("heart", "#B04A35", 16, { filled: true })]);

  const content = autoColumn("Card content", 0, 178, 350, { gap: 8, padding: [16, 16, 16, 16] }, [
    autoRow("Title row", 0, 0, 318, { justify: "space-between", fill: null }, [
      text("Larch Valley Loop", 230, { size: 19, weight: 700, color: palette.text, lineHeight: 120 }),
      autoRow("Rating", 0, 0, 0, { gap: 4, widthMode: "hug", fill: null }, [
        icon("star", "#E0A32E", 14, { filled: true }),
        text("4.9", 30, { size: 12, weight: 600, color: palette.text })
      ])
    ]),
    autoRow("Location", 0, 0, 318, { gap: 5, fill: null }, [
      icon("pin", palette.muted, 14),
      text("Banff National Park, Alberta", 290, { size: 12, color: palette.muted })
    ]),
    autoRow("Stats", 0, 0, 318, { gap: 18, fill: null }, [
      autoRow("Distance", 0, 0, 0, { gap: 5, widthMode: "hug", fill: null }, [
        icon("distance", palette.brand, 14),
        text("8.6 km", 44, { size: 12, weight: 600, color: palette.text })
      ]),
      autoRow("Elevation", 0, 0, 0, { gap: 5, widthMode: "hug", fill: null }, [
        icon("mountain", palette.brand, 14, { filled: true }),
        text("535 m", 44, { size: 12, weight: 600, color: palette.text })
      ]),
      autoRow("Duration", 0, 0, 0, { gap: 5, widthMode: "hug", fill: null }, [
        icon("clock", palette.brand, 14),
        text("3h 10m", 48, { size: 12, weight: 600, color: palette.text })
      ])
    ])
  ]);
  card.children = [image, badges, heart, content];
  return card;
}

function nearbyRow(palette: Palette, title: string, subtitle: string, tint: string): DocNode {
  const thumb = frame(`Thumb/${title}`, 0, 0, 44, 44, {
    fill: [gradient([
      [0, "#D9EBF5"],
      [1, tint]
    ])],
    radius: 10,
    clip: true
  });
  thumb.children = [
    createNode("vector", {
      name: "Thumb ridge",
      x: 0,
      y: 18,
      width: 44,
      height: 26,
      fills: [solid("#7FA68E")],
      pathData: "M0 24 L12 8 L22 18 L32 4 L44 20 L44 26 L0 26 Z",
      closed: true
    }),
    circle("Thumb sun", 28, 6, 10, "#F7CF8A")
  ];
  return autoRow(
    `Nearby/${title}`,
    0,
    0,
    350,
    {
      gap: 11,
      padding: [8, 10],
      height: 56,
      fill: effectlessFill(palette.card),
      radius: 14,
      stroke: stroke(palette.line)
    },
    [
      thumb,
      autoColumn("Info", 0, 0, 232, { gap: 2, fill: null }, [
        text(title, 232, { size: 13, weight: 600, color: palette.text }),
        text(subtitle, 232, { size: 10.5, color: palette.muted })
      ]),
      icon("chevronRight", palette.muted, 16)
    ]
  );
}

function bottomNav(palette: Palette): DocNode {
  const items: Array<[keyof typeof ICON_PATHS, string]> = [
    ["compass", "Explore"],
    ["bookmark", "Saved"],
    ["activity", "Activity"],
    ["user", "Profile"]
  ];
  return autoRow(
    "Tab bar",
    16,
    760,
    358,
    {
      gap: 0,
      padding: [10, 18],
      height: 64,
      fill: effectlessFill(palette.surface),
      radius: 18,
      shadow: dropShadow(10, 28, 0.18),
      justify: "space-between"
    },
    items.map(([glyph, label], index) => navItem(glyph, label, index === 0 ? palette.brand : palette.muted, index === 0))
  );
}

function buildHome(theme: "light" | "dark", trailId: string, index: number): DocNode {
  const palette = theme === "light" ? LIGHT : DARK;
  const root = frame(theme === "light" ? "Home — Light" : "Home — Dark", index * 470, 0, 390, 844, {
    fill: effectlessFill(palette.canvas),
    clip: true
  });
  root.devStatus = theme === "light" ? "ready" : "none";

  const header = autoRow("Header", 20, 56, 350, { height: 64, justify: "space-between", fill: null }, [
    autoColumn("Greeting", 0, 0, 280, { gap: 4, fill: null }, [
      text("Good morning, Maya", 280, { size: 12, color: palette.muted }),
      text("Where to today?", 280, { size: 30, weight: 700, color: palette.text, lineHeight: 112, letterSpacing: -0.4 })
    ]),
    avatar("MC", palette.brand, theme === "light" ? "#FFFFFF" : "#06251C")
  ]);

  const section = autoRow("Section/Featured", 20, 246, 350, { justify: "space-between", height: 24, fill: null }, [
    text("Featured trail", 200, { size: 17, weight: 600, color: palette.text }),
    text("See all", 60, { size: 12, weight: 500, color: palette.brand, align: "right" })
  ]);

  const nearbyHeader = autoRow("Section/Nearby", 20, 616, 350, { justify: "space-between", height: 24, fill: null }, [
    text("Nearby", 120, { size: 17, weight: 600, color: palette.text }),
    text("Map view", 70, { size: 12, weight: 500, color: palette.brand, align: "right" })
  ]);

  const nearby = autoColumn("Nearby list", 20, 650, 350, { gap: 8, clip: true, fill: null, height: 168 }, [
    nearbyRow(palette, "Lake Agnes Teahouse", "Lake Louise, AB · 7.4 km · Moderate", "#BFD9C9"),
    nearbyRow(palette, "Sulphur Ridge Lookout", "Banff, AB · 5.1 km · Easy", "#D8C9AE"),
    nearbyRow(palette, "Troll Falls Loop", "Kananaskis, AB · 2.9 km · Easy", "#C6D8E2")
  ]);

  root.children = [
    statusBar(palette),
    header,
    searchField(palette),
    chipsRow(palette),
    section,
    featuredCard(palette, trailId),
    nearbyHeader,
    nearby,
    bottomNav(palette)
  ];
  if (theme === "light") {
    const card = root.children[5];
    card.annotation = "Featured card: radius 20, image 178px, body padding 16. Title is 19/23 semibold.";
  }
  return root;
}

/* ------------------------------------------------------------------ */
/* 路线详情                                                            */
/* ------------------------------------------------------------------ */

function buildTrail(primaryButton: { node: DocNode; textId: string }, homeId: string): DocNode {
  const palette = LIGHT;
  const root = frame("Trail — Light", 470, 0, 390, 844, {
    fill: effectlessFill("#F7F9F6"),
    clip: true
  });
  root.devStatus = "in-progress";

  const hero = heroImage(palette, 390, 330, "Trail hero");
  hero.x = 0;
  hero.y = 0;

  const back = autoRow("Back", 20, 52, 40, {
    height: 40,
    fill: effectlessFill("rgba(255,255,255,0.82)"),
    radius: 20,
    justify: "center",
    align: "center"
  }, [icon("chevronLeft", "#1C2B24", 18)]);
  back.interactions = [
    {
      id: "i-back",
      trigger: "click",
      action: "back",
      transition: "dissolve",
      duration: 260,
      preserveScroll: false
    }
  ];

  const titleCard = autoColumn("Detail card", 16, 282, 358, {
    gap: 10,
    padding: 18,
    fill: effectlessFill("#FFFFFF"),
    radius: 22,
    shadow: dropShadow(16, 34, 0.16)
  }, [
    autoRow("Badges", 0, 0, 322, { gap: 6, fill: null }, [
      pill("Moderate", { bg: "#FBF0DC", color: "#9A6B1D", size: 10.5 }),
      pill("Loop", { bg: "#E7F2EC", color: "#3E6B58", size: 10.5 }),
      pill("Larches", { bg: "#E7F2EC", color: "#3E6B58", size: 10.5 })
    ]),
    text("Larch Valley Loop", 322, { size: 24, weight: 700, color: "#111C17", lineHeight: 116, letterSpacing: -0.2 }),
    autoRow("Location", 0, 0, 322, { gap: 5, fill: null }, [
      icon("pin", "#64716B", 15),
      text("Banff National Park, Alberta", 300, { size: 12, color: "#64716B" })
    ]),
    autoRow("Stats", 0, 0, 322, { gap: 0, justify: "space-between", fill: null }, [
      autoColumn("Distance", 0, 0, 96, { gap: 2, fill: null }, [
        text("8.6 km", 96, { size: 16, weight: 700, color: "#111C17" }),
        text("Distance", 96, { size: 10.5, color: "#7A8A82" })
      ]),
      autoColumn("Elevation", 0, 0, 96, { gap: 2, fill: null }, [
        text("535 m", 96, { size: 16, weight: 700, color: "#111C17" }),
        text("Elevation", 96, { size: 10.5, color: "#7A8A82" })
      ]),
      autoColumn("Duration", 0, 0, 96, { gap: 2, fill: null }, [
        text("3h 10m", 96, { size: 16, weight: 700, color: "#111C17" }),
        text("Duration", 96, { size: 10.5, color: "#7A8A82" })
      ])
    ])
  ]);

  const chartArea = createNode("vector", {
    name: "Elevation area",
    x: 0,
    y: 0,
    width: 326,
    height: 96,
    fills: [solid("#E3F4EE")],
    pathData: "M0 86 L18 66 L42 70 L66 54 L92 60 L120 44 L148 48 L176 30 L204 40 L232 22 L260 28 L288 12 L326 18 L326 96 L0 96 Z",
    closed: true
  });
  const chartLine = createNode("vector", {
    name: "Elevation line",
    x: 0,
    y: 0,
    width: 326,
    height: 96,
    fills: [],
    strokes: [stroke("#0B7A5C", 2)],
    vectorStroke: true,
    pathData: "M0 86 L18 66 L42 70 L66 54 L92 60 L120 44 L148 48 L176 30 L204 40 L232 22 L260 28 L288 12 L326 18"
  });
  const peak = circle("Peak dot", 280, 5, 8, "#D08A2E");
  const chart = frame("Elevation chart", 0, 0, 326, 96, { fill: null }, [chartArea, chartLine, peak]);

  const elevation = autoColumn("Elevation profile", 16, 486, 358, {
    gap: 8,
    padding: 16,
    fill: effectlessFill("#FFFFFF"),
    radius: 18,
    stroke: stroke("#E2E6E1")
  }, [
    autoRow("Elevation header", 0, 0, 326, { justify: "space-between", fill: null }, [
      text("Elevation profile", 200, { size: 14, weight: 600, color: "#111C17" }),
      text("Peak 2,475 m", 100, { size: 10.5, weight: 600, color: "#0B7A5C", align: "right" })
    ]),
    chart,
    autoRow("Chart labels", 0, 0, 326, { justify: "space-between", fill: null }, [
      text("1,860 m", 80, { size: 9.5, color: "#93A49B" }),
      text("Distance 8.6 km", 160, { size: 9.5, color: "#93A49B", align: "center" }),
      text("Trailhead", 80, { size: 9.5, color: "#93A49B", align: "right" })
    ])
  ]);

  const description = text(
    "A golden-larch classic. Switchbacks climb through old-growth forest to a high meadow below ten peaks — best in late September, when the larches turn.",
    350,
    { size: 12.5, color: "#5C6B64", lineHeight: 165, name: "Description" }
  );
  description.x = 20;
  description.y = 682;

  const cta = createInstance(primaryButton.node);
  cta.name = "Start hike";
  cta.x = 16;
  cta.y = 766;
  cta.width = 358;
  cta.height = 52;
  cta.effects = dropShadow(12, 26, 0.22, "#0B3B2C");
  cta.overrides = { [primaryButton.textId]: { text: "Start hike" } };
  cta.interactions = [
    {
      id: "i-start",
      trigger: "click",
      action: "navigate",
      targetId: homeId,
      transition: "slide-right",
      duration: 320,
      preserveScroll: false
    }
  ];

  root.children = [hero, back, titleCard, elevation, description, cta];
  return root;
}

/* ------------------------------------------------------------------ */
/* 文档                                                                */
/* ------------------------------------------------------------------ */

export function createRidgelineDocument(): FigDocument {
  const doc = createDocument("Ridgeline app");
  const library = buildComponents({ brand: "var-brand", surface: "var-surface", brandSoft: "var-brand-soft" });

  const appPage: FigPage = { id: "page-app", name: "App", children: [] };
  const componentPage: FigPage = { id: "page-components", name: "Components", children: [library.foundations] };

  // 路线详情先建，首页卡片需要它的 id。
  const trail = buildTrail({ node: library.buttonPrimary, textId: library.buttonTextId }, "home-light");
  const homeLight = buildHome("light", trail.id, 0);
  homeLight.id = "home-light";
  const homeDark = buildHome("dark", trail.id, 2);
  // 详情页 CTA 返回浅色首页。
  const cta = trail.children[5];
  if (cta.interactions[0]) cta.interactions[0].targetId = homeLight.id;

  appPage.children = [homeLight, trail, homeDark];
  doc.pages = [appPage, componentPage];
  doc.currentPageId = appPage.id;
  doc.comments = [
    {
      id: "comment-1",
      pageId: appPage.id,
      x: 420,
      y: 120,
      text: "卡片间距和标题层级都没问题，可以进入开发。",
      author: "Maya Chen",
      createdAt: Date.now(),
      resolved: false
    }
  ];
  doc.updatedAt = Date.now();
  return doc;
}
