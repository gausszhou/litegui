const n=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { MenuBar, type MenuBarMenu, type PopupMenuItem } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const log = ref<string[]>([]);
const active = ref("（无）");
const openId = ref<string | null>(null);
const hasHelp = ref(false);

let bar: MenuBar | null = null;

function record(text: string) {
  log.value = [text, ...log.value].slice(0, 5);
}

const fileItems: PopupMenuItem[] = [
  { label: "New", action: () => record("New") },
  { label: "Save", shortcut: "Ctrl+S", action: () => record("Save") }
];

function buildMenus() {
  if (!bar) return;
  const menus: MenuBarMenu[] = [
    { id: "file", label: "File", items: fileItems },
    { id: "view", label: "View", items: [{ label: "Zoom in", action: () => record("Zoom in") }] }
  ];
  if (hasHelp.value) {
    menus.push({ id: "help", label: "Help", items: [{ label: "About", action: () => record("About") }] });
  }
  bar.setMenus(menus);
}

onMounted(() => {
  bar = new MenuBar({
    className: "doc-demo-menubar",
    itemClassName: "doc-demo-menubar__item",
    container: host.value?.parentElement,
    menus: [
      { id: "file", label: "File", items: fileItems },
      { id: "view", label: "View", items: [{ label: "Zoom in", action: () => record("Zoom in") }] }
    ]
  });
  bar.on("open", ({ id }) => {
    active.value = id;
    openId.value = id;
    record(\`open：\${id}\`);
  });
  bar.on("close", ({ id }) => {
    active.value = "（无）";
    openId.value = null;
    record(\`close：\${id}\`);
  });
  host.value?.append(bar.root);
});

function toggleHelp() {
  hasHelp.value = !hasHelp.value;
  buildMenus();
  record(hasHelp.value ? "setMenus 加入了 Help" : "setMenus 移除了 Help");
}

function markView() {
  const button = bar?.getButton("view");
  if (button) button.dataset.count = String(Number(button.dataset.count ?? 0) + 1);
  record("给 View 标题挂了 data-count");
}

onBeforeUnmount(() => {
  bar?.destroy();
  bar = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <button type="button" class="doc-demo-btn" @click="bar?.open('view')">bar.open('view')</button>
      <button type="button" class="doc-demo-btn" @click="bar?.close()">bar.close()</button>
      <button type="button" class="doc-demo-btn" @click="toggleHelp">setMenus 增删 Help</button>
      <button type="button" class="doc-demo-btn" @click="markView">getButton('view')</button>
      <span class="doc-demo-hint">isOpen：{{ openId ? "true" : "false" }} · activeId：{{ active }}</span>
    </div>
    <div ref="host" class="doc-demo-menubar-host" />
    <p class="doc-demo-hint">菜单栏完全由代码驱动：打开 / 关闭 / 重建菜单，事件里能拿到 id 与实例。</p>
    <ul class="doc-demo-log">
      <li v-for="entry in log" :key="entry">{{ entry }}</li>
    </ul>
  </div>
</template>
`;export{n as default};
