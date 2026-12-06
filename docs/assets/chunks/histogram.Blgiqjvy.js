const n=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { ScopeView } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const rgb = ref(true);
let scope: ScopeView | null = null;

function buildSource(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 180;
  const ctx = canvas.getContext("2d")!;
  const gradient = ctx.createLinearGradient(0, 0, 320, 0);
  gradient.addColorStop(0, "#05070c");
  gradient.addColorStop(1, "#f3ead6");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 320, 180);
  ctx.fillStyle = "rgba(226, 88, 68, 0.85)";
  ctx.fillRect(210, 30, 80, 120);
  return canvas;
}

onMounted(() => {
  scope = new ScopeView({ source: buildSource(), mode: "histogram", label: "Histogram", rgb: true });
  scope.appendTo(host.value!);
});

onBeforeUnmount(() => {
  scope?.destroy();
  scope = null;
});

function setRgb(next: boolean) {
  if (!scope) return;
  rgb.value = next;
  scope.destroy();
  scope = new ScopeView({
    source: buildSource(),
    mode: "histogram",
    label: "Histogram",
    rgb: next
  });
  scope.appendTo(host.value!);
}
<\/script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <button type="button" class="doc-demo-btn" :class="{ 'is-active': rgb }" @click="setRgb(true)">RGB 叠加</button>
      <button type="button" class="doc-demo-btn" :class="{ 'is-active': !rgb }" @click="setRgb(false)">亮度</button>
    </div>
    <div ref="host" style="height: 200px" />
    <p class="doc-demo-hint">RGB 三通道用加色方式叠加；切到亮度时只看 Rec.709 亮度分布。</p>
  </div>
</template>
`;export{n as default};
