---
title: NumberField
description: 可拖拽数值输入
---

# NumberField

数值输入框：拖动 ±3px 进入 scrub（实时 `onChange`，松开 `onCommit`）；单击进入编辑；
↑/↓ 步进（Shift ×10、Alt ×0.1）；Enter/blur 提交；Esc 还原。

<ComponentDemo name="number-field/basic" title="拖拽与键盘" height="120px" />

<<< @/demos/number-field/basic.vue

## 用法

```ts
const field = new NumberField({
  value: 12, min: 0, max: 100, step: 1, precision: 0, unit: "%",
  onChange: (value, { live }) => preview(value),
  onCommit: value => history.push("改数值")
});
container.appendChild(field.root);
```

## Options

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `value` | `number` | `0` | 初始值 |
| `min` / `max` | `number` | 不限 | 取值范围 |
| `step` | `number` | `1` | 步进 |
| `precision` | `number` | `0` | 小数位 |
| `unit` | `string` | — | 后缀单位 |
| `width` | `number \| string` | `72` | 宽度 |
| `dragSensitivity` | `number` | `0.5` | 每像素步数 |
| `onChange(value, { live })` | `function` | — | 值变化（含拖拽中） |
| `onCommit(value)` | `function` | — | 提交（松开/Enter/blur） |

## 方法

| 名称 | 说明 |
| --- | --- |
| `setValue(value, { silent, commit })` | 程序化设值 |
| `setBounds(min, max, step)` / `setDisabled(bool)` / `focus()` | 状态更新 |
| `value` | 当前值（getter/setter） |

BEM：`.lg-number-field [--disabled/--scrubbing]`、`__input`、`__unit`。
