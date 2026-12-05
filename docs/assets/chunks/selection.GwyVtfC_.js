const e=`<script setup lang="ts">
import { onMounted, ref } from "vue";
import { List } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const selected = ref("（未选择）");

onMounted(() => {
  const list = new List("doc-list-selection", ["Alpha", "Beta", "Gamma", "Delta"], {
    callback: element => {
      selected.value = element.dataset.value ?? "";
    }
  });
  host.value?.appendChild(list.root);
});
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-list-host" />
    <div class="doc-demo-actions">
      <button type="button" class="doc-demo-btn" @click="selected = '（已清空）'">清空显示</button>
    </div>
    <p class="doc-demo-hint">选中：{{ selected }}。选中态是 \`lg-is-selected\` 加 \`aria-selected\`，样式由使用方覆盖。</p>
  </div>
</template>
`;export{e as default};
