const e=`<script setup lang="ts">
import { onMounted, ref } from "vue";
import { Checkbox } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const first = ref<Checkbox | null>(null);
const second = ref<Checkbox | null>(null);
const firstValue = ref(true);
const secondValue = ref(false);

onMounted(() => {
  first.value = new Checkbox(firstValue.value, { onChange: value => (firstValue.value = value) });
  second.value = new Checkbox(secondValue.value, { onChange: value => (secondValue.value = value) });
  host.value?.append(first.value.root, second.value.root);
});
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-row" />
    <div class="doc-demo-actions">
      <button type="button" class="doc-demo-btn" @click="first.value?.setValue(true); second.value?.setValue(true)">
        全部勾选
      </button>
      <button type="button" class="doc-demo-btn" @click="first.value?.setValue(false); second.value?.setValue(false)">
        全部取消
      </button>
      <button type="button" class="doc-demo-btn" @click="first.value?.root.focus()">聚焦第一个</button>
    </div>
    <p class="doc-demo-hint">
      当前值：{{ firstValue }} / {{ secondValue }}。setValue() 会更新勾选态并触发 onChange，适合「全选」这类批量操作。
    </p>
  </div>
</template>
`;export{e as default};
