const n=`<script setup lang="ts">
import { onUnmounted, ref } from "vue";
import { ContextMenu } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const trigger = ref<HTMLButtonElement>();
const last = ref("（尚未操作）");
let menu: ContextMenu | null = null;

function openMenu() {
  const button = trigger.value;
  if (!button) return;
  const rect = button.getBoundingClientRect();
  menu?.close();
  menu = new ContextMenu([{ title: "重命名", callback: () => (last.value = "重命名") }], {
    container: host.value,
    left: rect.left,
    top: rect.bottom + 4
  });
  last.value = "已打开";
}

function append() {
  if (!menu) {
    last.value = "先点「打开菜单」";
    return;
  }
  // addItem(name, value, options)：value 与构造时的条目同构
  menu.addItem("动态条目", { title: \`动态条目 \${new Date().toLocaleTimeString()}\` }, {});
  last.value = "已追加一个条目";
}

function close() {
  menu?.close();
  last.value = "已 close()";
}

onUnmounted(() => {
  menu?.close();
  menu = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <button ref="trigger" type="button" @click="openMenu">打开菜单</button>
      <button type="button" @click="append">addItem()</button>
      <button type="button" @click="close">close()</button>
    </div>
    <div ref="host" />
    <p class="doc-demo-hint">{{ last }}</p>
  </div>
</template>
`;export{n as default};
