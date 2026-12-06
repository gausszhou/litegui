const n=`<script setup lang="ts">
import { onUnmounted, ref } from "vue";
import { openModal } from "@gausszhou/litegui-components";
import type { Modal } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const result = ref("（尚未保存）");
const current = ref<Modal | null>(null);

function open() {
  const field = document.createElement("input");
  field.className = "lg-modal__input";
  field.value = "未命名工程";

  const instance = openModal({
    container: host.value,
    title: "重命名工程",
    body: field,
    // 自定义页脚内容：字符串按 HTML 处理，排在 actions 之前
    footer: "<span class=\\"doc-demo-label\\">自定义页脚</span>",
    initialFocus: field,
    actions: [
      { label: "取消" },
      {
        label: "保存",
        tone: "primary",
        action: () => {
          result.value = field.value || "（空）";
        }
      }
    ]
  });
  instance.root.style.position = "absolute";
  current.value = instance;
}

onUnmounted(() => {
  current.value?.close();
  current.value = null;
});
<\/script>

<template>
  <div ref="host" class="doc-demo" style="min-height: 220px">
    <div class="doc-demo-actions">
      <button type="button" @click="open">打开自定义页脚</button>
    </div>
    <p class="doc-demo-hint">{{ result }}</p>
  </div>
</template>
`;export{n as default};
