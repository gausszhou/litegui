---
title: Popover
description: 锚定浮层
---

# Popover

`Popover` 是锚定浮层的基础件：负责定位、外点关闭、Esc 关闭、滚动缩放跟随，不管内容与视觉。

## 基础用法

传入 `anchor`（元素或 `{ x, y }` 坐标）和内容，`open()` / `toggle()` 打开；内容由 `content` 选项或
`contentElement` 填充。

<ComponentDemo name="popover/basic" title="锚定到按钮" height="140px" />

定位在 `position: fixed` 下按视口坐标计算，并夹取到距视口边缘 8px 以内，所以靠近页面边缘也不会被截断。

## 定位

`placement` 支持 `auto`、`bottom[-start/end]`、`top[-start/end]`、`right[-start]`、`left[-start]`；
`auto` 在下方空间不足时翻到上方。

<ComponentDemo name="popover/placement" title="四种 placement" height="160px" />

`offset` 是与锚点的间距（默认 4px）；内容尺寸变化后调用 `reposition()` 重新定位。

## 关闭策略

`closeOnOutside` / `closeOnEscape` 控制两种关闭方式，`close` 事件的载荷是原因：`outside` / `escape` / `manual`。

<ComponentDemo name="popover/dismiss" title="外点与 Esc" height="200px" />

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `id` / `className` | `string` | — | 根元素 id / 追加 class |
| `anchor` | `HTMLElement \| { x, y }` | — | 锚点元素或视口坐标 |
| `content` | `string \| HTMLElement` | — | 内容，字符串按 HTML 处理 |
| `placement` | `PopoverPlacement` | `"auto"` | 相对锚点的方向 |
| `offset` | `number` | `4` | 与锚点的间距（px） |
| `width` / `minWidth` | `number \| string` | `minWidth: 120` | 尺寸，数字按 px |
| `closeOnOutside` / `closeOnEscape` | `boolean` | `true` | 关闭策略 |
| `container` | `HTMLElement` | `document.body` | 挂载容器 |
| `role` / `ariaLabel` | `string` | — | 无障碍属性 |
| `onOpen` / `onClose` | `() => void` | — | 开 / 关回调 |

### Events

| 事件 | 载荷 | 说明 |
| --- | --- | --- |
| `open` | `Popover` | 打开后派发 |
| `close` | `string` | 关闭后派发，载荷为原因：`outside` / `escape` / `manual` |

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `root` | `HTMLElement` | 浮层根节点（`.lg-popover`） |
| `contentElement` | `HTMLElement` | 内容容器（`.lg-popover__content`） |
| `placement` | `PopoverPlacement` | 当前请求的方向 |
| `isOpen` | `boolean` | 是否打开 |
| `open(anchor?)` / `close(reason?)` / `toggle(anchor?)` | — | 开关；`open` 可顺带替换锚点 |
| `setContent(content)` / `setAnchor(anchor)` | — | 更新内容 / 锚点 |
| `reposition()` | `() => this` | 重新计算位置 |

### 可访问性

传入 `role` / `ariaLabel` 后会写到浮层根节点上；外点关闭用 `pointerdown` 捕获阶段监听，不会阻止其他交互。
