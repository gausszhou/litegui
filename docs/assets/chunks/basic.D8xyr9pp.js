const n=`<script setup lang="ts">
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
      },
    });
  }
  picker.open(trigger.value!);
}

onUnmounted(() => picker?.close());
<\/script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-row">
      <button ref="trigger" type="button" class="doc-demo-btn" @click="open">选择颜色 ▾</button>
      <span
        :style="{
          display: 'inline-block',
          width: '28px',
          height: '20px',
          background: color,
          border: '1px solid var(--lg-color-border)',
          borderRadius: '3px',
        }"
      />
      <code>{{ color }}</code>
    </div>
    <p class="doc-demo-hint">最近提交：{{ last }}（拖动 hex 输入会实时 onChange，选中色板才提交）</p>
  </div>
</template>
`;export{n as default};
