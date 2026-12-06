const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { icon, listIcons } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();

onMounted(() => {
  const grid = document.createElement("div");
  grid.style.cssText = "display:grid;grid-template-columns:repeat(auto-fill,minmax(66px,1fr));gap:8px";
  for (const name of listIcons().slice(0, 24)) {
    const cell = document.createElement("div");
    cell.style.cssText =
      "display:flex;flex-direction:column;align-items:center;gap:4px;padding:6px 2px;border:1px solid var(--lg-color-border-subtle);border-radius:3px";
    const glyph = document.createElement("span");
    glyph.innerHTML = icon(name, { size: 20 });
    const label = document.createElement("span");
    label.className = "doc-demo-label";
    label.textContent = name;
    cell.append(glyph, label);
    grid.appendChild(cell);
  }
  host.value?.appendChild(grid);
});

onUnmounted(() => host.value?.replaceChildren());
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" />
    <p class="doc-demo-hint">基础图标 53 个，这里展示前 24 个；全部为 24×24、1.6px 描边、随 currentColor 变色。</p>
  </div>
</template>
`;export{n as default};
