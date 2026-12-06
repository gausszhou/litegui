const e=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { NumberField } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const value = ref(12);
const fields: NumberField[] = [];

function row(label: string, field: NumberField): HTMLElement {
  const element = document.createElement("div");
  element.className = "doc-demo-row";
  const tag = document.createElement("span");
  tag.className = "doc-demo-label";
  tag.textContent = label;
  element.append(tag, field.root);
  return element;
}

onMounted(() => {
  const precise = new NumberField({
    value: 12,
    min: 0,
    max: 200,
    step: 0.05,
    precision: 2,
    unit: "px",
    width: 110,
    title: "描边宽度",
    onChange: next => (value.value = next),
  });
  const locked = new NumberField({
    value: 64,
    min: 0,
    max: 100,
    step: 1,
    precision: 0,
    unit: "%",
    width: 110,
    disabled: true,
    title: "禁用示例",
  });
  fields.push(precise, locked);
  host.value?.append(row("步进 0.05、两位小数", precise));
  host.value?.append(row("disabled", locked));
});

onUnmounted(() => fields.forEach(field => field.root.remove()));
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-col" />
    <p class="doc-demo-hint">最近一次 change：{{ value }}。值超界会被夹到 min / max，disabled 后拖拽与键盘都不响应。</p>
  </div>
</template>
`;export{e as default};
