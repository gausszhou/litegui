const n=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { SliderRow } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const value = ref(0);
const disabled = ref(false);
const log = ref<string[]>([]);
let row: SliderRow | null = null;

function record(text: string) {
  log.value = [text, ...log.value].slice(0, 4);
}

onMounted(() => {
  row = new SliderRow({
    label: "曝光",
    value: 0,
    min: -2,
    max: 2,
    step: 0.01,
    precision: 2,
    defaultValue: 0,
  });
  row.on("change", payload => {
    const detail = payload as { value: number; live: boolean };
    value.value = detail.value;
    record(\`change \${detail.value}（\${detail.live ? "live" : "commit"}）\`);
  });
  row.on("commit", next => record(\`commit \${next}\`));
  row.on("reset", next => record(\`reset \${next}\`));
  host.value?.appendChild(row.root);
});

onUnmounted(() => {
  row?.removeAllListeners();
  row?.root.remove();
});

function setValue() {
  row?.setValue(-1.25);
}

function widen() {
  row?.setRange(-4, 4, 0.1);
  record("setRange(-4, 4, 0.1)");
}

function toggleDisabled() {
  disabled.value = !disabled.value;
  row?.setDisabled(disabled.value);
  record(\`setDisabled(\${disabled.value})\`);
}

function reset() {
  row?.reset();
}
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" class="doc-demo-col" style="max-width: 360px" />
    <div class="doc-demo-actions">
      <button type="button" class="doc-demo-btn" @click="setValue">setValue(-1.25)</button>
      <button type="button" class="doc-demo-btn" @click="widen">setRange(-4, 4, 0.1)</button>
      <button type="button" class="doc-demo-btn" @click="toggleDisabled">setDisabled({{ disabled }})</button>
      <button type="button" class="doc-demo-btn" @click="reset">reset()</button>
    </div>
    <p class="doc-demo-hint">当前值：{{ value }}</p>
    <ul class="doc-demo-log">
      <li v-for="entry in log" :key="entry">{{ entry }}</li>
    </ul>
  </div>
</template>
`;export{n as default};
