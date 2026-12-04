---
title: Container
description: 应用根容器：主题作用域、排版基线与浮层宿主
---

# Container

`Container` 是应用的包装容器：它把「一套主题 + 一套页面级样式」限制在自己的子树里，
让同一个页面上可以并存多个互不干扰的 LiteGUI 应用（例如文档站里并排演示深色与浅色）。

在它之前，字号、行高、背景、滚动条和浅色主题覆盖都写在 `body` / `:root` 上，
组件只要离开那个「被 init 过的页面」就会失真；同页也不想放两个应用。

## 两个容器，同页并存

<ComponentDemo name="container/basic" title="同一页面上的深色与浅色容器" height="300px" />

<<< @/demos/container/basic.vue

容器自带排版基线（13px / 18.85px）、前景色与背景色、`box-sizing`、`user-select` 与滚动条，
这些都不再依赖 `<body>`。

## 主题

| `data-lg-theme` | 行为 |
| --- | --- |
| 未设置 | 继承页面主题（页面也没有时按 Blender Dark 渲染） |
| `dark` | 容器子树强制 Blender Dark |
| `light` | 容器子树强制 Blender Light |

主题值定义在容器上，组件只读取 token，因此容器可以任意嵌套：内层容器以最近的锚点为准。
`Container` 的 `theme` 选项只是写这个属性的语法糖，不传则继承。

## 激活为全局根

`new Container()` **不会**修改任何全局状态，这是刻意的：文档站同页多个 demo 各自持有容器，
谁都不该悄悄抢走 `getRoot()`。

需要让浮层（Dialog、Menu、Toast 等）挂进容器时，显式调用 `activate()`：

<ComponentDemo name="container/activate" title="activate() 之后，Dialog 被限制在容器内" height="340px" />

<<< @/demos/container/activate.vue

`activate()` 返回撤销函数：调用后容器不再接管全局根，之前的状态原样恢复。
容器自己持有一个懒显示的 `.lg-modal-backdrop` 作为模态遮罩，不会和页面级遮罩混用。

## Options

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `theme` | `"dark" \| "light" \| null` | `null` | 显式主题，写入 `data-lg-theme` |
| `parent` | `HTMLElement \| string` | — | 挂载父元素；传了就自动 append |
| `className` | `string` | — | 追加到 `.lg-container` 上的自定义 class |

## 实例成员

| 成员 | 签名 | 说明 |
| --- | --- | --- |
| `root` | `HTMLDivElement` | 容器根节点（`.lg-container`） |
| `backdrop` | `HTMLDivElement` | 容器内的模态遮罩（`.lg-modal-backdrop`） |
| `append` | `(...nodes: (Node \| string)[]) => this` | 添加内容；始终插在遮罩之前 |
| `mountInto` | `(parent: HTMLElement \| string) => this` | 挂到指定父元素 |
| `setTheme` | `(theme: "dark" \| "light" \| null) => this` | 切换主题 |
| `getTheme` | `() => "dark" \| "light" \| null` | 读取显式主题 |
| `activate` | `() => () => void` | 登记为全局根，返回撤销函数；幂等 |
| `dispose` | `() => void` | 撤销登记并从 DOM 移除 |
| `active` | `boolean` | 当前是否已登记为全局根 |

## 布局

容器本身不设尺寸、不裁剪、不生成内部包裹层：宽高由调用方（应用布局或 demo 宿主）决定，
需要滚动就在容器上写 `overflow`。这样它既可以是整页应用根，也可以是页面里的一个演示窗口。

## 与 legacy `.lg-app` 的关系

`LiteGUI.init()` 创建的 `.lg-app` / `.lg-app__wrap` / `.lg-app__main` 保持原样，属于 legacy API：
仍然按页面的 `body` 与 `:root` 工作，不做容器化改造。新应用直接用 `Container`；
迁移时把 `.lg-app__wrap` 的固定尺寸与 `.lg-app__main` 的布局交给自己的外层即可。
