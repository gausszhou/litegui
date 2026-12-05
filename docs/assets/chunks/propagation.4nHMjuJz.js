const o=`<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from "vue";
import { Button, LiteBox } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const boxHost = ref<HTMLElement>();
const blocked = ref(true);
const outerClicks = ref(0);
const boxClicks = ref(0);
let box: LiteBox | null = null;

onMounted(() => {
  box = new LiteBox();
  box.root.style.cssText = "padding:10px;border:1px dashed var(--lg-color-border);border-radius:6px";
  box.root.appendChild(new Button("盒内按钮").root);
  box.root.addEventListener("click", () => {
    boxClicks.value += 1;
  });
  box.stopPropagation = blocked.value;
  boxHost.value?.appendChild(box.root);
});

watch(blocked, (value) => {
  if (box) box.stopPropagation = value;
});

onUnmounted(() => {
  box?.root.remove();
  box = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div
      class="doc-demo-col"
      style="padding: 12px; border: 1px solid var(--lg-color-border); border-radius: 6px"
      @click="outerClicks += 1"
    >
      <p class="doc-demo-label">外层容器收到点击：{{ outerClicks }} 次</p>
      <div ref="host">
        <div ref="boxHost" />
      </div>
      <p class="doc-demo-label">盒内收到点击：{{ boxClicks }} 次</p>
    </div>
    <div class="doc-demo-row">
      <label class="doc-demo-check">
        <input v-model="blocked" type="checkbox" />
        stopPropagation
      </label>
    </div>
    <p class="doc-demo-hint">
      勾选后盒内的点击不再冒泡到外层；把开关关掉，点盒内按钮时外层计数也会增加。
    </p>
  </div>
</template>
`;export{o as default};
