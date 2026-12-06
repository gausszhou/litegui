const n=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { DockPanel } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const status = ref("拖动分隔条改尺寸，点右上角折叠");
const collapsed = ref(false);
const size = ref(300);

let dock: DockPanel | null = null;

const TAB_LABELS: Record<string, string> = {
  properties: "Properties",
  layers: "Layers",
  history: "History"
};

function panelHtml(id: string): string {
  if (id === "layers") {
    return \`<div class="doc-demo-dock-list">
      <div class="doc-demo-dock-row is-active"><span class="doc-demo-dock-dot"></span>Page frame</div>
      <div class="doc-demo-dock-row"><span class="doc-demo-dock-dot"></span>Hero image</div>
      <div class="doc-demo-dock-row"><span class="doc-demo-dock-dot"></span>Caption</div>
    </div>\`;
  }
  if (id === "history") {
    return \`<div class="doc-demo-dock-list">
      <div class="doc-demo-dock-row">Move frame</div>
      <div class="doc-demo-dock-row">Set fill</div>
      <div class="doc-demo-dock-row">Open document</div>
    </div>\`;
  }
  return \`<div class="doc-demo-dock-props">
    <label class="doc-demo-dock-field"><span>X</span><input value="1p6" /></label>
    <label class="doc-demo-dock-field"><span>Y</span><input value="0p9" /></label>
    <label class="doc-demo-dock-field"><span>W</span><input value="24p0" /></label>
    <label class="doc-demo-dock-field"><span>H</span><input value="18p3" /></label>
  </div>\`;
}

onMounted(() => {
  dock = new DockPanel({
    side: "right",
    size: 300,
    minSize: 200,
    maxSize: 420,
    tabs: [
      { id: "properties", label: "Properties" },
      { id: "layers", label: "Layers" },
      { id: "history", label: "History" }
    ],
    activeTab: "properties",
    renderTab: id => panelHtml(id),
    onTabChange: id => (status.value = \`切到 \${TAB_LABELS[id] ?? id}\`),
    onResize: next => {
      size.value = next;
      status.value = \`尺寸 \${next}px\`;
    },
    onCollapse: next => {
      collapsed.value = next;
      status.value = next ? "已折叠" : "已展开";
    }
  });

  dock.root.classList.add("doc-demo-dock");
  host.value?.append(dock.root);
  dock.extra.textContent = "Demo document";
  dock.setContent(panelHtml("properties"));
});

onBeforeUnmount(() => {
  dock?.destroy();
  dock = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <button type="button" class="doc-demo-btn" @click="dock?.toggleCollapsed()">
        {{ collapsed ? "展开" : "折叠" }}
      </button>
      <button type="button" class="doc-demo-btn" @click="dock?.setSize(300)">重置尺寸</button>
      <span class="doc-demo-hint">尺寸 {{ size }}px · {{ status }}</span>
    </div>
    <div ref="host" class="doc-demo-dock-stage" />
    <p class="doc-demo-hint">
      标签栏、内容缓存、拖拽分隔条与折叠都在组件里；应用只提供「某个标签渲染什么」。双击分隔条恢复初始尺寸。
    </p>
  </div>
</template>
`;export{n as default};
