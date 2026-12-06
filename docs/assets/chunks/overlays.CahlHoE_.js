const t=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { CanvasViewport } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const probe = ref("把指针移到画布上");
const zoomText = ref("—");
let viewport: CanvasViewport | null = null;

function paintArtwork(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 600;
  const context = canvas.getContext("2d");
  if (!context) return canvas;
  context.fillStyle = "#1d3557";
  context.fillRect(0, 0, 960, 600);
  context.strokeStyle = "rgba(255,255,255,0.4)";
  context.strokeRect(1, 1, 958, 598);
  context.fillStyle = "rgba(255,255,255,0.85)";
  context.font = "600 22px Inter, sans-serif";
  context.fillText("960 × 600", 32, 54);
  return canvas;
}

function marker(text: string, extra: Partial<CSSStyleDeclaration> = {}): HTMLElement {
  const element = document.createElement("div");
  element.className = "doc-demo-canvas-viewport-badge";
  element.textContent = text;
  Object.assign(element.style, extra);
  return element;
}

onMounted(() => {
  viewport = new CanvasViewport({
    width: 960,
    height: 600,
    background: "checker",
    initialView: "fit",
    fitPadding: 24,
    onViewChange: state => (zoomText.value = \`\${Math.round(state.zoom * 100)}%\`)
  });
  viewport.setContent(paintArtwork());
  host.value?.appendChild(viewport.root);

  // viewport 锚点：屏幕坐标，不跟随缩放
  viewport.addOverlay(marker("viewport 锚点"));
  // content 锚点：放在内容坐标系里，跟着平移 / 缩放一起动
  viewport.addOverlay(marker("content 锚点（320, 180）", { right: "auto", bottom: "auto", left: "320px", top: "180px" }), "content");

  viewport.root.addEventListener("pointermove", event => {
    if (!viewport) return;
    const box = viewport.root.getBoundingClientRect();
    const point = viewport.screenToContent({ x: event.clientX - box.left, y: event.clientY - box.top });
    probe.value = \`内容坐标 \${Math.round(point.x)}, \${Math.round(point.y)}\`;
  });

  viewport.fit(false);
  zoomText.value = \`\${Math.round(viewport.getZoom() * 100)}%\`;
});

onBeforeUnmount(() => {
  viewport?.destroy();
  viewport = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <button type="button" class="doc-demo-btn" @click="viewport?.fit()">fit()</button>
      <button type="button" class="doc-demo-btn" @click="viewport?.reset()">reset()</button>
      <button type="button" class="doc-demo-btn" @click="viewport?.zoomIn()">zoomIn()</button>
      <span class="doc-demo-hint">{{ zoomText }} · {{ probe }}</span>
    </div>
    <div ref="host" class="doc-demo-canvas-viewport-host" style="height: 300px" />
    <p class="doc-demo-hint">
      右下角那个不动的标签是 \`viewport\` 锚点；画布左上角的标签是 \`content\` 锚点，缩放时会跟着内容一起走。
    </p>
  </div>
</template>
`;export{t as default};
