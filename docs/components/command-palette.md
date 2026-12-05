---
title: CommandPalette
description: 命令面板：模糊搜索、键盘选择与运行
---

# CommandPalette

`Ctrl+K` 那类命令搜索引擎：全屏浮层 + 输入框 + 结果列表，↑↓ 选择、回车运行、`Esc` 关闭，命中字符高亮。组件**不绑定快捷键**，由应用决定绑哪个键。

## 基础用法

`new CommandPalette({ items, container })`；`container` 是浮层的挂载点，嵌在 `Container` / 作用域样式里时务必传自己的容器。打开状态由 `open()` / `close()` / `toggle()` 控制。

<ComponentDemo name="command-palette/basic" title="打开、搜索与运行" height="240px" />

## 模糊匹配与排序

匹配用**子序列**：`fmt` 能命中 `Format Document`。连续命中、词首命中、开头命中加权，长文本轻微惩罚；`keywords` 参与匹配但不渲染，空查询保持声明顺序。命中下标可从 `querychange` 的结果里体现到高亮上。

<ComponentDemo name="command-palette/fuzzy" title="子序列匹配、加权排序与别名" height="280px" />

## 事件与禁用条目

条目可以传函数，每次打开 / `refresh()` 重新现算，禁用态与说明文字跟着应用状态走。打开、关闭、运行都有事件。

<ComponentDemo name="command-palette/events" title="open / close / run 与禁用行" height="280px" />

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `items` | `CommandPaletteItem[] \| () => CommandPaletteItem[]` | — | 命令集合，函数形式每次打开 / 查询现算 |
| `placeholder` | `string` | `"Type a command…"` | 输入框占位符 |
| `title` | `string` | `"Command palette"` | 无障碍标签（`aria-label`） |
| `emptyText` | `string` | `"没有匹配的命令"` | 无结果文案 |
| `footer` | `string \| null` | `"↑↓ 选择 · ↵ 运行 · Esc 关闭"` | 底部提示；传 `null` 隐藏 |
| `maxResults` | `number` | `50` | 最多展示条数 |
| `container` | `HTMLElement \| string` | `getRoot()` | 浮层挂载容器 |
| `className` | `string` | — | 根节点附加类名 |
| `score` | `(item: CommandPaletteItem, query: string) => number \| null` | — | 自定义排序：>0 参与排序，`null` 或 ≤0 表示不匹配 |
| `onRun` / `onOpen` / `onClose` | `(...) => void` | — | 与同名事件的回调写法 |

### 条目（CommandPaletteItem）

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `label` | `string` | 主文本，高亮只作用在这里 |
| `id` | `string` | 稳定 id，供 `getActiveItem()` 与测试钩子使用 |
| `category` | `string \| string[]` | 分类路径，渲染成「分类 › 命令」，也参与匹配 |
| `shortcut` / `hint` | `string` | 右侧快捷键 / 次要说明 |
| `icon` | `string` | 已注册图标名 |
| `keywords` | `string` | 额外参与匹配、不渲染 |
| `disabled` | `boolean` | 禁用行不可运行 |
| `attrs` | `Record<string, string>` | 结果行上的附加属性 |
| `run` | `() => void` | 回车 / 点击后执行 |

### Events

| 事件 | 载荷 | 说明 |
| --- | --- | --- |
| `open` / `close` | `CommandPalette` | 浮层打开 / 关闭 |
| `run` | `CommandPaletteItem` | 条目被运行 |
| `querychange` | `{ query, results }` | 查询变化，`results` 是排好序、已截断的条目 |

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `root` / `dialog` / `input` / `list` | `HTMLElement` | 浮层、对话框、输入框与结果列表 |
| `isOpen` / `query` | `boolean` / `string` | 是否打开 / 当前查询串 |
| `open(query?)` / `close()` / `toggle(query?)` | `(...) => this` | 打开（可预填查询）/ 关闭 / 切换 |
| `setQuery(query)` | `(query: string) => this` | 只换查询串，不改打开状态 |
| `setItems(items)` / `refresh()` | `(...) => this` | 换命令集合 / 重新现算并重排 |
| `getResults()` / `getActiveItem()` | `() => CommandPaletteItem[]` / `() => CommandPaletteItem \| null` | 当前结果 / 高亮条目 |
| `runActive()` | `() => this` | 运行当前高亮行 |
| `destroy()` | `() => void` | 移除浮层并清空监听 |

### 可访问性

浮层是 `role="dialog"[aria-modal="true"]`，输入框是 `role="combobox"` 并通过 `aria-activedescendant` 指向活动行，结果列表 `role="listbox"`、每行 `role="option"`。关闭后整个浮层从 DOM 移除。
