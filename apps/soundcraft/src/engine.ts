/**
 * SoundCraft audio engine.
 *
 * The demo session is synthesised from scratch (no samples) into PCM buffers:
 * drums, bass, pad, and two MIDI instruments.  The buffers feed a Web Audio
 * graph with one gain + panner per track so the mix console changes what you
 * hear.  Clip waveforms and console meters are derived from the same voice
 * envelopes, which keeps them in sync with the audio without decoding files.
 */

import {
  beatToSec,
  clamp,
  dbToGain,
  gainToDb,
  sessionDuration,
  type Clip,
  type NoteEvent,
  type Role,
  type Session,
  type Track
} from "./project";

/** Offline render rate — playback buffers are resampled by Web Audio. */
const ENGINE_RATE = 22050;

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}
const TAIL = 2.5;

/* ------------------------------------------------------------------ */
/* deterministic noise                                                 */
/* ------------------------------------------------------------------ */

function hash(value: number): number {
  const x = Math.sin(value * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function noiseAt(index: number): number {
  return hash(index) * 2 - 1;
}

/* ------------------------------------------------------------------ */
/* voice envelopes (shared by waveforms and meters)                    */
/* ------------------------------------------------------------------ */

function envelope(role: Role, t: number, lengthSec: number, velocity: number): number {
  const attack = Math.min(1, t / attackTime(role));
  const release = lengthSec > 0 ? clamp((lengthSec - t) / releaseTime(role), 0, 1) : 1;
  let body: number;
  switch (role) {
    case "kick":
      body = Math.exp(-t / 0.1);
      break;
    case "snare":
      body = Math.exp(-t / 0.07);
      break;
    case "hats":
      body = Math.exp(-t / 0.022);
      break;
    case "bass":
      body = 0.72 + 0.28 * Math.exp(-t / 0.42);
      break;
    case "pad":
      body = 0.66 + 0.34 * Math.exp(-t / 1.4);
      break;
    case "keys":
      body = 0.34 + 0.66 * Math.exp(-t / 0.36);
      break;
    case "lead":
      body = 0.52 + 0.48 * Math.exp(-t / 0.8);
      break;
    default:
      body = 1;
  }
  return clamp(attack * release * body * velocity, 0, 1);
}

function attackTime(role: Role): number {
  if (role === "pad") return 0.28;
  if (role === "bass") return 0.012;
  if (role === "keys") return 0.008;
  if (role === "lead") return 0.02;
  return 0.004;
}

function releaseTime(role: Role): number {
  if (role === "pad") return 0.45;
  if (role === "bass") return 0.05;
  if (role === "keys") return 0.12;
  if (role === "lead") return 0.08;
  return 0.02;
}

/* ------------------------------------------------------------------ */
/* clip waveforms                                                      */
/* ------------------------------------------------------------------ */

const peakCache = new Map<string, Float32Array>();

export function clipPeaks(clip: Clip, role: Role, width: number, tempo: number): Float32Array {
  const columns = Math.max(2, Math.round(width));
  const key = `${clip.id}:${columns}:${clip.events.length}:${Math.round(clip.length * 100)}`;
  const cached = peakCache.get(key);
  if (cached) return cached;

  const peaks = new Float32Array(columns);
  const clipSec = beatToSec(clip.length, tempo);
  const secPerColumn = clipSec / columns;

  clip.events.forEach((event, eventIndex) => {
    const start = beatToSec(event.beat, tempo);
    const length = beatToSec(event.length, tempo);
    const end = start + length + 0.35;
    const firstColumn = Math.max(0, Math.floor(start / secPerColumn));
    const lastColumn = Math.min(columns - 1, Math.ceil(end / secPerColumn));
    for (let column = firstColumn; column <= lastColumn; column += 1) {
      const time = column * secPerColumn;
      const local = time - start;
      if (local < 0) continue;
      let level = envelope(role, local, length, event.velocity);
      if (level <= 0.002) continue;
      if (isNoisy(role)) {
        level *= 0.62 + 0.38 * Math.abs(noiseAt(column * 1.7 + eventIndex * 31.3));
      } else {
        const cycle = 34 + (event.pitch % 12) * 7;
        level *= 0.66 + 0.34 * Math.abs(Math.sin(local * cycle + eventIndex));
      }
      if (level > peaks[column]) peaks[column] = level;
    }
  });

  peakCache.set(key, peaks);
  return peaks;
}

function isNoisy(role: Role | undefined): boolean {
  return role === "kick" || role === "snare" || role === "hats" || role === "pad";
}

/* ------------------------------------------------------------------ */
/* meters                                                              */
/* ------------------------------------------------------------------ */

export function trackAmplitude(session: Session, track: Track, beat: number): number {
  const tempo = session.tempo;
  let sum = 0;
  for (const clip of track.clips) {
    const local = beat - clip.start;
    if (local < 0 || local > clip.length) continue;
    for (const event of clip.events) {
      const delta = local - event.beat;
      if (delta < 0) continue;
      const length = beatToSec(event.length, tempo);
      if (delta * (tempo / 60) > length + 0.4) continue;
      sum += envelope(track.role, beatToSec(delta, tempo), length, event.velocity);
    }
  }
  return clamp(sum * 0.72, 0, 1.6);
}

/** Meter ballistics: amplitude → 0..1 fader scale (0 = -60 dB). */
export function amplitudeToMeter(amplitude: number, faderGain: number): number {
  if (amplitude <= 0.0005 || faderGain <= 0) return 0;
  const db = gainToDb(amplitude * faderGain);
  return clamp((db + 60) / 60, 0, 1);
}

/* ------------------------------------------------------------------ */
/* synthesis                                                           */
/* ------------------------------------------------------------------ */

function midiToHz(pitch: number): number {
  return 440 * Math.pow(2, (pitch - 69) / 12);
}

function addVoice(role: Role, event: NoteEvent, atSec: number, tempo: number, out: Float32Array): void {
  const rate = ENGINE_RATE;
  const lengthSec = beatToSec(event.length, tempo);
  const start = Math.round(atSec * rate);
  if (start >= out.length) return;
  const freq = midiToHz(event.pitch);
  const velocity = event.velocity;

  if (role === "kick") {
    const duration = Math.min(0.55, lengthSec + 0.4);
    const frames = Math.floor(duration * rate);
    let phase = 0;
    for (let i = 0; i < frames; i += 1) {
      const t = i / rate;
      const index = start + i;
      if (index >= out.length) break;
      const pitchHz = 46 + 130 * Math.exp(-t / 0.042);
      phase += (2 * Math.PI * pitchHz) / rate;
      const body = Math.sin(phase) * Math.exp(-t / 0.17);
      const click = noiseAt(index) * Math.exp(-t / 0.008) * 0.45;
      out[index] += (body + click) * velocity * 0.55;
    }
    return;
  }

  if (role === "snare") {
    const duration = 0.3;
    const frames = Math.floor(duration * rate);
    let previous = 0;
    for (let i = 0; i < frames; i += 1) {
      const t = i / rate;
      const index = start + i;
      if (index >= out.length) break;
      const white = noiseAt(index * 1.37 + 11);
      const high = white - previous * 0.55;
      previous = white;
      const body = Math.sin(2 * Math.PI * 186 * t) * Math.exp(-t / 0.055) * 0.42;
      out[index] += (high * Math.exp(-t / 0.085) * 0.42 + body) * velocity;
    }
    return;
  }

  if (role === "hats") {
    const duration = 0.12;
    const frames = Math.floor(duration * rate);
    let previous = 0;
    for (let i = 0; i < frames; i += 1) {
      const t = i / rate;
      const index = start + i;
      if (index >= out.length) break;
      const white = noiseAt(index * 2.13 + 5);
      const high = white - previous;
      previous = white;
      out[index] += high * Math.exp(-t / 0.018) * 0.2 * velocity;
    }
    return;
  }

  if (role === "pad") {
    const duration = lengthSec + 0.6;
    const frames = Math.floor(duration * rate);
    let lp = 0;
    const detunes = [0.994, 1, 1.006];
    for (let i = 0; i < frames; i += 1) {
      const t = i / rate;
      const index = start + i;
      if (index >= out.length) break;
      let value = 0;
      for (const detune of detunes) {
        const f = freq * detune;
        value +=
          Math.sin(2 * Math.PI * f * t) * 0.5 +
          Math.sin(2 * Math.PI * f * 2 * t) * 0.22 +
          Math.sin(2 * Math.PI * f * 3 * t) * 0.1;
      }
      lp += 0.12 * (value - lp);
      const env = envelope(role, t, lengthSec, velocity);
      out[index] += lp * env * 0.16;
    }
    return;
  }

  if (role === "bass") {
    const duration = lengthSec + 0.15;
    const frames = Math.floor(duration * rate);
    let lp = 0;
    for (let i = 0; i < frames; i += 1) {
      const t = i / rate;
      const index = start + i;
      if (index >= out.length) break;
      const value =
        Math.sin(2 * Math.PI * freq * t) +
        0.45 * Math.sin(2 * Math.PI * freq * 2 * t) +
        0.2 * Math.sin(2 * Math.PI * freq * 3 * t);
      lp += 0.24 * (value - lp);
      const env = envelope(role, t, lengthSec, velocity);
      out[index] += lp * env * 0.3;
    }
    return;
  }

  if (role === "keys") {
    const duration = lengthSec + 0.5;
    const frames = Math.floor(duration * rate);
    for (let i = 0; i < frames; i += 1) {
      const t = i / rate;
      const index = start + i;
      if (index >= out.length) break;
      const value =
        Math.sin(2 * Math.PI * freq * t) * 0.8 +
        Math.sin(2 * Math.PI * freq * 2 * t) * 0.26 +
        Math.sin(2 * Math.PI * freq * 3.01 * t) * 0.1;
      const env = envelope(role, t, lengthSec, velocity);
      out[index] += value * env * 0.2;
    }
    return;
  }

  // lead
  const duration = lengthSec + 0.25;
  const frames = Math.floor(duration * rate);
  let phase = 0;
  for (let i = 0; i < frames; i += 1) {
    const t = i / rate;
    const index = start + i;
    if (index >= out.length) break;
    const vibrato = 1 + Math.sin(2 * Math.PI * 5.2 * t) * 0.004;
    phase += (2 * Math.PI * freq * vibrato) / rate;
    let value = 0;
    for (let harmonic = 1; harmonic <= 5; harmonic += 1) {
      value += Math.sin(phase * harmonic) / harmonic;
    }
    const env = envelope(role, t, lengthSec, velocity);
    out[index] += value * env * 0.17;
  }
}

function renderTracks(session: Session): Map<string, Float32Array> {
  const tempo = session.tempo;
  const duration = beatToSec(sessionDuration(session), tempo) + TAIL;
  const length = Math.ceil(duration * ENGINE_RATE);
  const buffers = new Map<string, Float32Array>();

  for (const track of session.tracks) {
    if (track.role === "aux" || track.role === "master") continue;
    const pcm = new Float32Array(length);
    for (const clip of track.clips) {
      const clipStart = beatToSec(clip.start, tempo);
      for (const event of clip.events) {
        addVoice(track.role, event, clipStart + beatToSec(event.beat, tempo), tempo, pcm);
      }
    }
    buffers.set(track.id, pcm);
  }

  // Reverb aux: feed it from track sends, then process.
  const verb = session.tracks.find(track => track.role === "aux");
  const verbPcm = new Float32Array(length);
  if (verb) {
    for (const track of session.tracks) {
      if (!track.sends.length) continue;
      const pcm = buffers.get(track.id);
      if (!pcm) continue;
      const send = track.sends.find(item => item.name === verb.name)?.level ?? 0;
      for (let i = 0; i < length; i += 1) verbPcm[i] += pcm[i] * send;
    }
    const wet = reverb(verbPcm, ENGINE_RATE, 0.74);
    for (let i = 0; i < length; i += 1) verbPcm[i] = wet[i];
    buffers.set(verb.id, verbPcm);
  }

  // Keep the mix out of the red; faders are applied live.
  for (const pcm of buffers.values()) {
    let peak = 0;
    for (let i = 0; i < pcm.length; i += 1) peak = Math.max(peak, Math.abs(pcm[i]));
    if (peak > 0.9) {
      const scale = 0.9 / peak;
      for (let i = 0; i < pcm.length; i += 1) pcm[i] *= scale;
    }
  }
  return buffers;
}

/** Small Schroeder reverb — four combs and two allpasses. */
function reverb(input: Float32Array, rate: number, feedback: number): Float32Array {
  const output = new Float32Array(input.length);
  const combDelays = [0.0297, 0.0371, 0.0411, 0.0437].map(seconds => Math.round(seconds * rate));
  const allpassDelays = [0.005, 0.0017].map(seconds => Math.round(seconds * rate));

  for (const delay of combDelays) {
    const buffer = new Float32Array(delay);
    let index = 0;
    let filter = 0;
    for (let i = 0; i < input.length; i += 1) {
      const delayed = buffer[index];
      filter = delayed * 0.8 + filter * 0.2;
      buffer[index] = input[i] * 0.22 + filter * feedback;
      output[i] += delayed;
      index = (index + 1) % delay;
    }
  }

  for (const delay of allpassDelays) {
    const buffer = new Float32Array(delay);
    let index = 0;
    for (let i = 0; i < output.length; i += 1) {
      const delayed = buffer[index];
      const value = output[i];
      buffer[index] = value + delayed * 0.5;
      output[i] = delayed - value * 0.5;
      index = (index + 1) % delay;
    }
  }

  for (let i = 0; i < output.length; i += 1) output[i] *= 0.45;
  return output;
}

/* ------------------------------------------------------------------ */
/* WAV bounce                                                          */
/* ------------------------------------------------------------------ */

export function bounceWav(session: Session): Blob {
  const tempo = session.tempo;
  const duration = beatToSec(sessionDuration(session), tempo) + 1;
  const rate = ENGINE_RATE;
  const frames = Math.ceil(duration * rate);
  const left = new Float32Array(frames);
  const right = new Float32Array(frames);
  const buffers = renderTracks(session);
  const anySolo = session.tracks.some(track => track.solo);

  for (const track of session.tracks) {
    if (track.role === "master") continue;
    const pcm = buffers.get(track.id);
    if (!pcm) continue;
    const muted = track.mute || (anySolo && !track.solo);
    if (muted) continue;
    const automationPoints = track.automation.parameter === "volume" ? track.automation.points : [];
    const automatedDb = automationPoints.length
      ? automationPoints.reduce((sum, point) => sum + point.value, 0) / automationPoints.length
      : track.volumeDb;
    const trackGain = dbToGain(automatedDb);
    const pan = clamp(track.pan / 100, -1, 1);
    const leftGain = trackGain * Math.cos(((pan + 1) * Math.PI) / 4);
    const rightGain = trackGain * Math.sin(((pan + 1) * Math.PI) / 4);
    for (let i = 0; i < Math.min(frames, pcm.length); i += 1) {
      left[i] += pcm[i] * leftGain;
      right[i] += pcm[i] * rightGain;
    }
  }

  const master = session.tracks.find(track => track.role === "master");
  const masterGain = dbToGain(master?.volumeDb ?? 0);
  let peak = 0;
  for (let i = 0; i < frames; i += 1) {
    left[i] *= masterGain;
    right[i] *= masterGain;
    peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
  }
  const normalize = peak > 0.001 ? 0.92 / peak : 1;

  const bytesPerSample = 3;
  const blockAlign = 2 * bytesPerSample;
  const dataSize = frames * blockAlign;
  const data = new DataView(new ArrayBuffer(44 + dataSize));
  writeAscii(data, 0, "RIFF");
  data.setUint32(4, 36 + dataSize, true);
  writeAscii(data, 8, "WAVEfmt ");
  data.setUint32(16, 16, true);
  data.setUint16(20, 1, true);
  data.setUint16(22, 2, true);
  data.setUint32(24, rate, true);
  data.setUint32(28, rate * blockAlign, true);
  data.setUint16(32, blockAlign, true);
  data.setUint16(34, 24, true);
  writeAscii(data, 36, "data");
  data.setUint32(40, dataSize, true);
  let offset = 44;
  for (let i = 0; i < frames; i += 1) {
    writeSample24(data, offset, left[i] * normalize);
    writeSample24(data, offset + 3, right[i] * normalize);
    offset += blockAlign;
  }
  return new Blob([data.buffer], { type: "audio/wav" });
}

/** 24-bit little-endian PCM sample. */
function writeSample24(view: DataView, offset: number, value: number): void {
  const sample = Math.round(clamp(value, -1, 1) * 8388607);
  const unsigned = sample < 0 ? sample + 0x1000000 : sample;
  view.setUint8(offset, unsigned & 0xff);
  view.setUint8(offset + 1, (unsigned >> 8) & 0xff);
  view.setUint8(offset + 2, (unsigned >> 16) & 0xff);
}

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
}

/* ------------------------------------------------------------------ */
/* live playback                                                       */
/* ------------------------------------------------------------------ */

interface TrackNodes {
  gain: GainNode;
  panner: StereoPannerNode;
}

export class AudioEngine {
  private context: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private nodes = new Map<string, TrackNodes>();
  private sources: AudioBufferSourceNode[] = [];
  private buffers = new Map<string, AudioBuffer>();
  private dirty = true;
  private playing = false;
  private startedAt = 0;
  private startPosition = 0;
  private loopRange: [number, number] | null = null;
  private bufferDuration = 0;
  private contextFailed = false;

  attach(_session: Session): void {
    // The engine always receives the live session with play(); attach keeps
    // the call sites explicit about which session the engine belongs to.
  }

  invalidate(): void {
    this.dirty = true;
  }

  /**
   * Create the Web Audio graph. Headless browsers and machines with no audio
   * device can refuse to construct an AudioContext; that must never stop the
   * transport, so failures degrade to "silent playback".
   */
  private ensureContext(): AudioContext | null {
    if (this.context) return this.context;
    if (this.contextFailed || typeof AudioContext === "undefined") return null;
    let context: AudioContext;
    try {
      context = new AudioContext();
    } catch {
      this.contextFailed = true;
      return null;
    }
    this.masterGain = context.createGain();
    this.masterGain.gain.value = 1;
    this.compressor = context.createDynamicsCompressor();
    this.compressor.threshold.value = -10;
    this.compressor.ratio.value = 3;
    this.compressor.attack.value = 0.004;
    this.compressor.release.value = 0.18;
    this.masterGain.connect(this.compressor);
    this.compressor.connect(context.destination);
    this.context = context;
    return context;
  }

  private rebuild(session: Session): void {
    const context = this.ensureContext();
    if (!context) return;
    this.stopSources();
    const rendered = renderTracks(session);
    this.buffers.clear();
    let longest = 0;
    for (const track of session.tracks) {
      const pcm = rendered.get(track.id);
      if (!pcm) continue;
      const buffer = context.createBuffer(1, pcm.length, ENGINE_RATE);
      buffer.getChannelData(0).set(pcm);
      const nodes = this.nodes.get(track.id) ?? this.createNodes(track, context);
      nodes.gain.disconnect();
      nodes.gain.connect(nodes.panner);
      nodes.panner.connect(this.masterGain!);
      this.buffers.set(track.id, buffer);
      longest = Math.max(longest, buffer.duration);
    }
    this.bufferDuration = longest;
    this.dirty = false;
  }

  private createNodes(track: Track, context: AudioContext): TrackNodes {
    const gain = context.createGain();
    const panner = context.createStereoPanner();
    gain.gain.value = 0;
    panner.pan.value = clamp(track.pan / 100, -1, 1);
    this.nodes.set(track.id, { gain, panner });
    return { gain, panner };
  }

  private stopSources(): void {
    for (const source of this.sources) {
      try {
        source.stop();
        source.disconnect();
      } catch {
        /* already stopped */
      }
    }
    this.sources = [];
  }

  updateMix(session: Session, auxiliaryGains: Map<string, number>): void {
    const context = this.context;
    if (!context) return;
    const anySolo = session.tracks.some(track => track.solo);
    for (const track of session.tracks) {
      if (track.role === "master") continue;
      const nodes = this.nodes.get(track.id);
      if (!nodes) continue;
      const muted = track.mute || (anySolo && !track.solo);
      const gain = muted ? 0 : auxiliaryGains.get(track.id) ?? 1;
      nodes.gain.gain.setTargetAtTime(gain, context.currentTime, 0.012);
      nodes.panner.pan.setTargetAtTime(clamp(track.pan / 100, -1, 1), context.currentTime, 0.02);
    }
    const master = session.tracks.find(track => track.role === "master");
    if (master && this.masterGain) {
      const gain = master.mute ? 0 : dbToGain(master.volumeDb);
      this.masterGain.gain.setTargetAtTime(gain, context.currentTime, 0.02);
    }
  }

  async play(session: Session, fromSec: number, loopRange: [number, number] | null): Promise<void> {
    const context = this.ensureContext();
    if (!context) return;
    try {
      if (context.state === "suspended") {
        await Promise.race([context.resume().catch(() => undefined), delay(800)]);
      }
    } catch {
      /* no audio device — visuals keep running */
    }
    if (context.state !== "running") return;
    this.loopRange = loopRange;
    if (this.dirty) this.rebuild(session);
    this.stopSources();

    const offset = clamp(fromSec, 0, Math.max(0, this.bufferDuration - 0.05));
    const now = context.currentTime + 0.03;
    const anySolo = session.tracks.some(track => track.solo);

    session.tracks.forEach(track => {
      if (track.role === "master") return;
      const buffer = this.buffers.get(track.id);
      if (!buffer) return;
      const source = context.createBufferSource();
      source.buffer = buffer;
      if (loopRange) {
        source.loop = true;
        source.loopStart = clamp(loopRange[0], 0, buffer.duration);
        source.loopEnd = clamp(loopRange[1], loopRange[0] + 0.05, buffer.duration);
      }
      const nodes = this.nodes.get(track.id);
      if (!nodes) return;
      const muted = track.mute || (anySolo && !track.solo);
      nodes.gain.gain.value = muted ? 0 : dbToGain(track.volumeDb);
      source.connect(nodes.gain);
      source.start(now, Math.min(offset, buffer.duration - 0.02));
      this.sources.push(source);
    });

    this.playing = true;
    this.startedAt = now;
    this.startPosition = offset;
  }

  stop(): void {
    this.stopSources();
    this.playing = false;
  }

  /** Current transport position in seconds, wrapped by the loop range. */
  position(): number {
    if (!this.playing || !this.context) return this.startPosition;
    let elapsed = this.startPosition + (this.context.currentTime - this.startedAt);
    if (this.loopRange) {
      const [loopStart, loopEnd] = this.loopRange;
      const span = loopEnd - loopStart;
      if (span > 0.05 && elapsed > loopEnd) {
        elapsed = loopStart + ((elapsed - loopStart) % span);
      }
    }
    return Math.max(0, elapsed);
  }

  /** Drop our audio graph — used before a session reload. */
  reset(): void {
    this.stop();
    this.dirty = true;
    this.buffers.clear();
    this.startPosition = 0;
  }
}

/* ------------------------------------------------------------------ */
/* small helpers used by the UI                                        */
/* ------------------------------------------------------------------ */

