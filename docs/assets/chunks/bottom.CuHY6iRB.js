const n=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { DockPanel } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const size = ref(150);
const status = ref("拖动顶部那条分隔条改高度");
let dock: DockPanel | null = null;

function panel(id: string): string {
  if (id === "undo") {
    return \`<div class="doc-demo-dock-list">
      <div class="doc-demo-dock-row">录制人声</div>
      <div class="doc-demo-dock-row">调整推子</div>
      <div class="doc-demo-dock-row">添加混响</div>
    </div>\`;
  }
  return \`<div class="doc-demo-dock-props">
    <label class="doc-demo-dock-field"><span>小节</span><input value="1.1" /></label>
    <label class="doc-demo-dock-field"><span>速度</span><input value="120" /></label>
    <label class="doc-demo-dock-field"><span>拍号</span><input value="4/4" /></label>
    <label class="doc-demo-dock-field"><span>音色</span><input value="Grand" /></label>
  </div>\`;
}

onMounted(() => {
  dock = new DockPanel({
    side: "bottom",
    size: size.value,
    minSize: 110,
    maxSize: 220,
    tabs: [
      { id: "midi", label: "MIDI Editor" },
      { id: "undo", label: "Undo History" }
    ],
    renderTab: id => panel(id),
    onResize: next => {
      size.value = next;
      status.value = \`高度 \${next}px\`;
    }
  });
  dock.root.classList.add("doc-demo-dock");
  host.value?.append(dock.root);
  dock.extra.textContent = "Session: Demo";
  dock.setContent(panel("midi"));
});

onBeforeUnmount(() => {
  dock?.destroy();
  dock = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <button type="button" class="doc-demo-btn" @click="dock?.setSize(150)">setSize(150)</button>
      <button type="button" class="doc-demo-btn" @click="dock?.toggleCollapsed()">折叠 / 展开</button>
      <span class="doc-demo-hint">{{ status }}</span>
    </div>
    <div ref="host" class="doc-demo-dock-stage" style="flex-direction: column" />
    <p class="doc-demo-hint">
      底部停靠：\`side: "bottom"\` 时尺寸是高度，分隔条在顶部、拖拽方向也换成纵向；折叠后只剩标题条。
    </p>
  </div>
</template>
`;export{n as default};
