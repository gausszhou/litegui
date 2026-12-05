const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { Area } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
let area: Area | null = null;

function pane(text: string) {
  const element = document.createElement("div");
  element.style.cssText = "padding: 12px; font-size: 13px; height: 100%; box-sizing: border-box";
  element.textContent = text;
  return element;
}

onMounted(() => {
  area = new Area({ height: "100%" });
  host.value?.appendChild(area.root);

  // 尺寸数组：数字按 px，null 表示占满剩余空间
  area.split("horizontal", [null, 160], true);
  area.getSection(0)?.add(pane("左侧：自适应剩余宽度"));
  area.getSection(1)?.add(pane("右侧：固定 160px"));
});

onUnmounted(() => {
  area?.root.remove();
  area = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" style="height: 200px" />
    <p class="doc-demo-hint">拖动中间的分隔条可以调整两栏宽度。</p>
  </div>
</template>
`;export{n as default};
