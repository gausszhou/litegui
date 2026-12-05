const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { Button, Panel } from "@gausszhou/litegui-components";

type Action = "setTitle" | "add" | "clear" | "hide" | "show";

const host = ref<HTMLElement>();
const actions: Action[] = ["setTitle", "add", "clear", "hide", "show"];
let panel: Panel | null = null;
let counter = 0;

function perform(action: Action) {
  if (!panel) return;
  if (action === "setTitle") panel.setTitle(\`标题 \${++counter}\`);
  if (action === "add") panel.add(new Button(\`追加的按钮 \${++counter}\`));
  if (action === "clear") panel.clear();
  if (action === "hide") panel.hide();
  if (action === "show") panel.show();
}

onMounted(() => {
  panel = new Panel({ title: "方法演示", height: 150 });
  panel.add(new Button("初始内容"));
  host.value?.appendChild(panel.root);
});

onUnmounted(() => {
  panel?.close();
  panel = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <button v-for="action in actions" :key="action" type="button" @click="perform(action)">
        {{ action }}()
      </button>
    </div>
    <div ref="host" />
    <p class="doc-demo-hint">
      \`clear()\` 只清内容，\`hide()\` / \`show()\` 只改 \`display\`，\`close()\` 才会把面板移出 DOM。
    </p>
  </div>
</template>
`;export{n as default};
