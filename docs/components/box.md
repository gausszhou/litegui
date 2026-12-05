---
title: Box
description: 极简 div 容器
---

# Box

`LiteBox` 就是一个 `div`：可挂任意内容，可选地拦住冒泡的点击，Tree、Inspector 这类组件常拿它当内部挂载点。

## 基础用法

`new LiteBox()` 不接收选项，`root` 即容器元素，样式全部由调用方决定。

<ComponentDemo name="box/basic" title="挂一个 div" height="120px" />

## 点击阻断

`stopPropagation` 为 `true` 时，盒内的点击不再冒泡到祖先元素；`setEmpty()` 默认清空内容。

<ComponentDemo name="box/propagation" title="stopPropagation 与冒泡" height="240px" />

## API

`LiteBox` 没有构造选项，只有实例成员。

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `root` | `HTMLDivElement` | 容器元素，内容往这里塞 |
| `stopPropagation` | `boolean` | 为 `true` 时阻止盒内点击冒泡，默认 `false` |
| `setEmpty(flag?)` | `(flag?: boolean) => void` | 清空内容；传 `false` 时不清空 |
