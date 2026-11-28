/** Shared UI models and small markup helpers for the SoundCraft views. */

import { clamp, type Track } from "./project";

export type Tool = "zoom" | "trim" | "selector" | "grabber" | "scrubber" | "pencil";
export type EditMode = "shuffle" | "spot" | "slip" | "grid";
export type BottomTab = "midi" | "memory" | "undo";
export type ViewName = "edit" | "mix";
export type AutomationMode = "off" | "read" | "touch" | "latch" | "write" | "trim";

export interface WindowState {
  open: boolean;
  x: number;
  y: number;
  z: number;
}

export interface UiState {
  view: ViewName;
  zoom: number;
  playhead: number;
  selectedClip: string | null;
  selectedTrack: string;
  selectedNote: { clipId: string; index: number } | null;
  collapsed: Set<string>;
  loop: { on: boolean; start: number; end: number };
  grid: number;
  nudge: number;
  editMode: EditMode;
  tool: Tool;
  automationMode: AutomationMode;
  follow: boolean;
  midiZoom: number;
  bottomTab: BottomTab;
  windows: Record<string, WindowState>;
}

export const TOOLS: Array<{ id: Tool; label: string; icon: string; key: string }> = [
  { id: "zoom", label: "Zoom", icon: "magnifier", key: "F1" },
  { id: "trim", label: "Trim", icon: "trim", key: "F2" },
  { id: "selector", label: "Selector", icon: "selector", key: "F3" },
  { id: "grabber", label: "Grabber", icon: "grabber", key: "F4" },
  { id: "scrubber", label: "Scrubber", icon: "scrubber", key: "F5" },
  { id: "pencil", label: "Pencil", icon: "pencil", key: "F6" }
];

export const EDIT_MODES: Array<{ id: EditMode; label: string; key: string }> = [
  { id: "shuffle", label: "SHUFFLE", key: "" },
  { id: "spot", label: "SPOT", key: "" },
  { id: "slip", label: "SLIP", key: "" },
  { id: "grid", label: "GRID", key: "" }
];

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, char => {
    switch (char) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      default:
        return "&#39;";
    }
  });
}

export function panLabel(pan: number): string {
  if (pan === 0) return "0";
  return pan < 0 ? `<${Math.abs(pan)}` : `${pan}>`;
}

export function trackKindLabel(track: Track): string {
  if (track.kind === "instrument") return "INST";
  if (track.kind === "aux") return "AUX";
  if (track.kind === "master") return "MASTER";
  return "AUDIO";
}

export function trackBadge(track: Track): string {
  if (track.kind === "instrument") return "notes";
  if (track.kind === "aux") return "volume";
  if (track.kind === "master") return "master";
  return "waveform";
}

/** dB value → 0..1 fader travel (top = +6 dB, bottom = -60 dB). */
export function dbToTravel(db: number): number {
  return clamp((db + 60) / 66, 0, 1);
}

export function panToAngle(pan: number): number {
  return clamp(pan, -100, 100) * 1.35;
}

export function windowFrame(
  key: string,
  title: string,
  body: string,
  state: WindowState,
  extraClass = ""
): string {
  return `<section class="sc-window ${extraClass}" data-window="${key}" style="left:${state.x}px;top:${state.y}px;z-index:${state.z}">
    <header class="sc-window-head" data-window-drag="${key}">
      <span class="sc-window-title">${escapeHtml(title)}</span>
      <button class="sc-window-close" data-action="close-window" data-window-id="${key}" title="Close">${"×"}</button>
    </header>
    <div class="sc-window-body">${body}</div>
  </section>`;
}
