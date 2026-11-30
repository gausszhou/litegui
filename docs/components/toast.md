---
title: Toast
description: 轻量消息条
---

# Toast

轻量消息条：语气（info / success / warning / danger）、自动消失、同 id 去重、最多可见条数。
只有行为与 BEM 结构，颜色/圆角由 `.lg-toast*` 覆写。

<ComponentDemo name="toast/basic" title="四种语气" height="140px" />

<<< @/demos/toast/basic.vue

## 用法

```ts
import { toast, configureToast } from "@gausszhou/litegui-components/toast";

configureToast({ placement: "top", max: 3, duration: 2400 });
toast("工程已保存", { tone: "success" });
toast("导出失败", { tone: "danger", closeLabel: "关闭" });
```

需要独立挂载时使用 `ToastHost`：

```ts
const host = new ToastHost({ container: appRoot });
host.show("已复制", { tone: "success", duration: 1500 });
host.dismissAll();
```

## Options

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `tone` | `"info" \| "success" \| "warning" \| "danger"` | `"info"` | 语气 |
| `duration` | `number` | `2400` | 自动消失毫秒数，`0` 表示常驻 |
| `id` | `string` | 自增 | 相同 id 复用同一条并重置计时 |
| `closeLabel` | `string` | — | 提供后显示关闭按钮 |
| `className` | `string` | — | 附加 class |

`ToastHost` 选项：`placement`（`"top"` / `"bottom"`）、`max`、`duration`、`container`。

## 方法

| 名称 | 说明 |
| --- | --- |
| `show(message, options)` | 显示并返回 `{ id, element, dismiss }` |
| `dismiss(id \| handle)` | 关闭指定条 |
| `dismissAll()` | 关闭全部 |
| `getToastHost()` / `configureToast(options)` | 默认单例的读取 / 替换 |

事件：`show`、`dismiss`。BEM：`.lg-toast-host`、`.lg-toast--{tone}`、`.lg-toast__message`、`.lg-toast__close`。
