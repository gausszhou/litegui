/** Floating windows: Memory Locations, Big Counter, EQ 7-Band, Renderer, Setup. */

import { barsBeatsTicks, clamp, minSecs, type Session } from "./project";
import { escapeHtml, windowFrame, type WindowState } from "./ui";

export function memoryWindowBody(session: Session): string {
  return `<div class="sc-memory sc-memory--window">
    <div class="sc-memory-head">
      <button class="sc-ghost-btn" data-action="memory-add">+ New</button>
      <span class="sc-spacer"></span>
      <span class="sc-memory-count">${session.memoryLocations.length} locations</span>
    </div>
    <div class="sc-memory-table">
      <div class="sc-memory-row sc-memory-row--head">
        <span>#</span><span>Name</span><span>Location</span><span></span>
      </div>
      ${session.memoryLocations
        .map(
          location => `<div class="sc-memory-row" data-action="goto-memory" data-beat="${location.start}">
            <span class="sc-memory-num">${location.number}</span>
            <span class="sc-memory-name">${escapeHtml(location.name)}</span>
            <span class="sc-memory-time">${barsBeatsTicks(location.start)}</span>
            <span class="sc-memory-time">${minSecs(
              (location.start * 60) / session.tempo
            )}</span>
          </div>`
        )
        .join("")}
    </div>
  </div>`;
}

export function bigCounterBody(): string {
  return `<div class="sc-bigcounter">
    <span class="sc-bigcounter-digit" data-counter="bars">1</span>
    <span class="sc-bigcounter-sep">|</span>
    <span class="sc-bigcounter-digit" data-counter="beats">1</span>
    <span class="sc-bigcounter-sep">|</span>
    <span class="sc-bigcounter-digit sc-bigcounter-digit--ticks" data-counter="ticks">000</span>
  </div>
  <div class="sc-bigcounter-foot"><span data-counter="minsecs">0:00.00</span><span data-counter="tempo">♩ 104</span></div>`;
}

/* ------------------------------------------------------------------ */
/* EQ 7-band                                                           */
/* ------------------------------------------------------------------ */

export interface EqParameter {
  id: string;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  value: number;
  kind?: "toggle" | "select";
  options?: string[];
}

export function createEqState(): EqParameter[] {
  return [
    { id: "hpf", label: "HPF", min: 0, max: 1, step: 1, unit: "", value: 0, kind: "toggle" },
    { id: "hpf-freq", label: "HPF Freq", min: 20, max: 800, step: 1, unit: "Hz", value: 80 },
    { id: "hpf-slope", label: "HPF Slope", min: 0, max: 1, step: 1, unit: "", value: 1, kind: "select", options: ["6 dB/oct", "12 dB/oct", "24 dB/oct"] },
    { id: "lf-freq", label: "LF Freq", min: 20, max: 400, step: 1, unit: "Hz", value: 100 },
    { id: "lf-gain", label: "LF Gain", min: -18, max: 18, step: 0.1, unit: "dB", value: 0 },
    { id: "lf-q", label: "LF Q", min: 0.1, max: 8, step: 0.01, unit: "", value: 0.71 },
    { id: "lmf-freq", label: "LMF Freq", min: 60, max: 1200, step: 1, unit: "Hz", value: 250 },
    { id: "lmf-gain", label: "LMF Gain", min: -18, max: 18, step: 0.1, unit: "dB", value: 0 },
    { id: "lmf-q", label: "LMF Q", min: 0.1, max: 8, step: 0.01, unit: "", value: 1 },
    { id: "mf-freq", label: "MF Freq", min: 200, max: 4000, step: 1, unit: "Hz", value: 1000 },
    { id: "mf-gain", label: "MF Gain", min: -18, max: 18, step: 0.1, unit: "dB", value: 0 },
    { id: "mf-q", label: "MF Q", min: 0.1, max: 8, step: 0.01, unit: "", value: 1 },
    { id: "hmf-freq", label: "HMF Freq", min: 1000, max: 12000, step: 1, unit: "Hz", value: 4000 },
    { id: "hmf-gain", label: "HMF Gain", min: -18, max: 18, step: 0.1, unit: "dB", value: 0 },
    { id: "hmf-q", label: "HMF Q", min: 0.1, max: 8, step: 0.01, unit: "", value: 1 },
    { id: "hf-freq", label: "HF Freq", min: 2500, max: 16000, step: 1, unit: "Hz", value: 8000 },
    { id: "hf-gain", label: "HF Gain", min: -18, max: 18, step: 0.1, unit: "dB", value: 0 },
    { id: "hf-q", label: "HF Q", min: 0.1, max: 8, step: 0.01, unit: "", value: 0.71 },
    { id: "lpf", label: "LPF", min: 0, max: 1, step: 1, unit: "", value: 0, kind: "toggle" },
    { id: "lpf-freq", label: "LPF Freq", min: 1000, max: 20000, step: 10, unit: "Hz", value: 18000 },
    { id: "lpf-slope", label: "LPF Slope", min: 0, max: 1, step: 1, unit: "", value: 1, kind: "select", options: ["6 dB/oct", "12 dB/oct", "24 dB/oct"] },
    { id: "output", label: "Output", min: -18, max: 18, step: 0.1, unit: "dB", value: 0 }
  ];
}

function formatEqValue(parameter: EqParameter): string {
  if (parameter.kind === "select") return parameter.options?.[Math.round(parameter.value)] ?? "";
  if (parameter.kind === "toggle") return parameter.value > 0.5 ? "On" : "Off";
  if (parameter.unit === "Hz") {
    return parameter.value >= 1000 ? `${(parameter.value / 1000).toFixed(2)} kHz` : `${parameter.value.toFixed(1)} Hz`;
  }
  if (parameter.unit === "dB") return `${parameter.value.toFixed(1)} dB`;
  return parameter.value.toFixed(2);
}

export function eqWindowBody(parameters: EqParameter[]): string {
  return `<div class="sc-eq">
    <div class="sc-eq-settings"><span>&lt;factory default&gt;</span><button class="sc-ghost-btn" data-action="eq-bypass">Bypass</button></div>
    <canvas class="sc-eq-canvas" id="sc-eq-canvas" width="600" height="132"></canvas>
    <div class="sc-eq-rows">
      ${parameters
        .map(parameter => {
          if (parameter.kind === "select") {
            return `<div class="sc-eq-row">
              <span class="sc-eq-label">${parameter.label}</span>
              <select class="sc-eq-select" data-eq-select="${parameter.id}">
                ${(parameter.options ?? []).map((option, index) => `<option value="${index}">${option}</option>`).join("")}
              </select>
              <span class="sc-eq-value" data-eq-value="${parameter.id}">${formatEqValue(parameter)}</span>
            </div>`;
          }
          if (parameter.kind === "toggle") {
            return `<div class="sc-eq-row">
              <span class="sc-eq-label">${parameter.label}</span>
              <button class="sc-toggle${parameter.value > 0.5 ? " is-on" : ""}" data-eq-toggle="${parameter.id}" title="Toggle">${parameter.value > 0.5 ? "✓" : ""}</button>
              <span class="sc-eq-value" data-eq-value="${parameter.id}">${formatEqValue(parameter)}</span>
            </div>`;
          }
          const ratio = (parameter.value - parameter.min) / (parameter.max - parameter.min);
          return `<div class="sc-eq-row">
            <span class="sc-eq-label">${parameter.label}</span>
            <input class="sc-eq-slider" type="range" data-eq-param="${parameter.id}" min="${parameter.min}" max="${parameter.max}" step="${
            parameter.step
          }" value="${parameter.value}" style="--fill:${(ratio * 100).toFixed(1)}%" />
            <span class="sc-eq-value" data-eq-value="${parameter.id}">${formatEqValue(parameter)}</span>
          </div>`;
        })
        .join("")}
    </div>
  </div>`;
}

export function drawEqCurve(canvas: HTMLCanvasElement, parameters: EqParameter[], title: string): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const width = canvas.width;
  const height = canvas.height;
  const values = new Map(parameters.map(parameter => [parameter.id, parameter.value]));
  const dbToY = (db: number) => height / 2 - (db / 24) * (height / 2.4);

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#0b0b0b";
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.fillStyle = "rgba(220,220,220,0.42)";
  ctx.font = "10px Inter, sans-serif";
  ctx.textBaseline = "middle";
  for (const db of [12, 6, 0, -6, -12]) {
    const y = dbToY(db);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
    ctx.fillText(`${db > 0 ? "+" : ""}${db}`, 4, y - 6);
  }
  for (const freq of [50, 100, 200, 500, 1000, 2000, 5000, 10000]) {
    const x = (Math.log10(freq / 20) / Math.log10(1000)) * width;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
    if (freq === 100 || freq === 1000 || freq === 10000) {
      ctx.fillText(freq >= 1000 ? `${freq / 1000}k` : String(freq), x + 4, height - 8);
    }
  }

  const hpfOn = (values.get("hpf") ?? 0) > 0.5;
  const lpfOn = (values.get("lpf") ?? 0) > 0.5;
  const hpfFreq = values.get("hpf-freq") ?? 80;
  const lpfFreq = values.get("lpf-freq") ?? 18000;
  const output = values.get("output") ?? 0;

  const bands: Array<[string, string, number]> = [
    ["lf-freq", "lf-gain", 0.9],
    ["lmf-freq", "lmf-gain", 1.1],
    ["mf-freq", "mf-gain", 1.3],
    ["hmf-freq", "hmf-gain", 1.1],
    ["hf-freq", "hf-gain", 0.9]
  ];
  const points: Array<[number, number]> = [];
  for (let pixel = 0; pixel <= width; pixel += 1) {
    const freq = 20 * Math.pow(1000, pixel / width);
    let db = output;
    for (const [freqId, gainId, widthId] of bands) {
      const center = values.get(freqId) ?? 1000;
      const gain = values.get(gainId) ?? 0;
      const spread = Math.log2(freq / center) / widthId;
      db += gain * Math.exp(-spread * spread);
    }
    if (hpfOn) db -= Math.max(0, Math.log2(hpfFreq / freq)) * 14;
    if (lpfOn) db -= Math.max(0, Math.log2(freq / lpfFreq)) * 14;
    points.push([pixel, dbToY(clamp(db, -23, 23))]);
  }

  const curve = new Path2D();
  points.forEach(([x, y], index) => (index === 0 ? curve.moveTo(x, y) : curve.lineTo(x, y)));

  const fill = new Path2D(curve);
  fill.lineTo(width, dbToY(0));
  fill.lineTo(0, dbToY(0));
  fill.closePath();
  ctx.fillStyle = "rgba(126,217,87,0.10)";
  ctx.fill(fill);

  ctx.strokeStyle = "#7ed957";
  ctx.lineWidth = 1.6;
  ctx.stroke(curve);

  ctx.fillStyle = "rgba(200,200,200,0.5)";
  ctx.font = "10px Inter, sans-serif";
  void title;
}

/* ------------------------------------------------------------------ */
/* Surround renderer                                                   */
/* ------------------------------------------------------------------ */

export interface Puck {
  id: string;
  label: string;
  x: number;
  y: number;
  color: string;
}

export const DEFAULT_PUCKS: Puck[] = [
  { id: "pad", label: "Pad", x: -0.42, y: -0.22, color: "#d7b84a" },
  { id: "lead", label: "Lead", x: 0.52, y: 0.14, color: "#d7b84a" }
];

export function rendererWindowBody(pucks: Puck[]): string {
  return `<div class="sc-renderer">
    <div class="sc-renderer-head"><span>Main output: 7.1.4</span><span class="sc-spacer"></span><span class="sc-renderer-mode">Object panning</span></div>
    <canvas class="sc-renderer-canvas" id="sc-renderer-canvas" width="420" height="380"></canvas>
    <div class="sc-renderer-foot">${pucks.length} object track(s) · drag the pucks to place objects</div>
  </div>`;
}

export function drawRenderer(canvas: HTMLCanvasElement, pucks: Puck[]): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const width = canvas.width;
  const height = canvas.height;
  const cx = width / 2;
  const cy = height / 2 - 6;
  const radius = 168;

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#121212";
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = "rgba(170,190,180,0.28)";
  ctx.lineWidth = 1;
  for (const scale of [1, 0.68, 0.38]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, radius * scale, radius * scale * 0.86, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(cx, cy - radius);
  ctx.lineTo(cx, cy + radius * 0.86);
  ctx.moveTo(cx - radius, cy);
  ctx.lineTo(cx + radius, cy);
  ctx.stroke();

  ctx.fillStyle = "rgba(210,220,215,0.6)";
  ctx.font = "10px Inter, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("front", cx, 16);

  const speakers: Array<[string, number, number]> = [
    ["C", 0, -1],
    ["L", -0.62, -0.78],
    ["R", 0.62, -0.78],
    ["Lss", -1, -0.06],
    ["Rss", 1, -0.06],
    ["Lrs", -0.68, 0.68],
    ["Rrs", 0.68, 0.68],
    ["LFE", -0.38, -0.1],
    ["Ltf", -0.34, -0.55],
    ["Rtf", 0.34, -0.55],
    ["Ltr", -0.4, 0.36],
    ["Rtr", 0.4, 0.36]
  ];
  for (const [label, x, y] of speakers) {
    const px = cx + x * radius;
    const py = cy + y * radius * 0.86;
    ctx.beginPath();
    ctx.ellipse(px, py, 9, 6, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#1d2320";
    ctx.fill();
    ctx.strokeStyle = "rgba(180,210,195,0.5)";
    ctx.stroke();
    ctx.fillStyle = "#cfe1d7";
    ctx.font = "10px Inter, sans-serif";
    ctx.fillText(label, px, py + 15);
  }

  for (const puck of pucks) {
    const px = cx + clamp(puck.x, -1, 1) * radius;
    const py = cy + clamp(puck.y, -1, 1) * radius * 0.86;
    ctx.beginPath();
    ctx.arc(px, py, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = puck.color;
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.55)";
    ctx.stroke();
    ctx.fillStyle = "#e6e6e6";
    ctx.font = "11px Inter, sans-serif";
    ctx.fillText(puck.label, px, py - 12);
  }
}

/* ------------------------------------------------------------------ */
/* Session setup                                                       */
/* ------------------------------------------------------------------ */

export function sessionSetupBody(session: Session): string {
  return `<div class="sc-setup">
    <label class="sc-setup-row"><span>Session name</span><input data-session-field="name" value="${escapeHtml(
      session.name
    )}" /></label>
    <label class="sc-setup-row"><span>Tempo</span><input type="number" min="40" max="240" step="1" data-session-field="tempo" value="${session.tempo}" /><em>bpm</em></label>
    <label class="sc-setup-row"><span>Meter</span><input type="number" min="1" max="12" step="1" data-session-field="meterNum" value="${
      session.meterNum
    }" /><em>/ ${session.meterDen}</em></label>
    <label class="sc-setup-row"><span>Sample rate</span><span class="sc-setup-fixed">${session.sampleRate / 1000} kHz</span></label>
    <label class="sc-setup-row"><span>Bit depth</span><span class="sc-setup-fixed">${session.bitDepth}-bit</span></label>
    <label class="sc-setup-row"><span>Timecode rate</span><span class="sc-setup-fixed">24 fps</span></label>
    <div class="sc-setup-actions">
      <button class="sc-primary-btn" data-action="session-apply">Apply</button>
      <button class="sc-ghost-btn" data-action="close-window" data-window-id="setup">Cancel</button>
    </div>
  </div>`;
}

/* ------------------------------------------------------------------ */
/* window manager markup                                               */
/* ------------------------------------------------------------------ */

export interface WindowContent {
  key: string;
  title: string;
  body: string;
  state: WindowState;
  className?: string;
}

export function renderWindows(windows: WindowContent[]): string {
  return windows
    .filter(window => window.state.open)
    .sort((a, b) => a.state.z - b.state.z)
    .map(window =>
      windowFrame(window.key, window.title, window.body, window.state, window.className ?? "")
    )
    .join("");
}
