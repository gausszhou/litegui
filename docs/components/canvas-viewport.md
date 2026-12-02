---
title: CanvasViewport
description: 2D 画布视口：平移、以光标为锚点缩放、适合窗口与 overlay 插槽
---

# CanvasViewport

`CanvasViewport` 是 2D 画布的视图原语：把「平移 / 以光标为锚点缩放 / 适合窗口 / 100% /
屏幕↔内容坐标换算 / overlay 插槽」收敛到一处，内容（图片、`<canvas>`、DOM 图层）由应用放进
`stage`，领域逻辑仍留在应用。

18 个 demo 应用里 lightcraft 的 `viewer.ts`、photocraft 的 `workspace.ts` 与库里的 `ImageEditor`
各写过一份同样的视图数学，现在统一走这个组件（`ImageEditor` 已改为它的薄封装）。

<ComponentDemo name="canvas-viewport/basic" title="基础用法" height="360px" />

<<< @/demos/canvas-viewport/basic.vue

## 用法

```ts
import { CanvasViewport } from "@gausszhou/litegui-components";

const viewport = new CanvasViewport({
  width: 1920,
  height: 1080,          // 内容坐标系尺寸；省略则从 content 元素测量
  background: "grid",    // grid / checker / plain
  initialView: "fit",    // fit = 自适应；actual = 100%
  fitPadding: 32,
  minZoom: 0.05,
  maxZoom: 32,
  onViewChange: state => setZoomLabel(state.zoom)
});

viewport.setContent(canvas);          // 放进缩放舞台
viewport.appendTo(document.querySelector("#stage")!);

// 叠加浮层：viewport = 屏幕坐标（不缩放），content = 内容坐标（跟随缩放）
viewport.addOverlay(zoomBadge);
viewport.addOverlay(pinMarker, "content");

viewport.on("zoom", zoom => setZoomLabel(zoom));
```

## Options

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `width` / `height` | `number` | 从 `content` 测量 | 内容尺寸（内容坐标系，不是 CSS 像素） |
| `content` | `HTMLElement` | — | 初始内容元素 |
| `zoom` | `number` | `1` | 初始缩放 |
| `minZoom` / `maxZoom` | `number` | `0.05` / `32` | 缩放范围 |
| `zoomStep` | `number` | `1.15` | 每档滚轮 / 快捷键缩放系数 |
| `initialView` | `"fit" \| "actual"` | `"actual"` | 初始视图 |
| `wheel` | `"zoom" \| "pan"` | `"zoom"` | 滚轮行为；按住 Ctrl/⌘ 始终缩放 |
| `panButton` | `number` | `1` | 平移鼠标键（0 左 / 1 中 / 2 右） |
| `panWithLeftDrag` | `boolean` | `true` | 左键拖拽平移（按钮/输入框等交互元素上除外） |
| `spaceToPan` | `boolean` | `true` | 空格 + 左键平移 |
| `doubleClickToToggle` | `boolean` | `true` | 双击在「适合窗口 / 100%」间切换 |
| `fitPadding` | `number` | `24` | 自适应时四周留白（px） |
| `background` | `"grid" \| "checker" \| "plain"` | `"grid"` | 背景样式 |
| `label` | `string` | `"Canvas viewport"` | 无障碍名称 |
| `onViewChange` / `onZoom` / `onPan` / `onResize` | 回调 | — | 与同名事件一一对应 |

## 方法与事件

| 名称 | 说明 |
| --- | --- |
| `setZoom(value, { anchor, emit })` | 缩放；`anchor` 是视口内的屏幕坐标，默认视口中心 |
| `zoomIn(factor?, anchor?)` / `zoomOut(factor?, anchor?)` | 按档位缩放 |
| `fit()` / `reset()` | 适合窗口（并持续自适应）/ 100% 居中 |
| `setPan({ x, y })` / `getPan()` | 内容中心相对视口中心的偏移 |
| `getZoom()` / `getState()` / `setState(state)` | 读取与恢复视图状态 |
| `setContent(el)` / `setContentSize(w, h)` / `refreshContentSize()` | 内容；异步加载完成后重新测量 |
| `screenToContent(point)` / `contentToScreen(point)` | 坐标换算（相对视口左上角） |
| `setViewportSize(w, h)` | 手动告知视口尺寸（默认由 `ResizeObserver` 测量） |
| `addOverlay(el, "viewport" \| "content")` / `removeOverlay(el)` | overlay 插槽 |
| `setBackground(kind)` | 切换背景 |
| `appendTo(parent)` / `destroy()` | 挂载 / 释放窗口监听与 observer |

事件：`view`（`CanvasViewportState`）、`zoom`、`pan`、`resize`。

## 交互

- 滚轮：以光标为锚点缩放（`wheel: "pan"` 时改为平移）。
- 中键拖拽、或左键拖拽（点在按钮/输入框/`[data-lg-viewport-no-pan]` 上时不触发）平移。
- 空格 + 左键平移；拖拽结束会吞掉随之而来的 `click`，避免误触内容。
- 键盘：`+` / `-` 缩放、`0` 适合窗口、`1` 回到 100%。

## BEM 与主题

`.lg-canvas-viewport`、`__backdrop`、`__stage`、`__overlays`；状态类 `--panning`、`--space`，
背景由 `data-background` 切换。

可覆盖的变量：`--lg-canvas-viewport-bg`、`--lg-canvas-viewport-grid`、
`--lg-canvas-viewport-checker`、`--lg-canvas-viewport-checker-bg`。
