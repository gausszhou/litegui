---
title: Tabs
description: 标签页
---

# Tabs

`Tabs` 提供标签栏与内容区，支持关闭按钮、加号标签、按钮式标签与切换回调。

## 基础用法

先 `addTab(id, options)` 建标签，再 `appendTo(parent)` 挂载；第一个标签默认选中。

<ComponentDemo name="tabs/basic" title="基础标签页" height="240px" />

`options.content` 是字符串时按 HTML 处理，也可以直接传元素；切换走 `selectTab(id)`，
读取用 `getCurrentTab()` / `getTabContent(id)`。

## 可关闭与新增

`closable: true` 给标签加关闭按钮；`addPlusTab(callback)` 与 `addButtonTab(id, title, callback)`
生成不参与选中的按钮式标签。

<ComponentDemo name="tabs/closable" title="关闭与加号标签" height="240px" />

## 切换回调

切换标签时先调用**标签自身**的 `callback`，再调用构造选项里的 `callback`。

<ComponentDemo name="tabs/callback" title="两级 callback" height="260px" />

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `id` | `string` | — | 根元素 id |
| `mode` | `"horizontal" \| "vertical"` | `"horizontal"` | 标签栏方向 |
| `size` | `"full" \| string` | — | 横向模式设高度、纵向模式设宽度；`"full"` 表示 100% |
| `width` / `height` | `number \| string` | — | 整体尺寸，数字按 px |
| `parent` | `HTMLElement` | — | 构造时挂载 |
| `callback` | `(id, content) => void` | — | 任一标签切换后调用 |
| `autoswitch` | `boolean` | `false` | 拖拽悬停 500ms 后自动切换 |

### `addTab(id, options)`

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `title` | `string` | `id` | 标签文字 |
| `content` | `string \| HTMLElement` | — | 内容，字符串按 HTML 处理 |
| `closable` | `boolean` | `false` | 显示关闭按钮（点击直接 `removeTab`） |
| `selected` | `boolean` | — | 立即选中；否则仅当尚无选中项时自动选中 |
| `button` | `boolean` | `false` | 渲染成按钮标签，不参与选中 |
| `bigicon` | `string` | — | 标签图标 URL |
| `index` | `number` | — | 插入位置 |
| `tab_width` | `number \| string` | — | 单个标签宽度 |
| `tab_className` | `string` | — | 追加到标签元素上的 class |
| `id` / `className` | `string` | — | 内容元素 id / 内容面板 class |
| `size` | `"full" \| string` | — | 面板尺寸，`"full"` 撑满剩余空间 |
| `width` / `height` | `number \| string` | — | 面板尺寸，数字按 px（优先于 `size`） |
| `callback` | `(id, content, element) => void` | — | 该标签选中后调用 |
| `callback_leave` | `(id, content, options) => void` | — | 离开该标签时调用 |
| `callback_context` | `() => void` | — | 右键标签时调用，`this` 指向标签对象 |
| `callback_canopen` | `() => boolean` | — | 返回 `false` 阻止切换 |
| `onclose` | `(tab) => void` | — | 标签被移除时调用 |
| `skip_callbacks` | `boolean` | — | 建标签时不触发切换回调 |

### Events

| 事件 | 载荷 | 说明 |
| --- | --- | --- |
| `callback`（构造选项） | `(id: string, content: HTMLElement)` | 任一标签切换后调用 |
| `callback`（标签选项） | `(id: string, content: HTMLElement, element: HTMLLIElement)` | 该标签切换后调用 |
| `callback_leave`（标签选项） | `(id: string, content: HTMLElement, options)` | 切走时调用 |

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `root` | `HTMLElement` | 根节点（`.lg-tabs`） |
| `list` | `HTMLUListElement` | 标签栏（`.lg-tabs__list`） |
| `tabs` / `tabs_by_index` | `Record<string, Tab>` / `Tab[]` | 按 id / 按位置索引的标签 |
| `selected` / `current_tab` | `string` / `[id, content, options]` | 当前选中项 |
| `getCurrentTab()` / `getCurrentTabId()` | `() => Tab \| null` / `() => string \| null` | 当前标签 |
| `getPreviousTab()` | `() => Tab \| null` | 上一个标签 |
| `getTab(id)` / `getTabByIndex(index)` | `() => Tab` | 取标签 |
| `getTabContent(id)` | `(id: string) => HTMLElement \| undefined` | 标签内容元素 |
| `getTabIndex(id)` / `getNumOfTabs()` | `(id: string) => number` / `() => number` | 位置 / 数量 |
| `addTab(id, options?, skip_event?)` | `(id: string, options?, skip_event?) => Tab` | 新建标签，返回 Tab 对象 |
| `selectTab(id, skip_events?)` | `(id: string \| Tab, skip_events?: boolean) => void` | 选中标签 |
| `addPlusTab(callback)` | `(callback) => Tab \| undefined` | 加号标签；已存在时告警并返回 `undefined` |
| `addButtonTab(id, title, callback)` | `(id: string, title: string, callback) => Tab` | 按钮式标签，点击执行 `callback(id, event)` |
| `removeTab(id)` | `(id: string) => void` | 移除单个标签，先调用它的 `onclose` |
| `removeAllTabs(keep_plus?)` / `clear()` | `(keep_plus?: boolean) => void` | 移除全部标签，`keep_plus` 保留加号标签 |
| `setTabVisibility(id, visible)` / `showTab(id)` / `hideTab(id)` | `(id: string, visible?: boolean) => void` | 显隐单个标签 |
| `appendTo(parent, at_front?)` | `(parent: HTMLElement, at_front?: boolean) => void` | 挂载，`at_front` 插到父元素最前 |
| `show()` / `hide()` | `() => void` | 显示 / 隐藏整个标签组 |
| `transferTab(id, target, index?)` | `(id: string, target: Tabs, index?: number) => void` | 把标签移到另一组 |

### 可访问性

标签栏是 `role="tablist"`，标签是 `role="tab"` 并维护 `aria-selected` / `tabIndex`，
内容面板是 `role="tabpanel"` 且带 `aria-hidden`。方向键切换没有内置，需要时自行监听 `keydown`。
