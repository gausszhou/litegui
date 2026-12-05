const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { Button, Container, Panel } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const current = ref("（继承页面）");
let container: Container | null = null;

function apply(theme: "dark" | "light" | null) {
  container?.setTheme(theme);
  const value = container?.getTheme();
  current.value = value ? \`data-lg-theme="\${value}"\` : "（继承页面）";
}

onMounted(() => {
  container = new Container({ parent: host.value });
  container.root.style.height = "160px";
  container.root.style.border = "1px solid var(--lg-color-border)";

  const panel = new Panel({ title: "主题作用域", height: "100%" });
  panel.add(new Button("主题只影响这个容器"));
  container.append(panel.root);

  apply("dark");
});

onUnmounted(() => {
  container?.dispose();
  container = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" />
    <div class="doc-demo-actions">
      <button type="button" @click="apply('dark')">dark</button>
      <button type="button" @click="apply('light')">light</button>
      <button type="button" @click="apply(null)">继承页面</button>
    </div>
    <p class="doc-demo-hint">当前：{{ current }}</p>
  </div>
</template>
`;export{n as default};
