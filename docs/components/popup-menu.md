---
title: PopupMenu
description: 声明式弹出菜单
---

# PopupMenu

`PopupMenu` 是声明式弹出菜单：条目模型覆盖图标、勾选、快捷键、禁用、危险项、分组标题、分隔线与子菜单，
定位和关闭复用 `Popover`，并自带键盘导航。

## 基础用法

`new PopupMenu(items, options)` 建菜单，`open(anchor, items?)` 打开；`onSelect` 或 `select` 事件拿到被点条目。

<ComponentDemo name="popup-menu/basic" title="图层操作菜单" height="140px" />

点击可执行条目后菜单自动关闭，`keepOpen: true` 的条目例外。

## 子菜单

`submenu` 是嵌套的 `PopupMenuItem[]`，默认点击展开；`submenuTrigger: "hover"` 改成悬停 120ms 展开。

<ComponentDemo name="popup-menu/submenu" title="子菜单" height="140px" />

子菜单继承父菜单的 `className`、`minWidth`、`closeOnSelect` 与 `submenuTrigger`，保证皮肤一致。

## 条目状态

`checked` 渲染勾选标记（`menuitemcheckbox`），`checkPosition: "end"` 把标记放到行尾；
`disabled` / `danger` / `hint` / `shortcut` 分别对应禁用、危险色、次要说明和快捷键提示。

<ComponentDemo name="popup-menu/items" title="勾选、禁用与危险项" height="200px" />

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `id` / `className` | `string` | — | 浮层 id / 追加到浮层与菜单根上的 class |
| `width` / `minWidth` | `number \| string` | — | 菜单尺寸，数字按 px |
| `placement` | `PopoverPlacement` | `"bottom-start"` | 相对锚点的方向 |
| `container` | `HTMLElement` | `document.body` | 浮层挂载容器 |
| `ariaLabel` | `string` | `"Menu"` | 菜单的 `aria-label` |
| `closeOnSelect` | `boolean` | `true` | 点击可执行条目后关闭 |
| `submenuTrigger` | `"click" \| "hover"` | `"click"` | 子菜单展开方式 |
| `onSelect` | `(item: PopupMenuItem) => void` | — | 条目被点击后的回调 |

### MenuItem

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` / `label` | `string` | 条目标识与文本 |
| `icon` | `string` | 已注册的图标名（见 `registerIcons`） |
| `shortcut` / `hint` | `string` | 右侧快捷键提示 / 次要说明 |
| `swatch` | `string` | 行首色块（CSS 颜色） |
| `swatchGrid` | `{ colors, columns?, onSelect? }` | 多列色块网格，渲染成色板 |
| `checked` | `boolean` | 勾选态；`checkPosition` 为 `"start"`（默认）或 `"end"` |
| `disabled` / `danger` | `boolean` | 禁用 / 危险色 |
| `separator` | `boolean` | 渲染分隔线 |
| `header` | `string` | 分组标题（不可点击） |
| `submenu` | `PopupMenuItem[]` | 子菜单条目 |
| `action` | `(item: PopupMenuItem) => void` | 点击回调 |
| `keepOpen` | `boolean` | 点击后保持菜单打开 |
| `attrs` | `Record<string, string>` | 附加到菜单行元素上的属性（测试钩子等） |

### Events

| 事件 | 载荷 | 说明 |
| --- | --- | --- |
| `open` | `PopupMenu` | 打开后派发 |
| `close` | `PopupMenu` | 关闭后派发 |
| `select` | `PopupMenuItem` | 条目被点击（含子菜单条目，由父菜单转发） |
| `active` | `PopupMenuItem` | 高亮项变化 |
| `submenu-open` | `PopupMenuItem` | 子菜单展开 |

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `root` | `HTMLElement` | 菜单根节点（`.lg-popup-menu`） |
| `popover` | `Popover` | 底层浮层 |
| `items` | `PopupMenuItem[]` | 当前条目 |
| `anchor` | `HTMLElement \| null` | 当前锚点 |
| `isOpen` | `boolean` | 是否打开 |
| `open(anchor, items?)` | `(anchor: HTMLElement \| PopoverAnchor, items?: PopupMenuItem[]) => this` | 打开并可替换条目 |
| `close()` | `() => this` | 关闭（含子菜单），并从 DOM 移除浮层 |
| `setItems(items)` | `(items: PopupMenuItem[]) => this` | 替换条目并重渲染 |

`openPopupMenu(items, anchor, options?)` 是一次性打开的便捷函数，返回已打开的 `PopupMenu`。

### 键盘

`↑` / `↓` 移动高亮（跳过禁用项），`Home` / `End` 跳到首尾，`Enter` / `Space` 执行当前项，
`→` 展开子菜单，`←` 收起子菜单，`Esc` 关闭所有已打开的菜单（先关最深层）。

### 可访问性

根节点 `role="menu"` 且可聚焦，条目 `role="menuitem"`（勾选项为 `menuitemcheckbox` 并维护 `aria-checked`），
禁用项带 `aria-disabled`，有子菜单的条目带 `aria-haspopup` 与 `aria-expanded`。

### 样式钩子

BEM：`.lg-popup-menu`、`__item [--active/--checked/--disabled/--danger/--has-submenu/--submenu-open]`、
`__check`、`__icon`、`__label`、`__hint`、`__shortcut`、`__submenu-arrow`、`__header`、`__separator`、
`__swatches`、`__swatch-cell`。
