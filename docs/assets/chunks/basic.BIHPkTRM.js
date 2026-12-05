const e=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { PropertyPanel } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const last = ref("（尚未操作）");
let panel: PropertyPanel | null = null;

onMounted(() => {
  panel = new PropertyPanel({
    sections: [
      {
        title: "变换",
        fields: [
          { key: "x", label: "X", type: "number", value: 120, min: -999, max: 999, unit: "px", defaultValue: 0 },
          { key: "y", label: "Y", type: "number", value: 64, min: -999, max: 999, unit: "px", defaultValue: 0 },
          { key: "position", label: "位置", type: "vector", value: [120, 64, 0], components: 3, step: 1 },
          { key: "scale", label: "缩放", type: "slider", value: 1, min: 0.1, max: 4, step: 0.05, precision: 2 },
        ],
      },
      {
        title: "外观",
        fields: [
          { key: "fill", label: "填充", type: "color", value: "#ff8800" },
          {
            key: "blend",
            label: "混合",
            type: "select",
            value: "normal",
            options: [
              { value: "normal", label: "Normal" },
              { value: "multiply", label: "Multiply" },
              { value: "screen", label: "Screen" },
            ],
          },
          { key: "visible", label: "可见", type: "toggle", value: true },
          { key: "note", label: "备注", type: "text", value: "球体", placeholder: "图层备注" },
        ],
      },
      {
        title: "信息",
        collapsed: true,
        fields: [
          { key: "size", label: "体积", type: "readonly", value: "1.2 MB" },
          { key: "hint", label: "提示", type: "readonly", value: "只读字段示例" },
        ],
      },
    ],
    onChange: (key, value, meta) => (last.value = \`\${key} = \${JSON.stringify(value)}（\${meta.live ? "live" : "commit"}）\`),
    onCommit: (key, value) => (last.value = \`提交 \${key} = \${JSON.stringify(value)}\`),
  });
  host.value?.appendChild(panel.root);
});

onUnmounted(() => panel?.root.remove());
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" style="max-width: 300px" />
    <p class="doc-demo-hint">最近操作：{{ last }}（分组标题可点击折叠，第三个分组默认收起）</p>
  </div>
</template>
`;export{e as default};
