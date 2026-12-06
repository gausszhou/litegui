const n=`<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { Ruler, type RulerRange } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const marker = ref(120);
let ruler: Ruler | null = null;

const ranges: RulerRange[] = [
  { start: 40, end: 160, color: "rgba(71, 114, 179, 0.45)", label: "镜头 A" },
  { start: 200, end: 320, color: "rgba(206, 138, 60, 0.5)", label: "镜头 B" },
  { start: 360, end: 520, className: "doc-ruler-range--title", label: "字幕" }
];

const active = computed(() => {
  const hit = ranges.find(range => marker.value >= range.start && marker.value <= range.end);
  return hit ? \`\${hit.label ?? "区间"}（\${hit.start}–\${hit.end}px）\` : "空白";
});

onMounted(() => {
  ruler = new Ruler({
    length: 620,
    zoom: 1,
    snap: 10,
    marker: marker.value,
    ranges,
    label: "时间线标尺",
    onSeek: ({ value }) => (marker.value = value)
  });
  ruler.appendTo(host.value!);
});

onBeforeUnmount(() => {
  ruler?.destroy();
  ruler = null;
});

function jump(step: number) {
  const next = Math.max(0, Math.min(620, (ruler?.marker ?? 0) + step * 20));
  ruler?.setMarker(next);
  marker.value = next;
}

function markRange(range: RulerRange) {
  const next = (range.start + range.end) / 2;
  ruler?.setMarker(next);
  marker.value = next;
}
<\/script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <button type="button" class="doc-demo-btn" @click="jump(-1)">← 20px</button>
      <button type="button" class="doc-demo-btn" @click="jump(1)">20px →</button>
      <button v-for="range in ranges" :key="range.label" type="button" class="doc-demo-btn" @click="markRange(range)">
        {{ range.label }}
      </button>
      <span class="doc-demo-hint">标记 {{ marker }}px · 位于 {{ active }}</span>
    </div>
    <div ref="host" class="doc-demo-ruler-host" />
    <p class="doc-demo-hint">
      <code>ranges</code> 画在刻度层下面，超出可视范围的部分会被裁掉；<code>className</code> / <code>color</code>
      控制区间外观。吸附步长设为 10px，所以标记总是落在 10 的倍数上。
    </p>
  </div>
</template>
`;export{n as default};
