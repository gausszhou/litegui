---
title: SliderRow
description: 标签 + 滑块 + 数值行
---

# SliderRow

属性面板里的标准组合行：标签、滑块、数值框、可选复位按钮。滑块与数值框双向同步，
滑块 `input` 事件发 `live` 变更、`change` 事件提交。

<ComponentDemo name="slider-row/basic" title="带复位的数值行" height="120px" />

<<< @/demos/slider-row/basic.vue

## 用法

```ts
const row = new SliderRow({
  label: "不透明度", value: 100, min: 0, max: 100, unit: "%", defaultValue: 100,
  onChange: (value, { live }) => preview(value),
  onCommit: value => history.push("改不透明度")
});
panel.appendChild(row.root);
```

## Options

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `label` | `string` | 必填 | 左侧标签 |
| `value` | `number` | `min` | 初始值 |
| `min` / `max` / `step` | `number` | `0` / `100` / 1% | 范围与步进 |
| `precision` | `number` | `0` | 数值框小数位 |
| `unit` | `string` | — | 数值框后缀 |
| `defaultValue` | `number` | — | 提供后显示复位按钮 |
| `showField` | `boolean` | `true` | 是否显示数值框 |
| `onChange` / `onCommit` / `onReset` | `function` | — | 回调 |

## 方法

| 名称 | 说明 |
| --- | --- |
| `setValue(value, { silent })` / `setRange(min, max, step?)` | 设值 / 范围 |
| `setDisabled(bool)` / `reset()` | 禁用 / 回到默认值 |
| `value` | 当前值 |

BEM：`.lg-slider-row [--disabled]`、`__label`、`__range`、`__field`、`__reset`。
