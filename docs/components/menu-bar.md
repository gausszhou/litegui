---
title: MenuBar
description: 桌面式菜单栏：一行标题，点开是 PopupMenu，条目支持每次打开现算
---

# MenuBar

`MenuBar` 是一个**桌面式菜单栏**：一行菜单标题（File / Edit / View…），点开后是 `PopupMenu`。

它要解决的问题不是「画一排按钮」——那个每个应用三行就能写完——而是**菜单栏的交互惯例**：

- 点标题打开、再点关闭；
- **已经打开一个菜单时，把鼠标移到下一个标题上就直接切过去**（Blender / VS Code / Windows 都是这样）；
- 菜单条目可以传数组，也可以传**函数**，每次打开现算（应用要按当前选中对象决定「能否删除」这类状态）；
- Esc、外点关闭、`aria-expanded` / `role="menubar"` 都归组件管。

18 个示例应用里有 11 个各写了一套菜单栏 + 开关逻辑，现在收敛到这里。

<ComponentDemo name="menu-bar/basic" title="菜单栏：打开 / 切换 / 现算条目" height="260px" />

<<< @/demos/menu-bar/basic.vue

## 用法

```ts
import { MenuBar } from "@gausszhou/litegui-components";

const bar = new MenuBar({
  menus: [
    {
      id: "file",
      label: "File",
      // 函数形式：每次打开都重新算，禁用态/勾选态跟着应用状态走
      items: () => [
        { label: "New", shortcut: "Ctrl+N", action: () => createDocument() },
        { label: "Open…", shortcut: "Ctrl+O", action: () => openDocument() },
        { separator: true },
        { label: "Save", shortcut: "Ctrl+S", action: () => save() },
        { label: "Revert", disabled: !canRevert() }
      ]
    },
    {
      id: "edit",
      label: "Edit",
      items: [
        { label: "Undo", shortcut: "Ctrl+Z", action: () => undo() },
        { label: "Redo", shortcut: "Ctrl+Y", action: () => redo() }
      ]
    }
  ],
  // 应用自己的弹层皮肤
  menuOptions: { className: "app-popup-menu", minWidth: 226 },
  onSelect: item => console.log("选择", item.label)
});

bar.appendTo(header.left);
```

## API

### 构造选项

| 选项 | 类型 | 说明 |
| --- | --- | --- |
| `menus` | `MenuBarMenu[]` | 菜单定义：`{ id, label, items, menuOptions?, disabled? }` |
| `items` | `PopupMenuItem[] \| () => PopupMenuItem[]` | 条目，函数形式每次打开现算 |
| `menuOptions` | `PopupMenuOptions` | 统一的弹层选项（宽度、皮肤类名、容器……），单个菜单可覆盖 |
| `className` | `string` | 根节点附加类名 |
| `itemClassName` | `string` | 每个标题的附加类名（保留应用 BEM） |
| `container` | `HTMLElement` | 弹层挂载容器，默认 `document.body` |
| `onOpen` / `onClose` | `(id, bar) => void` | 打开 / 关闭回调 |
| `onSelect` | `(item, id, bar) => void` | 任意条目被点击（条目自己的 `action` 仍会执行） |

### 方法 / 属性

| 成员 | 说明 |
| --- | --- |
| `setMenus(menus)` | 重建菜单栏（会先关闭已打开的菜单） |
| `open(id)` / `close()` | 打开指定菜单 / 关闭当前菜单 |
| `isOpen` / `activeId` | 是否有菜单打开 / 打开的菜单 id |
| `getButton(id)` | 取标题元素（挂测试钩子或额外属性） |
| `appendTo(parent)` / `destroy()` | 挂载 / 销毁 |

### 事件

| 事件 | 载荷 |
| --- | --- |
| `open` | `{ id, bar }` |
| `close` | `{ id, bar }` |

## DOM 结构

```html
<nav class="lg-menu-bar" role="menubar">
  <button class="lg-menu-bar__item" data-menu="file" role="menuitem" aria-haspopup="menu" aria-expanded="false">
    <span class="lg-menu-bar__label">File</span>
  </button>
</nav>
```

打开时标题加 `is-active` 且 `aria-expanded="true"`；弹层是标准的 `.lg-popup-menu`。

## 样式变量

```css
.lg-menu-bar {
  --lg-menu-hover: rgba(255, 255, 255, 0.08);
  --lg-menu-active: rgba(71, 114, 179, 0.35);
}
```

## 注意

- 组件**不画应用皮肤**：标题高度、字号、间距由应用 CSS 决定（`itemClassName` 保留原有类名），
  这样迁移时不用重写样式表。
- 菜单条目里的世界（图标、快捷键、勾选、子菜单、色板网格）全部来自 `PopupMenu`，`MenuBar` 只负责「栏」。
- 应用如果想在打开时做副作用（例如暂停动画），听 `open` 事件；关闭时同理。

## 已迁移的应用

`soundcraft`、`cadcraft`、`vectorcraft`、`figcraft`、`texturecraft`、`blender`、`photocraft`、
`materialcraft`、`designcraft`、`anicraft` 的顶部菜单栏均使用本组件（10 个应用）。

`pdfcraft` 没有迁移：它是「单个 Menu 按钮 + 两级级联」的 Photos 式结构，不属于菜单栏。
