const e=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef } from "vue";
import { Tree } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const tree = shallowRef<Tree | null>(null);
const selected = ref("（未选择）");
const log = ref("双击节点可重命名，拖动节点可移动");
const keyword = ref("");
const allowRename = ref(true);
const allowDrag = ref(true);
const allowMulti = ref(false);

const data = {
  id: "scene",
  content: "Scene",
  children: [
    {
      id: "characters",
      content: "Characters",
      children: [
        { id: "hero", content: "Hero", children: [{ id: "hero-mesh", content: "Hero_Mesh" }, { id: "hero-rig", content: "Hero_Rig" }] },
        { id: "npc", content: "NPC" }
      ]
    },
    {
      id: "props",
      content: "Props",
      children: [
        { id: "crate", content: "Crate" },
        { id: "barrel", content: "Barrel", children: [{ id: "barrel-lid", content: "Barrel_Lid" }] }
      ]
    },
    { id: "lights", content: "Lights", children: [{ id: "key", content: "Key_Light" }, { id: "fill", content: "Fill_Light" }] }
  ]
};

function build() {
  tree.value?.root.remove();
  const instance = new Tree(structuredClone(data), {
    id: "doc-tree",
    height: 260,
    allow_rename: allowRename.value,
    allow_drag: allowDrag.value,
    allow_multiselection: allowMulti.value
  });

  instance.root.addEventListener("item_selected", (event: Event) => {
    const detail = (event as CustomEvent<{ data?: { id?: string } }>).detail;
    selected.value = detail?.data?.id ?? "（未知）";
    log.value = \`选中 \${selected.value}\`;
  });
  instance.root.addEventListener("item_renamed", (event: Event) => {
    const detail = (event as CustomEvent<{ old_name: string; new_name: string }>).detail;
    log.value = \`重命名 \${detail?.old_name} → \${detail?.new_name}\`;
  });
  instance.root.addEventListener("item_moved", (event: Event) => {
    const detail = (event as CustomEvent<{ item?: { id?: string }; parent_item?: { id?: string } }>).detail;
    log.value = \`\${detail?.item?.id ?? "?"} 移到 \${detail?.parent_item?.id ?? "?"} 下\`;
  });

  tree.value = instance;
  host.value?.appendChild(instance.root);
}

function filter() {
  tree.value?.filterByName(keyword.value.trim());
  log.value = keyword.value.trim() ? \`过滤「\${keyword.value.trim()}」\` : "显示全部";
}

onMounted(build);
onBeforeUnmount(() => {
  tree.value?.root.remove();
  tree.value = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <input v-model="keyword" class="doc-demo-input" placeholder="按名称过滤" @input="filter" />
      <label class="doc-demo-check"><input v-model="allowRename" type="checkbox" @change="build" /> 重命名</label>
      <label class="doc-demo-check"><input v-model="allowDrag" type="checkbox" @change="build" /> 拖拽</label>
      <label class="doc-demo-check"><input v-model="allowMulti" type="checkbox" @change="build" /> 多选</label>
      <button type="button" class="doc-demo-btn" @click="tree?.expandItem('props'); tree?.expandItem('characters')">展开</button>
      <button type="button" class="doc-demo-btn" @click="tree?.collapseItem('characters')">折叠</button>
      <button type="button" class="doc-demo-btn" @click="tree?.scrollToItem('fill')">滚到 Fill_Light</button>
    </div>
    <div ref="host" class="doc-demo-tree" />
    <p class="doc-demo-hint">选中：{{ selected }} · {{ log }}</p>
  </div>
</template>
`;export{e as default};
