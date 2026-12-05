const e=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { createIcon, icon } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();

function row(label: string, content: HTMLElement): HTMLElement {
  const element = document.createElement("div");
  element.className = "doc-demo-row";
  const tag = document.createElement("span");
  tag.className = "doc-demo-label";
  tag.textContent = label;
  element.append(content, tag);
  return element;
}

onMounted(() => {
  for (const size of [16, 20, 28]) {
    const glyph = document.createElement("span");
    glyph.innerHTML = icon("star", { size });
    host.value?.append(row(\`size: \${size}\`, glyph));
  }

  const bold = document.createElement("span");
  bold.innerHTML = icon("check", { size: 24, strokeWidth: 3 });
  host.value?.append(row("strokeWidth: 3", bold));

  // createIcon 直接返回 <svg> 元素，可以 append；title 会补 role="img" 与 <title>
  host.value?.append(row("createIcon('eye')", createIcon("eye", { size: 20, title: "可见" })));
  host.value?.append(row("unknown", createIcon("not-exist", { size: 20 })));
});

onUnmounted(() => host.value?.replaceChildren());
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-col" />
    <p class="doc-demo-hint">未知图标时 createIcon() 返回带 .lg-icon--missing 的空 svg，可据此回退到文字。</p>
  </div>
</template>
`;export{e as default};
