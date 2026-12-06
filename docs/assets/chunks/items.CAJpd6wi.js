const n=`<script setup lang="ts">
import { onUnmounted, ref } from "vue";
import { PopupMenu } from "@gausszhou/litegui-components";
import type { PopupMenuItem } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const trigger = ref<HTMLButtonElement>();
const log = ref<string[]>([]);
let menu: PopupMenu | null = null;

function record(text: string) {
  log.value = [\`\${new Date().toLocaleTimeString()} \${text}\`, ...log.value].slice(0, 4);
}

const items: PopupMenuItem[] = [
  { header: "视图" },
  { label: "网格吸附", checked: true, shortcut: "Ctrl+G" },
  { label: "显示标尺", checked: false, checkPosition: "end" },
  { separator: true },
  { label: "实验特性", hint: "beta", disabled: true },
  { label: "自动保存", checked: true, keepOpen: true, shortcut: "Ctrl+S" },
  { label: "清空缓存", danger: true }
];

function open() {
  if (!trigger.value) return;
  if (!menu) {
    menu = new PopupMenu(items, {
      container: host.value,
      ariaLabel: "视图菜单",
      onSelect: (item) => record(\`select：\${item.label}\`)
    });
    menu.on("open", () => record("open"));
    menu.on("close", () => record("close"));
    menu.on("submenu-open", (item) => {
      const entry = item as PopupMenuItem | undefined;
      record(\`submenu：\${entry?.label ?? ""}\`);
    });
  }
  menu.open(trigger.value);
}

onUnmounted(() => {
  menu?.close();
  menu = null;
});
<\/script>

<template>
  <div ref="host" class="doc-demo">
    <div class="doc-demo-actions">
      <button ref="trigger" type="button" @click="open">视图 ▾</button>
    </div>
    <p class="doc-demo-hint">「自动保存」带 \`keepOpen\`，点击后菜单保持打开；其余条目点击即关闭。</p>
    <ul class="doc-demo-log">
      <li v-for="entry in log" :key="entry">{{ entry }}</li>
    </ul>
  </div>
</template>
`;export{n as default};
