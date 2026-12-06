const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { Button, Container, Panel } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const containers: Container[] = [];

function mount(theme: "dark" | "light", title: string) {
  const container = new Container({ theme });
  container.root.style.flex = "1 1 0";
  container.root.style.minWidth = "0";

  const panel = new Panel({ title, height: "100%" });
  panel.add(new Button(theme === "dark" ? "暗色按钮" : "亮色按钮"));
  container.append(panel.root);

  host.value?.appendChild(container.root);
  containers.push(container);
}

onMounted(() => {
  mount("dark", "Blender Dark");
  mount("light", "Blender Light");
});

onUnmounted(() => {
  containers.forEach((container) => container.dispose());
  containers.length = 0;
});
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" style="display: flex; gap: 12px; min-height: 160px" />
    <p class="doc-demo-hint">
      同一页面上的两个容器：主题、字号、行高与背景都只在各自子树内生效。
    </p>
  </div>
</template>
`;export{n as default};
