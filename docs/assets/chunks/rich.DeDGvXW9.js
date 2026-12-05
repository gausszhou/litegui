const e=`<script setup lang="ts">
import { onMounted, ref } from "vue";
import { List } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const selected = ref("（未选择）");

onMounted(() => {
  const list = new List(
    "doc-list-rich",
    [
      { label: "Hero_Mesh", id: "item-hero" },
      { label: "Hero_Rig", id: "item-rig" },
      { label: "Crate", id: "item-crate" }
    ],
    {
      callback: element => {
        selected.value = element.dataset.value ?? "";
      }
    }
  );
  host.value?.appendChild(list.root);
});
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-list-host" />
    <p class="doc-demo-hint">选中：{{ selected }}。传对象可以让每一项带自己的 \`id\`，值取 \`value ?? label\`。</p>
  </div>
</template>
`;export{e as default};
