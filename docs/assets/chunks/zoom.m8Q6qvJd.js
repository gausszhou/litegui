const n=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { NodeGraph, type NodeGraphNode } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const zoom = ref("1.00");
const pan = ref("0, 0");
let graph: NodeGraph | null = null;

const nodes: NodeGraphNode[] = [
  { id: "a", title: "Texture", x: 40, y: 40, outputs: [{ id: "out", name: "Color" }] },
  { id: "b", title: "Mix", x: 300, y: 160, inputs: [{ id: "a", name: "A" }, { id: "b", name: "B" }], outputs: [{ id: "out", name: "Color" }] },
  { id: "c", title: "Emission", x: 560, y: 80, inputs: [{ id: "in", name: "Color" }] }
];

function sync() {
  if (!graph) return;
  const view = graph.getView();
  zoom.value = view.zoom.toFixed(2);
  pan.value = \`\${Math.round(view.pan.x)}, \${Math.round(view.pan.y)}\`;
}

onMounted(() => {
  graph = new NodeGraph({ nodes, links: [{ from: "a", fromPort: "out", to: "b", toPort: "a" }] });
  graph.on("zoom", sync);
  graph.on("pan", sync);
  graph.appendTo(host.value!);
  graph.fitView();
  sync();
});

onBeforeUnmount(() => graph?.destroy());
<\/script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <button type="button" class="doc-demo-btn" @click="graph?.fitView(); sync()">fitView()</button>
      <button type="button" class="doc-demo-btn" @click="graph?.zoomIn(); sync()">zoomIn()</button>
      <button type="button" class="doc-demo-btn" @click="graph?.zoomOut(); sync()">zoomOut()</button>
      <button type="button" class="doc-demo-btn" @click="graph?.zoomTo(1); sync()">zoomTo(1)</button>
      <button type="button" class="doc-demo-btn" @click="graph?.centerOn('b'); sync()">centerOn('b')</button>
    </div>
    <div ref="host" class="doc-demo-node-graph doc-demo-node-graph--tall" />
    <p class="doc-demo-hint">zoom {{ zoom }} · pan {{ pan }}（滚轮缩放以指针为锚点，空白处拖动平移，空格 + 拖动同样可平移）</p>
  </div>
</template>
`;export{n as default};
