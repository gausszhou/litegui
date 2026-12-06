const n=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { MediaGrid, type MediaGridItem } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const log = ref("双击条目或用方向键 + Enter 打开");
let grid: MediaGrid | null = null;

const items: MediaGridItem[] = [
  { id: "f1", label: "frame_0001.png", kind: "image", color: "#5b7d5b", badge: "当前帧" },
  { id: "f2", label: "frame_0002.png", kind: "image", color: "#5b7d5b" },
  { id: "f3", label: "frame_0003.png", kind: "image", color: "#5b7d5b" },
  { id: "f4", label: "frame_0004.png", kind: "image", color: "#5b7d5b", disabled: true },
  { id: "f5", label: "frame_0005.png", kind: "image", color: "#5b7d5b" },
  { id: "f6", label: "frame_0006.png", kind: "image", color: "#5b7d5b" }
];

onMounted(() => {
  grid = new MediaGrid({
    items,
    columns: 3,
    itemHeight: 64,
    onOpen: (item) => {
      log.value = \`打开 \${item.label}\`;
    },
    onContextMenu: (payload) => {
      log.value = payload.item ? \`右键 \${payload.item.label}\` : "右键空白";
    }
  });
  grid.appendTo(host.value!);
});

onBeforeUnmount(() => grid?.destroy());
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-media-host" />
    <p class="doc-demo-hint">{{ log }}（第 4 个是 disabled，键盘导航会跳过它）</p>
  </div>
</template>
`;export{n as default};
