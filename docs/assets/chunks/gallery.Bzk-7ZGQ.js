const n=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { RibbonGroup } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const status = ref("点开「主题」或「表格」");
const groups: RibbonGroup[] = [];

onMounted(() => {
  const container = host.value?.parentElement ?? document.body;

  const insert = new RibbonGroup({ title: "插入", container });
  insert.addButton({ label: "图片", icon: "upload", onClick: () => (status.value = "插入图片") });

  // 画廊：大按钮 + 网格弹层，items 用 preview 渲染缩略图
  insert.addGallery({
    label: "主题",
    icon: "color",
    columns: 3,
    items: [
      { id: "light", label: "Light", preview: '<span class="doc-demo-swatch" style="--s:#f5f7fa"></span>' },
      { id: "dark", label: "Dark", preview: '<span class="doc-demo-swatch" style="--s:#22262c"></span>' },
      { id: "paper", label: "Paper", preview: '<span class="doc-demo-swatch" style="--s:#efe6d3"></span>' }
    ],
    onSelect: item => (status.value = \`主题：\${item.label}\`)
  });

  // render 完全接管弹层内容：表格尺寸选择器这类应用自有控件
  insert.addGallery({
    label: "表格",
    icon: "grid",
    title: "插入表格",
    render: () => {
      const panel = document.createElement("div");
      panel.className = "doc-demo-table-picker";
      for (let row = 1; row <= 5; row += 1) {
        for (let column = 1; column <= 5; column += 1) {
          const cell = document.createElement("button");
          cell.type = "button";
          cell.title = \`\${column} × \${row}\`;
          cell.addEventListener("click", () => (status.value = \`插入 \${column} × \${row} 表格\`));
          panel.append(cell);
        }
      }
      return panel;
    }
  });

  groups.push(insert);
  insert.root.classList.add("doc-demo-ribbon-group");
  host.value?.appendChild(insert.root);
});

onBeforeUnmount(() => {
  for (const group of groups) group.destroy();
  groups.length = 0;
});
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-ribbon" />
    <p class="doc-demo-hint">
      \`addGallery()\` 返回 \`RibbonGallery\`：\`items\` + \`preview\` 走现成缩略图，\`render()\` 返回任意元素接管整个弹层；\`onSelect\` 收到被选中项。
    </p>
    <p class="doc-demo-hint">当前：{{ status }}</p>
  </div>
</template>
`;export{n as default};
