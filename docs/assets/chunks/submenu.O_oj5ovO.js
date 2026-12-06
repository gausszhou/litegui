const n=`<script setup lang="ts">
import { onUnmounted, ref } from "vue";
import { ContextMenu } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const last = ref("（尚未操作）");
let menu: ContextMenu | null = null;

function open(event: MouseEvent) {
  event.preventDefault();
  menu?.close();
  menu = new ContextMenu(
    [
      { title: "新建工程", callback: () => (last.value = "新建工程") },
      {
        title: "最近打开",
        // 子菜单必须带 options 字段
        submenu: {
          options: [
            { title: "工程 A", callback: () => (last.value = "工程 A") },
            { title: "工程 B", callback: () => (last.value = "工程 B") }
          ]
        }
      },
      null,
      { title: "关闭窗口", callback: () => (last.value = "关闭窗口") }
    ],
    {
      container: host.value,
      title: "文件",
      left: event.clientX,
      top: event.clientY
    }
  );
}

onUnmounted(() => {
  menu?.close();
  menu = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div
      ref="host"
      style="
        display: grid;
        place-items: center;
        height: 110px;
        border: 1px dashed var(--lg-color-border);
        border-radius: 6px;
        color: var(--lg-color-text-muted);
        font-size: 13px;
      "
      @contextmenu="open"
    >
      在这里点右键
    </div>
    <p class="doc-demo-hint">最近操作：{{ last }}（\`title\` 显示在菜单顶部；点击「最近打开」展开子菜单）</p>
  </div>
</template>
`;export{n as default};
