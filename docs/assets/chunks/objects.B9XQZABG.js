const n=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { Viewport, type ViewportObject } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const selected = ref("（未选中）");
const snapshot = ref("");
const status = ref("点立方体选中它");
let viewport: Viewport | null = null;

let index = 0;

function cube(name: string, x: number): ViewportObject {
  index += 1;
  return {
    id: \`cube-\${index}\`,
    name,
    type: "mesh",
    loc: [x, 0, 0.9],
    rot: [0.35, 0.6 * index, 0],
    scale: [1.1, 1.1, 1.1],
    visible: true,
    selectable: true
  };
}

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
  }
];

function addObject() {
  const next = [...(viewport?.getObjects() ?? []), cube(\`Cube \${index + 1}\`, 1.6 * (index + 1))];
  viewport?.setObjects(next);
  viewport?.frameAll();
  status.value = \`场景里现在有 \${next.length} 个对象\`;
}

function focus() {
  viewport?.focusSelection();
  status.value = \`聚焦 \${selected.value}\`;
}

function takeSnapshot() {
  snapshot.value = viewport?.snapshot() ?? "";
  status.value = "已导出当前画面";
}

onMounted(() => {
  viewport = new Viewport({ objects, overlays: true });
  viewport.on("select", id => (selected.value = id ?? "（未选中）"));
  viewport.on("status", text => (status.value = text));
  host.value?.appendChild(viewport.root);
  requestAnimationFrame(() => viewport?.resize());
});

onBeforeUnmount(() => {
  viewport?.dispose();
  viewport = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <button type="button" class="doc-demo-btn" @click="addObject">setObjects 加一个</button>
      <button type="button" class="doc-demo-btn" @click="viewport?.frameAll()">frameAll()</button>
      <button type="button" class="doc-demo-btn" @click="focus">focusSelection()</button>
      <button type="button" class="doc-demo-btn" @click="takeSnapshot">snapshot()</button>
      <span class="doc-demo-hint">选中：{{ selected }} · {{ status }}</span>
    </div>
    <div ref="host" class="doc-demo-row" style="height: 300px" />
    <img v-if="snapshot" :src="snapshot" alt="snapshot" style="height: 72px; border-radius: 4px" />
    <p class="doc-demo-hint">
      \`select\` 事件回传对象 id；\`snapshot()\` 导出 PNG DataURL，可以直接存档或塞进 <code>img</code>。
    </p>
  </div>
</template>
`;export{n as default};
