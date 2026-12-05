const n=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { RibbonGroup } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const collapsed = ref(true);
const status = ref("点标题按钮展开这一组");
const groups: RibbonGroup[] = [];

function setCollapsed(next: boolean) {
  collapsed.value = next;
  for (const group of groups) group.setCollapsed(next);
}

onMounted(() => {
  // 折叠浮层放到 demo 容器里，浮层才会跟着容器的作用域样式
  const container = host.value?.parentElement ?? document.body;

  const table = new RibbonGroup({ title: "表格", collapsed: true, container, onMore: () => (status.value = "more：更多表格命令") });
  table.addButton({ label: "Insert", icon: "plus", onClick: () => (status.value = "Insert table") });
  table.addStack([
    { label: "Rows", icon: "list", onClick: () => (status.value = "Rows") },
    { label: "Cols", icon: "grid", onClick: () => (status.value = "Cols") }
  ]);
  table.addSeparator();
  table.addContent(
    Object.assign(document.createElement("span"), {
      className: "doc-demo-label",
      textContent: "表格样式"
    })
  );

  const borders = new RibbonGroup({ title: "边框", collapsed: true, container, more: true });
  borders.addButton({ label: "All", icon: "grid" });
  borders.addButton({ label: "None", icon: "close" });

  groups.push(table, borders);
  for (const group of groups) {
    group.root.classList.add("doc-demo-ribbon-group");
    group.on("collapse", ({ collapsed: next }) => (status.value = \`collapse：\${next}\`));
    host.value?.appendChild(group.root);
  }
});

onBeforeUnmount(() => {
  for (const group of groups) group.destroy();
  groups.length = 0;
});
<\/script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <button type="button" class="doc-demo-btn" @click="setCollapsed(false)">展开</button>
      <button type="button" class="doc-demo-btn" @click="setCollapsed(true)">折叠</button>
      <button type="button" class="doc-demo-btn" @click="groups.forEach(group => group.toggleCollapsedPopover())">
        切换浮层
      </button>
      <span class="doc-demo-hint">{{ status }}</span>
    </div>
    <div ref="host" class="doc-demo-ribbon" />
    <p class="doc-demo-hint">
      折叠后整组变成「标题 + 箭头」，点开在浮层里展开**同一份** \`body\`（移动而非克隆），所以自定义控件里的输入不会丢。
    </p>
  </div>
</template>
`;export{n as default};
