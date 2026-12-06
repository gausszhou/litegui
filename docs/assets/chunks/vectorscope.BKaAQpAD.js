const n=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { ScopeView } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
let scope: ScopeView | null = null;

function buildBars(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 180;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#101010";
  ctx.fillRect(0, 0, 320, 180);
  const bars = ["#ffffff", "#ffff00", "#00ffff", "#00ff00", "#ff00ff", "#ff0000", "#0000ff", "#000000"];
  bars.forEach((color, index) => {
    ctx.fillStyle = color;
    ctx.fillRect(index * 40, 24, 40, 92);
  });
  const spectrum = ctx.createLinearGradient(0, 130, 320, 130);
  spectrum.addColorStop(0, "#ff3b30");
  spectrum.addColorStop(0.25, "#ffd60a");
  spectrum.addColorStop(0.5, "#30d158");
  spectrum.addColorStop(0.75, "#0a84ff");
  spectrum.addColorStop(1, "#bf5af2");
  ctx.fillStyle = spectrum;
  ctx.fillRect(0, 132, 320, 32);
  ctx.fillStyle = "#c9a27a";
  ctx.beginPath();
  ctx.arc(224, 146, 24, 0, Math.PI * 2);
  ctx.fill();
  return canvas;
}

onMounted(() => {
  scope = new ScopeView({ source: buildBars(), mode: "vectorscope", label: "Vectorscope", pixelStep: 2 });
  scope.appendTo(host.value!);
});

onBeforeUnmount(() => {
  scope?.destroy();
  scope = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" style="height: 240px" />
    <p class="doc-demo-hint">
      彩条画面的色度分布：圆半径对应饱和度，角度对应色相；灰阶与肤色落在中心到对应方向的连线上。
    </p>
  </div>
</template>
`;export{n as default};
