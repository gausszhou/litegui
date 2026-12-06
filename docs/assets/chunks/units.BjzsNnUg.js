const n=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { Ruler } from "@gausszhou/litegui-components";

const horizontalHost = ref<HTMLElement>();
const verticalHost = ref<HTMLElement>();
const cmMarker = ref(2.5);
const pxMarker = ref(80);
let horizontal: Ruler | null = null;
let vertical: Ruler | null = null;

onMounted(() => {
  // 96dpi：1cm ≈ 37.795px；垂直标尺仍以像素为单位
  horizontal = new Ruler({
    orientation: "horizontal",
    unit: "cm",
    zoom: 37.795,
    marker: cmMarker.value,
    snap: 0.5,
    minLabelGap: 30,
    label: "水平标尺（厘米）",
    onSeek: ({ value }) => (cmMarker.value = value)
  });
  horizontal.appendTo(horizontalHost.value!);

  vertical = new Ruler({
    orientation: "vertical",
    unit: "px",
    zoom: 1,
    marker: pxMarker.value,
    snap: 5,
    minLabelGap: 40,
    label: "垂直标尺（像素）",
    onSeek: ({ value }) => (pxMarker.value = Math.round(value))
  });
  vertical.appendTo(verticalHost.value!);
});

onBeforeUnmount(() => {
  horizontal?.destroy();
  vertical?.destroy();
  horizontal = null;
  vertical = null;
});

function step() {
  const next = Math.min(20, Math.round(((horizontal?.marker ?? 0) + 1) * 2) / 2);
  horizontal?.setMarker(next);
  cmMarker.value = next;
}
<\/script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <button type="button" class="doc-demo-btn" @click="step">标记 +1 cm</button>
      <span class="doc-demo-hint">水平 {{ cmMarker.toFixed(1) }} cm · 垂直 {{ pxMarker }} px</span>
    </div>
    <div class="doc-demo-ruler-stage">
      <div ref="verticalHost" class="doc-demo-ruler-stage__side" />
      <div class="doc-demo-ruler-stage__main">
        <div ref="horizontalHost" class="doc-demo-ruler-host" />
        <div class="doc-demo-ruler-stage__content">画布区域（标尺贴边）</div>
      </div>
    </div>
    <p class="doc-demo-hint">
      <code>unit</code> 只影响标签格式（<code>px</code> 取整，物理单位最多两位小数）；<code>zoom</code> 是每单位像素，
      垂直标尺通过容器高度自动取长度。两个标尺的标记互相独立。
    </p>
  </div>
</template>
`;export{n as default};
