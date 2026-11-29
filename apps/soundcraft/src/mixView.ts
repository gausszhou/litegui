/** The Mix window: one channel strip per track plus the master fader. */

import { formatDb, type Session, type Track } from "./project";
import { dbToTravel, escapeHtml, panLabel, panToAngle, type UiState } from "./ui";

function insertSlots(track: Track): string {
  const slots = Array.from({ length: 5 }, (_, index) => {
    const name = track.inserts[index];
    return `<button class="sc-slot${name ? " is-filled" : ""}" data-action="insert" data-track-id="${
      track.id
    }" data-insert-index="${index}" title="${name ? `${name} — open plugin` : "Empty insert"}">${
      name ? escapeHtml(name) : `<span class="sc-slot-dot"></span>`
    }</button>`;
  });
  return slots.join("");
}

function sendSlots(track: Track): string {
  return Array.from({ length: 5 }, (_, index) => {
    const send = track.sends[index];
    const level = send ? Math.round(send.level * 100) : 0;
    return `<button class="sc-slot sc-slot--send${send ? " is-filled" : ""}" data-action="send" data-track-id="${
      track.id
    }" data-send-index="${index}" title="${send ? `${send.name} send ${level}%` : "Empty send"}">${
      send ? escapeHtml(send.name) : `<span class="sc-slot-dot"></span>`
    }</button>`;
  }).join("");
}

function faderScale(): string {
  return [12, 6, 0, -6, -12, -18, -24, -30, -40, -60]
    .map(db => `<span class="sc-scale-tick" style="top:${(1 - dbToTravel(db)) * 100}%">${db}</span>`)
    .join("");
}

function channelStrip(track: Track, ui: UiState): string {
  const travel = dbToTravel(track.volumeDb);
  const isMaster = track.kind === "master";
  return `<article class="sc-strip${track.kind === "aux" ? " is-aux" : ""}${isMaster ? " is-master" : ""}" data-strip-track="${
    track.id
  }">
    <div class="sc-inserts">
      <header>Inserts A–E</header>
      ${insertSlots(track)}
    </div>
    <div class="sc-sends">
      <header>Sends A–E</header>
      ${sendSlots(track)}
    </div>
    <div class="sc-io">
      <header>I/O</header>
      <button class="sc-io-select" data-action="io-input" data-track-id="${track.id}">${escapeHtml(
        track.input
      )} <em>▾</em></button>
      <button class="sc-io-select" data-action="io-output" data-track-id="${track.id}">${escapeHtml(
        track.output
      )} <em>▾</em></button>
      <button class="sc-io-select sc-io-auto" data-action="automation-mode">auto ${ui.automationMode} <em>▾</em></button>
    </div>
    <div class="sc-group-select">
      <button data-action="strip-group" data-track-id="${track.id}">${track.group.toLowerCase()} <em>▾</em></button>
    </div>
    <div class="sc-pan-row">
      <div class="sc-knob" data-pan-track="${track.id}" title="Pan · drag vertically">
        <span class="sc-knob-ring"></span>
        <span class="sc-knob-indicator" style="transform: rotate(${panToAngle(track.pan).toFixed(1)}deg)"></span>
      </div>
      <span class="sc-pan-value">${panLabel(track.pan)}</span>
    </div>
    <div class="sc-strip-btns">
      <button class="sc-strip-btn${track.armed ? " is-on" : ""}" data-action="toggle-arm" data-track-id="${
        track.id
      }" title="Record enable">I</button>
      <button class="sc-strip-btn${track.solo ? " is-on" : ""}" data-action="toggle-solo" data-track-id="${
        track.id
      }" title="Solo">S</button>
      <button class="sc-strip-btn${track.mute ? " is-muted" : ""}" data-action="toggle-mute" data-track-id="${
        track.id
      }" title="Mute">M</button>
    </div>
    <div class="sc-fader-area">
      <div class="sc-fader-scale" style="--travel:${travel}">${faderScale()}</div>
      <div class="sc-fader" data-fader-track="${track.id}" title="Volume · drag · double-click to reset">
        <span class="sc-fader-fill" style="height:${travel * 100}%"></span>
        <span class="sc-fader-cap" style="bottom:calc(${travel * 100}% - 5px)"></span>
      </div>
      <div class="sc-meter" data-meter-track="${track.id}"><span class="sc-meter-fill"></span></div>
    </div>
    <div class="sc-strip-vol">${formatDb(track.volumeDb)}</div>
    <div class="sc-strip-kind">${track.kind === "instrument" ? "inst" : track.kind}</div>
    <div class="sc-strip-name" style="--c:${track.color}">
      <span class="sc-strip-namebar"></span>
      <span>${escapeHtml(track.name)}</span>
    </div>
  </article>`;
}

export function renderMixView(session: Session, ui: UiState): string {
  const strips = session.tracks.map(track => channelStrip(track, ui)).join("");
  const active = session.tracks.filter(track => !track.mute).length;
  return `<div class="sc-mix">
    <div class="sc-mix-head">
      <span class="sc-mix-title">Mix</span>
      <span class="sc-mix-meta">${active} of ${session.tracks.length} channels active · 48 kHz · 24-bit</span>
      <span class="sc-spacer"></span>
      <button class="sc-ghost-btn" data-action="mixer-menu">${"Mixer ▾"}</button>
    </div>
    <div class="sc-mix-body" id="sc-mix-body">
      ${strips}
    </div>
  </div>`;
}
