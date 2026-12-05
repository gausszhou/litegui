const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { PropertyPanel } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const last = ref("（尚未操作）");
let panel: PropertyPanel | null = null;

onMounted(() => {
  panel = new PropertyPanel({
    showFilter: true,
    filterPlaceholder: "过滤属性…",
    sections: [
      {
        title: "混合",
        fields: [
          { key: "blend", label: "启用混合", type: "toggle", value: true },
          {
            key: "mode",
            label: "混合模式",
            type: "select",
            value: "multiply",
            options: [
              { value: "multiply", label: "Multiply" },
              { value: "screen", label: "Screen" },
            ],
            visible: values => values.blend === true,
          },
          { key: "color", label: "叠加色", type: "color", value: "#ff8800", visible: values => values.blend === true },
          {
            key: "amount",
            label: "强度",
            type: "slider",
            value: 60,
            min: 0,
            max: 100,
            unit: "%",
            visible: values => values.blend === true,
          },
        ],
      },
    ],
    onChange: (key, value) => {
      last.value = \`\${key} = \${JSON.stringify(value)}\`;
      // visible() 依据全部字段值判断，改完值要 refresh 才会重新评估
      panel?.refresh();
    },
  });
  host.value?.appendChild(panel.root);
});

onUnmounted(() => panel?.root.remove());

function resetFilter() {
  panel?.filter("");
}
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" style="max-width: 300px" />
    <div class="doc-demo-actions">
      <button type="button" class="doc-demo-btn" @click="resetFilter">filter("")</button>
    </div>
    <p class="doc-demo-hint">关掉「启用混合」后三个混合字段会隐藏；最近操作：{{ last }}</p>
  </div>
</template>
`;export{n as default};
