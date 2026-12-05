---
title: Icons
description: 共享 SVG 图标注册表
---

# Icons

内置 53 个 24×24、1.6px 描边的 `currentColor` 图标，支持按名称覆盖注册。输出为 SVG 字符串（`icon()`）或 `<svg>` 元素（`createIcon()`），不引入图标字体。

## 基础用法

`icon(name, options)` 返回 SVG 字符串，赋给 `innerHTML` 即可；颜色跟随所在元素的 `color`。

<ComponentDemo name="icons/basic" title="基础图标网格" height="230px" />

## 注册与覆盖

`registerIcons({ name: markup })` 注册或覆盖同名图标，`unregisterIcon(name)` 移除，`hasIcon` / `listIcons` 用来查询。

<ComponentDemo name="icons/register" title="注册自定义图标" height="170px" />

## 尺寸与属性

`size` 数字按 px、`strokeWidth` 改描边、`title` 补无障碍信息；`createIcon()` 直接返回 `<svg>` 元素，未知图标退化为占位。

<ComponentDemo name="icons/options" title="尺寸、描边与占位" height="270px" />

## API

### 函数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `icon(name, options?)` | `(name: string, options?: IconOptions) => string` | 返回 SVG 字符串（`iconMarkup` 的别名）；未注册的图标返回 `""` |
| `iconMarkup(name, options?)` | 同上 | `icon` 的完整名 |
| `createIcon(name, options?)` | `(name: string, options?: IconOptions) => SVGSVGElement` | 返回可 `appendChild` 的 `<svg>`；未知图标返回带 `.lg-icon--missing` 的空 svg |
| `registerIcons(icons)` | `(icons: Record<string, string>) => void` | 注册 / 覆盖图标，值是 `<svg>` 内部的路径标记 |
| `unregisterIcon(name)` | `(name: string) => boolean` | 移除图标，返回是否存在 |
| `hasIcon(name)` | `(name: string) => boolean` | 是否已注册 |
| `listIcons()` | `() => string[]` | 已注册图标名（升序） |
| `baseIcons` | `Record<string, string>` | 内置图标表（不含运行时注册的） |

### IconOptions

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `size` | `number \| string` | `16` | 边长，数字按 px |
| `className` | `string` | — | 追加到 `<svg>` 的 class（会与 `lg-icon` 合并） |
| `title` | `string` | — | 提供时设置 `role="img"`、`aria-label` 并写入 `<title>` |
| `strokeWidth` | `number` | `1.6` | 描边宽度 |
| `viewBox` | `string` | `"0 0 24 24"` | 视口；自定义图标坐标不同时才需要改 |

### 可访问性

未提供 `title` 时 SVG 带 `aria-hidden="true"`（纯装饰）；提供 `title` 时改为 `role="img"` + `aria-label` + `<title>`。
图标本身不带文字，交互按钮请把可读文案放在按钮的 `aria-label` 上。

### 样式钩子

`.lg-icon`、`.lg-icon--missing`（未知图标的占位 svg）。

> 图标标记按可信内容处理（走 `innerHTML`）；来自用户的 SVG 需要先清洗。
