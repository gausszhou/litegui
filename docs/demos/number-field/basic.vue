<script setup lang="ts">
import { onMounted, ref } from "vue";
import { NumberField } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const value = ref(12);
const committed = ref("（尚未提交）");

onMounted(() => {
  const field = new NumberField({
    value: 12,
    min: 0,
    max: 100,
    step: 1,
    precision: 0,
    unit: "%",
    width: 96,
    title: "不透明度",
    onChange: next => (value.value = next),
    onCommit: next => (committed.value = String(next))
  });
  host.value?.appendChild(field.root);
});
</script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-row">
      <span>不透明度</span>
      <div ref="host" class="doc-demo-host" style="width: 120px" />
    </div>
    <p class="doc-demo-hint">当前值：{{ value }} · 最近提交：{{ committed }}</p>
    <p class="doc-demo-hint">左右拖动 ±3px 进入 scrub，↑/↓ 步进（Shift ×10），Enter 提交，Esc 还原。</p>
  </div>
</template>
