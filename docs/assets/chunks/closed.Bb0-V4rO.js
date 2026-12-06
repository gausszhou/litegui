const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { Button, Panel } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const status = ref("面板已挂载");
let panel: Panel | null = null;

function mount() {
  if (panel) return;
  const instance = new Panel({ title: "可关闭面板", close: true, height: 150 });
  instance.add(new Button("面板内容"));
  // EventMitter：关闭时派发 closed，载荷是面板实例
  instance.on("closed", () => {
    status.value = \`closed：\${instance.titleElement.textContent}\`;
    panel = null;
  });
  instance.root.addEventListener("click", (event) => {
    if ((event.target as HTMLElement).closest(".lg-panel__close")) return;
    status.value = "点击面板内容不会关闭面板";
  });
  host.value?.appendChild(instance.root);
  panel = instance;
  status.value = "面板已挂载";
}

onMounted(mount);

onUnmounted(() => {
  panel?.close();
  panel = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <button type="button" @click="mount">重新创建</button>
    </div>
    <div ref="host" />
    <p class="doc-demo-hint">{{ status }}</p>
  </div>
</template>
`;export{n as default};
