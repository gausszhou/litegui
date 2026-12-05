---
title: Dragger
description: 可拖拽数值输入
---

# Dragger

「可拖拽的数值框」：拖动右侧竖条、滚轮或方向键都能改值，也可以直接输入；常用于属性面板里的数值项。

## 基础用法

`new Dragger(value, options)` 创建，`root` 里是一个输入框加一条拖拽手柄。拖动、滚轮、方向键都会派发原生 `change`。

<ComponentDemo name="dragger/basic" title="基础用法" height="120px" />

## 范围、精度与单位

`min` / `max` 在每次改值后夹取；`precision` 决定显示与写回的小数位；`units` 只是显示后缀，不参与 `getValue()`。

<ComponentDemo name="dragger/range" title="0–100%，一位小数" height="130px" />

## 拖拽事件

拖动开始/结束会在 `root` 上派发 `start_dragging` / `stop_dragging`，配合 `horizontal` 可以做横向滑杆式的数值调节。

<ComponentDemo name="dragger/drag" title="横向拖拽与拖拽事件" height="170px" />

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `min` / `max` | `number` | — | 取值范围；超界时夹取到边界 |
| `step` | `number` | `1` | 每次拖拽 / 滚轮 / 方向键的基础步长 |
| `precision` | `number` | `3` | 显示与写回的小数位 |
| `units` | `string` | — | 显示后缀（如 `%`、`px`），不写进 `value` |
| `horizontal` | `boolean` | `false` | 为 `true` 时只取横向位移（默认纵向） |
| `linear` | `boolean` | `false` | 默认按指数曲线映射位移，`true` 改为线性 |
| `disabled` | `boolean` | `false` | 禁用输入与拖拽 |
| `full` | `boolean` | `false` | 输入外壳占满父容器宽度 |
| `extraclass` | `string` | — | 追加到 `root` 与输入外壳上的 class |
| `dragger_class` | `string` | `"full"` | 输入框尺寸修饰，追加为 `lg-input__field--<值>` |
| `tab_index` | `number` | — | 输入框的 `tabindex` |

### Events

| 事件 | 载荷 | 说明 |
| --- | --- | --- |
| `change` | 原生 `Event` | 原生事件，派发在 `input` 上；拖动、滚轮、方向键、输入提交都会触发 |
| `start_dragging` | `CustomEvent` | 派发在 `root` 上，开始拖动手柄时触发 |
| `stop_dragging` | `CustomEvent` | 派发在 `root` 上，松开或取消拖动时触发 |

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `root` | `HTMLDivElement` | 根元素（`.lg-dragger`） |
| `input` | `HTMLInputElement` | 内部输入框，`change` 事件在这里派发 |
| `dragger` | `HTMLDivElement` | 右侧拖拽手柄（`.lg-dragger__widget`） |
| `wrap` | `HTMLSpanElement` | 输入外壳（`.lg-input`） |
| `getValue()` | `() => number` | 当前值 |
| `setValue(value, skipEvent?)` | `(value: string \| number, skipEvent?: boolean) => void` | 设置值；`skipEvent` 为真时不派发 `change` |
| `setRange(min, max)` | `(min: number, max: number) => void` | 修改取值范围（不重绘） |

### 键盘

| 按键 | 行为 |
| --- | --- |
| `ArrowUp` / `ArrowDown` | 加 / 减一个 `step` |
| `Shift` + 方向键 | 步长 ×10 |
| `Ctrl` + 方向键 | 步长 ×0.1 |
| `Enter` | 提交输入框里的文本值 |
| `Tab` | 失焦时由原生 `change` 提交 |

> Dragger 属于 experimental API，后续版本可能调整。
