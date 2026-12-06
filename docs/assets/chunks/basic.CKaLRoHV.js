const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { SearchBox } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const query = ref("");
let box: SearchBox | null = null;

onMounted(() => {
  box = new SearchBox("", {
    placeholder: "搜索组件…",
    callback: (value: string) => {
      query.value = value;
    },
  });
  host.value?.appendChild(box.root);
});

onUnmounted(() => box?.root.remove());
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-row" />
    <p class="doc-demo-hint">输入后按 Enter 或失焦提交，callback 收到：{{ query || "（空）" }}</p>
  </div>
</template>
`;export{n as default};
