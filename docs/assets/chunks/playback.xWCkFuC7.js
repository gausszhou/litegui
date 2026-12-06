const n=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { TrackTimeline, formatTimecode, type TrackTimelineTrack } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const time = ref(0);
const zoom = ref(28);
const playing = ref(false);
const snap = ref<number | false>(0.5);
const log = ref<string[]>([]);
let timeline: TrackTimeline | null = null;

const tracks: TrackTimelineTrack[] = [
  {
    id: "v1",
    label: "V1",
    clips: [
      { id: "c1", trackId: "v1", start: 0, duration: 4, label: "片头", kind: "video" },
      { id: "c2", trackId: "v1", start: 6, duration: 5, label: "访谈", kind: "video" }
    ]
  },
  {
    id: "a1",
    label: "A1",
    kind: "audio",
    clips: [{ id: "c3", trackId: "a1", start: 1, duration: 12, label: "环境音", kind: "audio" }]
  }
];

const clock = () => formatTimecode(time.value, 24);

function record(text: string) {
  log.value = [text, ...log.value].slice(0, 4);
}

function togglePlay() {
  timeline?.toggle();
}

function step(delta: number) {
  timeline?.setTime(time.value + delta);
}

function toggleSnap() {
  snap.value = snap.value === false ? 0.5 : false;
  timeline?.setSnap(snap.value);
  record(\`snap = \${snap.value === false ? "off" : \`\${snap.value}s\`}\`);
}

onMounted(() => {
  timeline = new TrackTimeline({
    tracks,
    duration: 16,
    zoom: zoom.value,
    snap: snap.value,
    // 额外的吸附目标：播放头吸到这两个标尺点上比网格更「粘」
    snapPoints: [4, 10],
    headerWidth: 80,
    trackHeight: 30,
    onTimeChange: value => (time.value = value),
    onPlayChange: value => {
      playing.value = value;
      record(value ? "playchange：播放" : "playchange：暂停");
    },
    onZoomChange: value => (zoom.value = value),
    onSelect: clip => record(clip ? \`选中 \${clip.id}\` : "取消选中")
  });
  timeline.appendTo(host.value as HTMLElement);
  timeline.on("timeupdate", value => (time.value = value));
});

onBeforeUnmount(() => {
  timeline?.destroy();
  timeline = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <button type="button" class="doc-demo-btn" @click="togglePlay">{{ playing ? "pause()" : "play()" }}</button>
      <button type="button" class="doc-demo-btn" @click="step(-1)">-1s</button>
      <button type="button" class="doc-demo-btn" @click="step(1)">+1s</button>
      <button type="button" class="doc-demo-btn" @click="timeline?.scrollToTime(12)">scrollToTime(12)</button>
      <button type="button" class="doc-demo-btn" :class="{ 'is-active': snap !== false }" @click="toggleSnap">
        吸附 {{ snap === false ? "关" : \`\${snap}s\` }}
      </button>
      <button type="button" class="doc-demo-btn" @click="timeline?.setZoom(48)">setZoom(48)</button>
      <button type="button" class="doc-demo-btn" @click="timeline?.fitDuration()">fitDuration()</button>
      <span class="doc-demo-hint">{{ clock() }} · {{ Math.round(zoom) }}px/s · {{ playing ? "播放中" : "暂停" }}</span>
    </div>
    <div ref="host" class="doc-demo-track-timeline" style="height: 150px" />
    <p class="doc-demo-hint">
      点标尺设播放头、拖动播放头、拖片段两端改时长；\`Space\` 播放 / 暂停、\`←\` \`→\` 一个吸附步长、\`Home\` / \`End\` 跳首尾、\`Esc\` 取消选中。
      缩放会保持锚点时间在屏幕上的位置。
    </p>
    <ul class="doc-demo-log">
      <li v-for="entry in log" :key="entry">{{ entry }}</li>
    </ul>
  </div>
</template>
`;export{n as default};
