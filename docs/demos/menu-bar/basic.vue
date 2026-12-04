<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { MenuBar, type PopupMenuItem } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const status = ref("点开任意菜单");
const locked = ref(false);
const items = ref(4);

let bar: MenuBar | null = null;

function menuItems(id: string): PopupMenuItem[] {
  if (id === "file") {
    return [
      { label: "New document", shortcut: "Ctrl+N", action: () => (status.value = "New document") },
      { label: "Open…", shortcut: "Ctrl+O", action: () => (status.value = "Open…") },
      { separator: true },
      { label: "Save", shortcut: "Ctrl+S", action: () => (status.value = "Save") },
      // 函数形式的意义：禁用态跟当前状态走
      { label: "Delete document", danger: true, disabled: locked.value, action: () => (status.value = "Deleted") }
    ];
  }
  if (id === "edit") {
    return [
      { label: "Undo", shortcut: "Ctrl+Z", action: () => (status.value = "Undo") },
      { label: "Redo", shortcut: "Ctrl+Shift+Z", action: () => (status.value = "Redo") },
      { separator: true },
      { label: "Lock document", checked: locked.value, keepOpen: true, action: () => toggleLock() },
      { label: "Duplicate", action: () => (status.value = "Duplicate") }
    ];
  }
  return [
    { header: "视图" },
    { label: "Zoom in", shortcut: "Ctrl++", action: () => (status.value = "Zoom in") },
    { label: "Zoom out", shortcut: "Ctrl+-", action: () => (status.value = "Zoom out") },
    { separator: true },
    { label: "Show grid", checked: true, action: () => (status.value = "Grid toggled") },
    { label: "Full screen", shortcut: "F11", action: () => (status.value = "Full screen") }
  ];
}

function toggleLock() {
  locked.value = !locked.value;
  status.value = locked.value ? "文档已锁定（Delete 条目变灰）" : "文档已解锁";
}

function addMenu() {
  if (!bar) return;
  items.value += 1;
  bar.setMenus([
    ...["file", "edit", "view"].map(id => ({
      id,
      label: id === "file" ? "File" : id === "edit" ? "Edit" : "View",
      items: () => menuItems(id)
    })),
    { id: "help", label: "Help", items: [{ label: "Documentation", action: () => (status.value = "Docs") }] }
  ]);
  status.value = "新增了 Help 菜单";
}

onMounted(() => {
  bar = new MenuBar({
    className: "doc-demo-menubar",
    itemClassName: "doc-demo-menubar__item",
    container: host.value?.parentElement,
    menus: [
      { id: "file", label: "File", items: () => menuItems("file") },
      { id: "edit", label: "Edit", items: () => menuItems("edit") },
      { id: "view", label: "View", items: () => menuItems("view") }
    ],
    onOpen: id => (status.value = `打开了 ${id}`),
    onClose: id => (status.value = `关闭了 ${id}`),
    onSelect: item => {
      if (item.label) status.value = `选择了 ${item.label}`;
    }
  });
  host.value?.append(bar.root);
});

onBeforeUnmount(() => {
  bar?.destroy();
  bar = null;
});
</script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <button type="button" class="doc-demo-btn" @click="addMenu">新增 Help 菜单</button>
      <button type="button" class="doc-demo-btn" @click="bar?.open('view')">代码里打开 View</button>
      <button type="button" class="doc-demo-btn" @click="toggleLock">
        {{ locked ? "解锁文档" : "锁定文档" }}
      </button>
      <span class="doc-demo-hint">{{ status }}</span>
    </div>
    <div ref="host" class="doc-demo-menubar-host" />
    <p class="doc-demo-hint">
      打开一个菜单后，把鼠标移到另一个标题上会直接切过去；条目是「每次打开现算」的函数，
      所以锁定文档后 Delete 立刻变灰，勾选状态也跟着变。
    </p>
  </div>
</template>
