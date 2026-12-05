const n=`<script setup lang="ts">
import { onMounted, ref } from "vue";
import { icon, Toolbar } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const last = ref("（尚未操作）");

onMounted(() => {
  const toolbar = new Toolbar({
    orientation: "horizontal",
    groups: [
      {
        label: "文件",
        tools: [
          { id: "new", label: "新建", icon: icon("file", { size: 15 }) },
          { id: "open", label: "打开", icon: icon("folder", { size: 15 }) },
          { id: "save", label: "保存", icon: icon("save", { size: 15 }), shortcut: "Ctrl+S" }
        ]
      },
      {
        label: "历史",
        tools: [
          { id: "undo", label: "撤销", icon: icon("undo", { size: 15 }), type: "button" },
          { id: "redo", label: "重做", icon: icon("redo", { size: 15 }), type: "button" }
        ]
      },
      {
        label: "视图",
        tools: [
          {
            id: "zoom",
            label: "缩放",
            icon: icon("zoom-in", { size: 15 }),
            type: "dropdown",
            menu: [
              { label: "放大", shortcut: "Ctrl++", action: () => (last.value = "放大") },
              { label: "缩小", shortcut: "Ctrl+-", action: () => (last.value = "缩小") },
              { separator: true },
              { label: "适应窗口", action: () => (last.value = "适应窗口") }
            ]
          },
          { id: "grid", label: "网格", icon: icon("grid", { size: 15 }), badge: "2" }
        ]
      }
    ],
    active: "save"
  });

  toolbar.on("change", id => (last.value = \`激活：\${id}\`));
  toolbar.on("action", id => (last.value = \`动作：\${id}\`));
  host.value?.appendChild(toolbar.root);
});
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-toolbar-host" />
    <p class="doc-demo-hint">最近操作：{{ last }}</p>
  </div>
</template>
`;export{n as default};
