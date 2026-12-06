<script setup lang="ts">
import { onErrorCaptured, onMounted, ref, shallowRef, watch, type Component } from "vue";
import { useData } from "vitepress";

const props = withDefaults(
  defineProps<{
    /** docs/demos 下的相对路径（不含 .vue），例如 button/basic */
    name: string;
    title?: string;
    height?: string;
    /** 显式主题；不传则继承页面主题 */
    theme?: "dark" | "light";
    /** 是否在示例下方附带可展开的源码，默认 true */
    showCode?: boolean;
  }>(),
  { height: "220px", showCode: true },
);

const { isDark } = useData();
const demo = shallowRef<Component | null>(null);
const source = ref("");
const error = ref("");

// 懒加载：只有真正渲染到 demo 时才加载对应组件与 LiteGUI
const modules = import.meta.glob("../../../demos/**/*.vue");
const rawModules = import.meta.glob("../../../demos/**/*.vue", { query: "?raw", import: "default" });

async function loadDemo() {
  const key = `../../../demos/${props.name}.vue`;
  const loader = modules[key];
  if (!loader) {
    error.value = `未找到 demo：docs/demos/${props.name}.vue`;
    return;
  }
  try {
    const rawLoader = rawModules[key];
    // demo 与源码并行加载：两者一起就绪，避免「示例已挂载但源码面板还没出现」的时序抖动
    const [mod, raw] = await Promise.all([
      loader() as Promise<{ default: Component }>,
      rawLoader ? (rawLoader() as Promise<string>) : Promise.resolve("")
    ]);
    demo.value = mod.default;
    source.value = raw;
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : String(cause);
  }
}

function syncTheme() {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.lgTheme = isDark.value ? "dark" : "light";
}

onMounted(() => {
  syncTheme();
  void loadDemo();
});
watch(isDark, syncTheme);

onErrorCaptured((cause) => {
  error.value = cause instanceof Error ? cause.message : String(cause);
  return false;
});
</script>

<template>
  <div class="lg-demo-block">
    <div v-if="title" class="lg-demo-title">{{ title }}</div>
    <div class="lg-demo" :style="{ minHeight: height }">
      <ClientOnly>
        <div v-if="demo" class="lg-container" :data-lg-theme="theme ?? undefined">
          <component :is="demo" />
        </div>
        <p v-else-if="error" class="lg-demo-error">示例加载失败：{{ error }}</p>
        <p v-else class="lg-demo-loading">示例加载中…</p>
      </ClientOnly>
    </div>
    <details v-if="showCode && source" class="lg-demo-code">
      <summary>查看代码</summary>
      <pre><code>{{ source }}</code></pre>
    </details>
  </div>
</template>
