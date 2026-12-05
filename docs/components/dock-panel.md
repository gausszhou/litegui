---
title: DockPanel
description: 停靠面板：标签栏 + 内容区 + 可拖拽尺寸 + 折叠
---

# DockPanel

停靠面板：一条标签栏（可带图标）+ 内容区，外加可选的拖拽分隔条与折叠按钮。用于编辑器的右侧属性面板、底部编辑器这类停靠区；应用只负责「某个标签渲染什么」。

## 基础用法

`side: "right"` 时 `size` 是宽度，分隔条在左侧；`renderTab` 在切到没有缓存的标签时调用，结果由组件缓存。

<ComponentDemo name="dock-panel/basic" title="标签切换、拖拽尺寸与折叠" height="320px" />

## 底部停靠

`side: "bottom"` 换成底部面板：`size` 变成高度，分隔条在顶部、拖拽方向转为纵向，`minSize` / `maxSize` 收窄可拖范围。

<ComponentDemo name="dock-panel/bottom" title="底部面板与高度拖拽" height="320px" />

## 动态标签

`addTab()` 追加标签并切过去，`setTabContent()` 替换某个标签的内容，`setActiveTab()` 切回指定标签；每次变化都会派发 `tabchange`。

<ComponentDemo name="dock-panel/tabs" title="addTab / setActiveTab / setTabContent" height="320px" />

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `side` | `"left" \| "right" \| "bottom"` | `"right"` | 停靠边，决定分隔条位置与拖拽方向 |
| `tabs` | `DockPanelTab[]` | `[]` | 标签，`{ id, label, icon?, className?, attrs? }` |
| `activeTab` | `string` | 第一个标签 | 初始标签 |
| `size` | `number` | — | 初始尺寸：`bottom` 是高度，左右是宽度；不传则由父布局决定 |
| `minSize` / `maxSize` | `number` | `120` / `900` | 拖拽范围 |
| `resizable` | `boolean` | `true` | 是否显示分隔条 |
| `collapsible` | `boolean` | `true` | 是否显示折叠按钮 |
| `collapsed` | `boolean` | `false` | 初始折叠 |
| `collapsedSize` | `number` | `30` | 折叠后保留的厚度 |
| `className` | `string` | — | 根节点附加类名 |
| `renderTab` | `(id: string) => string \| HTMLElement` | — | 按需渲染标签内容，结果缓存 |
| `onTabChange` / `onResize` / `onCollapse` | `(...) => void` | — | 与同名事件对应的回调写法 |

### Events

| 事件 | 载荷 | 说明 |
| --- | --- | --- |
| `tabchange` | `{ id, dock }` | 当前标签变化（含首次激活） |
| `resize` | `{ size, dock }` | 拖动分隔条时连续触发 |
| `collapse` | `{ collapsed, dock }` | 折叠状态变化 |

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `root` / `inner` / `header` / `tabsBar` / `body` | `HTMLElement` | 根节点、内容容器、标题栏、标签栏、内容区 |
| `extra` | `HTMLElement` | 标题栏右侧槽位，放提示文字或小控件 |
| `splitter` | `HTMLElement \| null` | 分隔条（`resizable: false` 时为 `null`） |
| `setTabs(tabs, activeTab?)` / `addTab(tab, content?)` | `(...) => this` | 重建标签栏 / 追加标签并切过去 |
| `setActiveTab(id)` / `getActiveTab()` | `(id: string) => this` / `() => string \| null` | 切换 / 读取当前标签 |
| `setContent(content)` / `setTabContent(id, content)` | `(content: string \| HTMLElement) => this` | 设置当前标签内容 / 指定标签内容 |
| `setSize(px)` / `getSize()` / `resetSize()` | `(px: number) => this` | 尺寸，双击分隔条也会 `resetSize()` |
| `setCollapsed(bool)` / `isCollapsed()` / `toggleCollapsed()` | `(...) => this` / `() => boolean` | 折叠 |
| `appendTo(parent)` / `destroy()` | `(parent: HTMLElement) => this` / `() => void` | 挂载 / 销毁（清空内容缓存与监听） |

### 样式钩子

`.lg-dock-panel`（`--left` / `--right` / `--bottom` / `--collapsed` / `--resizing`）、`__splitter`、`__header`、`__tabs`、`__tab`（`is-active`）、`__extra`、`__collapse`、`__body`。

可覆盖的变量：`--lg-dock-bg`、`--lg-dock-header-bg`、`--lg-dock-border`、`--lg-dock-hover`、`--lg-dock-splitter`、`--lg-dock-header-height`。

### 注意

- 内容既可以是字符串（走 `innerHTML`，方便应用返回多根节点）也可以是元素；每个标签的内容都会缓存，来回切换不重新渲染。
- 尺寸是组件写给自己的（`style.width` / `style.height`），父容器请给 `flex: 0 0 auto` 或放进 grid 的固定轨道。
