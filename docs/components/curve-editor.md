---
title: CurveEditor
description: 影调曲线与 cubic-bezier 缓动编辑器：插点、拖拽、键盘微调
---

# CurveEditor

「一条曲线」的编辑原语，两种模式共用同一套坐标、拖拽与键盘逻辑：`points` 是输入→输出的影调曲线（单调三次插值，不过冲），`bezier` 是 cubic-bezier 缓动曲线。曲线求值通过 `sample(x)` 暴露。

## 基础用法

`new CurveEditor({ points })` 建影调曲线；`histogram` 加背景直方图，`readout: true` 显示底部 In / Out 读数。点击空白插点、拖拽移动、双击删点。

<ComponentDemo name="curve-editor/basic" title="影调曲线与直方图" height="360px" />

## 缓动曲线

`mode: "bezier"` 换成缓动模式：两个手柄 + 切线参考线，与 CSS 缓动同源；`allowOvershoot` 打开后 y 可以超出 0..1（`out-back` 这类过冲缓动）。

<ComponentDemo name="curve-editor/bezier" title="cubic-bezier 与过冲" height="360px" />

## 插点、删点与求值

`addPoint()` / `removePoint()` 程序化增删控制点，`sample(x)` 或导出的 `sampleToneCurve(points, x)` 把曲线求值成 LUT。

<ComponentDemo name="curve-editor/points" title="程序化增删点与 LUT 采样" height="360px" />

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `mode` | `"points" \| "bezier"` | `"points"` | 映射曲线 / 缓动曲线 |
| `points` | `CurvePoint[]` | 恒等 `[(0,0),(1,1)]` | 映射模式控制点（0..1） |
| `bezier` | `[number, number, number, number]` | `[0,0,1,1]` | 缓动模式控制值 |
| `allowOvershoot` | `boolean` | `false` | 缓动模式允许 y 超出 0..1 |
| `histogram` | `number[] \| null` | `null` | 背景直方图（每组 0..1） |
| `grid` | `boolean` | `true` | 四等分网格 |
| `height` | `number` | `180` | 高度（px），宽度跟随容器 |
| `maxPoints` | `number` | `16` | 映射模式最多点数 |
| `readout` | `boolean` | `false` | 底部 In / Out 读数 |
| `label` / `className` | `string` | — | `aria-label` 与附加类名 |
| `onChange` / `onCommit` | `(state: CurveEditorState) => void` | — | 拖动中的实时状态 / 一次编辑结束 |

### Events

| 事件 | 载荷 | 说明 |
| --- | --- | --- |
| `change` | `CurveEditorState` | 拖动、插点、键盘微调中的实时状态 |
| `commit` | `CurveEditorState` | 一次编辑结束（松开指针、键盘抬起、双击删点、`reset()`） |
| `select` | `{ index, value }` | 选中手柄变化 |

`CurveEditorState` 是 `{ mode, points, bezier, activeIndex }`。

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `getMode()` / `setMode(mode)` | `() => CurveMode` / `(mode) => this` | 切换模式（会重置选中手柄） |
| `getPoints()` / `setPoints(points)` | `() => CurvePoint[]` / `(points) => this` | 映射控制点，写入时自动规范化 |
| `getBezier()` / `setBezier(curve)` | `() => BezierCurve` / `(curve) => this` | 缓动控制值 |
| `setAllowOvershoot(allow)` | `(allow: boolean) => this` | 放开 / 收紧 y 范围 |
| `getState()` / `setState(partial)` | `() => CurveEditorState` / `(partial) => this` | 一次取 / 放整份状态 |
| `getActiveIndex()` | `() => number` | 当前选中手柄下标 |
| `sample(x)` | `(x: number) => number` | 当前模式的映射函数 |
| `addPoint(x, y?)` / `removePoint(index)` | `(...) => number` / `(...) => boolean` | 插点（返回下标，失败 `-1`）/ 删点（首尾点不可删） |
| `reset()` | `() => this` | 回到恒等（`y = x` / `linear`） |
| `setHistogram(values)` | `(values: number[] \| null) => this` | 更新直方图 |
| `setSize(w, h)` / `refresh()` | `(...) => this` | 手动尺寸 / 重新测量容器 |
| `appendTo(parent)` / `destroy()` | `(parent) => this` / `() => void` | 挂载 / 释放 `ResizeObserver` 与监听 |

### 导出的纯函数

| 函数 | 说明 |
| --- | --- |
| `sampleToneCurve(points, x)` | 单调三次插值求值 |
| `bezierEasing(curve, x)` | cubic-bezier 求值（与 CSS 一致） |
| `normalizePoints(points)` / `normalizeBezier(curve, allowOvershoot)` | 规范化控制点 |
| `IDENTITY_POINTS` / `LINEAR_BEZIER` | 恒等常量 |

### 交互与键盘

| 操作 | 结果 |
| --- | --- |
| 拖拽手柄 | 移动控制点（端点锁定 `x = 0 / 1`，内部点保持最小间距 0.02） |
| 点击空白（映射模式） | 在曲线上插一个点，曲线不跳变 |
| 双击内部手柄 | 删除该点 |
| `Tab` / `Shift+Tab` | 切换选中手柄 |
| `←` `→` `↑` `↓` | 微调 1/128（`Shift` × 8） |
| `Delete` / `Backspace` | 删除选中的内部点 |

### 样式钩子

`.lg-curve-editor`（`--points` / `--bezier` / `--dragging`）、`__plot`、`__frame`、`__grid-line`、`__histogram`、`__identity`、`__guide`、`__curve`、`__handle`（`--active`）、`__readout`。

颜色走 `--lg-curve-editor-*`：`--lg-curve-editor-bg`、`--lg-curve-editor-plot-bg`、`--lg-curve-editor-curve`、`--lg-curve-editor-handle-active`。

> 组件只管**一条**曲线；多通道（Master / R / G / B）由应用维护「通道 → 控制点」的映射，切通道时 `setPoints()`、收到 `change` 时回写。
