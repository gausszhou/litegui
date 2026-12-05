const n=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { ThumbnailStrip, type ThumbnailStripItem } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const log = ref("双击或 Enter 会触发 activate");
let strip: ThumbnailStrip | null = null;

const items: ThumbnailStripItem[] = [
  { id: "a", label: "前一张.jpg", color: "#5b7d5b", badge: "1" },
  { id: "b", label: "当前.jpg", color: "#5b6f8d", badge: "2" },
  { id: "c", label: "已删除.jpg", color: "#4a4a4a", disabled: true },
  { id: "d", label: "后一张.jpg", color: "#8d6a4f" }
];

onMounted(() => {
  strip = new ThumbnailStrip({
    items,
    activeId: "b",
    showLabels: true,
    onActivate: (item) => {
      log.value = \`activate：\${item.label}\`;
    },
    onContextMenu: (payload) => {
      log.value = payload.item ? \`右键：\${payload.item.label}\` : "右键空白";
    }
  });
  strip.appendTo(host.value!);
});

onBeforeUnmount(() => strip?.destroy());
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-strip-host" />
    <p class="doc-demo-hint">{{ log }}（第 3 项 disabled，方向键会跳过）</p>
  </div>
</template>
`;export{n as default};
