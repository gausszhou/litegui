const n=`<script setup lang="ts">
import { onUnmounted, ref } from "vue";
import { PopupMenu } from "@gausszhou/litegui-components";
import type { PopupMenuItem } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const trigger = ref<HTMLButtonElement>();
const picked = ref("（尚未选择）");
let menu: PopupMenu | null = null;

function items(): PopupMenuItem[] {
  return [
    { label: "重命名", icon: "settings", shortcut: "F2" },
    { label: "复制", icon: "copy", shortcut: "Ctrl+C" },
    { label: "粘贴", icon: "plus", shortcut: "Ctrl+V" },
    { separator: true },
    { label: "删除", icon: "trash", danger: true }
  ];
}

function open() {
  if (!trigger.value) return;
  if (!menu) {
    menu = new PopupMenu(items(), {
      container: host.value,
      ariaLabel: "图层操作",
      onSelect: (item) => {
        picked.value = item.label ?? "（无标题条目）";
      }
    });
  }
  // open(anchor, items) 可以顺带替换条目
  menu.open(trigger.value, items());
}

onUnmounted(() => {
  menu?.close();
  menu = null;
});
<\/script>

<template>
  <div ref="host" class="doc-demo">
    <div class="doc-demo-actions">
      <button ref="trigger" type="button" @click="open">图层操作 ▾</button>
    </div>
    <p class="doc-demo-hint">最近选择：{{ picked }}（点击条目后菜单自动关闭）</p>
  </div>
</template>
`;export{n as default};
