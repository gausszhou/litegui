---
title: TrackTimeline
description: 多轨时间轴：标尺、轨道、片段、播放头、缩放与拖拽
---

# TrackTimeline

`TrackTimeline` 是**多轨时间轴**：上面是时间标尺，下面是一列轨道，每条轨道上是若干时间区间（片段），中间一条播放头。

它只负责「时间轴本身」——标尺刻度、轨道布局、片段的几何与交互、播放头、缩放、吸附；**片段里画什么交给应用**：

- `clip.content`：一段文字或 HTML（简单场景）；
- `renderClip(clip, host)`：自己往 `host` 里塞缩略图、波形、字幕块（复杂场景，例如 filmcraft 的媒体缩略图）；
- `renderTrackHeader(track, host)`：轨道头上的静音/独奏/锁定按钮。

组件不做的：多选、波纹编辑、转场、关键帧曲线——那些留给应用或后续组件。

<ComponentDemo name="track-timeline/basic" title="时间轴：缩放 / 播放 / 拖拽片段 / 选中" height="290px" />

<<< @/demos/track-timeline/basic.vue

## 用法

```ts
import { TrackTimeline } from "@gausszhou/litegui-components";

const timeline = new TrackTimeline({
  duration: 30,          // 秒
  zoom: 24,              // 每秒 24px
  snap: 0.5,             // 吸附到 0.5s；false 关闭
  tracks: [
    {
      id: "v1",
      label: "V1",
      clips: [
        { id: "c1", trackId: "v1", start: 2, duration: 6, label: "开场", kind: "video" },
        { id: "c2", trackId: "v1", start: 10, duration: 4, label: "访谈" }
      ]
    },
    {
      id: "a1",
      label: "A1",
      kind: "audio",
      clips: [{ id: "c3", trackId: "a1", start: 0, duration: 14, label: "环境音", kind: "audio" }]
    }
  ],
  renderTrackHeader: (track, host) => {
    const mute = document.createElement("button");
    mute.textContent = "M";
    host.append(mute);
  },
  onSelect: clip => console.log("选中", clip?.id),
  onClipMove: ({ clip, previous }) => {
    console.log(`移动 ${clip.id}：${previous.start}s → ${clip.start}s`);
  }
});

timeline.appendTo(panel);
```

## API

### 构造选项

| 选项 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| `tracks` | `TrackTimelineTrack[]` | `[]` | 轨道与片段 |
| `duration` | `number` | 片段终点 / 60 | 总时长（秒），不会小于最晚片段终点 |
| `time` | `number` | `0` | 播放头位置 |
| `zoom` | `number` | `24` | 每秒像素 |
| `minZoom` / `maxZoom` | `number` | `4` / `2000` | 缩放边界 |
| `snap` | `number \| false` | `0.5` | 网格吸附步长（秒），`false` 关闭 |
| `snapPoints` | `number[] \| () => number[]` | — | 额外吸附目标（片段边界、标记、播放头…） |
| `snapPx` | `number` | `6` | 吸附的像素容差（换算成秒后比较） |
| `fps` | `number` | `24` | 时间码与方向键步长 |
| `headerWidth` | `number` | `132` | 轨道头宽度，`0` 隐藏 |
| `trackHeight` | `number` | `34` | 默认轨道高度 |
| `showRuler` | `boolean` | `true` | 是否显示标尺 |
| `followPlayhead` | `boolean` | `true` | 播放时自动横向跟随 |
| `minClipDuration` | `number` | `0.1` | 拖拽缩短的最小片段时长 |
| `renderClip` / `renderTrackHeader` | 回调 | — | 接管片段内容 / 轨道头内容 |
| `renderRulerExtra` | 回调 | — | 标尺附加内容（标记、in/out 区间），每次重绘标尺后调用 |
| `onSelect` / `onTimeChange` / `onPlayChange` / `onZoomChange` | 回调 | — | 状态变化 |
| `onClipMove` / `onClipResize` | 回调 | — | 拖拽结束，载荷 `{ clip, trackId, previous }` |
| `onTrackClick` / `onSelectTrack` | 回调 | — | 空白处点击 / 轨道头点击 |

### 轨道与片段

```ts
interface TrackTimelineTrack {
  id: string;
  label?: string;
  height?: number;
  kind?: string;        // video / audio / …
  muted?: boolean;
  locked?: boolean;     // 锁定后片段不能拖
  className?: string;
  data?: unknown;
  clips: TrackTimelineClip[];
}

interface TrackTimelineClip {
  id: string;
  trackId: string;
  start: number;        // 秒
  duration: number;     // 秒
  label?: string;
  kind?: string;        // 应用到 data-kind，供 CSS 上色
  className?: string;
  color?: string;       // 覆盖 --lg-track-timeline-clip-color
  locked?: boolean;
  draggable?: boolean;  // 默认 true
  content?: string;     // 简单内容
  data?: unknown;       // 原样回传
}
```

### 方法 / 属性

| 成员 | 说明 |
| --- | --- |
| `setTracks(tracks)` / `setDuration(sec)` | 换模型 / 改总时长 |
| `addClip(clip)` / `updateClip(id, patch)` / `removeClip(id)` | 增删改片段（会重排、重算时长） |
| `getTrack(id)` / `getClip(id)` | 取轨道 / 片段 |
| `setTime(sec)` / `time` | 播放头位置（会吸附） |
| `play(from?)` / `pause()` / `toggle()` / `isPlaying` | 播放控制（`requestAnimationFrame`） |
| `setZoom(z, anchorTime?)` / `zoomBy(f)` / `fitDuration()` / `zoom` | 缩放（保持锚点时间在屏幕上的位置） |
| `setSnap(value)` | 改吸附步长 |
| `select(clip \| id \| null)` / `selectedClip` | 选中片段 |
| `scrollToTime(sec)` | 横向滚动到指定时间 |
| `timeFromClientX(x)` | 客户端坐标 → 时间（已吸附、已夹取），供应用做命中判断 |
| `appendTo(parent)` / `destroy()` | 挂载 / 销毁 |

### 事件

| 事件 | 载荷 |
| --- | --- |
| `select` | `clip \| null` |
| `timechange` | `time` |
| `timeupdate` | `time`（每次播放帧，不触发 `timechange` 回调） |
| `playchange` | `boolean` |
| `zoomchange` | `zoom` |
| `clipmove` / `clipresize` | `{ clip, trackId, previous }` |
| `trackclick` | `{ track, time }` |
| `selecttrack` | `track` |

## 交互

| 操作 | 行为 |
| --- | --- |
| 点 / 拖标尺 | 设置播放头（先试 `snapPoints`，再退到网格吸附） |
| 拖播放头 | 同上 |
| 点片段 | 选中（锁定轨道也能选中，只是不能拖） |
| 拖片段 | 水平移动（吸附、夹在 `[0, duration - 时长]`），松手发 `clipmove` |
| 拖片段两端 | 改时长（左端同时改起点），松手发 `clipresize` |
| `Space` | 播放 / 暂停（焦点在组件内时） |
| `←` / `→` | 前后一个吸附步长；按住 `Shift` 为 1 秒 |
| `Home` / `End` | 跳到开头 / 结尾 |
| `Esc` | 取消选中 |

## DOM 结构

```html
<div class="lg-track-timeline" tabindex="0" data-playing="false">
  <div class="lg-track-timeline__scroll">
    <div class="lg-track-timeline__content">
      <div class="lg-track-timeline__ruler-row">
        <div class="lg-track-timeline__corner"></div>
        <div class="lg-track-timeline__ruler">
          <span class="lg-track-timeline__tick is-major"><em class="lg-track-timeline__tick-label">5s</em></span>
        </div>
      </div>
      <div class="lg-track-timeline__tracks">
        <div class="lg-track-timeline__track" data-track-id="v1">
          <div class="lg-track-timeline__track-head">…</div>
          <div class="lg-track-timeline__lane">
            <div class="lg-track-timeline__clip is-draggable" data-clip-id="c1">
              <span class="lg-track-timeline__clip-body">开场</span>
              <span class="lg-track-timeline__handle lg-track-timeline__handle--start"></span>
              <span class="lg-track-timeline__handle lg-track-timeline__handle--end"></span>
            </div>
          </div>
        </div>
      </div>
      <div class="lg-track-timeline__playhead"><span class="lg-track-timeline__playhead-head"></span></div>
    </div>
  </div>
</div>
```

轨道头与标尺分别用 `position: sticky` 固定在左边与顶部，因此只有一个滚动容器，不需要同步两个 `scrollLeft`。

## 样式变量

```css
.lg-track-timeline {
  --lg-track-timeline-bg: var(--lg-color-bg-alt);
  --lg-track-timeline-ruler-bg: var(--lg-color-header);
  --lg-track-timeline-head-bg: var(--lg-color-header);
  --lg-track-timeline-clip-color: #4772b3;
  --lg-track-timeline-playhead: #e0574a;
  --lg-track-timeline-second: 24px; /* 每秒网格线间距，应用按 zoom 同步 */
}
```

## 注意

- **片段对象会被就地修改**：拖拽直接把 `start` / `duration` 写回你传入的片段对象，松手后发事件。应用要做撤销就把 `previous` 存进历史栈。
- 拖拽过程中不逐帧发事件（只有一次 `clipmove` / `clipresize`）；需要实时反馈就读 `getClip(id)`，几何已经更新。
- `duration` 不会小于最晚片段终点：`addClip` 一个超出末尾的片段会把总时长撑大。
- 缩放保持锚点时间在屏幕上的位置，滚动位置会跟着补偿。
- 吸附顺序是**先 `snapPoints` 后网格**：只有落进 `snapPx` 像素容差的吸附点才会抢走，否则继续用 `snap` 网格。
  两者的容差是同一个，所以放大后吸附会更「粘」，缩小时不会误吸。
