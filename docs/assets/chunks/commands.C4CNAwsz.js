const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { Console } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const last = ref("（尚未执行）");
let panel: Console | null = null;

const commands = ["help", "add cube", "delete all", "clear"];

onMounted(() => {
  panel = new Console({ prompt: ">" });
  panel.addMessage("输入 help / add / delete 后按 Tab 补全，↑/↓ 翻历史", "msglog");
  panel.onProcessCommand = (command: string) => {
    last.value = command || "（空）";
    panel?.addMessage(\`执行：\${command || "（空命令）"}\`, "msglog");
  };
  panel.onAutocomplete = (value: string) => {
    const keyword = value.trim();
    if (!keyword) return value;
    return commands.find(command => command.startsWith(keyword)) ?? value;
  };
  host.value?.appendChild(panel.root);
});

onUnmounted(() => panel?.root.remove());
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" style="height: 200px" />
    <p class="doc-demo-hint">最近一条命令：{{ last }}（\`onProcessCommand\` 接管回车，\`onAutocomplete\` 接管 Tab）</p>
  </div>
</template>
`;export{n as default};
