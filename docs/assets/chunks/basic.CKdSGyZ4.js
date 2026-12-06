const n=`<script setup lang="ts">
import { onUnmounted, ref } from "vue";
import { openModal } from "@gausszhou/litegui-components";
import type { Modal } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const status = ref("（尚未打开）");
const current = ref<Modal | null>(null);

function open() {
  const instance = openModal({
    // 文档里把遮罩挂进示例容器；应用里省略 container 即挂到 document.body
    container: host.value,
    title: "导出设置",
    subtitle: "PNG · 2×",
    body: "<p>将导出当前画板的 2 倍尺寸 PNG。</p>",
    actions: [
      { label: "取消" },
      {
        label: "导出",
        tone: "primary",
        action: () => {
          status.value = "已确认导出";
        }
      }
    ]
  });
  // 默认是铺满视口的 fixed 遮罩；这里收进示例框，便于同时看到页面
  instance.root.style.position = "absolute";
  // 关闭原因：action / escape / backdrop / close-button / manual
  instance.on("close", (reason) => {
    status.value = \`关闭原因：\${reason}\`;
  });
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
      <button type="button" @click="open">打开 Modal</button>
    </div>
    <p class="doc-demo-hint">{{ status }}</p>
  </div>
</template>
`;export{n as default};
