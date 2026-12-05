const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { ComplexList } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const selected = ref("（未选择）");
let list: ComplexList | null = null;

onMounted(() => {
  list = new ComplexList({ height: 200 });
  list.addTitle("图层");
  for (const name of ["背景", "角色", "特效"]) {
    list.addItem({ name }, name, true);
  }
  list.onItemSelected = (item: { name: string }) => {
    selected.value = item.name;
  };
  host.value?.appendChild(list.root);
});

onUnmounted(() => list?.root.remove());
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" style="max-width: 260px" />
    <p class="doc-demo-hint">当前选中：{{ selected }}</p>
  </div>
</template>
`;export{n as default};
