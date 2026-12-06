const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { Dragger } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const value = ref(50);
let dragger: Dragger | null = null;

onMounted(() => {
  dragger = new Dragger(50, {
    min: 0,
    max: 100,
    step: 0.5,
    precision: 1,
    units: "%",
    full: true,
  });
  dragger.input.addEventListener("change", () => {
    value.value = dragger!.getValue();
  });
  host.value?.appendChild(dragger.root);
});

onUnmounted(() => dragger?.root.remove());
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-row" style="width: 240px" />
    <p class="doc-demo-label">当前值：{{ value }}%</p>
    <p class="doc-demo-label">precision 决定显示与写入的小数位，units 只是显示后缀，不会写进 value。</p>
  </div>
</template>
`;export{n as default};
