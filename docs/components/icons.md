---
title: Icons
description: 共享 SVG 图标注册表
---

# Icons

内置约 50 个 24×24、1.6px 描边的 `currentColor` 图标，支持按名称覆盖注册。
输出为 SVG 字符串（`icon()`）或 `<svg>` 元素（`createIcon()`），不引入任何图标字体。

<ComponentDemo name="icons/basic" title="基础图标网格" height="230px" />

<<< @/demos/icons/basic.vue

## 用法

```ts
import { icon, createIcon, registerIcons } from "@gausszhou/litegui-components/icons";

registerIcons({ cube: '<path d="M12 2l9 5v10l-9 5-9-5V7z"/>' });

button.innerHTML = icon("cube", { size: 18, title: "立方体" });
host.appendChild(createIcon("plus", { size: 14 }));
```

## API

| 名称 | 说明 |
| --- | --- |
| `icon(name, options)` / `iconMarkup` | 返回 SVG 字符串；未知图标返回 `""` |
| `createIcon(name, options)` | 返回 `<svg>` 元素；未知图标返回 `lg-icon--missing` 占位 |
| `registerIcons(map)` / `unregisterIcon(name)` | 注册 / 移除 |
| `hasIcon(name)` / `listIcons()` / `baseIcons` | 查询 |

`IconOptions`：`size`、`className`、`title`（设置 `role="img"` 与 `<title>`）、`strokeWidth`、`viewBox`。

> 图标标记按可信内容处理（`innerHTML`）；来自用户的 SVG 需要先清洗。
> BEM：`.lg-icon`、`.lg-icon--missing`。
