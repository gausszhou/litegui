const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { Button, Console } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const toolbar = ref<HTMLElement>();
const buttons: Button[] = [];
let panel: Console | null = null;

onMounted(() => {
  panel = new Console({ prompt: ">" });
  panel.addMessage("LiteGUI Console 就绪", "good");
  host.value?.appendChild(panel.root);

  for (const [label, className] of [
    ["普通日志", "msglog"],
    ["警告", "msgwarn"],
    ["错误", "msgerror"],
  ] as const) {
    const button = new Button(label, {
      size: "small",
      callback: () => panel?.addMessage(\`[\${label}] \${new Date().toLocaleTimeString()}\`, className),
    });
    buttons.push(button);
    toolbar.value?.appendChild(button.root);
  }
});

onUnmounted(() => {
  buttons.forEach(button => button.root.remove());
  panel?.root.remove();
});
<\/script>

<template>
  <div class="doc-demo">
    <div ref="toolbar" class="doc-demo-row" />
    <div ref="host" style="height: 200px" />
    <p class="doc-demo-hint">输入框里回车会把命令回显到日志；上方三个按钮分别写入 log / warn / error 三级样式。</p>
  </div>
</template>
`;export{n as default};
