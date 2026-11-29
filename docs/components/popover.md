---
title: Popover
description: 锚定浮层
---

# Popover

锚定浮层基础件：定位（碰撞翻转 + 视口夹取）、点击外部关闭、Esc 关闭、滚动/缩放跟随。
不提供视觉与内容，内容由 `content` 或 `contentElement` 填充。

<ComponentDemo name="popover/basic" title="锚定到按钮" height="150px" />

<<< @/demos/popover/basic.vue

## 用法

```ts
const popover = new Popover({
  anchor: button,
  placement: "bottom-start",
  width: 220,
  closeOnOutside: true
});
popover.contentElement.appendChild(panel);
popover.open();
popover.on("close", reason => console.log(reason)); // escape / outside / manual
```

## Options

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `anchor` | `HTMLElement \| { x, y }` | — | 锚点元素或屏幕坐标 |
| `content` | `string \| HTMLElement` | — | 内容 |
| `placement` | `auto` / `bottom[-start/end]` / `top[-start/end]` / `right[-start]` / `left[-start]` | `auto` | 相对锚点的方向 |
| `offset` | `number` | `4` | 与锚点间距 |
| `width` / `minWidth` | `number \| string` | — | 尺寸 |
| `closeOnOutside` / `closeOnEscape` | `boolean` | `true` | 关闭策略 |
| `container` | `HTMLElement` | `document.body` | 挂载容器 |
| `role` / `ariaLabel` | `string` | — | 无障碍属性 |

## 方法

| 名称 | 说明 |
| --- | --- |
| `open(anchor?)` / `close(reason?)` / `toggle(anchor?)` | 开关 |
| `setContent(content)` / `setAnchor(anchor)` | 更新内容 / 锚点 |
| `reposition()` | 内容尺寸变化后重新定位 |
| `isOpen` | 是否打开 |

事件：`open`、`close(reason)`。BEM：`.lg-popover`、`.lg-popover__content`。
