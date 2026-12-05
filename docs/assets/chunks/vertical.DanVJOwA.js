const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { Area, Button } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
let area: Area | null = null;

onMounted(() => {
  area = new Area({ height: "100%" });
  host.value?.appendChild(area.root);

  // vertical：上下分割，数字按 px
  area.split("vertical", [120, null], true);

  const header = area.getSection(0);
  if (header) {
    header.content.style.display = "flex";
    header.content.style.alignItems = "center";
    header.content.style.gap = "8px";
    header.content.style.padding = "12px";
    header.add(new Button("工具栏按钮"));
  }

  const body = document.createElement("div");
  body.style.cssText = "padding: 12px; font-size: 13px";
  body.textContent = "下方：自适应剩余高度，可以继续往里放组件或再分割。";
  area.getSection(1)?.add(body);
});

onUnmounted(() => {
  area?.root.remove();
  area = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" style="height: 200px" />
    <p class="doc-demo-hint">横向工具条 + 自适应内容区：\`split("vertical", [120, null], true)\`。</p>
  </div>
</template>
`;export{n as default};
