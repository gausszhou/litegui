const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { SwatchGrid } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const selected = ref("#ff8800");
let grid: SwatchGrid | null = null;

onMounted(() => {
  grid = new SwatchGrid({
    colors: [
      "#000000",
      "#3a3a3a",
      "#777777",
      "#bbbbbb",
      "#ffffff",
      "#e74c3c",
      "#e67e22",
      { value: "#ff8800", title: "品牌橙" },
      { value: "#f1c40f", label: "警示黄" },
      "#2ecc71",
      "#1abc9c",
      "#3498db",
      "#4772b3",
      "#9b59b6",
      "#e84393",
      "#00c2a8",
    ],
    columns: 8,
    selected: selected.value,
    onSelect: color => (selected.value = color),
  });
  // 同一个选择动作也会派发 select 事件，载荷为 { color }
  grid.on("select", payload => {
    selected.value = (payload as { color: string }).color;
  });
  host.value?.appendChild(grid.root);
});

onUnmounted(() => {
  grid?.removeAllListeners();
  grid?.root.remove();
});
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" style="width: 240px" />
    <p class="doc-demo-hint">当前选中：{{ selected }}（SwatchGrid 可独立使用，columns 决定列数）</p>
  </div>
</template>
`;export{n as default};
