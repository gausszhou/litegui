const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { Dragger } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const value = ref(0);
const log = ref<string[]>([]);
let dragger: Dragger | null = null;

function record(text: string) {
  log.value = [text, ...log.value].slice(0, 4);
}

onMounted(() => {
  dragger = new Dragger(0, { min: -100, max: 100, step: 1, precision: 0, horizontal: true });
  dragger.input.addEventListener("change", () => {
    value.value = dragger!.getValue();
    record(\`change → \${value.value}\`);
  });
  // 拖拽开始/结束是派发在 root 上的 DOM 事件
  dragger.root.addEventListener("start_dragging", () => record("start_dragging"));
  dragger.root.addEventListener("stop_dragging", () => record("stop_dragging"));
  host.value?.appendChild(dragger.root);
});

onUnmounted(() => dragger?.root.remove());
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-row" />
    <p class="doc-demo-label">当前值：{{ value }}（horizontal 只取横向位移；滚轮每次 ±1 个 step）</p>
    <ul class="doc-demo-log">
      <li v-for="entry in log" :key="entry">{{ entry }}</li>
    </ul>
  </div>
</template>
`;export{n as default};
