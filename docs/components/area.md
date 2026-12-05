---
title: Area
description: 可拖拽分割的布局容器
---

# Area

`Area` 按 `horizontal` / `vertical` 递归分割，分隔条可拖拽调整；每个分区本身又是一个 `Area`。

## 基础用法

`split(direction, sizes, editable)` 把当前区域切成两块：`sizes` 里数字按 px，`null` 占满剩余空间，
`editable` 为 `true` 才插入可拖拽的分隔条。

<ComponentDemo name="area/basic" title="左右分割" height="260px" />

`getSection(index)` 取回子区域，它的 `content` 就是往这个分区里放内容的挂载点；
`add()` 接受组件实例或 HTML 字符串。

## 上下分割

`vertical` 是按高度切分（上下），`horizontal` 是按宽度切分（左右）。

<ComponentDemo name="area/vertical" title="工具条 + 内容区" height="260px" />

尺寸数组除数字和 `null` 外，也可以直接写 CSS 字符串，例如 `"30%"`、`"calc(100% - 200px)"`；
不传 `sizes` 时按 `["50%", null]` 处理，`editable` 为真才插入分隔条。
一个区域只能 `split()` 一次，重复调用会抛 `cannot split twice`。

## 嵌套分割

分区是完整的 `Area`，可以继续 `split()`，从而拼出多栏、上下分层的布局。

<ComponentDemo name="area/nested" title="三块嵌套布局" height="280px" />

每个 `Area` 只关心自己那一层的尺寸，嵌套时用 `null` 让最外层撑满、内容区按比例分配即可。

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `id` | `string` | — | 根元素 id |
| `className` | `string` | — | 追加到根元素上的 class |
| `content_id` | `string` | — | 内容区元素 id |
| `width` / `height` | `number \| string` | `"100%"` | 尺寸，数字按 px，负数按 `calc(100% - Npx)` |
| `autoresize` | `boolean` | `false` | 监听全局 `resized` 事件后自动重算分区 |
| `minSplitSize` | `number` | `10` | 拖拽分隔条时单个分区的最小尺寸（px） |
| `immediateResize` | `boolean` | `false` | 拖拽过程中实时重排（旧名 `inmediateResize` 仍兼容） |

### Events

| 事件 | 载荷 | 说明 |
| --- | --- | --- |
| `split_moved`（DOM） | `CustomEvent` | 拖拽分隔条时在 `root` 及内部各 `.lg-area` 上派发，可 `area.addEventListener("split_moved", …)` 监听 |

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `root` | `HTMLElement` | 根节点（`.lg-area`） |
| `content` | `HTMLElement` | 当前区域的内容挂载点 |
| `sections` | `Area[]` | 子区域；未分割时为空数组 |
| `splitbar` | `HTMLElement \| undefined` | 分隔条元素，`editable` 为假时不存在 |
| `direction` | `"horizontal" \| "vertical"` | 当前分割方向 |
| `dynamic_section` | `Area \| undefined` | 占满剩余空间的那一侧 |
| `split(direction, sizes?, editable?)` | `(direction, sizes?, editable?) => void` | 分割当前区域；只能 split 一次 |
| `getSection(index)` | `(index: number) => Area \| null` | 取子区域 |
| `add(v)` | `(v: LiteComponent \| string) => void` | 往内容区追加组件或 HTML |
| `setAreaSize(index, size)` | `(index: number, size: number \| string) => void` | 把该分区宽度写成 `calc(100% - size - 4px)`；只写宽度，纵向分割请直接改 `height` |
| `moveSplit(delta)` | `(delta: number) => boolean` | 以像素为单位移动分隔条 |
| `hideSection(index)` / `showSection(index)` | `(index: number) => void \| boolean` | 隐藏 / 重新显示某个分区 |
| `merge(index)` | `(index: number) => void` | 合并回单区，保留该分区的内容 |
| `onResize()` / `sendResizeEvent()` | `() => boolean \| void` | 手动重算，并把尺寸变化转发给子区域 |
| `getWidth()` / `getHeight()` | `() => number` | 实测尺寸 |
| `hide()` / `show()` | `() => void` | 显示 / 隐藏根节点 |
| `query(selector)` | `(selector: string) => Element \| null` | 在根节点内查询 |
