const e=`<script setup lang="ts">
import { onMounted, ref } from "vue";
import { Checkbox } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();

onMounted(() => {
  for (const size of ["default", "small", "mini"] as const) {
    const checkbox = new Checkbox(size !== "mini", { size });
    checkbox.root.dataset.size = size;
    const label = document.createElement("span");
    label.className = "doc-demo-label";
    label.textContent = \`\${size}\`;
    const row = document.createElement("div");
    row.className = "doc-demo-row";
    row.append(checkbox.root, label);
    host.value?.appendChild(row);
  }
});
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-col" />
    <p class="doc-demo-hint">尺寸只影响勾选框本身，标签仍由使用方排版。</p>
  </div>
</template>
`;export{e as default};
