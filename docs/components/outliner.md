---
title: Outliner
description: 图层 / 对象树：缩进、开关、选择、重命名、过滤与拖拽
---

# Outliner

图层或对象列表：缩进层级、展开折叠、图标或缩略图、行内开关（可见 / 锁定）、选择、双击重命名、过滤与拖拽重排。**数据由应用持有**，组件只负责行结构与交互。

## 基础用法

`new Outliner({ nodes })`，节点用 `children` 套层级，行内开关的键名对应 `node.toggles` 上的字段。

<ComponentDemo name="outliner/basic" title="图层树：缩略图、开关与多选" height="300px" />

## 过滤

`showFilter: true` 会在顶部加一个过滤框；也可以直接调 `filter(query)` 用应用自己的搜索框驱动，命中项的祖先链会被保留。

<ComponentDemo name="outliner/filter" title="外部输入框驱动 filter()" height="280px" />

## 自定义开关与拖拽重排

`toggles` 决定行内显示哪些开关（图标 + 键名），`draggable: true` 打开拖拽，落点通过 `onReorder(dragId, targetId, position)` 交给应用自己改数据。

<ComponentDemo name="outliner/toggles" title="自定义开关、重命名与拖拽" height="300px" />

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `nodes` | `OutlinerNode[]` | `[]` | 顶层节点 |
| `selection` | `"single" \| "multiple" \| "none"` | `"single"` | 选择模式，`multiple` 支持 Ctrl / Cmd 多选 |
| `toggles` | `OutlinerToggle[]` | 可见 + 锁定 | 行内开关，传 `[]` 关闭 |
| `renamable` | `boolean` | `true` | 双击重命名 |
| `draggable` | `boolean` | `false` | 拖拽重排 |
| `showFilter` | `boolean` | `false` | 顶部过滤框 |
| `filterPlaceholder` | `string` | — | 过滤框占位符 |
| `rowHeight` | `number` | `22` | 行高（px） |
| `thumbnails` | `boolean` | `false` | 启用 `node.paintThumb` |
| `emptyText` | `string` | `"No items"` | 空态文案 |
| `id` / `className` | `string` | — | 根节点 id / 附加类名 |
| `onSelect` / `onActivate` / `onToggle` / `onRename` / `onContextMenu` / `onReorder` / `onExpand` | 回调 | — | 与同名事件一一对应 |

### 节点与开关

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` / `label` | `string` | 必填 |
| `icon` | `string` | 已注册图标名（见 [Icons](/components/icons)） |
| `paintThumb` | `(canvas: HTMLCanvasElement) => void` | 20×20 行内缩略图，需 `thumbnails: true` |
| `children` / `expanded` | `OutlinerNode[]` / `boolean` | 子节点 / 初始展开（默认展开） |
| `toggles` | `Record<string, boolean>` | 各开关状态，键名对应 `toggles[].key` |
| `badge` / `disabled` / `className` | `string` / `boolean` / `string` | 角标 / 禁用 / 附加类（`--disabled`） |
| `data` | `unknown` | 应用自留数据，事件里原样带回 |

`toggles` 的每一项是 `{ key, onIcon, offIcon, title?, dimWhenOff? }`。

### Events

| 事件 | 载荷 | 说明 |
| --- | --- | --- |
| `select` | `{ ids, node }` | 选择变化，`node` 是最后点击的节点 |
| `activate` | `OutlinerNode` | 双击 / 回车激活 |
| `toggle` | `{ node, key, value }` | 行内开关被点 |
| `rename` | `{ node, label }` | 重命名完成 |
| `expand` | `{ node, expanded }` | 展开 / 折叠 |
| `reorder` | `{ dragId, targetId, position }` | 拖拽落点，`position` 为 `before` / `after` / `inside` |
| `contextmenu` | `{ node, event }` | 行上右键 |

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `root` / `body` / `filterElement` | `HTMLElement` | 根节点 / 行容器 / 过滤框（未开启为 `null`） |
| `setNodes(nodes)` / `getNodes()` / `findNode(id)` | `(...) => this` / `() => OutlinerNode[]` | 数据读写 |
| `updateNode(id, patch)` / `refreshNode(id)` | `(...) => this` | 更新节点 / 只重绘单行（适合缩略图） |
| `getSelected()` / `setSelected(ids, { emit })` | `() => string[]` / `(ids: string[]) => this` | 选择 |
| `setExpanded(id, expanded, { emit })` / `setToggle(id, key, value, { emit })` | `(...) => this` | 展开 / 开关 |
| `filter(query)` | `(query: string) => this` | 按名称过滤，空串恢复全部 |
| `appendTo(parent)` | `(parent: HTMLElement) => this` | 挂载 |

### 键盘

`↑` / `↓` 移动选择、`→` / `←` 展开折叠、`Enter` 激活并进入重命名、`空格` 切换第一个开关。

### 样式钩子

`.lg-outliner`、`__filter`、`__body`、`__row`（`--selected` / `--disabled` / `--dragover`）、`__indent`、`__twisty`、`__thumb`、`__icon`、`__label`、`__badge`、`__toggles`、`__toggle`（`--off`）、`__rename`、`__empty`。
