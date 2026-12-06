const e=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { Viewport, type ViewportObject } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const labelVisible = ref(true);
let viewport: Viewport | null = null;

const objects: ViewportObject[] = [
  {
    id: "cube",
    name: "Cube",
    type: "mesh",
    loc: [0, 0, 0.9],
    rot: [0.35, 0.6, 0],
    scale: [1.4, 1.4, 1.4],
    visible: true,
    selectable: true
  },
  {
    id: "camera",
    name: "Camera",
    type: "camera",
    loc: [3.6, 1.8, 3.4],
    rot: [0, 0, 0],
    scale: [1, 1, 1],
    visible: true,
    selectable: true
  },
  {
    id: "light",
    name: "Light",
    type: "light",
    loc: [-3.2, 2.4, 2.8],
    rot: [0, 0, 0],
    scale: [1, 1, 1],
    visible: true,
    selectable: true
  }
];

let angle = -0.72;

function rotateView() {
  angle += 0.6;
  viewport?.setView(angle, 0.35, 13);
}

function toggleLabel() {
  labelVisible.value = !labelVisible.value;
  viewport?.updateOverlay("label", { visible: labelVisible.value });
}

function resetView() {
  angle = -0.72;
  viewport?.frameAll();
}

onMounted(() => {
  viewport = new Viewport({ objects, overlays: true, selected: "Cube" });
  host.value?.appendChild(viewport.root);

  const badge = document.createElement("div");
  badge.className = "doc-demo-vp-badge";
  badge.textContent = "DOM overlay · 顶部角标";
  viewport.addOverlay({ id: "badge", element: badge, anchor: "top-right" });

  const hint = document.createElement("div");
  hint.className = "doc-demo-vp-hint";
  hint.innerHTML = "<kbd>MMB</kbd> 旋转 <kbd>Shift+MMB</kbd> 平移 <kbd>滚轮</kbd> 缩放";
  viewport.addOverlay({ id: "hint", element: hint, anchor: "bottom-left", offset: [-4, 4] });

  const label = document.createElement("div");
  label.className = "doc-demo-vp-label";
  label.textContent = "Camera · 世界坐标锚点";
  viewport.addOverlay({ id: "label", element: label, position: [3.6, 1.8, 3.4], offset: [0, -16] });

  requestAnimationFrame(() => viewport?.resize());
});

onBeforeUnmount(() => {
  viewport?.dispose();
  viewport = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-row" style="height: 300px" />
    <div class="doc-demo-actions">
      <button type="button" @click="toggleLabel">{{ labelVisible ? "隐藏标签" : "显示标签" }}</button>
      <button type="button" @click="rotateView">旋转视图</button>
      <button type="button" @click="resetView">重置视图</button>
    </div>
    <p class="doc-demo-hint">角标与快捷键提示固定在屏幕锚点，Camera 标签按世界坐标投影，旋转视图时会跟着走。</p>
  </div>
</template>
`;export{e as default};
