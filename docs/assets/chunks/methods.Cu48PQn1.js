const n=`<script setup lang="ts">
import { onUnmounted, ref } from "vue";
import { Dialog, Panel } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const status = ref("（尚未打开）");
let dialog: Dialog | null = null;

function open() {
  dialog?.close();
  dialog = new Dialog({
    parent: host.value,
    title: "方法演示",
    width: 280,
    height: 170,
    close: true
  });
  dialog.add(new Panel({ content: "用下面的按钮操作这个对话框。", height: "100%" }));
  dialog.on_close = () => {
    dialog = null;
    status.value = "已 close()，根节点已移出 DOM";
  };
  status.value = "已打开";
}

function run(action: (dialog: Dialog) => void) {
  if (!dialog) {
    status.value = "先打开对话框";
    return;
  }
  action(dialog);
}

onUnmounted(() => {
  dialog?.close();
  dialog = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <button type="button" @click="open">open</button>
      <button type="button" @click="run((d) => d.setTitle('已改标题'))">setTitle</button>
      <button type="button" @click="run((d) => d.setSize(340, 200))">setSize</button>
      <button type="button" @click="run((d) => d.center())">center</button>
      <button type="button" @click="run((d) => d.hide())">hide</button>
      <button type="button" @click="run((d) => d.show())">show</button>
      <button type="button" @click="run((d) => d.close())">close</button>
    </div>
    <div ref="host" style="position: relative; height: 200px" />
    <p class="doc-demo-hint">{{ status }}</p>
  </div>
</template>
`;export{n as default};
