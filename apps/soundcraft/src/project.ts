/**
 * SoundCraft session model and the built-in demo song, "Midnight Groove".
 *
 * Everything musical is expressed in beats so the session can follow tempo
 * changes; views convert beats to seconds only for display and playback.
 */

export const SAMPLE_RATE = 44100;
export const BIT_DEPTH = 24;
export const TEMPO = 104;
export const METER_NUM = 4;
export const METER_DEN = 4;
export const BARS = 24;
export const TICKS_PER_BEAT = 960;
export const BEATS_PER_BAR = 4;

export type Role = "kick" | "snare" | "hats" | "bass" | "pad" | "keys" | "lead" | "aux" | "master";
export type TrackKind = "audio" | "instrument" | "aux" | "master";
export type SectionName = "Intro" | "Verse" | "Chorus" | "Outro";
export type AutomationParameter = "volume" | "pan";

export interface NoteEvent {
  /** Beats relative to the start of the owning clip. */
  beat: number;
  /** Length in beats. */
  length: number;
  /** MIDI note number (percussion uses GM pitches). */
  pitch: number;
  /** 0..1 */
  velocity: number;
}

export interface Clip {
  id: string;
  trackId: string;
  name: string;
  /** Start position in beats from the session start. */
  start: number;
  /** Length in beats. */
  length: number;
  kind: "audio" | "midi";
  section: SectionName;
  fades: [number, number];
  gainDb: number;
  events: NoteEvent[];
}

export interface AutomationPoint {
  beat: number;
  /** dB for volume, -100..100 for pan. */
  value: number;
}

export interface TrackAutomation {
  parameter: AutomationParameter;
  open: boolean;
  points: AutomationPoint[];
}

export interface Send {
  name: string;
  /** Linear send gain, 0..1 */
  level: number;
}

export interface Track {
  id: string;
  name: string;
  role: Role;
  kind: TrackKind;
  color: string;
  height: number;
  volumeDb: number;
  pan: number;
  mute: boolean;
  solo: boolean;
  armed: boolean;
  input: string;
  output: string;
  group: string;
  inserts: string[];
  sends: Send[];
  clips: Clip[];
  automation: TrackAutomation;
}

export interface Marker {
  id: string;
  name: string;
  beat: number;
  color: string;
}

export interface MemoryLocation {
  id: string;
  number: number;
  name: string;
  start: number;
  end: number;
}

export interface Session {
  name: string;
  tempo: number;
  meterNum: number;
  meterDen: number;
  bars: number;
  sampleRate: number;
  bitDepth: number;
  tracks: Track[];
  markers: Marker[];
  memoryLocations: MemoryLocation[];
}

/* ------------------------------------------------------------------ */
/* time helpers                                                        */
/* ------------------------------------------------------------------ */

export function secPerBeat(tempo = TEMPO): number {
  return 60 / tempo;
}

export function beatToSec(beat: number, tempo = TEMPO): number {
  return beat * secPerBeat(tempo);
}

export function secToBeat(sec: number, tempo = TEMPO): number {
  return sec / secPerBeat(tempo);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function pad(value: number, length: number): string {
  return String(Math.round(value)).padStart(length, "0");
}

export function pad2(value: number): string {
  return String(Math.round(value)).padStart(2, "0");
}

/** `9| 1| 000` — bar is 1-based, beat 1-based, ticks 3 digits. */
export function barsBeatsTicks(beat: number): string {
  const safe = Math.max(0, beat);
  const bar = Math.floor(safe / BEATS_PER_BAR) + 1;
  const beatInBar = Math.floor(safe % BEATS_PER_BAR) + 1;
  const tick = Math.floor((safe % 1) * TICKS_PER_BEAT + 0.5) % TICKS_PER_BEAT;
  return `${bar}| ${beatInBar}| ${pad(tick, 3)}`;
}

/** Compact form used in the ruler: `5|1` */
export function barBeat(beat: number): string {
  const safe = Math.max(0, beat);
  return `${Math.floor(safe / BEATS_PER_BAR) + 1}|${Math.floor(safe % BEATS_PER_BAR) + 1}`;
}

/** `0:24` style minutes:seconds used on the timeline's secondary ruler. */
export function minSecs(sec: number): string {
  const safe = Math.max(0, sec);
  const minutes = Math.floor(safe / 60);
  const seconds = Math.floor(safe % 60);
  return `${minutes}:${pad2(seconds)}`;
}

export function minSecsFine(sec: number): string {
  const safe = Math.max(0, sec);
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${seconds.toFixed(2).padStart(5, "0")}`;
}

export function formatDb(db: number): string {
  if (!Number.isFinite(db)) return "-∞";
  return `${db > 0 ? "+" : ""}${db.toFixed(1)}`;
}

export function dbToGain(db: number): number {
  return Math.pow(10, db / 20);
}

export function gainToDb(gain: number): number {
  return 20 * Math.log10(Math.max(0.000001, gain));
}

export function beatToTick(beat: number): number {
  return Math.round(beat * TICKS_PER_BEAT);
}

export function clipEnd(clip: Clip): number {
  return clip.start + clip.length;
}

export function trackById(session: Session, id: string): Track | undefined {
  return session.tracks.find(track => track.id === id);
}

export function clipById(session: Session, id: string): Clip | undefined {
  for (const track of session.tracks) {
    const clip = track.clips.find(item => item.id === id);
    if (clip) return clip;
  }
  return undefined;
}

export function trackOfClip(session: Session, clipId: string): Track | undefined {
  return session.tracks.find(track => track.clips.some(clip => clip.id === clipId));
}

export function sessionDuration(session: Session): number {
  return session.bars * BEATS_PER_BAR;
}

export function sessionDurationSec(session: Session): number {
  return beatToSec(sessionDuration(session), session.tempo);
}

export function sectionAt(beat: number): SectionName {
  const bar = beat / BEATS_PER_BAR;
  if (bar < 4) return "Intro";
  if (bar < 12) return "Verse";
  if (bar < 20) return "Chorus";
  return "Outro";
}

let uidCounter = 0;

export function uid(prefix: string): string {
  uidCounter += 1;
  return `${prefix}-${uidCounter.toString(36)}`;
}

export function cloneSession(session: Session): Session {
  return JSON.parse(JSON.stringify(session)) as Session;
}

export function automationValueAt(track: Track, beat: number): number | null {
  const points = track.automation.points;
  if (!points.length) return null;
  const sorted = points.slice().sort((a, b) => a.beat - b.beat);
  if (beat <= sorted[0].beat) return sorted[0].value;
  for (let i = 1; i < sorted.length; i += 1) {
    if (beat <= sorted[i].beat) {
      const previous = sorted[i - 1];
      const current = sorted[i];
      const span = current.beat - previous.beat || 1;
      const t = (beat - previous.beat) / span;
      return previous.value + (current.value - previous.value) * t;
    }
  }
  return sorted[sorted.length - 1].value;
}

/* ------------------------------------------------------------------ */
/* demo song                                                           */
/* ------------------------------------------------------------------ */

type ChordName = "Am" | "F" | "C" | "G";

const CHORDS: Record<ChordName, number[]> = {
  Am: [57, 60, 64],
  F: [53, 57, 60],
  C: [55, 60, 64],
  G: [55, 59, 62]
};

const BASS_ROOT: Record<ChordName, number> = {
  Am: 33,
  F: 29,
  C: 36,
  G: 31
};

const PROGRESSION: Record<SectionName, ChordName[]> = {
  Intro: ["Am"],
  Verse: ["Am", "Am", "F", "F", "C", "C", "G", "G"],
  Chorus: ["F", "F", "C", "C", "G", "G", "Am", "Am"],
  Outro: ["F", "C", "G", "Am"]
};

function chordFor(section: SectionName, barInSection: number): ChordName {
  const progression = PROGRESSION[section];
  return progression[barInSection % progression.length];
}

function percussion(
  bars: number,
  pattern: (bar: number) => Array<{ beat: number; velocity: number }>,
  pitch: number
): NoteEvent[] {
  const events: NoteEvent[] = [];
  for (let bar = 0; bar < bars; bar += 1) {
    for (const hit of pattern(bar)) {
      events.push({ beat: bar * BEATS_PER_BAR + hit.beat, length: 0.25, pitch, velocity: hit.velocity });
    }
  }
  return events;
}

function kickEvents(bars: number, section: SectionName): NoteEvent[] {
  const chorus = section === "Chorus";
  return percussion(
    bars,
    () => {
      const hits = [
        { beat: 0, velocity: 0.95 },
        { beat: 1, velocity: 0.78 },
        { beat: 2, velocity: 0.88 },
        { beat: 3, velocity: 0.74 }
      ];
      if (chorus) hits.push({ beat: 2.75, velocity: 0.5 }, { beat: 3.75, velocity: 0.42 });
      return hits;
    },
    36
  );
}

function snareEvents(bars: number, section: SectionName): NoteEvent[] {
  const chorus = section === "Chorus";
  return percussion(
    bars,
    () => {
      const hits = [
        { beat: 1, velocity: 0.85 },
        { beat: 3, velocity: 0.9 }
      ];
      if (chorus) hits.push({ beat: 1.75, velocity: 0.3 }, { beat: 3.5, velocity: 0.36 }, { beat: 3.75, velocity: 0.24 });
      return hits;
    },
    38
  );
}

function hatEvents(bars: number, section: SectionName): NoteEvent[] {
  const step = section === "Chorus" ? 0.25 : 0.5;
  const events: NoteEvent[] = [];
  for (let bar = 0; bar < bars; bar += 1) {
    for (let index = 0; index * step < BEATS_PER_BAR; index += 1) {
      const beat = index * step;
      const accent = Math.abs(beat % 1) < 0.01;
      events.push({
        beat: bar * BEATS_PER_BAR + beat,
        length: 0.12,
        pitch: 42,
        velocity: accent ? 0.5 : 0.3
      });
    }
  }
  return events;
}

function bassEvents(bars: number, section: SectionName): NoteEvent[] {
  const events: NoteEvent[] = [];
  const chorus = section === "Chorus";
  for (let bar = 0; bar < bars; bar += 1) {
    const root = BASS_ROOT[chordFor(section, bar)];
    const figure = chorus ? [0, 12, 0, 0, 7, 0, 12, 0] : [0, 0, 0, 12, 0, 0, 7, 0];
    figure.forEach((offset, index) => {
      events.push({
        beat: bar * BEATS_PER_BAR + index * 0.5,
        length: 0.45,
        pitch: root + offset,
        velocity: index % 2 === 0 ? 0.85 : 0.62
      });
    });
  }
  return events;
}

function padEvents(bars: number, section: SectionName): NoteEvent[] {
  const events: NoteEvent[] = [];
  for (let bar = 0; bar < bars; bar += 2) {
    const chord = CHORDS[chordFor(section, bar)];
    const length = Math.min(2, bars - bar) * BEATS_PER_BAR - 0.1;
    for (const pitch of chord) {
      events.push({ beat: bar * BEATS_PER_BAR, length, pitch: pitch + 12, velocity: 0.42 });
    }
  }
  return events;
}

function keysEvents(bars: number, section: SectionName): NoteEvent[] {
  const events: NoteEvent[] = [];
  for (let bar = 0; bar < bars; bar += 1) {
    const chord = CHORDS[chordFor(section, bar)];
    const hits =
      section === "Chorus"
        ? [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5]
        : [0, 0.75, 1.5, 2, 2.75, 3.25, 3.5];
    hits.forEach((beat, index) => {
      const pitch = chord[index % chord.length] + (index % 4 === 3 ? 12 : 0);
      events.push({
        beat: bar * BEATS_PER_BAR + beat,
        length: section === "Chorus" ? 0.38 : 0.45,
        pitch,
        velocity: index % 2 === 0 ? 0.68 : 0.46
      });
    });
  }
  return events;
}

/** Lead hook: bar patterns (beat, pitch, length). */
const LEAD_BARS: Array<Array<[number, number, number]>> = [
  [
    [0, 69, 0.5],
    [0.5, 72, 0.5],
    [1, 74, 0.75],
    [1.75, 76, 0.5],
    [2.25, 74, 0.5],
    [2.75, 72, 0.75]
  ],
  [
    [0, 69, 1],
    [1.5, 72, 0.5],
    [2, 74, 0.5],
    [2.75, 69, 0.75]
  ],
  [
    [0, 74, 0.5],
    [0.5, 76, 0.5],
    [1, 79, 1],
    [2, 76, 0.5],
    [2.5, 74, 0.5],
    [3, 72, 0.75]
  ],
  [
    [0, 69, 1.5],
    [1.5, 67, 0.5],
    [2, 69, 0.75],
    [2.75, 72, 0.75]
  ],
  [
    [0, 69, 0.5],
    [0.5, 72, 0.5],
    [1, 74, 0.75],
    [1.75, 76, 0.5],
    [2.25, 79, 0.5],
    [2.75, 76, 0.75]
  ],
  [
    [0, 74, 1],
    [1.5, 72, 0.5],
    [2, 69, 0.75],
    [2.75, 67, 0.75]
  ],
  [
    [0, 69, 0.75],
    [0.75, 72, 0.75],
    [1.5, 74, 0.5],
    [2, 72, 0.5],
    [2.5, 69, 0.5],
    [3, 67, 0.75]
  ],
  [
    [0, 69, 2],
    [2.5, 72, 0.5],
    [3, 74, 0.75]
  ]
];

function leadEvents(bars: number): NoteEvent[] {
  const events: NoteEvent[] = [];
  for (let bar = 0; bar < bars; bar += 1) {
    for (const [beat, pitch, length] of LEAD_BARS[bar % LEAD_BARS.length]) {
      events.push({ beat: bar * BEATS_PER_BAR + beat, length, pitch, velocity: 0.8 });
    }
  }
  return events;
}

function clip(
  trackId: string,
  startBar: number,
  endBar: number,
  section: SectionName,
  events: NoteEvent[],
  name: string
): Clip {
  return {
    id: uid("clip"),
    trackId,
    name,
    start: startBar * BEATS_PER_BAR,
    length: (endBar - startBar) * BEATS_PER_BAR,
    kind: trackId === "keys" || trackId === "lead" ? "midi" : "audio",
    section,
    fades: [0, 0],
    gainDb: 0,
    events
  };
}

function barSpan(startBar: number, endBar: number) {
  return endBar - startBar;
}

function makeTracks(): Track[] {
  return [
    {
      id: "kick",
      name: "Kick",
      role: "kick",
      kind: "audio",
      color: "#cf5b3e",
      height: 78,
      volumeDb: -3,
      pan: 0,
      mute: false,
      solo: false,
      armed: false,
      input: "In 1",
      output: "Out 1-2",
      group: "Drums",
      inserts: ["EQ7", "Comp"],
      sends: [{ name: "Verb", level: 0.18 }],
      clips: [
        clip("kick", 4, 12, "Verse", kickEvents(barSpan(4, 12), "Verse"), "Kick"),
        clip("kick", 12, 20, "Chorus", kickEvents(barSpan(12, 20), "Chorus"), "Kick")
      ],
      automation: { parameter: "volume", open: false, points: [] }
    },
    {
      id: "snare",
      name: "Snare",
      role: "snare",
      kind: "audio",
      color: "#c8923f",
      height: 78,
      volumeDb: -4,
      pan: 0,
      mute: false,
      solo: false,
      armed: false,
      input: "In 1",
      output: "Out 1-2",
      group: "Drums",
      inserts: ["EQ7", "Comp"],
      sends: [{ name: "Verb", level: 0.32 }],
      clips: [
        clip("snare", 4, 12, "Verse", snareEvents(barSpan(4, 12), "Verse"), "Snare"),
        clip("snare", 12, 20, "Chorus", snareEvents(barSpan(12, 20), "Chorus"), "Snare")
      ],
      automation: { parameter: "volume", open: false, points: [] }
    },
    {
      id: "hats",
      name: "Hats",
      role: "hats",
      kind: "audio",
      color: "#b9a83a",
      height: 78,
      volumeDb: -10,
      pan: 35,
      mute: false,
      solo: false,
      armed: false,
      input: "In 1",
      output: "Out 1-2",
      group: "Drums",
      inserts: ["EQ7"],
      sends: [{ name: "Verb", level: 0.12 }],
      clips: [
        clip("hats", 0, 4, "Intro", hatEvents(barSpan(0, 4), "Intro"), "Hats"),
        clip("hats", 4, 12, "Verse", hatEvents(barSpan(4, 12), "Verse"), "Hats"),
        clip("hats", 12, 20, "Chorus", hatEvents(barSpan(12, 20), "Chorus"), "Hats")
      ],
      automation: { parameter: "volume", open: false, points: [] }
    },
    {
      id: "bass",
      name: "Bass",
      role: "bass",
      kind: "audio",
      color: "#7b4fbf",
      height: 78,
      volumeDb: -5,
      pan: 0,
      mute: false,
      solo: false,
      armed: false,
      input: "In 1",
      output: "Out 1-2",
      group: "Rhythm",
      inserts: ["EQ7", "Comp", "Satur"],
      sends: [{ name: "Verb", level: 0.08 }],
      clips: [
        clip("bass", 4, 12, "Verse", bassEvents(barSpan(4, 12), "Verse"), "Bass"),
        clip("bass", 12, 20, "Chorus", bassEvents(barSpan(12, 20), "Chorus"), "Bass")
      ],
      automation: { parameter: "volume", open: false, points: [] }
    },
    {
      id: "pad",
      name: "Pad",
      role: "pad",
      kind: "audio",
      color: "#3a8fd0",
      height: 94,
      volumeDb: -8,
      pan: -100,
      mute: false,
      solo: false,
      armed: false,
      input: "In 1",
      output: "Out 1-2",
      group: "Rhythm",
      inserts: ["EQ7", "Chorus"],
      sends: [{ name: "Verb", level: 0.44 }],
      clips: [
        clip("pad", 0, 4, "Intro", padEvents(barSpan(0, 4), "Intro"), "Pad"),
        clip("pad", 4, 12, "Verse", padEvents(barSpan(4, 12), "Verse"), "Pad"),
        clip("pad", 12, 20, "Chorus", padEvents(barSpan(12, 20), "Chorus"), "Pad"),
        clip("pad", 20, 24, "Outro", padEvents(barSpan(20, 24), "Outro"), "Pad")
      ],
      automation: {
        parameter: "volume",
        open: true,
        points: [
          { beat: 4, value: -22 },
          { beat: 18, value: -8 },
          { beat: 30, value: -15 },
          { beat: 44, value: -9 },
          { beat: 60, value: -12 }
        ]
      }
    },
    {
      id: "keys",
      name: "Keys",
      role: "keys",
      kind: "instrument",
      color: "#2f9c86",
      height: 84,
      volumeDb: -9,
      pan: -100,
      mute: false,
      solo: false,
      armed: false,
      input: "All",
      output: "Out 1-2",
      group: "Keys",
      inserts: ["EQ7", "Chorus"],
      sends: [{ name: "Verb", level: 0.36 }],
      clips: [
        clip("keys", 6, 12, "Verse", keysEvents(barSpan(6, 12), "Verse"), "Keys"),
        clip("keys", 12, 20, "Chorus", keysEvents(barSpan(12, 20), "Chorus"), "Keys")
      ],
      automation: { parameter: "volume", open: false, points: [] }
    },
    {
      id: "lead",
      name: "Lead",
      role: "lead",
      kind: "instrument",
      color: "#a3439b",
      height: 84,
      volumeDb: -12,
      pan: -100,
      mute: false,
      solo: false,
      armed: true,
      input: "All",
      output: "Out 1-2",
      group: "Keys",
      inserts: ["EQ7", "D-Verb"],
      sends: [{ name: "Verb", level: 0.4 }],
      clips: [clip("lead", 12, 20, "Chorus", leadEvents(barSpan(12, 20)), "Lead")],
      automation: { parameter: "volume", open: false, points: [] }
    },
    {
      id: "verb",
      name: "Verb",
      role: "aux",
      kind: "aux",
      color: "#5d9b6b",
      height: 66,
      volumeDb: -4,
      pan: 0,
      mute: false,
      solo: false,
      armed: false,
      input: "Bus 1-2",
      output: "Out 1-2",
      group: "FX",
      inserts: ["Plate"],
      sends: [],
      clips: [],
      automation: { parameter: "volume", open: false, points: [] }
    },
    {
      id: "master",
      name: "Master 1",
      role: "master",
      kind: "master",
      color: "#8a8a8a",
      height: 66,
      volumeDb: 0,
      pan: 0,
      mute: false,
      solo: false,
      armed: false,
      input: "In 1-2",
      output: "Out 1-2",
      group: "Master",
      inserts: ["Max"],
      sends: [],
      clips: [],
      automation: { parameter: "volume", open: false, points: [] }
    }
  ];
}

export function createDemoSession(): Session {
  return {
    name: "Midnight Groove",
    tempo: TEMPO,
    meterNum: METER_NUM,
    meterDen: METER_DEN,
    bars: BARS,
    sampleRate: SAMPLE_RATE,
    bitDepth: BIT_DEPTH,
    tracks: makeTracks(),
    markers: [
      { id: "mk-intro", name: "Intro", beat: 0, color: "#8ecf5a" },
      { id: "mk-verse", name: "Verse", beat: 16, color: "#d7c04a" },
      { id: "mk-chorus", name: "Chorus", beat: 48, color: "#d7c04a" },
      { id: "mk-outro", name: "Outro", beat: 80, color: "#8ecf5a" }
    ],
    memoryLocations: [
      { id: "ml-intro", number: 1, name: "Intro", start: 0, end: 16 },
      { id: "ml-verse", number: 2, name: "Verse", start: 16, end: 48 },
      { id: "ml-chorus", number: 3, name: "Chorus", start: 48, end: 80 },
      { id: "ml-outro", number: 4, name: "Outro", start: 80, end: 96 }
    ]
  };
}

export const DEMO_SESSION: Session = createDemoSession();
