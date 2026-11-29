<script setup lang="ts">
import { onUnmounted, ref } from "vue";
import { Popover } from "@gausszhou/litegui-components";

const trigger = ref<HTMLElement>();
const picked = ref("（尚未选择）");
let popover: Popover | null = null;

function toggle() {
  if (!popover) {
    popover = new Popover({
      anchor: trigger.value!,
      placement: "bottom-start",
      width: 200,
    });
    const content = document.createElement("div");
    content.className = "doc-demo-actions";
    for (const label of ["居左", "居中", "居右"]) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.addEventListener("click", () => {
        picked.value = label;
        popover?.close();
      });
      content.appendChild(button);
    }
    popover.contentElement.appendChild(content);
  }
  popover.toggle(trigger.value!);
}

onUnmounted(() => popover?.close());
</script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <button ref="trigger" type="button" @click="toggle">对齐方式 ▾</button>
    </div>
    <p class="doc-demo-hint">选择结果：{{ picked }}</p>
  </div>
</template>
