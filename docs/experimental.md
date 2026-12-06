---
title: 实验性组件
description: Inspector（实验性）与迁移到 PropertyPanel
---

# 实验性组件

::: warning 已废弃
`Inspector` 自 **1.2.0** 起进入废弃期，计划在 **2.0.0** 移除；新代码请直接用 [`PropertyPanel`](/components/property-panel)。
完整的盘点、删除清单与验收步骤见 [Inspector 删除计划](/design/inspector-removal)。
:::

目前**只剩 `Inspector` 一个组件**仍标记为 experimental，且已进入废弃期。原来同批标记的 `Tree`、`ContextMenu`、
`Dragger`、`LineEditor`、`ComplexList`、`Viewport` 都已转正，见文末。

## Inspector 的用法

`Inspector` 和其余组件一样位于 `@gausszhou/litegui-components`，从主入口或按组件子路径引入：

```ts
import { Inspector } from "@gausszhou/litegui-components";
// 也可以按组件子路径引入
// import { Inspector } from "@gausszhou/litegui-components/inspector";
import "@gausszhou/litegui-components/style.css";

const inspector = new Inspector();
inspector.addString("name", "Untitled");
inspector.addNumber("width", 100, { min: 0 });
```

`LiteGUI.Inspector` 静态成员同样可用，与 0.2 的写法一致：

```ts
const inspector = new LiteGUI.Inspector();
```

## 稳定性

`Inspector` 内部仍保留 `@ts-nocheck`（3051 行，上游 litegui.js 的 prototype 风格 API），API 可能在次版本调整；
它不参与覆盖率统计，文档站也不为它单独建页，只有本页的最小示例。

## 迁移到 PropertyPanel

Web Components 与 Vue 绑定也已提供 `<lg-property-panel>` / `<LiteGuiPropertyPanel>` 薄包装。

新代码请用 [`PropertyPanel`](/components/property-panel)：schema 驱动、完整类型、稳定 API，
并自带折叠分组、条件显示、过滤、双列、复位与 change / commit 两段式语义。

```ts
// 旧：Inspector
const inspector = new Inspector();
inspector.addString("name", "Untitled");
inspector.addNumber("width", 100, { min: 0 });
inspector.addSlider("opacity", 0.5, { min: 0, max: 1 });

// 新：PropertyPanel
const panel = new PropertyPanel({
  sections: [
    {
      title: "Basic",
      fields: [
        { key: "name", label: "Name", type: "text", value: "Untitled" },
        { key: "width", label: "Width", type: "number", value: 100, min: 0, unit: "px" },
        { key: "opacity", label: "Opacity", type: "slider", value: 0.5, min: 0, max: 1, step: 0.01 }
      ]
    }
  ],
  onCommit: (key, value) => history.push(`${key} = ${value}`)
});
```

### 能力对照

| Inspector | PropertyPanel |
| --- | --- |
| `addString` / `addNumber` / `addSlider` | `type: "text"` / `"number"` / `"slider"` |
| `addColor` / `addCheckbox` / `addCombo` | `"color"` / `"toggle"` / `"select"` |
| `addTextarea` / `addVector` | `"textarea"` / `"vector"` |
| `addInfo` / `addTitle` | `"readonly"` + `hint` |
| `addSection` | `sections[].title` + `collapsible` / `collapsed` |
| `addButton` / `addButtons` / `addComboButtons` | `sections[].actions` |
| `addPad` / `addSeparator` | 无对应（用 `custom` 渲染占位） |
| 手写控件 | `type: "custom"` + `render` / `sync` |

`PropertyPanel` **暂不覆盖**的能力，都用 `custom` 字段接：

- `addTree` / `addDataTree`（树形字段）→ 自定义字段里塞一个 [`Tree`](/components/tree)；
- `addArray` / `addTags` / `addFile` → 自定义字段；
- `widgets_per_row` / `one_line`（一行多控件）→ `columns: 2`，或自定义字段内部自己排。

两边多出来的部分：`PropertyPanel` 有 `visible(values)` 条件显示、`showFilter` 过滤、`defaultValue` 复位、
`onChange`（live 预览）/ `onCommit`（入历史）两段式；`Inspector` 只有单一 `onchange` 回调。

## 已转正的组件

下面这些组件都去掉了 `@ts-nocheck`、纳入覆盖率与单元测试，并有独立文档页：

| 组件 | 转正版本 | 文档 |
| --- | --- | --- |
| `Tree` | 1.2 | [Tree](/components/tree) |
| `ContextMenu` | 1.2 | [ContextMenu](/components/context-menu) |
| `Dragger` | 1.2 | [Dragger](/components/dragger) |
| `LineEditor` | 1.2 | [LineEditor](/components/line-editor) |
| `ComplexList` | 1.2 | [ComplexList](/components/complex-list) |
| `Viewport` | 1.2 | [Viewport](/components/viewport) |
