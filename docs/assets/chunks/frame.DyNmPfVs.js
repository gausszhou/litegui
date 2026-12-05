const n=`<script setup lang="ts">
import { onMounted, ref } from "vue";
import { Slider } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const frame = ref(24);

onMounted(() => {
  const slider = new Slider(24, {
    min: 0,
    max: 120,
    step: 1,
    onChange: next => (frame.value = Math.round(next))
  });
  host.value?.appendChild(slider.root);
});
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-slider" />
    <div class="doc-demo-actions">
      <button type="button" class="doc-demo-btn" @click="frame = 0">回到 0</button>
      <button type="button" class="doc-demo-btn" @click="frame = 120">到 120</button>
    </div>
    <p class="doc-demo-hint">帧号 {{ frame }} / 120。滑块只负责取值，显示与吸附由使用方决定。</p>
  </div>
</template>
`;export{n as default};
