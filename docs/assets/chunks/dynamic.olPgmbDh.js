const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { ComplexList } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const log = ref<string[]>([]);
let list: ComplexList | null = null;
let counter = 0;

function record(text: string) {
  log.value = [text, ...log.value].slice(0, 4);
}

onMounted(() => {
  list = new ComplexList({ height: 150 });
  list.onItemSelected = (item: { name: string }) => record(\`onItemSelected → \${item.name}\`);
  list.onItemRemoved = (item: { name: string }, elem: HTMLElement) => {
    elem.remove();
    record(\`onItemRemoved → \${item.name}\`);
  };
  // 注意：第三个参数 enabled 目前恒为 false，需要判断状态请读 class
  list.onItemToggled = (item: { name: string }, elem: HTMLElement) =>
    record(\`onItemToggled → \${item.name}：\${elem.classList.contains("lg-is-enabled")}\`);
  host.value?.appendChild(list.root);
});

onUnmounted(() => list?.root.remove());

function addItem() {
  counter += 1;
  const name = \`图层 \${counter}\`;
  list?.addItem({ name }, name, true, true);
  record(\`addItem → \${name}\`);
}

function clear() {
  list?.clear();
  record("clear()");
}
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" style="max-width: 260px" />
    <p class="doc-demo-label">列表初始为空，点 addItem() 添加条目后再点条目上的开关或删除按钮。</p>
    <div class="doc-demo-actions">
      <button type="button" class="doc-demo-btn" @click="addItem">addItem()</button>
      <button type="button" class="doc-demo-btn" @click="clear">clear()</button>
    </div>
    <ul class="doc-demo-log">
      <li v-for="entry in log" :key="entry">{{ entry }}</li>
    </ul>
  </div>
</template>
`;export{n as default};
