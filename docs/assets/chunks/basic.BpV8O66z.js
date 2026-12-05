const n=`<script setup lang="ts">
import { onUnmounted, ref } from "vue";
import { Popover } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const trigger = ref<HTMLButtonElement>();
const picked = ref("（尚未选择）");
let popover: Popover | null = null;

function toggle() {
  if (!trigger.value) return;
  if (!popover) {
    popover = new Popover({
      anchor: trigger.value,
      container: host.value,
      placement: "bottom-start",
      width: 180,
      role: "dialog",
      ariaLabel: "对齐方式"
    });

    const list = document.createElement("div");
    list.className = "doc-demo-actions";
    for (const label of ["居左", "居中", "居右"]) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.addEventListener("click", () => {
        picked.value = label;
        popover?.close();
      });
      list.appendChild(button);
    }
    // 内容由使用方填充：contentElement 是 .lg-popover__content
    popover.contentElement.appendChild(list);
  }
  popover.toggle(trigger.value);
}

onUnmounted(() => {
  popover?.close();
  popover?.root.remove();
  popover = null;
});
<\/script>

<template>
  <div ref="host" class="doc-demo">
    <div class="doc-demo-actions">
      <button ref="trigger" type="button" @click="toggle">对齐方式 ▾</button>
    </div>
    <p class="doc-demo-hint">内容：{{ picked }}</p>
  </div>
</template>
`;export{n as default};
