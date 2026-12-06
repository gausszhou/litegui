const n=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { CanvasViewport } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const zoomText = ref("—");
let viewport: CanvasViewport | null = null;

/** 画一张 960×600 的“作品”，当作视口内容 */
function paintArtwork(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 600;
  const context = canvas.getContext("2d");
  if (!context) return canvas;

  const gradient = context.createLinearGradient(0, 0, 960, 600);
  gradient.addColorStop(0, "#1d3557");
  gradient.addColorStop(0.55, "#457b9d");
  gradient.addColorStop(1, "#e76f51");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 960, 600);

  for (let index = 0; index < 9; index += 1) {
    context.beginPath();
    context.arc(120 + index * 96, 300 + Math.sin(index) * 120, 34 + index * 5, 0, Math.PI * 2);
    context.fillStyle = index % 2 === 0 ? "rgba(255,255,255,0.18)" : "rgba(0,0,0,0.16)";
    context.fill();
  }

  context.strokeStyle = "rgba(255,255,255,0.35)";
  context.lineWidth = 2;
  context.strokeRect(1, 1, 958, 598);
  context.fillStyle = "rgba(255,255,255,0.8)";
  context.font = "600 22px Inter, sans-serif";
  context.fillText("960 × 600", 32, 54);
  return canvas;
}

onMounted(() => {
  viewport = new CanvasViewport({
    width: 960,
    height: 600,
    background: "grid",
    initialView: "fit",
    fitPadding: 32,
    onViewChange: state => {
      zoomText.value = \`\${Math.round(state.zoom * 100)}%\`;
    }
  });
  viewport.setContent(paintArtwork());
  host.value?.appendChild(viewport.root);

  const badge = document.createElement("div");
  badge.className = "doc-demo-canvas-viewport-badge";
  badge.textContent = "overlay · 屏幕坐标";
  viewport.addOverlay(badge);

  viewport.fit(false);
  zoomText.value = \`\${Math.round(viewport.getZoom() * 100)}%\`;
});

function zoomIn() {
  viewport?.zoomIn();
}

function zoomOut() {
  viewport?.zoomOut();
}

function fit() {
  viewport?.fit();
}

function actualSize() {
  viewport?.reset();
}

onBeforeUnmount(() => {
  viewport?.destroy();
  viewport = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <button type="button" @click="zoomOut">−</button>
      <button type="button" @click="zoomIn">+</button>
      <button type="button" @click="fit">适合窗口</button>
      <button type="button" @click="actualSize">100%</button>
      <span class="doc-demo-hint">当前缩放 {{ zoomText }}</span>
    </div>
    <div ref="host" class="doc-demo-canvas-viewport-host" />
    <p class="doc-demo-hint">
      滚轮以光标为锚点缩放；中键或左键拖拽平移；双击在「适合窗口 / 100%」之间切换。
    </p>
  </div>
</template>
`;export{n as default};
