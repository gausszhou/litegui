---
title: PropertyPanel
description: schema 驱动的属性面板
---

# PropertyPanel

schema 驱动的属性面板：应用只提供 `sections[].fields[]`，控件渲染与 change / commit 两段式语义由面板统一处理。支持折叠分组、条件显示、过滤、双列布局、复位与自定义控件。

它是旧 `Inspector`（命令式 `addString`/`addNumber`、`@ts-nocheck`、API 不承诺稳定）的替代方案，
两者互不依赖；能力对照与迁移写法见[实验性组件](/experimental)。

## 基础用法

每个字段是 `{ key, label, type, value }`，`type` 决定控件；`defaultValue` 会多出一个复位按钮。

<ComponentDemo name="property-panel/basic" title="变换 / 外观 / 信息" height="380px" />

## 条件显示与过滤

`visible(values)` 依据全部字段值决定某行是否显示；`showFilter` 在面板顶部加一个按 `label` / `key` 过滤的输入框。

<ComponentDemo name="property-panel/visibility" title="visible() 与 showFilter" height="300px" />

## 程序化读写

`setValues` / `getValues` 批量读写，`updateField` 改 schema 后重建该行，`setDisabled` / `setSectionCollapsed` 控制整面板状态。

<ComponentDemo name="property-panel/state" title="setValues / updateField / setDisabled" height="300px" />

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `sections` | `PropertySectionSchema[]` | `[]` | 分组与字段定义 |
| `columns` | `number` | `1` | `2` 时切换双列布局 |
| `showFilter` | `boolean` | `false` | 顶部显示过滤输入框 |
| `filterPlaceholder` | `string` | `"Filter properties"` | 过滤框占位文案 |
| `disabled` | `boolean` | `false` | 初始禁用全部控件 |
| `id` / `className` | `string` | — | 透传到根元素 |
| `onChange` | `(key, value, meta: { live: boolean }) => void` | — | 任一行值变化 |
| `onCommit` | `(key, value) => void` | — | 任一行值落定 |
| `onSectionToggle` | `(id: string, collapsed: boolean) => void` | — | 分组折叠状态变化 |

### Events

| 事件 | 载荷 | 说明 |
| --- | --- | --- |
| `change` | `{ key, value, live }` | 值变化；拖拽类控件拖动中 `live` 为 `true` |
| `commit` | `{ key, value }` | 值落定（也包含复位按钮、`select` / `toggle` 的即时提交） |
| `section-toggle` | `{ id, collapsed }` | 分组折叠 / 展开 |

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `root` | `HTMLElement` | 根元素（`.lg-property-panel`） |
| `body` | `HTMLElement` | 分组容器（`.lg-property-panel__body`） |
| `filterElement` | `HTMLInputElement \| null` | 过滤输入框，未开 `showFilter` 时为 `null` |
| `setValues(values, { silent? })` | `(values: Record<string, unknown>, options?) => this` | 批量写值；默认不派发事件（`silent: false` 时逐字段派发 `change`） |
| `getValue(key)` | `(key: string) => unknown` | 读单个字段值 |
| `getValues()` | `() => Record<string, unknown>` | 读全部值（浅拷贝） |
| `updateField(key, patch)` | `(key: string, patch: Partial<PropertyFieldSchema>) => this` | 合并 schema 并重建该行 |
| `setDisabled(disabled)` | `(disabled: boolean) => this` | 统一禁用 / 启用所有控件 |
| `setSectionCollapsed(idOrTitle, collapsed)` | `(idOrTitle: string, collapsed: boolean) => this` | 折叠 / 展开指定分组（按 `id` 或 `title` 查找） |
| `filter(query)` | `(query: string) => this` | 按 `label` / `key` 过滤，空串恢复全部 |
| `refresh()` | `() => this` | 重新评估 `visible()` 与过滤状态 |
| `setSections(sections)` | `(sections: PropertySectionSchema[]) => this` | 整体替换分组并重建 |

> `visible()` 只在 `refresh()` / `filter()` / `setValues()` 时重新评估。若在 `onChange` 里改了会影响可见性的字段，记得再调一次 `panel.refresh()`。

### 字段（PropertyFieldSchema）

| 选项 | 类型 | 说明 |
| --- | --- | --- |
| `key` / `label` / `type` | `string` | 必填；`type` 见下方控件表 |
| `value` | `unknown` | 初始值 |
| `defaultValue` | `unknown` | 提供后显示复位按钮（点击写回该值） |
| `min` / `max` / `step` / `precision` / `unit` | `number` / `string` | `number`、`slider`、`vector` 使用 |
| `options` | `{ value, label }[]` | `select` 的选项 |
| `components` / `componentLabels` | `number` / `string[]` | `vector` 的分量数与分量标签（默认 `3` / `X`、`Y`、`Z`、`W`） |
| `rows` / `placeholder` | `number` / `string` | `textarea` 行数 / 文本占位符 |
| `disabled` | `boolean` | 禁用该行控件 |
| `hint` / `title` | `string` | 行下方说明 / 标签悬浮提示 |
| `visible` | `(values) => boolean` | 依据全部字段值条件显示 |
| `render(ctx)` / `sync(el, value)` | 函数 | `custom` 类型的渲染与外部更新钩子 |
| `onChange` / `onCommit` | 函数 | 字段级回调，参数与面板级一致 |

控件类型：

| `type` | 控件 |
| --- | --- |
| `number` | `NumberField`（可拖拽数值） |
| `slider` | `SliderRow`（滑块 + 数值框） |
| `color` | 色块 + hex 输入 |
| `select` | 原生 `<select>` |
| `toggle` | 原生 checkbox |
| `text` / `textarea` | 原生输入 / 多行输入 |
| `vector` | 多轴 `NumberField` 组合 |
| `readonly` | 纯文本 |
| `custom` | 由 `render` 返回任意元素，`sync` 负责外部更新 |

### 分组（PropertySectionSchema）

| 选项 | 类型 | 说明 |
| --- | --- | --- |
| `id` / `title` / `fields` | `string` / `string` / `PropertyFieldSchema[]` | 分组标识（缺省自动生成）、标题、字段列表 |
| `collapsible` | `boolean` | 是否可折叠，默认 `true` |
| `collapsed` | `boolean` | 初始是否折叠 |
| `actions` | `{ label, title?, action }[]` | 标题右侧按钮 |

### 键盘

| 按键 | 行为 |
| --- | --- |
| `Enter` / `Space` | 聚焦分组标题时折叠 / 展开该分组（`collapsible: false` 时无效） |

### 可访问性

可折叠的分组标题是 `role="button"` + `tabindex="0"`，并用 `aria-expanded` 反映折叠状态；不可折叠的分组标题是 `role="heading"`（`aria-level="3"`）、退出 tab 序列——它可能带有可用的 `actions` 按钮，因此不标 `aria-disabled`。
`<label>` 通过 `for` 关联控件，`select` / `toggle` / sliders 各自带 `aria-label`，复位按钮为 `aria-label="Reset <label>"`。

### 样式钩子

`.lg-property-panel`、`--two-columns`、`--disabled`、`__filter`、`__body`、`__section`、`--collapsed`、`__section-header`、`__section-title`、`__section-chevron`、`__section-actions`、`__section-action`、`__section-body`；
`__row`、`--hidden`、`--disabled`、`__label`、`__control`、`__hint`、`__reset`、`__vector`、`__vector-item`、`__axis`、`__select`、`__toggle`、`__text`、`__textarea`、`__color`、`__swatch`、`__hex`、`__readonly`、`__custom`。
