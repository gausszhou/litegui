const e=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { CommandPalette, type CommandPaletteItem } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const query = ref("");
const hits = ref<string[]>([]);
const active = ref("—");
const ran = ref("—");

let palette: CommandPalette | null = null;

const COMMANDS: CommandPaletteItem[] = [
  { id: "new", label: "New Document", category: ["File"], shortcut: "Ctrl+N", run: () => (ran.value = "New Document") },
  { id: "open", label: "Open File…", category: ["File"], shortcut: "Ctrl+O", run: () => (ran.value = "Open File…") },
  { id: "fmt", label: "Format Document", category: ["Edit"], shortcut: "Shift+Alt+F", keywords: "prettier", run: () => (ran.value = "Format Document") },
  { id: "undo", label: "Undo", category: ["Edit"], shortcut: "Ctrl+Z", run: () => (ran.value = "Undo") },
  { id: "zoomin", label: "Zoom In", category: ["View"], shortcut: "Ctrl++", run: () => (ran.value = "Zoom In") },
  { id: "sidebar", label: "Toggle Sidebar", category: ["Window"], keywords: "panel drawer", run: () => (ran.value = "Toggle Sidebar") },
  { id: "theme", label: "Toggle Dark Mode", category: ["Window"], keywords: "night", run: () => (ran.value = "Toggle Dark Mode") }
];

function open(query = "") {
  palette?.open(query);
  sync(query);
}

function sync(value = palette?.query ?? "") {
  query.value = value;
  hits.value = (palette?.getResults() ?? []).map(item => item.label);
  active.value = palette?.getActiveItem()?.label ?? "—";
}

onMounted(() => {
  palette = new CommandPalette({
    className: "doc-demo-palette",
    // 浮层要挂进 demo 容器，才能吃到文档站按 .lg-container 生成的样式
    container: host.value,
    title: "命令",
    placeholder: "试试 fmt / do / panel",
    items: COMMANDS,
    onRun: item => {
      ran.value = item.label;
      sync("");
    }
  });
  // 每次查询变化都能拿到排好序的结果
  palette.on("querychange", ({ query: value, results }) => {
    query.value = value;
    hits.value = results.map(item => item.label);
    active.value = palette?.getActiveItem()?.label ?? "—";
  });
});

onBeforeUnmount(() => {
  palette?.destroy();
  palette = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <button type="button" class="doc-demo-btn" @click="open('do')">open('do')</button>
      <button type="button" class="doc-demo-btn" @click="open('fmt')">open('fmt')</button>
      <button type="button" class="doc-demo-btn" @click="open('panel')">open('panel')</button>
      <button type="button" class="doc-demo-btn" @click="palette?.runActive()">runActive()</button>
    </div>
    <div class="doc-demo-palette-status">
      <span>查询「{{ query }}」命中 {{ hits.length }} 条</span>
      <span class="doc-demo-palette-last">高亮：{{ active }} · 运行：{{ ran }}</span>
    </div>
    <div ref="host" class="doc-demo-palette-host" />
    <p class="doc-demo-hint">
      子序列即可命中：<code>do</code> 能找到 <code>Format Document</code>，连续命中与词首命中会加权，
      所以它排在散落的匹配前面；<code>panel</code> 靠 <code>keywords</code> 命中 <code>Toggle Sidebar</code>。
    </p>
    <ul class="doc-demo-log">
      <li v-for="item in hits" :key="item">{{ item }}</li>
    </ul>
  </div>
</template>
`;export{e as default};
