---
title: NodeGraph
description: 节点图
---

# NodeGraph

节点图（`NodeEditor` v2）：内建**平移 / 缩放 / 网格**，节点正文可以用 `renderBody` 自定义渲染，
右键菜单与搜索只暴露数据，不绑定具体菜单实现。

::: warning 旧 `NodeEditor` 已废弃
`NodeEditor`（v1）自 1.2 起进入废弃期，计划在 2.0 移除；新代码请用 `NodeGraph`。
盘点与删除清单见 [NodeEditor 删除计划](/design/node-editor-removal)。
:::

## 基础用法

节点坐标是**世界坐标**，与缩放和平移无关。拖节点改坐标，拖端口连线。

<ComponentDemo name="node-graph/basic" title="拖动、连线与选中" height="330px" />

## 缩放与网格

滚轮以指针为锚点缩放（`minZoom`–`maxZoom`），空白处拖动平移，空格 + 拖动也可以；
`fitView()` / `zoomTo()` / `centerOn()` 直接操作视图。

<ComponentDemo name="node-graph/zoom" title="视图控制" height="430px" />

## 自定义正文与右键菜单

`renderBody(node, body)` 在端口列之前追加任意 DOM；`contextmenu` 事件带节点和两种坐标
（视口坐标给菜单定位，世界坐标给「在这里新建节点」）。

<ComponentDemo name="node-graph/custom" title="renderBody + 右键 + 搜索高亮" height="430px" />

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `nodes` | `NodeGraphNode[]` | `[]` | 初始节点（世界坐标） |
| `links` | `NodeGraphLink[]` | `[]` | 初始连线，非法连线会被过滤 |
| `zoom` | `number` | `1` | 初始缩放，钳制在 `minZoom`–`maxZoom` |
| `minZoom` / `maxZoom` | `number` | `0.25` / `2.5` | 缩放范围 |
| `grid` | `"dots" \| "lines" \| "none"` | `"dots"` | 背景网格样式 |
| `gridSize` | `number` | `24` | 网格间距（世界坐标） |
| `padding` | `number` | `48` | `fitView()` 四周留白（像素） |
| `wheelZoom` | `boolean` | `true` | 是否响应滚轮缩放 |
| `hint` | `string \| null` | 内置提示 | 底部提示文案；传 `null` 隐藏 |
| `readOnly` | `boolean` | `false` | 禁止拖动、连线、删除 |
| `renderBody` | `(node, body, graph) => void` | — | 自定义节点正文；端口列固定追加在其后 |
| `onContextMenu` | `(payload) => void` | — | 右键回调 |
| `onChange` | `(graph) => void` | — | 节点/连线变化 |
| `onSelect` | `(id: string \| null) => void` | — | 选中变化 |
| `className` / `id` | `string` | — | 追加 class / 根元素 id |

```ts
interface NodeGraphNode {
  id: string;
  title: string;
  x: number;
  y: number;
  width?: number;
  color?: string;
  inputs?: NodeGraphPort[];
  outputs?: NodeGraphPort[];
  data?: Record<string, unknown>; // 透传给 renderBody
}

interface NodeGraphPort {
  id: string;
  name: string;
}

interface NodeGraphLink {
  from: string;
  fromPort: string;
  to: string;
  toPort: string;
}
```

### Events

| 事件 | 载荷 | 说明 |
| --- | --- | --- |
| `change` | `{ nodes, links }` | 拖动结束、增删节点/连线后 |
| `select` | `string \| null` | 选中节点变化 |
| `connect` | `{ link, accepted }` | 尝试连线；非法或重复时 `accepted: false` |
| `zoom` | `{ pan, zoom }` | 视图变化 |
| `pan` | `{ x, y }` | 平移 |
| `contextmenu` | `NodeGraphContextMenuPayload` | 右键，带 `node` / 视口坐标 / 世界坐标 |

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `root` / `grid` / `stage` / `svg` / `nodesLayer` | `HTMLElement` | 结构元素 |
| `setGraph(nodes, links)` | `(nodes, links) => this` | 整体替换（会重渲染，清除选中） |
| `getGraph()` / `getNodes()` / `getLinks()` | — | 深拷贝的数据快照 |
| `addNode(node)` / `updateNode(id, patch)` / `removeNode(id)` | — | 增改删；删节点会同时清理相关连线 |
| `addLink(link, emit?)` / `removeLink(link)` | — | 连线；`addLink` 会派发 `connect` |
| `select(id \| null)` / `getSelected()` | — | 选中状态 |
| `setView({ pan?, zoom? })` / `getView()` | — | 视图读写 |
| `setPan(pan)` / `getPan()` / `getZoom()` | — | 平移与缩放 |
| `zoomTo(zoom)` / `zoomIn()` / `zoomOut()` | — | 以画布中心缩放 |
| `fitView()` / `fitToNodes(ids?)` / `centerOn(id)` | — | 视野控制 |
| `search(query)` | `(query: string) => NodeGraphNode[]` | 按标题与端口名匹配（大小写不敏感） |
| `highlight(ids \| null, focus?)` | — | 高亮并进入过滤态；`focus` 为真时缩放到命中节点 |
| `refresh()` | `() => this` | 容器从隐藏变可见后重算连线 |
| `destroy()` | `() => void` | 移除窗口监听与 DOM |

### 导出的纯函数

| 函数 | 说明 |
| --- | --- |
| `screenToWorld(point, pan, zoom)` | 屏幕坐标 → 世界坐标 |
| `worldToScreen(point, pan, zoom)` | 世界坐标 → 屏幕坐标 |
| `zoomAtPoint(view, nextZoom, anchor)` | 以锚点缩放，返回新的 `{ pan, zoom }` |

### 键盘

| 按键 | 行为 |
| --- | --- |
| `Delete` / `Backspace` | 删除选中节点及其连线（只读模式无效） |
| `Esc` | 取消进行中的拖动 / 连线 / 平移 |
| `方向键` | 微调选中节点 1px，按住 `Shift` 为 10px |
| `空格` + 拖动 | 平移 |

### 样式钩子

BEM：`.lg-node-graph`、`__grid`、`__stage`、`__links`、`__nodes`、`__node`、`__node--selected`、
`__node-header`、`__node-title`、`__badge`、`__node-body`、`__ports`、`__port`、`__port--input/--output`、
`__port-name`、`__dot`、`__link`、`__link--temp`、`__hint`；过滤态为 `.lg-node-graph--filtered` +
`__node--match`。颜色由 `--lg-node-graph-*` 覆盖，未定义时回落到 `--lg-node-editor-*`。
