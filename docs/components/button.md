---
title: Button
description: 按钮
---

# Button

常用的操作按钮。支持 `default` / `small` / `mini` 三种尺寸，点击时先执行 `callback`，再派发 `click` 事件。

## 基础用法

用 `new Button(label)` 创建，把 `root` 挂到目标容器；`label` 支持 HTML 字符串。

<ComponentDemo name="button/basic" title="基础用法" height="120px" />

## 尺寸

`size` 决定按钮尺寸，默认 `default`。

<ComponentDemo name="button/size" title="三种尺寸" height="140px" />

## 事件

点击时会**先**执行 `callback`（`this` 指向按钮实例），**再** `emit("click", this)`；
`button.click()` 可以程序化触发同一套逻辑。

<ComponentDemo name="button/events" title="callback 与 click 事件" height="200px" />

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `size` | `"default" \| "small" \| "mini"` | `"default"` | 按钮尺寸 |
| `callback` | `(button: Button) => void` | — | 点击回调，`this` 指向按钮实例 |

### Events

| 事件 | 载荷 | 说明 |
| --- | --- | --- |
| `click` | `Button` | 点击后派发（在 `callback` 之后） |

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `root` | `HTMLDivElement` | 根元素 |
| `content` | `HTMLButtonElement` | 内部原生按钮 |
| `click()` | `() => this` | 触发点击逻辑并派发 `click` 事件 |

### 可访问性

内部使用原生 `<button>`，支持键盘 `Enter` / `Space` 与浏览器默认焦点样式。
