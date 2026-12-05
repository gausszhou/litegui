const e=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { Outliner, type OutlinerNode, type OutlinerToggle } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const log = ref<string[]>([]);
let outliner: Outliner | null = null;

function record(text: string) {
  log.value = [text, ...log.value].slice(0, 5);
}

/** 行内开关由应用定义：键名对应节点 toggles 上的字段 */
const toggles: OutlinerToggle[] = [
  { key: "solo", onIcon: "play", offIcon: "pause", title: "独奏" },
  { key: "visible", onIcon: "eye", offIcon: "eye-off", title: "可见" }
];

const nodes: OutlinerNode[] = [
  { id: "drums", label: "鼓组", toggles: { solo: false, visible: true } },
  { id: "bass", label: "贝斯", toggles: { solo: false, visible: true } },
  { id: "keys", label: "键盘", toggles: { solo: true, visible: false } },
  { id: "vocal", label: "人声", toggles: { solo: false, visible: true } }
];

/** 拖拽重排：组件只给位置，数据由应用自己移 */
function reorder(dragId: string, targetId: string, position: "before" | "after" | "inside") {
  const from = nodes.findIndex(node => node.id === dragId);
  const to = nodes.findIndex(node => node.id === targetId);
  if (from < 0 || to < 0) return;
  const [moved] = nodes.splice(from, 1);
  nodes.splice(position === "before" ? to : to + 1, 0, moved);
  outliner?.setNodes([...nodes]);
  record(\`\${dragId} → \${targetId}（\${position}）\`);
}

onMounted(() => {
  outliner = new Outliner({
    nodes,
    toggles,
    draggable: true,
    renamable: true,
    onToggle: (node, key, value) => {
      const target = nodes.find(entry => entry.id === node.id);
      if (target?.toggles) target.toggles[key] = value;
      record(\`\${node.label}.\${key} = \${value}\`);
    },
    onRename: (node, label) => {
      node.label = label;
      record(\`重命名 → \${label}\`);
    },
    onReorder: reorder
  });
  host.value?.appendChild(outliner.root);
});

onBeforeUnmount(() => {
  outliner?.root.remove();
  outliner = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-outliner-host" />
    <p class="doc-demo-hint">
      自定义开关（独奏 / 可见）、双击重命名、拖动行重排；\`onReorder\` 只给目标位置，节点顺序由应用改。
    </p>
    <ul class="doc-demo-log">
      <li v-for="entry in log" :key="entry">{{ entry }}</li>
    </ul>
  </div>
</template>
`;export{e as default};
