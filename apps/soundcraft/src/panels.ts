/** Docked bottom panel: MIDI editor, memory locations and undo history. */

import { BEATS_PER_BAR, barsBeatsTicks, clamp, type Clip, type Session, type Track } from "./project";
import { midiGeometry } from "./editView";
import { escapeHtml, type BottomTab, type UiState } from "./ui";

export interface UndoEntry {
  label: string;
  stamp: string;
}

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

function noteName(pitch: number): string {
  return `${NOTE_NAMES[((pitch % 12) + 12) % 12]}${Math.floor(pitch / 12) - 1}`;
}

export function midiClipOf(session: Session, ui: UiState): { track: Track; clip: Clip } | null {
  if (ui.selectedClip) {
    for (const track of session.tracks) {
      const clip = track.clips.find(item => item.id === ui.selectedClip);
      if (clip && track.kind === "instrument") return { track, clip };
    }
  }
  const track =
    session.tracks.find(item => item.id === ui.selectedTrack && item.kind === "instrument") ??
    session.tracks.find(item => item.kind === "instrument");
  if (!track) return null;
  const clip = track.clips[0];
  return clip ? { track, clip } : null;
}

export const MIDI_RULER_HEIGHT = 18;

function midiEditor(session: Session, ui: UiState): string {
  const active = midiClipOf(session, ui);
  if (!active) {
    return `<div class="sc-dock-empty">Select an instrument track to edit MIDI.</div>`;
  }
  const { track, clip } = active;
  const { low, high, rowHeight, rollHeight } = midiGeometry(clip);
  const width = clip.length * ui.midiZoom;
  const keyWidth = 52;
  const rulerHeight = MIDI_RULER_HEIGHT;

  const keys: string[] = [];
  for (let pitch = high - 1; pitch >= low; pitch -= 1) {
    const row = high - 1 - pitch;
    const black = [1, 3, 6, 8, 10].includes(pitch % 12);
    keys.push(
      `<span class="sc-midi-key${black ? " is-black" : ""}" style="top:${row * rowHeight}px;height:${rowHeight}px">${
        pitch % 12 === 0 ? noteName(pitch) : ""
      }</span>`
    );
  }

  const rowCount = Math.round(rollHeight / rowHeight);
  const grid: string[] = [];
  for (let beat = 0; beat <= clip.length; beat += 1) {
    const major = beat % BEATS_PER_BAR === 0;
    grid.push(
      `<span class="sc-midi-grid-line${major ? " is-major" : ""}" style="left:${beat * ui.midiZoom}px">
        ${major ? `<em>${Math.floor((clip.start + beat) / BEATS_PER_BAR) + 1}</em>` : ""}
      </span>`
    );
  }

  const notes = clip.events
    .map((event, index) => {
      const selected = ui.selectedNote?.clipId === clip.id && ui.selectedNote.index === index;
      const top = (high - 1 - event.pitch) * rowHeight + 1;
      return `<div class="sc-midi-note${selected ? " is-selected" : ""}" data-note-clip="${
        clip.id
      }" data-note-index="${index}" style="left:${(event.beat * ui.midiZoom).toFixed(1)}px;top:${top}px;width:${Math.max(
        4,
        event.length * ui.midiZoom - 1
      ).toFixed(1)}px;height:${rowHeight - 2}px" title="${noteName(event.pitch)} · vel ${Math.round(
        event.velocity * 127
      )}">
        <span class="sc-midi-note-resize" data-note-resize="end" data-note-index="${index}"></span>
      </div>`;
    })
    .join("");

  const velocity = clip.events
    .map(
      (event, index) => `<span class="sc-velocity-bar${ui.selectedNote?.index === index ? " is-selected" : ""}" data-velocity-index="${index}" data-note-clip="${clip.id}" style="left:${
        event.beat * ui.midiZoom
      }px;height:${Math.round(event.velocity * 64)}px"></span>`
    )
    .join("");

  const playheadX = clamp((ui.playhead - clip.start) * ui.midiZoom, 0, width);

  return `<div class="sc-midi">
    <div class="sc-midi-head">
      <strong>${escapeHtml(track.name)}</strong>
      <span>${clip.events.length} notes</span>
      <span class="sc-midi-hint">click: add · drag: move · edge: resize · Delete: remove</span>
      <span class="sc-spacer"></span>
      <button class="sc-ghost-btn" data-action="midi-quantize">Quantize</button>
      <button class="sc-ghost-btn" data-action="midi-transpose" data-delta="-12">−12</button>
      <button class="sc-ghost-btn" data-action="midi-transpose" data-delta="12">+12</button>
      <label class="sc-midi-zoom">Zoom
        <input type="range" min="14" max="90" value="${ui.midiZoom}" data-midi-zoom />
      </label>
    </div>
    <div class="sc-midi-body">
      <div class="sc-midi-keys" style="width:${keyWidth}px;height:${rollHeight + rulerHeight}px">
        <div class="sc-midi-keys-ruler"></div>
        <div class="sc-midi-keys-notes" style="top:${rulerHeight}px">${keys.join("")}</div>
      </div>
      <div class="sc-midi-scroll" id="sc-midi-scroll">
        <div class="sc-midi-roll" style="width:${width}px;height:${rollHeight + rulerHeight}px">
          <div class="sc-midi-ruler">${grid.join("")}</div>
          <div class="sc-midi-lanes" style="top:${rulerHeight}px;height:${rollHeight}px">
            ${Array.from({ length: rowCount }, (_, index) =>
              `<span class="sc-midi-row${[1, 3, 6, 8, 10].includes((high - 1 - index) % 12) ? " is-black" : ""}" style="top:${
                index * rowHeight
              }px;height:${rowHeight}px"></span>`
            ).join("")}
            ${notes}
            <span class="sc-midi-playhead" id="sc-midi-playhead" style="left:${playheadX}px"></span>
          </div>
        </div>
      </div>
    </div>
    <div class="sc-velocity">
      <span class="sc-velocity-label">Velocity</span>
      <div class="sc-velocity-lane" style="margin-left:${keyWidth}px;width:${width}px">${velocity}</div>
    </div>
  </div>`;
}

function memoryLocations(session: Session): string {
  return `<div class="sc-memory">
    <div class="sc-memory-head">
      <button class="sc-ghost-btn" data-action="memory-add">+ New</button>
      <span class="sc-memory-count">${session.memoryLocations.length} locations</span>
    </div>
    <div class="sc-memory-table">
      <div class="sc-memory-row sc-memory-row--head">
        <span>#</span><span>Name</span><span>Start</span><span>End</span><span></span>
      </div>
      ${session.memoryLocations
        .map(
          location => `<div class="sc-memory-row" data-action="goto-memory" data-beat="${location.start}">
            <span class="sc-memory-num">${location.number}</span>
            <span class="sc-memory-name">${escapeHtml(location.name)}</span>
            <span class="sc-memory-time">${barsBeatsTicks(location.start)}</span>
            <span class="sc-memory-time">${barsBeatsTicks(location.end)}</span>
            <button class="sc-memory-close" data-action="memory-remove" data-memory-id="${
              location.id
            }" title="Remove">×</button>
          </div>`
        )
        .join("")}
    </div>
  </div>`;
}

function undoHistory(entries: UndoEntry[], index: number): string {
  return `<div class="sc-undo">
    <div class="sc-undo-head"><span>Undo History</span><span class="sc-memory-count">${entries.length} steps</span></div>
    <div class="sc-undo-list">
      ${entries
        .map(
          (entry, entryIndex) => `<button class="sc-undo-row${entryIndex === index ? " is-current" : ""}${
            entryIndex > index ? " is-future" : ""
          }" data-action="undo-jump" data-index="${entryIndex}">
            <span class="sc-undo-dot"></span>
            <span class="sc-undo-label">${escapeHtml(entry.label)}</span>
            <span class="sc-undo-stamp">${escapeHtml(entry.stamp)}</span>
          </button>`
        )
        .join("")}
    </div>
  </div>`;
}

export function renderBottomDock(
  session: Session,
  ui: UiState,
  undoEntries: UndoEntry[],
  undoIndex: number,
  height: number
): string {
  const tab = ui.bottomTab;
  const body =
    tab === "midi" ? midiEditor(session, ui) : tab === "memory" ? memoryLocations(session) : undoHistory(undoEntries, undoIndex);
  return `<section class="sc-dock" id="sc-dock" style="height:${height}px">
    <div class="sc-dock-splitter" data-dock-resize title="Drag to resize"></div>
    <nav class="sc-dock-tabs">
      ${(
        [
          ["midi", "MIDI Editor"],
          ["memory", "Memory Locations"],
          ["undo", "Undo History"]
        ] as Array<[BottomTab, string]>
      )
        .map(
          ([id, label]) =>
            `<button class="sc-dock-tab${tab === id ? " is-active" : ""}" data-action="dock-tab" data-tab="${id}">${label}</button>`
        )
        .join("")}
      <span class="sc-spacer"></span>
      <span class="sc-dock-hint">Session: ${escapeHtml(session.name)}</span>
      <button class="sc-dock-collapse" data-action="dock-toggle" title="Collapse">▾</button>
    </nav>
    <div class="sc-dock-body" id="sc-dock-body">${body}</div>
  </section>`;
}
