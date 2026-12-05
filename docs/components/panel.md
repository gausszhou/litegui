---
title: Panel
description: 带标题与关闭按钮的面板
---

# Panel

面板是工具台里最基础的容器：标题栏、关闭按钮、内容区、页脚各就各位，内容可以是任意组件。

## 基础用法

`new Panel({ title, close })`：不给 `title` 也不开 `close` 时，标题栏会隐藏。

<ComponentDemo name="panel/basic" title="标题与关闭按钮" height="220px" />

## 关闭与事件

`close()` 会把面板从 DOM 移除并派发 `closed`（载荷是面板实例）；要复用同一个面板请用 `hide()`。

<ComponentDemo name="panel/closed" title="监听 closed 并重建" height="280px" />

## 方法

`setTitle()` / `add()` / `clear()` / `show()` / `hide()` 都是链式友好的同步方法。

<ComponentDemo name="panel/methods" title="常用方法" height="280px" />

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `id` | `string` | — | 根元素 id |
| `className` | `string` | — | 追加到根元素上的 class |
| `title` | `string` | — | 标题栏文字；未设置且未开启 `close` 时标题栏隐藏 |
| `content` | `string` | — | 内容 HTML（按可信内容处理） |
| `close` | `boolean` | `false` | 显示关闭按钮 |
| `width` / `height` | `number \| string` | — | 尺寸，数字按 px；不传则由父容器决定 |
| `position` | `[number \| string, number \| string]` | — | 绝对定位的 `[left, top]` |
| `scroll` | `boolean` | `false` | 内容区超出时滚动 |

### Events

| 事件 | 载荷 | 说明 |
| --- | --- | --- |
| `closed` | `Panel` | `close()` 移除面板后派发 |

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `root` | `HTMLElement` | 根节点（`.lg-panel`） |
| `header` / `titleElement` | `HTMLElement` | 标题栏与标题节点 |
| `content` | `HTMLElement` | 内容区，`add()` 的挂载点 |
| `footer` | `HTMLElement` | 页脚，需要时直接往里塞节点 |
| `add(component)` | `(component: LiteComponent) => void` | 把组件追加到内容区 |
| `setTitle(title)` | `(title: string) => this` | 修改标题 |
| `show()` / `hide()` | `() => this` | 显示 / 隐藏 |
| `close()` | `() => this` | 从 DOM 移除并派发 `closed` |
| `clear()` | `() => this` | 清空内容区 |

### 样式钩子

BEM：`.lg-panel`、`.lg-panel__header`、`.lg-panel__title`、`.lg-panel__close`、`.lg-panel__content`、`.lg-panel__footer`。
