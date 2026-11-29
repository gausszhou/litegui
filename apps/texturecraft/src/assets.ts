export type MaterialPattern = "plain" | "brushed" | "hammered" | "anisotropic" | "soft";

export interface MaterialDef {
  id: string;
  name: string;
  category: "Metal" | "Smart materials" | "Generators";
  color: string;
  metallic: number;
  roughness: number;
  pattern?: MaterialPattern;
  detail?: string;
}

export interface BrushPreset {
  id: string;
  name: string;
  hardness: number;
  scatter: number;
  spacing: number;
  sizeJitter: number;
}

export const METAL_MATERIALS: MaterialDef[] = [
  { id: "steel", name: "Steel", category: "Metal", color: "#9aa2aa", metallic: 1, roughness: 0.34, pattern: "soft" },
  {
    id: "steel-stainless",
    name: "Steel Stainless",
    category: "Metal",
    color: "#c4cad0",
    metallic: 1,
    roughness: 0.2,
    pattern: "soft"
  },
  { id: "steel-dark", name: "Steel Dark", category: "Metal", color: "#646b73", metallic: 1, roughness: 0.42 },
  {
    id: "iron-raw",
    name: "Iron Raw",
    category: "Metal",
    color: "#b4aa9d",
    metallic: 0.92,
    roughness: 0.55,
    pattern: "soft"
  },
  {
    id: "cast-iron",
    name: "Cast Iron",
    category: "Metal",
    color: "#5b5957",
    metallic: 0.82,
    roughness: 0.62,
    pattern: "hammered"
  },
  { id: "copper", name: "Copper", category: "Metal", color: "#c17b58", metallic: 1, roughness: 0.32 },
  {
    id: "copper-hammered",
    name: "Copper Hammered",
    category: "Metal",
    color: "#b67653",
    metallic: 1,
    roughness: 0.48,
    pattern: "hammered"
  },
  { id: "brass", name: "Brass", category: "Metal", color: "#c9a75a", metallic: 1, roughness: 0.28 },
  { id: "bronze", name: "Bronze", category: "Metal", color: "#a97a4a", metallic: 1, roughness: 0.36 },
  { id: "gold-polished", name: "Gold Polished", category: "Metal", color: "#ddb660", metallic: 1, roughness: 0.16 },
  { id: "silver", name: "Silver", category: "Metal", color: "#d4d9de", metallic: 1, roughness: 0.16, pattern: "soft" },
  { id: "aluminium-raw", name: "Aluminium Raw", category: "Metal", color: "#bdc4ca", metallic: 0.95, roughness: 0.42 },
  {
    id: "aluminium-brushed",
    name: "Aluminium Brushed",
    category: "Metal",
    color: "#b1b8be",
    metallic: 0.95,
    roughness: 0.34,
    pattern: "brushed"
  },
  {
    id: "steel-brushed-anisotropic",
    name: "Steel Brushed Anisotropic",
    category: "Metal",
    color: "#bac1c8",
    metallic: 1,
    roughness: 0.3,
    pattern: "anisotropic"
  },
  { id: "chrome", name: "Chrome", category: "Metal", color: "#e9edf1", metallic: 1, roughness: 0.07 },
  { id: "titanium", name: "Titanium", category: "Metal", color: "#aaa59d", metallic: 1, roughness: 0.32 },
  { id: "nickel", name: "Nickel", category: "Metal", color: "#c9c3b5", metallic: 1, roughness: 0.22 },
  {
    id: "galvanized",
    name: "Galvanized",
    category: "Metal",
    color: "#bac1be",
    metallic: 0.9,
    roughness: 0.44,
    pattern: "hammered"
  }
];

export const SMART_MATERIALS: MaterialDef[] = [
  {
    id: "smart-edge-wear",
    name: "Edge wear",
    category: "Smart materials",
    color: "#d9d3c4",
    metallic: 0.1,
    roughness: 0.5,
    pattern: "soft",
    detail: "Curvature driven"
  },
  {
    id: "smart-dirt",
    name: "Dirt",
    category: "Smart materials",
    color: "#6e6252",
    metallic: 0,
    roughness: 0.78,
    pattern: "hammered",
    detail: "AO × curvature"
  },
  {
    id: "smart-rust",
    name: "Rust coat",
    category: "Smart materials",
    color: "#8a4b2c",
    metallic: 0.15,
    roughness: 0.72,
    pattern: "hammered",
    detail: "Edge + noise"
  },
  {
    id: "smart-paint-chips",
    name: "Paint chips",
    category: "Smart materials",
    color: "#cfc9bb",
    metallic: 0.5,
    roughness: 0.42,
    pattern: "soft",
    detail: "Curvature mask"
  },
  {
    id: "smart-fabric",
    name: "Fabric weave",
    category: "Smart materials",
    color: "#8c8474",
    metallic: 0,
    roughness: 0.86,
    pattern: "brushed",
    detail: "Tileable weave"
  },
  {
    id: "smart-grime",
    name: "Grime",
    category: "Smart materials",
    color: "#4e4a40",
    metallic: 0,
    roughness: 0.8,
    pattern: "hammered",
    detail: "Position driven"
  }
];

export const GENERATORS: MaterialDef[] = [
  {
    id: "gen-speckle",
    name: "Speckle",
    category: "Generators",
    color: "#b9b2a2",
    metallic: 0,
    roughness: 0.6,
    pattern: "hammered",
    detail: "Sparse dots"
  },
  {
    id: "gen-noise",
    name: "Noise",
    category: "Generators",
    color: "#a8a49a",
    metallic: 0,
    roughness: 0.6,
    pattern: "soft",
    detail: "Perlin fBm"
  },
  {
    id: "gen-curvature",
    name: "Curvature",
    category: "Generators",
    color: "#cfcac0",
    metallic: 0,
    roughness: 0.6,
    pattern: "soft",
    detail: "Baked map"
  },
  {
    id: "gen-thickness",
    name: "Thickness",
    category: "Generators",
    color: "#8f8a80",
    metallic: 0,
    roughness: 0.6,
    pattern: "soft",
    detail: "Baked map"
  },
  {
    id: "gen-ao",
    name: "Ambient occlusion",
    category: "Generators",
    color: "#7d786e",
    metallic: 0,
    roughness: 0.6,
    pattern: "soft",
    detail: "Baked map"
  }
];

export const BRUSHES: BrushPreset[] = [
  { id: "crayon", name: "Crayon", hardness: 0.55, scatter: 0.5, spacing: 0.1, sizeJitter: 0.18 },
  { id: "soft-round", name: "Soft round", hardness: 0.1, scatter: 0, spacing: 0.08, sizeJitter: 0 },
  { id: "hard-round", name: "Hard round", hardness: 0.95, scatter: 0, spacing: 0.1, sizeJitter: 0 },
  { id: "square", name: "Square", hardness: 0.9, scatter: 0, spacing: 0.12, sizeJitter: 0 },
  { id: "spray", name: "Spray", hardness: 0.4, scatter: 0.9, spacing: 0.06, sizeJitter: 0.4 },
  { id: "spatter", name: "Spatter", hardness: 0.5, scatter: 0.75, spacing: 0.1, sizeJitter: 0.55 },
  { id: "chalk", name: "Chalk", hardness: 0.5, scatter: 0.45, spacing: 0.09, sizeJitter: 0.22 },
  { id: "flat", name: "Flat bristle", hardness: 0.7, scatter: 0.15, spacing: 0.14, sizeJitter: 0.08 }
];

export function findMaterial(id: string): MaterialDef | undefined {
  return [...METAL_MATERIALS, ...SMART_MATERIALS, ...GENERATORS].find(material => material.id === id);
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shade(hex: string, amount: number): string {
  const value = Number.parseInt(hex.replace("#", ""), 16);
  const r = Math.max(0, Math.min(255, ((value >> 16) & 255) + amount));
  const g = Math.max(0, Math.min(255, ((value >> 8) & 255) + amount));
  const b = Math.max(0, Math.min(255, (value & 255) + amount));
  return `rgb(${r}, ${g}, ${b})`;
}

/** Draws a material ball similar to the shelf thumbnails in TextureCraft. */
export function drawMaterialBall(canvas: HTMLCanvasElement, material: MaterialDef): void {
  const size = canvas.width;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const rand = mulberry32(hashString(material.id));
  ctx.clearRect(0, 0, size, size);

  const radius = size * 0.42;
  const cx = size / 2;
  const cy = size / 2;

  // contact shadow
  const shadow = ctx.createRadialGradient(cx, cy + radius * 0.92, 1, cx, cy + radius * 0.92, radius * 0.92);
  shadow.addColorStop(0, "rgba(0, 0, 0, 0.5)");
  shadow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = shadow;
  ctx.beginPath();
  ctx.ellipse(cx, cy + radius * 0.94, radius * 0.95, radius * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();

  const base = ctx.createRadialGradient(cx - radius * 0.38, cy - radius * 0.45, radius * 0.1, cx, cy, radius * 1.25);
  base.addColorStop(0, shade(material.color, 70));
  base.addColorStop(0.42, shade(material.color, 12));
  base.addColorStop(0.78, shade(material.color, -48));
  base.addColorStop(1, shade(material.color, -86));
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  if (material.pattern === "brushed" || material.pattern === "anisotropic") {
    ctx.globalAlpha = material.pattern === "anisotropic" ? 0.28 : 0.18;
    ctx.lineWidth = 1;
    for (let i = -18; i < 22; i++) {
      ctx.strokeStyle = i % 3 === 0 ? "rgba(255,255,255,0.55)" : "rgba(0,0,0,0.4)";
      ctx.beginPath();
      const y = cy - radius + (i / 22) * radius * 2;
      ctx.arc(cx, y, radius * 1.4, Math.PI * 0.94, Math.PI * 2.06);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  if (material.pattern === "hammered") {
    for (let i = 0; i < 130; i++) {
      const angle = rand() * Math.PI * 2;
      const dist = Math.sqrt(rand()) * radius * 0.95;
      const x = cx + Math.cos(angle) * dist;
      const y = cy + Math.sin(angle) * dist;
      const r = 1 + rand() * 3.4;
      const light = rand() > 0.5;
      ctx.fillStyle = light ? "rgba(255,255,255,0.16)" : "rgba(0,0,0,0.26)";
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.68, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // broad studio card reflection, the vertical hot streak metal balls get
  const streak = ctx.createLinearGradient(cx - radius * 0.4, cy - radius, cx + radius * 0.15, cy + radius * 0.9);
  streak.addColorStop(0, "rgba(255, 255, 255, 0.38)");
  streak.addColorStop(0.35, "rgba(255, 255, 255, 0.1)");
  streak.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = streak;
  ctx.fillRect(cx - radius, cy - radius, radius * 1.3, radius * 2);

  // specular highlights — crisp for metal, soft for dielectrics
  const metal = material.metallic > 0.6;
  const hi = ctx.createRadialGradient(
    cx - radius * 0.42,
    cy - radius * 0.46,
    0,
    cx - radius * 0.42,
    cy - radius * 0.46,
    radius * (metal ? 0.3 : 0.46)
  );
  hi.addColorStop(0, "rgba(255,255,255,0.98)");
  hi.addColorStop(0.35, `rgba(255,255,255,${metal ? 0.36 : 0.22})`);
  hi.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = hi;
  ctx.fillRect(0, 0, size, size);

  const bounce = ctx.createRadialGradient(
    cx + radius * 0.4,
    cy + radius * 0.55,
    0,
    cx + radius * 0.4,
    cy + radius * 0.55,
    radius * 0.55
  );
  bounce.addColorStop(0, "rgba(255,255,255,0.22)");
  bounce.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = bounce;
  ctx.fillRect(0, 0, size, size);

  const edge = ctx.createRadialGradient(cx, cy, radius * 0.72, cx, cy, radius);
  edge.addColorStop(0, "rgba(0,0,0,0)");
  edge.addColorStop(1, "rgba(0,0,0,0.4)");
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, size, size);
  ctx.restore();

  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 0.5, 0, Math.PI * 2);
  ctx.stroke();
}

/** Rounded tile used for smart materials and generators. */
export function drawMaterialTile(canvas: HTMLCanvasElement, material: MaterialDef): void {
  const size = canvas.width;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const rand = mulberry32(hashString(material.id));
  ctx.clearRect(0, 0, size, size);

  const inset = size * 0.08;
  const radius = size * 0.16;
  ctx.save();
  roundRect(ctx, inset, inset, size - inset * 2, size - inset * 2, radius);
  ctx.clip();

  const bg = ctx.createLinearGradient(0, 0, size, size);
  bg.addColorStop(0, shade(material.color, 46));
  bg.addColorStop(0.55, material.color);
  bg.addColorStop(1, shade(material.color, -52));
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  ctx.globalAlpha = 0.5;
  for (let i = 0; i < 90; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = rand() * 2.6 + 0.4;
    ctx.fillStyle = rand() > 0.45 ? "rgba(255,255,255,0.5)" : "rgba(0,0,0,0.5)";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  if (material.id.startsWith("gen-") || material.id.startsWith("smart-")) {
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = 1.2;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(inset, inset + ((size - inset * 2) / 4) * i);
      ctx.lineTo(size - inset, inset + ((size - inset * 2) / 4) * i);
      ctx.stroke();
    }
  }

  const gloss = ctx.createLinearGradient(0, inset, size, size * 0.6);
  gloss.addColorStop(0, "rgba(255,255,255,0.3)");
  gloss.addColorStop(0.6, "rgba(255,255,255,0)");
  ctx.fillStyle = gloss;
  ctx.fillRect(0, 0, size, size);
  ctx.restore();

  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  roundRect(ctx, inset, inset, size - inset * 2, size - inset * 2, radius);
  ctx.stroke();
}

export function drawBrushTile(canvas: HTMLCanvasElement, brush: BrushPreset): void {
  const size = canvas.width;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const rand = mulberry32(hashString(brush.id));
  ctx.clearRect(0, 0, size, size);
  const inset = size * 0.1;
  ctx.fillStyle = "#22282f";
  roundRect(ctx, inset, inset, size - inset * 2, size - inset * 2, size * 0.16);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.1)";
  ctx.stroke();

  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.28;
  if (brush.id === "square") {
    ctx.fillStyle = "rgba(232, 233, 230, 0.82)";
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
  } else if (brush.id === "spray" || brush.id === "spatter") {
    for (let i = 0; i < 44; i++) {
      const angle = rand() * Math.PI * 2;
      const dist = Math.sqrt(rand()) * radius;
      ctx.fillStyle = `rgba(232,233,230,${0.25 + rand() * 0.55})`;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(angle) * dist, cy + Math.sin(angle) * dist, rand() * 1.7 + 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const gradient = ctx.createRadialGradient(cx, cy, radius * brush.hardness, cx, cy, radius);
    gradient.addColorStop(0, "rgba(232,233,230,0.9)");
    gradient.addColorStop(0.7, "rgba(232,233,230,0.5)");
    gradient.addColorStop(1, "rgba(232,233,230,0)");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number
): void {
  const r = Math.min(radius, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
