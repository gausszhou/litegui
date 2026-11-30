<script setup lang="ts">
import { ref } from "vue";
import { confirm, openModal, prompt } from "@gausszhou/litegui-components";

const result = ref("（尚未操作）");

function openInfo() {
  const modal = openModal({
    title: "导出设置",
    subtitle: "PNG · 2×",
    body: "<p>将导出当前画板的 2 倍尺寸 PNG。</p><label class=\"doc-field\">文件名 <input class=\"lg-modal__input\" value=\"board@2x\" /></label>",
    actions: [
      { label: "取消" },
      { label: "导出", tone: "primary", action: () => (result.value = "已确认导出") }
    ]
  });
  // 只为演示，确保关闭时记录原因
  modal.on("close", reason => (result.value = `关闭：${reason}`));
}

async function askConfirm() {
  const ok = await confirm("确定删除这 3 个图层？", { tone: "danger", confirmLabel: "删除" });
  result.value = ok ? "confirm: 确认" : "confirm: 取消";
}

async function askPrompt() {
  const value = await prompt("工程名称", { value: "未命名工程", placeholder: "请输入名称" });
  result.value = value === null ? "prompt: 取消" : `prompt: ${value}`;
}
</script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <button type="button" @click="openInfo">打开 Modal</button>
      <button type="button" @click="askConfirm">confirm()</button>
      <button type="button" @click="askPrompt">prompt()</button>
    </div>
    <p class="doc-demo-hint">结果：{{ result }}</p>
  </div>
</template>
