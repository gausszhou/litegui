<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { RibbonGroup } from "@gausszhou/litegui-components";

type RibbonGroupType = RibbonGroup;

const host = ref<HTMLElement>();
const status = ref("点击任意按钮");
const collapsed = ref(false);
const groups: RibbonGroupType[] = [];
const pressed = new Set<string>();

function toggle(command: string, label: string) {
  if (pressed.has(command)) pressed.delete(command);
  else pressed.add(command);
  status.value = `${label} · ${pressed.has(command) ? "on" : "off"}`;
  syncToggles();
}

let toggleButtons: Record<string, ReturnType<RibbonGroupType["addButton"]>> = {};

function syncToggles() {
  for (const [command, button] of Object.entries(toggleButtons)) {
    button.setActive(pressed.has(command));
  }
}

function setCollapsed(next: boolean) {
  collapsed.value = next;
  for (const group of groups) group.setCollapsed(next);
}

onMounted(() => {
  // 文档站的 demo 样式都挂在 .lg-container 下面，浮层要挂到 demo 容器里才会被作用域样式命中
  const popoverContainer = host.value?.parentElement ?? document.body;

  const clipboard = new RibbonGroup({ title: "剪贴板", container: popoverContainer });
  clipboard.addButton({
    label: "Paste",
    icon: "copy",
    command: "paste",
    onClick: (_, event) => {
      status.value = `paste（${event.type}）`;
    }
  });
  clipboard.addStack([
    { label: "Cut", icon: "trash", command: "cut", onClick: () => (status.value = "cut") },
    { label: "Copy", icon: "copy", command: "copy", onClick: () => (status.value = "copy") }
  ]);

  const font = new RibbonGroup({ title: "字体", container: popoverContainer });
  toggleButtons = {
    bold: font.addButton({ label: "B", command: "bold", size: "small", onClick: () => toggle("bold", "Bold") }),
    italic: font.addButton({ label: "I", command: "italic", size: "small", onClick: () => toggle("italic", "Italic") }),
    underline: font.addButton({
      label: "U",
      command: "underline",
      size: "small",
      onClick: () => toggle("underline", "Underline")
    })
  };
  font.addSeparator();
  const sizeInput = document.createElement("input");
  sizeInput.className = "doc-demo-ribbon-size";
  sizeInput.value = "11";
  sizeInput.title = "字号";
  sizeInput.addEventListener("input", () => (status.value = `字号 ${sizeInput.value}`));
  font.addContent(sizeInput);

  const paragraph = new RibbonGroup({ title: "段落", container: popoverContainer });
  paragraph.addRow([
    { label: "Left", icon: "list", command: "align-left", onClick: () => (status.value = "左对齐") },
    { label: "Center", icon: "list", command: "align-center", onClick: () => (status.value = "居中") }
  ]);
  paragraph.addRow([
    { label: "Bullets", icon: "list", command: "bullets", onClick: () => toggle("bullets", "Bullets") },
    { label: "More", icon: "more", command: "paragraph-more", size: "small", onClick: () => (status.value = "更多段落设置") }
  ]);

  const insert = new RibbonGroup({ title: "插入", container: popoverContainer });
  insert.addButton({ label: "图片", icon: "upload", command: "insert-image", onClick: () => (status.value = "插入图片") });
  insert.addGallery({
    label: "主题",
    icon: "color",
    columns: 3,
    items: [
      { id: "light", label: "Light", preview: '<span class="doc-demo-swatch" style="--s:#f5f7fa"></span>' },
      { id: "dark", label: "Dark", preview: '<span class="doc-demo-swatch" style="--s:#22262c"></span>' },
      { id: "paper", label: "Paper", preview: '<span class="doc-demo-swatch" style="--s:#efe6d3"></span>' }
    ],
    onSelect: item => (status.value = `主题：${item.label}`)
  });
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
          cell.title = `${column} × ${row}`;
          cell.addEventListener("click", () => {
            status.value = `插入 ${column} × ${row} 表格`;
          });
          panel.append(cell);
        }
      }
      return panel;
    }
  });

  groups.push(clipboard, font, paragraph, insert);
  for (const group of groups) {
    group.root.classList.add("doc-demo-ribbon-group");
    host.value?.appendChild(group.root);
  }
});

onBeforeUnmount(() => {
  for (const group of groups) group.destroy();
  groups.length = 0;
});
</script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <label class="doc-demo-hint">
        <input type="checkbox" :checked="collapsed" @change="setCollapsed(($event.target as HTMLInputElement).checked)" />
        折叠为溢出按钮
      </label>
      <span class="doc-demo-hint">当前：{{ status }}</span>
    </div>
    <div ref="host" class="doc-demo-ribbon" />
    <p class="doc-demo-hint">
      组内可以是单个大按钮、竖排小按钮、多行小按钮、自定义控件（字号框）或画廊（主题 / 表格选择器）。
      勾选折叠后每组变成一个「标题 + 箭头」，点开在浮层里展开同样的内容。
    </p>
  </div>
</template>
