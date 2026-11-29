<script setup lang="ts">
import { onMounted, ref } from "vue";
import { icon, listIcons, registerIcons } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();

onMounted(() => {
  registerIcons({ cube: '<path d="M12 2l9 5v10l-9 5-9-5V7z"/><path d="M12 2v10l9-5M12 12L3 7m9 5v10"/>' });
  const grid = document.createElement("div");
  grid.className = "doc-demo-icons";
  for (const name of ["cube", ...listIcons().filter(item => item !== "cube")].slice(0, 24)) {
    const cell = document.createElement("div");
    cell.className = "doc-demo-icon";
    const glyph = document.createElement("span");
    glyph.innerHTML = icon(name, { size: 20 });
    const label = document.createElement("span");
    label.textContent = name;
    cell.append(glyph, label);
    grid.appendChild(cell);
  }
  host.value?.appendChild(grid);
});
</script>

<template>
  <div class="doc-demo">
    <div ref="host" />
    <p class="doc-demo-hint">基础图标约 50 个；应用可用 registerIcons() 覆盖同名图标（示例中的 cube 为注册的自定义图标）。</p>
  </div>
</template>
