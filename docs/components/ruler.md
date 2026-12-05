---
title: Ruler
description: 水平 / 垂直标尺：刻度、区间、指针标记、缩放与滚动偏移
---

# Ruler

标尺：一排按「单位 × zoom」换算的刻度，配有可选的区间层与指针标记。水平标尺贴顶、垂直标尺贴左，
点击 / 拖动 / 键盘都会把位置吸附后派发 `seek`。组件只负责刻度与标记，画布内容与滚动容器仍归应用。

## 基础用法

不传 `length` 时标尺跟随容器尺寸（`ResizeObserver` 会重算刻度）；`zoom` 是每单位像素，`offset` 是像素 0
对应的单位值。点击或拖动设置标记，方向键步进。

<ComponentDemo name="ruler/basic" title="缩放、滚动偏移与指针标记" height="190px" />

## 单位与方向

`orientation` 切水平 / 垂直，`unit` 只控制标签格式：`px` 取整，`mm` / `cm` / `in` 最多两位小数并去掉尾零。
垂直标尺通过容器高度自动取长度，常与水平标尺组成画布的两条边。

<ComponentDemo name="ruler/units" title="厘米 / 像素与水平 / 垂直组合" height="280px" />

## 区间与吸附

`ranges` 在刻度下面画区间（in/out、选中区段、镜头范围），支持 `color` / `className` / `label`；`snap` 是
吸附步长，`false` 关闭。区间超出可视范围的部分会被裁掉。

<ComponentDemo name="ruler/ranges" title="区间层与吸附步长" height="180px" />

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `orientation` | `"horizontal" \| "vertical"` | `"horizontal"` | 标尺方向 |
| `unit` | `"px" \| "mm" \| "cm" \| "in"` | `"px"` | 标签单位（只影响格式，不参与换算） |
| `zoom` | `number` | `1` | 每单位像素 |
| `offset` | `number` | `0` | 像素 0 对应的单位值（滚动偏移） |
| `length` | `number` | 跟随布局 | 标尺长度（像素）；`0` 或不传时按容器尺寸自动测量 |
| `thickness` | `number` | 水平 `22` / 垂直 `24` | 标尺厚度（像素） |
| `minLabelGap` | `number` | `56` | 主刻度标签之间的最小像素距离，用来挑刻度步长 |
| `snap` | `number \| false` | `false` | 吸附步长（单位），`false` 关闭 |
| `marker` | `number \| null` | `null` | 指针标记位置（单位） |
| `ranges` | `RulerRange[]` | `[]` | 区间层 |
| `label` | `string` | `"标尺"` | `aria-label` |
| `className` / `id` | `string` | — | 附加到根节点 |
| `onSeek` | `(payload: RulerSeekPayload) => void` | — | 指针 / 键盘交互后触发 |
| `onMarkerChange` | `(value: number \| null) => void` | — | 标记变化（`setMarker` 或交互） |

`RulerRange` 是 `{ start, end, color?, className?, label? }`，单位与 `unit` 一致。

### Events

| 事件 | 载荷 | 说明 |
| --- | --- | --- |
| `seek` | `{ value, source }` | 点击 / 拖动（`pointer`）或键盘（`keyboard`）后的吸附值 |
| `markerchange` | `{ value }` | 标记变化；`setMarker(value, { silent: true })` 不派发 |

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `root` / `band` / `rangesLayer` / `markerEl` | `HTMLElement` | 根节点、刻度层、区间层、标记 |
| `orientation` / `unit` / `zoom` / `offset` / `length` / `marker` / `ranges` | 只读状态 | 当前值（`ranges` 返回副本） |
| `setZoom(zoom)` / `setOffset(offset)` / `setLength(px)` / `setUnit(unit)` / `setRanges(ranges)` | `(...) => this` | 改状态并重绘 |
| `setView({ zoom, offset, ranges })` | `(...) => this` | 一次更新缩放 / 偏移 / 区间，只重绘一次 |
| `setMarker(value, { silent })` | `(...) => this` | 设标记（`null` 隐藏） |
| `pixelToValue(px)` / `valueToPixel(value)` | `(...) => number` | 换算 |
| `appendTo(parent)` / `destroy()` | `(...) => this` / `void` | 挂载 / 移除并断开 `ResizeObserver` |

### 键盘

| 按键 | 说明 |
| --- | --- |
| `←` / `→`（垂直为 `↑` / `↓`） | 标记 ± 一个步长（`snap` 或主刻度） |
| `Shift` + 方向键 | 步长 ×10 |
| `PageUp` / `PageDown` | 步长 ×10 |
| `Home` / `End` | 跳到可视范围首 / 尾 |

### 主题变量

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `--lg-ruler-thickness` | `22px` / `24px` | 厚度（由 `thickness` 写到行内） |
| `--lg-ruler-bg` / `--lg-ruler-border` | `--lg-color-header` / `--lg-color-border` | 背景与分隔线 |
| `--lg-ruler-tick` / `--lg-ruler-label` | `--lg-color-text-muted` | 刻度与标签颜色 |
| `--lg-ruler-accent` / `--lg-ruler-marker` | `--lg-color-accent` / `#ff5c5c` | 焦点描边 / 标记颜色 |
| `--lg-ruler-range` | `rgba(71, 114, 179, 0.35)` | 区间默认底色 |
