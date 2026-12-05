const n=`<script setup lang="ts">
import { onMounted, ref } from "vue";
import { Button } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();

onMounted(() => {
  for (const size of ["default", "small", "mini"] as const) {
    const button = new Button(size === "default" ? "默认尺寸" : \`\${size} 尺寸\`, { size });
    button.root.dataset.size = size;
    host.value?.appendChild(button.root);
  }
});
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-row" />
    <p class="doc-demo-hint">三个按钮共用同一份样式，只有尺寸档位不同。</p>
  </div>
</template>
`;export{n as default};
