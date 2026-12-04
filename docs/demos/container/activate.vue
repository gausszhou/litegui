<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { Button, Container, Dialog, Panel } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const status = ref("容器未激活，Dialog 默认挂到页面");
let container: Container | null = null;
let dialog: Dialog | null = null;
let deactivate: (() => void) | null = null;

onMounted(() => {
  container = new Container({ theme: "dark", parent: host.value });
  container.root.style.height = "100%";

  const open = new Button("在容器内打开 Dialog", {
    callback: () => {
      if (!container) return;
      dialog?.close();
      deactivate?.();
      deactivate = container.activate();
      dialog = new Dialog({ title: "容器内浮层", width: 260, height: 140, close: true });
      dialog.add(new Panel({ content: "遮罩与定位都在容器内部，不会盖住整个页面。" }));
      dialog.on_close = () => {
        status.value = "已关闭，容器恢复为普通根";
        deactivate?.();
        deactivate = null;
        dialog = null;
      };
      // makeModal：遮罩 + 居中；目标容器由 activate() 决定
      dialog.makeModal();
      status.value = "Dialog 打开中";
    },
  });

  container.append(open.root);
});

onUnmounted(() => {
  dialog?.close();
  container?.dispose();
  container = null;
  dialog = null;
  deactivate = null;
});
</script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-container-host" />
    <p class="doc-demo-hint">{{ status }}</p>
  </div>
</template>
