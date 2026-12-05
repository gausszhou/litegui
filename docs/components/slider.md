---
title: Slider
description: 滑块
---

# Slider

滑块用于在 `[min, max]` 区间内取值，支持鼠标拖动与方向键微调。

## 基础用法

<ComponentDemo name="slider/basic" title="基础用法" height="120px" />

## 区间与步长

`min` / `max` 决定区间，`step` 决定方向键与吸附的最小变化量。

<ComponentDemo name="slider/range" title="0–60，步进 1" height="140px" />

## 配合外部状态

滑块只负责取值与回调，显示格式、吸附、撤销都由使用方决定。

<ComponentDemo name="slider/frame" title="帧号滑块" height="160px" />

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `min` | `number` | `0` | 最小值 |
| `max` | `number` | `1` | 最大值 |
| `step` | `number` | `(max - min) / 100` | 步长（方向键与 `Home`/`End` 使用） |

### Events

| 回调 | 载荷 | 说明 |
| --- | --- | --- |
| `onChange` | `value: number` | 值变化（拖动、键盘、`setValue` 均触发） |

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `root` | `HTMLDivElement` | 根元素（`role="slider"`、`tabindex="0"`） |
| `getValue()` | `() => number` | 当前值 |
| `setValue(value, skipEvent?)` | `(value: number, skipEvent?: boolean) => void` | 设置值；`skipEvent` 为真时不触发回调 |
| `setRange(min, max)` | `(min: number, max: number) => this` | 改区间并重绘 |
| `focus()` | `() => this` | 聚焦根元素 |

### 键盘

| 按键 | 行为 |
| --- | --- |
| `ArrowLeft` / `ArrowDown` | 减一个 `step` |
| `ArrowRight` / `ArrowUp` | 加一个 `step` |
| `Home` / `End` | 跳到 `min` / `max` |
