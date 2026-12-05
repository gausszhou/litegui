const n=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { MenuBar, type PopupMenuItem } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const status = ref("点开任意菜单");
let bar: MenuBar | null = null;

function fileItems(): PopupMenuItem[] {
  return [
    { label: "New Document", shortcut: "Ctrl+N", action: () => (status.value = "New Document") },
    { label: "Open…", shortcut: "Ctrl+O", action: () => (status.value = "Open…") },
    { separator: true },
    { label: "Save", shortcut: "Ctrl+S", action: () => (status.value = "Save") }
  ];
}

const editItems: PopupMenuItem[] = [
  { label: "Undo", shortcut: "Ctrl+Z", action: () => (status.value = "Undo") },
  { label: "Redo", shortcut: "Ctrl+Shift+Z", action: () => (status.value = "Redo") }
];

onMounted(() => {
  bar = new MenuBar({
    className: "doc-demo-menubar",
    itemClassName: "doc-demo-menubar__item",
    // 弹层挂到 demo 容器里，才能吃到文档站按 .lg-container 生成的样式
    container: host.value?.parentElement,
    menus: [
      { id: "file", label: "File", items: fileItems },
      { id: "edit", label: "Edit", items: editItems },
      { id: "help", label: "Help", items: [{ label: "Documentation", action: () => (status.value = "Documentation") }] }
    ],
    onSelect: item => {
      if (item.label) status.value = \`选择了 \${item.label}\`;
    }
  });
  host.value?.append(bar.root);
});

onBeforeUnmount(() => {
  bar?.destroy();
  bar = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-menubar-host" />
    <p class="doc-demo-hint">
      点标题打开菜单，再点一次关闭；已经打开一个菜单时，把鼠标移到下一个标题上会直接切过去。当前：{{ status }}
    </p>
  </div>
</template>
`;export{n as default};
