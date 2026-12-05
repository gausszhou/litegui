---
title: Toast
description: 轻量消息条
---

# Toast

轻量消息条：语气（info / success / warning / danger）、自动消失、同 id 去重、最多可见条数。
只有行为与 BEM 结构，颜色/圆角由 `.lg-toast*` 覆写。

## 基础用法

`toast(message, options)` 使用默认单例宿主，挂到应用根容器上。

<ComponentDemo name="toast/basic" title="四种语气" height="150px" />

## 自动消失时长

`duration` 是毫秒数，`0` 表示常驻（只靠关闭按钮或 `dismiss` 收起）。

<ComponentDemo name="toast/duration" title="时长与常驻" height="150px" />

## 同 id 复用

相同 `id` 的 toast 会**复用同一条**：更新文本、重置计时，而不是叠出多条。

<ComponentDemo name="toast/id" title="进度类提示" height="150px" />

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `tone` | `"info" \| "success" \| "warning" \| "danger"` | `"info"` | 语气 |
| `duration` | `number` | `2400` | 自动消失毫秒数，`0` 表示常驻 |
| `id` | `string` | 自增 | 相同 id 复用同一条并重置计时 |
| `closeLabel` | `string` | — | 提供后显示关闭按钮 |
| `className` | `string` | — | 附加 class |

`ToastHost` 选项：`placement`（`"top"` / `"bottom"`）、`max`、`duration`、`container`。

### 函数

| 名称 | 说明 |
| --- | --- |
| `toast(message, options)` | 用默认宿主显示一条，返回 `{ id, element, dismiss }` |
| `dismissToast(id \| handle)` | 关闭指定条 |
| `dismissAllToasts()` | 关闭全部 |
| `getToastHost()` | 取默认单例宿主 |
| `configureToast(options)` | 重建默认宿主（会先清空旧的） |

### ToastHost 实例

| 名称 | 说明 |
| --- | --- |
| `show(message, options)` | 显示并返回 `ToastHandle` |
| `dismiss(id \| handle)` | 关闭指定条 |
| `dismissAll()` | 关闭全部 |
| `root` | 宿主元素 |

### Events

| 事件 | 载荷 | 说明 |
| --- | --- | --- |
| `show` | `{ id, message }` | 新条出现 / 复用更新 |
| `dismiss` | `{ id }` | 某条关闭 |

### 样式钩子

BEM：`.lg-toast-host`、`.lg-toast`、`.lg-toast--{tone}`、`.lg-toast__message`、`.lg-toast__close`。
