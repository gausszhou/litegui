---
title: Checkbox
description: 复选框
---

# Checkbox

复选框，支持键盘操作与 `aria-checked` 同步。

## 基础用法

用 `new Checkbox(initialValue, options)` 创建，`root` 是 `span[role=checkbox]`。

<ComponentDemo name="checkbox/basic" title="基础用法" height="110px" />

## 尺寸

`size` 只影响勾选框本体，默认 `default`。

<ComponentDemo name="checkbox/size" title="三种尺寸" height="150px" />

## 受控更新

`setValue(value)` 会同步 DOM、`data-value`、`aria-checked` 并触发 `onChange`；适合「全选 / 全不选」这类批量操作。

<ComponentDemo name="checkbox/state" title="程序化设置值" height="170px" />

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `size` | `"default" \| "small" \| "mini"` | `"default"` | 尺寸 |
| `onChange` | `(value: boolean, oldValue: boolean) => void` | — | 值变化回调 |

> 第二个参数也可以直接传函数，等价于 `{ onChange }`。

### Events

组件没有事件总线，值变化通过 `onChange` 回调通知。

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `root` | `HTMLSpanElement` | 根元素（`role="checkbox"`、`tabindex="0"`） |
| `value` | `boolean` | 当前值 |
| `getValue()` | `() => boolean` | 读取当前值 |
| `setValue(value)` | `(value: boolean) => boolean` | 设置值并同步 DOM / ARIA，未变化返回 `false` |

### 可访问性

`role="checkbox"`、`aria-checked` 与 `data-value` 会同步更新；`Space` / `Enter` 可切换。
