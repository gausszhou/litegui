const n=`<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from "vue";
import { TrackTimeline, type ClipDragPayload, type TrackTimelineTrack } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const status = ref("点一条片段选中，拖它移动");
const playing = ref(false);
const time = ref(0);
const zoom = ref(26);
const snap = ref(true);

const timeline = shallowRef<TrackTimeline | null>(null);

const tracks: TrackTimelineTrack[] = [
  {
    id: "v1",
    label: "V1 · 视频",
    clips: [
      { id: "v1-a", trackId: "v1", start: 0, duration: 4, label: "片头", kind: "video", color: "#4a7fd0" },
      { id: "v1-b", trackId: "v1", start: 5, duration: 6, label: "访谈 A", kind: "video", color: "#4a7fd0" },
      { id: "v1-c", trackId: "v1", start: 12.5, duration: 4.5, label: "空镜", kind: "video", color: "#4a7fd0" }
    ]
  },
  {
    id: "v2",
    label: "V2 · 字幕",
    clips: [
      { id: "v2-a", trackId: "v2", start: 5, duration: 3, label: "「第一次见面」", kind: "title" },
      { id: "v2-b", trackId: "v2", start: 12.5, duration: 2.5, label: "「后来……」", kind: "title" }
    ]
  },
  {
    id: "a1",
    label: "A1 · 音乐",
    kind: "audio",
    clips: [{ id: "a1-a", trackId: "a1", start: 0, duration: 17, label: "主题曲 (stereo)", kind: "audio" }]
  },
  {
    id: "a2",
    label: "A2 · 环境",
    kind: "audio",
    clips: [{ id: "a2-a", trackId: "a2", start: 2, duration: 8, label: "房间底噪", kind: "audio", color: "#3f7d5f" }]
  }
];

const clock = computed(() => {
  const total = Math.max(0, time.value);
  const mm = Math.floor(total / 60);
  const ss = Math.floor(total % 60);
  const ff = Math.round((total % 1) * 24);
  return \`\${String(mm).padStart(2, "0")}:\${String(ss).padStart(2, "0")}:\${String(ff).padStart(2, "0")}\`;
});

function onMove(payload: ClipDragPayload) {
  const { clip, previous } = payload;
  status.value = \`移动「\${clip.label ?? clip.id}」：\${previous.start}s → \${clip.start}s（时长 \${clip.duration}s）\`;
}

function onResize(payload: ClipDragPayload) {
  const { clip, previous } = payload;
  status.value = \`改长度「\${clip.label ?? clip.id}」：\${previous.duration}s → \${clip.duration}s\`;
}

onMounted(() => {
  const instance = new TrackTimeline({
    tracks,
    duration: 20,
    zoom: zoom.value,
    snap: 0.5,
    fps: 24,
    headerWidth: 112,
    trackHeight: 30,
    renderTrackHeader: (track, slot) => {
      const badge = document.createElement("span");
      badge.className = "doc-tt-badge";
      badge.textContent = track.kind === "audio" ? "A" : "V";
      slot.append(badge);
    },
    onSelect: clip => {
      status.value = clip ? \`选中「\${clip.label ?? clip.id}」（\${clip.start}s 起，\${clip.duration}s）\` : "取消选中";
    },
    onTimeChange: value => (time.value = value),
    onPlayChange: value => (playing.value = value),
    onClipMove: onMove,
    onClipResize: onResize,
    onZoomChange: value => (zoom.value = value)
  });
  timeline.value = instance;
  if (host.value) instance.appendTo(host.value);

  // 演示用的时间读数：跟随播放头（拖动 / 键盘都会触发 timechange）
  instance.on("timechange", value => (time.value = value));
});

onBeforeUnmount(() => {
  timeline.value?.destroy();
  timeline.value = null;
});

function zoomTo(value: number) {
  zoom.value = value;
  timeline.value?.setZoom(value);
}

function toggleSnap() {
  snap.value = !snap.value;
  timeline.value?.setSnap(snap.value ? 0.5 : false);
}
<\/script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <button type="button" class="doc-demo-btn" @click="timeline?.toggle()">{{ playing ? "暂停" : "播放" }}</button>
      <button type="button" class="doc-demo-btn" @click="timeline?.fitDuration()">适应宽度</button>
      <button type="button" class="doc-demo-btn" :class="{ 'is-active': snap }" @click="toggleSnap">
        吸附 {{ snap ? "开" : "关" }}
      </button>
      <button type="button" class="doc-demo-btn" @click="zoomTo(40)">40px/s</button>
      <button type="button" class="doc-demo-btn" @click="zoomTo(12)">12px/s</button>
      <span class="doc-demo-hint">
        {{ clock }} · {{ Math.round(zoom) }}px/s · {{ status }}
      </span>
    </div>
    <div ref="host" class="doc-demo-track-timeline" />
    <p class="doc-demo-hint">
      拖动片段改位置（吸附到 0.5s）、拖两端改长度，松手才发一次事件；空格播放/暂停、←/→ 一个步长、
      Home/End 跳首尾、Esc 取消选中。轨道头与标尺是 sticky 的，所以只有一个滚动容器。
    </p>
  </div>
</template>
`;export{n as default};
