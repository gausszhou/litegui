const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { LineEditor } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
let editor: LineEditor | null = null;

onMounted(() => {
  editor = new LineEditor(
    [
      [0, 0.1],
      [0.35, 0.7],
      [0.65, 0.4],
      [1, 0.9],
    ],
    {
      width: 340,
      height: 110,
      show_samples: 8,
      bgcolor: "#1b1b1b",
      linecolor: "#8a5a1f",
      pointscolor: "#f0bd63",
    },
  );
  host.value?.appendChild(editor.root);
});

onUnmounted(() => editor?.root.remove());
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-row" />
    <p class="doc-demo-hint">
      show_samples 会沿曲线等距采样并画灰点（这里是 8 个），bgcolor / linecolor / pointscolor 控制配色。
    </p>
  </div>
</template>
`;export{n as default};
