---
title: NumberField
description: 可拖拽的数值输入框
---

# NumberField

属性面板里的数值输入框：拖动 scrub 实时预览、松开提交，也能直接输入；`onChange` / `onCommit` 两段式语义让「实时预览 + 撤销栈」各归各位。

## 基础用法

拖动超过 3px 进入 scrub，拖动中只发 `live` 的 `onChange`；松开、`Enter` 或失焦才走 `onCommit`。

<ComponentDemo name="number-field/basic" title="拖拽与键盘" height="150px" />

## 范围、步进与单位

`step` 决定键进步长与 scrub 的最小变化量，`precision` 决定显示小数位，`unit` 只是显示后缀。

<ComponentDemo name="number-field/bounds" title="0.05 步进与禁用态" height="160px" />

## 变更与提交

`onChange(value, { live })` 覆盖拖动过程，`onCommit(value)` 只在值真正落定时触发；两者也有同名事件可订阅。

<ComponentDemo name="number-field/events" title="change / commit 事件" height="220px" />

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `value` | `number` | `0` | 初始值 |
| `min` / `max` | `number` | — | 取值范围，超界夹取 |
| `step` | `number` | `1` | 键进步长；scrub 时按 `dragSensitivity × step` 计算 |
| `precision` | `number` | `0` | 显示小数位 |
| `unit` | `string` | — | 后缀单位（`px` / `%` / `°`…），不参与数值解析 |
| `width` | `number \| string` | `72` | 宽度，数字按 px |
| `disabled` | `boolean` | `false` | 禁用输入与 scrub |
| `title` | `string` | — | 悬浮提示，同时作为 `aria-label` |
| `id` / `className` | `string` | — | 透传到根元素 |
| `dragSensitivity` | `number` | `0.5` | 每像素步数（`Shift` ×10、`Alt` ×0.1） |
| `onChange` | `(value: number, meta: { live: boolean }) => void` | — | 值变化回调（含拖动中） |
| `onCommit` | `(value: number) => void` | — | 提交回调（松开 / `Enter` / 失焦） |

> 构造函数的第一个参数也可以直接是初始值：`new NumberField(12, { min: 0 })`。

### Events

| 事件 | 载荷 | 说明 |
| --- | --- | --- |
| `change` | `{ value: number; live: boolean }` | 值变化；拖动中 `live` 为 `true` |
| `commit` | `number` | 值落定后派发（与 `onCommit` 同一时机） |

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `root` | `HTMLElement` | 根元素（`.lg-number-field`） |
| `input` | `HTMLInputElement` | 内部输入框 |
| `unitElement` | `HTMLElement \| null` | 单位后缀元素，未传 `unit` 时为 `null` |
| `value` | `number` | 当前值（getter / setter，`set` 等价于 `setValue`） |
| `setValue(value, { silent?, commit?, precision? })` | `(value: number, options?) => this` | 程序化设值；默认只触发 `change`，`commit: true` 时再提交 |
| `setBounds(min?, max?, step?)` | `(min?: number, max?: number, step?: number) => this` | 更新范围与步进并重绘 |
| `setDisabled(disabled)` | `(disabled: boolean) => this` | 禁用 / 启用 |
| `focus()` | `() => this` | 聚焦并全选输入框内容 |

### 键盘

| 按键 | 行为 |
| --- | --- |
| `ArrowUp` / `ArrowDown` | 加 / 减一个 `step` |
| `Shift` + `ArrowUp` / `ArrowDown` | 步长 ×10 |
| `Alt` + `ArrowUp` / `ArrowDown` | 步长 ×0.1 |
| `Enter` | 解析输入框文本并提交 |
| `Escape` | 还原到最近一次提交的值 |

### 可访问性

内部 `<input>` 带 `aria-label`（取 `title`，未传时为 `Number`）与 `inputMode="decimal"`；
scrub 期间根元素会加 `.lg-number-field--scrubbing`，并在最近的自定义容器上写 `data-lg-state="number-drag"`，方便外层禁用 hover / 文本选择。

### 样式钩子

`.lg-number-field`、`--disabled`、`--scrubbing`、`.lg-number-field__input`、`.lg-number-field__unit`。
