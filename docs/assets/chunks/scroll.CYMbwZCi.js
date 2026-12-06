const t=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { ThumbnailStrip, type ThumbnailStripItem } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
let strip: ThumbnailStrip | null = null;

const palette = ["#5b7d5b", "#5b6f8d", "#8d6a4f", "#6d5b7d", "#4a6d6d"];
const items: ThumbnailStripItem[] = Array.from({ length: 24 }, (_, index) => ({
  id: \`s\${index + 1}\`,
  label: \`shot_\${String(index + 1).padStart(2, "0")}.png\`,
  color: palette[index % palette.length],
  meta: index % 4 === 0 ? "HDR" : undefined
}));

onMounted(() => {
  strip = new ThumbnailStrip({ items, itemWidth: 76 });
  strip.appendTo(host.value!);
});

onBeforeUnmount(() => strip?.destroy());
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-strip-host" />
    <div class="doc-demo-actions">
      <button type="button" class="doc-demo-btn" @click="strip?.scrollToItem('s1', 'center')">滚到开头</button>
      <button type="button" class="doc-demo-btn" @click="strip?.scrollToItem('s13', 'center')">滚到第 13 张</button>
      <button type="button" class="doc-demo-btn" @click="strip?.setActive('s24')">选中最后一张</button>
    </div>
    <p class="doc-demo-hint">24 项，横向滚动；选中项会自动滚到可视区域。</p>
  </div>
</template>
`;export{t as default};
