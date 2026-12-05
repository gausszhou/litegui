const n=`<script setup lang="ts">
import { onUnmounted, ref } from "vue";
import { dismissAllToasts, toast } from "@gausszhou/litegui-components";

const last = ref("（尚未触发）");

function fire(tone: "info" | "success" | "warning" | "danger", message: string) {
  toast(message, { tone, closeLabel: "关闭" });
  last.value = \`\${tone}: \${message}\`;
}

onUnmounted(() => dismissAllToasts());
<\/script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <button type="button" @click="fire('info', '已读取 12 个素材')">info</button>
      <button type="button" @click="fire('success', '工程已保存')">success</button>
      <button type="button" @click="fire('warning', '有 2 个图层被锁定')">warning</button>
      <button type="button" @click="fire('danger', '导出失败')">danger</button>
    </div>
    <p class="doc-demo-hint">最近一条：{{ last }}</p>
  </div>
</template>
`;export{n as default};
