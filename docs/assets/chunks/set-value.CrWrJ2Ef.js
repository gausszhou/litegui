const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { SearchBox } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const query = ref("（空）");
let box: SearchBox | null = null;

onMounted(() => {
  box = new SearchBox("", {
    placeholder: "搜索组件…",
    callback: (value: string) => {
      query.value = value || "（空）";
    },
  });
  host.value?.appendChild(box.root);
});

onUnmounted(() => box?.root.remove());

function setQuery(value: string) {
  box?.setValue(value);
}
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-row" />
    <div class="doc-demo-actions">
      <button type="button" class="doc-demo-btn" @click="setQuery('button')">setValue("button")</button>
      <button type="button" class="doc-demo-btn" @click="setQuery('')">setValue("")</button>
      <button type="button" class="doc-demo-btn" @click="query = box?.getValue() || '（空）'">getValue()</button>
    </div>
    <p class="doc-demo-hint">当前值：{{ query }}（setValue 写值后会派发原生 change，callback 随之触发）</p>
  </div>
</template>
`;export{n as default};
