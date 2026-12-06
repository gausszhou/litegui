const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { Dialog, Panel } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const status = ref("打开中");
let dialog: Dialog | null = null;

onMounted(() => {
  // 传 parent：对话框挂在示例宿主里，而不是页面根节点
  dialog = new Dialog({
    parent: host.value,
    title: "设置",
    width: 300,
    height: 170,
    close: true,
    draggable: true,
    resizable: true
  });
  dialog.add(new Panel({ content: "拖动标题栏移动，右下角调整大小。", height: "100%" }));
  dialog.addButtonToFooter("关闭", { name: "关闭", close: true });
  dialog.on_close = () => {
    status.value = "已关闭";
  };
});

onUnmounted(() => {
  dialog?.close();
  dialog = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" style="position: relative; height: 260px" />
    <p class="doc-demo-hint">状态：{{ status }}（标题栏右侧的 × 由 \`close: true\` 生成）</p>
  </div>
</template>
`;export{n as default};
