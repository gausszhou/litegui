---
title: PopupMenu
description: 声明式弹出菜单
---

# PopupMenu

条目模型覆盖图标、勾选、快捷键、禁用、危险项、分组标题、分隔线与子菜单，自带键盘导航。
定位与关闭复用 `Popover`，全局单例保证嵌套菜单先关最深层。

<ComponentDemo name="popup-menu/basic" title="文件菜单" height="150px" />

<<< @/demos/popup-menu/basic.vue

## 用法

```ts
const menu = new PopupMenu([
  { label: "重命名", icon: "text", shortcut: "F2", action: () => rename() },
  { label: "自动保存", checked: true, keepOpen: true },
  { separator: true },
  { label: "删除", icon: "trash", danger: true, disabled: true }
], { onSelect: item => console.log(item.label) });

menu.open(button);
```

## MenuItem

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `label` / `icon` / `shortcut` | `string` | 文本、图标名、快捷键提示 |
| `checked` | `boolean` | 勾选态（`menuitemcheckbox`） |
| `disabled` / `danger` | `boolean` | 禁用 / 危险色 |
| `separator` / `header` | `boolean` / `string` | 分隔线 / 分组标题 |
| `submenu` | `PopupMenuItem[]` | 子菜单 |
| `action` | `(item) => void` | 点击回调 |
| `keepOpen` | `boolean` | 点击后不关闭 |

## 方法

| 名称 | 说明 |
| --- | --- |
| `open(anchor, items?)` / `close()` | 开关（可同时替换条目） |
| `setItems(items)` | 替换条目 |
| `openPopupMenu(items, anchor, options)` | 一次性打开的便捷函数 |

键盘：↑/↓、Home/End、Enter/Space、→ 打开子菜单、← 关闭子菜单、Esc 关闭全部。
BEM：`.lg-popup-menu__item [--active/--checked/--danger/--disabled]`、`__check/__icon/__label/__shortcut/__submenu-arrow`。
