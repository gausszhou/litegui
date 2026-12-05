---
title: Container
description: 应用根容器
---

# Container

`Container` 把「一套主题 + 页面级排版」收进自己的子树，让同一页面上可以并存多个互不干扰的 LiteGUI 应用。

## 基础用法

`new Container()` 只创建 `.lg-container`（内含一个懒显示的 `.lg-modal-backdrop`），不设尺寸也不裁剪：
宽高、`overflow` 都由外部布局决定，内容用 `append()` 放进去。

<ComponentDemo name="container/basic" title="同页的深色与浅色容器" height="220px" />

容器自带字体、字号、行高、前景/背景色、`box-sizing`、`user-select` 与滚动条，不再依赖 `<body>`；
主题值定义在容器上，组件只读 token，因此容器可以任意嵌套，内层以最近的锚点为准。

## 主题

`setTheme()` 写 `data-lg-theme`：`dark` / `light` 强制该子树，`null` 表示继承页面主题。
`getTheme()` 只返回显式设置的值，不反映继承结果。

<ComponentDemo name="container/theme" title="切换主题" height="240px" />

| `data-lg-theme` | 行为 |
| --- | --- |
| 未设置 | 继承页面主题（页面也没有时按 Blender Dark 渲染） |
| `dark` | 容器子树强制 Blender Dark |
| `light` | 容器子树强制 Blender Light |

## 激活为全局根

`new Container()` **不会**改动任何全局状态：文档站同页多个 demo 各自持有容器，谁都不该悄悄抢走 `getRoot()`。

需要让浮层（Dialog、Menu 等）默认挂进容器时，显式调用 `activate()`；它返回撤销函数，幂等。

<ComponentDemo name="container/activate" title="activate() 后 Dialog 挂进容器" height="300px" />

`dispose()` 等价于「撤销登记并从 DOM 移除」。容器自己的 `.lg-modal-backdrop` 只供容器内的模态浮层使用，
不会和页面级遮罩混用。

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `theme` | `"dark" \| "light" \| null` | `null` | 显式主题，写入 `data-lg-theme`；`null` 继承页面 |
| `parent` | `HTMLElement \| string` | — | 挂载父元素，传了就自动 append |
| `className` | `string` | — | 追加到 `.lg-container` 上的 class |

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `root` | `HTMLDivElement` | 容器根节点（`.lg-container`） |
| `backdrop` | `HTMLDivElement` | 容器内的模态遮罩（`.lg-modal-backdrop`） |
| `active` | `boolean` | 当前是否已登记为全局根 |
| `append(...nodes)` | `(...nodes: (Node \| string)[]) => this` | 添加内容，始终插在遮罩之前 |
| `mountInto(parent)` | `(parent: HTMLElement \| string) => this` | 挂到指定父元素 |
| `setTheme(theme)` | `(theme: ContainerTheme) => this` | 写入 / 清除 `data-lg-theme` |
| `getTheme()` | `() => ContainerTheme` | 读取显式主题 |
| `activate()` | `() => () => void` | 登记为全局根，返回撤销函数；幂等 |
| `dispose()` | `() => void` | 撤销登记并从 DOM 移除 |

### 样式钩子

`.lg-container`、`.lg-container[data-lg-theme="dark"|"light"]`、`.lg-container[data-lg-state]`
（`split-resize-x` / `split-resize-y` / `number-drag`）、`.lg-modal-backdrop`。
