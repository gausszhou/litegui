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
    { header: "文件" },
    { label: "另存为", icon: "save", shortcut: "Ctrl+Shift+S" },
    {
      label: "导出为",
      icon: "download",
      submenu: [
        { label: "PNG", shortcut: "Ctrl+E" },
        { label: "SVG" },
        { label: "PDF", hint: "打印" }
      ]
    },
    {
      label: "最近使用",
      icon: "more",
      submenu: [
        { label: "工程 A" },
        { label: "工程 B" }
      ]
    }
  ];
}

function open() {
  if (!trigger.value) return;
  if (!menu) {
    menu = new PopupMenu(items(), {
      container: host.value,
      ariaLabel: "文件菜单",
      // hover：鼠标停留 120ms 展开子菜单；默认 click
      submenuTrigger: "click",
      onSelect: (item) => {
        picked.value = item.label ?? "";
      }
    });
  }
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
      <button ref="trigger" type="button" @click="open">文件 ▾</button>
    </div>
    <p class="doc-demo-hint">最近选择：{{ picked }}（子菜单继承父菜单的皮肤与 \`submenuTrigger\`）</p>
  </div>
</template>
`;export{n as default};
