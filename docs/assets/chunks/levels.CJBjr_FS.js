const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { Button, Console } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const toolbar = ref<HTMLElement>();
const buttons: Button[] = [];
let panel: Console | null = null;
let progress = 0;
let handle: { update: (value: string) => void } | null = null;

onMounted(() => {
  panel = new Console({ prompt: ">" });
  handle = panel.addMessage("进度 0%", "msglog");
  host.value?.appendChild(panel.root);

  const actions: Array<[string, () => void]> = [
    ["log()", () => panel?.log("普通日志")],
    ["warn()", () => panel?.warn("警告")],
    ["error()", () => panel?.error("错误")],
    [
      "update()",
      () => {
        progress = Math.min(progress + 25, 100);
        handle?.update(\`进度 \${progress}%\`);
      },
    ],
    ["clear()", () => panel?.clear()],
  ];

  for (const [label, action] of actions) {
    const button = new Button(label, { size: "small", callback: action });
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
    <div ref="host" style="height: 180px" />
    <p class="doc-demo-hint">addMessage() 返回 { update() } 句柄，可以原地刷新同一条日志（示例里的进度行）。</p>
  </div>
</template>
`;export{n as default};
