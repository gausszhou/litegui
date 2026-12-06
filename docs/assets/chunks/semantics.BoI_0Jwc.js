const e=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { SearchBox } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const created: SearchBox[] = [];

onMounted(() => {
  for (const placeholder of ["搜索组件…", "Filter files"]) {
    const box = new SearchBox("", { placeholder });
    created.push(box);

    const row = document.createElement("div");
    row.className = "doc-demo-row";
    const label = document.createElement("span");
    label.className = "doc-demo-label";
    label.textContent = \`role=\${box.root.getAttribute("role")} aria-label=\${box.input.getAttribute("aria-label")}\`;
    row.append(box.root, label);
    host.value?.appendChild(row);
  }
});

onUnmounted(() => created.forEach(box => box.root.remove()));
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-col" />
    <p class="doc-demo-hint">根元素固定 role="search"；placeholder 同时写入 input 的 aria-label。</p>
  </div>
</template>
`;export{e as default};
