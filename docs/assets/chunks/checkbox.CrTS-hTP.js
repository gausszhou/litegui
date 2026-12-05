const n=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { Menu } from "@gausszhou/litegui-components";

interface MenuEntryData {
  checkbox?: boolean;
  disabled?: boolean;
  shortcut?: string;
  callback?: (data: MenuEntryData) => void;
}

const host = ref<HTMLElement>();
const log = ref<string[]>([]);
const locked = ref(false);

let menu: Menu | null = null;

function record(text: string) {
  log.value = [text, ...log.value].slice(0, 4);
}

/** 菜单项的数据对象由应用持有：组件只在点击时原地改写它 */
const grid: MenuEntryData = {
  checkbox: true,
  callback: data => record(\`显示网格 \${data.checkbox ? "开" : "关"}\`)
};
const snap: MenuEntryData = {
  checkbox: false,
  callback: data => record(\`吸附 \${data.checkbox ? "开" : "关"}\`)
};
const deleteLayer: MenuEntryData = {
  shortcut: "Del",
  disabled: false,
  callback: () => record("删除图层")
};

function syncLock() {
  deleteLayer.disabled = locked.value;
  record(locked.value ? "删除图层已置灰" : "删除图层可用");
}

onMounted(() => {
  menu = new Menu("doc-menu-checkbox", { container: host.value });

  menu.add("编辑/显示网格", grid);
  menu.add("编辑/吸附", snap);
  menu.add("编辑/删除图层", deleteLayer);

  host.value?.appendChild(menu.root);
});

onBeforeUnmount(() => {
  menu?.hideMenuPanel();
  menu = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <button type="button" class="doc-demo-btn" @click="locked = !locked; syncLock()">
        {{ locked ? "解锁图层" : "锁定图层" }}
      </button>
      <span class="doc-demo-label">勾选态与禁用态都写在数据对象上</span>
    </div>
    <div ref="host" class="doc-demo-row doc-demo-menu-host" style="align-items: flex-start" />
    <p class="doc-demo-hint">
      点开「编辑」：两个条目点击后会切换左侧勾选，锁定时「删除图层」变灰且点不动。
    </p>
    <ul class="doc-demo-log">
      <li v-for="entry in log" :key="entry">{{ entry }}</li>
    </ul>
  </div>
</template>
`;export{n as default};
