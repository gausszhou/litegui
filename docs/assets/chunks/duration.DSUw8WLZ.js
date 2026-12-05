const n=`<script setup lang="ts">
import { onUnmounted, ref } from "vue";
import { dismissAllToasts, toast } from "@gausszhou/litegui-components";

const log = ref("（尚未触发）");

function fire(duration: number) {
  toast(duration === 0 ? "不会自动消失，点关闭" : \`\${duration}ms 后自动消失\`, {
    duration,
    closeLabel: "关闭"
  });
  log.value = \`duration: \${duration}\`;
}

onUnmounted(() => dismissAllToasts());
<\/script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <button type="button" class="doc-demo-btn" @click="fire(1500)">1.5 秒</button>
      <button type="button" class="doc-demo-btn" @click="fire(5000)">5 秒</button>
      <button type="button" class="doc-demo-btn" @click="fire(0)">常驻</button>
      <button type="button" class="doc-demo-btn" @click="dismissAllToasts()">全部关闭</button>
    </div>
    <p class="doc-demo-hint">{{ log }}</p>
  </div>
</template>
`;export{n as default};
