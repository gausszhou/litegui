const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { LineEditor } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
let editor: LineEditor | null = null;

onMounted(() => {
  editor = new LineEditor(
    [
      [0, 0.2],
      [0.5, 0.8],
      [1, 0.3],
    ],
    { width: 360, height: 120 },
  );
  host.value?.appendChild(editor.root);
});

onUnmounted(() => editor?.root.remove());
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-row" />
    <p class="doc-demo-hint">
      拖动圆点改坐标；在空白处按下会插入新关键点，把点拖出画布外会删除它。
    </p>
  </div>
</template>
`;export{n as default};
