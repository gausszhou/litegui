const n=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { DockPanel } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const log = ref<string[]>([]);
let dock: DockPanel | null = null;
let next = 0;

function record(text: string) {
  log.value = [text, ...log.value].slice(0, 5);
}

function content(label: string): string {
  return \`<div class="doc-demo-dock-list">
    <div class="doc-demo-dock-row"><span class="doc-demo-dock-dot"></span>\${label}</div>
  </div>\`;
}

onMounted(() => {
  dock = new DockPanel({
    side: "right",
    size: 240,
    minSize: 180,
    maxSize: 360,
    tabs: [{ id: "properties", label: "Properties" }],
    onTabChange: id => record(\`tabchange：\${id}\`)
  });
  dock.root.classList.add("doc-demo-dock");
  host.value?.append(dock.root);
  dock.setContent(content("Properties"));
});

function addTab() {
  next += 1;
  const id = \`extra-\${next}\`;
  // addTab 会追加标签并切过去，内容直接给字符串或元素
  dock?.addTab({ id, label: \`Extra \${next}\` }, content(\`Extra \${next}\`));
  record(\`addTab：\${id}\`);
}

function renameActive() {
  if (!dock) return;
  const id = dock.getActiveTab();
  if (!id) return;
  dock.setTabContent(id, content(\`重新渲染 \${id}\`));
  record(\`setTabContent：\${id}\`);
}

function switchFirst() {
  dock?.setActiveTab("properties");
  record(\`setActiveTab：\${dock?.getActiveTab() ?? "?"}\`);
}

onBeforeUnmount(() => {
  dock?.destroy();
  dock = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <button type="button" class="doc-demo-btn" @click="addTab">addTab()</button>
      <button type="button" class="doc-demo-btn" @click="renameActive">setTabContent()</button>
      <button type="button" class="doc-demo-btn" @click="switchFirst">setActiveTab('properties')</button>
    </div>
    <div ref="host" class="doc-demo-dock-stage" />
    <p class="doc-demo-hint">标签栏完全由代码驱动：追加、切换、替换内容都会同步到 \`tabchange\` 事件。</p>
    <ul class="doc-demo-log">
      <li v-for="entry in log" :key="entry">{{ entry }}</li>
    </ul>
  </div>
</template>
`;export{n as default};
