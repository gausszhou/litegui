---
title: LineEditor
description: 曲线关键点编辑器
---

# LineEditor

在 canvas 上拖动关键点编辑一条函数曲线，适合曲线映射、缓动、色调曲线这类「一维输入 → 一维输出」的场景。

## 基础用法

第一个参数是关键点数组 `[x, y][]`，坐标按 `xrange` / `yrange` 归一化；其余配置走第二个参数。

<ComponentDemo name="line-editor/basic" title="三段曲线" height="200px" />

## 采样与配色

`show_samples` 会沿曲线等距采样并画出灰点，用来预览重采样结果；三个颜色选项分别控制背景、连线与关键点。

<ComponentDemo name="line-editor/samples" title="8 点采样与自定义配色" height="200px" />

## 程序化读写

`value` 始终指向关键点数组（原地修改），`addValue()` 插入新点并重绘；`getValueAt(x)` 取插值、`resample(n)` 取采样。

<ComponentDemo name="line-editor/read-write" title="增点、取值与重采样" height="250px" />

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `width` | `number \| string` | `200` | 根元素宽度；canvas 初始宽度取同一值，之后跟随容器宽度重算 |
| `height` | `number` | `50` | canvas 高度 |
| `xrange` / `yrange` | `[number, number]` | `[0, 1]` | 归一化坐标范围 |
| `defaulty` | `number` | `0.5` | 曲线两端与越界 `x` 的兜底 `y` |
| `no_trespassing` | `boolean` | `false` | 禁止关键点越过相邻点 |
| `show_samples` | `number` | `0` | 采样点数量，`0` 表示不画 |
| `bgcolor` / `linecolor` / `pointscolor` | `string` | `#222` / `#444` / `#5AF` | 背景、连线、关键点颜色 |
| `extraclass` | `string` | — | 追加到根元素（`.curve`）上的 class |
| `callback` | `(value: number[][]) => void` | — | 值变化回调；提供后不再派发 `change` |

### Events

| 事件 | 载荷 | 说明 |
| --- | --- | --- |
| `change` | `CustomEvent` | 拖拽关键点或松开时派发；**仅在未提供 `callback` 时抛出** |

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `root` | `HTMLDivElement` | 根元素（class 为 `.curve`，不是 `lg-` 前缀） |
| `value` | `number[][]` | 关键点数组 `[x, y][]`，按 `x` 升序原地维护 |
| `getValueAt(x)` | `(x: number) => number` | 取 `x` 处的线性插值；越界返回 `defaulty` |
| `resample(n)` | `(samples: number) => number[]` | 按 `n` 等距重采样，返回 `y` 数组 |
| `addValue(point)` | `(point: number[]) => void` | 按 `x` 顺序插入关键点并重绘 |
| `redraw()` | `() => void` | 重新绘制 canvas |

> 根元素 class 是历史遗留的 `.curve`，需要改样式时以此为钩子。
> LineEditor 属于 experimental API，后续版本可能调整。
