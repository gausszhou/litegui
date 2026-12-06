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
      { title: "重命名", callback: () => (last.value = "重命名") },
      { title: "复制", callback: () => (last.value = "复制") },
      { title: "锁定", disabled: true },
      null,
      { title: "删除", callback: () => (last.value = "删除") }
    ],
    {
      container: host.value,
      // 直接给视口坐标，滚动页面后依然贴着指针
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
    <p class="doc-demo-hint">最近操作：{{ last }}（条目在数组里写 \`null\` 会渲染成分隔线）</p>
  </div>
</template>
`;export{n as default};
