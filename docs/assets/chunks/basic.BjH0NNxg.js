const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { Button, Panel } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
let panel: Panel | null = null;

onMounted(() => {
  panel = new Panel({ title: "属性面板", close: true, height: 150 });
  panel.add(new Button("应用"));
  host.value?.appendChild(panel.root);
});

onUnmounted(() => {
  panel?.close();
  panel = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" />
    <p class="doc-demo-hint">标题栏左侧是 \`title\`，右侧是 \`close: true\` 生成的关闭按钮。</p>
  </div>
</template>
`;export{n as default};
