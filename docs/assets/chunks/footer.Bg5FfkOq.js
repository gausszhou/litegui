const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { Dialog, Panel } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const status = ref("（尚未打开）");
let dialog: Dialog | null = null;

function open() {
  dialog?.close();
  dialog = new Dialog({
    parent: host.value,
    title: "导出",
    width: 280,
    height: 190,
    close: true,
    // 页脚按钮在构造时生成；close 决定点击后是否关闭对话框
    buttons: [
      { name: "取消", close: true },
      {
        name: "导出",
        callback: () => {
          status.value = "已导出 PNG";
        }
      }
    ]
  });
  dialog.add(new Panel({ content: "页脚按钮由 buttons 选项生成。", height: "100%" }));
  dialog.on_close = () => {
    dialog = null;
    status.value = "对话框已关闭";
  };
}

onUnmounted(() => {
  dialog?.close();
  dialog = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <button type="button" @click="open">打开 Dialog</button>
    </div>
    <div ref="host" style="position: relative; height: 210px" />
    <p class="doc-demo-hint">状态：{{ status }}（「导出」只执行回调，「取消」执行后关闭）</p>
  </div>
</template>
`;export{n as default};
