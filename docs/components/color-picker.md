---
title: ColorPicker
description: 取色浮层与色板网格
---

# ColorPicker

轻量取色浮层：hex 输入、最近使用、分组色板、系统取色器入口，基于 `Popover` 定位与关闭。只输出 `#rrggbb`，CMYK / 专色等业务色彩模型留在应用侧。

## 基础用法

`new ColorPicker(options)` 只创建浮层，调用 `open(anchor)` 才把它挂到锚点上；锚点可以是元素或 `{ x, y }`。

<ComponentDemo name="color-picker/basic" title="锚定到按钮" height="170px" />

## 自定义色板与最近使用

`palettes` 替换默认的「灰阶 + 色相」两组，`recent` 预置最近使用（最多 8 个，自动去重），`closeOnPick: false` 让选色后仍保持打开。

<ComponentDemo name="color-picker/palettes" title="分组色板 + 预置最近使用" height="180px" />

## 单独使用色板网格

`SwatchGrid` 是不带浮层的纯色板，可以直接嵌进工具栏或侧栏。

<ComponentDemo name="color-picker/swatch-grid" title="SwatchGrid" height="150px" />

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `value` | `string` | `#000000` | 初始颜色（`#rgb` / `#rrggbb`，统一成小写 6 位） |
| `anchor` | `HTMLElement \| { x, y }` | — | 默认锚点，也可在 `open(anchor)` 时传入 |
| `palettes` | `ColorPaletteSection[]` | 灰阶 + 色相 | 色板分组 `{ title?, colors }` |
| `recent` | `string[]` | `[]` | 初始最近使用（最多 8 个，自动去重） |
| `closeOnPick` | `boolean` | `true` | 点击色板后是否关闭浮层 |
| `showHex` | `boolean` | `true` | 是否显示 hex 输入框 |
| `showNative` | `boolean` | `true` | 是否提供系统取色器入口 |
| `container` | `HTMLElement` | `document.body` | 浮层挂载容器 |
| `className` | `string` | — | 追加到根元素 |
| `onChange` | `(color: string, meta: { live: boolean }) => void` | — | 实时变更（hex 输入、系统取色器拖动） |
| `onCommit` | `(color: string) => void` | — | 提交（选中色板、hex 提交、系统取色器确认） |

### Events

| 事件 | 载荷 | 说明 |
| --- | --- | --- |
| `open` | `ColorPicker` | 浮层打开 |
| `close` | `reason: string` | 浮层关闭；程序化关闭时 `reason` 为 `"picker"` |
| `change` | `{ color: string; live: boolean }` | 颜色实时变化 |
| `commit` | `string` | 颜色提交 |

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `root` | `HTMLElement` | 浮层内容根元素（`role="dialog"`、`.lg-color-picker`） |
| `popover` | `Popover` | 内部浮层，可用来改定位 / 监听关闭 |
| `value` | `string` | 当前颜色（`#rrggbb`） |
| `isOpen` | `boolean` | 浮层是否打开 |
| `open(anchor)` | `(anchor: PopoverAnchor) => this` | 打开并锚定 |
| `close()` | `() => this` | 关闭 |
| `setValue(color, { silent? })` | `(color: string, options?: { silent?: boolean }) => this` | 程序化设色，默认静默（`silent` 默认为 `true`） |
| `setPalettes(palettes)` | `(palettes: ColorPaletteSection[]) => this` | 替换色板分组并重建 |

### SwatchGrid

独立的色板网格，不带浮层。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `colors` / `columns` / `selected` | 选项 | 颜色列表（`string` 或 `{ value, label?, title? }`）、列数（默认 8）、初始选中色 |
| `onSelect` | 选项 | `(color: string) => void`，点击色块时回调 |
| `root` | 实例 | 根元素（`.lg-swatch-grid`） |
| `setColors(colors)` / `setSelected(color)` | 实例 | 更新颜色 / 选中态，返回 `this` |
| `select` | 事件 | 载荷 `{ color: string }` |

### 其他导出

| 名称 | 说明 |
| --- | --- |
| `openColorPicker(anchor, options)` | 一次性打开取色器的便捷函数，返回 `ColorPicker` 实例 |
| `normalizeHex(value)` | 归一化为 `#rrggbb`；非法输入回退 `#000000` |

### 键盘

| 按键 | 行为 |
| --- | --- |
| `Escape` | 关闭浮层（`Popover.closeOnEscape` 默认开启） |
| `Enter` | hex 输入框中提交当前颜色 |

### 可访问性

根元素带 `role="dialog"`、`aria-label="Color picker"`；hex 输入框、色块与系统取色器入口都有各自的 `aria-label`。

### 样式钩子

`.lg-color-picker__preview`、`__swatch`、`__hex`、`__native`、`__recent`、`__section`、`__section-title`；
`.lg-swatch-grid`、`.lg-swatch-grid__item`、`--selected`。
