<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { Button, Container, Panel } from "@gausszhou/litegui-components";

const darkHost = ref<HTMLElement>();
const lightHost = ref<HTMLElement>();
const containers: Container[] = [];

function mount(host: HTMLElement | undefined, theme: "dark" | "light", title: string) {
  if (!host) return;
  const container = new Container({ theme, parent: host });
  const panel = new Panel({ title });
  panel.add(new Button(theme === "dark" ? "暗色按钮" : "亮色按钮"));
  container.append(panel.root);
  containers.push(container);
}

onMounted(() => {
  mount(darkHost.value, "dark", "Blender Dark");
  mount(lightHost.value, "light", "Blender Light");
});

onUnmounted(() => {
  containers.forEach((container) => container.dispose());
  containers.length = 0;
});
</script>

<template>
  <div class="doc-demo">
    <div class="lg-demo-host-split">
      <div ref="darkHost" class="doc-container-host" />
      <div ref="lightHost" class="doc-container-host" />
    </div>
    <p class="doc-demo-hint">同一页面的两个容器：显式 dark / light，字号、行高、背景互不影响。</p>
  </div>
</template>
