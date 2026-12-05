const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { Tabs } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const created = ref(2);
let tabs: Tabs | null = null;

function content(text: string) {
  return \`<div style="padding: 12px">\${text}</div>\`;
}

onMounted(() => {
  tabs = new Tabs();
  tabs.addTab("doc", { title: "文档", content: content("可关闭的标签页。"), closable: true });
  tabs.addTab("preview", { title: "预览", content: content("点右侧 × 关掉我。"), closable: true });
  // 加号标签不会参与选中，点击时执行回调
  tabs.addPlusTab(() => {
    if (!tabs) return;
    created.value += 1;
    const id = \`tab-\${created.value}\`;
    tabs.addTab(id, { title: \`新标签 \${created.value}\`, content: content(\`这是第 \${created.value} 个标签。\`), closable: true });
    tabs.selectTab(id);
  });
  tabs.appendTo(host.value!);
});

onUnmounted(() => {
  tabs?.root.remove();
  tabs = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" style="min-height: 150px" />
    <p class="doc-demo-hint">\`closable: true\` 出现关闭按钮；\`addPlusTab(callback)\` 添加加号标签。</p>
  </div>
</template>
`;export{n as default};
