const n=`<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { TrackTimeline, formatTimecode, type TrackTimelineClip, type TrackTimelineTrack } from "@gausszhou/litegui-components";

const host = ref<HTMLElement>();
const status = ref("片段内容由应用自己渲染");
let timeline: TrackTimeline | null = null;

const tracks: TrackTimelineTrack[] = [
  {
    id: "v1",
    label: "V1 · 视频",
    height: 40,
    kind: "video",
    clips: [
      { id: "v1-a", trackId: "v1", start: 0, duration: 5, label: "片头", kind: "video" },
      { id: "v1-b", trackId: "v1", start: 6, duration: 6, label: "访谈", kind: "video" }
    ]
  },
  {
    id: "a1",
    label: "A1 · 音乐",
    height: 40,
    kind: "audio",
    clips: [{ id: "a1-a", trackId: "a1", start: 1, duration: 12, label: "主题曲", kind: "audio" }]
  }
];

/** 视频片段画成一排缩略图，音频片段画成假波形 */
function renderClip(clip: TrackTimelineClip, host: HTMLElement, instance: TrackTimeline) {
  const row = document.createElement("span");
  // host 是 .lg-track-timeline__clip-body，宽度不定高；绝对定位才能铺满整个片段
  row.style.cssText =
    "position:absolute;left:0;right:0;top:0;bottom:0;display:flex;gap:2px;align-items:center;overflow:hidden";
  const count = Math.max(1, Math.round(clip.duration * instance.zoom / 34));
  for (let index = 0; index < count; index += 1) {
    const cell = document.createElement("span");
    if (clip.kind === "audio") {
      const height = 30 + ((index * 37) % 60);
      cell.style.cssText = \`flex:0 0 3px;height:\${height}%;background:rgba(255,255,255,0.65);border-radius:1px\`;
    } else {
      const hue = (index * 24 + 200) % 360;
      cell.style.cssText = \`flex:1 0 22px;height:100%;border-radius:2px;background:linear-gradient(135deg,hsl(\${hue} 45% 52%),hsl(\${hue + 24} 40% 38%))\`;
    }
    row.append(cell);
  }
  host.append(row);
}

function renderTrackHeader(track: TrackTimelineTrack, host: HTMLElement) {
  const badge = document.createElement("span");
  badge.className = "doc-tt-badge";
  badge.textContent = track.kind === "audio" ? "A" : "V";
  host.append(badge);
}

function renderRulerExtra(host: HTMLElement, instance: TrackTimeline) {
  // 标尺上的 in / out 区间标记，随缩放一起重算
  const range = document.createElement("span");
  range.style.cssText = \`position:absolute;top:0;height:100%;left:\${6 * instance.zoom}px;width:\${6 * instance.zoom}px;background:rgba(71,114,179,0.22);border-left:1px solid rgba(71,114,179,0.7);border-right:1px solid rgba(71,114,179,0.7);pointer-events:none\`;
  host.append(range);
}

onMounted(() => {
  timeline = new TrackTimeline({
    tracks,
    duration: 18,
    zoom: 30,
    headerWidth: 110,
    trackHeight: 34,
    renderClip,
    renderTrackHeader,
    renderRulerExtra,
    onSelect: clip => (status.value = clip ? \`选中「\${clip.label}」 \${clip.start}s 起\` : "取消选中")
  });
  timeline.appendTo(host.value as HTMLElement);
  status.value = \`时间码 \${formatTimecode(timeline.time, 24)}\`;
});

onBeforeUnmount(() => {
  timeline?.destroy();
  timeline = null;
});
<\/script>

<template>
  <div class="doc-demo">
    <div class="doc-demo-actions">
      <button type="button" class="doc-demo-btn" @click="timeline?.fitDuration()">fitDuration()</button>
      <button type="button" class="doc-demo-btn" @click="timeline?.zoomBy(1.3)">zoomBy(1.3)</button>
      <span class="doc-demo-hint">{{ status }}</span>
    </div>
    <div ref="host" class="doc-demo-track-timeline" style="height: 170px" />
    <p class="doc-demo-hint">
      \`renderClip\` 接管片段内容（缩略图 / 波形），\`renderTrackHeader\` 改轨道头，\`renderRulerExtra\` 在标尺上叠 in/out 区间；
      缩放重绘会重新调用它们。
    </p>
  </div>
</template>
`;export{n as default};
