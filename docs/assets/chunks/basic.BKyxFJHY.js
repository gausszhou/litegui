const n=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { CurveEditor, type CurvePoint } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const note = ref("拖动控制点，点击空白处插点，双击删点");
let editor: CurveEditor | null = null;

const PRESETS: Record<string, CurvePoint[]> = {
  线性: [
    { x: 0, y: 0 },
    { x: 1, y: 1 }
  ],
  中调提亮: [
    { x: 0, y: 0 },
    { x: 0.25, y: 0.2 },
    { x: 0.5, y: 0.52 },
    { x: 0.75, y: 0.82 },
    { x: 1, y: 1 }
  ],
  抬高阴影: [
    { x: 0, y: 0.12 },
    { x: 0.35, y: 0.38 },
    { x: 0.7, y: 0.78 },
    { x: 1, y: 1 }
  ]
};

/** 64 桶的静态直方图，只用于展示背景 */
function buildHistogram(): number[] {
  const bins: number[] = [];
  for (let index = 0; index < 64; index += 1) {
    const shadows = 0.78 * Math.exp(-((index - 17) ** 2) / 88);
    const mids = 0.52 * Math.exp(-((index - 40) ** 2) / 70);
    const highlights = 0.34 * Math.exp(-((index - 53) ** 2) / 46);
    bins.push(Math.min(1, Math.max(0.03, shadows + mids + highlights + 0.05)));
  }
  return bins;
}

function applyPreset(name: string) {
  editor?.setPoints(PRESETS[name].map(point => ({ ...point })));
  note.value = \`应用预设「\${name}」\`;
}

onMounted(() => {
  editor = new CurveEditor({
    points: PRESETS.中调提亮,
    histogram: buildHistogram(),
    height: 220,
    readout: true,
    label: "影调曲线",
    onChange: state => {
      const active = state.points[state.activeIndex] ?? state.points[0];
      note.value = \`In \${Math.round(active.x * 255)} → Out \${Math.round(active.y * 255)} · 共 \${state.points.length} 个点\`;
    }
  });
  editor.appendTo(host.value as HTMLElement);
});

onBeforeUnmount(() => {
  editor?.destroy();
  editor = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <button v-for="name in Object.keys(PRESETS)" :key="name" type="button" class="doc-demo-btn" @click="applyPreset(name)">
        {{ name }}
      </button>
      <button type="button" class="doc-demo-btn" @click="editor?.reset()">reset()</button>
      <span class="doc-demo-hint">{{ note }}</span>
    </div>
    <div ref="host" class="doc-demo-curve-host" />
    <p class="doc-demo-hint">
      影调曲线：控制点之间用单调三次插值（Fritsch–Carlson），插值不过冲、不会回勾；背景是 \`histogram\` 直方图。
    </p>
  </div>
</template>
`;export{n as default};
