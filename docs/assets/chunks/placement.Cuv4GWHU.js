const e=`<script setup lang="ts">
import { onUnmounted, ref } from "vue";
import { Popover } from "@gausszhou/litegui-components";
import type { PopoverPlacement } from "@gausszhou/litegui-components";

const placements: PopoverPlacement[] = ["bottom-start", "top-start", "right-start", "left-start"];
const host = ref<HTMLElement>();
const triggers = ref<Record<string, HTMLButtonElement | null>>({});
const current = ref("（尚未打开）");
let popover: Popover | null = null;
let active: PopoverPlacement = "bottom-start";

function setTrigger(placement: string, element: unknown) {
  triggers.value[placement] = (element as HTMLButtonElement) ?? null;
}

function open(placement: PopoverPlacement) {
  const anchor = triggers.value[placement];
  if (!anchor) return;
  active = placement;
  if (!popover) popover = new Popover({ width: 150, ariaLabel: "位置演示", container: host.value });
  popover.setContent(\`<div style="padding: 8px">placement: \${placement}</div>\`);
  popover.placement = placement;
  popover.open(anchor);
  current.value = placement;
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
      <button
        v-for="placement in placements"
        :key="placement"
        :ref="(element) => setTrigger(placement, element)"
        type="button"
        @click="open(placement)"
      >
        {{ placement }}
      </button>
    </div>
    <p class="doc-demo-hint">当前位置：{{ current }}（\`auto\` 会在空间不足时自动翻到上方）</p>
  </div>
</template>
`;export{e as default};
