<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { CurveEditor, bezierEasing, type BezierCurve, type CurvePoint } from "@gausszhou/litegui-components";

type Channel = "master" | "red" | "green" | "blue";
const CHANNELS: Channel[] = ["master", "red", "green", "blue"];

const TONE_PRESETS: Record<string, CurvePoint[]> = {
  linear: [
    { x: 0, y: 0 },
    { x: 1, y: 1 }
  ],
  medium: [
    { x: 0, y: 0 },
    { x: 0.25, y: 0.2 },
    { x: 0.5, y: 0.52 },
    { x: 0.75, y: 0.82 },
    { x: 1, y: 1 }
  ],
  lifted: [
    { x: 0, y: 0.12 },
    { x: 0.35, y: 0.38 },
    { x: 0.7, y: 0.78 },
    { x: 1, y: 1 }
  ]
};

const EASE_PRESETS: Array<{ label: string; curve: BezierCurve }> = [
  { label: "linear", curve: [0, 0, 1, 1] },
  { label: "ease-in", curve: [0.42, 0, 1, 1] },
  { label: "ease-in-out", curve: [0.42, 0, 0.58, 1] },
  { label: "ease-out", curve: [0, 0, 0.58, 1] },
  { label: "out-back（过冲）", curve: [0.34, 1.56, 0.64, 1] }
];

/** 64 桶的静态直方图，只用于展示背景效果 */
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

const toneHost = ref<HTMLElement>();
const easeHost = ref<HTMLElement>();
const channel = ref<Channel>("master");
const toneNote = ref("拖动控制点，点击空白处插点，双击删点");
const easeNote = ref("拖动两个手柄调整缓动");

let toneEditor: CurveEditor | null = null;
let easeEditor: CurveEditor | null = null;
const channels: Record<Channel, CurvePoint[]> = {
  master: TONE_PRESETS.medium.map(point => ({ ...point })),
  red: TONE_PRESETS.linear.map(point => ({ ...point })),
  green: TONE_PRESETS.linear.map(point => ({ ...point })),
  blue: TONE_PRESETS.linear.map(point => ({ ...point }))
};

onMounted(() => {
  toneEditor = new CurveEditor({
    points: channels.master,
    histogram: buildHistogram(),
    height: 220,
    readout: true,
    label: "影调曲线",
    onChange: state => {
      channels[channel.value] = state.points;
      const active = state.points[state.activeIndex] ?? state.points[0];
      toneNote.value = `In ${Math.round(active.x * 255)} → Out ${Math.round(active.y * 255)} · ${state.points.length} 个点`;
    }
  });
  toneEditor.root.id = "doc-curve-tone";
  toneEditor.appendTo(toneHost.value as HTMLElement);

  easeEditor = new CurveEditor({
    mode: "bezier",
    bezier: EASE_PRESETS[2].curve,
    height: 200,
    readout: true,
    label: "缓动曲线",
    onChange: state => {
      easeNote.value = `进度 0.5 → ${(bezierEasing(state.bezier, 0.5) * 100).toFixed(1)}%`;
    }
  });
  easeEditor.root.id = "doc-curve-ease";
  easeEditor.appendTo(easeHost.value as HTMLElement);
});

function applyChannel(next: Channel) {
  if (!toneEditor) return;
  channel.value = next;
  toneEditor.setPoints(channels[next]);
}

function applyTonePreset(name: string) {
  if (!toneEditor) return;
  const points = TONE_PRESETS[name].map(point => ({ ...point }));
  channels[channel.value] = points;
  toneEditor.setPoints(points);
}

function resetTone() {
  if (!toneEditor) return;
  toneEditor.reset();
  channels[channel.value] = toneEditor.getPoints();
}

function applyEase(curve: BezierCurve) {
  if (!easeEditor) return;
  // out-back 这类过冲缓动的 y 超出 0..1，需要显式打开 allowOvershoot 才不会被夹住
  if (curve.some(value => value < 0 || value > 1)) easeEditor.setAllowOvershoot(true);
  easeEditor.setBezier(curve);
}

function toggleOvershoot() {
  if (!easeEditor) return;
  easeEditor.setAllowOvershoot(!easeEditor.options.allowOvershoot);
}

onBeforeUnmount(() => {
  toneEditor?.destroy();
  easeEditor?.destroy();
  toneEditor = null;
  easeEditor = null;
});
</script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <span class="doc-demo-hint">通道</span>
      <button
        v-for="name in CHANNELS"
        :key="name"
        type="button"
        :class="{ 'is-active': channel === name }"
        @click="applyChannel(name)"
      >
        {{ name }}
      </button>
      <span class="doc-demo-hint">预设</span>
      <button v-for="name in Object.keys(TONE_PRESETS)" :key="name" type="button" @click="applyTonePreset(name)">
        {{ name }}
      </button>
      <button type="button" @click="resetTone">reset</button>
    </div>
    <div ref="toneHost" class="doc-demo-curve-host" />
    <p class="doc-demo-hint">{{ toneNote }}</p>

    <div class="doc-demo-actions">
      <button v-for="preset in EASE_PRESETS" :key="preset.label" type="button" @click="applyEase(preset.curve)">
        {{ preset.label }}
      </button>
      <button type="button" @click="toggleOvershoot">切换 allowOvershoot</button>
    </div>
    <div ref="easeHost" class="doc-demo-curve-host" />
    <p class="doc-demo-hint">{{ easeNote }}</p>
  </div>
</template>
