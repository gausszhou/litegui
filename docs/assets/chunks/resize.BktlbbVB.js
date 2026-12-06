const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { Split } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const sizes = ref<number[]>([30, 70]);
let split: Split | null = null;

function pane(text: string) {
  const element = document.createElement("div");
  element.style.cssText = "padding: 12px; font-size: 13px; height: 100%; box-sizing: border-box";
  element.textContent = text;
  return element;
}

function format(values: number[]) {
  return values.map((value) => \`\${value.toFixed(1)}%\`).join(" / ");
}

function reset(values: number[]) {
  split?.setSizes(values);
  sizes.value = split?.getSizes() ?? values;
}

onMounted(() => {
  split = new Split([30, 70], {
    parent: host.value,
    minSectionSize: 60,
    onResize: (values) => {
      sizes.value = values;
    }
  });
  split.getSection(0)?.add(pane("左侧"));
  split.getSection(1)?.add(pane("右侧"));
  // 也可以订阅事件：拖动结束、键盘调整、双击均分都会派发 resize
  split.on("resize", (values) => {
    sizes.value = values as number[];
  });
  sizes.value = split.getSizes();
});

onUnmounted(() => {
  split?.root.remove();
  split = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" style="height: 180px" />
    <div class="doc-demo-actions">
      <button type="button" @click="reset([50, 50])">setSizes([50, 50])</button>
      <button type="button" @click="reset([20, 80])">setSizes([20, 80])</button>
    </div>
    <p class="doc-demo-hint">当前各栏：{{ format(sizes) }}（拖动分隔条、点一下它再按 ←/→）</p>
  </div>
</template>
`;export{n as default};
