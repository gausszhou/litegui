const e=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { Viewport, type ViewportEditElement, type ViewportObject, type ViewportShading } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const shading = ref<ViewportShading>("solid");
const editMode = ref(false);
const element = ref<ViewportEditElement>("vertex");
const status = ref("拖动旋转、滚轮缩放");
let viewport: Viewport | null = null;

const SHADINGS: ViewportShading[] = ["wireframe", "solid", "material", "rendered"];
const ELEMENTS: ViewportEditElement[] = ["vertex", "edge", "face"];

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
  }
];

function setShading(next: ViewportShading) {
  shading.value = next;
  viewport?.setShading(next);
}

function toggleEditMode() {
  editMode.value = !editMode.value;
  viewport?.setEditMode(editMode.value);
}

function setElement(next: ViewportEditElement) {
  element.value = next;
  viewport?.setEditElementMode(next);
}

onMounted(() => {
  viewport = new Viewport({ objects, overlays: true, shading: shading.value });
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
      <button
        v-for="item in SHADINGS"
        :key="item"
        type="button"
        class="doc-demo-btn"
        :class="{ 'is-active': shading === item }"
        @click="setShading(item)"
      >
        {{ item }}
      </button>
      <button type="button" class="doc-demo-btn" :class="{ 'is-active': editMode }" @click="toggleEditMode">
        编辑模式 {{ editMode ? "开" : "关" }}
      </button>
      <button
        v-for="item in ELEMENTS"
        :key="item"
        type="button"
        class="doc-demo-btn"
        :class="{ 'is-active': element === item }"
        @click="setElement(item)"
      >
        {{ item }}
      </button>
    </div>
    <div ref="host" class="doc-demo-row" style="height: 300px" />
    <p class="doc-demo-hint">
      \`setShading()\` 换着色，\`setEditMode()\` 打开叠加层后再用 \`setEditElementMode()\` 选高亮元素。状态：{{ status }}
    </p>
  </div>
</template>
`;export{e as default};
