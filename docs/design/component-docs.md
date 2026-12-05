---
title: 组件文档结构
description: 组件页统一按「基础用法 → 分特性示例 → 完整 API」组织
---

# 组件文档结构

组件页统一参考 Element Plus 的组织方式：**一个特性一个小节**，每个小节一个可运行示例（示例下方自带可展开源码），最后是这一版完整的 API。

## 页面骨架

```md
---
title: Button
description: 按钮
---

# Button

一句话说明它是什么、解决什么问题。

## 基础用法

<ComponentDemo name="button/basic" title="基础用法" height="120px" />

## 尺寸

一句话说明这个特性；需要时补边界条件。

<ComponentDemo name="button/size" title="三种尺寸" height="140px" />

## 事件

<ComponentDemo name="button/events" title="callback 与 click 事件" height="200px" />

## API

### Attributes
| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| ... | ... | ... | ... |

### Events
| 事件 | 载荷 | 说明 |

### Instance
| 名称 | 类型 | 说明 |
```

## 约定

| 约定 | 说明 |
| --- | --- |
| 小节标题 | 用**特性名**（尺寸 / 事件 / 受控更新 / 同 id 复用），不要用「示例二」 |
| 每个小节一个示例 | 一个示例只演示一件事；`title` 写这个示例在演示什么 |
| 源码 | `<ComponentDemo>` 自带「查看代码」折叠面板，**不要再手写 `<<< @/demos/...`** |
| demo 文件 | `docs/demos/<slug>/<feature>.vue`，`basic.vue` 是基础用法，其余按特性命名 |
| API 分节 | `Attributes` / `Events` / `Instance` / `Slots` / `键盘`，有哪个写哪个 |
| 表格列 | Attributes：`选项 / 类型 / 默认值 / 说明`；Events：`事件 / 载荷 / 说明` |
| 代码块 | API 示例优先短小、能直接粘；复杂用法放回对应特性的小节 |
| 不写废话 | 不重复组件名、不写「本组件支持…」这类空话；能一句说清就不写两段 |

## demo 写法

```vue
<script setup lang="ts">
import { onMounted, ref } from "vue";
import { Button } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();

onMounted(() => {
  host.value?.appendChild(new Button("保存").root);
});

onUnmounted(() => {
  // 组件实例需要手动清理（destroy / root.remove）
});
</script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-row" />
    <p class="doc-demo-hint">示例下方的说明，一句话即可。</p>
  </div>
</template>
```

可用的文档辅助类：`.doc-demo`、`.doc-demo-row`、`.doc-demo-col`、`.doc-demo-actions`、`.doc-demo-btn`、
`.doc-demo-input`、`.doc-demo-check`、`.doc-demo-hint`、`.doc-demo-log`、`.doc-demo-label`。

## 迁移进度

全部组件页已按本约定迁移完毕（2026-12-05）：

| 分类 | 组件 |
| --- | --- |
| 布局与容器 | Container、Area、Box、Panel、Split、Tabs |
| 浮层 | Dialog、Modal、Popover、PopupMenu、ContextMenu、Menu |
| 表单 | Button、Checkbox、Slider、SearchBox、Dragger、LineEditor、NumberField、SliderRow、ColorPicker |
| 数据展示 | List、ComplexList、Table、Console、Tree |
| 面板与应用 | PropertyPanel、Toolbar、Outliner、DockPanel、RibbonGroup、Viewport、CanvasViewport、CurveEditor |
| 时间轴与命令 | MenuBar、CommandPalette、TrackTimeline |
| 基础 | Icons |
| 反馈 | Toast |
