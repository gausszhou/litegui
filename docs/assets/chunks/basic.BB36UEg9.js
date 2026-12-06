const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { Dragger } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const value = ref(1.5);
let dragger: Dragger | null = null;

onMounted(() => {
  dragger = new Dragger(1.5, { min: 0, max: 10, step: 0.1, precision: 2 });
  dragger.input.addEventListener("change", () => {
    value.value = dragger!.getValue();
  });
  host.value?.appendChild(dragger.root);
});

onUnmounted(() => dragger?.root.remove());
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-row" />
    <p class="doc-demo-hint">拖动右侧竖条，或在输入框里直接输入后回车。当前值：{{ value }}</p>
  </div>
</template>
`;export{n as default};
