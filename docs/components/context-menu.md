---
title: ContextMenu
description: 右键菜单
---

# ContextMenu

`ContextMenu` 是按坐标弹出的轻量菜单：条目可以是字符串、`{ title, callback }`，也可以挂子菜单。

## 基础用法

在 `contextmenu` 里 `preventDefault()` 后创建实例即可；条目数组里的 `null` 渲染为分隔线，
`disabled: true` 的条目不派发回调。

<ComponentDemo name="context-menu/basic" title="右键打开" height="180px" />

`container` 决定菜单挂到哪个元素下（默认 `document.body`），`left` / `top` 是视口坐标；
也可以传 `event`，此时用事件坐标定位。

## 标题与子菜单

`title` 渲染在菜单顶部；条目上的 `submenu.options` 展开下一级菜单，子菜单必须带 `options` 字段。

<ComponentDemo name="context-menu/submenu" title="标题与子菜单" height="180px" />

子菜单以父菜单右边缘为起点对齐，父菜单在子菜单展开期间保持打开（`lock`），移开后 500ms 自动收起。

## 动态条目与关闭

`addItem(name, value, options)` 可以往已打开的菜单里追加条目，`close()` 关闭当前菜单及其子菜单。

<ComponentDemo name="context-menu/methods" title="addItem 与 close" height="180px" />

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `event` | `MouseEvent \| PointerEvent \| CustomEvent` | — | 用事件坐标定位 |
| `left` / `top` | `number` | `0` | 不传 `event` 时的视口坐标 |
| `title` | `string` | — | 菜单标题（HTML） |
| `callback` | `Function` | — | 未命中条目时也会调用的统一回调，返回 `true` 阻止关闭 |
| `ignore_item_callbacks` | `boolean` | `false` | 忽略条目自身的 `callback` |
| `parentMenu` | `ContextMenu` | — | 作为子菜单时指向父菜单 |
| `autoopen` | `boolean` | `false` | 悬停到带子菜单的条目时自动展开 |
| `container` | `HTMLElement` | `document.body` | 挂载容器 |

条目字段：`title`（HTML）、`callback(item, options, event, menu)`、`disabled`、
`submenu: { options, callback?, title?, ignore_item_callbacks? }`，`null` 表示分隔线。

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `root` | `HTMLDivElement` | 菜单根节点（`.lg-context-menu`） |
| `options` | `ContextMenuOptions` | 构造时的选项 |
| `parentMenu` | `ContextMenu \| undefined` | 父菜单（子菜单才有） |
| `current_submenu` | `ContextMenu \| undefined` | 当前展开的子菜单 |
| `lock` | `boolean` | 为 `true` 时鼠标移开不自动关闭（子菜单展开期间） |
| `addItem(name, value, options?)` | `(name, value, options?) => HTMLDivElement` | 追加条目 |
| `close(event?, ignore_parent_menu?)` | `(event?: Event, ignoreParent?: boolean) => void` | 关闭当前菜单及子菜单 |
| `getTopMenu()` | `() => ContextMenu` | 取最顶层菜单 |
| `getFirstEvent()` | `() => Event \| undefined` | 取最初的触发事件 |

### 可访问性

菜单元素没有内置 `role="menu"` 语义、键盘导航与 Esc 关闭；需要无障碍支持时请自行补角色/键位，
或改用带完整键盘导航的 `PopupMenu`。
