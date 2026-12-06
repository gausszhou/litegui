const e=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { Area } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
let area: Area | null = null;

function pane(text: string) {
  const element = document.createElement("div");
  element.style.cssText =
    "padding: 12px; font-size: 13px; height: 100%; box-sizing: border-box; overflow: hidden";
  element.textContent = text;
  return element;
}

onMounted(() => {
  area = new Area({ height: "100%" });
  host.value?.appendChild(area.root);

  area.split("horizontal", [null, 150], true);

  // 分区本身就是 Area，可以继续分割；一个区域只能 split 一次
  const left = area.getSection(0);
  left?.split("vertical", [90, null], true);
  left?.getSection(0)?.add(pane("左上：90px"));
  left?.getSection(1)?.add(pane("左下：自适应"));
  area.getSection(1)?.add(pane("右侧：150px"));
});

onUnmounted(() => {
  area?.root.remove();
  area = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" style="height: 220px" />
    <p class="doc-demo-hint">每个分区又是一个 Area：左边再纵向切成两块，三个分隔条各自可拖。</p>
  </div>
</template>
`;export{e as default};
