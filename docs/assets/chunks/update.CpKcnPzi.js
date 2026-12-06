const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { Table } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const log = ref<string[]>([]);
let table: Table | null = null;
let counter = 0;

function record(text: string) {
  log.value = [text, ...log.value].slice(0, 4);
}

onMounted(() => {
  table = new Table({
    columns: [
      { name: "Name", field: "name" },
      { name: "Size", field: "size" },
    ],
    rows: [
      { name: "Alice", size: 12 },
      { name: "Bob", size: 8 },
    ],
  });
  host.value?.appendChild(table.root);
});

onUnmounted(() => table?.root.remove());

function addRow() {
  counter += 1;
  table?.addRow({ name: \`Node \${counter}\`, size: counter * 3 });
  record(\`addRow → 共 \${table?.rows.length} 行\`);
}

function updateCell() {
  table?.updateCell(0, 1, String(100 + counter));
  record("updateCell(0, 1, …)");
}

function updateRow() {
  table?.updateRow(1, { name: "Bob", size: 99 });
  record("updateRow(1, { size: 99 })");
}

function replaceRows() {
  table?.setRows(
    [
      { name: "Alpha", size: 3 },
      { name: "Beta", size: 6 },
    ],
    true,
  );
  record("setRows(rows, true) 复用行节点");
}
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" />
    <div class="doc-demo-actions">
      <button type="button" class="doc-demo-btn" @click="addRow">addRow()</button>
      <button type="button" class="doc-demo-btn" @click="updateCell">updateCell()</button>
      <button type="button" class="doc-demo-btn" @click="updateRow">updateRow()</button>
      <button type="button" class="doc-demo-btn" @click="replaceRows">setRows(rows, true)</button>
    </div>
    <ul class="doc-demo-log">
      <li v-for="entry in log" :key="entry">{{ entry }}</li>
    </ul>
  </div>
</template>
`;export{n as default};
