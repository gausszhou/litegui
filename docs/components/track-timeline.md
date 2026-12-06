---
title: TrackTimeline
description: 多轨时间轴：标尺、轨道、片段、播放头、缩放与拖拽
---

# TrackTimeline

多轨时间轴：上面是时间标尺，下面一列轨道，每条轨道上是若干时间区间（片段），中间一条播放头。组件只负责时间轴本身——刻度、布局、片段几何与交互、播放头、缩放与吸附；**片段里画什么交给应用**。

## 基础用法

`tracks` 描述轨道与片段（时间是秒），`zoom` 是每秒像素；点标尺设播放头，拖片段移动、拖两端改时长。

<ComponentDemo name="track-timeline/basic" title="缩放、播放、拖拽片段与选中" height="300px" />

## 自定义片段与轨道头

`renderClip(clip, host)` 接管片段内容（缩略图、波形、字幕块；回调时 `host` 已挂载，可读 `parentElement` 拿片段元素），`renderTrackHeader(track, host)` 改轨道头，`renderRulerExtra(host)` 在标尺上叠标记或 in/out 区间；每次重绘都会重新调用。

<ComponentDemo name="track-timeline/render" title="缩略图、波形与标尺区间" height="300px" />

## 播放、缩放与吸附

`play()` / `toggle()` 走 `requestAnimationFrame`，`zoom` 缩放保持锚点时间在屏幕上的位置，`snap` 是网格步长，`snapPoints` 是额外的吸附目标（片段边界、标记、播放头）。

<ComponentDemo name="track-timeline/playback" title="播放、跳转、缩放与吸附开关" height="320px" />

## API

### Attributes

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `tracks` | `TrackTimelineTrack[]` | `[]` | 轨道与片段 |
| `duration` | `number` | 最晚片段终点 / 60 | 总时长（秒），不会小于最晚片段终点 |
| `time` | `number` | `0` | 播放头位置 |
| `zoom` | `number` | `24` | 每秒像素 |
| `minZoom` / `maxZoom` | `number` | `4` / `2000` | 缩放边界 |
| `snap` | `number \| false` | `0.5` | 网格吸附步长（秒），`false` 关闭 |
| `snapPoints` | `number[] \| () => number[]` | — | 额外吸附目标 |
| `snapPx` | `number` | `6` | 吸附的像素容差 |
| `fps` | `number` | `24` | 时间码与方向键步长 |
| `headerWidth` | `number` | `132` | 轨道头宽度，`0` 隐藏 |
| `trackHeight` | `number` | `34` | 默认轨道高度 |
| `showRuler` | `boolean` | `true` | 是否显示标尺 |
| `followPlayhead` | `boolean` | `true` | 播放时自动横向跟随 |
| `minClipDuration` | `number` | `0.1` | 拖拽缩短的最小片段时长 |
| `interactive` | `boolean` | `true` | `false` 时只渲染，指针 / 键盘交互完全交给应用（只读预览、自定义编辑器） |
| `renderClip` | `(clip, host, timeline) => void` | — | 接管片段内容 |
| `renderTrackHeader` | `(track, host, timeline) => void` | — | 接管轨道头内容 |
| `renderRulerExtra` | `(host, timeline) => void` | — | 标尺附加内容，每次重绘标尺后调用 |
| `onSelect` / `onTimeChange` / `onPlayChange` / `onZoomChange` | 回调 | — | 状态变化 |
| `onClipMove` / `onClipResize` | `(payload, timeline) => void` | — | 拖拽结束，载荷 `{ clip, trackId, previous }` |
| `onTrackClick` / `onSelectTrack` | 回调 | — | 空白处点击 / 轨道头点击 |

轨道是 `{ id, label?, height?, kind?, muted?, locked?, className?, data?, clips }`；片段是 `{ id, trackId, start, duration, label?, kind?, className?, color?, locked?, draggable?, content?, data? }`。

### Events

| 事件 | 载荷 | 说明 |
| --- | --- | --- |
| `select` | `clip \| null` | 选中片段变化 |
| `timechange` | `time: number` | 播放头位置变化（`setTime` / 拖标尺） |
| `timeupdate` | `time: number` | 每次播放帧，不触发 `timechange` 回调 |
| `playchange` | `boolean` | 播放 / 暂停 |
| `zoomchange` | `zoom: number` | 缩放变化 |
| `clipmove` / `clipresize` | `{ clip, trackId, previous }` | 拖拽结束（拖拽过程中不逐帧派发） |
| `trackclick` | `{ track, time }` | 点轨道空白处 |
| `selecttrack` | `track` | 点轨道头 |

### Instance

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `root` / `scroll` / `content` / `ruler` / `playhead` | `HTMLElement` | 根节点、滚动容器、内容层、标尺、播放头 |
| `duration` / `time` / `zoom` / `isPlaying` / `selectedClip` | `number` / `number` / `number` / `boolean` / `clip \| null` | 只读状态 |
| `setTracks(tracks)` / `setDuration(sec)` | `(...) => this` | 换模型 / 改总时长 |
| `addClip(clip)` / `updateClip(id, patch)` / `removeClip(id)` | `(...) => this` | 增删改片段（会重排、重算时长） |
| `getTrack(id)` / `getClip(id)` | `(...) => TrackTimelineTrack \| undefined` | 取轨道 / 片段 |
| `setTime(sec, { emit, raw })` | `(sec: number, opts?) => this` | 播放头位置（默认吸附） |
| `play(from?)` / `pause()` / `toggle()` | `(...) => this` | 播放控制 |
| `setZoom(z, anchorTime?)` / `zoomBy(factor, anchorTime?)` / `fitDuration()` | `(...) => this` | 缩放 |
| `setSnap(value)` | `(value: number \| false) => this` | 改吸附步长 |
| `select(clip \| id \| null)` | `(...) => this` | 选中片段 |
| `scrollToTime(sec)` / `timeFromClientX(x)` | `(...) => this` / `(x: number) => number` | 滚动到时间 / 客户端坐标转时间（已吸附、已夹取） |
| `render()` / `appendTo(parent)` / `destroy()` | `(...) => this` / `(parent) => this` / `() => void` | 重绘 / 挂载 / 销毁 |

### 交互

| 操作 | 行为 |
| --- | --- |
| 点 / 拖标尺、拖播放头 | 设置播放头（先试 `snapPoints`，再退到网格吸附） |
| 点片段 | 选中（锁定轨道也能选中，只是不能拖） |
| 拖片段 / 拖片段两端 | 移动（吸附并夹在 `[0, duration - 时长]`）/ 改时长，松手派发一次事件 |
| `Space` | 播放 / 暂停（焦点在组件内时） |
| `←` / `→` | 前后一个吸附步长，按住 `Shift` 为 1 秒 |
| `Home` / `End` | 跳到开头 / 结尾 |
| `Esc` | 取消选中 |

### 样式钩子

`.lg-track-timeline`、`__scroll`、`__content`、`__ruler-row`、`__corner`、`__ruler`、`__tick`、`__tick-label`、`__track`、`__track-head`、`__lane`、`__clip`（`is-selected` / `data-kind`）、`__handle--start` / `__handle--end`、`__playhead`。

可覆盖的变量：`--lg-track-timeline-bg`、`--lg-track-timeline-ruler-bg`、`--lg-track-timeline-head-bg`、`--lg-track-timeline-clip-color`、`--lg-track-timeline-playhead`。

> `interactive: false` 时不绑定标尺 / 播放头 / 轨道头 / 片段指针事件，也不响应组件快捷键；
> 但 `setTime` / `select` / `setZoom` 等程序化 API 与事件派发仍可用，应用可基于 `timeFromClientX()` 自己接线。

> **片段对象会被就地修改**：拖拽直接把 `start` / `duration` 写回传入的片段对象，松手后发事件；要做撤销就把 `previous` 存进历史栈。
