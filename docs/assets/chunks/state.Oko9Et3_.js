const e=`<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { PropertyPanel } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const log = ref<string[]>([]);
const disabled = ref(false);
let panel: PropertyPanel | null = null;

function record(text: string) {
  log.value = [text, ...log.value].slice(0, 4);
}

onMounted(() => {
  panel = new PropertyPanel({
    columns: 2,
    sections: [
      {
        id: "transform",
        title: "变换",
        fields: [
          { key: "x", label: "X", type: "number", value: 0, min: -100, max: 100, unit: "px" },
          { key: "y", label: "Y", type: "number", value: 0, min: -100, max: 100, unit: "px" },
        ],
      },
      {
        id: "appearance",
        title: "外观",
        fields: [
          { key: "fill", label: "填充", type: "color", value: "#3498db" },
          { key: "visible", label: "可见", type: "toggle", value: true },
        ],
      },
    ],
    onChange: (key, value) => record(\`change \${key} = \${JSON.stringify(value)}\`),
    onCommit: (key, value) => record(\`commit \${key} = \${JSON.stringify(value)}\`),
  });
  host.value?.appendChild(panel.root);
});

onUnmounted(() => panel?.root.remove());

function setValues() {
  panel?.setValues({ x: 24, y: -12, fill: "#2ecc71" });
  record(\`setValues → \${JSON.stringify(panel?.getValues())}\`);
}

function readValues() {
  record(\`getValue("x") = \${JSON.stringify(panel?.getValue("x"))}\`);
}

function tighten() {
  panel?.updateField("x", { max: 10 });
  record("updateField('x', { max: 10 })");
}

function toggleDisabled() {
  disabled.value = !disabled.value;
  panel?.setDisabled(disabled.value);
  record(\`setDisabled(\${disabled.value})\`);
}

function collapse() {
  panel?.setSectionCollapsed("appearance", true);
  record("setSectionCollapsed('appearance', true)");
}
<\/script>

<template>
  <div class="doc-demo">
    <div ref="host" style="max-width: 360px" />
    <div class="doc-demo-actions">
      <button type="button" class="doc-demo-btn" @click="setValues">setValues()</button>
      <button type="button" class="doc-demo-btn" @click="readValues">getValue()</button>
      <button type="button" class="doc-demo-btn" @click="tighten">updateField()</button>
      <button type="button" class="doc-demo-btn" @click="toggleDisabled">setDisabled({{ disabled }})</button>
      <button type="button" class="doc-demo-btn" @click="collapse">setSectionCollapsed()</button>
    </div>
    <ul class="doc-demo-log">
      <li v-for="entry in log" :key="entry">{{ entry }}</li>
    </ul>
  </div>
</template>
`;export{e as default};
