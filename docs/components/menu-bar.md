---
title: MenuBar
description: 桌面式菜单栏：一行标题，点开是 PopupMenu，条目支持每次打开现算
---

# MenuBar

桌面式菜单栏：一行菜单标题（File / Edit / View…），点开后是 `PopupMenu`。组件负责菜单栏的交互惯例——点标题打开、再点关闭、已打开时鼠标移到下一个标题直接切过去、`Esc` 与外点关闭、`role="menubar"` 与 `aria-expanded`。

## 基础用法

`new MenuBar({ menus })` 建栏，`items` 传数组；`appendTo()` / `append(root)` 挂到容器。条目里的图标、快捷键、子菜单、勾选全部来自 `PopupMenu`。

<ComponentDemo name="menu-bar/basic" title="打开 / 切换 / 关闭" height="240px" />

## 每次打开现算的条目

`items` 也可以传函数：每次打开都会重新调用，所以禁用态、勾选态能跟着当前应用状态走，不必重建菜单栏。

<ComponentDemo name="menu-bar/dynamic-items" title="函数条目：禁用与勾选跟随状态" height="300px" />

## 代码控制与事件

`open(id)` / `close()` / `setMenus()` 都能从代码驱动；`open` / `close` 事件带回菜单 id 与实例，适合在打开时暂停动画、关闭时写回状态。

<ComponentDemo name="menu-bar/control" title="open / close / setMenus 与事件日志" height="300px" />

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `menus` | `MenuBarMenu[]` | `[]` | 菜单定义 |
| `menuOptions` | `PopupMenuOptions` | — | 统一的弹层选项，可被单个菜单的 `menuOptions` 覆盖 |
| `className` | `string` | — | 根节点附加类名 |
| `itemClassName` | `string` | — | 加在每个标题上的类名，用来保留应用自己的 BEM |
| `container` | `HTMLElement` | `document.body` | 弹层挂载容器 |
| `onOpen` / `onClose` | `(id: string, bar: MenuBar) => void` | — | 打开 / 关闭回调 |
| `onSelect` | `(item: PopupMenuItem, id: string, bar: MenuBar) => void` | — | 任意条目被点击（条目自己的 `action` 仍会执行） |

### 菜单定义（MenuBarMenu）

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | `string` | 必填，事件与 `open()` 用它标识菜单 |
| `label` | `string` | 栏上显示的文字 |
| `items` | `PopupMenuItem[] \| () => PopupMenuItem[]` | 条目，函数形式每次打开现算 |
| `menuOptions` | `PopupMenuOptions` | 这个菜单的弹层选项 |
| `disabled` | `boolean` | 标题置灰且不可打开 |

### Events

| 事件 | 载荷 | 说明 |
| --- | --- | --- |
| `open` | `{ id, bar }` | 菜单打开 |
| `close` | `{ id, bar }` | 菜单关闭 |

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `root` | `HTMLNavElement` | 根节点（`nav.lg-menu-bar[role="menubar"]`） |
| `isOpen` | `boolean` | 当前是否有菜单打开 |
| `activeId` | `string \| null` | 打开中的菜单 id |
| `setMenus(menus)` | `(menus: MenuBarMenu[]) => this` | 重建菜单栏（先关闭已打开的菜单） |
| `open(id)` / `close()` | `(id: string) => this` / `() => this` | 打开指定菜单 / 关闭当前菜单 |
| `getButton(id)` | `(id: string) => HTMLButtonElement \| undefined` | 取标题元素（挂测试钩子或额外属性） |
| `appendTo(parent)` | `(parent: HTMLElement) => this` | 挂载 |
| `destroy()` | `() => void` | 移除节点并清空监听 |

### 可访问性

根节点是 `nav[role="menubar"]`，每个标题是 `button[role="menuitem"][aria-haspopup="menu"]`；打开时标题加 `is-active` 并把 `aria-expanded` 置为 `true`。弹层的键盘行为（↑↓、Esc）由 `PopupMenu` 提供。
