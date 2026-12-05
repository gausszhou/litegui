const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { Split } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
let split: Split | null = null;

function pane(text: string) {
  const element = document.createElement("div");
  element.style.cssText = "padding: 12px; font-size: 13px; height: 100%; box-sizing: border-box";
  element.textContent = text;
  return element;
}

onMounted(() => {
  split = new Split([{ width: "35%" }, { width: "65%" }], { parent: host.value });
  split.getSection(0)?.add(pane("35%"));
  split.getSection(1)?.add(pane("65%"));
});

onUnmounted(() => {
  split?.root.remove();
  split = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" style="height: 180px" />
    <p class="doc-demo-hint">按宽度切出两栏；分隔条本身不占宽度，拖动即可改比例。</p>
  </div>
</template>
`;export{n as default};
