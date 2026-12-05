---
title: List
description: 列表
---

# List

List 渲染一组可选中的条目，带 `listbox` / `option` 语义。

## 基础用法

条目可以是字符串，也可以是对象。

<ComponentDemo name="list/basic" title="基础列表" height="180px" />

## 选中

点击条目会切换选中态并调用 `callback`，参数是那个 `<li>`。

<ComponentDemo name="list/selection" title="点击选中" height="200px" />

## 对象条目

对象条目可以带自己的 `id`；显示值与 `data-value` 取 `value ?? label`。

<ComponentDemo name="list/rich" title="对象条目" height="180px" />

## API

### Attributes

| 选项 | 类型 | 说明 |
| --- | --- | --- |
| `id` | `string` | 根 `<ul>` 的 id（构造第一个参数） |
| `items` | `Array<string \| ListItem>` | 条目（构造第二个参数） |
| `callback` | `(element: HTMLLIElement) => void` | 选中回调 |
| `parent` | `HTMLElement \| { root: HTMLElement }` | 构造时自动挂载 |

```ts
interface ListItem {
  id?: string;
  value?: string;
  label?: string;
  checked?: boolean;
}
```

### Instance

| 方法 | 说明 |
| --- | --- |
| `getSelectedItem()` | 当前选中的 `<li>` |
| `getSelectedValue()` | 当前选中值 |
| `setSelectedItem(value)` | 按值选中 |
| `clear()` | 清空列表 |
