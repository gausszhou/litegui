<script setup lang="ts">
import { onUnmounted, ref } from "vue";
import { ColorPicker } from "@gausszhou/litegui-components";

const trigger = ref<HTMLElement>();
const color = ref("#ff8800");
const last = ref("（尚未提交）");
let picker: ColorPicker | null = null;

function open() {
  if (!picker) {
    picker = new ColorPicker({
      value: color.value,
      onChange: next => (color.value = next),
      onCommit: next => {
        color.value = next;
        last.value = next;
      }
    });
  }
  picker.open(trigger.value!);
}

onUnmounted(() => picker?.close());
</script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-row">
      <button ref="trigger" type="button" @click="open">选择颜色 ▾</button>
      <span class="doc-swatch" :style="{ background: color }" />
      <code>{{ color }}</code>
    </div>
    <p class="doc-demo-hint">最近提交：{{ last }}</p>
  </div>
</template>
