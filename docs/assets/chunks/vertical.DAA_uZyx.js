const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { Split } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();

function pane(text: string) {
  const element = document.createElement("div");
  element.style.cssText = "padding: 12px; font-size: 13px; height: 100%; box-sizing: border-box";
  element.textContent = text;
  return element;
}

let split: Split | null = null;

onMounted(() => {
  split = new Split([{ height: "40%" }, { height: "60%" }], {
    vertical: true,
    parent: host.value
  });
  split.getSection(0)?.add(pane("上传区"));
  split.getSection(1)?.add(pane("文件列表"));
});

onUnmounted(() => {
  split?.root.remove();
  split = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" style="height: 180px" />
    <p class="doc-demo-hint">\`vertical: true\` 按高度切分；尺寸同样可以是数字（百分比）或 CSS 字符串。</p>
  </div>
</template>
`;export{n as default};
