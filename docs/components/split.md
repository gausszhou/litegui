---
title: Split
description: 可拖拽分栏
---

# Split

`Split` 把容器切成几栏，并在相邻栏之间插入可拖拽的分隔条；`resizable: false` 时只按比例布局。

## 基础用法

`new Split(sections, options)`：分区写数字（按百分比）、CSS 字符串，或 `{ id, width, height }` 对象。

<ComponentDemo name="split/basic" title="左右分栏" height="240px" />

`options.parent` 接受 `HTMLElement` 或带 `root` 的组件，构造时自动挂载；分隔条本身 0 宽，
命中区由 `--lg-split-bar-size`（默认 4px）控制，不挤占各栏百分比。

## 纵向分栏

`vertical: true` 时按高度切分，尺寸写在 `height` 上。

<ComponentDemo name="split/vertical" title="上下分栏" height="240px" />

## 拖拽与比例

拖动结束、键盘调整和双击均分之后都会派发 `resize`（载荷是各栏百分比数组）；
`onResize` 选项是同一时机的快捷回调，`getSizes()` / `setSizes()` 用于持久化与恢复布局。

<ComponentDemo name="split/resize" title="读取与恢复比例" height="280px" />

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `id` | `string` | — | 根元素 id |
| `vertical` | `boolean` | `false` | 按高度切分 |
| `parent` | `HTMLElement \| { root }` | — | 自动挂载的父容器 |
| `resizable` | `boolean` | `true` | 是否插入可拖拽分隔条 |
| `barSize` | `number` | `4` | 分隔条命中区尺寸（px） |
| `minSectionSize` | `number` | `24` | 拖动 / 键盘调整时相邻两栏的最小尺寸（px） |
| `onResize` | `(sizes: number[]) => void` | — | 比例变化后的回调 |

### Events

| 事件 | 载荷 | 说明 |
| --- | --- | --- |
| `resize` | `number[]` | 拖动结束、键盘调整、双击均分后触发 |
| `resizing` | `{ index: number; sizes: number[] }` | 拖动过程中持续触发 |

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `root` | `HTMLDivElement` | 根节点（`.lg-split`） |
| `sections` | `Section[]` | 各栏，`{ element, add }` |
| `bars` | `HTMLDivElement[]` | 分隔条元素 |
| `addSection(info)` | `(info: SectionInfo) => Section` | 追加一栏并自动补分隔条 |
| `getSection(index)` | `(index: number) => Section` | 取一栏 |
| `getSizes()` | `() => number[]` | 各栏当前百分比（按 DOM 实测，和为 100） |
| `setSizes(sizes)` | `(sizes: number[]) => this` | 按百分比设置各栏 |

### 键盘

分隔条是 `role="separator"`、可聚焦的元素：`←` / `→`（纵向为 `↑` / `↓`）每次调整 10px，
按住 `Shift` 为 50px；双击分隔条让相邻两栏均分。
