const n=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { MenuBar, type PopupMenuItem } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const status = ref("锁定文档后重新点开 Edit");
const locked = ref(false);
const gridVisible = ref(true);

let bar: MenuBar | null = null;

/** items 传函数：每次打开都会重新调用，禁用态与勾选态跟着当前状态走 */
function editItems(): PopupMenuItem[] {
  return [
    { label: "Undo", shortcut: "Ctrl+Z", action: () => (status.value = "Undo") },
    { separator: true },
    {
      label: "Show grid",
      checked: gridVisible.value,
      action: () => {
        gridVisible.value = !gridVisible.value;
        status.value = \`网格 \${gridVisible.value ? "显示" : "隐藏"}\`;
      }
    },
    { label: "Delete document", danger: true, disabled: locked.value, action: () => (status.value = "Deleted") }
  ];
}

onMounted(() => {
  bar = new MenuBar({
    className: "doc-demo-menubar",
    itemClassName: "doc-demo-menubar__item",
    container: host.value?.parentElement,
    menus: [
      { id: "file", label: "File", items: [{ label: "Save", shortcut: "Ctrl+S", action: () => (status.value = "Save") }] },
      { id: "edit", label: "Edit", items: editItems }
    ]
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
    <div class="doc-demo-actions">
      <button type="button" class="doc-demo-btn" @click="locked = !locked">
        {{ locked ? "解锁文档" : "锁定文档" }}
      </button>
      <button type="button" class="doc-demo-btn" @click="gridVisible = !gridVisible">
        {{ gridVisible ? "隐藏网格" : "显示网格" }}
      </button>
      <span class="doc-demo-hint">{{ status }}</span>
    </div>
    <div ref="host" class="doc-demo-menubar-host" />
    <p class="doc-demo-hint">
      先点开 Edit 看一眼，再关掉切到「锁定文档」，重新点开：Delete document 已经变灰，勾选位也换成了当前网格状态。
    </p>
  </div>
</template>
`;export{n as default};
