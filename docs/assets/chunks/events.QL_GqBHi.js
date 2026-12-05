const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { Button } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const log = ref<string[]>([]);
const clickable = ref<Button | null>(null);

function record(text: string) {
  log.value = [\`\${new Date().toLocaleTimeString()} \${text}\`, ...log.value].slice(0, 5);
}

onMounted(() => {
  const button = new Button("保存", {
    callback: () => record("callback 触发")
  });
  button.on("click", () => record("click 事件触发"));
  clickable.value = button;
  host.value?.appendChild(button.root);
});

onUnmounted(() => clickable.value?.root.remove());
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-row" />
    <p class="doc-demo-hint">点一次按钮会依次触发 callback 与 click 事件；也可以用 <code>button.click()</code> 程序化触发。</p>
    <button type="button" class="doc-demo-btn" @click="clickable?.click()">button.click()</button>
    <ul class="doc-demo-log">
      <li v-for="entry in log" :key="entry">{{ entry }}</li>
    </ul>
  </div>
</template>
`;export{n as default};
