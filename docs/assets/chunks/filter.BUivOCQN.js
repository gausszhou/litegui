const n=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { Outliner, type OutlinerNode } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const keyword = ref("");
const matched = ref("—");
let outliner: Outliner | null = null;

const nodes: OutlinerNode[] = [
  {
    id: "scene",
    label: "场景",
    icon: "layers",
    children: [
      { id: "sky", label: "天空", icon: "star", badge: "1" },
      { id: "hills", label: "远山" },
      {
        id: "hero",
        label: "角色",
        children: [
          { id: "body", label: "身体" },
          { id: "head", label: "头部" }
        ]
      },
      { id: "fx", label: "辉光效果" }
    ]
  },
  { id: "audio", label: "音频轨" }
];

function applyFilter() {
  const query = keyword.value.trim();
  outliner?.filter(query);
  matched.value = query ? \`过滤「\${query}」\` : "显示全部";
}

onMounted(() => {
  outliner = new Outliner({ nodes });
  outliner.on("select", ({ ids }) => (matched.value = ids.length ? \`选中 \${ids.join(", ")}\` : "取消选中"));
  host.value?.appendChild(outliner.root);
});

onBeforeUnmount(() => {
  outliner?.root.remove();
  outliner = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <input v-model="keyword" class="doc-demo-input" placeholder="输入名称过滤，例如 头" @input="applyFilter" />
      <button type="button" class="doc-demo-btn" @click="keyword = ''; applyFilter()">清空过滤</button>
      <button type="button" class="doc-demo-btn" @click="outliner?.setExpanded('hero', false)">折叠「角色」</button>
      <span class="doc-demo-hint">{{ matched }}</span>
    </div>
    <div ref="host" class="doc-demo-outliner-host" />
    <p class="doc-demo-hint">
      \`filter(query)\` 保留命中项及其祖先链；组件自己的过滤框对应 \`showFilter: true\`，这里改成外部输入框驱动。
    </p>
  </div>
</template>
`;export{n as default};
