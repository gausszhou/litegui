const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { Tabs } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const log = ref<string[]>([]);
const current = ref("—");
let tabs: Tabs | null = null;

function record(text: string) {
  log.value = [\`\${new Date().toLocaleTimeString()} \${text}\`, ...log.value].slice(0, 4);
}

function sync() {
  if (!tabs) return;
  current.value = \`\${tabs.getCurrentTabId()}（共 \${tabs.getNumOfTabs()} 个标签）\`;
}

onMounted(() => {
  tabs = new Tabs({
    // Tabs 级别的 callback：任一标签被选中时调用
    callback: (id: string) => {
      record(\`tabs.callback: \${id}\`);
      sync();
    }
  });
  tabs.addTab("fill", {
    title: "填充",
    content: "<div style=\\"padding: 12px\\">填充工具。</div>",
    callback: (id: string) => record(\`tab.callback: \${id}\`)
  });
  tabs.addTab("stroke", {
    title: "描边",
    content: "<div style=\\"padding: 12px\\">描边工具。</div>",
    callback: (id: string) => record(\`tab.callback: \${id}\`)
  });
  tabs.appendTo(host.value!);
  sync();
});

onUnmounted(() => {
  tabs?.root.remove();
  tabs = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" style="min-height: 140px" />
    <p class="doc-demo-hint">当前：{{ current }}</p>
    <ul class="doc-demo-log">
      <li v-for="entry in log" :key="entry">{{ entry }}</li>
    </ul>
  </div>
</template>
`;export{n as default};
