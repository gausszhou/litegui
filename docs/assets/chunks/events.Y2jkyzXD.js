const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { NumberField } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const log = ref<string[]>([]);
let field: NumberField | null = null;

function record(text: string) {
  log.value = [text, ...log.value].slice(0, 6);
}

onMounted(() => {
  field = new NumberField({
    value: 8,
    min: 0,
    max: 64,
    step: 1,
    precision: 0,
    width: 96,
    title: "半径",
    onChange: (next, meta) => record(\`onChange(\${next}, live=\${meta.live})\`),
    onCommit: next => record(\`onCommit(\${next})\`),
  });
  // 也可以走事件总线：change 载荷为 { value, live }，commit 载荷为 number
  field.on("change", payload => record(\`change 事件 \${JSON.stringify(payload)}\`));
  field.on("commit", value => record(\`commit 事件 \${value}\`));
  host.value?.appendChild(field.root);
});

onUnmounted(() => {
  field?.removeAllListeners();
  field?.root.remove();
});
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-row" />
    <p class="doc-demo-hint">拖拽过程中只发 live 的 change，松开 / Enter / blur 才提交。</p>
    <ul class="doc-demo-log">
      <li v-for="entry in log" :key="entry">{{ entry }}</li>
    </ul>
  </div>
</template>
`;export{n as default};
