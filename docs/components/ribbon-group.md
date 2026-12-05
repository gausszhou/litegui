---
title: RibbonGroup
description: 功能区的一个组：标题、大/小按钮、堆叠、自定义控件与画廊
---

# RibbonGroup

功能区（ribbon）里的一个组：**标题 + 内容区**。内容区由若干「块」组成——大按钮、竖排小按钮、多行小按钮、分隔线、自定义控件与画廊；`collapsed` 时整组折成「标题 + 箭头」，点开在浮层里展开同一份内容。

## 基础用法

`new RibbonGroup({ title })` 建组，`addButton()` / `addStack()` / `addRow()` / `addContent()` 往里放内容，最后 `appendTo()` 挂到功能区的 body。

<ComponentDemo name="ribbon-group/basic" title="大按钮、堆叠与自定义控件" height="200px" />

## 画廊

`addGallery()` 加一个画廊：一个大按钮 + 网格弹层。`items` 配 `preview` 适合缩略图；`render()` 返回元素则完全接管弹层内容（表格尺寸选择器这类）。

<ComponentDemo name="ribbon-group/gallery" title="缩略图画廊与自定义弹层" height="200px" />

## 折叠

窗口变窄时把组折成「标题 + 箭头」：`setCollapsed()` 切形态，点标题打开浮层，浮层里放的是**同一个** `body`，所以按钮状态与输入值都不会丢。

<ComponentDemo name="ribbon-group/collapsed" title="折叠为溢出按钮并展开浮层" height="200px" />

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `title` | `string` | — | 组标题，同时作为 `aria-label` |
| `className` | `string` | — | 根节点附加类名（保留应用 BEM） |
| `bodyClassName` | `string` | — | 内容区附加类名，用来挂多行 / 宽度规则 |
| `collapsed` | `boolean` | `false` | 初始折叠 |
| `align` | `"top" \| "center"` | `"top"` | 组内内容的纵向对齐 |
| `more` | `boolean` | `false` | 右上角加一个「更多」箭头，点击派发 `more` |
| `container` | `HTMLElement` | `document.body` | 折叠浮层的挂载容器 |
| `onMore` | `(group: RibbonGroup) => void` | — | `more` 回调 |

### 按钮（RibbonButtonOptions）

| 选项 | 类型 | 说明 |
| --- | --- | --- |
| `label` / `title` | `string` | 文字与 tooltip |
| `icon` | `string` | 已注册图标名，或一段内联 SVG（应用自己的 `icon()` 输出可直接传） |
| `iconSize` | `number` | 默认 large 26 / small 16 / tiny 16 |
| `size` | `"large" \| "small" \| "tiny"` | 默认 `large` |
| `command` / `popup` | `string` | 写到 `data-command` / `data-popup`，方便事件委托 |
| `menu` | `boolean` | 显示下拉箭头 |
| `active` | `boolean` | 初始按下态，同时写 `.is-active` 与 `aria-pressed` |
| `disabled` / `swatch` / `className` | | 禁用 / 颜色小方块 / 附加类名 |
| `attrs` | `Record<string, string>` | 额外 HTML 属性，可与 `command` / `popup` 并存 |
| `onClick` | `(button: RibbonButton, event: MouseEvent) => void` | 点击回调 |

### 画廊（RibbonGalleryOptions）

| 选项 | 类型 | 说明 |
| --- | --- | --- |
| `label` | `string` | 触发按钮文字（必填） |
| `icon` / `size` / `title` / `iconSize` | | 触发按钮外观 |
| `items` | `RibbonGalleryItem[]` | `{ id, label?, preview?, active?, disabled?, title? }` |
| `columns` / `width` | `number` | 网格列数（默认 4）/ 弹层宽度 |
| `render` | `(gallery) => HTMLElement` | 完全自定义弹层内容 |
| `container` | `HTMLElement` | 弹层挂载容器 |
| `onSelect` | `(item, gallery) => void` | 选中回调 |

### Events

| 事件 | 载荷 | 说明 |
| --- | --- | --- |
| `collapse` | `{ group, collapsed }` | 折叠状态变化 |
| `more` | `{ group }` | 点了「更多」箭头 |

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `root` / `body` / `titleElement` | `HTMLElement` | 根节点 / 内容区 / 标题元素 |
| `addButton(options)` | `(options: RibbonButtonOptions) => RibbonButton` | 加一个大按钮 |
| `addStack(items)` / `addRow(items, { className })` | `(...) => this` | 竖排堆叠 / 横排一行（可混放现成元素） |
| `addContent(el, { className })` | `(el: HTMLElement) => HTMLElement` | 放入自定义控件 |
| `addSeparator()` | `() => this` | 分隔线 |
| `addGallery(options)` | `(options: RibbonGalleryOptions) => RibbonGallery` | 加一个画廊 |
| `setCollapsed(bool)` / `isCollapsed()` | `(...) => this` / `() => boolean` | 折叠 / 读取 |
| `toggleCollapsedPopover()` / `closeCollapsedPopover()` | `() => this` | 手动控制折叠浮层 |
| `appendTo(parent)` / `destroy()` | `(parent: HTMLElement) => this` / `() => void` | 挂载 / 清理 |

### 样式钩子

`.lg-ribbon-group`（`--collapsed` / `--open` / `--align-center`）、`__body`、`__title`、`__label`、`__stack`、`__row`、`__separator`、`__collapsed`、`__more`；按钮 `.lg-ribbon-button`（`--large` / `--small` / `--tiny` / `is-active` / `--with-swatch`）与 `__icon`、`__label`、`__caret`、`__swatch`。

> 组件只管**一个组**：标签栏（Home / Insert…）与「切 tab 换一组内容」仍由应用负责。
