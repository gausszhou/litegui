const e=`<script setup lang="ts">
import { onMounted, ref } from "vue";
import { Outliner, type OutlinerNode } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const last = ref("（尚未操作）");

const swatch = (color: string) => (canvas: HTMLCanvasElement) => {
  const context = canvas.getContext("2d");
  if (!context) return;
  context.fillStyle = color;
  context.fillRect(0, 0, canvas.width, canvas.height);
};

const nodes: OutlinerNode[] = [
  {
    id: "scene",
    label: "场景",
    icon: "layers",
    toggles: { visible: true, locked: false },
    children: [
      { id: "sky", label: "天空", paintThumb: swatch("#3d5a80"), toggles: { visible: true, locked: false } },
      { id: "hills", label: "远山", paintThumb: swatch("#6b705c"), toggles: { visible: true, locked: true } },
      {
        id: "hero",
        label: "角色",
        paintThumb: swatch("#e07a5f"),
        badge: "3",
        toggles: { visible: true, locked: false },
        children: [
          { id: "body", label: "身体", paintThumb: swatch("#f2cc8f"), toggles: { visible: true, locked: false } },
          { id: "head", label: "头部", paintThumb: swatch("#f4a261"), toggles: { visible: false, locked: false } }
        ]
      }
    ]
  },
  { id: "fx", label: "辉光效果", icon: "star", toggles: { visible: false, locked: false } }
];

onMounted(() => {
  const outliner = new Outliner({
    nodes,
    showFilter: true,
    thumbnails: true,
    renamable: true,
    selection: "multiple",
    onSelect: (ids, node) => (last.value = \`选中 \${ids.length} 项\${node ? \`：\${node.label}\` : ""}\`),
    onToggle: (node, key, value) => (last.value = \`\${node.label} \${key} = \${value}\`),
    onRename: (node, label) => (last.value = \`重命名 → \${label}\`)
  });
  host.value?.appendChild(outliner.root);
});
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-outliner-host" />
    <p class="doc-demo-hint">最近操作：{{ last }}（双击重命名，Ctrl/Cmd 点击多选）</p>
  </div>
</template>
`;export{e as default};
