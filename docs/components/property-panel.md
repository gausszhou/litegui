---
title: PropertyPanel
description: schema 驱动的属性面板
---

# PropertyPanel

属性面板容器：应用只提供 `sections[].fields[]`，控件与 change/commit 两段式语义由面板统一处理。
支持折叠分组、条件显示、过滤、双列布局、复位与自定义控件。

<ComponentDemo name="property-panel/basic" title="变换 / 外观 / 信息" height="360px" />

<<< @/demos/property-panel/basic.vue

## 用法

```ts
const panel = new PropertyPanel({
  showFilter: true,
  sections: [
    {
      title: "变换",
      fields: [
        { key: "x", label: "X", type: "number", value: 0, unit: "px" },
        { key: "scale", label: "缩放", type: "slider", value: 1, min: 0.1, max: 4, step: 0.01 },
        { key: "fill", label: "填充", type: "color", value: "#ff8800" },
        { key: "visible", label: "可见", type: "toggle", value: true }
      ]
    }
  ],
  onChange: (key, value, { live }) => preview(key, value, live),
  onCommit: (key, value) => history.push(`${key} = ${value}`)
});
container.appendChild(panel.root);
```

## 字段（PropertyFieldSchema）

| 字段 | 说明 |
| --- | --- |
| `key` / `label` / `type` | 必填；type 见下表 |
| `value` / `defaultValue` | 初始值 / 提供后显示复位按钮 |
| `min` / `max` / `step` / `precision` / `unit` | number、slider、vector 使用 |
| `options` | select 的 `{ value, label }[]` |
| `components` / `componentLabels` | vector 的分量数与标签（默认 3 / X、Y、Z） |
| `rows` / `placeholder` | textarea / 文本占位符 |
| `visible(values)` | 依据全部字段值条件显示 |
| `render(ctx)` / `sync(el, value)` | custom 类型的渲染与外部更新 |
| `onChange` / `onCommit` | 字段级回调（参数与面板级一致） |
| `hint` / `title` / `disabled` | 辅助说明 / 悬浮提示 / 禁用 |

字段类型：`number`（NumberField 拖拽数值）、`slider`（SliderRow）、`color`（色块 + hex）、
`select`、`toggle`、`text`、`textarea`、`vector`、`readonly`、`custom`。

## 分组（PropertySectionSchema）

| 字段 | 说明 |
| --- | --- |
| `id` / `title` / `fields` | 分组标识 / 标题 / 字段列表 |
| `collapsible` / `collapsed` | 是否可折叠（默认是） / 初始折叠 |
| `actions` | 标题右侧按钮 `{ label, title, action }[]` |

## 选项与方法

| 名称 | 说明 |
| --- | --- |
| `columns` | `2` 时双列布局 |
| `showFilter` / `filterPlaceholder` | 顶部过滤框 |
| `disabled` | 初始禁用全部控件 |
| `setValues(values, { silent })` | 批量写值（默认不触发事件） |
| `getValue(key)` / `getValues()` | 读取当前值 |
| `updateField(key, patch)` | 更新字段 schema 并重建该行 |
| `setDisabled(bool)` / `setSectionCollapsed(id, bool)` | 禁用 / 折叠 |
| `filter(query)` / `refresh()` | 过滤 / 重新评估条件显示 |
| `setSections(sections)` | 整体替换并重建 |

事件：`change { key, value, live }`、`commit { key, value }`、`section-toggle { id, collapsed }`。
BEM：`.lg-property-panel__section`、`__row`、`__label`、`__control`、`__vector`、`__color`、`__swatch`、`__hex`、`__toggle`、`__select`、`__text`、`__textarea`、`__readonly`、`__hint`、`__reset`。
