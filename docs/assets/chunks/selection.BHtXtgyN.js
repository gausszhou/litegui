const e=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef } from "vue";
import { Tree } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const tree = shallowRef<Tree | null>(null);
const selected = ref("（未选择）");
const log = ref<string[]>([]);

const data = {
  id: "scene",
  content: "Scene",
  children: [
    {
      id: "characters",
      content: "Characters",
      children: [
        { id: "hero", content: "Hero", children: [{ id: "hero-mesh", content: "Hero_Mesh" }] },
        { id: "npc", content: "NPC" }
      ]
    },
    {
      id: "props",
      content: "Props",
      children: [
        { id: "crate", content: "Crate" },
        { id: "barrel", content: "Barrel" }
      ]
    }
  ]
};

function record(text: string) {
  log.value = [text, ...log.value].slice(0, 5);
}

onMounted(() => {
  const instance = new Tree(structuredClone(data), {
    id: "doc-tree-selection",
    height: 260,
    allow_rename: true,
    allow_drag: true,
    allow_multiselection: true
  });
  tree.value = instance;

  instance.root.addEventListener("item_selected", (event: Event) => {
    const detail = (event as CustomEvent<{ data?: { id?: string } }>).detail;
    selected.value = detail?.data?.id ?? "（未知）";
    record(\`item_selected：\${selected.value}\`);
  });
  instance.root.addEventListener("item_add_to_selection", (event: Event) => {
    const detail = (event as CustomEvent<{ data?: { id?: string } }>).detail;
    record(\`item_add_to_selection：\${detail?.data?.id ?? "?"}\`);
  });
  instance.root.addEventListener("item_renamed", (event: Event) => {
    const detail = (event as CustomEvent<{ old_name: string; new_name: string }>).detail;
    record(\`item_renamed：\${detail?.old_name} → \${detail?.new_name}\`);
  });
  instance.root.addEventListener("item_moved", (event: Event) => {
    const detail = (event as CustomEvent<{ item?: { id?: string }; parent_item?: { id?: string } }>).detail;
    record(\`item_moved：\${detail?.item?.id ?? "?"} → \${detail?.parent_item?.id ?? "?"}\`);
  });

  host.value?.appendChild(instance.root);
});

function pickCrate() {
  tree.value?.setSelectedItem("crate", true, true);
  record("setSelectedItem('crate')");
}

function addToSelection() {
  tree.value?.addItemToSelection("npc");
  const ids = tree.value?.getSelectedItems() ?? [];
  record(\`getSelectedItems：\${ids.length} 项\`);
}

onBeforeUnmount(() => {
  tree.value?.root.remove();
  tree.value = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <button type="button" class="doc-demo-btn" @click="pickCrate">setSelectedItem('crate')</button>
      <button type="button" class="doc-demo-btn" @click="addToSelection">addItemToSelection('npc')</button>
      <button type="button" class="doc-demo-btn" @click="tree?.expandItem('characters', true)">expandItem('characters')</button>
      <span class="doc-demo-hint">选中：{{ selected }}</span>
    </div>
    <div ref="host" class="doc-demo-tree" style="height: 260px" />
    <p class="doc-demo-hint">
      \`allow_multiselection: true\` 时 Shift 点击是多选、Ctrl 点击是追加选择；双击标题重命名、拖节点到别的节点上会成为它的子节点。
      事件同时派发在实例与 \`tree.root\` 上。
    </p>
    <ul class="doc-demo-log">
      <li v-for="entry in log" :key="entry">{{ entry }}</li>
    </ul>
  </div>
</template>
`;export{e as default};
