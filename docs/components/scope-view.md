---
title: ScopeView
description: 视频示波器：波形、矢量与直方图
---

# ScopeView

视频示波器画布，三种模式：**波形**（waveform，亮度分布）、**矢量**（vectorscope，色度分布）、**直方图**（histogram，RGB / 亮度分布）。组件只负责采样与绘制——画面来源由应用传入（当前节目帧、图片或已解码像素）。

## 基础用法

`source` 传一个 `HTMLCanvasElement`；容器尺寸变化会自动重绘，并处理 devicePixelRatio。

<ComponentDemo name="scope-view/waveform" title="波形：亮度按画面 X 轴铺开" height="300px" />

## 矢量与直方图

`setMode()` 切换模式并重绘；直方图默认 RGB 三通道叠加，`rgb: false` 只看亮度。

<ComponentDemo name="scope-view/vectorscope" title="矢量：色度半径与角度" height="320px" />

<ComponentDemo name="scope-view/histogram" title="直方图：RGB 叠加 / 亮度" height="280px" />

## 实时刷新

每次节目帧更新后调用 `setSource(frame)` 或 `draw()` 即可；采样步长 `pixelStep` 默认 `3`，画面越大越建议调大。

```ts
const scope = new ScopeView({ mode: "waveform", source: programCanvas });
scope.appendTo(host);

// 每帧
scope.setSource(programCanvas);
```

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `mode` | `"waveform" \| "vectorscope" \| "histogram"` | `"waveform"` | 初始模式 |
| `source` | `HTMLCanvasElement \| HTMLImageElement \| ImageData \| null` | `null` | 像素来源；不传只画网格 |
| `pixelStep` | `number` | `3` | 每 N 个像素采一个点，越小越密 |
| `grid` | `boolean` | `true` | 是否画网格 |
| `rgb` | `boolean` | `true` | 直方图是否 RGB 叠加，`false` 只看亮度 |
| `label` | `string` | — | 左上角说明文字 |
| `id` / `className` | `string` | — | 透传到根元素 |
| `onDraw` | `(scope) => void` | — | 每次重绘后回调 |

### Events

| 事件 | 载荷 | 说明 |
| --- | --- | --- |
| `draw` | `{ mode, width, height }` | 每次重绘后派发 |

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `root` / `canvas` | `HTMLElement` / `HTMLCanvasElement` | 根元素 / 画布 |
| `mode` / `source` | `ScopeViewMode` / `ScopeViewSource` | 只读状态 |
| `setMode(mode)` / `setSource(source)` | `(...) => this` | 切换模式 / 来源并重绘 |
| `setPixelStep(step)` | `(step: number) => this` | 改采样步长并重绘 |
| `draw()` | `() => this` | 按当前状态重绘 |
| `appendTo(parent)` / `destroy()` | `(...) => this` / `() => void` | 挂载 / 销毁（断开 ResizeObserver） |

### 样式钩子

`.lg-scope`、`__canvas`、`__label`。

可覆盖的变量：`--lg-scope-bg`、`--lg-scope-grid`、`--lg-scope-trace`、`--lg-scope-frame`、`--lg-scope-label`。

> 直方图与矢量示波器按像素采样，源画面越大越慢；实时场景建议 `pixelStep` 取 `3`–`6`，或先把帧缩到小的离屏画布。
