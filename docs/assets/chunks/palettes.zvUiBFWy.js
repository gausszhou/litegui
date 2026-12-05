const n=`<script setup lang="ts">
import { onUnmounted, ref } from "vue";
import { ColorPicker } from "@gausszhou/litegui-components";

const trigger = ref<HTMLElement>();
const preview = ref("#3498db");
const committed = ref("（尚未提交）");
let picker: ColorPicker | null = null;

function open() {
  if (!picker) {
    picker = new ColorPicker({
      value: preview.value,
      palettes: [
        { title: "品牌", colors: ["#880000", "#b34700", "#c77d1f"] },
        { title: "灰阶", colors: ["#000000", "#555555", "#aaaaaa", "#ffffff"] },
      ],
      recent: ["#e74c3c", "#2ecc71"],
      closeOnPick: false,
      onChange: next => (preview.value = next),
      onCommit: next => {
        preview.value = next;
        committed.value = next;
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
      <button ref="trigger" type="button" class="doc-demo-btn" @click="open">自定义色板 ▾</button>
      <span
        :style="{
          display: 'inline-block',
          width: '28px',
          height: '20px',
          background: preview,
          border: '1px solid var(--lg-color-border)',
          borderRadius: '3px',
        }"
      />
      <code>{{ preview }}</code>
    </div>
    <p class="doc-demo-hint">closeOnPick=false 时选色不关闭浮层；recent 会记录最近 8 个提交过的颜色。最近提交：{{ committed }}</p>
  </div>
</template>
`;export{n as default};
