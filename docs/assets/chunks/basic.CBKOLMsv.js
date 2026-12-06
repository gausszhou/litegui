const e=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { Table } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
let table: Table | null = null;

const rows = [
  { name: "Alice", type: "User", size: 12 },
  { name: "Bob", type: "User", size: 8 },
  { name: "Scene", type: "Folder", size: 42 },
  { name: "main.ts", type: "File", size: 4 },
  { name: "README.md", type: "File", size: 2 },
];

onMounted(() => {
  table = new Table({
    columns: [
      { name: "Name", field: "name" },
      { name: "Type", field: "type" },
      { name: "Size", field: "size" },
    ],
    rows,
    scrollable: true,
    height: 200,
  });
  host.value?.appendChild(table.root);
});

onUnmounted(() => table?.root.remove());
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" style="max-height: 240px; overflow: auto" />
    <p class="doc-demo-hint">scrollable + height 让表体在容器内滚动；最后一列自动占满剩余宽度。</p>
  </div>
</template>
`;export{e as default};
