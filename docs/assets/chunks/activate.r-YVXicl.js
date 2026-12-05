const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { Button, Container, Dialog, Panel } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const status = ref("容器未激活：Dialog 会挂到页面默认根");
let container: Container | null = null;
let dialog: Dialog | null = null;
let deactivate: (() => void) | null = null;

function release() {
  deactivate?.();
  deactivate = null;
}

onMounted(() => {
  container = new Container({ parent: host.value });
  container.root.style.height = "240px";

  const open = new Button("在容器内打开 Dialog", {
    callback: () => {
      if (!container) return;
      dialog?.close();
      release();
      // activate() 只是把容器登记为全局根，返回撤销函数；幂等，可放心重复调用
      deactivate = container.activate();
      dialog = new Dialog({ title: "容器内浮层", width: 260, height: 140, close: true });
      dialog.add(new Panel({ content: "构造时没传 parent，所以挂到了 activate() 登记的容器里。", height: "100%" }));
      dialog.show();
      status.value = "Dialog 已打开：父元素是容器，不是 body";
    }
  });
  container.append(open.root);

  const reset = new Button("撤销激活", {
    callback: () => {
      release();
      status.value = "已撤销：容器不再接管全局根";
    }
  });
  container.append(reset.root);
});

onUnmounted(() => {
  dialog?.close();
  dialog = null;
  release();
  container?.dispose();
  container = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" />
    <p class="doc-demo-hint">{{ status }}</p>
  </div>
</template>
`;export{n as default};
