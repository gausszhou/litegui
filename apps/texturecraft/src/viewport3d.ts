import { raycast, type MeshPart, type RayHit, type Vec3 } from "./model";

export interface ViewportTexture {
  color: HTMLCanvasElement;
  rough?: HTMLCanvasElement | null;
  metal?: HTMLCanvasElement | null;
  height?: HTMLCanvasElement | null;
  visible: boolean;
}

interface GpuTexture {
  color: WebGLTexture;
  rough: WebGLTexture | null;
  metal: WebGLTexture | null;
  height: WebGLTexture | null;
  visible: boolean;
  revision: number;
}

interface GpuPart {
  part: MeshPart;
  vao: WebGLVertexArrayObject;
  indexCount: number;
  indexType: number;
}

const VS = `#version 300 es
in vec3 aPosition;
in vec3 aNormal;
in vec2 aUV;
uniform mat4 uProjection;
uniform mat4 uView;
out vec3 vWorld;
out vec3 vNormal;
out vec2 vUV;
void main() {
  vec4 world = vec4(aPosition, 1.0);
  vWorld = world.xyz;
  vNormal = aNormal;
  vUV = aUV;
  gl_Position = uProjection * uView * world;
}`;

const FS = `#version 300 es
precision highp float;
in vec3 vWorld;
in vec3 vNormal;
in vec2 vUV;
uniform sampler2D uColor;
uniform sampler2D uRough;
uniform sampler2D uMetal;
uniform sampler2D uHeight;
uniform bool uHasColor;
uniform bool uHasRough;
uniform bool uHasMetal;
uniform bool uHasHeight;
uniform vec3 uTint;
uniform float uMetallic;
uniform float uRoughness;
uniform float uGlass;
uniform vec3 uEmissive;
uniform vec3 uCamera;
uniform float uLightYaw;
uniform float uHighQuality;
out vec4 fragColor;

vec3 envColor(vec3 dir) {
  float y = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 base = mix(vec3(0.018, 0.02, 0.024), vec3(0.21, 0.225, 0.25), smoothstep(0.14, 0.94, y));
  float key = pow(max(dot(dir, normalize(vec3(0.34, 0.82, 0.46))), 0.0), 7.0);
  float rim = pow(max(dot(dir, normalize(vec3(-0.72, 0.1, -0.68))), 0.0), 5.0);
  float horizon = pow(1.0 - abs(dir.y), 7.0) * 0.18;
  return base + vec3(0.85) * key + vec3(0.12, 0.135, 0.16) * rim + vec3(horizon);
}

float ggx(vec3 N, vec3 V, vec3 L, float rough, vec3 F0) {
  vec3 H = normalize(L + V);
  float NdotL = max(dot(N, L), 0.0);
  float NdotH = max(dot(N, H), 0.0);
  float NdotV = max(dot(N, V), 0.001);
  float a = max(rough * rough, 0.015);
  float a2 = a * a;
  float d = a2 / (3.141592 * pow(NdotH * NdotH * (a2 - 1.0) + 1.0, 2.0));
  float k = a * 0.5;
  float g = (NdotL / (NdotL * (1.0 - k) + k)) * (NdotV / (NdotV * (1.0 - k) + k));
  vec3 Hv = H;
  float fresnel = pow(1.0 - max(dot(Hv, V), 0.0), 5.0);
  vec3 F = F0 + (1.0 - F0) * fresnel;
  return d * g * max(dot(F, vec3(0.33)), 0.0) * NdotL / (4.0 * NdotL * NdotV + 0.001);
}

void main() {
  vec3 N = normalize(vNormal);
  if (!gl_FrontFacing) N = -N;

  vec3 albedo = uTint;
  vec4 base = vec4(1.0);
  if (uHasColor) {
    base = texture(uColor, vUV);
    albedo *= base.rgb;
  }
  // textures are authored in sRGB; convert once so lighting keeps its saturation
  albedo = pow(max(albedo, vec3(0.0)), vec3(2.2));
  float rough = clamp(uRoughness, 0.03, 1.0);
  if (uHasRough) {
    vec4 m = texture(uRough, vUV);
    rough = clamp(mix(rough, m.r, m.a), 0.03, 1.0);
  }
  float metal = clamp(uMetallic, 0.0, 1.0);
  if (uHasMetal) {
    vec4 m = texture(uMetal, vUV);
    metal = clamp(mix(metal, m.r, m.a), 0.0, 1.0);
  }

  if (uHasHeight) {
    vec4 hm = texture(uHeight, vUV);
    if (hm.a > 0.02) {
      vec2 stepped = vec2(0.0022, 0.0);
      float hx = texture(uHeight, vUV + stepped).r - texture(uHeight, vUV - stepped).r;
      float hy = texture(uHeight, vUV + vec2(0.0, 0.0022)).r - texture(uHeight, vUV - vec2(0.0, 0.0022)).r;
      vec3 dpdx = dFdx(vWorld);
      vec3 dpdy = dFdy(vWorld);
      vec3 T = normalize(dpdx - N * dot(N, dpdx) + vec3(1e-5));
      vec3 B = normalize(cross(N, T));
      N = normalize(N - (hx * T + hy * B) * hm.a * 2.4);
    }
  }

  vec3 V = normalize(uCamera - vWorld);
  vec3 F0 = mix(vec3(0.04), albedo, metal);
  vec3 diffuse = albedo * (1.0 - metal);
  float NdotV = max(dot(N, V), 0.001);

  float cy = cos(uLightYaw);
  float sy = sin(uLightYaw);
  mat3 lightRot = mat3(cy, 0.0, -sy, 0.0, 1.0, 0.0, sy, 0.0, cy);
  vec3 keyDir = normalize(lightRot * vec3(0.55, 0.75, 0.42));
  vec3 fillDir = normalize(lightRot * vec3(-0.72, 0.22, 0.58));
  vec3 rimDir = normalize(lightRot * vec3(-0.2, 0.3, -0.95));

  vec3 color = vec3(0.0);
  vec3 keyColor = vec3(1.0, 0.93, 0.83) * (uHighQuality > 0.5 ? 2.85 : 2.45);
  vec3 fillColor = vec3(0.53, 0.65, 0.84) * 0.62;
  vec3 rimColor = vec3(0.92, 0.93, 1.0) * 1.05;

  color += diffuse * max(dot(N, keyDir), 0.0) * keyColor * 0.27;
  color += diffuse * max(dot(N, fillDir), 0.0) * fillColor * 0.17;
  color += diffuse * max(dot(N, rimDir), 0.0) * rimColor * 0.11;
  color += albedo * mix(vec3(0.085, 0.093, 0.108), vec3(0.028, 0.031, 0.036), metal) * (0.55 + 0.45 * clamp(N.y, 0.0, 1.0));

  color += ggx(N, V, keyDir, rough, F0) * keyColor * 0.34;
  color += ggx(N, V, fillDir, rough, F0) * fillColor * 0.22;
  color += ggx(N, V, rimDir, rough, F0) * rimColor * 0.26;

  vec3 R = reflect(-V, N);
  vec3 env = envColor(R);
  color += env * F0 * (1.0 - rough * 0.7) * (uHighQuality > 0.5 ? 1.55 : 1.25);

  float fresnel = pow(1.0 - NdotV, 4.0);
  color += F0 * fresnel * (0.35 + (1.0 - rough) * 1.1);

  if (uGlass > 0.5) {
    vec3 Rn = reflect(-V, N);
    float studio = pow(max(dot(Rn, normalize(vec3(-0.55, 0.62, 0.56))), 0.0), 6.0);
    color += vec3(0.46, 0.49, 0.51) * studio * 0.42;
    color += env * fresnel * 0.7;
    color += vec3(0.004, 0.007, 0.009);
  }

  color += uEmissive;
  color *= 1.0;

  // ACES-ish tone map and gamma
  color = (color * (2.51 * color + 0.03)) / (color * (2.43 * color + 0.59) + 0.14);
  color = pow(clamp(color, 0.0, 1.0), vec3(1.0 / 2.2));
  fragColor = vec4(color, 1.0);
}`;

const SHADOW_VS = `#version 300 es
in vec2 aCorner;
uniform mat4 uVP;
uniform vec3 uCenter;
uniform vec2 uSize;
out vec2 vUV;
void main() {
  vUV = aCorner * 0.5 + 0.5;
  vec3 world = uCenter + vec3(aCorner.x * uSize.x, 0.0, aCorner.y * uSize.y);
  gl_Position = uVP * vec4(world, 1.0);
}`;

const SHADOW_FS = `#version 300 es
precision highp float;
in vec2 vUV;
out vec4 fragColor;
void main() {
  vec2 p = vUV * 2.0 - 1.0;
  float d = length(p);
  float a = smoothstep(1.0, 0.05, d);
  fragColor = vec4(0.0, 0.0, 0.0, a * 0.62);
}`;

function identity(): Float32Array {
  return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
}

function perspective(fovY: number, aspect: number, near: number, far: number): Float32Array {
  const f = 1 / Math.tan(fovY / 2);
  const nf = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
}

function lookAt(eye: Vec3, center: Vec3, up: Vec3): Float32Array {
  let zx = eye[0] - center[0];
  let zy = eye[1] - center[1];
  let zz = eye[2] - center[2];
  let len = Math.hypot(zx, zy, zz) || 1;
  zx /= len;
  zy /= len;
  zz /= len;
  let xx = up[1] * zz - up[2] * zy;
  let xy = up[2] * zx - up[0] * zz;
  let xz = up[0] * zy - up[1] * zx;
  len = Math.hypot(xx, xy, xz) || 1;
  xx /= len;
  xy /= len;
  xz /= len;
  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;
  return new Float32Array([
    xx,
    yx,
    zx,
    0,
    xy,
    yy,
    zy,
    0,
    xz,
    yz,
    zz,
    0,
    -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
    -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
    -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
    1
  ]);
}

function multiply(a: Float32Array, b: Float32Array): Float32Array {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      out[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
  }
  return out;
}

function invert(m: Float32Array): Float32Array {
  const inv = new Float32Array(16);
  inv[0] =
    m[5] * m[10] * m[15] -
    m[5] * m[11] * m[14] -
    m[9] * m[6] * m[15] +
    m[9] * m[7] * m[14] +
    m[13] * m[6] * m[11] -
    m[13] * m[7] * m[10];
  inv[4] =
    -m[4] * m[10] * m[15] +
    m[4] * m[11] * m[14] +
    m[8] * m[6] * m[15] -
    m[8] * m[7] * m[14] -
    m[12] * m[6] * m[11] +
    m[12] * m[7] * m[10];
  inv[8] =
    m[4] * m[9] * m[15] -
    m[4] * m[11] * m[13] -
    m[8] * m[5] * m[15] +
    m[8] * m[7] * m[13] +
    m[12] * m[5] * m[11] -
    m[12] * m[7] * m[9];
  inv[12] =
    -m[4] * m[9] * m[14] +
    m[4] * m[10] * m[13] +
    m[8] * m[5] * m[14] -
    m[8] * m[6] * m[13] -
    m[12] * m[5] * m[10] +
    m[12] * m[6] * m[9];
  inv[1] =
    -m[1] * m[10] * m[15] +
    m[1] * m[11] * m[14] +
    m[9] * m[2] * m[15] -
    m[9] * m[3] * m[14] -
    m[13] * m[2] * m[11] +
    m[13] * m[3] * m[10];
  inv[5] =
    m[0] * m[10] * m[15] -
    m[0] * m[11] * m[14] -
    m[8] * m[2] * m[15] +
    m[8] * m[3] * m[14] +
    m[12] * m[2] * m[11] -
    m[12] * m[3] * m[10];
  inv[9] =
    -m[0] * m[9] * m[15] +
    m[0] * m[11] * m[13] +
    m[8] * m[1] * m[15] -
    m[8] * m[3] * m[13] -
    m[12] * m[1] * m[11] +
    m[12] * m[3] * m[9];
  inv[13] =
    m[0] * m[9] * m[14] -
    m[0] * m[10] * m[13] -
    m[8] * m[1] * m[14] +
    m[8] * m[2] * m[13] +
    m[12] * m[1] * m[10] -
    m[12] * m[2] * m[9];
  inv[2] =
    m[1] * m[6] * m[15] -
    m[1] * m[7] * m[14] -
    m[5] * m[2] * m[15] +
    m[5] * m[3] * m[14] +
    m[13] * m[2] * m[7] -
    m[13] * m[3] * m[6];
  inv[6] =
    -m[0] * m[6] * m[15] +
    m[0] * m[7] * m[14] +
    m[4] * m[2] * m[15] -
    m[4] * m[3] * m[14] -
    m[12] * m[2] * m[7] +
    m[12] * m[3] * m[6];
  inv[10] =
    m[0] * m[5] * m[15] -
    m[0] * m[7] * m[13] -
    m[4] * m[1] * m[15] +
    m[4] * m[3] * m[13] +
    m[12] * m[1] * m[7] -
    m[12] * m[3] * m[5];
  inv[14] =
    -m[0] * m[5] * m[14] +
    m[0] * m[6] * m[13] +
    m[4] * m[1] * m[14] -
    m[4] * m[2] * m[13] -
    m[12] * m[1] * m[6] +
    m[12] * m[2] * m[5];
  inv[3] =
    -m[1] * m[6] * m[11] +
    m[1] * m[7] * m[10] +
    m[5] * m[2] * m[11] -
    m[5] * m[3] * m[10] -
    m[9] * m[2] * m[7] +
    m[9] * m[3] * m[6];
  inv[7] =
    m[0] * m[6] * m[11] -
    m[0] * m[7] * m[10] -
    m[4] * m[2] * m[11] +
    m[4] * m[3] * m[10] +
    m[8] * m[2] * m[7] -
    m[8] * m[3] * m[6];
  inv[11] =
    -m[0] * m[5] * m[11] +
    m[0] * m[7] * m[9] +
    m[4] * m[1] * m[11] -
    m[4] * m[3] * m[9] -
    m[8] * m[1] * m[7] +
    m[8] * m[3] * m[5];
  inv[15] =
    m[0] * m[5] * m[10] -
    m[0] * m[6] * m[9] -
    m[4] * m[1] * m[10] +
    m[4] * m[2] * m[9] +
    m[8] * m[1] * m[6] -
    m[8] * m[2] * m[5];
  let det = m[0] * inv[0] + m[1] * inv[4] + m[2] * inv[8] + m[3] * inv[12];
  if (!det) return identity();
  det = 1 / det;
  for (let i = 0; i < 16; i++) inv[i] *= det;
  return inv;
}

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("WebGL shader allocation failed");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) ?? "unknown shader error";
    gl.deleteShader(shader);
    throw new Error(`TextureCraft shader: ${log}`);
  }
  return shader;
}

function link(gl: WebGL2RenderingContext, vs: string, fs: string): WebGLProgram {
  const program = gl.createProgram();
  if (!program) throw new Error("WebGL program allocation failed");
  const vertex = compile(gl, gl.VERTEX_SHADER, vs);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, fs);
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program) ?? "unknown link error";
    gl.deleteProgram(program);
    throw new Error(`TextureCraft shader link: ${log}`);
  }
  return program;
}

export interface ViewportOptions {
  container: HTMLElement;
  parts: MeshPart[];
  bounds: { min: Vec3; max: Vec3; center: Vec3; radius: number };
  onStrokeStart?: (hit: RayHit, event: PointerEvent) => void;
  onStrokeMove?: (hit: RayHit, event: PointerEvent) => void;
  onStrokeEnd?: (event: PointerEvent) => void;
  onHover?: (hit: RayHit | null) => void;
  onCameraChange?: () => void;
}

export class Viewport3D {
  root: HTMLElement;
  canvas: HTMLCanvasElement;
  camera = { yaw: 0.38, pitch: 0.17, distance: 7.6, target: [0, 0.02, 0] as Vec3, fov: (32 * Math.PI) / 180 };
  lastFrameMs = 0;
  quality: "painting" | "render" = "painting";
  lightYaw = 0;
  onStatus?: (text: string) => void;

  private gl: WebGL2RenderingContext;
  private parts: GpuPart[] = [];
  private program: WebGLProgram;
  private shadowProgram: WebGLProgram;
  private uniforms: Record<string, WebGLUniformLocation | null> = {};
  private shadowUniforms: Record<string, WebGLUniformLocation | null> = {};
  private shadowVao: WebGLVertexArrayObject;
  private textures = new Map<string, GpuTexture>();
  private pending = new Map<string, { payload: ViewportTexture; revision: number }>();
  private emptyTexture: WebGLTexture;
  private cursor: HTMLElement;
  private bounds: { min: Vec3; max: Vec3; center: Vec3; radius: number };
  private options: ViewportOptions;
  private dirty = true;
  private raf = 0;
  private pointerMode: "orbit" | "pan" | "paint" | "light" | null = null;
  private lastX = 0;
  private lastY = 0;
  private brushSize = 24;
  private brushVisible = false;
  private hoverHit: RayHit | null = null;
  private resizeObserver: ResizeObserver;
  private frameStamp = 0;

  constructor(options: ViewportOptions) {
    this.options = options;
    this.bounds = options.bounds;
    this.root = document.createElement("div");
    this.root.className = "tc-viewport3d";
    this.canvas = document.createElement("canvas");
    this.canvas.className = "tc-viewport3d__canvas";
    this.canvas.dataset.viewport = "3d";
    this.root.appendChild(this.canvas);

    this.cursor = document.createElement("div");
    this.cursor.className = "tc-brush-cursor";
    this.cursor.hidden = true;
    this.root.appendChild(this.cursor);

    const gui = document.createElement("div");
    gui.className = "tc-viewport-gizmo";
    gui.innerHTML = `
      <svg viewBox="0 0 46 46" aria-hidden="true">
        <path d="M23 23V7" stroke="#79b86a" stroke-width="1.6" />
        <path d="M18 11l5-5 5 5" fill="none" stroke="#79b86a" stroke-width="1.4" />
        <path d="M23 23 37 30" stroke="#c76b5b" stroke-width="1.6" />
        <path d="M23 23 9 30" stroke="#5b86c7" stroke-width="1.6" />
        <circle cx="23" cy="23" r="2" fill="#d7d9dc" />
        <text x="19" y="6" fill="#79b86a">Y</text>
        <text x="39" y="34" fill="#c76b5b">X</text>
        <text x="2" y="34" fill="#5b86c7">Z</text>
      </svg>`;
    this.root.appendChild(gui);

    options.container.appendChild(this.root);
    const gl = this.canvas.getContext("webgl2", {
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: "high-performance"
    });
    if (!gl) throw new Error("WebGL2 is not available in this browser");
    this.gl = gl;
    this.program = link(gl, VS, FS);
    this.shadowProgram = link(gl, SHADOW_VS, SHADOW_FS);
    for (const name of [
      "uProjection",
      "uView",
      "uColor",
      "uRough",
      "uMetal",
      "uHeight",
      "uHasColor",
      "uHasRough",
      "uHasMetal",
      "uHasHeight",
      "uTint",
      "uMetallic",
      "uRoughness",
      "uGlass",
      "uEmissive",
      "uCamera",
      "uLightYaw",
      "uHighQuality"
    ]) {
      this.uniforms[name] = gl.getUniformLocation(this.program, name);
    }
    for (const name of ["uVP", "uCenter", "uSize"]) {
      this.shadowUniforms[name] = gl.getUniformLocation(this.shadowProgram, name);
    }
    this.emptyTexture = this.createSolidTexture([255, 255, 255, 255]);
    this.buildParts();
    this.shadowVao = this.buildShadowQuad();
    this.attachEvents();
    this.resizeObserver = new ResizeObserver(() => {
      this.dirty = true;
    });
    this.resizeObserver.observe(this.root);
    this.frame();
  }

  private buildParts(): void {
    const gl = this.gl;
    for (const part of this.options.parts) {
      const vao = gl.createVertexArray();
      if (!vao) continue;
      gl.bindVertexArray(vao);
      const buffers: Array<[Float32Array, number, number]> = [
        [part.positions, 3, gl.getAttribLocation(this.program, "aPosition")],
        [part.normals, 3, gl.getAttribLocation(this.program, "aNormal")],
        [part.uvs, 2, gl.getAttribLocation(this.program, "aUV")]
      ];
      for (const [data, size, location] of buffers) {
        const buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(location);
        gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0);
      }
      const indexBuffer = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, part.indices, gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      this.parts.push({ part, vao, indexCount: part.indices.length, indexType: gl.UNSIGNED_INT });
    }
  }

  private buildShadowQuad(): WebGLVertexArrayObject {
    const gl = this.gl;
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const location = gl.getAttribLocation(this.shadowProgram, "aCorner");
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    return vao;
  }

  private createSolidTexture(color: [number, number, number, number]): WebGLTexture {
    const gl = this.gl;
    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(color));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
  }

  private uploadCanvas(canvas: HTMLCanvasElement): WebGLTexture {
    const gl = this.gl;
    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);
    return texture;
  }

  setTexture(setId: string, payload: ViewportTexture, revision: number): void {
    this.pending.set(setId, { payload, revision });
    this.dirty = true;
  }

  private syncTextures(): void {
    if (!this.pending.size) return;
    const gl = this.gl;
    for (const [setId, entry] of this.pending) {
      const existing = this.textures.get(setId);
      if (existing && existing.revision === entry.revision) {
        existing.visible = entry.payload.visible;
        continue;
      }
      if (existing) {
        gl.deleteTexture(existing.color);
        if (existing.rough) gl.deleteTexture(existing.rough);
        if (existing.metal) gl.deleteTexture(existing.metal);
        if (existing.height) gl.deleteTexture(existing.height);
      }
      const gpu: GpuTexture = {
        color: this.uploadCanvas(entry.payload.color),
        rough: entry.payload.rough ? this.uploadCanvas(entry.payload.rough) : null,
        metal: entry.payload.metal ? this.uploadCanvas(entry.payload.metal) : null,
        height: entry.payload.height ? this.uploadCanvas(entry.payload.height) : null,
        visible: entry.payload.visible,
        revision: entry.revision
      };
      this.textures.set(setId, gpu);
    }
    this.pending.clear();
  }

  setBrushCursor(sizePx: number, visible: boolean): void {
    this.brushSize = sizePx;
    this.brushVisible = visible;
    this.cursor.hidden = !visible;
    this.updateCursor();
  }

  setQuality(quality: "painting" | "render"): void {
    this.quality = quality;
    this.dirty = true;
  }

  frameView(): void {
    const radius = this.bounds.radius;
    this.camera.distance = (radius / Math.sin(this.camera.fov / 2)) * 1.06;
    this.camera.target = [this.bounds.center[0], this.bounds.center[1] + 0.05, this.bounds.center[2]];
    this.dirty = true;
    this.options.onCameraChange?.();
  }

  orbit(deltaYaw: number, deltaPitch: number): void {
    this.camera.yaw += deltaYaw;
    this.camera.pitch = Math.max(-1.2, Math.min(1.25, this.camera.pitch + deltaPitch));
    this.dirty = true;
    this.options.onCameraChange?.();
  }

  zoom(delta: number): void {
    this.camera.distance = Math.max(3.4, Math.min(16, this.camera.distance * Math.exp(delta)));
    this.dirty = true;
    this.options.onCameraChange?.();
  }

  resetLight(): void {
    this.lightYaw = 0;
    this.dirty = true;
  }

  rendererName(): string {
    const gl = this.gl;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
    if (/swiftshader/i.test(name)) return "ANGLE · SwiftShader";
    const angle = name.match(/ANGLE \(([^,]+),\s*([^,)]+)/);
    if (angle) return angle[2].trim();
    const gpu = name.match(/(NVIDIA|AMD|Intel|Apple|Mali|Adreno)[^,)]*/i);
    return (gpu ? gpu[0] : name).slice(0, 48);
  }

  snapshot(): string {
    this.render();
    return this.canvas.toDataURL("image/png");
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    this.resizeObserver.disconnect();
    const gl = this.gl;
    for (const entry of this.textures.values()) {
      gl.deleteTexture(entry.color);
      if (entry.rough) gl.deleteTexture(entry.rough);
      if (entry.metal) gl.deleteTexture(entry.metal);
      if (entry.height) gl.deleteTexture(entry.height);
    }
    gl.deleteTexture(this.emptyTexture);
    for (const gpu of this.parts) gl.deleteVertexArray(gpu.vao);
    gl.deleteProgram(this.program);
    gl.deleteProgram(this.shadowProgram);
    this.root.remove();
  }

  /* ---------------------------------------------------------------- picks */

  private cameraEye(): Vec3 {
    const { yaw, pitch, distance, target } = this.camera;
    return [
      target[0] + Math.sin(yaw) * Math.cos(pitch) * distance,
      target[1] + Math.sin(pitch) * distance,
      target[2] + Math.cos(yaw) * Math.cos(pitch) * distance
    ];
  }

  private matrices(): { view: Float32Array; projection: Float32Array; eye: Vec3 } {
    const eye = this.cameraEye();
    const view = lookAt(eye, this.camera.target, [0, 1, 0]);
    const aspect = Math.max(1, this.canvas.clientWidth) / Math.max(1, this.canvas.clientHeight);
    const projection = perspective(this.camera.fov, aspect, 0.1, 80);
    return { view, projection, eye };
  }

  pick(clientX: number, clientY: number): RayHit | null {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -(((clientY - rect.top) / rect.height) * 2 - 1);
    const { view, projection, eye } = this.matrices();
    const inverse = invert(multiply(projection, view));
    const near: Vec3 = [ndcX, ndcY, -1];
    const far: Vec3 = [ndcX, ndcY, 1];
    const unproject = (p: Vec3): Vec3 => {
      const x = inverse[0] * p[0] + inverse[4] * p[1] + inverse[8] * p[2] + inverse[12];
      const y = inverse[1] * p[0] + inverse[5] * p[1] + inverse[9] * p[2] + inverse[13];
      const z = inverse[2] * p[0] + inverse[6] * p[1] + inverse[10] * p[2] + inverse[14];
      const w = inverse[3] * p[0] + inverse[7] * p[1] + inverse[11] * p[2] + inverse[15];
      return [x / w, y / w, z / w];
    };
    const a = unproject(near);
    const b = unproject(far);
    let dx = b[0] - a[0];
    let dy = b[1] - a[1];
    let dz = b[2] - a[2];
    const length = Math.hypot(dx, dy, dz) || 1;
    dx /= length;
    dy /= length;
    dz /= length;
    const visible = this.parts
      .filter(gpu => {
        const entry = this.textures.get(gpu.part.setId);
        return !entry || entry.visible;
      })
      .map(gpu => gpu.part);
    const hit = raycast(visible, eye, [dx, dy, dz]);
    return hit;
  }

  /* -------------------------------------------------------------- events */

  private attachEvents(): void {
    const canvas = this.canvas;
    canvas.addEventListener("contextmenu", event => event.preventDefault());
    canvas.addEventListener("pointerdown", event => {
      canvas.setPointerCapture(event.pointerId);
      this.lastX = event.clientX;
      this.lastY = event.clientY;
      const middle = event.button === 1;
      const right = event.button === 2;
      if (middle || (event.button === 0 && event.altKey)) {
        this.pointerMode = event.shiftKey && right ? "light" : middle ? "pan" : "orbit";
        event.preventDefault();
        return;
      }
      if (right) {
        this.pointerMode = event.shiftKey ? "light" : "orbit";
        event.preventDefault();
        return;
      }
      if (event.button !== 0) return;
      if (event.shiftKey && !event.altKey) {
        // Shift + click pans, matching the navigation hints in the status bar.
        this.pointerMode = "pan";
        return;
      }
      const hit = this.pick(event.clientX, event.clientY);
      if (hit) {
        this.pointerMode = "paint";
        this.options.onStrokeStart?.(hit, event);
        this.dirty = true;
      } else {
        this.pointerMode = "orbit";
      }
    });

    canvas.addEventListener("pointermove", event => {
      const hit = this.pick(event.clientX, event.clientY);
      this.hoverHit = hit;
      this.updateCursor(event.clientX, event.clientY);
      if (this.pointerMode === "paint") {
        if (hit) {
          this.options.onStrokeMove?.(hit, event);
          this.dirty = true;
        }
        this.lastX = event.clientX;
        this.lastY = event.clientY;
        return;
      }
      if (this.pointerMode === "orbit" || this.pointerMode === "pan" || this.pointerMode === "light") {
        const dx = event.clientX - this.lastX;
        const dy = event.clientY - this.lastY;
        this.lastX = event.clientX;
        this.lastY = event.clientY;
        if (this.pointerMode === "orbit") {
          this.orbit(-dx * 0.008, -dy * 0.006);
        } else if (this.pointerMode === "pan") {
          const eye = this.cameraEye();
          const forward = [
            this.camera.target[0] - eye[0],
            this.camera.target[1] - eye[1],
            this.camera.target[2] - eye[2]
          ];
          const flen = Math.hypot(forward[0], forward[1], forward[2]) || 1;
          const right = [forward[2] / flen, 0, -forward[0] / flen];
          const scale = this.camera.distance * 0.0016;
          this.camera.target[0] -= right[0] * dx * scale;
          this.camera.target[2] -= right[2] * dx * scale;
          this.camera.target[1] += dy * scale;
          this.dirty = true;
        } else {
          this.lightYaw += dx * 0.006;
          this.dirty = true;
        }
        return;
      }
      this.options.onHover?.(hit);
      if (hit) this.updateCursor(event.clientX, event.clientY);
    });

    const end = (event: PointerEvent) => {
      if (this.pointerMode === "paint") this.options.onStrokeEnd?.(event);
      this.pointerMode = null;
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    };
    canvas.addEventListener("pointerup", end);
    canvas.addEventListener("pointercancel", end);
    canvas.addEventListener("pointerleave", () => {
      this.cursor.hidden = true;
      this.hoverHit = null;
    });
    canvas.addEventListener("pointerenter", () => {
      this.cursor.hidden = !this.brushVisible;
    });
    canvas.addEventListener(
      "wheel",
      event => {
        event.preventDefault();
        this.zoom(event.deltaY * 0.0012);
      },
      { passive: false }
    );
  }

  private updateCursor(clientX?: number, clientY?: number): void {
    if (!this.brushVisible) {
      this.cursor.hidden = true;
      return;
    }
    if (clientX === undefined || clientY === undefined) return;
    const rect = this.root.getBoundingClientRect();
    const size = Math.max(3, this.brushSize);
    this.cursor.hidden = false;
    this.cursor.style.width = `${size}px`;
    this.cursor.style.height = `${size}px`;
    this.cursor.style.transform = `translate(${clientX - rect.left - size / 2}px, ${clientY - rect.top - size / 2}px)`;
    this.cursor.classList.toggle("is-off-surface", !this.hoverHit);
  }

  /* ------------------------------------------------------------- render */

  private frame = (): void => {
    this.raf = requestAnimationFrame(this.frame);
    if (!this.dirty) return;
    this.dirty = false;
    this.render();
  };

  render(): void {
    const gl = this.gl;
    const started = performance.now();
    this.resize();
    this.syncTextures();

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clearDepth(1);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.CULL_FACE);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const { view, projection, eye } = this.matrices();
    const vp = multiply(projection, view);

    // contact shadow
    gl.useProgram(this.shadowProgram);
    gl.uniformMatrix4fv(this.shadowUniforms.uVP!, false, vp);
    gl.uniform3f(
      this.shadowUniforms.uCenter!,
      this.bounds.center[0],
      this.bounds.min[1] - 0.01,
      this.bounds.center[2] + 0.1
    );
    gl.uniform2f(this.shadowUniforms.uSize!, this.bounds.radius * 0.95, this.bounds.radius * 0.7);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(this.shadowVao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);

    gl.useProgram(this.program);
    gl.uniformMatrix4fv(this.uniforms.uProjection!, false, projection);
    gl.uniformMatrix4fv(this.uniforms.uView!, false, view);
    gl.uniform3fv(this.uniforms.uCamera!, eye);
    gl.uniform1f(this.uniforms.uLightYaw!, this.lightYaw);
    gl.uniform1f(this.uniforms.uHighQuality!, this.quality === "render" ? 1 : 0);

    for (const gpu of this.parts) {
      const gpuTexture = this.textures.get(gpu.part.setId);
      if (gpuTexture && !gpuTexture.visible) continue;
      const material = gpu.part.material;
      const hasTexture = Boolean(gpuTexture) && material.textured;
      const hasRough = Boolean(gpuTexture?.rough);
      const hasMetal = Boolean(gpuTexture?.metal);
      const hasHeight = Boolean(gpuTexture?.height);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, hasTexture && gpuTexture ? gpuTexture.color : this.emptyTexture);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, hasRough && gpuTexture?.rough ? gpuTexture.rough : this.emptyTexture);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, hasMetal && gpuTexture?.metal ? gpuTexture.metal : this.emptyTexture);
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, hasHeight && gpuTexture?.height ? gpuTexture.height : this.emptyTexture);
      gl.uniform1i(this.uniforms.uColor!, 0);
      gl.uniform1i(this.uniforms.uRough!, 1);
      gl.uniform1i(this.uniforms.uMetal!, 2);
      gl.uniform1i(this.uniforms.uHeight!, 3);
      gl.uniform1i(this.uniforms.uHasColor!, hasTexture ? 1 : 0);
      gl.uniform1i(this.uniforms.uHasRough!, hasRough ? 1 : 0);
      gl.uniform1i(this.uniforms.uHasMetal!, hasMetal ? 1 : 0);
      gl.uniform1i(this.uniforms.uHasHeight!, hasHeight ? 1 : 0);
      gl.uniform3fv(this.uniforms.uTint!, material.tint);
      gl.uniform1f(this.uniforms.uMetallic!, material.metallic);
      gl.uniform1f(this.uniforms.uRoughness!, material.roughness);
      gl.uniform1f(this.uniforms.uGlass!, material.glass ? 1 : 0);
      gl.uniform3fv(this.uniforms.uEmissive!, material.emissive ?? [0, 0, 0]);
      gl.bindVertexArray(gpu.vao);
      gl.drawElements(gl.TRIANGLES, gpu.indexCount, gpu.indexType, 0);
    }
    gl.bindVertexArray(null);
    this.lastFrameMs = performance.now() - started;
    this.frameStamp++;
  }

  private resize(): void {
    const rect = this.root.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, this.quality === "render" ? 2 : 1.75);
    const width = Math.max(1, Math.round(rect.width * dpr));
    const height = Math.max(1, Math.round(rect.height * dpr));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
      this.canvas.style.width = "100%";
      this.canvas.style.height = "100%";
      this.dirty = true;
    }
  }

  /** Exposed for tests: how many frames have been drawn. */
  get frames(): number {
    return this.frameStamp;
  }
}
