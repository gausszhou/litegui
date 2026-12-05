const n=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { CurveEditor, sampleToneCurve, type CurvePoint } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const note = ref("点空白插点，双击或 Delete 删点");
const readout = ref("—");
let editor: CurveEditor | null = null;

/** 把曲线采样成 5 级读数，模拟「生成 LUT」这一步 */
function report(points: CurvePoint[]) {
  readout.value = [0, 0.25, 0.5, 0.75, 1]
    .map(x => \`\${Math.round(x * 100)}%→\${Math.round(sampleToneCurve(points, x) * 255)}\`)
    .join("  ");
}

onMounted(() => {
  editor = new CurveEditor({
    points: [
      { x: 0, y: 0 },
      { x: 0.5, y: 0.6 },
      { x: 1, y: 1 }
    ],
    height: 220,
    readout: true,
    label: "影调曲线",
    onChange: state => {
      note.value = \`拖动 / 键盘微调中：共 \${state.points.length} 个点\`;
      report(state.points);
    }
  });
  editor.appendTo(host.value as HTMLElement);
  editor.on("select", ({ index }) => (note.value = \`选中第 \${index} 个手柄\`));
  report(editor.getPoints());
});

function addMidPoint() {
  const index = editor?.addPoint(0.72, 0.5) ?? -1;
  note.value = index >= 0 ? \`addPoint() → 下标 \${index}\` : "addPoint() 失败（已到 maxPoints）";
  if (editor) report(editor.getPoints());
}

function removeActive() {
  const index = editor?.getActiveIndex() ?? -1;
  const ok = editor?.removePoint(index) ?? false;
  note.value = ok ? \`removePoint(\${index})\` : \`下标 \${index} 删不掉（首尾点不可删）\`;
  if (editor) report(editor.getPoints());
}

onBeforeUnmount(() => {
  editor?.destroy();
  editor = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <button type="button" class="doc-demo-btn" @click="addMidPoint">addPoint(0.72, 0.5)</button>
      <button type="button" class="doc-demo-btn" @click="removeActive">removePoint(选中)</button>
      <button type="button" class="doc-demo-btn" @click="editor?.setState({ activeIndex: 1 })">setState() 选中间点</button>
      <span class="doc-demo-hint">采样：{{ readout }}</span>
    </div>
    <div ref="host" class="doc-demo-curve-host" />
    <p class="doc-demo-hint">
      {{ note }}。Tab / Shift+Tab 切手柄，方向键微调 1/128（Shift × 8），Delete 删内部点；\`sample(x)\` 与 \`sampleToneCurve(points, x)\` 都能在渲染循环里批量求值。
    </p>
  </div>
</template>
`;export{n as default};
