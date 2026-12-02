---
title: CurveEditor
description: 影调曲线与 cubic-bezier 缓动编辑器：插点 / 拖拽 / 键盘微调 / 过冲
---

# CurveEditor

`CurveEditor` 是「一条曲线」的编辑原语，两种模式共用同一套坐标、拖拽与键盘逻辑：

- **`points`（影调曲线）**：输入 → 输出映射，Fritsch–Carlson 单调三次插值（插值不过冲、不会回勾），
  点击空白插点、拖拽、双击删点，可选直方图背景。photoshop / Lightroom 的 Curves 面板就是这种。
- **`bezier`（缓动曲线）**：cubic-bezier `x1, y1, x2, y2`，两个手柄 + 切线参考线，
  与 CSS / 动画缓动同源，`allowOvershoot` 时 y 可以超出 0..1（`out-back` 这类过冲缓动）。

曲线求值通过 `sample(x)` 暴露（映射模式返回 `f(x)`，缓动模式返回进度），
也可以直接用导出的 `sampleToneCurve(points, x)` / `bezierEasing(curve, x)` 在渲染循环里批量求值。

<ComponentDemo name="curve-editor/basic" title="影调曲线 + 缓动曲线" height="700px" />

<<< @/demos/curve-editor/basic.vue

## 用法

```ts
import { CurveEditor, sampleToneCurve } from "@gausszhou/litegui-components";

const editor = new CurveEditor({
  points: [
    { x: 0, y: 0 },
    { x: 0.5, y: 0.6 },
    { x: 1, y: 1 }
  ],
  histogram: bins,          // 可选：0..1 的背景直方图
  height: 220,
  readout: true,            // 底部 In / Out 读数
  onChange: state => applyCurve(state.points),   // 拖动中的实时值
  onCommit: state => pushHistory(state.points)   // 一次编辑结束
});
editor.appendTo(panel);

// 生成 256 级 LUT
const lut = Array.from({ length: 256 }, (_, index) => Math.round(editor.sample(index / 255) * 255));
```

缓动模式：

```ts
const easing = new CurveEditor({
  mode: "bezier",
  bezier: [0.34, 1.56, 0.64, 1],   // out-back
  allowOvershoot: true,           // 允许 y > 1
  readout: true
});
easing.appendTo(host);
const progress = easing.sample(0.5);
```

## 交互

| 操作 | 结果 |
| --- | --- |
| 拖拽手柄 | 移动控制点（端点锁定 `x = 0 / 1`，内部点保持最小间距 0.02） |
| 点击空白（映射模式） | 在曲线上插一个点，`y` 取当前曲线值，插入时曲线不跳变 |
| 双击内部手柄 | 删除该点 |
| `Tab` / `Shift+Tab` | 切换选中手柄 |
| `← → ↑ ↓` | 微调 1/128（`Shift` × 8） |
| `Delete` / `Backspace` | 删除选中的内部点 |

拖动过程派发 `change`，一次编辑结束派发 `commit`（松开指针、键盘抬起、双击删点、`reset()`）。

## API

### 选项

| 选项 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| `mode` | `"points" \| "bezier"` | `"points"` | 映射曲线 / 缓动曲线 |
| `points` | `CurvePoint[]` | 恒等 `[(0,0),(1,1)]` | 映射模式控制点（0..1） |
| `bezier` | `[number, number, number, number]` | `[0,0,1,1]` | 缓动模式控制值 |
| `allowOvershoot` | `boolean` | `false` | 缓动模式允许 y 超出 0..1 |
| `histogram` | `number[] \| null` | `null` | 背景直方图（0..1） |
| `grid` | `boolean` | `true` | 四等分网格 |
| `height` | `number` | `180` | 高度；宽度跟随容器 |
| `maxPoints` | `number` | `16` | 映射模式最多点数 |
| `readout` | `boolean` | `false` | 底部读数 |
| `label` / `className` | `string` | — | `aria-label` 与附加类名 |
| `onChange` / `onCommit` | `(state) => void` | — | 实时 / 结束回调，另有同名事件 |

### 方法

| 方法 | 说明 |
| --- | --- |
| `getMode()` / `setMode(mode)` | 切换模式（会重置选中手柄） |
| `getPoints()` / `setPoints(points)` | 映射控制点，写入时自动规范化（夹取、排序、端点锁定） |
| `getBezier()` / `setBezier(curve)` | 缓动控制值 |
| `getState()` / `setState(partial)` | 一次取/放 `{ mode, points, bezier, activeIndex }` |
| `getActiveIndex()` / 事件 `select` | 当前选中手柄 |
| `sample(x)` | 当前模式的映射函数 |
| `addPoint(x, y?)` / `removePoint(index)` | 插点（返回下标，失败 -1）/ 删点（首尾点不可删） |
| `reset()` | 回到恒等（`y = x` / `linear`） |
| `setHistogram(values)` | 更新直方图 |
| `setSize(w, h)` / `refresh()` | 手动尺寸 / 重新测量容器 |
| `appendTo(parent)` / `destroy()` | 挂载 / 释放 `ResizeObserver` 与监听 |

### 导出的纯函数

| 函数 | 说明 |
| --- | --- |
| `sampleToneCurve(points, x)` | 单调三次插值求值 |
| `bezierEasing(curve, x)` | cubic-bezier 求值（牛顿迭代 + 二分兜底，与 CSS 一致） |
| `normalizePoints(points)` / `normalizeBezier(curve, allowOvershoot)` | 规范化 |
| `IDENTITY_POINTS` / `LINEAR_BEZIER` | 恒等常量 |

## 主题

BEM：`.lg-curve-editor`（`--points` / `--bezier` / `--dragging`）、`__plot`、`__frame`、`__grid-line`、
`__histogram`、`__identity`、`__guide`、`__curve`、`__handle`（`--active`）、`__readout`。

颜色走 `--lg-curve-editor-*`（回落到通用 token）：

```css
.lg-curve-editor {
  --lg-curve-editor-bg: #14161a;
  --lg-curve-editor-plot-bg: #0f1114;
  --lg-curve-editor-curve: #7fb2ff;
  --lg-curve-editor-handle-active: #ffffff;
}
```

## 注意

- 组件只管**一条**曲线。多通道（Master / R / G / B）由应用自己维护「通道 → 控制点」的映射，
  切通道时 `setPoints()`、收到 `change` 时回写，见上面的 demo。
- 映射模式的控制点首尾 `x` 固定为 0 / 1：曲线必须是函数，端点才能定义 0 与 255 的映射。
- 缓动模式 `x1` / `x2` 被限制在 0..1（否则曲线不再是 `f(x)`），`y` 受 `allowOvershoot` 控制。
