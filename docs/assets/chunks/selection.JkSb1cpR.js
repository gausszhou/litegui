const e=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { MediaGrid, type MediaGridItem } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const selected = ref<string[]>([]);
let grid: MediaGrid | null = null;

const items: MediaGridItem[] = Array.from({ length: 9 }, (_, index) => ({
  id: \`take-\${index + 1}\`,
  label: \`take_\${String(index + 1).padStart(2, "0")}.exr\`,
  kind: "image",
  color: ["#5b7d5b", "#5b6f8d", "#8d6a4f"][index % 3],
  duration: index % 3 === 0 ? 4 + index : undefined
}));

onMounted(() => {
  grid = new MediaGrid({
    items,
    selectable: "multi",
    columns: 3,
    onSelect: (selection) => {
      selected.value = selection.map((item) => item.label ?? "");
    }
  });
  grid.appendTo(host.value!);
});

function selectFirstThree() {
  grid?.setSelection(["take-1", "take-2", "take-3"]);
  selected.value = ["take_01.exr", "take_02.exr", "take_03.exr"];
}

onBeforeUnmount(() => grid?.destroy());
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-media-host doc-demo-media-host--tall" />
    <div class="doc-demo-actions">
      <button type="button" class="doc-demo-btn" @click="selectFirstThree()">选中前三个</button>
      <button type="button" class="doc-demo-btn" @click="grid?.clearSelection(); selected = []">清空</button>
    </div>
    <p class="doc-demo-hint">
      多选：Ctrl / ⌘ 点选切换，Shift 扩选区间；已选 {{ selected.length }} 项<span v-if="selected.length">：{{ selected.join("、") }}</span>
    </p>
  </div>
</template>
`;export{e as default};
