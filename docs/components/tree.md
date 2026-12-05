---
title: Tree
description: 交互式树形结构：展开折叠、选中、重命名、拖拽移动、过滤
---

# Tree

`Tree` 用于层级数据：文件树、场景大纲、层级对象列表。它负责**结构与交互**（展开/折叠、选中、双击重命名、拖拽移动、按名称过滤），节点内容的渲染通过 `content` / `precontent` 交给使用方。

<ComponentDemo name="tree/basic" title="文件树：展开折叠 / 选中 / 重命名 / 拖拽 / 过滤" height="420px" />

<<< @/demos/tree/basic.vue

## 用法

```ts
import { Tree } from "@gausszhou/litegui-components";

const tree = new Tree(
  {
    id: "scene",
    content: "Scene",
    children: [
      { id: "characters", content: "Characters", children: [{ id: "hero", content: "Hero" }] },
      { id: "props", content: "Props", children: [{ id: "crate", content: "Crate" }] }
    ]
  },
  {
    height: 260,
    allow_rename: true,
    allow_drag: true,
    allow_multiselection: false
  }
);

tree.root.addEventListener("item_selected", (event: CustomEvent) => {
  console.log("选中", event.detail.data.id);
});
tree.root.addEventListener("item_renamed", (event: CustomEvent) => {
  console.log(event.detail.old_name, "→", event.detail.new_name);
});

panel.appendChild(tree.root);
```

## 节点数据

```ts
interface TreeNode {
  id: string;
  /** 显示内容，省略时显示 id */
  content?: string;
  /** 子节点，结构相同 */
  children?: TreeNode[];
  /** 自定义类名，追加到 li 上 */
  className?: string;
  /** 标题前的 HTML（图标等） */
  precontent?: string;
  /** 是否可见，默认 true */
  visible?: boolean;
  /** 节点数据集 */
  dataset?: Record<string, string>;
  /** 该节点被拖拽时返回拖拽数据 */
  onDragData?: () => unknown;
}
```

## Options

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `id` | `string` | — | 根元素 id |
| `height` | `number \| string` | 内容高度 | 固定高度（数字按 px 处理） |
| `indent_offset` | `number` | `0` | 每层缩进像素（默认 `Tree.INDENT = 20`） |
| `collapsed_depth` | `number` | `3` | 超过该深度的节点初始折叠 |
| `allow_rename` | `boolean` | `false` | 双击标题可重命名 |
| `allow_drag` | `boolean` | `true` | 允许拖动节点到其他节点下 |
| `allow_multiselection` | `boolean` | `false` | `Shift` 点击多选 |

## 方法

| 方法 | 说明 |
| --- | --- |
| `updateTree(data)` | 用新数据重建整棵树 |
| `getItem(id)` | 取节点元素 |
| `expandItem(id, parents?)` / `collapseItem(id)` | 展开 / 折叠 |
| `setSelectedItem(id, scroll?, sendEvent?)` | 选中某个节点 |
| `getSelectedItem()` / `getSelectedItems()` | 取选中节点（单 / 多选） |
| `isItemSelected(id)` | 是否选中 |
| `addItemToSelection(id)` / `removeItemFromSelection(id)` | 增删多选 |
| `getChildren(id, onlyDirect?)` / `getParent(idOrNode)` / `getAncestors(idOrNode)` / `isAncestor(child, node)` | 层级查询 |
| `moveItem(id, parentId)` | 移动节点 |
| `removeItem(idOrNode, removeChildren?)` | 删除节点 |
| `updateItem(id, data)` / `updateItemId(oldId, newId)` | 更新节点数据 / id |
| `filterByName(name)` | 按名称过滤（递归整棵子树，空字符串恢复全部） |
| `filterByRule(fn, param?)` | 按自定义规则过滤：`fn(节点元素, .incontent 元素, param)` 返回真则可见（祖先一起显示） |
| `scrollToItem(id)` | 滚动到节点 |
| `getNodeByIndex(index)` | 按下标取节点 |
| `markAsSelected(node, addToExisting?)` / `unmarkAllAsSelected()` / `isNodeSelected(node)` | 底部选择原语 |
| `clear(keepRoot?)` | 清空树 |

## 事件

事件同时派发在 `tree`（类实例）与 `tree.root` 上（后者是历史兼容写法）：

| 事件 | `detail` |
| --- | --- |
| `item_selected` | `{ item, data }` |
| `item_dblclicked` | `item` |
| `item_renamed` | `{ old_name, new_name, item, data }` |
| `item_moved` | `{ item, parent_item }` |

```ts
tree.root.addEventListener("item_moved", (event: CustomEvent) => {
  const { item, parent_item } = event.detail;
  console.log(`${item.id} 移到 ${parent_item.id} 下`);
});
```

## DOM 结构

```html
<div class="litetree" id="…">
  <ul class="ltreeitemchildren">
    <li class="ltreeitem selected" data-id="hero">
      <div class="ltreeitemtitle">
        <span class="indentblock"></span>
        <span class="collapsebox"></span>
        <span class="precontent"></span>
        <span class="incontent">Hero</span>
      </div>
      <ul class="ltreeitemchildren">…</ul>
    </li>
  </ul>
</div>
```

关键类名：`.litetree`、`.ltreeitem`、`.ltreeitemtitle`、`.ltreeitemchildren`、`.selected` / `.semiselected` / `.hidden` / `.filtered`。

## 交互

| 操作 | 行为 |
| --- | --- |
| 点击节点 | 选中；`allow_multiselection` 时配合 `Shift` 多选 |
| 点击折叠箭头 | 展开 / 折叠（`has-children` / `is-collapsed` 类） |
| 双击标题 | 进入重命名（需 `allow_rename`） |
| 拖动节点 | 拖到其他节点上成为其子节点（需 `allow_drag`） |
| 点击空白 | 取消选择 |

## 与框架结合

Vue 绑定 `<LiteGuiTree :data="tree" :height="240" allow-rename @select="..." />`，Web Component 是 `<lg-tree>`，两者都封装了同一个 `Tree` 实例。
