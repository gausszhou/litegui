---
title: MediaGrid
description: 媒体缩略图网格
---

# MediaGrid

媒体缩略图网格：素材箱、帧浏览这类「一堆缩略图 + 单选/多选 + 双击打开」的场景。
带 `listbox` / `option` 语义，选中、焦点与键盘导航由组件维护。

## 基础用法

条目按 `minColumnWidth` 自适应列数；`src` 有图时铺满缩略图，没有图时用 `color` + 类型图标占位。

<ComponentDemo name="media-grid/basic" title="素材箱" height="330px" />

## 多选

`selectable: "multi"` 时支持 `Ctrl` / `⌘` 点选切换与 `Shift` 区间扩选，`setSelection()` 可以批量设置。

<ComponentDemo name="media-grid/selection" title="多选与程序化选中" height="460px" />

## 打开与右键

双击或选中后按 `Enter` 触发 `open`；`contextmenu` 载荷带条目与视口坐标，直接用来摆菜单。

<ComponentDemo name="media-grid/open" title="打开、右键与禁用项" height="330px" />

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `items` | `MediaGridItem[]` | `[]` | 条目 |
| `columns` | `number` | — | 固定列数；不传则按 `minColumnWidth` 自适应 |
| `minColumnWidth` | `number` | `132` | 自适应模式下的最小列宽（px） |
| `itemHeight` | `number` | `96` | 缩略图高度（px） |
| `selectable` | `"single" \| "multi" \| "none"` | `"single"` | 选择模式 |
| `selectedIds` | `string[]` | `[]` | 初始选中 |
| `showLabels` | `boolean` | `true` | 是否显示名称 |
| `fit` | `"cover" \| "contain"` | `"cover"` | 缩略图裁切方式 |
| `emptyText` | `string` | `"没有媒体"` | 空列表文案 |
| `onSelect` | `(selection, item) => void` | — | 选中变化；空白处点击时 `item` 为 `null` |
| `onOpen` | `(item) => void` | — | 双击 / `Enter` |
| `onContextMenu` | `(payload) => void` | — | 右键，带 `item` / `index` / `clientX` / `clientY` |

```ts
interface MediaGridItem {
  id: string;
  label?: string;
  src?: string;
  kind?: "image" | "audio" | "video" | "file";
  duration?: number | string; // 数字按秒格式化为 m:ss
  badge?: string;
  color?: string;
  disabled?: boolean;
}
```

### Events

| 事件 | 载荷 | 说明 |
| --- | --- | --- |
| `select` | `{ selection, item }` | 选中变化；清空时 `{ selection: [], item: null }` |
| `open` | `item` | 双击或 `Enter` |
| `contextmenu` | `{ item, index, clientX, clientY }` | 空白处 `item` 为 `null`、`index` 为 `-1` |

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `root` / `itemsLayer` | `HTMLElement` | 根元素与条目容器 |
| `setItems(items, selectedIds?)` | `(items, ids?) => this` | 整体替换 |
| `getItems()` | `() => MediaGridItem[]` | 深拷贝快照 |
| `addItem(item, index?)` / `updateItem(id, patch)` / `removeItem(id)` | — | 增改删（重绘并保留合法选中） |
| `setSelection(ids)` / `getSelection()` / `getSelectedIds()` / `clearSelection(emit?)` | — | 选中读写；`setSelection` 不派发 `select` |
| `scrollToItem(id)` | `() => this` | 滚动到条目 |
| `columnCount()` | `() => number` | 当前布局列数（按实际位置推算） |
| `destroy()` | `() => void` | 清空 DOM 与数据 |

### 键盘

| 按键 | 行为 |
| --- | --- |
| `←` / `→` / `↑` / `↓` | 移动焦点（跳过禁用项）；单选模式下同时改变选中 |
| `Home` / `End` | 第一个 / 最后一个 |
| `空格` | 多选模式下切换当前项 |
| `Enter` | 打开当前项 |

### 样式钩子

BEM：`.lg-media-grid`、`__items`、`__item`、`__item--selected`、`__item--disabled`、`__thumb`、
`__thumb--empty`、`__kind`、`__duration`、`__badge`、`__label`、`__empty`；
可覆盖 `--lg-media-grid-min`、`--lg-media-grid-item-height`、`--lg-media-grid-fit`、`--lg-media-grid-bg`。
