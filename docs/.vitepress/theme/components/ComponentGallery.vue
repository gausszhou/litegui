<script setup lang="ts">
import { withBase } from "vitepress";

const groups = [
  {
    title: "布局",
    items: [
      { name: "Container", slug: "container", desc: "应用根容器：主题作用域与浮层宿主" },
      { name: "Area", slug: "area", desc: "可分割、可拖拽的布局容器" },
      { name: "Box", slug: "box", desc: "极简 div 容器" },
      { name: "Panel", slug: "panel", desc: "带标题与关闭按钮的面板" },
      { name: "Tabs", slug: "tabs", desc: "标签页" },
      { name: "Split", slug: "split", desc: "可拖拽分栏" },
      { name: "PropertyPanel", slug: "property-panel", desc: "schema 驱动属性面板" },
      { name: "Toolbar", slug: "toolbar", desc: "工具轨 / 命令条" },
      { name: "Outliner", slug: "outliner", desc: "图层 / 对象树" },
      { name: "RibbonGroup", slug: "ribbon-group", desc: "功能区组 / 画廊" },
      { name: "DockPanel", slug: "dock-panel", desc: "停靠面板 / 标签 / 拖拽尺寸" },
      { name: "MenuBar", slug: "menu-bar", desc: "菜单栏 / 现算条目" },
      { name: "CommandPalette", slug: "command-palette", desc: "命令面板 / 模糊搜索" },
      { name: "TrackTimeline", slug: "track-timeline", desc: "多轨时间轴 / 缩放 / 拖拽" },
      { name: "Ruler", slug: "ruler", desc: "水平 / 垂直标尺 / 区间" },
      { name: "ScopeView", slug: "scope-view", desc: "波形 / 矢量 / 直方图" },
      { name: "Viewport", slug: "viewport", desc: "3D 场景画布" },
      { name: "CanvasViewport", slug: "canvas-viewport", desc: "2D 画布视口" },
    ],
  },
  {
    title: "浮层",
    items: [
      { name: "Dialog", slug: "dialog", desc: "浮动 / 模态对话框" },
      { name: "Menu", slug: "menu", desc: "菜单栏与多级子菜单" },
      { name: "ContextMenu", slug: "context-menu", desc: "右键菜单" },
      { name: "Popover", slug: "popover", desc: "锚定浮层" },
      { name: "PopupMenu", slug: "popup-menu", desc: "声明式弹出菜单" },
      { name: "Modal", slug: "modal", desc: "轻量模态框" },
    ],
  },
  {
    title: "反馈",
    items: [{ name: "Toast", slug: "toast", desc: "轻量消息条" }],
  },
  {
    title: "表单",
    items: [
      { name: "Button", slug: "button", desc: "按钮" },
      { name: "Checkbox", slug: "checkbox", desc: "复选框" },
      { name: "Slider", slug: "slider", desc: "滑块" },
      { name: "SearchBox", slug: "searchbox", desc: "搜索输入框" },
      { name: "Dragger", slug: "dragger", desc: "旧版拖拽数值输入" },
      { name: "LineEditor", slug: "line-editor", desc: "曲线 / 关键点编辑器" },
      { name: "NumberField", slug: "number-field", desc: "拖拽 + 键盘步进数值框" },
      { name: "SliderRow", slug: "slider-row", desc: "标签 + 滑块 + 数值行" },
      { name: "ColorPicker", slug: "color-picker", desc: "取色浮层与色板网格" },
      { name: "CurveEditor", slug: "curve-editor", desc: "影调曲线 / 缓动曲线" },
      { name: "NodeGraph", slug: "node-graph", desc: "节点图 / 缩放平移 / 连线" },
    ],
  },
  {
    title: "数据",
    items: [
      { name: "List", slug: "list", desc: "列表" },
      { name: "Tree", slug: "tree", desc: "树形结构 / 拖拽 / 重命名" },
      { name: "ComplexList", slug: "complex-list", desc: "带标题、勾选与删除的列表" },
      { name: "Table", slug: "table", desc: "数据表格" },
      { name: "Console", slug: "console", desc: "控制台输出" },
      { name: "MediaGrid", slug: "media-grid", desc: "媒体缩略图网格" },
      { name: "ThumbnailStrip", slug: "thumbnail-strip", desc: "横向缩略图条" },
    ],
  },
  {
    title: "基础",
    items: [{ name: "Icons", slug: "icons", desc: "共享 SVG 图标注册表" }],
  },
];
</script>

<template>
  <div class="component-gallery">
    <section v-for="group in groups" :key="group.title" class="component-group">
      <h2>{{ group.title }}</h2>
      <div class="component-grid">
        <a
          v-for="item in group.items"
          :key="item.slug"
          class="component-card"
          :href="withBase(`/components/${item.slug}`)"
        >
          <strong>{{ item.name }}</strong>
          <span>{{ item.desc }}</span>
        </a>
      </div>
    </section>
  </div>
</template>
