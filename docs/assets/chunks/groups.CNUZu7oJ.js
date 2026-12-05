const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { ComplexList } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const log = ref<string[]>([]);
let list: ComplexList | null = null;

function record(text: string) {
  log.value = [text, ...log.value].slice(0, 4);
}

onMounted(() => {
  list = new ComplexList({ height: 160 });
  list.addTitle("快捷操作");
  const actions = [
    { label: "导入模型…", hint: "glTF / OBJ" },
    { label: "导出截图…", hint: "PNG" },
    { label: "清空场景", hint: "不可撤销" },
  ];
  for (const action of actions) {
    list.addHTML(
      \`<span class="doc-demo-label" style="margin-right: 8px">\${action.hint}</span>\${action.label}\`,
      () => record(\`点击：\${action.label}\`),
    );
  }
  host.value?.appendChild(list.root);
});

onUnmounted(() => list?.root.remove());

function clear() {
  list?.clear();
  record("clear()");
}
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" style="max-width: 260px" />
    <div class="doc-demo-actions">
      <button type="button" class="doc-demo-btn" @click="clear">clear()</button>
    </div>
    <ul class="doc-demo-log">
      <li v-for="entry in log" :key="entry">{{ entry }}</li>
    </ul>
  </div>
</template>
`;export{n as default};
