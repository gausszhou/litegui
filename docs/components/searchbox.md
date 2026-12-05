---
title: SearchBox
description: 搜索输入框
---

# SearchBox

带 `role="search"` 语义的搜索输入框，值在原生 `change`（按 Enter 或失焦）时通过 `callback` 提交。

## 基础用法

`new SearchBox(initialValue, { placeholder, callback })` 创建后把 `root` 挂到容器；`callback` 只收到提交后的值。

<ComponentDemo name="searchbox/basic" title="基础用法" height="120px" />

## 程序化设值

`setValue(value)` 写入输入框后会派发原生 `change`，因此 `callback` 会再触发一次；`getValue()` 直接读输入框当前值。

<ComponentDemo name="searchbox/set-value" title="setValue 与 getValue" height="150px" />

## 语义与占位

根元素固定 `role="search"`，`placeholder`（默认 `Search`）同时写入 `aria-label`，读屏软件读到的就是占位文案。

<ComponentDemo name="searchbox/semantics" title="两个不同占位" height="150px" />

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `placeholder` | `string` | `"Search"` | 占位文字，同时作为内部 `<input>` 的 `aria-label` |
| `callback` | `(value: string) => void` | — | 值提交回调（原生 `change` 时触发） |

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `root` | `HTMLDivElement` | 根元素（`role="search"`、class `.lg-searchbox`） |
| `input` | `HTMLInputElement` | 内部原生输入框（`type="search"`） |
| `getValue()` | `() => string` | 读取当前输入值 |
| `setValue(value)` | `(value: string) => void` | 写入值并派发原生 `change`（会触发 `callback`） |

### 键盘

| 按键 | 行为 |
| --- | --- |
| `Enter` | 提交输入值（触发原生 `change`） |
| `Tab` | 离开输入框时，值有变化同样触发 `change` |

> SearchBox 不继承 `EventMitter`，没有自定义事件；需要监听输入过程时直接绑定 `box.input`（如 `input` 事件）。
> 组件自身不带搜索图标与下拉建议，建议列表由使用方按 `callback` 自行渲染。
