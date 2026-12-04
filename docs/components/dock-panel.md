---
title: DockPanel
description: 停靠面板：标签栏 + 内容区 + 可拖拽尺寸 + 折叠，供编辑器右侧/底部面板使用
---

# DockPanel

`DockPanel` 是一个**停靠面板**：一条标签栏（可带图标）、一块内容区，外加可选的**拖拽分隔条**和**折叠按钮**。

设计/排版/音频这类编辑器里，右侧属性面板、底部 MIDI 编辑器都是同一种结构：

```
┌─ 分隔条（拖动改尺寸） ──────────────────────┐
├─ [Properties][Layers][Swatches] ... 提示 ▾ ─┤   ← 标签栏 + 额外槽位 + 折叠
│ 内容（由应用渲染）                          │
└─────────────────────────────────────────────┘
```

应用只负责「某个标签要渲染什么」，标签切换、尺寸拖拽与折叠都由组件处理：

- designcraft 的右侧面板（Properties / Pages / Layers / Styles / Swatches）——已迁移
- soundcraft 的底部面板（MIDI Editor / Memory Locations / Undo History，带拖拽改高与折叠）——已迁移

<ComponentDemo name="dock-panel/basic" title="停靠面板：标签切换 / 拖拽尺寸 / 折叠" height="320px" />

<<< @/demos/dock-panel/basic.vue

## 用法

```ts
import { DockPanel } from "@gausszhou/litegui-components";

const dock = new DockPanel({
  side: "right",
  size: 300,
  tabs: [
    { id: "properties", label: "Properties" },
    { id: "layers", label: "Layers", icon: "layers" }
  ],
  activeTab: "properties",
  // 切到没缓存过的标签时才调用，渲染结果由组件缓存
  renderTab: id => (id === "layers" ? layersPanel() : propertiesPanel()),
  onTabChange: id => console.log("tab", id),
  onResize: size => saveLayout({ dockWidth: size }),
  onCollapse: collapsed => document.body.classList.toggle("dock-collapsed", collapsed)
});

dock.appendTo(stage);
dock.setContent(propertiesPanel()); // 也可以手动给当前标签塞内容
```

底部面板只需要换 `side` 与初始高度：

```ts
const dock = new DockPanel({
  side: "bottom",
  size: 300,
  minSize: 140,
  maxSize: 520,
  tabs: [
    { id: "midi", label: "MIDI Editor" },
    { id: "undo", label: "Undo History" }
  ],
  renderTab: id => (id === "midi" ? midiEditor() : undoHistory())
});
dock.extra.textContent = "Session: Demo"; // 标题栏右侧的提示
```

## API

### 构造选项

| 选项 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| `side` | `"left" \| "right" \| "bottom"` | `"right"` | 停靠边，决定分隔条位置、拖拽方向 |
| `tabs` | `DockPanelTab[]` | `[]` | 标签，`{ id, label, icon? }` |
| `activeTab` | `string` | 第一个 | 初始标签 |
| `size` | `number` | `300` | 初始尺寸：`bottom` 是高度，左右是宽度 |
| `minSize` / `maxSize` | `number` | `120` / `900` | 拖拽范围 |
| `resizable` | `boolean` | `true` | 是否显示分隔条 |
| `collapsible` | `boolean` | `true` | 是否显示折叠按钮 |
| `collapsed` | `boolean` | `false` | 初始折叠 |
| `collapsedSize` | `number` | `30` | 折叠后保留的厚度 |
| `className` | `string` | | 附加类名（应用保留自己的 BEM） |
| `renderTab` | `(id) => string \| HTMLElement` | | 按需渲染，结果缓存 |
| `onTabChange` / `onResize` / `onCollapse` | `(...) => void` | | 同名事件的回调写法 |

### 方法

| 方法 | 说明 |
| --- | --- |
| `setTabs(tabs, activeTab?)` | 重建标签栏 |
| `addTab(tab, content?)` | 追加标签并切过去 |
| `setActiveTab(id)` / `getActiveTab()` | 切换 / 读取当前标签 |
| `setTabContent(id, content)` | 给某个标签设置内容（字符串或元素） |
| `setContent(content)` | 设置当前标签的内容 |
| `setSize(px)` / `getSize()` / `resetSize()` | 尺寸（双击分隔条也会 `resetSize()`） |
| `setCollapsed(bool)` / `isCollapsed()` / `toggleCollapsed()` | 折叠 |
| `appendTo(parent)` / `destroy()` | 挂载 / 销毁 |

### 属性

`root`、`header`、`tabsBar`、`extra`（标题栏右侧槽位）、`body`、`splitter`（不可拖拽时为 `null`）、
`options`（构造选项，可读）。

### 事件

| 事件 | 载荷 | 说明 |
| --- | --- | --- |
| `tabchange` | `{ id, dock }` | 当前标签变化（含首次激活） |
| `resize` | `{ size, dock }` | 拖动分隔条时连续触发 |
| `collapse` | `{ collapsed, dock }` | 折叠状态变化 |

## DOM 结构

```html
<section class="lg-dock-panel lg-dock-panel--right" style="width:300px">
  <div class="lg-dock-panel__splitter" role="separator" aria-orientation="vertical"></div>
  <header class="lg-dock-panel__header">
    <div class="lg-dock-panel__tabs" role="tablist">
      <button class="lg-dock-panel__tab is-active" role="tab" aria-selected="true" data-tab="properties">
        <span class="lg-dock-panel__tab-label">Properties</span>
      </button>
    </div>
    <div class="lg-dock-panel__extra"></div>
    <button class="lg-dock-panel__collapse" aria-expanded="true">…</button>
  </header>
  <div class="lg-dock-panel__body"></div>
</section>
```

折叠时根上加 `--collapsed`，内容区与标签栏隐藏、只剩标题条；拖拽过程中加 `--resizing`（方便自定义分隔条高亮）。

## 样式变量

```css
.lg-dock-panel {
  --lg-dock-bg: var(--lg-color-panel);
  --lg-dock-header-bg: var(--lg-color-panel-alt);
  --lg-dock-border: var(--lg-color-border);
  --lg-dock-hover: rgba(255, 255, 255, 0.06);
  --lg-dock-splitter: rgba(255, 255, 255, 0.05);
  --lg-dock-header-height: 28px;
}
```

浅色主题只需要覆盖这几个变量，应用的 `.is-active` / `data-tab` 等既有约定都不受影响。

## 注意

- 组件**不负责**内容渲染与滚动位置：`renderTab` 只给元素，缓存也在组件里；应用切换标签后要恢复滚动位置的话，
  在 `onTabChange` 里自己处理。
- 尺寸是「组件自己写给自己」的（`style.width` / `style.height`），父容器请给 `flex: 0 0 auto` 或直接放在 grid 的
  固定轨道里；组件构造时已经设了 `flex: 0 0 auto`。
- 折叠只隐藏内容区，**不会**动应用状态；需要把折叠状态同步给布局（比如给主区域让位）就听 `collapse` 事件。

## 内容挂载

`setContent` / `setTabContent` / `renderTab` 都接受**字符串或元素**：

- 字符串走 `innerHTML`，所以应用那种「一个面板返回多根节点」的写法（`.dc-panel-head` + 列表 + 底部工具条）不需要再包一层容器；
- 元素整块挂载，事件监听器与输入焦点都保留。

每个标签的内容都会缓存，来回切换不会重新渲染，滚动位置由应用自己按需恢复。
