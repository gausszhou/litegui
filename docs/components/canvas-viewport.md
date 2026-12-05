---
title: CanvasViewport
description: 2D 画布视口：平移、以光标为锚点缩放、适合窗口与 overlay 插槽
---

# CanvasViewport

2D 画布的视图原语：平移、以光标为锚点缩放、适合窗口 / 100%、屏幕↔内容坐标换算与 overlay 插槽。内容（图片、`<canvas>`、DOM 图层）由应用放进 `stage`，领域逻辑仍留在应用。

## 基础用法

`new CanvasViewport({ width, height, initialView })` 给出**内容坐标系**尺寸，再 `setContent()` 放进要缩放的元素。尺寸显式给出后组件不再从 DOM 反测（舞台里的 `getBoundingClientRect()` 是缩放后的值）。

<ComponentDemo name="canvas-viewport/basic" title="平移、缩放、适合窗口" height="380px" />

## overlay 插槽

`addOverlay(el)` 默认锚定视口（屏幕坐标，不缩放）；`addOverlay(el, "content")` 放进缩放舞台，跟随内容一起平移缩放。`screenToContent()` / `contentToScreen()` 负责坐标换算。

<ComponentDemo name="canvas-viewport/overlays" title="两种 overlay 锚点与坐标换算" height="380px" />

## 背景与缩放范围

背景是 `grid` / `checker` / `plain` 三选一，`setZoomRange()` 可以在运行时收紧或放宽缩放边界（比如 `fit × 0.5 ~ 4`）。

<ComponentDemo name="canvas-viewport/backgrounds" title="背景样式与动态缩放范围" height="380px" />

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `width` / `height` | `number` | 从 `content` 测量 | 内容尺寸（内容坐标系，不是 CSS 像素） |
| `content` | `HTMLElement` | — | 初始内容元素 |
| `zoom` | `number` | `1` | 初始缩放 |
| `minZoom` / `maxZoom` | `number` | `0.05` / `32` | 缩放范围 |
| `zoomStep` | `number` | `1.15` | 每档滚轮 / 快捷键缩放系数 |
| `initialView` | `"fit" \| "actual"` | `"actual"` | 初始视图（`fit` 会等尺寸可测后自适应） |
| `wheel` | `"zoom" \| "pan"` | `"zoom"` | 滚轮行为；按住 Ctrl / ⌘ 始终缩放 |
| `panButtons` | `number[]` | `[1]` | 始终用于平移的鼠标键（0 左 / 1 中 / 2 右） |
| `canStartPan` | `(event, viewport) => boolean` | — | 自定义平移判定，设置后取代默认左键 / 空格启发式 |
| `panWithLeftDrag` | `boolean` | `true` | 左键拖拽平移（按钮 / 输入框等交互元素上除外） |
| `spaceToPan` | `boolean` | `true` | 空格 + 左键平移 |
| `doubleClickToToggle` | `boolean` | `true` | 双击在「适合窗口 / 100%」间切换 |
| `fitPadding` | `number` | `24` | 自适应时四周留白（px） |
| `background` | `"grid" \| "checker" \| "plain"` | `"grid"` | 背景样式 |
| `label` | `string` | `"Canvas viewport"` | 无障碍名称 |
| `onViewChange` / `onZoom` / `onPan` / `onResize` | 回调 | — | 与同名事件一一对应 |

### Events

| 事件 | 载荷 | 说明 |
| --- | --- | --- |
| `view` | `CanvasViewportState` | 视图变化（`zoom`、`x`、`y`、内容与视口尺寸） |
| `zoom` | `number` | 缩放变化 |
| `pan` | `{ x, y }` | 平移变化（内容中心相对视口中心的偏移） |
| `resize` | `{ width, height }` | 视口尺寸变化 |

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `root` / `backdrop` / `stage` | `HTMLElement` | 根节点 / 背景层 / 缩放舞台 |
| `setZoom(value, { anchor, emit })` | `(value: number, opts?) => this` | 缩放，`anchor` 是视口内屏幕坐标，默认视口中心 |
| `zoomIn(factor?, anchor?)` / `zoomOut(factor?, anchor?)` | `(...) => this` | 按档位缩放 |
| `fit(emit?)` / `reset(emit?)` | `(...) => this` | 适合窗口（并持续自适应）/ 100% 居中 |
| `setPan({ x, y })` / `getPan()` | `(...) => this` / `() => { x, y }` | 平移 |
| `setZoomRange(min, max)` | `(min: number, max: number) => this` | 动态收紧 / 放宽缩放范围 |
| `getZoom()` / `getState()` / `setState(state)` | `(...) => number` / `() => CanvasViewportState` | 读取与恢复视图状态 |
| `getContentSize()` / `getViewportSize()` / `getFitZoom()` / `isFitted()` | `(...) => ...` | 尺寸与自适应状态 |
| `setContent(el)` / `setContentSize(w, h)` / `refreshContentSize(force?)` | `(...) => this` | 内容与尺寸（显式尺寸不会被反测覆盖，重测传 `force`） |
| `screenToContent(point)` / `contentToScreen(point)` | `(point) => CanvasViewportPoint` | 坐标换算（相对视口左上角） |
| `setViewportSize(w, h)` | `(w: number, h: number) => this` | 手动告知视口尺寸（默认由 `ResizeObserver` 测量） |
| `addOverlay(el, "viewport" \| "content")` / `removeOverlay(el)` | `(...) => this` | overlay 插槽 |
| `setBackground(kind)` | `(kind) => this` | 切换背景 |
| `appendTo(parent)` / `destroy()` | `(parent) => this` / `() => this` | 挂载 / 释放窗口监听与 observer |

### 键盘

`+` / `-` 缩放、`0` 适合窗口、`1` 回到 100%。

### 交互

滚轮以光标为锚点缩放（`wheel: "pan"` 时改为平移）；中键或左键拖拽平移（落在按钮 / 输入框 / `[data-lg-viewport-no-pan]` 上时不触发）；空格 + 左键也能平移；拖拽结束会吞掉随之而来的 `click`。

### 样式钩子

`.lg-canvas-viewport`（`data-background` 切背景、`--panning` / `--space` 状态）、`__backdrop`、`__stage`、`__overlays`。

可覆盖的变量：`--lg-canvas-viewport-bg`、`--lg-canvas-viewport-grid`、`--lg-canvas-viewport-checker`、`--lg-canvas-viewport-checker-bg`。
