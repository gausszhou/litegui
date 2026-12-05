const n=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { icon, Toolbar } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const log = ref<string[]>([]);
const saved = ref(false);
let toolbar: Toolbar | null = null;

function record(text: string) {
  log.value = [text, ...log.value].slice(0, 5);
}

onMounted(() => {
  toolbar = new Toolbar({
    orientation: "horizontal",
    groups: [
      {
        label: "文件",
        tools: [
          { id: "save", label: "保存", icon: icon("save", { size: 15 }), badge: "2" },
          { id: "sync", label: "同步", icon: icon("refresh", { size: 15 }), disabled: true }
        ]
      },
      {
        label: "工具",
        tools: [{ id: "brush", label: "画笔", icon: icon("star", { size: 15 }) }]
      }
    ]
  });

  toolbar.on("change", id => record(\`change：\${id}\`));
  toolbar.on("action", id => record(\`action：\${id}\`));
  host.value?.appendChild(toolbar.root);
});

function toggleSaved() {
  saved.value = !saved.value;
  // 只改一个工具的状态，不重建整条工具条
  toolbar?.updateTool("save", { badge: saved.value ? undefined : "2" });
  toolbar?.setActive(saved.value ? "save" : null);
  record(saved.value ? "updateTool：清掉角标并激活" : "updateTool：恢复角标");
}

function disableSync() {
  toolbar?.updateTool("sync", { disabled: false });
  record("同步已启用（updateTool）");
  const button = toolbar?.getToolElement("sync");
  if (button) button.dataset.touched = "1";
}

onBeforeUnmount(() => {
  toolbar?.root.remove();
  toolbar = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <button type="button" class="doc-demo-btn" @click="toggleSaved">toggle updateTool</button>
      <button type="button" class="doc-demo-btn" @click="disableSync">启用「同步」</button>
    </div>
    <div ref="host" class="doc-demo-toolbar-host" />
    <p class="doc-demo-hint">
      角标、禁用、激活都能用 \`updateTool(id, patch)\` 增量改，不用重建；\`getToolElement(id)\` 取按钮元素挂自己的属性。
    </p>
    <ul class="doc-demo-log">
      <li v-for="entry in log" :key="entry">{{ entry }}</li>
    </ul>
  </div>
</template>
`;export{n as default};
