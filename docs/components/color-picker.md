---
title: ColorPicker
description: 取色浮层与色板网格
---

# ColorPicker

轻量取色浮层：hex 输入、最近使用、分组色板、系统取色器入口，基于 `Popover` 定位与关闭。
只输出 `#rrggbb`；CMYK/专色等业务色彩模型请留在应用侧（参考 DesignCraft 的 `color.ts`）。

<ComponentDemo name="color-picker/basic" title="锚定到按钮" height="170px" />

<<< @/demos/color-picker/basic.vue

## 用法

```ts
const picker = new ColorPicker({
  value: "#ff8800",
  palettes: [
    { title: "品牌", colors: ["#880000", "#008800"] },
    { title: "灰阶", colors: ["#000000", "#ffffff"] }
  ],
  recent: ["#e74c3c"],
  onChange: (color, { live }) => preview(color, live),
  onCommit: color => setFill(color)
});
picker.open(swatchElement);

// 或一次性打开
openColorPicker(anchor, { value: "#3498db", closeOnPick: false });
```

## Options

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `value` | `string` | `#000000` | 初始颜色（`#rgb` / `#rrggbb`） |
| `palettes` | `ColorPaletteSection[]` | 灰阶 + 色相 | 色板分组 `{ title, colors }` |
| `recent` | `string[]` | `[]` | 初始最近使用（最多 8 个，自动去重） |
| `closeOnPick` | `boolean` | `true` | 点击色板后关闭 |
| `showHex` / `showNative` | `boolean` | `true` | hex 输入 / 系统取色器入口 |
| `container` | `HTMLElement` | `document.body` | 浮层挂载容器 |
| `onChange` / `onCommit` | `function` | — | 实时变更 / 提交 |

## 方法

| 名称 | 说明 |
| --- | --- |
| `open(anchor)` / `close()` / `isOpen` | 开关 |
| `setValue(color, { silent })` | 程序化设色（默认静默） |
| `setPalettes(palettes)` | 替换色板 |
| `value` | 当前颜色 |

事件：`open`、`close(reason)`、`change { color, live }`、`commit color`。

## SwatchGrid

独立的色板网格，可单独使用：

```ts
const grid = new SwatchGrid({ colors: ["#000000", "#ffffff", { value: "#ff8800", title: "橙色" }], columns: 8 });
grid.on("select", ({ color }) => apply(color));
grid.setSelected("#ff8800");
```

| 选项 / 方法 | 说明 |
| --- | --- |
| `colors` / `columns` / `selected` | 颜色、列数、选中色 |
| `setColors(colors)` / `setSelected(color)` | 更新 |

BEM：`.lg-color-picker__preview/__swatch/__hex/__native/__section/__recent`；
`.lg-swatch-grid`、`.lg-swatch-grid__item [--selected]`。
