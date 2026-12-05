const n=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef } from "vue";
import { Tree } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const tree = shallowRef<Tree | null>(null);
const keyword = ref("");
const note = ref("按名称过滤或按规则过滤");

const data = {
  id: "scene",
  content: "Scene",
  children: [
    {
      id: "characters",
      content: "Characters",
      children: [
        { id: "hero", content: "Hero" },
        { id: "npc", content: "NPC" }
      ]
    },
    {
      id: "lights",
      content: "Lights",
      children: [
        { id: "key", content: "Key_Light" },
        { id: "fill", content: "Fill_Light" },
        { id: "rim", content: "Rim_Light" }
      ]
    },
    { id: "camera", content: "Camera" }
  ]
};

onMounted(() => {
  const instance = new Tree(structuredClone(data), {
    id: "doc-tree-filter",
    height: 240,
    allow_rename: false,
    allow_drag: false,
    allow_multiselection: false
  });
  tree.value = instance;
  host.value?.appendChild(instance.root);
});

function byName() {
  tree.value?.filterByName(keyword.value.trim());
  note.value = keyword.value.trim() ? \`filterByName("\${keyword.value.trim()}")\` : "清空过滤，显示全部";
}

function lightOnly() {
  // filterByRule 的规则回调拿到节点元素、标题元素与自定义参数
  tree.value?.filterByRule((element: HTMLElement, title: HTMLElement | null, param: string) => {
    const text = (title?.textContent ?? element.dataset.id ?? "").toLowerCase();
    return text.includes(param);
  }, "light");
  note.value = "filterByRule：只剩名字里带 light 的节点（祖先自动保留）";
}

function reset() {
  keyword.value = "";
  tree.value?.filterByName("");
  note.value = "已恢复全部节点";
}

onBeforeUnmount(() => {
  tree.value?.root.remove();
  tree.value = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <input v-model="keyword" class="doc-demo-input" placeholder="按名称过滤，例如 Hero" @input="byName" />
      <button type="button" class="doc-demo-btn" @click="lightOnly">filterByRule</button>
      <button type="button" class="doc-demo-btn" @click="reset">重置</button>
      <span class="doc-demo-hint">{{ note }}</span>
    </div>
    <div ref="host" class="doc-demo-tree" style="height: 240px" />
    <p class="doc-demo-hint">
      \`filterByName(name)\` 递归整棵子树；\`filterByRule(fn, param)\` 让你自己判断可见性，命中项的祖先链会一起显示。
    </p>
  </div>
</template>
`;export{n as default};
