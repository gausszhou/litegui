---
title: Outliner
description: 图层 / 对象树
---

# Outliner

图层或对象列表：缩进层级、展开折叠、图标或缩略图、行内开关（可见/锁定）、选择、双击重命名、
过滤与拖拽重排。数据由应用持有，组件只负责行结构与交互。

<ComponentDemo name="outliner/basic" title="图层树" height="300px" />

<<< @/demos/outliner/basic.vue

## 用法

```ts
const outliner = new Outliner({
  nodes: [
    { id: "bg", label: "背景", icon: "layers", toggles: { visible: true, locked: false } },
    { id: "hero", label: "角色", icon: "layers", children: [
      { id: "body", label: "身体", toggles: { visible: true } }
    ]}
  ],
  selection: "single",
  showFilter: true,
  thumbnails: true,           // 启用 node.paintThumb
  renamable: true,
  onSelect: (ids, node) => select(ids[0] ?? null),
  onToggle: (node, key, value) => setFlag(node.id, key, value),
  onRename: (node, label) => rename(node.id, label)
});
outliner.appendTo(panel);
```

## 节点（OutlinerNode）

| 字段 | 说明 |
| --- | --- |
| `id` / `label` | 必填 |
| `icon` | 已注册图标名（见 [Icons](/components/icons)） |
| `paintThumb(canvas)` | 20×20 行内缩略图；需 `thumbnails: true` |
| `children` / `expanded` | 子节点 / 初始展开（默认展开） |
| `toggles` | `{ visible: true, locked: false }`，键名对应 `toggles[].key` |
| `badge` / `disabled` / `className` | 角标 / 禁用 / 附加类 |

## Options

| 选项 | 默认值 | 说明 |
| --- | --- | --- |
| `selection` | `"single"` | `single` / `multiple`（Ctrl·Cmd 多选）/ `none` |
| `toggles` | 可见 + 锁定 | `{ key, onIcon, offIcon, title }[]`，传 `[]` 关闭行内开关 |
| `renamable` | `true` | 双击重命名 |
| `draggable` | `false` | 拖拽重排，配合 `onReorder(dragId, targetId, position)` |
| `showFilter` | `false` | 顶部过滤框（保留命中项的祖先链） |
| `thumbnails` | `false` | 启用 `paintThumb` |
| `rowHeight` | `22` | 行高 |
| `emptyText` | `"No items"` | 空态文案 |

## 方法与事件

| 名称 | 说明 |
| --- | --- |
| `setNodes(nodes)` / `getNodes()` / `findNode(id)` | 数据 |
| `updateNode(id, patch)` / `refreshNode(id)` | 更新（后者只重绘单行，适合缩略图） |
| `setSelected(ids, { emit })` / `getSelected()` | 选择 |
| `setExpanded(id, bool)` / `setToggle(id, key, bool)` | 展开 / 开关 |
| `filter(query)` | 过滤 |

事件：`select { ids, node }`、`activate node`、`toggle { node, key, value }`、`rename { node, label }`、
`contextmenu { node, event }`、`reorder { dragId, targetId, position }`、`expand { node, expanded }`。

键盘：↑/↓ 移动选择、→/← 展开折叠、Enter 激活并进入重命名、空格切换首个开关。

BEM：`.lg-outliner`、`__row [--selected/--disabled/--dragover]`、`__indent`、`__twisty`、`__thumb`、
`__icon`、`__label`、`__badge`、`__toggles`、`__toggle [--off]`、`__rename`、`__empty`。
