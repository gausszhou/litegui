const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { LineEditor } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const points = ref("[[0, 0.2], [1, 0.8]]");
const log = ref<string[]>([]);
let editor: LineEditor | null = null;

function record(text: string) {
  log.value = [text, ...log.value].slice(0, 4);
}

function readPoints(): string {
  if (!editor) return "";
  return JSON.stringify(editor.value.map(point => point.map(value => Number(value.toFixed(2)))));
}

onMounted(() => {
  editor = new LineEditor([[0, 0.2], [1, 0.8]], { width: 340, height: 110, show_samples: 6 });
  // 没有传 options.callback 时，拖拽会派发 change 事件
  editor.on("change", () => {
    points.value = readPoints();
  });
  host.value?.appendChild(editor.root);
});

onUnmounted(() => editor?.root.remove());

function addPoint() {
  editor?.addValue([0.5, 0.9]);
  points.value = readPoints();
  record("addValue([0.5, 0.9])");
}

function readAt() {
  record(\`getValueAt(0.5) = \${editor?.getValueAt(0.5).toFixed(3)}\`);
}

function resample() {
  record(\`resample(4) = \${JSON.stringify(editor?.resample(4).map(value => Number(value.toFixed(2))))}\`);
}
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-row" />
    <div class="doc-demo-actions">
      <button type="button" class="doc-demo-btn" @click="addPoint">addValue([0.5, 0.9])</button>
      <button type="button" class="doc-demo-btn" @click="readAt">getValueAt(0.5)</button>
      <button type="button" class="doc-demo-btn" @click="resample">resample(4)</button>
    </div>
    <p class="doc-demo-hint">当前关键点：{{ points }}</p>
    <ul class="doc-demo-log">
      <li v-for="entry in log" :key="entry">{{ entry }}</li>
    </ul>
  </div>
</template>
`;export{n as default};
