const t=`<script setup lang="ts">
import { onUnmounted, ref } from "vue";
import { dismissAllToasts, toast } from "@gausszhou/litegui-components";

const count = ref(0);

function save() {
  count.value += 1;
  // 相同 id 会复用同一条 toast，而不是叠出 N 条
  toast(\`正在保存…（第 \${count.value} 次触发）\`, { id: "save-progress", duration: 0 });
}

onUnmounted(() => dismissAllToasts());
<\/script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <button type="button" class="doc-demo-btn" @click="save()">保存（复用同一条）</button>
      <button type="button" class="doc-demo-btn" @click="dismissAllToasts(); count = 0">清理</button>
    </div>
    <p class="doc-demo-hint">已触发 {{ count }} 次。\`id\` 相同的 toast 会就地更新文本，适合进度/保存这类重复提示。</p>
  </div>
</template>
`;export{t as default};
