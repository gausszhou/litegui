---
title: SliderRow
description: 标签 + 滑块 + 数值行
---

# SliderRow

属性面板里的标准一行：标签、原生 `range` 滑块、数值框、可选复位按钮。滑块与数值框双向同步，滑块 `input` 发 `live` 变更、`change` 事件提交。

## 基础用法

`label` 必填；给了 `defaultValue` 才会出现右侧复位按钮。

<ComponentDemo name="slider-row/basic" title="带复位的数值行" height="130px" />

## 精简与禁用

`showField: false` 去掉数值框，`showLabel: false` 交给外层排版；`disabled` 会同时锁住滑块与数值框。

<ComponentDemo name="slider-row/compact" title="仅滑块与禁用态" height="150px" />

## 程序化更新

`setValue` 写值、`setRange` 改区间、`reset()` 回默认值；三者都会同步滑块、数值框与事件。

<ComponentDemo name="slider-row/state" title="setValue / setRange / reset" height="230px" />

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `label` | `string` | 必填 | 左侧标签，同时作为滑块 `aria-label` |
| `value` | `number` | `min ?? 0` | 初始值 |
| `min` / `max` | `number` | `0` / `100` | 区间 |
| `step` | `number` | `(max - min) / 100` | 滑块步进（同时用于数值框） |
| `precision` | `number` | `0` | 数值框小数位与吸附精度 |
| `unit` | `string` | — | 数值框后缀 |
| `defaultValue` | `number` | — | 提供后显示复位按钮 |
| `showField` | `boolean` | `true` | 是否显示右侧数值框 |
| `showLabel` | `boolean` | `true` | 是否渲染左侧标签（嵌入面板时传 `false`） |
| `fieldWidth` | `number \| string` | `58` | 数值框宽度 |
| `disabled` | `boolean` | `false` | 禁用滑块与数值框 |
| `format` | `(value: number) => string` | — | 自定义标签的 `title` 文案 |
| `onChange` | `(value: number, meta: { live: boolean }) => void` | — | 值变化回调 |
| `onCommit` | `(value: number) => void` | — | 提交回调（滑块松开 / 数值框提交） |

### Events

| 事件 | 载荷 | 说明 |
| --- | --- | --- |
| `change` | `{ value: number; live: boolean }` | 滑块拖动中 `live` 为 `true`，松开时为 `false` |
| `commit` | `number` | 值落定后派发 |
| `reset` | `number` | 点击复位按钮或调用 `reset()` 后派发 |

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `root` | `HTMLElement` | 根元素（`.lg-slider-row`） |
| `labelElement` | `HTMLElement` | 左侧标签 |
| `range` | `HTMLInputElement` | 原生 `<input type="range">` |
| `field` | `NumberField \| null` | 右侧数值框，`showField: false` 时为 `null` |
| `resetButton` | `HTMLButtonElement \| null` | 复位按钮，未传 `defaultValue` 时为 `null` |
| `value` | `number` | 当前值 |
| `setValue(value, { silent? })` | `(value: number, options?: { silent?: boolean }) => this` | 设值并同步滑块 / 数值框；默认派发 `change` |
| `setRange(min, max, step?)` | `(min: number, max: number, step?: number) => this` | 改区间（同时更新数值框边界） |
| `setDisabled(disabled)` | `(disabled: boolean) => this` | 禁用 / 启用 |
| `reset()` | `() => this` | 回到 `defaultValue`（没有则回到 `min`）并派发 `reset` |

### 键盘

| 按键 | 行为 |
| --- | --- |
| `ArrowLeft` / `ArrowRight` | 减 / 加一个 `step`（原生 `range` 行为） |
| `Home` / `End` | 跳到 `min` / `max` |

### 可访问性

滑块带 `aria-label`（取 `label`）；复位按钮为 `<button type="button">`，`aria-label` 为 `重置 <label>`，图标用 `rotate-ccw`。

### 样式钩子

`.lg-slider-row`、`--disabled`、`.lg-slider-row__label`、`__range`、`__field`、`__reset`。
