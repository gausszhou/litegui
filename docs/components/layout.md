---
title: 布局
description: Area / Box / Panel / Split / Tabs
---

# 布局

| 组件 | 说明 |
| --- | --- |
| [Area](/components/area) | 可分割、可拖拽调整的布局容器 |
| [Box](/components/box) | 极简 div 容器 |
| [Panel](/components/panel) | 带标题与关闭按钮的面板 |
| [Split](/components/split) | 可拖拽分栏（`resizable: false` 恢复固定比例） |
| [Tabs](/components/tabs) | 标签页 |

组合示例：

```ts
const area = new Area({ height: "100%" });
area.split("horizontal", [null, 320], true);

const left = area.getSection(0);
const right = area.getSection(1);

right.add(new Panel({ title: "属性" }));
left.add(new Tabs());
```

## StatusBar

`StatusBar` 提供底部状态栏的三个槽：`setLeft` 文本、`setRight` 数组、`addAccent`。
P0 起新增 items API，用于频繁更新的字段（避免每次重建 innerHTML 丢焦点）：

```ts
const bar = new StatusBar();
bar.addItem({ id: "branch", align: "left", icon: "link", label: "main" });
bar.addItem({ id: "zoom", label: "100%", title: "缩放", onClick: () => resetZoom() });
bar.updateItem("zoom", { label: "150%" });
bar.removeItem("zoom");
```

`addItem({ id, label, icon, title, align, order, accent, className, onClick })` 返回条目元素；
`getItem(id)` / `itemIds()` 读取，`updateItem(id, patch)` 增量更新。
