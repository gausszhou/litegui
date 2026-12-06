const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { SliderRow } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const value = ref(60);
const rows: SliderRow[] = [];

onMounted(() => {
  const sliderOnly = new SliderRow({
    label: "流量",
    value: 60,
    min: 0,
    max: 100,
    step: 1,
    showField: false,
    showLabel: false,
    onChange: next => (value.value = next),
  });
  const locked = new SliderRow({
    label: "对比度",
    value: 1.2,
    min: 0.5,
    max: 2,
    step: 0.01,
    precision: 2,
    defaultValue: 1,
    disabled: true,
  });
  rows.push(sliderOnly, locked);
  host.value?.appendChild(sliderOnly.root);
  host.value?.appendChild(locked.root);
});

onUnmounted(() => rows.forEach(row => row.root.remove()));
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-col" style="max-width: 360px" />
    <p class="doc-demo-hint">
      第一行 showField=false、showLabel=false，只剩滑块；第二行 disabled，滑块与数值框都不可操作。当前值：{{ value }}
    </p>
  </div>
</template>
`;export{n as default};
