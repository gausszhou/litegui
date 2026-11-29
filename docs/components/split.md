---
title: Split
description: 可拖拽分栏
---

# Split

Split 按比例切出几栏，并在相邻栏之间提供可拖拽的分隔条（默认开启）。
`resizable: false` 时与旧版行为一致：只按比例布局，不插入分隔条。

<ComponentDemo name="split/basic" title="左右分栏" height="220px" />

<<< @/demos/split/basic.vue

## 用法

```ts
const split = new Split([{ width: "35%" }, { width: "65%" }], {
  parent: container,
  minSectionSize: 80,
  onResize: sizes => localStorage.setItem("layout", JSON.stringify(sizes))
});
split.getSection(0).add(someComponent);
```

`new Split(sections, options)`：

- 分区可以是数字（百分比）、CSS 字符串，或 `{ id, width, height }` 对象。
- `options.vertical: true` 时按高度切分，否则按宽度切分。
- `options.parent` 可以是 `HTMLElement` 或带 `root` 的组件，构造时自动挂载。
- 分隔条本身 0 宽，用 `--lg-split-bar-size`（默认 4px）的伪元素做命中区，不挤占百分比布局。

## Options

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `id` | `string` | — | 根元素 id |
| `vertical` | `boolean` | `false` | 纵向分栏 |
| `parent` | `HTMLElement \| { root }` | — | 自动挂载的父容器 |
| `resizable` | `boolean` | `true` | 是否插入可拖拽分隔条 |
| `barSize` | `number` | `4` | 分隔条命中区尺寸（px） |
| `minSectionSize` | `number` | `24` | 相邻两栏最小尺寸（px） |
| `onResize` | `(sizes: number[]) => void` | — | 拖动/键盘调整结束后的各栏百分比 |

## 方法与事件

| 名称 | 说明 |
| --- | --- |
| `addSection(info)` | 追加一栏（并自动补分隔条） |
| `getSection(index)` | 取一栏，返回 `{ element, add }` |
| `getSizes()` / `setSizes(sizes)` | 读取 / 恢复各栏百分比 |
| `bars` | 分隔条元素数组 |
| `resize` 事件 | 拖动或键盘调整后触发，参数为百分比数组 |

分隔条支持方向键微调（10px，Shift 50px）与双击均分相邻两栏。
