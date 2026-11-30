---
title: Toolbar
description: 工具条（工具轨 / 命令条）
---

# Toolbar

纵向工具轨或横向命令条。1.0 的 `tools` + `active` 用法保持不变；v2 增加分组、分隔线、
`button` / `dropdown` 类型、禁用、角标、尺寸与溢出收纳。

<ComponentDemo name="toolbar/basic" title="分组 + 下拉 + 角标" height="130px" />

<<< @/demos/toolbar/basic.vue

## 用法

```ts
const toolbar = new Toolbar({
  orientation: "horizontal",
  groups: [
    { label: "文件", tools: [
      { id: "new", label: "新建", icon: icon("file") },
      { id: "save", label: "保存", icon: icon("save"), shortcut: "Ctrl+S" }
    ]},
    { label: "视图", tools: [
      { id: "zoom", label: "缩放", icon: icon("zoom-in"), type: "dropdown",
        menu: [{ label: "放大", action: zoomIn }, { label: "缩小", action: zoomOut }] }
    ]}
  ],
  active: "save",
  overflow: true
});
toolbar.on("change", id => console.log("激活", id));
toolbar.appendTo(container);
```

## 工具（ToolbarTool）

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | `string` | 必填，`data-tool` 与事件参数 |
| `label` / `icon` / `shortcut` | `string` | 文本 / 原始 SVG 标记 / 快捷键提示 |
| `type` | `"toggle" \| "button" \| "dropdown"` | 单选高亮（默认） / 纯动作 / 弹出菜单 |
| `disabled` | `boolean` | 禁用 |
| `badge` | `string` | 右上角角标 |
| `menu` | `ToolbarMenuItem[]` | `dropdown` 的菜单条目 |
| `size` | `"small" \| "default" \| "large"` | 图标尺寸档位 |

## 分组（ToolbarGroup）

`{ id?, label?, tools: ToolbarTool[] }`，组间自动插入 `.lg-toolbar__separator`（`separators: false` 关闭）。

## Options

| 选项 | 默认值 | 说明 |
| --- | --- | --- |
| `orientation` | `"vertical"` | `vertical` 工具轨 / `horizontal` 命令条 |
| `tools` | `[]` | 扁平工具列表（等价单个无标签分组） |
| `groups` | — | 分组列表，优先于 `tools` |
| `active` | — | 初始激活项 |
| `title` | — | 顶部标题 |
| `overflow` | `false` | 容器变窄时把尾部工具收进「更多」菜单 |
| `overflowLabel` | `"更多"` | 溢出按钮标签 |
| `separators` | `true` | 是否显示组间分隔线 |

## 方法与事件

| 名称 | 说明 |
| --- | --- |
| `setTools(tools)` / `setGroups(groups)` | 重建 |
| `setActive(id, emit?)` / `getActive()` | 激活项 |
| `updateTool(id, patch)` | 增量更新（不重建，适合角标/禁用切换） |
| `getTools()` / `getGroups()` / `getToolElement(id)` | 读取 |
| `layout()` | 手动触发一次溢出计算 |

事件：`change(id)`（toggle/button 点击）、`action(id)`（button 类型）、`dropdown-select({ tool })`、`tools-change(tools)`。

> `overflow` 默认关闭：现有应用依赖精确的 `.lg-toolbar__tool` 数量，开启后放不下的工具会被 `hidden`。
> BEM：`.lg-toolbar`、`__group`、`__group-label`、`__separator`、`__tool`、`__icon`、`__badge`、`__caret`、`__overflow`。
