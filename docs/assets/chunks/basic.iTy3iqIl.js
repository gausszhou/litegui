const n=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { NodeGraph, type NodeGraphNode } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const log = ref("拖动节点、拖端口连线试试");
let graph: NodeGraph | null = null;

const nodes: NodeGraphNode[] = [
  { id: "image", title: "Image", x: 40, y: 60, color: "#4f7d5b", outputs: [{ id: "image", name: "Image" }] },
  {
    id: "blur",
    title: "Blur",
    x: 280,
    y: 120,
    color: "#5b6f8d",
    inputs: [{ id: "in", name: "Image" }],
    outputs: [{ id: "out", name: "Image" }]
  },
  { id: "output", title: "Composite", x: 520, y: 60, color: "#8d6a4f", inputs: [{ id: "in", name: "Result" }] }
];

onMounted(() => {
  graph = new NodeGraph({
    nodes,
    links: [{ from: "image", fromPort: "image", to: "blur", toPort: "in" }]
  });
  graph.on("connect", (payload: { accepted: boolean }) => {
    log.value = payload.accepted ? "已建立连线" : "重复或非法的连线被忽略";
  });
  graph.on("change", (next: { nodes: NodeGraphNode[]; links: unknown[] }) => {
    log.value = \`\${next.nodes.length} 个节点 / \${next.links.length} 条连线\`;
  });
  graph.appendTo(host.value!);
  graph.fitView();
});

onBeforeUnmount(() => graph?.destroy());
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-node-graph" />
    <p class="doc-demo-hint">{{ log }}</p>
  </div>
</template>
`;export{n as default};
