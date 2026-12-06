const n=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { icon, Toolbar } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const last = ref("（尚未操作）");
let toolbar: Toolbar | null = null;

onMounted(() => {
  toolbar = new Toolbar({
    orientation: "vertical",
    title: "工具",
    active: "select",
    groups: [
      {
        tools: [
          { id: "select", label: "选择", icon: icon("hand", { size: 16 }) },
          { id: "move", label: "移动", icon: icon("drag", { size: 16 }) },
          { id: "zoom", label: "缩放", icon: icon("zoom-in", { size: 16 }) }
        ]
      },
      {
        tools: [
          { id: "small", label: "小号", icon: icon("star", { size: 16 }), size: "small" },
          { id: "default", label: "默认", icon: icon("star", { size: 16 }), size: "default" },
          { id: "large", label: "大号", icon: icon("star", { size: 16 }), size: "large" }
        ]
      }
    ]
  });
  toolbar.on("change", id => (last.value = \`激活 \${id}\`));
  host.value?.appendChild(toolbar.root);
});

onBeforeUnmount(() => {
  toolbar?.root.remove();
  toolbar = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-row" />
    <p class="doc-demo-hint">
      纵向工具轨：组间自动有分隔线，\`size\` 决定图标档位。当前：{{ last }}
    </p>
  </div>
</template>
`;export{n as default};
