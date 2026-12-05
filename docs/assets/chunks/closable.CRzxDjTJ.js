const n=`<script setup lang="ts">
import { onUnmounted, ref } from "vue";
import { openModal } from "@gausszhou/litegui-components";
import type { Modal } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const closable = ref(true);
const closeOnBackdrop = ref(true);
const closeOnEscape = ref(true);
const log = ref<string[]>([]);
const current = ref<Modal | null>(null);

function record(text: string) {
  log.value = [\`\${new Date().toLocaleTimeString()} \${text}\`, ...log.value].slice(0, 4);
}

function open() {
  const instance = openModal({
    container: host.value,
    title: "关闭策略",
    body: "<p>点遮罩、按 Esc 或点右上角 × 试着关闭。</p>",
    closable: closable.value,
    closeOnBackdrop: closeOnBackdrop.value,
    closeOnEscape: closeOnEscape.value,
    actions: [{ label: "关闭" }]
  });
  instance.root.style.position = "absolute";
  instance.on("close", (reason) => {
    record(\`close：\${reason}\`);
  });
  current.value = instance;
}

onUnmounted(() => {
  current.value?.close();
  current.value = null;
});
<\/script>

<template>
  <div ref="host" class="doc-demo" style="min-height: 220px">
    <div class="doc-demo-actions">
      <button type="button" @click="open">打开 Modal</button>
      <label class="doc-demo-check"><input v-model="closable" type="checkbox" /> closable</label>
      <label class="doc-demo-check"><input v-model="closeOnBackdrop" type="checkbox" /> closeOnBackdrop</label>
      <label class="doc-demo-check"><input v-model="closeOnEscape" type="checkbox" /> closeOnEscape</label>
    </div>
    <ul class="doc-demo-log">
      <li v-for="entry in log" :key="entry">{{ entry }}</li>
    </ul>
  </div>
</template>
`;export{n as default};
