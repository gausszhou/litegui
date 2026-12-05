---
title: Tree
description: 交互式树形结构：展开折叠、选中、重命名、拖拽移动、过滤
---

# Tree

层级数据（文件树、场景大纲、层级对象）：展开折叠、选中、双击重命名、拖拽移动、按名称或自定义规则过滤。节点内容可以通过 `content` / `precontent` / `postcontent` 交给使用方渲染。

## 基础用法

现行签名是 `new Tree(data, options)`，根节点 `data` 就是一个带 `children` 的对象，`root` 挂到容器即可。

<ComponentDemo name="tree/basic" title="文件树：展开、选中、重命名、拖拽与过滤" height="420px" />

## 过滤

`filterByName(name)` 按标题文本递归过滤，空串恢复全部；`filterByRule(fn, param)` 把可见性判断交给你，命中节点的祖先链会自动保留。

<ComponentDemo name="tree/filter" title="按名称与自定义规则过滤" height="360px" />

## 多选与事件

`allow_multiselection: true` 打开 Shift / Ctrl 多选；选择、重命名、移动都会在实例与 `tree.root` 上同时派发事件。

<ComponentDemo name="tree/selection" title="多选、程序化选中与事件日志" height="400px" />

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `id` | `string` | — | 根元素 id |
| `height` | `number \| string` | 内容高度 | 固定高度（数字按 px 处理） |
| `indent_offset` | `number` | `0` | 每层缩进的偏移量（每级固定 `Tree.INDENT = 20`） |
| `collapsed_depth` | `number` | `3` | 初始折叠的深度阈值 |
| `allow_rename` | `boolean` | `false` | 双击标题可重命名 |
| `allow_drag` | `boolean` | `true` | 允许拖动节点到其他节点下（只在完全不传 options 时取默认值，建议显式给值） |
| `allow_multiselection` | `boolean` | `false` | Shift / Ctrl 多选 |

节点数据是 `{ id, content?, children?, className?, precontent?, postcontent?, visible?, dataset?, onDragData? }`。

### Events

事件同时派发在实例与 `tree.root` 上（后者是历史兼容写法），`detail` 如下：

| 事件 | 载荷 | 说明 |
| --- | --- | --- |
| `item_selected` | `{ item, data }` | 节点被选中 |
| `item_dblclicked` | `item` | 节点被双击 |
| `item_renamed` | `{ old_name, new_name, item, data }` | 重命名完成 |
| `item_moved` | `{ item, parent_item }` | 拖拽移动完成 |
| `item_add_to_selection` | `{ item, data }` | 追加进多选 |
| `item_remove_from_selection` | `{ item, data }` | 从多选中移除 |
| `drop_on_item` | `{ item, event }` | 拖拽释放在节点上 |

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `root` / `root_list` | `HTMLElement` / `HTMLUListElement \| null` | 根节点 / 顶层节点容器 |
| `getItem(id)` | `(id: string) => HTMLLIElement \| null` | 取节点元素 |
| `updateTree(data)` | `(data) => void` | 用新数据重建整棵树 |
| `expandItem(id, parents?)` / `collapseItem(id)` | `(...) => void` | 展开 / 折叠 |
| `setSelectedItem(id, scroll?, sendEvent?)` | `(...) => HTMLLIElement \| null` | 选中指定节点 |
| `getSelectedItem()` / `getSelectedItems()` | `() => HTMLLIElement \| null` / `() => HTMLLIElement[]` | 取选中节点（单 / 多选） |
| `isItemSelected(id)` / `isNodeSelected(node)` | `(...) => boolean` | 是否选中 |
| `markAsSelected(node, addToExisting?)` / `unmarkAllAsSelected()` | `(...) => void` | 底层选择原语 |
| `addItemToSelection(id)` / `removeItemFromSelection(id)` | `(...) => void` | 增删多选 |
| `getChildren(id, onlyDirect?)` / `getParent(idOrNode)` / `getAncestors(idOrNode)` / `isAncestor(child, node)` | `(...) => ...` | 层级查询 |
| `moveItem(id, parentId)` / `removeItem(idOrNode, removeChildren?)` | `(...) => void` | 移动 / 删除节点 |
| `updateItem(id, data)` / `updateItemId(oldId, newId)` | `(...) => void` | 更新节点数据 / id |
| `filterByName(name)` / `filterByRule(fn, param?)` | `(...) => void` | 过滤（空串 / 恒真规则恢复全部） |
| `scrollToItem(id)` / `getNodeByIndex(index)` | `(...) => void` / `(...) => HTMLLIElement \| null` | 滚动到节点 / 按下标取节点 |
| `clear(keepRoot?)` | `(keepRoot?: boolean) => void` | 清空树 |

### 交互

| 操作 | 行为 |
| --- | --- |
| 点击节点 | 选中；`allow_multiselection` 时 Shift 多选、Ctrl 追加 |
| 点击折叠箭头 | 展开 / 折叠（`has-children` / `is-collapsed` 类） |
| 双击标题 | 进入重命名（需 `allow_rename`） |
| 拖动节点 | 拖到其他节点上成为其子节点（需 `allow_drag`），移动前可用 `onMoveItem` 返回 `false` 阻止 |
| 点击空白 | 取消选择 |

### 样式钩子

`.litetree`、`.ltreeitem`（`selected` / `semiselected` / `hidden` / `filtered`）、`.ltreeitemtitle`、`.ltreeitemchildren`、`.indentblock`、`.collapsebox`、`.precontent`、`.incontent`、`.postcontent`。

> 旧签名 `Tree(id, data, options)` 仍可用但已废弃，会打印一次弃用提示。
