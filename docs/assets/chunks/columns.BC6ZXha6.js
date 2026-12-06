const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { Table } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
let table: Table | null = null;

onMounted(() => {
  table = new Table({
    columns: [
      // 字符串列：列名本身既是表头，也是小写后的字段名
      "name",
      { name: "Type", field: "type", width: "90px" },
      { name: "Size", field: "size" },
    ],
    rows: [
      { name: "pass.frag", type: "Shader", size: 8 },
      { name: "pass.light", type: "Shader", size: 6 },
      { name: "texture.hdr", type: "Image", size: 2048 },
    ],
  });
  host.value?.appendChild(table.root);
});

onUnmounted(() => table?.root.remove());
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" />
    <p class="doc-demo-hint">第一列用字符串定义，表头小写；后两列用 { name, field, width } 指定字段与列宽。</p>
  </div>
</template>
`;export{n as default};
