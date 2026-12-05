const n=`<script setup lang="ts">
import { onMounted, ref } from "vue";
import { Slider } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const value = ref(12);

onMounted(() => {
  const slider = new Slider(12, {
    min: 0,
    max: 60,
    step: 1,
    onChange: next => (value.value = next)
  });
  host.value?.appendChild(slider.root);
});
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-slider" />
    <p class="doc-demo-hint">当前值：{{ value }}（0–60，步进 1；方向键 ±1，Home/End 到两端）</p>
  </div>
</template>
`;export{n as default};
