const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { Tabs } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
let tabs: Tabs | null = null;

onMounted(() => {
  tabs = new Tabs();
  tabs.addTab("info", { title: "信息", content: "<div style=\\"padding: 12px\\">工程的基本信息。</div>" });
  tabs.addTab("layers", { title: "图层", content: "<div style=\\"padding: 12px\\">图层列表。</div>" });
  tabs.addTab("history", { title: "历史", content: "<div style=\\"padding: 12px\\">操作历史。</div>" });
  tabs.appendTo(host.value!);
  tabs.selectTab("layers");
});

onUnmounted(() => {
  tabs?.root.remove();
  tabs = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" style="min-height: 150px" />
    <p class="doc-demo-hint">第一个 \`addTab\` 默认选中，随后用 \`selectTab(id)\` 指定。</p>
  </div>
</template>
`;export{n as default};
