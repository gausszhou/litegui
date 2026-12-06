const n=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { NodeGraph, type NodeGraphContextMenuPayload, type NodeGraphNode } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const hint = ref("右键节点或空白处");
const query = ref("");
let graph: NodeGraph | null = null;

const nodes: NodeGraphNode[] = [
  {
    id: "color",
    title: "Color Ramp",
    x: 40,
    y: 60,
    color: "#5b7d5b",
    outputs: [{ id: "out", name: "Color" }],
    data: { badge: "3 stops", swatches: ["#f0a030", "#7fb3d5", "#2e2e2e"] }
  },
  {
    id: "noise",
    title: "Noise",
    x: 40,
    y: 220,
    color: "#5b6f8d",
    outputs: [{ id: "fac", name: "Fac" }],
    data: { badge: "fBm", swatches: ["#9aa4b0", "#4a4a4a", "#2e2e2e"] }
  },
  {
    id: "mix",
    title: "Mix",
    x: 320,
    y: 140,
    color: "#8d6a4f",
    inputs: [{ id: "a", name: "Color" }, { id: "b", name: "Fac" }],
    outputs: [{ id: "out", name: "Result" }],
    data: { badge: "0.5" }
  }
];

function onContextMenu(payload: NodeGraphContextMenuPayload) {
  hint.value = payload.node
    ? \`右键 \${payload.node.title} @ world(\${Math.round(payload.worldX)}, \${Math.round(payload.worldY)})\`
    : \`右键空白 @ world(\${Math.round(payload.worldX)}, \${Math.round(payload.worldY)})\`;
}

function runSearch() {
  const matched = graph?.search(query.value) ?? [];
  graph?.highlight(matched.map((node) => node.id), true);
  hint.value = query.value ? \`命中 \${matched.length} 个节点\` : "已清除高亮";
}

onMounted(() => {
  graph = new NodeGraph({
    nodes,
    links: [
      { from: "color", fromPort: "out", to: "mix", toPort: "a" },
      { from: "noise", fromPort: "fac", to: "mix", toPort: "b" }
    ],
    onContextMenu,
    renderBody: (node, body) => {
      const swatches = (node.data?.swatches as string[] | undefined) ?? [];
      const row = document.createElement("div");
      row.style.display = "flex";
      row.style.gap = "3px";
      row.style.marginBottom = "5px";
      for (const color of swatches) {
        const chip = document.createElement("span");
        chip.style.cssText = \`width:14px;height:14px;border-radius:3px;background:\${color};box-shadow:inset 0 0 0 1px rgba(0,0,0,.35)\`;
        row.appendChild(chip);
      }
      body.appendChild(row);
    }
  });
  graph.appendTo(host.value!);
  graph.fitView();
});

onBeforeUnmount(() => graph?.destroy());
<\/script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <input v-model="query" class="doc-demo-input" placeholder="搜索节点 / 端口" @input="runSearch" />
      <button type="button" class="doc-demo-btn" @click="query = ''; runSearch()">清除</button>
    </div>
    <div ref="host" class="doc-demo-node-graph doc-demo-node-graph--tall" />
    <p class="doc-demo-hint">{{ hint }}</p>
  </div>
</template>
`;export{n as default};
