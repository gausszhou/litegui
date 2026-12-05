---
title: 组件
description: LiteGUI 组件总览与在线示例
---

# 组件

每个组件都有独立页面：**可交互的真实渲染示例 + 同源示例代码 + Options / 方法说明**。

<ComponentGallery />

## 实验性组件

`Inspector` 与其他组件一样从 `@gausszhou/litegui-components` 引入，但 API 不承诺稳定，
详见[实验性组件](/experimental)。

`ContextMenu`、`Dragger`、`LineEditor`、`ComplexList`、`Viewport` 同样标记为 experimental。

P0 新增的 `Toast`、`Popover`、`PopupMenu`、`Modal`、`NumberField`、`SliderRow`、`Icons` 为稳定 API；
`Split` 的可拖拽能力与 `StatusBar` 的 items API 是向后兼容的增量扩展。

`Tree` 自 1.2 起为稳定组件（去掉 `@ts-nocheck`、纳入覆盖率与单元测试）。

P1 新增的 `PropertyPanel`、`ColorPicker` / `SwatchGrid`、`Toolbar` v2、`Outliner`、`CanvasViewport`、
`CurveEditor`、`RibbonGroup`、`DockPanel`、`MenuBar`、`CommandPalette`、`TrackTimeline` 同为稳定 API；`ImageEditor` 的视图逻辑已改为 `CanvasViewport` 的薄封装，公开 API 不变。
