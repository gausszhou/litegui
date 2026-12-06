const n=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { CommandPalette, type CommandPaletteItem } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const status = ref("面板未打开");
const lastRun = ref("—");
const locked = ref(false);

let palette: CommandPalette | null = null;

function commands(): CommandPaletteItem[] {
  const run = (label: string) => () => {
    lastRun.value = label;
    status.value = \`运行了「\${label}」\`;
  };
  return [
    { id: "new", label: "New Document", category: ["File"], shortcut: "Ctrl+N", run: run("New Document") },
    { id: "open", label: "Open File…", category: ["File"], shortcut: "Ctrl+O", run: run("Open File…") },
    { id: "save", label: "Save", category: ["File"], shortcut: "Ctrl+S", run: run("Save") },
    {
      id: "format",
      label: "Format Document",
      category: ["Edit"],
      shortcut: "Shift+Alt+F",
      keywords: "prettier beautify",
      run: run("Format Document")
    },
    { id: "undo", label: "Undo", category: ["Edit"], shortcut: "Ctrl+Z", run: run("Undo") },
    {
      id: "lock",
      label: "Lock Document",
      category: ["Edit"],
      hint: locked.value ? "已锁定" : "未锁定",
      run: () => {
        locked.value = !locked.value;
        lastRun.value = "Lock Document";
        status.value = locked.value ? "文档已锁定：Delete 命令变灰" : "文档已解锁";
        palette?.refresh();
      }
    },
    { id: "zoomin", label: "Zoom In", category: ["View"], shortcut: "Ctrl++", run: run("Zoom In") },
    { id: "zoomout", label: "Zoom Out", category: ["View"], shortcut: "Ctrl+-", run: run("Zoom Out") },
    { id: "sidebar", label: "Toggle Sidebar", category: ["Window"], keywords: "panel drawer", run: run("Toggle Sidebar") },
    { id: "delete", label: "Delete Document", category: ["File"], disabled: locked.value, run: run("Delete Document") }
  ];
}

function openWith(query = "") {
  palette?.open(query);
  status.value = query ? \`用「\${query}」打开\` : "面板已打开";
}

onMounted(() => {
  palette = new CommandPalette({
    className: "doc-demo-palette",
    // 文档站的组件样式按 .lg-container 前缀生成，浮层要挂进 demo 容器里才能吃到样式
    container: host.value,
    title: "命令",
    placeholder: "搜索命令、分类或英文别名…",
    items: commands,
    onOpen: () => {
      status.value = "面板已打开";
    },
    onClose: () => {
      if (status.value === "面板已打开") status.value = "面板已关闭";
    },
    onRun: item => {
      lastRun.value = item.label;
    }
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
      <button type="button" class="doc-demo-btn" @click="openWith()">打开命令面板</button>
      <button type="button" class="doc-demo-btn" @click="openWith('fmt')">预填「fmt」</button>
      <button type="button" class="doc-demo-btn" @click="openWith('panel')">用别名「panel」搜</button>
      <button type="button" class="doc-demo-btn" @click="locked = !locked; palette?.refresh()">
        {{ locked ? "解锁文档" : "锁定文档" }}
      </button>
    </div>
    <div class="doc-demo-palette-status">
      <span>{{ status }}</span>
      <span class="doc-demo-palette-last">最近运行：{{ lastRun }}</span>
    </div>
    <div ref="host" class="doc-demo-palette-host"></div>
    <p class="doc-demo-hint">
      试试点开后在输入框里打 <code>do</code>：命中的字符会高亮，<code>Format Document</code> 排在散落匹配之前；
      ↑↓ 换行、回车运行、Esc 关闭。「锁定文档」后 <code>Delete Document</code> 会立刻变灰（条目是每次现算的）。
    </p>
  </div>
</template>
`;export{n as default};
