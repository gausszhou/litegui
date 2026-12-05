const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { SliderRow } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const value = ref(40);
const committed = ref("（尚未提交）");
let row: SliderRow | null = null;

onMounted(() => {
  row = new SliderRow({
    label: "流量",
    value: 40,
    min: 0,
    max: 100,
    step: 1,
    precision: 0,
    unit: "%",
    defaultValue: 100,
    onChange: next => (value.value = next),
    onCommit: next => (committed.value = String(next)),
  });
  host.value?.appendChild(row.root);
});

onUnmounted(() => row?.root.remove());
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-col" style="max-width: 360px" />
    <p class="doc-demo-hint">当前值：{{ value }} · 最近提交：{{ committed }}（右侧按钮回到 defaultValue）</p>
  </div>
</template>
`;export{n as default};
