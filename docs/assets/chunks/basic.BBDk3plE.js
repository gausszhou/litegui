const n=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { RibbonGroup } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const status = ref("点击任意按钮");
const groups: RibbonGroup[] = [];

onMounted(() => {
  // 折叠浮层要挂进 demo 容器，才会命中文档站按 .lg-container 生成的作用域样式
  const container = host.value?.parentElement ?? document.body;

  const clipboard = new RibbonGroup({ title: "剪贴板", container });
  clipboard.addButton({
    label: "Paste",
    icon: "copy",
    command: "paste",
    onClick: () => (status.value = "paste")
  });
  clipboard.addStack([
    { label: "Cut", icon: "trash", command: "cut", onClick: () => (status.value = "cut") },
    { label: "Copy", icon: "copy", command: "copy", onClick: () => (status.value = "copy") }
  ]);

  const font = new RibbonGroup({ title: "字体", container });
  const bold = font.addButton({ label: "B", command: "bold", size: "small", onClick: () => toggle("bold", bold) });
  const italic = font.addButton({ label: "I", command: "italic", size: "small", onClick: () => toggle("italic", italic) });
  font.addSeparator();

  // 现成元素可以混排进组里（字号框、下拉框这类应用自有控件）
  const sizeInput = document.createElement("input");
  sizeInput.className = "doc-demo-ribbon-size";
  sizeInput.value = "11";
  sizeInput.title = "字号";
  sizeInput.addEventListener("input", () => (status.value = \`字号 \${sizeInput.value}\`));
  font.addContent(sizeInput);

  const paragraph = new RibbonGroup({ title: "段落", container });
  paragraph.addRow([
    { label: "Left", icon: "list", command: "align-left", onClick: () => (status.value = "左对齐") },
    { label: "Center", icon: "list", command: "align-center", onClick: () => (status.value = "居中") }
  ]);

  groups.push(clipboard, font, paragraph);
  for (const group of groups) {
    group.root.classList.add("doc-demo-ribbon-group");
    host.value?.appendChild(group.root);
  }

  function toggle(command: string, button: ReturnType<RibbonGroup["addButton"]>) {
    const next = !button.getActive();
    button.setActive(next);
    status.value = \`\${command} \${next ? "on" : "off"}\`;
  }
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
      组内可以放大按钮（图标在上）、竖排小按钮、分隔线与自定义控件；\`command\` 会写到 \`data-command\` 上。当前：{{ status }}
    </p>
  </div>
</template>
`;export{n as default};
