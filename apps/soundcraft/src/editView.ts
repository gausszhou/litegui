/** The Edit window: track list, rulers, track headers, lanes and clip list. */

import {
  BEATS_PER_BAR,
  beatToSec,
  clamp,
  formatDb,
  minSecs,
  secToBeat,
  sessionDuration,
  type Clip,
  type Session,
  type Track
} from "./project";
import { escapeHtml, panLabel, trackBadge, trackKindLabel, type UiState } from "./ui";

export const HEAD_WIDTH = 214;
export const RULER_HEIGHT = 76;

export function automationY(track: Track, value: number, height: number): number {
  const isPan = track.automation.parameter === "pan";
  const min = isPan ? -100 : -60;
  const max = isPan ? 100 : 6;
  const ratio = (value - min) / (max - min);
  return clamp((1 - ratio) * (height - 10) + 5, 2, height - 2);
}

function automationValueFromY(track: Track, y: number, height: number): number {
  const isPan = track.automation.parameter === "pan";
  const min = isPan ? -100 : -60;
  const max = isPan ? 100 : 6;
  const ratio = 1 - (clamp(y, 5, height - 5) - 5) / (height - 10);
  const value = min + ratio * (max - min);
  return isPan ? Math.round(value) : Math.round(value * 10) / 10;
}

export function automationValueAtY(track: Track, y: number, height: number): number {
  return automationValueFromY(track, y, height);
}

function clipLabel(clip: Clip): string {
  return escapeHtml(clip.name);
}

export function midiGeometry(clip: Clip): {
  low: number;
  high: number;
  rows: number;
  rowHeight: number;
  rollHeight: number;
} {
  const pitches = clip.events.map(event => event.pitch);
  const low = clamp(Math.min(...pitches) - 2, 0, 120);
  const high = clamp(Math.max(...pitches) + 2, low + 8, 121);
  const rows = high - low;
  const rowHeight = clamp(Math.floor(168 / rows), 5, 10);
  return { low, high, rows, rowHeight, rollHeight: rows * rowHeight };
}

function midiNotes(clip: Clip, width: number, height: number): string {
  const pitches = clip.events.map(event => event.pitch);
  if (!pitches.length) return "";
  const low = Math.min(...pitches) - 2;
  const high = Math.max(...pitches) + 2;
  const span = Math.max(6, high - low);
  const rowHeight = Math.max(2, (height - 8) / span);
  return clip.events
    .map(event => {
      const left = (event.beat / clip.length) * width;
      const noteWidth = Math.max(3, (event.length / clip.length) * width);
      const top = 4 + (high - event.pitch) * rowHeight;
      return `<span class="sc-clip-note" style="left:${left.toFixed(1)}px;top:${top.toFixed(
        1
      )}px;width:${noteWidth.toFixed(1)}px;height:${Math.max(2, rowHeight - 0.8).toFixed(1)}px"></span>`;
    })
    .join("");
}

function clipBlock(clip: Clip, track: Track, ui: UiState, height: number): string {
  const left = clip.start * ui.zoom;
  const width = Math.max(10, clip.length * ui.zoom);
  const compact = track.automation.open;
  const clipHeight = compact ? 20 : height;
  const midi = clip.kind === "midi" || track.kind === "instrument";
  const selected = ui.selectedClip === clip.id;
  return `<div class="sc-clip${selected ? " is-selected" : ""}${midi ? " is-midi" : ""}${
    compact ? " is-compact" : ""
  }" data-clip-id="${clip.id}" data-track-id="${track.id}" data-clip-kind="${midi ? "midi" : "audio"}" data-clip-start="${
    clip.start
  }" data-clip-length="${clip.length}" style="left:${left.toFixed(1)}px;width:${width.toFixed(
    1
  )}px;height:${clipHeight}px;--clip-color:${track.color}" title="${clipLabel(clip)} · ${
    clip.length / BEATS_PER_BAR
  } bars">
    <span class="sc-clip-name">${clipLabel(clip)}</span>
    ${
      midi
        ? `<span class="sc-clip-body">${midiNotes(clip, width, clipHeight)}</span>`
        : `<canvas class="sc-clip-wave" data-wave-clip="${clip.id}" width="${Math.max(
            2,
            Math.round(width)
          )}" height="${Math.max(8, Math.round(clipHeight))}"></canvas>`
    }
    <span class="sc-clip-edge sc-clip-edge--start" data-trim="start" data-clip-id="${clip.id}"></span>
    <span class="sc-clip-edge sc-clip-edge--end" data-trim="end" data-clip-id="${clip.id}"></span>
    ${clip.fades[0] > 0 ? `<span class="sc-clip-fade sc-clip-fade--in" style="width:${clip.fades[0] * ui.zoom}px"></span>` : ""}
    ${clip.fades[1] > 0 ? `<span class="sc-clip-fade sc-clip-fade--out" style="width:${clip.fades[1] * ui.zoom}px"></span>` : ""}
  </div>`;
}

export interface AutomationGeometry {
  points: string;
  dots: Array<{ x: number; y: number }>;
  height: number;
}

/** Polyline + breakpoint dots for a track's automation lane. */
export function automationGeometry(track: Track, zoom: number, laneWidth: number, height: number): AutomationGeometry {
  const curveHeight = Math.max(24, height - 20);
  const mapped = track.automation.points
    .slice()
    .sort((a, b) => a.beat - b.beat)
    .map(point => ({
      x: clamp(point.beat * zoom, 0, laneWidth),
      y: automationY(track, point.value, curveHeight)
    }));
  const path: string[] = [];
  if (!mapped.length) {
    const y = automationY(track, track.automation.parameter === "pan" ? track.pan : track.volumeDb, curveHeight);
    path.push(`0,${y.toFixed(1)}`, `${laneWidth},${y.toFixed(1)}`);
  } else {
    path.push(`0,${mapped[0].y.toFixed(1)}`);
    for (const point of mapped) path.push(`${point.x.toFixed(1)},${point.y.toFixed(1)}`);
    path.push(`${laneWidth},${mapped[mapped.length - 1].y.toFixed(1)}`);
  }
  return { points: path.join(" "), dots: mapped, height: curveHeight };
}

function automationOverlay(track: Track, ui: UiState, laneWidth: number, height: number): string {
  if (!track.automation.open) return "";
  const top = 20;
  const geometry = automationGeometry(track, ui.zoom, laneWidth, height);
  const dots = geometry.dots
    .map(
      (point, index) =>
        `<circle class="sc-auto-point" data-auto-track="${track.id}" data-auto-index="${index}" cx="${point.x.toFixed(
          1
        )}" cy="${point.y.toFixed(1)}" r="3.6"></circle>`
    )
    .join("");
  return `<div class="sc-automation" data-automation-track="${track.id}" data-automation-height="${
    geometry.height
  }" style="top:${top}px;height:${geometry.height}px">
      <span class="sc-automation-label">${track.automation.parameter}</span>
      <svg class="sc-automation-svg" width="${laneWidth}" height="${geometry.height}" aria-hidden="true">
        <polyline class="sc-auto-line" points="${geometry.points}"></polyline>
        ${dots}
      </svg>
    </div>`;
}

function trackRow(track: Track, ui: UiState, laneWidth: number): string {
  const collapsed = ui.collapsed.has(track.id);
  const height = collapsed ? 26 : track.height;
  const selected = ui.selectedTrack === track.id;
  const clipHeight = collapsed ? 24 : height - 4;
  return `<div class="sc-track${selected ? " is-selected" : ""}${collapsed ? " is-collapsed" : ""}" data-track-row="${
    track.id
  }">
    <div class="sc-thead" style="height:${height}px" data-track-id="${track.id}">
      <div class="sc-plate" style="--c:${track.color}">
        <span class="sc-plate-dot"></span>
        <span class="sc-plate-name">${escapeHtml(track.name)}</span>
        <span class="sc-plate-kind">${trackKindLabel(track)}</span>
        <button class="sc-plate-caret" data-action="track-menu" data-track-id="${track.id}" title="Track menu">▾</button>
      </div>
      ${
        collapsed
          ? ""
          : `<div class="sc-thead-controls">
              <button class="sc-arm${track.armed ? " is-on" : ""}" data-action="toggle-arm" data-track-id="${
                track.id
              }" title="Record enable"></button>
              <button class="sc-solo${track.solo ? " is-on" : ""}" data-action="toggle-solo" data-track-id="${
                track.id
              }" title="Solo">S</button>
              <button class="sc-mute${track.mute ? " is-on" : ""}" data-action="toggle-mute" data-track-id="${
                track.id
              }" title="Mute">M</button>
              <button class="sc-input-select" data-action="track-input" data-track-id="${
                track.id
              }" title="Input">${track.input} ▾</button>
            </div>
            <div class="sc-thead-row">
              <button class="sc-plain-select" data-action="track-view" data-track-id="${track.id}">${trackBadge(
                track
              )} ▾</button>
              <span class="sc-value">vol ${formatDb(track.volumeDb)}</span>
              <span class="sc-value">pan ${panLabel(track.pan)}</span>
            </div>
            <div class="sc-thead-row sc-thead-row--foot">
              <button class="sc-auto-mode${track.automation.open ? " is-open" : ""}" data-action="track-automation" data-track-id="${
                track.id
              }">${track.automation.open ? "volume" : "read"} ▾</button>
              <span class="sc-thead-status">${track.inserts[0] ?? ""}</span>
            </div>`
      }
    </div>
    <div class="sc-lane${track.automation.open ? " is-automation" : ""}" data-lane-track="${
      track.id
    }" style="height:${height}px;width:${laneWidth}px">
      ${track.clips.map(clip => clipBlock(clip, track, ui, clipHeight)).join("")}
      ${automationOverlay(track, ui, laneWidth, height)}
    </div>
  </div>`;
}

function ruler(ui: UiState, session: Session, laneWidth: number): string {
  const zoom = ui.zoom;
  const totalBeats = sessionDuration(session);
  const durationSec = beatToSec(totalBeats, session.tempo);
  const barWidth = zoom * BEATS_PER_BAR;
  const barStep = barWidth < 28 ? Math.ceil(28 / barWidth) : 1;
  const beatVisible = zoom >= 11;

  const barTicks: string[] = [];
  const beatTicks: string[] = [];
  for (let bar = 0; bar <= session.bars; bar += 1) {
    const x = bar * barWidth;
    barTicks.push(`<span class="sc-tick is-major" style="left:${x}px"></span>`);
    if (bar % barStep === 0 && bar < session.bars) {
      barTicks.push(`<span class="sc-tick-label" style="left:${x + 4}px">${bar + 1}</span>`);
    }
    if (beatVisible && bar < session.bars) {
      for (let beat = 1; beat < BEATS_PER_BAR; beat += 1) {
        beatTicks.push(`<span class="sc-tick" style="left:${x + beat * zoom}px"></span>`);
      }
    }
  }

  const secTicks: string[] = [];
  for (let sec = 0; sec <= durationSec; sec += 5) {
    const x = secToBeat(sec, session.tempo) * zoom;
    secTicks.push(
      `<span class="sc-sec-tick" style="left:${x}px"><em>${minSecs(sec)}</em></span>`
    );
  }

  const markers = session.markers
    .map(
      marker => `<button class="sc-marker" data-action="goto-marker" data-beat="${marker.beat}" style="left:${
        marker.beat * zoom
      }px;--marker-color:${marker.color}" title="${escapeHtml(marker.name)}">
        <span class="sc-marker-flag"></span><span class="sc-marker-name">${escapeHtml(marker.name)}</span>
      </button>`
    )
    .join("");

  const grid = ui.grid;
  const gridTicks: string[] = [];
  for (let beat = 0; beat <= totalBeats; beat += grid) {
    gridTicks.push(`<span class="sc-grid-tick" style="left:${beat * zoom}px"></span>`);
  }

  const loop = ui.loop;
  const loopLeft = loop.start * zoom;
  const loopWidth = Math.max(0, (loop.end - loop.start) * zoom);

  return `<div class="sc-ruler" style="--head:${HEAD_WIDTH}px;--lane:${laneWidth}px" id="sc-ruler">
    <div class="sc-ruler-row sc-ruler-row--bars">
      <div class="sc-ruler-label"><span>Bars|Beats</span></div>
      <div class="sc-ruler-lane" id="sc-ruler-lane" style="width:${laneWidth}px">
        ${gridTicks.join("")}
        ${barTicks.join("")}
        ${beatTicks.join("")}
        ${loop.on ? `<span class="sc-loop-region" style="left:${loopLeft}px;width:${loopWidth}px"></span>` : ""}
        <span class="sc-ruler-cursor" id="sc-ruler-playhead" style="left:${ui.playhead * zoom}px"></span>
      </div>
    </div>
    <div class="sc-ruler-row sc-ruler-row--secs">
      <div class="sc-ruler-label"><span>Min:Secs</span></div>
      <div class="sc-ruler-lane" style="width:${laneWidth}px">${secTicks.join("")}</div>
    </div>
    <div class="sc-ruler-row sc-ruler-row--tempo">
      <div class="sc-ruler-label"><span>Tempo</span></div>
      <div class="sc-ruler-lane" style="width:${laneWidth}px">
        <span class="sc-tempo-bar"></span>
        <span class="sc-tempo-value" style="left:18px">${session.tempo}</span>
      </div>
    </div>
    <div class="sc-ruler-row sc-ruler-row--meter">
      <div class="sc-ruler-label"><span>Meter</span></div>
      <div class="sc-ruler-lane" style="width:${laneWidth}px">
        <span class="sc-meter-value">${session.meterNum}/${session.meterDen}</span>
      </div>
    </div>
    <div class="sc-ruler-row sc-ruler-row--markers">
      <div class="sc-ruler-label"><span>Markers</span></div>
      <div class="sc-ruler-lane" style="width:${laneWidth}px">${markers}</div>
    </div>
  </div>`;
}

function trackSidebar(session: Session, ui: UiState): string {
  const groups = Array.from(new Set(session.tracks.map(track => track.group).filter(group => group !== "Master")));
  return `<aside class="sc-tracklist">
    <header class="sc-side-head">Tracks</header>
    <div class="sc-side-body">
      ${session.tracks
        .map(
          track => `<button class="sc-side-row${ui.selectedTrack === track.id ? " is-selected" : ""}" data-action="select-track" data-track-id="${
            track.id
          }">
            <span class="sc-side-dot" style="background:${track.color}"></span>
            <span class="sc-side-name">${escapeHtml(track.name)}</span>
            ${track.mute ? `<span class="sc-side-flag">M</span>` : ""}
            ${track.solo ? `<span class="sc-side-flag is-solo">S</span>` : ""}
          </button>`
        )
        .join("")}
    </div>
    <header class="sc-side-head sc-side-head--split">Groups</header>
    <div class="sc-side-body sc-side-body--groups">
      <button class="sc-side-row sc-side-row--group is-selected"><span class="sc-side-name">&lt;ALL&gt;</span></button>
      ${groups
        .map(
          group => `<button class="sc-side-row sc-side-row--group" data-action="select-group" data-group="${escapeHtml(
            group
          )}"><span class="sc-side-name">${escapeHtml(group)}</span></button>`
        )
        .join("")}
    </div>
  </aside>`;
}

function clipsPane(session: Session, ui: UiState): string {
  const rows = session.tracks
    .flatMap(track => track.clips.map(clip => ({ track, clip })))
    .sort((a, b) => a.clip.start - b.clip.start)
    .map(({ track, clip }) => {
      const channels = clip.kind === "midi" ? "MIDI" : "1ch";
      return `<button class="sc-clip-row${ui.selectedClip === clip.id ? " is-selected" : ""}" data-action="select-clip" data-clip-id="${
        clip.id
      }">
        <span class="sc-clip-chip" style="background:${track.color}"></span>
        <span class="sc-clip-row-name">${escapeHtml(clip.name)}</span>
        <span class="sc-clip-row-meta">(${channels})</span>
      </button>`;
    })
    .join("");
  return `<aside class="sc-clips-pane">
    <header class="sc-side-head">Clips</header>
    <div class="sc-side-body">${rows}</div>
  </aside>`;
}

export function renderEditView(session: Session, ui: UiState): string {
  const laneWidth = Math.max(720, sessionDuration(session) * ui.zoom + 90);
  const rows = session.tracks.map(track => trackRow(track, ui, laneWidth)).join("");
  return `<div class="sc-edit">
    ${trackSidebar(session, ui)}
    <div class="sc-edit-main">
      <div class="sc-edit-scroll" id="sc-edit-scroll">
        <div class="sc-rows" id="sc-rows" style="width:${HEAD_WIDTH + laneWidth}px">
          ${ruler(ui, session, laneWidth)}
          ${rows}
          <div class="sc-playhead" id="sc-playhead" style="left:${HEAD_WIDTH + ui.playhead * ui.zoom}px">
            <span class="sc-playhead-head"></span>
          </div>
        </div>
      </div>
    </div>
    ${clipsPane(session, ui)}
  </div>`;
}


