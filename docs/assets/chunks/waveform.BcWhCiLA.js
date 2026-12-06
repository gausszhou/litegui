const n=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { ScopeView } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
let scope: ScopeView | null = null;
let source: HTMLCanvasElement | null = null;

function buildSource(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 180;
  const ctx = canvas.getContext("2d")!;
  const gradient = ctx.createLinearGradient(0, 0, 320, 180);
  gradient.addColorStop(0, "#0b1526");
  gradient.addColorStop(0.5, "#2b4768");
  gradient.addColorStop(1, "#e9d9b8");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 320, 180);
  const bars = ["#d94b4b", "#4bd97a", "#4b7ad9", "#e6d24b", "#49d6d6", "#c44bd9"];
  bars.forEach((color, index) => {
    ctx.fillStyle = color;
    ctx.fillRect(14 + index * 48, 46, 40, 62);
  });
  ctx.fillStyle = "rgba(250, 250, 250, 0.92)";
  ctx.beginPath();
  ctx.arc(92, 138, 22, 0, Math.PI * 2);
  ctx.fill();
  return canvas;
}

onMounted(() => {
  source = buildSource();
  scope = new ScopeView({ source, mode: "waveform", label: "Waveform", pixelStep: 2 });
  scope.appendTo(host.value!);
});

onBeforeUnmount(() => {
  scope?.destroy();
  scope = null;
  source = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" style="height: 220px" />
    <p class="doc-demo-hint">
      从测试画面的亮度画波形：横向对应画面 X 轴，纵向对应亮度（上亮下暗），采样步长
      <code>pixelStep</code> 越小点越密。
    </p>
  </div>
</template>
`;export{n as default};
