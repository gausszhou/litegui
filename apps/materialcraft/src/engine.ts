/**
 * MaterialCraft CPU 材质引擎。
 *
 * 设计要点
 * --------
 * - 每个节点按输出端口产出一张 `Texture`：正方形 RGBA float，0..1，边长 `size`。
 * - 烘焙按拓扑序遍历整张图（包括没有连到 Output 的节点），这样编辑器里每个节点都有缩略图。
 * - 结果用「内容寻址 + LRU」缓存：key 由节点类型、参数、上游节点的 key 和分辨率哈希得到。
 *   内核永远不修改输入纹理，因此缓存里的纹理可以安全共享。
 * - 所有图案都在 UV 空间以循环方式书写，任意分辨率都能无缝平铺。以像素为单位的参数
 *   （模糊半径、Warp 强度、AO 半径等）都以 512² 为基准，再乘 `size / 512`。
 * - 完全确定性：随机只来自 hash2/hash3 与 mulberry32，绝不使用 Math.random。
 */
import { MATERIAL_CHANNELS, NODE_DEFS } from "./project";
import type { ChannelId, GraphLink, GraphNode, MaterialChannel, MaterialGraph, NodeKind, ParamValue } from "./project";

/* ------------------------------------------------------------------ 公共类型 */

export interface Texture {
  width: number;
  height: number;
  /** RGBA，线性 0..1，长度 = width * height * 4。 */
  data: Float32Array;
}

export type ChannelView = "rgba" | "r" | "g" | "b" | "a";

export type MaterialMaps = Record<ChannelId, HTMLCanvasElement>;

export interface CookOptions {
  size?: number;
  useCache?: boolean;
  cacheLimitBytes?: number;
}

export interface CookResult {
  size: number;
  ms: number;
  cooked: number;
  cached: number;
  cacheBytes: number;
  error: string | null;
  outputs: Map<string, Record<string, Texture>>;
  previews: Map<string, HTMLCanvasElement>;
  maps: MaterialMaps;
}

/* ------------------------------------------------------------------ 常量 */

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const REFERENCE_SIZE = 512;
const PREVIEW_SIZE = 96;
const DEFAULT_CACHE_LIMIT = 160 * 1024 * 1024;
const MIN_SIZE = 16;
const MAX_SIZE = 2048;

/** 颜色类通道缺失时的默认灰。 */
const DEFAULT_GRAY = 0.5;

/* ------------------------------------------------------------------ 基础数学 */

function clamp(value: number, low: number, high: number): number {
  return value < low ? low : value > high ? high : value;
}

function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function fract(value: number): number {
  return value - Math.floor(value);
}

/** 取模到 [0, n)，用于环绕采样。 */
function modInt(value: number, n: number): number {
  const result = value % n;
  return result < 0 ? result + n : result;
}

function smoothstep(edge0: number, edge1: number, value: number): number {
  if (edge0 === edge1) return value < edge0 ? 0 : 1;
  const t = clamp01((value - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/* ------------------------------------------------------------------ 哈希与噪声 */

/** 32 位整数混合哈希，雪崩性足够好，全程只做 imul/xor。 */
function hashInt(a: number, b: number, c: number): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ (b + 0x7f4a7c15), 0xc2b2ae35);
  h = Math.imul(h ^ (c + 0x165667b1), 0x27d4eb2f);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39);
  h ^= h >>> 15;
  return h >>> 0;
}

function hash2(x: number, y: number, seed: number): number {
  return hashInt(Math.floor(x), Math.floor(y), seed) / 4294967296;
}

function hash3(x: number, y: number, z: number, seed: number): number {
  let h = Math.imul(Math.floor(x) ^ 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ Math.floor(y), 0xc2b2ae35);
  h = Math.imul(h ^ Math.floor(z), 0x27d4eb2f);
  h = Math.imul(h ^ seed, 0x165667b1);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** 固定种子的伪随机序列（需要「按顺序」取值时使用，例如放几个结疤）。 */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 16 个方向的梯度表，避免每像素求 sin/cos。 */
const GRAD_COUNT = 16;
const GRAD_X = new Float32Array(GRAD_COUNT);
const GRAD_Y = new Float32Array(GRAD_COUNT);
for (let i = 0; i < GRAD_COUNT; i++) {
  const angle = (i / GRAD_COUNT) * TAU;
  GRAD_X[i] = Math.cos(angle);
  GRAD_Y[i] = Math.sin(angle);
}

function fade(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

/**
 * 周期性 Perlin 噪声：格点坐标按 `period` 取模，因此 u/v 方向都沿着 [0,1) 无缝。
 * 返回值大致在 -1..1。
 */
function perlin2(u: number, v: number, period: number, seed: number): number {
  const x = u * period;
  const y = v * period;
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const x0 = modInt(xi, period);
  const y0 = modInt(yi, period);
  const x1 = modInt(xi + 1, period);
  const y1 = modInt(yi + 1, period);
  const g00 = hashInt(x0, y0, seed) & (GRAD_COUNT - 1);
  const g10 = hashInt(x1, y0, seed) & (GRAD_COUNT - 1);
  const g01 = hashInt(x0, y1, seed) & (GRAD_COUNT - 1);
  const g11 = hashInt(x1, y1, seed) & (GRAD_COUNT - 1);
  const n00 = fx * GRAD_X[g00] + fy * GRAD_Y[g00];
  const n10 = (fx - 1) * GRAD_X[g10] + fy * GRAD_Y[g10];
  const n01 = fx * GRAD_X[g01] + (fy - 1) * GRAD_Y[g01];
  const n11 = (fx - 1) * GRAD_X[g11] + (fy - 1) * GRAD_Y[g11];
  const sx = fade(fx);
  const sy = fade(fy);
  return mix(mix(n00, n10, sx), mix(n01, n11, sx), sy);
}

/** 周期性 fbm（每个倍频的格点周期取整，保证平铺）。 */
function perlinFbm(
  u: number,
  v: number,
  scale: number,
  octaves: number,
  persistence: number,
  lacunarity: number,
  seed: number
): number {
  let period = Math.max(1, Math.round(scale));
  let amplitude = 1;
  let sum = 0;
  let norm = 0;
  for (let octave = 0; octave < octaves; octave++) {
    sum += perlin2(u, v, Math.min(period, MAX_SIZE), seed + octave * 977) * amplitude;
    norm += amplitude;
    amplitude *= persistence;
    period = Math.max(1, Math.round(period * lacunarity));
    if (amplitude < 1e-4) break;
  }
  return norm > 0 ? sum / norm : 0;
}

/** 周期性平滑值噪声，用于砖面斑驳、土石纹理等低频细节。 */
function valueNoise(u: number, v: number, period: number, seed: number): number {
  const x = u * period;
  const y = v * period;
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const x0 = modInt(xi, period);
  const y0 = modInt(yi, period);
  const x1 = modInt(xi + 1, period);
  const y1 = modInt(yi + 1, period);
  const n00 = hash2(x0, y0, seed);
  const n10 = hash2(x1, y0, seed);
  const n01 = hash2(x0, y1, seed);
  const n11 = hash2(x1, y1, seed);
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  return mix(mix(n00, n10, sx), mix(n01, n11, sx), sy);
}

/* ------------------------------------------------------------------ 颜色 */

interface Rgb {
  r: number;
  g: number;
  b: number;
}

function parseHex(value: string): Rgb {
  const text = typeof value === "string" ? value.trim() : "";
  const body = text.startsWith("#") ? text.slice(1) : text;
  const isHex = /^[0-9a-fA-F]+$/.test(body);
  if (isHex && (body.length === 3 || body.length === 6)) {
    const expand =
      body.length === 3
        ? body
            .split("")
            .map(char => char + char)
            .join("")
        : body;
    const r = Number.parseInt(expand.slice(0, 2), 16) / 255;
    const g = Number.parseInt(expand.slice(2, 4), 16) / 255;
    const b = Number.parseInt(expand.slice(4, 6), 16) / 255;
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) return { r, g, b };
  }
  return { r: DEFAULT_GRAY, g: DEFAULT_GRAY, b: DEFAULT_GRAY };
}

/* ------------------------------------------------------------------ 纹理与采样 */

function newTexture(size: number): Texture {
  return { width: size, height: size, data: new Float32Array(size * size * 4) };
}

function solidTexture(size: number, r: number, g: number, b: number, a: number): Texture {
  const texture = newTexture(size);
  const data = texture.data;
  for (let i = 0; i < data.length; i += 4) {
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
    data[i + 3] = a;
  }
  return texture;
}

function textureBytes(texture: Texture): number {
  return texture.width * texture.height * 16;
}

/** 相邻像素共享的采样结果缓冲，采样函数一律按顺序调用（单线程安全）。 */
const SAMPLE = new Float32Array(4);

/**
 * 双线性环绕采样：u/v 取小数部分后按像素中心对齐，四角权重相加。
 * 采样结果写入 `out`，避免每像素分配数组。
 */
function sampleWrap(texture: Texture, u: number, v: number, out: Float32Array): void {
  const width = texture.width;
  const height = texture.height;
  const data = texture.data;
  const x = fract(u) * width - 0.5;
  const y = fract(v) * height - 0.5;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const tx = x - x0;
  const ty = y - y0;
  const xa = modInt(x0, width);
  const xb = modInt(x0 + 1, width);
  const ya = modInt(y0, height);
  const yb = modInt(y0 + 1, height);
  const i00 = (ya * width + xa) * 4;
  const i10 = (ya * width + xb) * 4;
  const i01 = (yb * width + xa) * 4;
  const i11 = (yb * width + xb) * 4;
  const w00 = (1 - tx) * (1 - ty);
  const w10 = tx * (1 - ty);
  const w01 = (1 - tx) * ty;
  const w11 = tx * ty;
  out[0] = data[i00] * w00 + data[i10] * w10 + data[i01] * w01 + data[i11] * w11;
  out[1] = data[i00 + 1] * w00 + data[i10 + 1] * w10 + data[i01 + 1] * w01 + data[i11 + 1] * w11;
  out[2] = data[i00 + 2] * w00 + data[i10 + 2] * w10 + data[i01 + 2] * w01 + data[i11 + 2] * w11;
  out[3] = data[i00 + 3] * w00 + data[i10 + 3] * w10 + data[i01 + 3] * w01 + data[i11 + 3] * w11;
}

function lumAt(texture: Texture, x: number, y: number): number {
  const index = (y * texture.width + x) * 4;
  const data = texture.data;
  return data[index] * 0.2126 + data[index + 1] * 0.7152 + data[index + 2] * 0.0722;
}

/* ------------------------------------------------------------------ 参数读取 */

function paramNumber(params: Record<string, ParamValue>, id: string, fallback: number): number {
  const value = params[id];
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function paramString(params: Record<string, ParamValue>, id: string, fallback: string): string {
  const value = params[id];
  return typeof value === "string" ? value : fallback;
}

function paramBool(params: Record<string, ParamValue>, id: string, fallback: boolean): boolean {
  const value = params[id];
  return typeof value === "boolean" ? value : fallback;
}

/* ------------------------------------------------------------------ 内核类型 */

/** nodeId -> inputPortId -> 纹理；缺失表示该输入没有连线。 */
type Inputs = Record<string, Texture | undefined>;

/** outputPortId -> 纹理。 */
type Ports = Record<string, Texture>;

interface CookContext {
  size: number;
  /** size / 512，把「按 512 设计的像素参数」换算到当前分辨率。 */
  scale: number;
  /** 只读共享常量，内核绝不能写入。 */
  gray: Texture;
  white: Texture;
  error: Texture;
}

type Kernel = (node: GraphNode, inputs: Inputs, ctx: CookContext) => Ports;

function inputTexture(inputs: Inputs, id: string, fallback: Texture): Texture {
  return inputs[id] ?? fallback;
}

function writeGray(target: Texture, index: number, value: number): void {
  const data = target.data;
  data[index] = value;
  data[index + 1] = value;
  data[index + 2] = value;
  data[index + 3] = 1;
}

/* ------------------------------------------------------------------ 生成器内核 */

/** 纯色节点：hex -> RGB（保持 sRGB 数值，不做线性化）。 */
function kernelColor(node: GraphNode, _inputs: Inputs, ctx: CookContext): Ports {
  const rgb = parseHex(paramString(node.params, "color", "#b5623c"));
  return { out: solidTexture(ctx.size, rgb.r, rgb.g, rgb.b, 1) };
}

/**
 * 渐变：线性模式沿角度方向做周期性 ramp（fract），radial 模式以半径缩放 offset。
 * radial 在四条边界上恒为 1，天然可平铺。
 */
function kernelGradient(node: GraphNode, _inputs: Inputs, ctx: CookContext): Ports {
  const size = ctx.size;
  const start = parseHex(paramString(node.params, "colorA", "#141414"));
  const end = parseHex(paramString(node.params, "colorB", "#f0f0f0"));
  const angle = paramNumber(node.params, "angle", 90) * DEG;
  const offset = paramNumber(node.params, "offset", 0);
  const radial = paramString(node.params, "mode", "linear") === "radial";
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const radius = Math.max(0.001, 0.5 + offset * 0.5);
  const out = newTexture(size);
  const data = out.data;
  for (let y = 0; y < size; y++) {
    const v = (y + 0.5) / size - 0.5;
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size - 0.5;
      const t = radial ? clamp01(Math.sqrt(u * u + v * v) / radius) : fract(0.5 + u * cosA + v * sinA + offset);
      const index = (y * size + x) * 4;
      data[index] = mix(start.r, end.r, t);
      data[index + 1] = mix(start.g, end.g, t);
      data[index + 2] = mix(start.b, end.b, t);
      data[index + 3] = 1;
    }
  }
  return { out };
}

/**
 * 砖墙（顺砖砌法）。
 *
 * 布局：把 UV 乘以 (bricksX, bricksY) 得到格坐标，奇数行整体平移 `offset` 个砖位，
 * 于是形成 running bond。砖缝宽度按「平均格尺寸」换算成 UV，保证横竖缝视觉等宽；
 * 倒角距离也以 UV 计，因此在任意分辨率下比例一致。
 * 输出 color 与 height：灰浆约 0.1、砖面 0.8 左右，砖缝处有颗粒噪点。
 */
function kernelBrick(node: GraphNode, _inputs: Inputs, ctx: CookContext): Ports {
  const size = ctx.size;
  const params = node.params;
  const bricksX = clamp(Math.round(paramNumber(params, "bricksX", 4)), 1, 64);
  const bricksY = clamp(Math.round(paramNumber(params, "bricksY", 12)), 1, 96);
  const rowShift = paramNumber(params, "offset", 0.5);
  const gap = clamp(paramNumber(params, "gap", 0.05), 0, 0.45);
  const bevel = clamp01(paramNumber(params, "bevel", 0.3));
  const heightRandom = clamp01(paramNumber(params, "heightRandom", 0.12));
  const luminanceRandom = clamp01(paramNumber(params, "luminanceRandom", 0));
  const seed = Math.round(paramNumber(params, "seed", 0));
  const colorA = parseHex(paramString(params, "colorA", "#b15a3c"));
  const colorB = parseHex(paramString(params, "colorB", "#7c3f28"));
  const mortar = parseHex(paramString(params, "mortarColor", "#c9c3b6"));

  const cellW = 1 / bricksX;
  const cellH = 1 / bricksY;
  const mortarHalf = gap * (cellW + cellH) * 0.25;
  const bevelUV = Math.max(1e-5, bevel * Math.min(cellW, cellH) * 0.5);

  const colorTex = newTexture(size);
  const heightTex = newTexture(size);
  const colorData = colorTex.data;
  const heightData = heightTex.data;

  for (let y = 0; y < size; y++) {
    const v = (y + 0.5) / size;
    const sy = v * bricksY;
    const row = Math.floor(sy);
    const fy = sy - row;
    const rowMod = modInt(row, bricksY);
    const shift = (row & 1) === 0 ? 0 : rowShift;
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size;
      const sx = u * bricksX + shift;
      const col = Math.floor(sx);
      const fx = sx - col;
      const colMod = modInt(col, bricksX);
      const index = (y * size + x) * 4;

      const brickA = hash2(colMod, rowMod, seed);
      const brickB = hash2(colMod, rowMod, seed + 71);
      const du = Math.min(fx, 1 - fx) * cellW;
      const dv = Math.min(fy, 1 - fy) * cellH;
      const edgeDist = Math.min(du, dv);
      const profile = smoothstep(mortarHalf, mortarHalf + bevelUV, edgeDist);
      const mottle = 0.62 * valueNoise(u, v, 18, seed + 5) + 0.38 * valueNoise(u, v, 46, seed + 9);
      const grain = 0.65 * valueNoise(u, v, 96, seed + 31) + 0.35 * hash3(x, y, 57, seed);

      if (edgeDist < mortarHalf) {
        const speck = hash3(x, y, 41, seed);
        const dirt = valueNoise(u, v, 7, seed + 13);
        const shade = 0.8 + 0.28 * speck + 0.14 * (dirt - 0.5);
        colorData[index] = clamp01(mortar.r * shade);
        colorData[index + 1] = clamp01(mortar.g * shade);
        colorData[index + 2] = clamp01(mortar.b * shade);
        heightData[index] = 0.1 + speck * 0.045 + grain * 0.02;
      } else {
        const brickTop = 0.78 + (brickB - 0.5) * heightRandom * 0.4;
        const faceHeight = brickTop + (mottle - 0.5) * 0.045 + (grain - 0.5) * 0.02;
        heightData[index] = mix(0.1, faceHeight, profile);

        const brickR = mix(colorA.r, colorB.r, brickA);
        const brickG = mix(colorA.g, colorB.g, brickA);
        const brickB2 = mix(colorA.b, colorB.b, brickA);
        const lum = 1 + (brickB - 0.5) * luminanceRandom * 1.4;
        const shade = (0.82 + 0.36 * mottle) * (0.8 + 0.2 * profile) * lum;
        colorData[index] = clamp01(brickR * shade);
        colorData[index + 1] = clamp01(brickG * shade);
        colorData[index + 2] = clamp01(brickB2 * shade);
      }
      colorData[index + 3] = 1;
      heightData[index + 1] = heightData[index];
      heightData[index + 2] = heightData[index];
      heightData[index + 3] = 1;
    }
  }
  return { color: colorTex, height: heightTex };
}

/**
 * 石板（flagstone）：抖动网格 + Voronoi 边界。
 * 每个格心在 ±jitter/2 格内随机偏移，`F2 - F1` 就是到板块边界的距离（单位：格），
 * 该值小于 `gap` 的位置是沟缝，往内按 `bevel` 抬起形成切割边。
 * 3×3 邻域搜索 + 取模格坐标，保证跨边界时邻域一致，因此可平铺。
 */
function kernelTiles(node: GraphNode, _inputs: Inputs, ctx: CookContext): Ports {
  const size = ctx.size;
  const params = node.params;
  const tilesX = clamp(Math.round(paramNumber(params, "tilesX", 4)), 1, 32);
  const tilesY = clamp(Math.round(paramNumber(params, "tilesY", 5)), 1, 32);
  const gap = clamp(paramNumber(params, "gap", 0.035), 0, 0.45);
  const bevel = clamp01(paramNumber(params, "bevel", 0.28));
  const jitter = clamp01(paramNumber(params, "jitter", 0.25));
  const heightRandom = clamp01(paramNumber(params, "heightRandom", 0.45));
  const seed = Math.round(paramNumber(params, "seed", 0));
  const colorA = parseHex(paramString(params, "colorA", "#8d9195"));
  const colorB = parseHex(paramString(params, "colorB", "#63686c"));
  const mortar = parseHex(paramString(params, "mortarColor", "#2f3336"));

  const cellUV = 0.5 * (1 / tilesX + 1 / tilesY);
  const band = gap * 1.4;
  const mortarHalf = band * cellUV * 0.5;
  const bevelUV = Math.max(1e-5, bevel * cellUV * 0.25);

  // 抖动与颜色按格预计算：3×3 邻域搜索时只做加法与比较，避免每像素几十次哈希。
  const cellCount = tilesX * tilesY;
  const offsetX = new Float32Array(cellCount);
  const offsetY = new Float32Array(cellCount);
  const toneA = new Float32Array(cellCount);
  const toneB = new Float32Array(cellCount);
  for (let my = 0; my < tilesY; my++) {
    for (let mx = 0; mx < tilesX; mx++) {
      const cellIndex = my * tilesX + mx;
      offsetX[cellIndex] = (hash2(mx, my, seed) - 0.5) * jitter;
      offsetY[cellIndex] = (hash2(mx, my, seed + 91) - 0.5) * jitter;
      toneA[cellIndex] = hash2(mx, my, seed + 17);
      toneB[cellIndex] = hash2(mx, my, seed + 29);
    }
  }

  const colorTex = newTexture(size);
  const heightTex = newTexture(size);
  const colorData = colorTex.data;
  const heightData = heightTex.data;

  for (let y = 0; y < size; y++) {
    const v = (y + 0.5) / size;
    const gy = v * tilesY;
    const by = Math.floor(gy);
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size;
      const gx = u * tilesX;
      const bx = Math.floor(gx);

      let d1 = 1e9;
      let d2 = 1e9;
      let slabHash = 0;
      let slabHash2 = 0;
      for (let oy = -1; oy <= 1; oy++) {
        const iy = by + oy;
        const my = modInt(iy, tilesY);
        const rowBase = my * tilesX;
        for (let ox = -1; ox <= 1; ox++) {
          const ix = bx + ox;
          const mx = modInt(ix, tilesX);
          const cellIndex = rowBase + mx;
          const dx = gx - (ix + 0.5 + offsetX[cellIndex]);
          const dy = gy - (iy + 0.5 + offsetY[cellIndex]);
          const distance = dx * dx + dy * dy;
          if (distance < d1) {
            d2 = d1;
            d1 = distance;
            slabHash = toneA[cellIndex];
            slabHash2 = toneB[cellIndex];
          } else if (distance < d2) {
            d2 = distance;
          }
        }
      }

      const borderUV = (Math.sqrt(d2) - Math.sqrt(d1)) * cellUV * 0.5;
      const index = (y * size + x) * 4;
      const mottle = 0.55 * valueNoise(u, v, 30, seed + 7) + 0.45 * valueNoise(u, v, 74, seed + 11);
      const speck = hash3(x, y, 43, seed);

      if (borderUV < mortarHalf) {
        const shade = 0.72 + 0.35 * speck;
        colorData[index] = clamp01(mortar.r * shade);
        colorData[index + 1] = clamp01(mortar.g * shade);
        colorData[index + 2] = clamp01(mortar.b * shade);
        heightData[index] = 0.06 + speck * 0.04;
      } else {
        const profile = smoothstep(mortarHalf, mortarHalf + bevelUV, borderUV);
        const top = 0.78 + (slabHash2 - 0.5) * heightRandom * 0.4;
        heightData[index] = mix(0.06, top + (mottle - 0.5) * 0.04, profile);
        const shade = (0.9 + 0.2 * mottle) * (0.8 + 0.2 * profile) * (0.96 + 0.08 * speck);
        colorData[index] = clamp01(mix(colorA.r, colorB.r, slabHash) * shade);
        colorData[index + 1] = clamp01(mix(colorA.g, colorB.g, slabHash) * shade);
        colorData[index + 2] = clamp01(mix(colorA.b, colorB.b, slabHash) * shade);
      }
      colorData[index + 3] = 1;
      heightData[index + 1] = heightData[index];
      heightData[index + 2] = heightData[index];
      heightData[index + 3] = 1;
    }
  }
  return { color: colorTex, height: heightTex };
}

/**
 * 木板：横向板条 + 交错的竖向拼缝，纹理由「沿板宽方向的周期环 + 域扭曲」构成。
 *
 * 平铺处理：板条沿 v 方向等分 `planks` 条（v=1 回到 0 号板边界）；竖向拼缝始终在 (0,1) 内；
 * 域扭曲用整数周期的值噪声。只有一条板（例如大理石模板）时没有板缝遮挡，于是把 grain
 * 周期取整，使 v 方向也严格无缝。height 主要输出「细高的木纹脊线」，方便下游当作纹理用。
 */
function kernelWood(node: GraphNode, _inputs: Inputs, ctx: CookContext): Ports {
  const size = ctx.size;
  const params = node.params;
  const planks = clamp(Math.round(paramNumber(params, "planks", 6)), 1, 24);
  const gap = clamp(paramNumber(params, "gap", 0.015), 0, 0.2);
  const requestedGrain = clamp(paramNumber(params, "grain", 7), 0.2, 64);
  const warp = clamp01(paramNumber(params, "warp", 0.45));
  const figure = clamp01(paramNumber(params, "figure", 0.55));
  const seed = Math.round(paramNumber(params, "seed", 0));
  const light = parseHex(paramString(params, "colorLight", "#c99458"));
  const dark = parseHex(paramString(params, "colorDark", "#5f3a22"));

  const grainFreq = planks === 1 ? Math.max(1, Math.round(requestedGrain)) : requestedGrain;
  const cellH = 1 / planks;
  const hasSeams = gap > 0.0001;
  const hasJoints = planks > 1 && hasSeams;
  const seamHalf = gap * cellH;
  const jointHalf = seamHalf * 0.85;

  const jointA = new Float32Array(planks);
  const jointB = new Float32Array(planks);
  const rowTone = new Float32Array(planks);
  for (let row = 0; row < planks; row++) {
    const first = 0.12 + 0.68 * hash2(row, 5, seed);
    const second = fract(first + 0.32 + 0.36 * hash2(row, 6, seed));
    jointA[row] = first;
    jointB[row] = second;
    rowTone[row] = hash2(row, 8, seed);
  }

  // 结疤位置用固定种子序列生成，保证同一参数每次烘焙完全一致；影响半径较小，只做出旋涡感。
  const knotRandom = mulberry32(seed * 9176 + 13);
  const knotX = new Float32Array(2);
  const knotY = new Float32Array(2);
  for (let knot = 0; knot < 2; knot++) {
    knotX[knot] = 0.18 + 0.64 * knotRandom();
    const knotRow = modInt(Math.floor(knotRandom() * planks), planks);
    knotY[knot] = (knotRow + 0.3 + 0.4 * knotRandom()) / planks;
  }

  const colorTex = newTexture(size);
  const heightTex = newTexture(size);
  const colorData = colorTex.data;
  const heightData = heightTex.data;

  for (let y = 0; y < size; y++) {
    const v = (y + 0.5) / size;
    const sy = v * planks;
    const row = Math.min(planks - 1, Math.floor(sy));
    const fy = sy - row;
    const seamDist = Math.min(fy, 1 - fy) * cellH;
    const seamT = hasSeams ? smoothstep(0, seamHalf, seamDist) : 1;
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size;
      const index = (y * size + x) * 4;

      const n1 = valueNoise(u, v, 4, seed + 11);
      const n2 = valueNoise(u, v, 9, seed + 17);
      const wu = u + warp * (0.13 * (n1 - 0.5) + 0.05 * (n2 - 0.5));
      const wv = v + warp * 0.022 * (n1 - 0.5);
      const figureValue = 0.55 * n1 + 0.45 * n2;

      let segment = 0;
      let jointT = 1;
      if (hasJoints) {
        const jointLow = jointA[row];
        const jointHigh = jointB[row];
        const distance = Math.min(Math.abs(u - jointLow), Math.abs(u - jointHigh));
        jointT = smoothstep(0, jointHalf, distance);
        segment = u < jointLow ? 0 : u < jointHigh ? 1 : 2;
      }
      const segmentTone = hash2(segment, row, seed + 71);

      const grainNoise = valueNoise(wu, wv, 7, seed + row * 37 + segment * 101);
      let phase = (wv * planks - row) * grainFreq + (grainNoise - 0.5) * 2.4;
      phase += 0.9 * hash2(segment, row, seed + 61);

      let knotShade = 1;
      for (let knot = 0; knot < 2; knot++) {
        const dx = (u - knotX[knot]) * 0.6;
        const dy = v - knotY[knot];
        const radius2 = dx * dx + dy * dy;
        if (radius2 < 0.006) {
          const falloff = 1 - radius2 / 0.006;
          const shaped = falloff * falloff;
          phase += shaped * 1.5;
          knotShade *= 1 - 0.28 * shaped;
        }
      }

      const ring = 0.5 + 0.5 * Math.sin(TAU * phase);
      const fine = 0.5 + 0.5 * Math.sin(TAU * phase * 2 + 1.3);
      // 只在 ring 很小的位置压暗，形成细木纹线；其余区域保持浅色。
      const lineMask = 1 - smoothstep(0, 0.42, ring);
      const shade =
        (1 - 0.5 * lineMask - 0.1 * (1 - ring)) *
        knotShade *
        (0.94 + 0.1 * fine) *
        (hasSeams ? 0.15 + 0.85 * seamT : 1) *
        (hasJoints ? 0.25 + 0.75 * jointT : 1);

      const baseT = clamp01(
        0.6 + 0.34 * (rowTone[row] - 0.5) + 0.18 * (segmentTone - 0.5) + 0.24 * (figureValue - 0.5) * figure
      );
      colorData[index] = clamp01(mix(dark.r, light.r, baseT) * shade);
      colorData[index + 1] = clamp01(mix(dark.g, light.g, baseT) * shade);
      colorData[index + 2] = clamp01(mix(dark.b, light.b, baseT) * shade);
      colorData[index + 3] = 1;

      // height：细高的木纹脊线（大理石模板正是拿它当灰色纹理的源头）。
      const ridge = Math.pow(ring, 3);
      let boardHeight = 0.3 + 0.6 * ridge + 0.08 * (figureValue - 0.5) + 0.05 * (rowTone[row] - 0.5);
      boardHeight = clamp01(boardHeight);
      if (hasSeams) boardHeight = mix(0.03, boardHeight, seamT);
      if (hasJoints) boardHeight = mix(0.03, boardHeight, jointT);
      heightData[index] = boardHeight;
      heightData[index + 1] = boardHeight;
      heightData[index + 2] = boardHeight;
      heightData[index + 3] = 1;
    }
  }
  return { color: colorTex, height: heightTex };
}

/**
 * 编织：两组条带互相压住。每个交叉格里用「过半周期」的余弦包络描述条带上下起伏，
 * 上方的条带取完整截面（按 `roundness` 决定圆润程度），下方的条带被压到 30% 高度。
 * twill 用 4 格周期的斜纹规则，vertical 交换主导方向。
 */
function kernelWeave(node: GraphNode, _inputs: Inputs, ctx: CookContext): Ports {
  const size = ctx.size;
  const params = node.params;
  const strands = clamp(Math.round(paramNumber(params, "strands", 12)), 2, 64);
  const roundness = clamp01(paramNumber(params, "roundness", 0.6));
  const direction = paramString(params, "direction", "horizontal");
  const seed = Math.round(paramNumber(params, "seed", 0));
  const colorA = parseHex(paramString(params, "colorA", "#c9a06a"));
  const colorB = parseHex(paramString(params, "colorB", "#7a5732"));

  // roundness 越大截面越接近半圆（指数趋近 0.45），越小越尖。
  const exponent = 0.45 + (1 - roundness) * 1.6;

  const colorTex = newTexture(size);
  const heightTex = newTexture(size);
  const colorData = colorTex.data;
  const heightData = heightTex.data;

  for (let y = 0; y < size; y++) {
    const v = (y + 0.5) / size;
    const sy = v * strands;
    const iy = Math.floor(sy);
    const fy = sy - iy;
    const rowMod = modInt(iy, strands);
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size;
      const sx = u * strands;
      const ix = Math.floor(sx);
      const fx = sx - ix;
      const colMod = modInt(ix, strands);
      const index = (y * size + x) * 4;

      const parity = modInt(ix + iy, 4);
      let horizontalTop: boolean;
      if (direction === "twill") horizontalTop = parity < 2;
      else if (direction === "vertical") horizontalTop = parity === 1;
      else horizontalTop = parity === 0;

      const envelopeH = horizontalTop
        ? 0.5 + 0.5 * Math.cos(Math.PI * (fx - 0.5))
        : 0.5 - 0.5 * Math.cos(Math.PI * (fx - 0.5));
      const envelopeV = horizontalTop
        ? 0.5 - 0.5 * Math.cos(Math.PI * (fy - 0.5))
        : 0.5 + 0.5 * Math.cos(Math.PI * (fy - 0.5));

      const profileH = Math.pow(Math.max(0, Math.sin(Math.PI * fy)), exponent);
      const profileV = Math.pow(Math.max(0, Math.sin(Math.PI * fx)), exponent);
      const surfaceH = profileH * (0.3 + 0.7 * envelopeH);
      const surfaceV = profileV * (0.3 + 0.7 * envelopeV);
      const surface = Math.max(surfaceH, surfaceV);
      const height = 0.08 + 0.92 * surface;

      const topH = surfaceH >= surfaceV;
      const strandHash = topH ? hash2(rowMod, 11, seed) : hash2(colMod, 23, seed);
      const strandTone = 0.82 + 0.18 * hash2(topH ? rowMod : colMod, topH ? 31 : 41, seed);
      // 低处（沟槽）压暗，模拟条带之间的接触阴影。
      const shade = (0.58 + 0.42 * Math.pow(clamp01(surface), 0.7)) * strandTone;
      colorData[index] = clamp01(mix(colorA.r, colorB.r, strandHash * 0.85) * shade);
      colorData[index + 1] = clamp01(mix(colorA.g, colorB.g, strandHash * 0.85) * shade);
      colorData[index + 2] = clamp01(mix(colorA.b, colorB.b, strandHash * 0.85) * shade);
      colorData[index + 3] = 1;

      heightData[index] = height;
      heightData[index + 1] = height;
      heightData[index + 2] = height;
      heightData[index + 3] = 1;
    }
  }
  return { color: colorTex, height: heightTex };
}

function kernelChecker(node: GraphNode, _inputs: Inputs, ctx: CookContext): Ports {
  const size = ctx.size;
  const tiles = clamp(Math.round(paramNumber(node.params, "tiles", 8)), 1, 128);
  const black = parseHex(paramString(node.params, "colorA", "#303030"));
  const white = parseHex(paramString(node.params, "colorB", "#d9d9d9"));
  const out = newTexture(size);
  const data = out.data;
  for (let y = 0; y < size; y++) {
    const ay = Math.floor(((y + 0.5) / size) * tiles);
    for (let x = 0; x < size; x++) {
      const ax = Math.floor(((x + 0.5) / size) * tiles);
      const color = ((ax + ay) & 1) === 0 ? black : white;
      const index = (y * size + x) * 4;
      data[index] = color.r;
      data[index + 1] = color.g;
      data[index + 2] = color.b;
      data[index + 3] = 1;
    }
  }
  return { out };
}

/**
 * 形状遮罩：circle / square / star，全部在旋转后的居中坐标里做归一化距离比较，
 * softness 是边界过渡宽度（相对形状尺寸）。
 */
function kernelShape(node: GraphNode, _inputs: Inputs, ctx: CookContext): Ports {
  const size = ctx.size;
  const kind = paramString(node.params, "shape", "circle");
  const radius = 0.5 * paramNumber(node.params, "size", 0.8);
  const softness = clamp(paramNumber(node.params, "softness", 0.06), 0, 0.5);
  const rotation = paramNumber(node.params, "rotation", 0) * DEG;
  const cosR = Math.cos(rotation);
  const sinR = Math.sin(rotation);
  const out = newTexture(size);
  const data = out.data;
  for (let y = 0; y < size; y++) {
    const v = (y + 0.5) / size - 0.5;
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size - 0.5;
      const rx = u * cosR + v * sinR;
      const ry = -u * sinR + v * cosR;
      let normalized: number;
      if (kind === "square") {
        normalized = Math.max(Math.abs(rx), Math.abs(ry)) / Math.max(1e-5, radius);
      } else if (kind === "star") {
        const angle = Math.atan2(ry, rx);
        const spikes = 0.34 + 0.66 * Math.pow(Math.abs(Math.cos(2.5 * (angle - Math.PI * 0.5))), 1.5);
        normalized = Math.sqrt(rx * rx + ry * ry) / Math.max(1e-5, radius * spikes);
      } else {
        normalized = Math.sqrt(rx * rx + ry * ry) / Math.max(1e-5, radius);
      }
      const value = 1 - smoothstep(1 - softness, 1 + softness, normalized);
      const index = (y * size + x) * 4;
      data[index] = value;
      data[index + 1] = value;
      data[index + 2] = value;
      data[index + 3] = 1;
    }
  }
  return { out };
}

/**
 * 可平铺分形 Perlin 噪声。每层倍频用整数格点周期，所以上下左右都无缝；
 * 输出用固定增益（PERLIN_GAIN）拉伸，让 0..1 区间被充分利用。
 */
function kernelPerlin(node: GraphNode, _inputs: Inputs, ctx: CookContext): Ports {
  const size = ctx.size;
  const params = node.params;
  const scale = clamp(Math.round(paramNumber(params, "scale", 8)), 1, 512);
  const octaves = clamp(Math.round(paramNumber(params, "octaves", 4)), 1, 8);
  const persistence = clamp01(paramNumber(params, "persistence", 0.5));
  const lacunarity = clamp(paramNumber(params, "lacunarity", 2), 1.01, 8);
  const seed = Math.round(paramNumber(params, "seed", 0));
  const out = newTexture(size);
  for (let y = 0; y < size; y++) {
    const v = (y + 0.5) / size;
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size;
      const noise = perlinFbm(u, v, scale, octaves, persistence, lacunarity, seed);
      const value = clamp01(0.5 + noise * 2.2);
      writeGray(out, (y * size + x) * 4, value);
    }
  }
  return { out };
}

/** 可平铺白噪声：`scale` 个格子，每格一个随机值（点采样，硬边）。 */
function kernelNoise(node: GraphNode, _inputs: Inputs, ctx: CookContext): Ports {
  const size = ctx.size;
  const scale = clamp(Math.round(paramNumber(node.params, "scale", 64)), 1, 1024);
  const seed = Math.round(paramNumber(node.params, "seed", 0));
  const out = newTexture(size);
  for (let y = 0; y < size; y++) {
    const cellY = modInt(Math.floor(((y + 0.5) / size) * scale), scale);
    for (let x = 0; x < size; x++) {
      const cellX = modInt(Math.floor(((x + 0.5) / size) * scale), scale);
      writeGray(out, (y * size + x) * 4, hash2(cellX, cellY, seed));
    }
  }
  return { out };
}

/**
 * Voronoi F1（到最近胞心的距离）。归一化成「中心亮、边缘暗」的圆丘，
 * 看起来像鹅卵石/细胞——适合直接当 height 或 bump 使用。
 */
function kernelCells1(node: GraphNode, _inputs: Inputs, ctx: CookContext): Ports {
  const size = ctx.size;
  const params = node.params;
  const scale = clamp(Math.round(paramNumber(params, "scale", 8)), 1, 64);
  const jitter = clamp01(paramNumber(params, "jitter", 1));
  const seed = Math.round(paramNumber(params, "seed", 0));
  const out = newTexture(size);
  for (let y = 0; y < size; y++) {
    const v = (y + 0.5) / size;
    const gy = v * scale;
    const by = Math.floor(gy);
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size;
      const gx = u * scale;
      const bx = Math.floor(gx);
      let nearest = 1e9;
      for (let oy = -1; oy <= 1; oy++) {
        const iy = by + oy;
        const my = modInt(iy, scale);
        for (let ox = -1; ox <= 1; ox++) {
          const ix = bx + ox;
          const mx = modInt(ix, scale);
          const cx = ix + 0.5 + (hash2(mx, my, seed) - 0.5) * jitter;
          const cy = iy + 0.5 + (hash2(mx, my, seed + 37) - 0.5) * jitter;
          const dx = gx - cx;
          const dy = gy - cy;
          const distance = dx * dx + dy * dy;
          if (distance < nearest) nearest = distance;
        }
      }
      const d = Math.sqrt(nearest) * 1.35;
      const value = Math.sqrt(clamp01(1 - d * d));
      writeGray(out, (y * size + x) * 4, value);
    }
  }
  return { out };
}

/**
 * Voronoi 边界 F2 - F1：输出黑底上的亮细缝（白色裂纹），用于接缝、熔岩裂缝。
 * `thickness` 是缝宽（单位：格）。F2 - F1 在边界上为 0，并大致以 2 倍距离增长。
 */
function kernelCells2(node: GraphNode, _inputs: Inputs, ctx: CookContext): Ports {
  const size = ctx.size;
  const params = node.params;
  const scale = clamp(Math.round(paramNumber(params, "scale", 8)), 1, 64);
  const thickness = clamp(paramNumber(params, "thickness", 0.06), 0.001, 0.5);
  const jitter = clamp01(paramNumber(params, "jitter", 1));
  const seed = Math.round(paramNumber(params, "seed", 0));
  const out = newTexture(size);
  for (let y = 0; y < size; y++) {
    const v = (y + 0.5) / size;
    const gy = v * scale;
    const by = Math.floor(gy);
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size;
      const gx = u * scale;
      const bx = Math.floor(gx);
      let d1 = 1e9;
      let d2 = 1e9;
      for (let oy = -1; oy <= 1; oy++) {
        const iy = by + oy;
        const my = modInt(iy, scale);
        for (let ox = -1; ox <= 1; ox++) {
          const ix = bx + ox;
          const mx = modInt(ix, scale);
          const cx = ix + 0.5 + (hash2(mx, my, seed) - 0.5) * jitter;
          const cy = iy + 0.5 + (hash2(mx, my, seed + 73) - 0.5) * jitter;
          const dx = gx - cx;
          const dy = gy - cy;
          const distance = Math.sqrt(dx * dx + dy * dy);
          if (distance < d1) {
            d2 = d1;
            d1 = distance;
          } else if (distance < d2) {
            d2 = distance;
          }
        }
      }
      const gap = d2 - d1;
      const value = 1 - smoothstep(0, thickness * 2, gap);
      writeGray(out, (y * size + x) * 4, value);
    }
  }
  return { out };
}

/** 通道级重映射：inLow..inHigh -> gamma -> invert -> outLow..outHigh。允许区间反向。 */
function remapLevel(
  value: number,
  inLow: number,
  inHigh: number,
  invGamma: number,
  outLow: number,
  outHigh: number,
  invert: boolean
): number {
  const span = inHigh - inLow;
  let t = span !== 0 ? (value - inLow) / span : value >= inHigh ? 1 : 0;
  t = clamp01(t);
  if (invGamma !== 1) t = Math.pow(t, invGamma);
  if (invert) t = 1 - t;
  return outLow + t * (outHigh - outLow);
}

function kernelLevels(node: GraphNode, inputs: Inputs, ctx: CookContext): Ports {
  const size = ctx.size;
  const params = node.params;
  const inLow = paramNumber(params, "inLow", 0);
  const inHigh = paramNumber(params, "inHigh", 1);
  const gamma = clamp(paramNumber(params, "gamma", 1), 0.01, 16);
  const outLow = paramNumber(params, "outLow", 0);
  const outHigh = paramNumber(params, "outHigh", 1);
  const invert = paramBool(params, "invert", false);
  const invGamma = 1 / gamma;
  const src = inputTexture(inputs, "in", ctx.gray);
  const out = newTexture(size);
  const srcData = src.data;
  const data = out.data;
  for (let i = 0; i < data.length; i += 4) {
    data[i] = remapLevel(srcData[i], inLow, inHigh, invGamma, outLow, outHigh, invert);
    data[i + 1] = remapLevel(srcData[i + 1], inLow, inHigh, invGamma, outLow, outHigh, invert);
    data[i + 2] = remapLevel(srcData[i + 2], inLow, inHigh, invGamma, outLow, outHigh, invert);
    data[i + 3] = srcData[i + 3];
  }
  return { out };
}

/** 亮度 Sobel 边缘。`strength` 以 512 为基准，乘 size/512 保持分辨率无关。 */
function kernelEdge(node: GraphNode, inputs: Inputs, ctx: CookContext): Ports {
  const size = ctx.size;
  const strength = clamp(paramNumber(node.params, "strength", 2), 0, 8);
  const invert = paramBool(node.params, "invert", false);
  const scale = (strength * ctx.scale) / 4;
  const src = inputTexture(inputs, "in", ctx.gray);
  const out = newTexture(size);
  for (let y = 0; y < size; y++) {
    const yPrev = modInt(y - 1, size) * size * 4;
    const yRow = y * size * 4;
    const yNext = modInt(y + 1, size) * size * 4;
    for (let x = 0; x < size; x++) {
      const xPrev = modInt(x - 1, size) * 4;
      const xNext = modInt(x + 1, size) * 4;
      const srcData = src.data;
      const l00 =
        srcData[yPrev + xPrev] * 0.2126 + srcData[yPrev + xPrev + 1] * 0.7152 + srcData[yPrev + xPrev + 2] * 0.0722;
      const l10 =
        srcData[yPrev + x * 4] * 0.2126 + srcData[yPrev + x * 4 + 1] * 0.7152 + srcData[yPrev + x * 4 + 2] * 0.0722;
      const l20 =
        srcData[yPrev + xNext] * 0.2126 + srcData[yPrev + xNext + 1] * 0.7152 + srcData[yPrev + xNext + 2] * 0.0722;
      const l01 =
        srcData[yRow + xPrev] * 0.2126 + srcData[yRow + xPrev + 1] * 0.7152 + srcData[yRow + xPrev + 2] * 0.0722;
      const l21 =
        srcData[yRow + xNext] * 0.2126 + srcData[yRow + xNext + 1] * 0.7152 + srcData[yRow + xNext + 2] * 0.0722;
      const l02 =
        srcData[yNext + xPrev] * 0.2126 + srcData[yNext + xPrev + 1] * 0.7152 + srcData[yNext + xPrev + 2] * 0.0722;
      const l12 =
        srcData[yNext + x * 4] * 0.2126 + srcData[yNext + x * 4 + 1] * 0.7152 + srcData[yNext + x * 4 + 2] * 0.0722;
      const l22 =
        srcData[yNext + xNext] * 0.2126 + srcData[yNext + xNext + 1] * 0.7152 + srcData[yNext + xNext + 2] * 0.0722;
      const gx = l20 + 2 * l21 + l22 - l00 - 2 * l01 - l02;
      const gy = l02 + 2 * l12 + l22 - l00 - 2 * l10 - l20;
      const magnitude = Math.sqrt(gx * gx + gy * gy) * scale;
      const value = invert ? 1 - clamp01(magnitude) : clamp01(magnitude);
      writeGray(out, (y * size + x) * 4, value);
    }
  }
  return { out };
}

/** HSL 调整：色相旋转、饱和度/明度增减、以 0.5 为中心的对比度。Alpha 透传。 */
function kernelHsl(node: GraphNode, inputs: Inputs, ctx: CookContext): Ports {
  const size = ctx.size;
  const params = node.params;
  const hueShift = paramNumber(params, "hue", 0) / 360;
  const saturation = clamp(paramNumber(params, "saturation", 0), -1, 1);
  const lightness = clamp(paramNumber(params, "lightness", 0), -1, 1);
  const contrast = 1 + clamp(paramNumber(params, "contrast", 0), -1, 1);
  const src = inputTexture(inputs, "in", ctx.gray);
  const out = newTexture(size);
  const srcData = src.data;
  const data = out.data;
  for (let i = 0; i < data.length; i += 4) {
    const r = srcData[i];
    const g = srcData[i + 1];
    const b = srcData[i + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const delta = max - min;
    const l = (max + min) * 0.5;
    let h = 0;
    let s = 0;
    if (delta > 1e-6) {
      s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
      if (max === r) h = (g - b) / delta + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / delta + 2;
      else h = (r - g) / delta + 4;
      h /= 6;
    }
    h = fract(h + hueShift);
    s = clamp01(s + saturation * (saturation >= 0 ? 1 - s : s));
    const light = clamp01(l + lightness * (lightness >= 0 ? 1 - l : l));

    let nr: number;
    let ng: number;
    let nb: number;
    if (s <= 1e-6) {
      nr = light;
      ng = light;
      nb = light;
    } else {
      const q = light < 0.5 ? light * (1 + s) : light + s - light * s;
      const p = 2 * light - q;
      nr = hueToRgb(p, q, h + 1 / 3);
      ng = hueToRgb(p, q, h);
      nb = hueToRgb(p, q, h - 1 / 3);
    }
    data[i] = clamp01((nr - 0.5) * contrast + 0.5);
    data[i + 1] = clamp01((ng - 0.5) * contrast + 0.5);
    data[i + 2] = clamp01((nb - 0.5) * contrast + 0.5);
    data[i + 3] = srcData[i + 3];
  }
  return { out };
}

function hueToRgb(p: number, q: number, t: number): number {
  const value = fract(t);
  if (value < 1 / 6) return p + (q - p) * 6 * value;
  if (value < 1 / 2) return q;
  if (value < 2 / 3) return p + (q - p) * (2 / 3 - value) * 6;
  return p;
}

/** 混合模式：结果 = lerp(bg, mode(fg, bg), mask * opacity)；mask 缺省为白，alpha 输出 1。 */
function kernelBlend(node: GraphNode, inputs: Inputs, ctx: CookContext): Ports {
  const size = ctx.size;
  const params = node.params;
  const mode = paramString(params, "mode", "mix");
  const opacity = clamp01(paramNumber(params, "opacity", 1));
  const invertMask = paramBool(params, "invertMask", false);
  const fg = inputTexture(inputs, "fg", ctx.gray);
  const bg = inputTexture(inputs, "bg", ctx.gray);
  const mask = inputs.mask;
  const out = newTexture(size);
  const data = out.data;
  const fgData = fg.data;
  const bgData = bg.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const index = (y * size + x) * 4;
      let coverage = mask ? lumAt(mask, x, y) : 1;
      if (invertMask) coverage = 1 - coverage;
      coverage = clamp01(coverage * opacity);
      for (let channel = 0; channel < 3; channel++) {
        const f = fgData[index + channel];
        const b = bgData[index + channel];
        let blended: number;
        switch (mode) {
          case "multiply":
            blended = f * b;
            break;
          case "screen":
            blended = 1 - (1 - f) * (1 - b);
            break;
          case "add":
            blended = f + b;
            break;
          case "subtract":
            blended = b - f;
            break;
          case "overlay":
            blended = b < 0.5 ? 2 * b * f : 1 - 2 * (1 - b) * (1 - f);
            break;
          case "difference":
            blended = Math.abs(b - f);
            break;
          case "max":
            blended = Math.max(f, b);
            break;
          case "min":
            blended = Math.min(f, b);
            break;
          default:
            blended = f;
            break;
        }
        data[index + channel] = clamp01(mix(b, clamp01(blended), coverage));
      }
      data[index + 3] = 1;
    }
  }
  return { out };
}

/** 通道提取：亮度 / r / g / b / a，输出灰度 RGB。 */
function kernelExtract(node: GraphNode, inputs: Inputs, ctx: CookContext): Ports {
  const size = ctx.size;
  const channel = paramString(node.params, "channel", "luminance");
  const offset = channel === "r" ? 0 : channel === "g" ? 1 : channel === "b" ? 2 : channel === "a" ? 3 : -1;
  const src = inputTexture(inputs, "in", ctx.gray);
  const srcData = src.data;
  const out = newTexture(size);
  const data = out.data;
  for (let i = 0; i < data.length; i += 4) {
    let value: number;
    if (offset >= 0) value = srcData[i + offset];
    else value = srcData[i] * 0.2126 + srcData[i + 1] * 0.7152 + srcData[i + 2] * 0.0722;
    data[i] = value;
    data[i + 1] = value;
    data[i + 2] = value;
    data[i + 3] = 1;
  }
  return { out };
}

/** 可分离高斯模糊：sigma = 半径的一半，核截断在 3σ，四周环绕。 */
function kernelBlur(node: GraphNode, inputs: Inputs, ctx: CookContext): Ports {
  const size = ctx.size;
  const src = inputTexture(inputs, "in", ctx.gray);
  const radiusPx = clamp(paramNumber(node.params, "radius", 6), 0, 128) * ctx.scale;
  const sigma = radiusPx * 0.5;
  if (sigma < 0.35) return { out: src };
  const taps = Math.min(96, Math.ceil(sigma * 3));
  const weights = new Float32Array(taps * 2 + 1);
  let total = 0;
  const denom = 2 * sigma * sigma;
  for (let offset = -taps; offset <= taps; offset++) {
    const weight = Math.exp(-(offset * offset) / denom);
    weights[offset + taps] = weight;
    total += weight;
  }
  for (let i = 0; i < weights.length; i++) weights[i] /= total;

  const mid = newTexture(size);
  const out = newTexture(size);
  const srcData = src.data;
  const midData = mid.data;
  const outData = out.data;

  for (let y = 0; y < size; y++) {
    const rowBase = y * size;
    for (let x = 0; x < size; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let offset = -taps; offset <= taps; offset++) {
        const weight = weights[offset + taps];
        const index = (rowBase + modInt(x + offset, size)) * 4;
        r += srcData[index] * weight;
        g += srcData[index + 1] * weight;
        b += srcData[index + 2] * weight;
        a += srcData[index + 3] * weight;
      }
      const index = (rowBase + x) * 4;
      midData[index] = r;
      midData[index + 1] = g;
      midData[index + 2] = b;
      midData[index + 3] = a;
    }
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let offset = -taps; offset <= taps; offset++) {
        const weight = weights[offset + taps];
        const index = (modInt(y + offset, size) * size + x) * 4;
        r += midData[index] * weight;
        g += midData[index + 1] * weight;
        b += midData[index + 2] * weight;
        a += midData[index + 3] * weight;
      }
      const index = (y * size + x) * 4;
      outData[index] = r;
      outData[index + 1] = g;
      outData[index + 2] = b;
      outData[index + 3] = a;
    }
  }
  return { out };
}

/** 域扭曲：用 warp 贴图的亮度把输入沿 angle 方向平移 ±intensity/2 像素。 */
function kernelWarp(node: GraphNode, inputs: Inputs, ctx: CookContext): Ports {
  const size = ctx.size;
  const src = inputTexture(inputs, "in", ctx.gray);
  const warpMap = inputs.warp;
  if (!warpMap) return { out: src };
  const intensity = clamp(paramNumber(node.params, "intensity", 16), 0, 256) * ctx.scale;
  const angle = paramNumber(node.params, "angle", 90) * DEG;
  const dx = Math.cos(angle) / size;
  const dy = Math.sin(angle) / size;
  const warpData = warpMap.data;
  const out = newTexture(size);
  const data = out.data;
  for (let y = 0; y < size; y++) {
    const v = (y + 0.5) / size;
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size;
      const index = (y * size + x) * 4;
      const w = warpData[index] * 0.2126 + warpData[index + 1] * 0.7152 + warpData[index + 2] * 0.0722;
      const shift = (w - 0.5) * intensity;
      sampleWrap(src, u + shift * dx, v + shift * dy, SAMPLE);
      data[index] = SAMPLE[0];
      data[index + 1] = SAMPLE[1];
      data[index + 2] = SAMPLE[2];
      data[index + 3] = SAMPLE[3];
    }
  }
  return { out };
}

/**
 * 距离场：先按 threshold 二值化，再用环绕的 chamfer 距离变换（前/后各两遍，
 * 跨接缝也能正确传播），最后按 spread（UV 比例）归一化。
 * mode=outside 统计暗区到亮区的距离，mode=inside 反之；invert 取反相。
 */
function kernelDistance(node: GraphNode, inputs: Inputs, ctx: CookContext): Ports {
  const size = ctx.size;
  const params = node.params;
  const threshold = clamp01(paramNumber(params, "threshold", 0.5));
  const spread = clamp(paramNumber(params, "spread", 0.15), 0.001, 4);
  const inside = paramString(params, "mode", "outside") === "inside";
  const invert = paramBool(params, "invert", false);
  const src = inputTexture(inputs, "in", ctx.gray);

  const count = size * size;
  const distance = new Float32Array(count);
  const target = new Uint8Array(count);
  const INF = 1e9;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const index = y * size + x;
      const bright = lumAt(src, x, y) >= threshold;
      const measured = inside ? bright : !bright;
      target[index] = measured ? 1 : 0;
      distance[index] = measured ? INF : 0;
    }
  }

  const diagonal = Math.SQRT2;
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < size; y++) {
      const rowBase = y * size;
      const upBase = modInt(y - 1, size) * size;
      for (let x = 0; x < size; x++) {
        let value = distance[rowBase + x];
        if (value <= 0) continue;
        const left = rowBase + modInt(x - 1, size);
        const upLeft = upBase + modInt(x - 1, size);
        const up = upBase + x;
        const upRight = upBase + modInt(x + 1, size);
        let candidate = distance[left] + 1;
        if (candidate < value) value = candidate;
        candidate = distance[up] + 1;
        if (candidate < value) value = candidate;
        candidate = distance[upLeft] + diagonal;
        if (candidate < value) value = candidate;
        candidate = distance[upRight] + diagonal;
        if (candidate < value) value = candidate;
        distance[rowBase + x] = value;
      }
    }
    for (let y = size - 1; y >= 0; y--) {
      const rowBase = y * size;
      const downBase = modInt(y + 1, size) * size;
      for (let x = size - 1; x >= 0; x--) {
        let value = distance[rowBase + x];
        if (value <= 0) continue;
        const right = rowBase + modInt(x + 1, size);
        const downRight = downBase + modInt(x + 1, size);
        const down = downBase + x;
        const downLeft = downBase + modInt(x - 1, size);
        let candidate = distance[right] + 1;
        if (candidate < value) value = candidate;
        candidate = distance[down] + 1;
        if (candidate < value) value = candidate;
        candidate = distance[downRight] + diagonal;
        if (candidate < value) value = candidate;
        candidate = distance[downLeft] + diagonal;
        if (candidate < value) value = candidate;
        distance[rowBase + x] = value;
      }
    }
  }

  const norm = 1 / (spread * size);
  const out = newTexture(size);
  for (let index = 0; index < count; index++) {
    let value = target[index] ? clamp01(distance[index] * norm) : 0;
    if (invert) value = 1 - value;
    writeGray(out, index * 4, value);
  }
  return { out };
}

/** 高度 -> 切线空间法线：中心差分，强度以 512 为基准，Y 可翻转。 */
function kernelNormal(node: GraphNode, inputs: Inputs, ctx: CookContext): Ports {
  const size = ctx.size;
  const params = node.params;
  const strength = clamp(paramNumber(params, "strength", 2), 0, 32);
  const invert = paramBool(params, "invert", false);
  const slope = strength * 2 * ctx.scale;
  const src = inputTexture(inputs, "height", ctx.gray);
  const out = newTexture(size);
  const data = out.data;
  for (let y = 0; y < size; y++) {
    const yPrev = modInt(y - 1, size);
    const yNext = modInt(y + 1, size);
    for (let x = 0; x < size; x++) {
      const xPrev = modInt(x - 1, size);
      const xNext = modInt(x + 1, size);
      const dx = (lumAt(src, xNext, y) - lumAt(src, xPrev, y)) * slope;
      let dy = (lumAt(src, x, yNext) - lumAt(src, x, yPrev)) * slope;
      if (invert) dy = -dy;
      const nx = -dx;
      const ny = -dy;
      const length = 1 / Math.sqrt(nx * nx + ny * ny + 1);
      const index = (y * size + x) * 4;
      data[index] = nx * length * 0.5 + 0.5;
      data[index + 1] = ny * length * 0.5 + 0.5;
      data[index + 2] = length * 0.5 + 0.5;
      data[index + 3] = 1;
    }
  }
  return { normal: out };
}

/**
 * 平铺节点：把输入按 repeatX/repeatY 复制，每个小格按哈希随机偏移 ±offset，
 * 可选交替镜像。采样用环绕双线性。
 */
function kernelTiling(node: GraphNode, inputs: Inputs, ctx: CookContext): Ports {
  const size = ctx.size;
  const params = node.params;
  const repeatX = clamp(Math.round(paramNumber(params, "repeatX", 2)), 1, 8);
  const repeatY = clamp(Math.round(paramNumber(params, "repeatY", 2)), 1, 8);
  const offsetX = clamp(paramNumber(params, "offsetX", 0), -1, 1);
  const offsetY = clamp(paramNumber(params, "offsetY", 0), -1, 1);
  const mirror = paramBool(params, "mirror", false);
  const src = inputTexture(inputs, "in", ctx.gray);
  const out = newTexture(size);
  const data = out.data;
  for (let y = 0; y < size; y++) {
    const v = (y + 0.5) / size;
    const ty = Math.floor(v * repeatY);
    const fy = fract(v * repeatY);
    const my = modInt(ty, repeatY);
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size;
      const tx = Math.floor(u * repeatX);
      const fx = fract(u * repeatX);
      const mx = modInt(tx, repeatX);
      const jitterX = offsetX * (hash2(mx, my, 17) * 2 - 1);
      const jitterY = offsetY * (hash2(mx, my, 29) * 2 - 1);
      let su = fract(fx + jitterX);
      let sv = fract(fy + jitterY);
      if (mirror) {
        if ((mx & 1) === 1) su = 1 - su;
        if ((my & 1) === 1) sv = 1 - sv;
      }
      sampleWrap(src, su, sv, SAMPLE);
      const index = (y * size + x) * 4;
      data[index] = SAMPLE[0];
      data[index + 1] = SAMPLE[1];
      data[index + 2] = SAMPLE[2];
      data[index + 3] = SAMPLE[3];
    }
  }
  return { out };
}

/** UV 变换：绕中心缩放、旋转、平移，环绕双线性采样。 */
function kernelTransform(node: GraphNode, inputs: Inputs, ctx: CookContext): Ports {
  const size = ctx.size;
  const params = node.params;
  const scaleValue = clamp(paramNumber(params, "scale", 1), 0.01, 16);
  const rotation = paramNumber(params, "rotation", 0) * DEG;
  const offsetX = paramNumber(params, "offsetX", 0);
  const offsetY = paramNumber(params, "offsetY", 0);
  const cosR = Math.cos(rotation);
  const sinR = Math.sin(rotation);
  const src = inputTexture(inputs, "in", ctx.gray);
  const out = newTexture(size);
  const data = out.data;
  for (let y = 0; y < size; y++) {
    const v = (y + 0.5) / size - 0.5 - offsetY;
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size - 0.5 - offsetX;
      const su = (u * cosR + v * sinR) / scaleValue + 0.5;
      const sv = (-u * sinR + v * cosR) / scaleValue + 0.5;
      sampleWrap(src, su, sv, SAMPLE);
      const index = (y * size + x) * 4;
      data[index] = SAMPLE[0];
      data[index + 1] = SAMPLE[1];
      data[index + 2] = SAMPLE[2];
      data[index + 3] = SAMPLE[3];
    }
  }
  return { out };
}

/** 洪水填充：Voronoi 胞，每个胞用哈希在 colorA→colorB 之间取色，轻微内阴影。 */
function kernelFloodfill(node: GraphNode, _inputs: Inputs, ctx: CookContext): Ports {
  const size = ctx.size;
  const params = node.params;
  const scale = clamp(Math.round(paramNumber(params, "scale", 10)), 1, 64);
  const randomness = clamp01(paramNumber(params, "randomness", 1));
  const seed = Math.round(paramNumber(params, "seed", 0));
  const colorA = parseHex(paramString(params, "colorA", "#5a6b8c"));
  const colorB = parseHex(paramString(params, "colorB", "#c9a06a"));

  const cellCount = scale * scale;
  const offsetX = new Float32Array(cellCount);
  const offsetY = new Float32Array(cellCount);
  const tones = new Float32Array(cellCount);
  for (let my = 0; my < scale; my++) {
    for (let mx = 0; mx < scale; mx++) {
      const cellIndex = my * scale + mx;
      offsetX[cellIndex] = hash2(mx, my, seed) - 0.5;
      offsetY[cellIndex] = hash2(mx, my, seed + 87) - 0.5;
      tones[cellIndex] = hash2(mx, my, seed + 131);
    }
  }

  const out = newTexture(size);
  const data = out.data;
  for (let y = 0; y < size; y++) {
    const v = (y + 0.5) / size;
    const gy = v * scale;
    const by = Math.floor(gy);
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size;
      const gx = u * scale;
      const bx = Math.floor(gx);
      let d1 = 1e9;
      let d2 = 1e9;
      let cellHash = 0;
      for (let oy = -1; oy <= 1; oy++) {
        const iy = by + oy;
        const my = modInt(iy, scale);
        const rowBase = my * scale;
        for (let ox = -1; ox <= 1; ox++) {
          const ix = bx + ox;
          const mx = modInt(ix, scale);
          const cellIndex = rowBase + mx;
          const dx = gx - (ix + 0.5 + offsetX[cellIndex]);
          const dy = gy - (iy + 0.5 + offsetY[cellIndex]);
          const distance = dx * dx + dy * dy;
          if (distance < d1) {
            d2 = d1;
            d1 = distance;
            cellHash = tones[cellIndex];
          } else if (distance < d2) {
            d2 = distance;
          }
        }
      }
      const border = Math.sqrt(d2) - Math.sqrt(d1);
      const tone = clamp01(0.5 + (cellHash - 0.5) * randomness);
      const shade = 0.9 + 0.1 * smoothstep(0, 0.12, border);
      const index = (y * size + x) * 4;
      data[index] = clamp01(mix(colorA.r, colorB.r, tone) * shade);
      data[index + 1] = clamp01(mix(colorA.g, colorB.g, tone) * shade);
      data[index + 2] = clamp01(mix(colorA.b, colorB.b, tone) * shade);
      data[index + 3] = 1;
    }
  }
  return { out };
}

/** 12 个采样方向，AO 用。 */
const AO_DIRS = 12;
const AO_X = new Float32Array(AO_DIRS);
const AO_Y = new Float32Array(AO_DIRS);
for (let i = 0; i < AO_DIRS; i++) {
  const angle = (i / AO_DIRS) * TAU;
  AO_X[i] = Math.cos(angle);
  AO_Y[i] = Math.sin(angle);
}
const AO_RADII = [0.35, 0.68, 1] as const;
const AO_WEIGHTS = [1, 0.7, 0.45] as const;

/**
 * 由高度图烘焙 AO：每个像素向 12 个方向、3 个半径采样邻域高度，
 * 只累计「邻居比中心高」的部分（凹陷处变暗），再按 strength 压暗。
 * 邻域用预计算的整数像素偏移 + 最近邻读取（先抽出亮度缓冲），在 512² 下足够快。
 */
function kernelAo(node: GraphNode, inputs: Inputs, ctx: CookContext): Ports {
  const size = ctx.size;
  const params = node.params;
  const radiusPx = clamp(paramNumber(params, "radius", 18), 1, 256) * ctx.scale;
  const strength = clamp(paramNumber(params, "strength", 1.2), 0, 8);
  const src = inputTexture(inputs, "height", ctx.gray);

  const heights = new Float32Array(size * size);
  const srcData = src.data;
  for (let i = 0, o = 0; i < heights.length; i++, o += 4) {
    heights[i] = srcData[o] * 0.2126 + srcData[o + 1] * 0.7152 + srcData[o + 2] * 0.0722;
  }

  // 每个环每个方向的整数偏移折叠到 [0, size)，逐像素只做一次条件减法即可环绕。
  const ringOffsetsX: Int32Array[] = [];
  const ringOffsetsY: Int32Array[] = [];
  for (let ring = 0; ring < AO_RADII.length; ring++) {
    const step = radiusPx * AO_RADII[ring];
    const offsetsX = new Int32Array(AO_DIRS);
    const offsetsY = new Int32Array(AO_DIRS);
    for (let dir = 0; dir < AO_DIRS; dir++) {
      offsetsX[dir] = modInt(Math.round(AO_X[dir] * step), size);
      offsetsY[dir] = modInt(Math.round(AO_Y[dir] * step), size);
    }
    ringOffsetsX.push(offsetsX);
    ringOffsetsY.push(offsetsY);
  }

  const out = newTexture(size);
  const samples = AO_DIRS * AO_RADII.length;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const center = heights[y * size + x];
      let occlusion = 0;
      for (let ring = 0; ring < AO_RADII.length; ring++) {
        const weight = AO_WEIGHTS[ring];
        const offsetsX = ringOffsetsX[ring];
        const offsetsY = ringOffsetsY[ring];
        for (let dir = 0; dir < AO_DIRS; dir++) {
          let sx = x + offsetsX[dir];
          if (sx >= size) sx -= size;
          let sy = y + offsetsY[dir];
          if (sy >= size) sy -= size;
          const neighbor = heights[sy * size + sx];
          const difference = neighbor - center;
          if (difference > 0) occlusion += difference * weight;
        }
      }
      occlusion /= samples;
      const value = clamp01(1 - strength * occlusion * 1.05);
      writeGray(out, (y * size + x) * 4, value);
    }
  }
  return { out };
}

/** 曲率：高度图的拉普拉斯，0.5 为平坦，噪声/折边处出现亮暗。 */
function kernelCurvature(node: GraphNode, inputs: Inputs, ctx: CookContext): Ports {
  const size = ctx.size;
  const params = node.params;
  const strength = clamp(paramNumber(params, "strength", 2), 0, 32);
  const invert = paramBool(params, "invert", false);
  const scaleFactor = strength * 6 * ctx.scale * ctx.scale;
  const src = inputTexture(inputs, "height", ctx.gray);
  const out = newTexture(size);
  for (let y = 0; y < size; y++) {
    const yPrev = modInt(y - 1, size);
    const yNext = modInt(y + 1, size);
    for (let x = 0; x < size; x++) {
      const xPrev = modInt(x - 1, size);
      const xNext = modInt(x + 1, size);
      const center = lumAt(src, x, y);
      const laplacian =
        lumAt(src, xPrev, y) + lumAt(src, xNext, y) + lumAt(src, x, yPrev) + lumAt(src, x, yNext) - 4 * center;
      let value = clamp01(0.5 - laplacian * scaleFactor);
      if (invert) value = 1 - value;
      writeGray(out, (y * size + x) * 4, value);
    }
  }
  return { out };
}

/** 灰度 -> 三段渐变：A(0) → B(mid) → C(1)，smoothness 混合线性与 smoothstep。 */
function kernelGradientMap(node: GraphNode, inputs: Inputs, ctx: CookContext): Ports {
  const size = ctx.size;
  const params = node.params;
  const colorA = parseHex(paramString(params, "colorA", "#141414"));
  const colorB = parseHex(paramString(params, "colorB", "#8c8c8c"));
  const colorC = parseHex(paramString(params, "colorC", "#f2f2f2"));
  const mid = clamp(paramNumber(params, "mid", 0.5), 0.01, 0.99);
  const smoothness = clamp01(paramNumber(params, "smoothness", 1));
  const src = inputTexture(inputs, "in", ctx.gray);
  const srcData = src.data;
  const out = newTexture(size);
  const data = out.data;
  for (let i = 0; i < data.length; i += 4) {
    const value = srcData[i] * 0.2126 + srcData[i + 1] * 0.7152 + srcData[i + 2] * 0.0722;
    const low = value < mid;
    let local = low ? value / mid : (value - mid) / (1 - mid);
    local = clamp01(local);
    if (smoothness > 0) {
      const eased = local * local * (3 - 2 * local);
      local = mix(local, eased, smoothness);
    }
    const from = low ? colorA : colorB;
    const to = low ? colorB : colorC;
    data[i] = mix(from.r, to.r, local);
    data[i + 1] = mix(from.g, to.g, local);
    data[i + 2] = mix(from.b, to.b, local);
    data[i + 3] = 1;
  }
  return { out };
}

/** Reroute：纯直通，直接返回上游纹理（纹理不可变，可安全共享）。 */
function kernelReroute(_node: GraphNode, inputs: Inputs, ctx: CookContext): Ports {
  return { out: inputs.in ?? ctx.gray };
}

/* ------------------------------------------------------------------ 内核注册表 */

/** comment 没有内核（不参与烘焙）；output 也不产生纹理，由引擎组装成 maps。 */
const KERNELS: Partial<Record<NodeKind, Kernel>> = {
  color: kernelColor,
  gradient: kernelGradient,
  reroute: kernelReroute,
  brick: kernelBrick,
  tiles: kernelTiles,
  wood: kernelWood,
  weave: kernelWeave,
  checker: kernelChecker,
  shape: kernelShape,
  perlin: kernelPerlin,
  noise: kernelNoise,
  cells1: kernelCells1,
  cells2: kernelCells2,
  levels: kernelLevels,
  edge: kernelEdge,
  hsl: kernelHsl,
  blend: kernelBlend,
  extract: kernelExtract,
  blur: kernelBlur,
  warp: kernelWarp,
  distance: kernelDistance,
  normal: kernelNormal,
  tiling: kernelTiling,
  transform: kernelTransform,
  floodfill: kernelFloodfill,
  ao: kernelAo,
  curvature: kernelCurvature,
  gradientMap: kernelGradientMap
};

/* ------------------------------------------------------------------ 图与缓存工具 */

function linkKey(nodeId: string, portId: string): string {
  return `${nodeId}\u0000${portId}`;
}

/** 稳定的参数序列化：键排序、数字规整到 1e-6，避免浮点噪声打穿缓存。 */
function stableParams(params: Record<string, ParamValue>): string {
  const keys = Object.keys(params).sort();
  let text = "";
  for (const key of keys) {
    const value = params[key];
    if (typeof value === "number") text += `${key}:${Math.round(value * 1e6) / 1e6};`;
    else text += `${key}:${String(value)};`;
  }
  return text;
}

/** FNV 双通道文本哈希，16 位十六进制，用于内容寻址。 */
function hashText(text: string): string {
  let first = 0x811c9dc5;
  let second = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    first = Math.imul(first ^ code, 0x01000193);
    second = Math.imul(second ^ code, 0x85ebca6b);
  }
  first = Math.imul(first ^ (first >>> 16), 0x7feb352d);
  second = Math.imul(second ^ (second >>> 15), 0x846ca68b);
  first ^= first >>> 16;
  second ^= second >>> 16;
  return (first >>> 0).toString(16).padStart(8, "0") + (second >>> 0).toString(16).padStart(8, "0");
}

/** 拓扑排序（Kahn）。遇到环时把剩余节点按原顺序补在末尾，输入缺失就走 fallback。 */
function topoOrder(nodes: GraphNode[], links: GraphLink[]): GraphNode[] {
  const byId = new Map<string, GraphNode>();
  for (const node of nodes) byId.set(node.id, node);
  const indegree = new Map<string, number>();
  const outgoing = new Map<string, string[]>();
  for (const node of nodes) indegree.set(node.id, 0);
  for (const link of links) {
    if (!byId.has(link.from) || !byId.has(link.to)) continue;
    indegree.set(link.to, (indegree.get(link.to) ?? 0) + 1);
    const list = outgoing.get(link.from);
    if (list) list.push(link.to);
    else outgoing.set(link.from, [link.to]);
  }
  const queue: string[] = [];
  for (const node of nodes) if ((indegree.get(node.id) ?? 0) === 0) queue.push(node.id);
  const order: GraphNode[] = [];
  let cursor = 0;
  while (cursor < queue.length) {
    const id = queue[cursor++];
    const node = byId.get(id);
    if (node) order.push(node);
    for (const next of outgoing.get(id) ?? []) {
      const remaining = (indegree.get(next) ?? 0) - 1;
      indegree.set(next, remaining);
      if (remaining === 0) queue.push(next);
    }
  }
  if (order.length < nodes.length) {
    const seen = new Set<string>();
    for (const node of order) seen.add(node.id);
    for (const node of nodes) if (!seen.has(node.id)) order.push(node);
  }
  return order;
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return "unknown kernel error";
}

interface CacheEntry {
  ports: Ports;
  bytes: number;
}

/* ------------------------------------------------------------------ 画布 / ImageData 转换 */

function canvasFromImageData(image: ImageData): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext("2d");
  if (context) context.putImageData(image, 0, 0);
  return canvas;
}

function solidCanvas(size: number, r: number, g: number, b: number): HTMLCanvasElement {
  const image = new ImageData(size, size);
  const pixels = image.data;
  const red = clamp01(r) * 255;
  const green = clamp01(g) * 255;
  const blue = clamp01(b) * 255;
  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i] = red;
    pixels[i + 1] = green;
    pixels[i + 2] = blue;
    pixels[i + 3] = 255;
  }
  return canvasFromImageData(image);
}

function channelFallbackRgb(channel: MaterialChannel): Rgb {
  if (channel.type === "color" && typeof channel.fallback === "string") return parseHex(channel.fallback);
  const value = typeof channel.fallback === "number" ? channel.fallback : DEFAULT_GRAY;
  return { r: value, g: value, b: value };
}

function channelFallbackCanvas(channel: MaterialChannel, size: number): HTMLCanvasElement {
  const rgb = channelFallbackRgb(channel);
  return solidCanvas(size, rgb.r, rgb.g, rgb.b);
}

/** 96×96 盒式降采样缩略图。 */
function previewCanvas(texture: Texture): HTMLCanvasElement {
  const target = PREVIEW_SIZE;
  const image = new ImageData(target, target);
  const pixels = image.data;
  const src = texture.data;
  const srcWidth = texture.width;
  const srcHeight = texture.height;
  const xRatio = srcWidth / target;
  const yRatio = srcHeight / target;
  for (let y = 0; y < target; y++) {
    const y0 = Math.floor(y * yRatio);
    const y1 = Math.max(y0 + 1, Math.min(srcHeight, Math.floor((y + 1) * yRatio)));
    for (let x = 0; x < target; x++) {
      const x0 = Math.floor(x * xRatio);
      const x1 = Math.max(x0 + 1, Math.min(srcWidth, Math.floor((x + 1) * xRatio)));
      let r = 0;
      let g = 0;
      let b = 0;
      let count = 0;
      for (let sy = y0; sy < y1; sy++) {
        let index = (sy * srcWidth + x0) * 4;
        for (let sx = x0; sx < x1; sx++) {
          r += src[index];
          g += src[index + 1];
          b += src[index + 2];
          count += 1;
          index += 4;
        }
      }
      const inverse = count > 0 ? 1 / count : 0;
      const offset = (y * target + x) * 4;
      pixels[offset] = r * inverse * 255;
      pixels[offset + 1] = g * inverse * 255;
      pixels[offset + 2] = b * inverse * 255;
      pixels[offset + 3] = 255;
    }
  }
  return canvasFromImageData(image);
}

/* ------------------------------------------------------------------ 引擎 */

interface ScratchTextures {
  gray: Texture;
  white: Texture;
  error: Texture;
}

export class MaterialEngine {
  private cache = new Map<string, CacheEntry>();
  private cacheSize = 0;
  private scratch = new Map<number, ScratchTextures>();

  clearCache(): void {
    this.cache.clear();
    this.cacheSize = 0;
  }

  get cacheBytes(): number {
    return this.cacheSize;
  }

  /** 只读共享纹理（灰、白、错误棋盘），按分辨率缓存，不计入 cacheBytes。 */
  private context(size: number): CookContext {
    let scratch = this.scratch.get(size);
    if (!scratch) {
      scratch = {
        gray: solidTexture(size, DEFAULT_GRAY, DEFAULT_GRAY, DEFAULT_GRAY, 1),
        white: solidTexture(size, 1, 1, 1, 1),
        error: checkerErrorTexture(size)
      };
      this.scratch.set(size, scratch);
    }
    return { size, scale: size / REFERENCE_SIZE, ...scratch };
  }

  cook(graph: MaterialGraph, options: CookOptions = {}): CookResult {
    const started = performance.now();
    const size = clamp(Math.round(options.size ?? REFERENCE_SIZE), MIN_SIZE, MAX_SIZE);
    const useCache = options.useCache !== false;
    const cacheLimit = Math.max(0, Math.round(options.cacheLimitBytes ?? DEFAULT_CACHE_LIMIT));
    const ctx = this.context(size);
    const basecolorChannel = MATERIAL_CHANNELS.find(channel => channel.id === "basecolor");

    const outputs = new Map<string, Record<string, Texture>>();
    const previews = new Map<string, HTMLCanvasElement>();
    const keys = new Map<string, string>();
    const linkMap = new Map<string, GraphLink>();
    for (const link of graph.links) linkMap.set(linkKey(link.to, link.toPort), link);
    const order = topoOrder(graph.nodes, graph.links);

    let cooked = 0;
    let cached = 0;
    let error: string | null = null;

    for (const node of order) {
      const def = NODE_DEFS[node.kind];
      if (!def || node.kind === "comment") {
        outputs.set(node.id, {});
        continue;
      }

      const inputs: Inputs = {};
      for (const port of def.inputs) {
        const link = linkMap.get(linkKey(node.id, port.id));
        if (!link) continue;
        const texture = outputs.get(link.from)?.[link.fromPort];
        if (texture) inputs[port.id] = texture;
      }

      let keyText = `${size}|${node.kind}|${stableParams(node.params)}|`;
      for (const port of def.inputs) {
        const link = linkMap.get(linkKey(node.id, port.id));
        keyText += `${port.id}:${link ? keys.get(link.from) ?? "-" : "-"};`;
      }
      const key = hashText(keyText);

      const hit = useCache ? this.cache.get(key) : undefined;
      let ports: Ports;
      if (hit) {
        cached += 1;
        // 命中即刷新 LRU 顺序。
        this.cache.delete(key);
        this.cache.set(key, hit);
        ports = hit.ports;
      } else {
        ports = {};
        if (node.kind !== "output") {
          let failed = false;
          const kernel = KERNELS[node.kind];
          if (kernel) {
            try {
              ports = kernel(node, inputs, ctx);
            } catch (kernelError) {
              error = error ?? `${node.title} (${node.kind}): ${errorMessage(kernelError)}`;
              ports = {};
              failed = true;
            }
          } else {
            error = error ?? `${node.title} (${node.kind}): no kernel`;
            failed = true;
          }
          for (const output of def.outputs) {
            if (ports[output.id]) continue;
            ports[output.id] = ctx.error;
            if (!failed) error = error ?? `${node.title}: missing output "${output.id}"`;
            failed = true;
          }
          cooked += 1;
          if (useCache && !failed && cacheLimit > 0 && node.kind !== "reroute") {
            this.storeCache(key, ports, cacheLimit);
          }
        }
      }

      outputs.set(node.id, ports);
      keys.set(node.id, key);

      if (def.outputs.length > 0) {
        const portId = def.previewPort ?? def.outputs[0].id;
        previews.set(node.id, previewCanvas(ports[portId] ?? ctx.error));
      } else if (node.kind === "output") {
        // Output 节点本身不产生纹理：缩略图显示 basecolor 输入。
        const link = linkMap.get(linkKey(node.id, "basecolor"));
        const source = link ? outputs.get(link.from)?.[link.fromPort] : undefined;
        if (source) previews.set(node.id, previewCanvas(source));
        else {
          const rgb = basecolorChannel
            ? channelFallbackRgb(basecolorChannel)
            : { r: DEFAULT_GRAY, g: DEFAULT_GRAY, b: DEFAULT_GRAY };
          previews.set(node.id, solidCanvas(PREVIEW_SIZE, rgb.r, rgb.g, rgb.b));
        }
      }
    }

    this.trim(cacheLimit);

    const outputNode = graph.nodes.find(node => node.kind === "output");
    const maps = {} as MaterialMaps;
    for (const channel of MATERIAL_CHANNELS) {
      let texture: Texture | undefined;
      if (outputNode) {
        const link = linkMap.get(linkKey(outputNode.id, channel.id));
        if (link) texture = outputs.get(link.from)?.[link.fromPort];
      }
      maps[channel.id] = texture ? canvasFromTexture(texture) : channelFallbackCanvas(channel, size);
    }

    return {
      size,
      ms: performance.now() - started,
      cooked,
      cached,
      cacheBytes: this.cacheSize,
      error,
      outputs,
      previews,
      maps
    };
  }

  private storeCache(key: string, ports: Ports, limit: number): void {
    let bytes = 0;
    for (const texture of Object.values(ports)) bytes += textureBytes(texture);
    if (bytes <= 0 || bytes > limit) return;
    const existing = this.cache.get(key);
    if (existing) {
      this.cacheSize -= existing.bytes;
      this.cache.delete(key);
    }
    this.cache.set(key, { ports, bytes });
    this.cacheSize += bytes;
  }

  private trim(limit: number): void {
    if (limit <= 0) {
      this.cache.clear();
      this.cacheSize = 0;
      return;
    }
    while (this.cacheSize > limit && this.cache.size > 0) {
      const first = this.cache.keys().next();
      if (first.done) break;
      const entry = this.cache.get(first.value);
      if (entry) this.cacheSize -= entry.bytes;
      this.cache.delete(first.value);
    }
  }
}

/** 洋红 / 黑棋盘，作为内核失败时的占位纹理（8×8 格）。 */
function checkerErrorTexture(size: number): Texture {
  const texture = newTexture(size);
  const data = texture.data;
  const cell = Math.max(1, Math.floor(size / 8));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const index = (y * size + x) * 4;
      const light = ((Math.floor(x / cell) + Math.floor(y / cell)) & 1) === 0;
      data[index] = light ? 1 : 0.05;
      data[index + 1] = light ? 0 : 0;
      data[index + 2] = light ? 1 : 0.05;
      data[index + 3] = 1;
    }
  }
  return texture;
}

/* ------------------------------------------------------------------ 公共转换工具 */

export function textureToImageData(texture: Texture, view: ChannelView = "rgba"): ImageData {
  const image = new ImageData(texture.width, texture.height);
  const pixels = image.data;
  const data = texture.data;
  const count = texture.width * texture.height;
  if (view === "rgba") {
    for (let i = 0; i < count; i++) {
      const index = i * 4;
      pixels[index] = data[index] * 255;
      pixels[index + 1] = data[index + 1] * 255;
      pixels[index + 2] = data[index + 2] * 255;
      pixels[index + 3] = data[index + 3] * 255;
    }
    return image;
  }
  const offset = view === "r" ? 0 : view === "g" ? 1 : view === "b" ? 2 : 3;
  for (let i = 0; i < count; i++) {
    const index = i * 4;
    const value = data[index + offset] * 255;
    pixels[index] = value;
    pixels[index + 1] = value;
    pixels[index + 2] = value;
    pixels[index + 3] = 255;
  }
  return image;
}

function canvasFromTexture(texture: Texture): HTMLCanvasElement {
  return canvasFromImageData(textureToImageData(texture));
}

export function textureToCanvas(texture: Texture, size?: number): HTMLCanvasElement {
  const source = canvasFromTexture(texture);
  if (!size || size === texture.width) return source;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (context) {
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(source, 0, 0, size, size);
  }
  return canvas;
}

export function textureToDataUrl(texture: Texture, size?: number): string {
  return textureToCanvas(texture, size).toDataURL("image/png");
}

export function histogram(texture: Texture): { r: number[]; g: number[]; b: number[]; l: number[] } {
  const bins = 256;
  const red = new Array<number>(bins).fill(0);
  const green = new Array<number>(bins).fill(0);
  const blue = new Array<number>(bins).fill(0);
  const luminance = new Array<number>(bins).fill(0);
  const data = texture.data;
  for (let i = 0; i < data.length; i += 4) {
    const r = clamp(Math.round(data[i] * 255), 0, 255);
    const g = clamp(Math.round(data[i + 1] * 255), 0, 255);
    const b = clamp(Math.round(data[i + 2] * 255), 0, 255);
    const l = clamp(Math.round((data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722) * 255), 0, 255);
    red[r] += 1;
    green[g] += 1;
    blue[b] += 1;
    luminance[l] += 1;
  }
  return {
    r: normalizeBins(red),
    g: normalizeBins(green),
    b: normalizeBins(blue),
    l: normalizeBins(luminance)
  };
}

function normalizeBins(bins: number[]): number[] {
  let max = 0;
  for (const value of bins) if (value > max) max = value;
  if (max <= 0) return bins;
  for (let i = 0; i < bins.length; i++) bins[i] /= max;
  return bins;
}

export function defaultChannelCanvases(size = REFERENCE_SIZE): MaterialMaps {
  const maps = {} as MaterialMaps;
  for (const channel of MATERIAL_CHANNELS) maps[channel.id] = channelFallbackCanvas(channel, size);
  return maps;
}
