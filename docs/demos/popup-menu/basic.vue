<script setup lang="ts">
import { onUnmounted, ref } from "vue";
import { PopupMenu } from "@gausszhou/litegui-components";

const trigger = ref<HTMLElement>();
const picked = ref("（尚未选择）");
let menu: PopupMenu | null = null;

const items = [
  { header: "文件" },
  { label: "新建文件", icon: "file", shortcut: "Ctrl+N" },
  { label: "保存", icon: "save", shortcut: "Ctrl+S" },
  { separator: true },
  { label: "自动保存", icon: "refresh", checked: true, keepOpen: true },
  { label: "导出为", icon: "download", submenu: [{ label: "PNG" }, { label: "SVG" }, { label: "PDF" }] },
  { separator: true },
  { label: "删除", icon: "trash", danger: true, disabled: true }
];

function open() {
  if (!menu) {
    menu = new PopupMenu(items, {
      ariaLabel: "文件菜单",
      onSelect: item => {
        if (item.label) picked.value = item.label;
      }
    });
  }
  menu.open(trigger.value!, items);
}

onUnmounted(() => menu?.close());
</script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <button ref="trigger" type="button" @click="open">打开菜单 ▾</button>
    </div>
    <p class="doc-demo-hint">最近选择：{{ picked }}</p>
  </div>
</template>
