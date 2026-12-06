const n=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { MediaGrid, type MediaGridItem } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const current = ref("（未选择）");
let grid: MediaGrid | null = null;

function swatch(color: string): string {
  const canvas = document.createElement("canvas");
  canvas.width = 96;
  canvas.height = 72;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 96, 72);
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.beginPath();
  ctx.arc(64, 24, 14, 0, Math.PI * 2);
  ctx.fill();
  return canvas.toDataURL();
}

const items: MediaGridItem[] = [
  { id: "m1", label: "clip-01.mp4", kind: "video", duration: 12, src: swatch("#5b7d5b") },
  { id: "m2", label: "music.wav", kind: "audio", duration: 75, color: "#3d4a5c" },
  { id: "m3", label: "still.png", kind: "image", src: swatch("#8d6a4f") },
  { id: "m4", label: "b-roll.mov", kind: "video", duration: 143, src: swatch("#5b6f8d"), badge: "4K" },
  { id: "m5", label: "notes.txt", kind: "file", color: "#4a4a4a" }
];

onMounted(() => {
  grid = new MediaGrid({
    items,
    onSelect: (selection, item) => {
      current.value = item ? \`\${item.label}（共选中 \${selection.length} 项）\` : "（未选择）";
    }
  });
  grid.appendTo(host.value!);
});

onBeforeUnmount(() => grid?.destroy());
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-media-host" />
    <p class="doc-demo-hint">选中：{{ current }}</p>
  </div>
</template>
`;export{n as default};
