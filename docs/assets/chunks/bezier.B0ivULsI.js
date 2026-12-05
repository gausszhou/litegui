const e=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { CurveEditor, bezierEasing, type BezierCurve } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const note = ref("拖动两个手柄调整缓动");
const overshoot = ref(false);
let editor: CurveEditor | null = null;

const PRESETS: Array<{ label: string; curve: BezierCurve }> = [
  { label: "linear", curve: [0, 0, 1, 1] },
  { label: "ease-in", curve: [0.42, 0, 1, 1] },
  { label: "ease-in-out", curve: [0.42, 0, 0.58, 1] },
  { label: "ease-out", curve: [0, 0, 0.58, 1] },
  { label: "out-back（过冲）", curve: [0.34, 1.56, 0.64, 1] }
];

function apply(curve: BezierCurve) {
  if (!editor) return;
  // y 超出 0..1 的过冲缓动要先打开 allowOvershoot，否则会被夹住
  const needsOvershoot = curve.some(value => value < 0 || value > 1);
  if (needsOvershoot) {
    overshoot.value = true;
    editor.setAllowOvershoot(true);
  }
  editor.setBezier(curve);
}

function toggleOvershoot() {
  if (!editor) return;
  overshoot.value = !overshoot.value;
  editor.setAllowOvershoot(overshoot.value);
}

onMounted(() => {
  editor = new CurveEditor({
    mode: "bezier",
    bezier: [0.42, 0, 0.58, 1],
    height: 220,
    readout: true,
    label: "缓动曲线",
    onChange: state => {
      note.value = \`进度 0.5 → \${(bezierEasing(state.bezier, 0.5) * 100).toFixed(1)}%\`;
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
      <button v-for="preset in PRESETS" :key="preset.label" type="button" class="doc-demo-btn" @click="apply(preset.curve)">
        {{ preset.label }}
      </button>
      <button type="button" class="doc-demo-btn" :class="{ 'is-active': overshoot }" @click="toggleOvershoot">
        allowOvershoot {{ overshoot ? "开" : "关" }}
      </button>
      <span class="doc-demo-hint">{{ note }}</span>
    </div>
    <div ref="host" class="doc-demo-curve-host" />
    <p class="doc-demo-hint">
      缓动模式就是 cubic-bezier 的 \`x1, y1, x2, y2\`，与 CSS 缓动同源；\`bezierEasing(curve, x)\` 可以直接在渲染循环里求值。
    </p>
  </div>
</template>
`;export{e as default};
