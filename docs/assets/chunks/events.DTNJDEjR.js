const e=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { CommandPalette, type CommandPaletteItem } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const log = ref<string[]>([]);
const lockLayer = ref(false);

let palette: CommandPalette | null = null;

function record(text: string) {
  log.value = [text, ...log.value].slice(0, 6);
}

/** 条目是函数：每次打开 / refresh 都重新取，禁用态跟着 lockLayer 走 */
function items(): CommandPaletteItem[] {
  return [
    { id: "layer-new", label: "New Layer", category: ["Layer"], run: () => record("New Layer") },
    {
      id: "layer-delete",
      label: "Delete Layer",
      category: ["Layer"],
      hint: lockLayer.value ? "已锁定" : "可删除",
      disabled: lockLayer.value,
      run: () => record("Delete Layer")
    },
    {
      id: "layer-lock",
      label: "Toggle Layer Lock",
      category: ["Layer"],
      run: () => {
        lockLayer.value = !lockLayer.value;
        palette?.refresh();
        record(\`layer lock = \${lockLayer.value}\`);
      }
    }
  ];
}

function toggle() {
  palette?.toggle();
}

onMounted(() => {
  palette = new CommandPalette({
    className: "doc-demo-palette",
    container: host.value,
    title: "命令",
    footer: null,
    items,
    onOpen: () => record("open"),
    onClose: () => record("close"),
    onRun: item => record(\`run：\${item.label}\`)
  });
  palette.on("run", item => record(\`run 事件：\${item.label}\`));
});

onBeforeUnmount(() => {
  palette?.destroy();
  palette = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <button type="button" class="doc-demo-btn" @click="toggle()">{{ "toggle()" }}</button>
      <button type="button" class="doc-demo-btn" @click="lockLayer = !lockLayer; palette?.refresh()">
        {{ lockLayer ? "解锁图层" : "锁定图层" }}
      </button>
      <span class="doc-demo-hint">Esc / 外点关闭，回车运行高亮行</span>
    </div>
    <div ref="host" class="doc-demo-palette-host" />
    <p class="doc-demo-hint">
      打开面板后按 ↑↓ 换行、回车运行、Esc 关闭；禁用行不响应回车。锁图层后重新打开，
      <code>Delete Layer</code> 会变灰（条目函数每次现算）。当前 <code>footer: null</code>，底部提示条隐藏。
    </p>
    <ul class="doc-demo-log">
      <li v-for="entry in log" :key="entry">{{ entry }}</li>
    </ul>
  </div>
</template>
`;export{e as default};
