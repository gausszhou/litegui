<script setup lang="ts">
import { onMounted, ref } from "vue";
import { SliderRow } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const value = ref(40);
const committed = ref("（尚未提交）");

onMounted(() => {
  const row = new SliderRow({
    label: "流量",
    value: 40,
    min: 0,
    max: 100,
    step: 1,
    precision: 0,
    unit: "%",
    defaultValue: 100,
    onChange: next => (value.value = next),
    onCommit: next => (committed.value = String(next))
  });
  host.value?.appendChild(row.root);
});
</script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-host" style="max-width: 360px" />
    <p class="doc-demo-hint">当前值：{{ value }} · 最近提交：{{ committed }}</p>
  </div>
</template>
