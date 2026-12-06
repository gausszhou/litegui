const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { LiteBox } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
let box: LiteBox | null = null;

onMounted(() => {
  box = new LiteBox();
  box.root.style.cssText =
    "padding:12px;border:1px dashed var(--lg-color-border);border-radius:6px;font-size:13px";
  box.root.textContent = "LiteBox 只创建一个 div，样式和行为都由调用方决定。";
  host.value?.appendChild(box.root);
});

onUnmounted(() => {
  box?.root.remove();
  box = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" />
    <p class="doc-demo-hint">没有选项、没有标题栏：需要面板语义时用 Panel。</p>
  </div>
</template>
`;export{n as default};
