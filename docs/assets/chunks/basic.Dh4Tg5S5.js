const n=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { ThumbnailStrip, type ThumbnailStripItem } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const current = ref("（未选择）");
let strip: ThumbnailStrip | null = null;

const items: ThumbnailStripItem[] = [
  { id: "p1", label: "DSC_0001.jpg", meta: "4000×3000", badge: "1", color: "#4b5a4b" },
  { id: "p2", label: "DSC_0002.jpg", meta: "4000×3000", color: "#4b4f5a" },
  { id: "p3", label: "DSC_0003.jpg", meta: "4000×3000", color: "#5a4b4b" },
  { id: "p4", label: "DSC_0004.jpg", meta: "4000×3000" },
  { id: "p5", label: "DSC_0005.jpg", meta: "4000×3000" },
  { id: "p6", label: "DSC_0006.jpg", meta: "4000×3000" }
];

onMounted(() => {
  strip = new ThumbnailStrip({
    items,
    activeId: "p1",
    onSelect: (item) => {
      current.value = item.label ?? item.id;
    }
  });
  strip.appendTo(host.value!);
});

onBeforeUnmount(() => strip?.destroy());
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-strip-host" />
    <p class="doc-demo-hint">当前：{{ current }}（←/→ 切换，Enter 打开）</p>
  </div>
</template>
`;export{n as default};
