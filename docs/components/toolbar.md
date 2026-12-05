---
title: Toolbar
description: 工具条：纵向工具轨与横向命令条，支持分组、下拉与溢出收纳
---

# Toolbar

纵向工具轨或横向命令条。工具分 `toggle`（默认，单选高亮）/ `button`（纯动作）/ `dropdown`（弹出菜单）三类，支持分组、分隔线、禁用、角标与尺寸档位。

## 基础用法

`groups` 里每组是一排工具，组间自动补分隔线；`active` 指定初始高亮项。工具点击后 `setActive()` 并派发 `change`。

<ComponentDemo name="toolbar/basic" title="分组 + 下拉 + 角标" height="130px" />

## 纵向工具轨

`orientation: "vertical"`（默认）是左侧窄工具轨，`title` 在顶部加一行标题，`size` 控制单个工具的图标档位。

<ComponentDemo name="toolbar/vertical" title="纵向工具轨与尺寸档位" height="220px" />

## 增量更新与事件

`updateTool(id, patch)` 只重绘那一个工具，适合切角标、切禁用态；`getToolElement(id)` 能取到按钮元素挂自己的属性。事件有 `change`、`action`、`dropdown-select`。

<ComponentDemo name="toolbar/state" title="updateTool 与事件" height="220px" />

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `orientation` | `"vertical" \| "horizontal"` | `"vertical"` | 纵向工具轨 / 横向命令条 |
| `tools` | `ToolbarTool[]` | `[]` | 扁平工具列表（等价单个无标签分组） |
| `groups` | `ToolbarGroup[]` | — | 分组列表，优先于 `tools` |
| `active` | `string \| null` | `null` | 初始激活项 |
| `title` | `string` | — | 顶部标题 |
| `id` / `className` | `string` | — | 根节点 id / 附加类名 |
| `overflow` | `boolean` | `false` | 容器变窄时把放不下的工具收进「更多」菜单 |
| `overflowLabel` | `string` | `"更多"` | 溢出按钮标签 |
| `separators` | `boolean` | `true` | 组间是否显示分隔线 |

### 工具与分组

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | `string` | 必填，写到 `data-tool`，也是事件参数 |
| `label` / `icon` / `shortcut` | `string` | 文本 / 原始 SVG 标记 / 快捷键提示 |
| `type` | `"toggle" \| "button" \| "dropdown"` | 单选高亮（默认）/ 纯动作 / 弹出菜单 |
| `disabled` / `badge` / `size` | `boolean` / `string` / `"small" \| "default" \| "large"` | 禁用 / 右上角角标 / 图标档位 |
| `menu` | `ToolbarMenuItem[]` | `dropdown` 的菜单条目 |

分组是 `{ id?, label?, tools: ToolbarTool[] }`；`label` 在横向时显示在组上方，纵向时作为分组标题。

### Events

| 事件 | 载荷 | 说明 |
| --- | --- | --- |
| `change` | `id: string` | `toggle` 点击、`button` 点击、`setActive(id, true)` |
| `action` | `id: string` | `type: "button"` 的工具被点击 |
| `dropdown-select` | `{ tool: string }` | `dropdown` 菜单里选中了一项 |
| `tools-change` | `ToolbarTool[]` | 工具集合被重建 |

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `root` / `toolsElement` | `HTMLElement` | 根节点 / 工具容器 |
| `active` | `string \| null` | 当前激活项 |
| `setTools(tools)` / `setGroups(groups)` | `(...) => this` | 重建工具条 |
| `setActive(id, emit?)` / `getActive()` | `(...) => this` / `() => string \| null` | 激活项 |
| `updateTool(id, patch)` | `(id: string, patch: Partial<ToolbarTool>) => this` | 增量更新（不重建） |
| `getTools()` / `getGroups()` / `getToolElement(id)` | `() => ToolbarTool[]` / `() => ToolbarGroup[]` / `() => HTMLButtonElement \| null` | 读取 |
| `setTitle(title)` / `layout()` | `(...) => this` | 改标题 / 手动触发溢出计算 |
| `appendTo(parent)` | `(parent: HTMLElement) => this` | 挂载 |

### 样式钩子

`.lg-toolbar`（`--vertical` / `--horizontal`）、`__title`、`__tools`、`__group`（`--labeled`）、`__group-label`、`__separator`、`__tool`（`--active` / `--disabled` / `--dropdown` / `--small` / `--large`）、`__icon`、`__shortcut`、`__badge`、`__caret`、`__overflow`。

> `overflow` 默认关闭：开启后放不下的工具会被 `hidden` 并被收进「更多」菜单，依赖精确工具数量的应用注意这一点。
