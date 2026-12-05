---
title: Menu
description: 下拉菜单：层级路径、分隔符、勾选与禁用
---

# Menu

桌面式下拉菜单：菜单项用 `"A/B/C"` 路径声明层级，点开父项后子菜单与父项顶部对齐、从父面板右缘展开。

## 基础用法

`new Menu(id, { container })` 建菜单栏，`add(path, data)` 声明条目；`container` 决定菜单面板挂在哪里（默认 `getRoot()`），嵌进已有页面时传自己的容器。

<ComponentDemo name="menu/basic" title="菜单栏与二级菜单" height="340px" />

## 分隔符与快捷键

`data.shortcut` 在条目右侧显示快捷键；`separator(path, order)` 往指定菜单下插一条分隔线，`sort_entries` 打开时按 `order` 参与排序。

<ComponentDemo name="menu/separator" title="分隔符、快捷键与禁用项" height="280px" />

## 勾选与禁用

`data.checkbox` 让条目点击后原地切换勾选态，`data.disabled` 置灰并拦截点击。数据对象由应用持有，改完重新展开菜单即生效——面板是每次打开现建的。

<ComponentDemo name="menu/checkbox" title="勾选态与禁用态" height="300px" />

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `id` | `string` | — | 根元素 id（构造函数第一个参数） |
| `auto_open` | `boolean` | `false` | 预留的自动展开开关，当前未使用 |
| `sort_entries` | `boolean` | `false` | 按 `data.order` / 分隔符的 `order` 排序子项 |
| `container` | `HTMLElement` | `getRoot()` | 菜单面板的挂载容器 |

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `root` | `HTMLDivElement` | 根元素（内含 `ul.lg-menu__list`） |
| `content` | `HTMLUListElement` | 菜单栏本身 |
| `panels` | `HTMLDivElement[]` | 当前打开的面板，按层级排列 |
| `is_open` | `boolean` | 是否有面板打开 |
| `add(path, data)` | `(path: string, data?: object) => void` | 添加条目，路径用 `/` 分隔，最多 5 层 |
| `remove(path)` | `(path: string) => void` | 删除条目 |
| `separator(path, order)` | `(path: string, order?: number) => boolean` | 在指定菜单下插分隔线 |
| `findMenu(path)` | `(path: string) => MenuItem \| MenuSeparator \| null` | 按路径查条目 |
| `clear()` | `() => void` | 清空菜单与面板 |
| `hideMenuPanel()` | `() => boolean` | 收起所有已打开的面板 |

### 菜单项数据

`add()` 只把 `data` 挂在**路径末级**；同名前缀自动合并成父菜单。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `callback` | `(data) => void` | 点击后执行，参数是这份 `data` |
| `disabled` | `boolean` | 置灰并阻止点击 |
| `checkbox` | `boolean` | 点击后原地取反，并切换 `--checked` 类 |
| `shortcut` | `string` | 条目右侧的快捷键提示 |
| `order` | `number` | 配合 `sort_entries` 排序 |
| `isChecked` | `(data) => boolean` | 自定义勾选判断，`this` 指向 `data.instance` |
| `instance` / `property` / `value` | `object` / `string` / `unknown` | 点击时直接改写 `instance[property]`，`value` 存在则赋该值 |

### 可访问性

菜单栏是 `ul[role="menubar"]`，一级条目 `li[role="menuitem"]`，面板 `div[role="menu"]`，条目 `p[role="menuitem"]`，分隔线 `role="separator"`。点击页面外或按 `Esc` 会收起面板。
