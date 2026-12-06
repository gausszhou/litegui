const n=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { Ruler } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const marker = ref(240);
const zoom = ref(1);
const offset = ref(0);
let ruler: Ruler | null = null;

onMounted(() => {
  ruler = new Ruler({
    zoom: zoom.value,
    offset: offset.value,
    marker: marker.value,
    minLabelGap: 64,
    onSeek: ({ value }) => (marker.value = Math.round(value))
  });
  ruler.appendTo(host.value!);
});

onBeforeUnmount(() => {
  ruler?.destroy();
  ruler = null;
});

function zoomTo(value: number) {
  zoom.value = value;
  ruler?.setZoom(value);
}

function applyOffset() {
  ruler?.setOffset(offset.value);
}
<\/script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <button type="button" class="doc-demo-btn" :class="{ 'is-active': zoom === 1 }" @click="zoomTo(1)">1×</button>
      <button type="button" class="doc-demo-btn" :class="{ 'is-active': zoom === 2 }" @click="zoomTo(2)">2×</button>
      <button type="button" class="doc-demo-btn" :class="{ 'is-active': zoom === 4 }" @click="zoomTo(4)">4×</button>
      <span class="doc-demo-hint">标记 {{ marker }} px · 缩放 {{ zoom }}×</span>
    </div>
    <div ref="host" class="doc-demo-ruler-host" />
    <div class="doc-demo-row">
      <span class="doc-demo-hint">滚动偏移</span>
      <input v-model.number="offset" type="range" min="0" max="400" step="10" @input="applyOffset" />
      <span class="doc-demo-hint">{{ offset }} px</span>
    </div>
    <p class="doc-demo-hint">
      点击或拖动设置标记；方向键 ±1 步长、Shift+方向键 ×10、PageUp/PageDown ×10、Home/End 跳首尾。
      不传 <code>length</code> 时标尺跟随容器宽度，缩放变化会重新挑刻度步长。
    </p>
  </div>
</template>
`;export{n as default};
