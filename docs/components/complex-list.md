---
title: ComplexList
description: 带标题、勾选与删除的列表
---

# ComplexList

「图层 / 资源列表」式的富列表：可以加分组标题、自定义行，条目支持启用开关、删除与选中。

## 基础用法

`addTitle()` 加分组长，`addItem(item, text, enabled, removable)` 加条目；选中状态与回调由 `onItemSelected` 维护。

<ComponentDemo name="complex-list/basic" title="三个图层条目" height="270px" />

## 分组与自定义行

`addHTML(html, onClick)` 可以放进任意标记（按钮、说明文字），适合做快捷操作区；`clear()` 清空整个列表。

<ComponentDemo name="complex-list/groups" title="标题 + 自定义行" height="230px" />

## 动态增删

条目可以运行时追加；`onItemRemoved` 只负责通知，是否从 DOM 移除、是否同步业务数据由使用方决定。

<ComponentDemo name="complex-list/dynamic" title="addItem / onItemRemoved / clear" height="240px" />

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `item_code` | `string` | 内置条目模板 | 单个条目的 HTML 模板 |
| `height` | `number \| string` | — | 列表高度；数字按 px，负数表示 `calc(100% - n px)` |

默认条目模板为：

```html
<div class='lg-complex-list__item'>
  <span class='lg-complex-list__tick'><span>Tick</span></span>
  <span class='lg-complex-list__item-title'></span>
  <button class='lg-complex-list__trash'>Close</button>
</div>
```

自定义 `item_code` 时这三个 class 是「接口」：`.lg-complex-list__item-title` 用来填 `text`（`addItem` 只认它），`.lg-complex-list__tick` 绑定启用开关，`.lg-complex-list__trash` 绑定删除回调；缺哪个，对应功能就不生效。

### 回调

回调是在实例上赋值的属性，不是事件；ComplexList 不继承 `EventMitter`。

| 回调 | 载荷 | 说明 |
| --- | --- | --- |
| `onItemSelected` | `(item, elem)` | 条目被按下（`mousedown`）时触发，并把 `lg-is-selected` 加到该条目元素上 |
| `onItemToggled` | `(item, elem, enabled)` | 点击 `.lg-complex-list__tick` 时触发，条目会切换 `lg-is-enabled` |
| `onItemRemoved` | `(item, elem)` | 点击 `.lg-complex-list__trash` 时触发，**不会**自动删除条目 |

> `onItemToggled` 的第三个参数目前恒为 `false`（源码检查的是 `enabled` class，而实际切换的是 `lg-is-enabled`）；需要真实状态请读 `elem.classList.contains("lg-is-enabled")`，或调 `elem.toggleEnabled()` 自己维护。
>
> `setSelected(true)` 用 `.lg-complex-list__item.lg-is-selected` 清理旧选中，而 class 实际加在外层条目元素上，所以连续点击多个条目会同时留下多个 `lg-is-selected`；需要单选时自己记上一个 `elem` 并手动 `setSelected(false)`。

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `root` | `HTMLElement` | 根元素（`.lg-complex-list`） |
| `addTitle(text)` | `(text: string) => HTMLElement` | 追加分组标题，返回标题节点 |
| `addItem(item, text?, enabled?, removable?)` | `(item, text?, enabled?: boolean, removable?: boolean) => HTMLElement` | 追加条目；`item` 任意对象，`text` 省略时回退到 `item.content` / `item.name`，`removable` 为假时隐藏删除按钮 |
| `addHTML(html, onClick?)` | `(html: string, onClick?: (e: MouseEvent) => void) => HTMLElement` | 追加自定义 HTML 行（`mousedown` 回调） |
| `getSelected()` | `() => any` | 当前选中条目对应的 `item` 对象 |
| `clear()` | `() => void` | 清空列表（含标题与自定义行） |

`addItem` 返回的条目元素上还有几个便捷方法：

| 方法 | 说明 |
| --- | --- |
| `setContent(value, isHTML?)` | 改写条目标题（默认 `textContent`，`isHTML` 为真时写 `innerHTML`） |
| `setSelected(value)` | 选中 / 取消选中（会清掉同列表内的其它选中态） |
| `toggleEnabled()` | 切换 `lg-is-enabled` |
| `show()` / `hide()` | 显示 / 隐藏该条目 |

### 可访问性

条目本身是 `<span>`，未内置 `role`、`tabindex` 与键盘事件；需要键盘可达时由使用方在条目模板里补 `role="option"` / `tabindex="0"` 并自行处理按键。

### 样式钩子

`.lg-complex-list`、`__title`、`__item`、`__item-title`、`__tick`、`__trash`、`__text`；
状态 class：`lg-is-enabled`（启用开关）、`lg-is-selected`（选中）。

> 选中 class 加在 `addItem()` 返回的条目元素（外层 `<span>`）上，而 `item_code` 里的 `.lg-complex-list__item` 是它的子元素；
> 内置的 `.lg-complex-list__item.lg-is-selected` 样式因此需要额外在自己模板里同步，或直接写 `.lg-complex-list > span.lg-is-selected` 的样式。

> 属于 experimental API。
