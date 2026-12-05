const n=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { Menu } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const last = ref("（尚未选择）");
let menu: Menu | null = null;

onMounted(() => {
  menu = new Menu("doc-menu-separator", { container: host.value });

  const pick = (label: string) => () => {
    last.value = label;
  };

  menu.add("视图/放大", { shortcut: "Ctrl++", callback: pick("放大") });
  menu.add("视图/缩小", { shortcut: "Ctrl+-", callback: pick("缩小") });
  // 分隔符挂在「视图」下：点开后才插在两条快捷键命令之后
  menu.separator("视图", 20);
  menu.add("视图/适应窗口", { shortcut: "Ctrl+0", callback: pick("适应窗口") });
  menu.add("视图/全屏", { shortcut: "F11", disabled: true, callback: pick("全屏") });

  menu.add("图层/新建图层", { callback: pick("新建图层") });
  menu.add("图层/删除图层", { shortcut: "Del", callback: pick("删除图层") });

  host.value?.appendChild(menu.root);
});

onBeforeUnmount(() => {
  menu?.hideMenuPanel();
  menu = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-row doc-demo-menu-host" style="align-items: flex-start" />
    <p class="doc-demo-hint">
      点开「视图」：两条命令后是一条分隔线，<code>全屏</code> 因 <code>data.disabled</code> 置灰不可点。当前选择：{{ last }}
    </p>
  </div>
</template>
`;export{n as default};
