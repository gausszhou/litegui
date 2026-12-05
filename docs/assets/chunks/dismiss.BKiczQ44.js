const e=`<script setup lang="ts">
import { onUnmounted, ref, watch } from "vue";
import { Popover } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const trigger = ref<HTMLButtonElement>();
const outside = ref(true);
const escape = ref(true);
const log = ref<string[]>([]);
let popover: Popover | null = null;

function record(text: string) {
  log.value = [\`\${new Date().toLocaleTimeString()} \${text}\`, ...log.value].slice(0, 4);
}

function ensure() {
  if (popover) return popover;
  popover = new Popover({
    container: host.value,
    placement: "bottom-start",
    width: 200,
    closeOnOutside: outside.value,
    closeOnEscape: escape.value,
    onOpen: () => record("open")
  });
  popover.setContent("<div style=\\"padding: 8px\\">点外面或按 Esc 试着关掉我</div>");
  // close 事件的载荷是关闭原因：outside / escape / manual
  popover.on("close", (reason) => record(\`close：\${reason}\`));
  return popover;
}

function toggle() {
  if (!trigger.value) return;
  ensure().toggle(trigger.value);
}

watch([outside, escape], () => {
  if (!popover) return;
  // 两个开关在构造时生效，这里重建一个浮层来演示
  popover.close("manual");
  popover.root.remove();
  popover = null;
});

onUnmounted(() => {
  popover?.close();
  popover?.root.remove();
  popover = null;
});
<\/script>

<template>
  <div ref="host" class="doc-demo">
    <div class="doc-demo-actions">
      <button ref="trigger" type="button" @click="toggle">打开浮层 ▾</button>
      <label class="doc-demo-check"><input v-model="outside" type="checkbox" /> closeOnOutside</label>
      <label class="doc-demo-check"><input v-model="escape" type="checkbox" /> closeOnEscape</label>
    </div>
    <ul class="doc-demo-log">
      <li v-for="entry in log" :key="entry">{{ entry }}</li>
    </ul>
  </div>
</template>
`;export{e as default};
