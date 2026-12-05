---
title: Viewport
description: 3D 场景画布：轨道操作、拾取、着色模式与编辑模式
---

# Viewport

用 `<canvas>` 画的桌面软件风格 3D 视口：轨道旋转、右键平移、滚轮缩放、对象拾取、变换 gizmo 与编辑模式（点 / 边 / 面）叠加。数据模型是扁平的 `ViewportObject[]`，渲染与业务无关。

## 基础用法

`new Viewport({ objects, overlays })` 后把 `root` 挂进容器；容器要有高度，组件用 `ResizeObserver` 跟随尺寸。

<ComponentDemo name="viewport/basic" title="轨道操作与对象拾取" height="320px" />

## 着色与编辑模式

`setShading()` 切 `wireframe / solid / material / rendered`；`setEditMode(true)` 叠出编辑元素，再由 `setEditElementMode()` 选高亮哪一类。

<ComponentDemo name="viewport/shading" title="四种着色与编辑元素" height="380px" />

## 场景对象与导出

`getObjects()` / `setObjects()` 换场景，`frameAll()` / `focusSelection()` 取景，`snapshot()` 导出 PNG DataURL；`select` 与 `status` 事件把交互结果交给应用。

<ComponentDemo name="viewport/objects" title="增删对象、取景与截图" height="400px" />

## DOM overlay 插槽

`addOverlay()` 把任意节点挂进 `.lg-viewport__overlays` 层：带 `position` 时按世界坐标投影、随相机更新；
不带时按 `anchor` 固定到屏幕角（`top-left` / `top-right` / `bottom-left` / `bottom-right` / `center`）。
`interactive: true` 才接收指针事件，默认不挡画布交互。

<ComponentDemo name="viewport/overlay" title="HUD 角标与世界坐标标签" height="420px" />

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `objects` | `ViewportObject[]` | `[]` | 场景对象（`mesh` / `camera` / `light`） |
| `selected` | `string \| null` | `null` | 初始选中对象 id |
| `overlays` | `boolean` | `false` | 绘制变换 gizmo 与坐标轴小部件 |
| `sidebarOpen` | `boolean` | `false` | 为右侧栏预留空间（坐标轴小部件偏移） |
| `shading` | `"wireframe" \| "solid" \| "material" \| "rendered"` | `"solid"` | 着色模式 |
| `editMode` | `boolean` | `false` | 编辑模式 |
| `editElement` | `"vertex" \| "edge" \| "face"` | `"vertex"` | 编辑模式下高亮哪类元素 |
| `brush` | `string \| null` | `null` | 画笔 id，设置后指针跟随画笔光标 |
| `id` / `className` | `string` | — | 根节点 id / 附加类名 |

对象是 `{ id, name, type, loc, rot, scale, visible, selectable, color? }`，`loc` / `rot` / `scale` 都是 `[number, number, number]`。

### Events

| 事件 | 载荷 | 说明 |
| --- | --- | --- |
| `select` | `string \| null` | 拾取结果（点空处为 `null`） |
| `status` | `string` | 状态提示文案（例如「Transform applied」） |
| `change` | — | 对象变化 |
| `transform` | `{ kind, phase }` | 变换开始 / 确认 / 取消，`kind` 为 `translate` / `rotate` / `scale` |
| `context-menu` | `{ x, y }` | 画布上右键 |

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `root` / `canvas` | `HTMLElement` / `HTMLCanvasElement` | 根节点 / 画布 |
| `getObjects()` / `setObjects(objects)` | `() => ViewportObject[]` / `(objects) => void` | 读取 / 替换场景对象 |
| `getSelected()` / `setSelected(id)` | `() => string \| null` | 选中对象 |
| `setShading(v)` / `getShading()` | `(...) => void` | 着色模式 |
| `setOverlays(v)` / `getOverlays()` | `(...) => void` | gizmo 与坐标轴叠加 |
| `setEditMode(v)` / `getEditMode()` | `(...) => void` | 编辑模式开关 |
| `setEditElementMode(v)` / `getEditElementMode()` | `(...) => void` | 编辑元素类型 |
| `setSidebarOpen(v)` / `getSidebarOpen()` | `(...) => void` | 右侧栏预留空间 |
| `setBrush(id)` / `getBrush()` | `(...) => void` | 画笔光标 |
| `addOverlay(overlay)` | `(overlay: ViewportOverlay) => this` | 追加 DOM 叠加项（世界坐标或屏幕锚点） |
| `updateOverlay(id, patch)` | `(id, patch) => this` | 更新叠加项，立即重新布局 |
| `removeOverlay(id)` / `clearOverlays()` | `(id?) => this` | 移除一项 / 清空 |
| `getOverlayItems()` / `getOverlayLayer()` | `(...) => ViewportOverlay[] / HTMLElement` | 读取叠加项 / 直接拿容器 |
| `setView(yaw, pitch, distance?)` | `(yaw, pitch, distance?) => void` | 设置轨道相机 |
| `frameAll()` / `focusSelection()` / `zoom(delta)` | `(...) => void` | 取景全部 / 聚焦选中 / 缩放 |
| `resize()` / `invalidate()` | `() => void` | 重新测量画布 / 请求重绘 |
| `snapshot()` | `() => string` | 导出当前画面为 PNG DataURL |
| `beginTransform(kind)` / `confirmTransform()` / `cancelTransform()` | `(...) => void` | 程序化开始 / 确认 / 取消变换 |
| `dispose()` | `() => void` | 释放监听与渲染循环 |

### 交互

中键（MMB）拖动旋转视图、`Shift+MMB` 平移、滚轮缩放；左键点击对象拾取，点空白处取消选中。变换进行中由 `transform` 事件的 `phase` 通知开始与结束。

### 样式钩子

`.lg-viewport`、`__canvas`、`__overlays`、`__overlay`、`__info`、`__muted`；3D 配色走 `--lg-viewport-*` token（背景、网格、坐标轴、gizmo、选中、编辑、立方体各面）。

`ViewportOverlay` 的字段：`id`、`element`、`position?`、`anchor?`、`offset?`、`centered?`、`interactive?`、`visible?`、`className?`。
