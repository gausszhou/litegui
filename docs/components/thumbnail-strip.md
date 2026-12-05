---
title: ThumbnailStrip
description: 横向缩略图条
---

# ThumbnailStrip

横向缩略图条（胶片条 / 素材条）：一排缩略图，单项可带标签、小字、角标，
点击选中、双击打开，方向键在条目间移动。

## 基础用法

`activeId` 指定初始选中项；选中项会自动滚到可视区域。

<ComponentDemo name="thumbnail-strip/basic" title="胶片条" height="180px" />

## 打开与禁用项

双击或 `Enter` 触发 `activate`；`disabled` 的条目不能选中，方向键会跳过它。

<ComponentDemo name="thumbnail-strip/activate" title="activate、右键与 disabled" height="180px" />

## 长列表滚动

内容超出宽度时横向滚动，`scrollToItem()` / `setActive()` 都能定位。

<ComponentDemo name="thumbnail-strip/scroll" title="24 项的横向滚动" height="220px" />

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `items` | `ThumbnailStripItem[]` | `[]` | 条目 |
| `activeId` | `string \| null` | — | 初始选中项 |
| `itemWidth` | `number` | `96` | 单项宽度（px） |
| `showLabels` | `boolean` | `true` | 是否显示下方标签 |
| `fit` | `"cover" \| "contain"` | `"cover"` | 缩略图裁切方式 |
| `onSelect` | `(item, index) => void` | — | 点击 / 方向键选中 |
| `onActivate` | `(item, index) => void` | — | 双击 / `Enter` |
| `onContextMenu` | `(payload) => void` | — | 右键，带 `item` / `index` / 坐标 |

```ts
interface ThumbnailStripItem {
  id: string;
  src?: string;
  label?: string;
  meta?: string;   // 标签右侧小字
  badge?: string;  // 缩略图角标
  color?: string;  // 无图时的占位色
  disabled?: boolean;
}
```

### Events

| 事件 | 载荷 | 说明 |
| --- | --- | --- |
| `select` | `{ item, index }` | 选中变化 |
| `activate` | `{ item, index }` | 双击或 `Enter` |
| `contextmenu` | `{ item, index, clientX, clientY }` | 空白处 `item` 为 `null`、`index` 为 `-1` |

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `root` / `track` | `HTMLElement` | 根元素（横向滚动容器）与轨道 |
| `setItems(items, activeId?)` | `(items, id?) => this` | 整体替换，保留仍存在的选中 |
| `getItems()` / `getActive()` | — | 深拷贝快照 |
| `addItem(item, index?)` / `updateItem(id, patch)` / `removeItem(id)` | — | 增改删并重绘 |
| `setActive(id, scroll?)` | `(id, scroll = true) => this` | 选中；`scroll` 为真时滚到可视区域 |
| `scrollToItem(id, inline?)` | `(id, inline = "nearest") => this` | 滚动定位，`inline` 可为 `"center"` |
| `destroy()` | `() => void` | 清空 DOM 与数据 |

### 键盘

| 按键 | 行为 |
| --- | --- |
| `←` / `→` | 上一项 / 下一项（跳过 `disabled`） |
| `Home` / `End` | 第一个 / 最后一个可用项 |
| `Enter` / `空格` | 触发 `activate` |

### 样式钩子

BEM：`.lg-thumbnail-strip`、`__track`、`__item`、`__item--active`、`__thumb`、`__thumb--empty`、
`__badge`、`__label`、`__meta`；单项宽度由 `--lg-thumbnail-strip-item-width` 控制，
裁切方式由 `--lg-thumbnail-strip-fit` 控制。
