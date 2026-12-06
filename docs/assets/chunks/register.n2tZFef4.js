const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { hasIcon, icon, listIcons, registerIcons, unregisterIcon } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const registered = ref(false);
const total = ref(listIcons().length);

const CUBE = '<path d="M12 2l9 5v10l-9 5-9-5V7z"/><path d="M12 2v10l9-5M12 12L3 7m9 5v10"/>';

function render() {
  if (!host.value) return;
  host.value.replaceChildren();

  const glyph = document.createElement("span");
  glyph.innerHTML = icon("cube", { size: 24, title: "立方体" });

  const label = document.createElement("span");
  label.className = "doc-demo-label";
  label.textContent = registered.value
    ? \`已注册 cube，图标总数 \${total.value}\`
    : "已注销 cube：icon('cube') 返回空字符串";

  host.value.append(glyph, label);
}

function toggle() {
  if (registered.value) unregisterIcon("cube");
  else registerIcons({ cube: CUBE });
  registered.value = hasIcon("cube");
  total.value = listIcons().length;
  render();
}

onMounted(render);

onUnmounted(() => {
  if (hasIcon("cube")) unregisterIcon("cube");
});
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-row" />
    <div class="doc-demo-actions">
      <button type="button" class="doc-demo-btn" @click="toggle">
        {{ registered ? "unregisterIcon('cube')" : "registerIcons({ cube })" }}
      </button>
    </div>
    <p class="doc-demo-hint">注册同名图标即可覆盖内置图标；注销后 icon() 返回空串，createIcon() 会退化成占位 svg。</p>
  </div>
</template>
`;export{n as default};
