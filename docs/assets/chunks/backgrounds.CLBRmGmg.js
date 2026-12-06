const n=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { CanvasViewport, type CanvasViewportBackground } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const background = ref<CanvasViewportBackground>("grid");
const zoomText = ref("—");
const fitted = ref(false);
let viewport: CanvasViewport | null = null;

const BACKGROUNDS: CanvasViewportBackground[] = ["grid", "checker", "plain"];

function paint(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 400;
  const context = canvas.getContext("2d");
  if (!context) return canvas;
  const gradient = context.createLinearGradient(0, 0, 640, 400);
  gradient.addColorStop(0, "#457b9d");
  gradient.addColorStop(1, "#e76f51");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 640, 400);
  return canvas;
}

function setBackground(next: CanvasViewportBackground) {
  background.value = next;
  viewport?.setBackground(next);
}

onMounted(() => {
  viewport = new CanvasViewport({
    width: 640,
    height: 400,
    background: background.value,
    initialView: "fit",
    fitPadding: 16,
    minZoom: 0.2,
    maxZoom: 8,
    onViewChange: state => {
      zoomText.value = \`\${Math.round(state.zoom * 100)}%\`;
      fitted.value = viewport?.isFitted() ?? false;
    }
  });
  viewport.setContent(paint());
  host.value?.appendChild(viewport.root);
  viewport.fit(false);
  // fit(false) 不派发 view 事件，读数要自己同步一次
  zoomText.value = \`\${Math.round(viewport.getZoom() * 100)}%\`;
  fitted.value = viewport.isFitted();
});

onBeforeUnmount(() => {
  viewport?.destroy();
  viewport = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <button
        v-for="item in BACKGROUNDS"
        :key="item"
        type="button"
        class="doc-demo-btn"
        :class="{ 'is-active': background === item }"
        @click="setBackground(item)"
      >
        {{ item }}
      </button>
      <button type="button" class="doc-demo-btn" @click="viewport?.setZoomRange(0.5, 4)">setZoomRange(0.5, 4)</button>
      <button type="button" class="doc-demo-btn" @click="viewport?.fit()">fit()</button>
      <span class="doc-demo-hint">{{ zoomText }} · {{ fitted ? "已自适应" : "自定义视图" }}</span>
    </div>
    <div ref="host" class="doc-demo-canvas-viewport-host" style="height: 300px" />
    <p class="doc-demo-hint">
      背景由 \`data-background\` 切换（grid / checker / plain）；\`isFitted()\` 表示当前是否还贴合适配比例。
      滚轮以光标为锚点缩放，双击在「适合窗口 / 100%」之间切换。
    </p>
  </div>
</template>
`;export{n as default};
