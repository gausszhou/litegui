/**
 * MaterialViewer — self-contained WebGL material preview viewport.
 *
 * The viewer owns a single canvas: it renders the cooked material maps on a
 * rounded cube (or sphere / plane / cylinder) inside a dark studio, supports
 * orbit + zoom, and draws strictly on demand (no permanent animation loop).
 *
 * Layout of this file:
 *   1. Public types and tuning constants
 *   2. Small math helpers (vec3 / mat4)
 *   3. Mesh builders (rounded cube, sphere, plane, cylinder)
 *   4. GLSL sources
 *   5. WebGL renderer (programs, textures, draw)
 *   6. Software renderer (used when WebGL is unavailable)
 *   7. Camera rig
 *   8. MaterialViewer (public API, input handling, sizing)
 */

// ---------------------------------------------------------------------------
// 1. Public types and tuning constants
// ---------------------------------------------------------------------------

export type ViewerShape = "roundedCube" | "sphere" | "plane" | "cylinder";
export type ViewerEnvironment = "studio" | "sunset" | "night" | "neutral";
export type ViewerTonemap = "srgb" | "aces";
export type ViewerShading = "lit" | "unlit" | "normal" | "roughness" | "metallic" | "ao" | "height";

export interface ViewerMaps {
  basecolor: HTMLCanvasElement;
  normal: HTMLCanvasElement;
  roughness: HTMLCanvasElement;
  metallic: HTMLCanvasElement;
  height: HTMLCanvasElement;
  ao: HTMLCanvasElement;
  emissive: HTMLCanvasElement;
}

export interface MaterialViewerOptions {
  canvas: HTMLCanvasElement;
  /** Called after each render with its duration in ms. */
  onRender?: (ms: number) => void;
}

type Vec3 = readonly [number, number, number];

const DEG = Math.PI / 180;

/** Default 3/4 view: slightly above the object, camera yawed -25°, ~30° elevation. */
const DEFAULT_YAW = -25 * DEG;
const DEFAULT_PITCH = 30 * DEG;
/** Look-at height; negative so the object sits a little above the canvas centre. */
const DEFAULT_TARGET_Y = -0.22;
const DEFAULT_DISTANCE = 5.6;

const FOV_Y = 35 * DEG;
const NEAR_PLANE = 0.1;
const FAR_PLANE = 100;

const MIN_DISTANCE = 2.2;
const MAX_DISTANCE = 9;
const MIN_PITCH = 0.02;
const MAX_PITCH = 1.45;
const ORBIT_SENSITIVITY = 0.0085;
const ZOOM_SENSITIVITY = 0.0012;

const MIN_EXPOSURE = 0.2;
const MAX_EXPOSURE = 2;
const MIN_ENVIRONMENT_INTENSITY = 0;
const MAX_ENVIRONMENT_INTENSITY = 2;
const MIN_TILING = 1;
const MAX_TILING = 4;

const MAX_PIXEL_RATIO = 2;

/**
 * Camera distance used by `frame()` for every shape, so each one fills the view
 * with a little breathing room. They are tuned for a reference panel aspect of
 * 1.24 and are widened automatically for narrower panels (see `defaultDistance`).
 */
const SHAPE_DISTANCE: Record<ViewerShape, number> = {
  roundedCube: DEFAULT_DISTANCE,
  sphere: 4.8,
  plane: 3.9,
  cylinder: 5.0
};

/** Panel aspect the shape distances were tuned for. */
const REFERENCE_ASPECT = 1.24;

const DEFAULT_BACKGROUND_TOP: Vec3 = [0x20 / 255, 0x20 / 255, 0x22 / 255];
const DEFAULT_BACKGROUND_BOTTOM: Vec3 = [0x13 / 255, 0x13 / 255, 0x14 / 255];

/** Shading modes are passed to the shader as an integer. */
const SHADING_CODE: Record<ViewerShading, number> = {
  lit: 0,
  unlit: 1,
  normal: 2,
  roughness: 3,
  metallic: 4,
  ao: 5,
  height: 6
};

const TONEMAP_CODE: Record<ViewerTonemap, number> = { srgb: 0, aces: 1 };

interface EnvironmentPreset {
  keyDirection: Vec3;
  keyColor: Vec3;
  keyIntensity: number;
  fillDirection: Vec3;
  fillColor: Vec3;
  fillIntensity: number;
  rimDirection: Vec3;
  rimColor: Vec3;
  rimIntensity: number;
  skyColor: Vec3;
  groundColor: Vec3;
  ambientScale: number;
}

const ENVIRONMENTS: Record<ViewerEnvironment, EnvironmentPreset> = {
  studio: {
    keyDirection: normalize3([-0.42, 0.86, 0.46]),
    keyColor: [1.0, 0.95, 0.88],
    keyIntensity: 2.7,
    fillDirection: normalize3([0.86, 0.34, 0.38]),
    fillColor: [0.6, 0.7, 0.9],
    fillIntensity: 0.6,
    rimDirection: normalize3([0.1, 0.56, -0.86]),
    rimColor: [0.9, 0.86, 0.82],
    rimIntensity: 1.1,
    skyColor: [0.42, 0.46, 0.56],
    groundColor: [0.11, 0.11, 0.125],
    ambientScale: 0.55
  },
  sunset: {
    keyDirection: normalize3([-0.76, 0.34, 0.56]),
    keyColor: [1.0, 0.62, 0.32],
    keyIntensity: 2.5,
    fillDirection: normalize3([0.62, 0.26, -0.48]),
    fillColor: [0.55, 0.35, 0.75],
    fillIntensity: 0.55,
    rimDirection: normalize3([0.26, 0.46, -0.85]),
    rimColor: [1.0, 0.55, 0.3],
    rimIntensity: 1.0,
    skyColor: [0.32, 0.22, 0.34],
    groundColor: [0.12, 0.07, 0.09],
    ambientScale: 0.6
  },
  night: {
    keyDirection: normalize3([-0.28, 0.76, 0.58]),
    keyColor: [0.55, 0.64, 1.0],
    keyIntensity: 1.0,
    fillDirection: normalize3([0.6, 0.2, 0.5]),
    fillColor: [0.2, 0.28, 0.55],
    fillIntensity: 0.45,
    rimDirection: normalize3([0.16, 0.5, -0.85]),
    rimColor: [0.45, 0.6, 1.0],
    rimIntensity: 1.4,
    skyColor: [0.07, 0.1, 0.2],
    groundColor: [0.02, 0.025, 0.045],
    ambientScale: 0.7
  },
  neutral: {
    keyDirection: normalize3([0.16, 0.9, 0.54]),
    keyColor: [1, 1, 1],
    keyIntensity: 2.0,
    fillDirection: normalize3([-0.8, 0.3, 0.42]),
    fillColor: [0.75, 0.78, 0.82],
    fillIntensity: 0.6,
    rimDirection: normalize3([0.1, 0.4, -0.9]),
    rimColor: [0.85, 0.85, 0.88],
    rimIntensity: 0.7,
    skyColor: [0.36, 0.37, 0.39],
    groundColor: [0.15, 0.15, 0.16],
    ambientScale: 0.55
  }
};

interface ShadowSpec {
  y: number;
  radiusX: number;
  radiusZ: number;
  opacity: number;
}

/** Soft contact shadow laid on the studio floor under each shape. */
const SHADOWS: Record<ViewerShape, ShadowSpec> = {
  roundedCube: { y: -1.0, radiusX: 1.3, radiusZ: 1.3, opacity: 0.62 },
  sphere: { y: -1.1, radiusX: 1.12, radiusZ: 1.12, opacity: 0.56 },
  plane: { y: -0.78, radiusX: 1.0, radiusZ: 0.78, opacity: 0.46 },
  cylinder: { y: -1.0, radiusX: 1.0, radiusZ: 1.0, opacity: 0.56 }
};

interface MapConfig {
  uniform: string;
  fallback: Vec3;
}

/**
 * Texture unit order for every material channel. The order is shared by the
 * sampler uniforms, the solid fallback textures and `setMaps()`.
 */
const MAP_CONFIGS: Record<keyof ViewerMaps, MapConfig> = {
  basecolor: { uniform: "uBaseColorMap", fallback: [0.7, 0.7, 0.7] },
  normal: { uniform: "uNormalMap", fallback: [0.5, 0.5, 1.0] },
  roughness: { uniform: "uRoughnessMap", fallback: [0.7, 0.7, 0.7] },
  metallic: { uniform: "uMetallicMap", fallback: [0.0, 0.0, 0.0] },
  height: { uniform: "uHeightMap", fallback: [0.5, 0.5, 0.5] },
  ao: { uniform: "uAOMap", fallback: [1.0, 1.0, 1.0] },
  emissive: { uniform: "uEmissiveMap", fallback: [0.0, 0.0, 0.0] }
};

const MAP_KEYS: readonly (keyof ViewerMaps)[] = [
  "basecolor",
  "normal",
  "roughness",
  "metallic",
  "height",
  "ao",
  "emissive"
];

// ---------------------------------------------------------------------------
// 2. Math helpers
// ---------------------------------------------------------------------------

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

function normalize3(value: Vec3): Vec3 {
  const length = Math.hypot(value[0], value[1], value[2]) || 1;
  return [value[0] / length, value[1] / length, value[2] / length];
}

function cross3(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function dot3(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function mat4Perspective(out: Float32Array, fovY: number, aspect: number, near: number, far: number): void {
  const f = 1 / Math.tan(fovY / 2);
  out.fill(0);
  out[0] = f / Math.max(aspect, 1e-4);
  out[5] = f;
  out[10] = (far + near) / (near - far);
  out[11] = -1;
  out[14] = (2 * far * near) / (near - far);
}

function mat4LookAt(out: Float32Array, eye: Vec3, target: Vec3, up: Vec3): void {
  const zAxis = normalize3([eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]]);
  const xAxis = normalize3(cross3(up, zAxis));
  const yAxis = cross3(zAxis, xAxis);
  out[0] = xAxis[0];
  out[1] = yAxis[0];
  out[2] = zAxis[0];
  out[3] = 0;
  out[4] = xAxis[1];
  out[5] = yAxis[1];
  out[6] = zAxis[1];
  out[7] = 0;
  out[8] = xAxis[2];
  out[9] = yAxis[2];
  out[10] = zAxis[2];
  out[11] = 0;
  out[12] = -dot3(xAxis, eye);
  out[13] = -dot3(yAxis, eye);
  out[14] = -dot3(zAxis, eye);
  out[15] = 1;
}

/** Rotation part of a column-major view matrix, used as normal matrix. */
function mat3FromMat4Rotation(out: Float32Array, matrix: Float32Array): void {
  out[0] = matrix[0];
  out[1] = matrix[1];
  out[2] = matrix[2];
  out[3] = matrix[4];
  out[4] = matrix[5];
  out[5] = matrix[6];
  out[6] = matrix[8];
  out[7] = matrix[9];
  out[8] = matrix[10];
}

/** Transforms a world-space direction with the rotation part of a view matrix. */
function viewDirection(view: Float32Array, direction: Vec3): Vec3 {
  return [
    view[0] * direction[0] + view[4] * direction[1] + view[8] * direction[2],
    view[1] * direction[0] + view[5] * direction[1] + view[9] * direction[2],
    view[2] * direction[0] + view[6] * direction[1] + view[10] * direction[2]
  ];
}

function parseColor(value: string, fallback: Vec3): Vec3 {
  const hex = value.trim().replace(/^#/, "");
  if (hex.length === 3) {
    const r = parseInt(hex[0] + hex[0], 16);
    const g = parseInt(hex[1] + hex[1], 16);
    const b = parseInt(hex[2] + hex[2], 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [r / 255, g / 255, b / 255];
    }
    return fallback;
  }
  if (hex.length === 6) {
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [r / 255, g / 255, b / 255];
    }
  }
  return fallback;
}

function cssColor(value: Vec3): string {
  return `rgb(${Math.round(value[0] * 255)}, ${Math.round(value[1] * 255)}, ${Math.round(value[2] * 255)})`;
}

function isPowerOfTwo(value: number): boolean {
  return value > 0 && (value & (value - 1)) === 0;
}

function solidCanvas(color: Vec3): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 2;
  canvas.height = 2;
  const context = canvas.getContext("2d");
  if (context) {
    context.fillStyle = cssColor(color);
    context.fillRect(0, 0, 2, 2);
  }
  return canvas;
}

// ---------------------------------------------------------------------------
// 3. Mesh builders
// ---------------------------------------------------------------------------

interface MeshData {
  vertices: Float32Array;
  indices: Uint16Array;
}

/** position(3) normal(3) uv(2) tangent(3) bitangent(3) */
const FLOATS_PER_VERTEX = 14;

/**
 * Per-face UV convention used by every mesh in this file: `u` grows to the
 * right, `v` grows *downwards* (0 = top of the image). Canvas textures are
 * uploaded with UNPACK_FLIP_Y_WEBGL disabled, so this keeps cooked maps
 * upright (a brick wall on the cube front face is upright).
 *
 * Because `v` grows downwards, the tangent-space bitangent that points at the
 * "up" of the image is `cross(normal, tangent)`.
 */
function pushVertex(
  out: number[],
  position: Vec3,
  normal: Vec3,
  u: number,
  v: number,
  tangent: Vec3,
  bitangent: Vec3
): void {
  out.push(
    position[0],
    position[1],
    position[2],
    normal[0],
    normal[1],
    normal[2],
    u,
    v,
    tangent[0],
    tangent[1],
    tangent[2],
    bitangent[0],
    bitangent[1],
    bitangent[2]
  );
}

interface FaceDef {
  normal: Vec3;
  /** Horizontal face axis; `u` grows along it. */
  right: Vec3;
}

/** Faces of the cube, each with a right axis such that the texture reads upright. */
const CUBE_FACES: readonly FaceDef[] = [
  { normal: [0, 0, 1], right: [1, 0, 0] },
  { normal: [0, 0, -1], right: [-1, 0, 0] },
  { normal: [1, 0, 0], right: [0, 0, -1] },
  { normal: [-1, 0, 0], right: [0, 0, 1] },
  { normal: [0, 1, 0], right: [1, 0, 0] },
  { normal: [0, -1, 0], right: [1, 0, 0] }
];

/**
 * Rounded box: subdivide every cube face, then inflate the points into a
 * rounded shell of half size `halfSize` and corner radius `radius`:
 *   c = clamp(p, -(h - r), h - r); n = normalize(p - c); pos = c + n * r.
 */
function buildRoundedCubeMesh(subdivisions = 32, halfSize = 1, radius = 0.16): MeshData {
  const inner = halfSize - radius;
  const vertices: number[] = [];
  const indices: number[] = [];
  let vertexCount = 0;

  for (const face of CUBE_FACES) {
    // vAxis points "down" the face (image v grows downwards).
    const down = cross3(face.right, face.normal);
    const gridStart = vertexCount;

    for (let row = 0; row <= subdivisions; row++) {
      const v = row / subdivisions;
      const offsetDown = -halfSize + 2 * halfSize * v;
      for (let column = 0; column <= subdivisions; column++) {
        const u = column / subdivisions;
        const offsetRight = -halfSize + 2 * halfSize * u;
        const px = face.normal[0] * halfSize + face.right[0] * offsetRight + down[0] * offsetDown;
        const py = face.normal[1] * halfSize + face.right[1] * offsetRight + down[1] * offsetDown;
        const pz = face.normal[2] * halfSize + face.right[2] * offsetRight + down[2] * offsetDown;

        const cx = clamp(px, -inner, inner);
        const cy = clamp(py, -inner, inner);
        const cz = clamp(pz, -inner, inner);
        const dx = px - cx;
        const dy = py - cy;
        const dz = pz - cz;
        const length = Math.hypot(dx, dy, dz) || 1;
        const nx = dx / length;
        const ny = dy / length;
        const nz = dz / length;

        const position: Vec3 = [cx + nx * radius, cy + ny * radius, cz + nz * radius];
        const normal: Vec3 = [nx, ny, nz];

        // Gram-Schmidt the face right axis against the rounded normal.
        const projection = dot3(normal, face.right);
        const tangent = normalize3([
          face.right[0] - nx * projection,
          face.right[1] - ny * projection,
          face.right[2] - nz * projection
        ]);
        const bitangent = cross3(normal, tangent);

        pushVertex(vertices, position, normal, u, v, tangent, bitangent);
        vertexCount++;
      }
    }

    for (let row = 0; row < subdivisions; row++) {
      for (let column = 0; column < subdivisions; column++) {
        const a = gridStart + row * (subdivisions + 1) + column;
        const b = a + 1;
        const c = a + subdivisions + 1;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
  }

  return finishMesh(vertices, indices);
}

/** UV sphere; `v` starts at the north pole so cooked maps stay upright. */
function buildSphereMesh(radius = 1.1, segments = 64, rings = 32): MeshData {
  const vertices: number[] = [];
  const indices: number[] = [];

  for (let ring = 0; ring <= rings; ring++) {
    const phi = (Math.PI * ring) / rings;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);
    for (let segment = 0; segment <= segments; segment++) {
      const u = segment / segments;
      // Seam sits at the back so the front of the sphere shows the texture.
      const theta = 1.5 * Math.PI - 2 * Math.PI * u;
      const sinTheta = Math.sin(theta);
      const cosTheta = Math.cos(theta);
      const normal: Vec3 = [sinPhi * cosTheta, cosPhi, sinPhi * sinTheta];
      const position: Vec3 = [normal[0] * radius, normal[1] * radius, normal[2] * radius];
      const tangent: Vec3 = [sinTheta, 0, -cosTheta];
      pushVertex(vertices, position, normal, u, ring / rings, tangent, cross3(normal, tangent));
    }
  }

  for (let ring = 0; ring < rings; ring++) {
    for (let segment = 0; segment < segments; segment++) {
      const a = ring * (segments + 1) + segment;
      const b = a + 1;
      const c = a + segments + 1;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  return finishMesh(vertices, indices);
}

/**
 * Flat display card. It is built in XY and then tilted back / yawed so that in
 * the default view its normal points at the camera.
 */
function buildPlaneMesh(halfWidth = 1.15, halfHeight = 0.82): MeshData {
  const pitch = DEFAULT_PITCH;
  const yaw = DEFAULT_YAW;
  const vertices: number[] = [];
  const indices: number[] = [];

  const rotate = (value: Vec3): Vec3 => {
    // Tilt around X (top leans away from the camera), then yaw around Y.
    const cosPitch = Math.cos(-pitch);
    const sinPitch = Math.sin(-pitch);
    const tiltedX = value[0];
    const tiltedY = value[1] * cosPitch - value[2] * sinPitch;
    const tiltedZ = value[1] * sinPitch + value[2] * cosPitch;
    const cosYaw = Math.cos(yaw);
    const sinYaw = Math.sin(yaw);
    return [tiltedX * cosYaw + tiltedZ * sinYaw, tiltedY, -tiltedX * sinYaw + tiltedZ * cosYaw];
  };

  const normal = rotate([0, 0, 1]);
  const rightAxis = rotate([1, 0, 0]);
  // `v` grows downwards, so the image-up bitangent is cross(normal, right).
  const bitangent = cross3(normal, rightAxis);

  for (let row = 0; row <= 1; row++) {
    const v = row;
    for (let column = 0; column <= 1; column++) {
      const u = column;
      const position = rotate([-halfWidth + 2 * halfWidth * u, halfHeight - 2 * halfHeight * v, 0]);
      pushVertex(vertices, position, normal, u, v, rightAxis, bitangent);
    }
  }

  indices.push(0, 2, 1, 1, 2, 3);
  return finishMesh(vertices, indices);
}

/** Capped cylinder with flat side normals and hard cap edges. */
function buildCylinderMesh(radius = 0.85, halfHeight = 1, radialSegments = 64): MeshData {
  const vertices: number[] = [];
  const indices: number[] = [];
  let vertexCount = 0;

  // Side wall: two rings (top / bottom) so the wall is one quad strip.
  for (let row = 0; row <= 1; row++) {
    const v = row;
    const y = row === 0 ? halfHeight : -halfHeight;
    for (let segment = 0; segment <= radialSegments; segment++) {
      const u = segment / radialSegments;
      const theta = 1.5 * Math.PI - 2 * Math.PI * u;
      const sinTheta = Math.sin(theta);
      const cosTheta = Math.cos(theta);
      const normal: Vec3 = [cosTheta, 0, sinTheta];
      const position: Vec3 = [cosTheta * radius, y, sinTheta * radius];
      const tangent: Vec3 = [sinTheta, 0, -cosTheta];
      pushVertex(vertices, position, normal, u, v, tangent, cross3(normal, tangent));
      vertexCount++;
    }
  }

  for (let segment = 0; segment < radialSegments; segment++) {
    const a = segment;
    const b = a + 1;
    const c = a + radialSegments + 1;
    const d = c + 1;
    indices.push(a, c, b, b, c, d);
  }

  // Caps: triangle fan around a centre vertex, planar UVs.
  for (const side of [1, -1]) {
    const normal: Vec3 = [0, side, 0];
    const tangent: Vec3 = [1, 0, 0];
    const bitangent = cross3(normal, tangent);
    const centreIndex = vertexCount;
    pushVertex(vertices, [0, side * halfHeight, 0], normal, 0.5, 0.5, tangent, bitangent);
    vertexCount++;

    const ringStart = vertexCount;
    for (let segment = 0; segment <= radialSegments; segment++) {
      const theta = (2 * Math.PI * segment) / radialSegments;
      const cosTheta = Math.cos(theta);
      const sinTheta = Math.sin(theta);
      const position: Vec3 = [cosTheta * radius, side * halfHeight, sinTheta * radius];
      const u = 0.5 + cosTheta * 0.5;
      const v = side > 0 ? 0.5 + sinTheta * 0.5 : 0.5 - sinTheta * 0.5;
      pushVertex(vertices, position, normal, u, v, tangent, bitangent);
      vertexCount++;
    }

    for (let segment = 0; segment < radialSegments; segment++) {
      indices.push(centreIndex, ringStart + segment, ringStart + segment + 1);
    }
  }

  return finishMesh(vertices, indices);
}

function finishMesh(vertices: number[], indices: number[]): MeshData {
  if (vertices.length / FLOATS_PER_VERTEX > 65535) {
    throw new Error("MaterialViewer: mesh needs more than 65535 vertices for a Uint16 index buffer");
  }
  return { vertices: new Float32Array(vertices), indices: new Uint16Array(indices) };
}

function buildMesh(shape: ViewerShape): MeshData {
  switch (shape) {
    case "sphere":
      return buildSphereMesh();
    case "plane":
      return buildPlaneMesh();
    case "cylinder":
      return buildCylinderMesh();
    case "roundedCube":
      return buildRoundedCubeMesh();
  }
}

// ---------------------------------------------------------------------------
// 4. GLSL sources (WebGL1 / GLSL ES 1.00)
// ---------------------------------------------------------------------------

const OBJECT_VERTEX_SHADER = `
precision highp float;

attribute vec3 aPosition;
attribute vec3 aNormal;
attribute vec2 aUv;
attribute vec3 aTangent;
attribute vec3 aBitangent;

uniform mat4 uProjection;
uniform mat4 uView;
uniform mat3 uNormalMatrix;
uniform float uRepeat;

varying vec2 vUv;
varying vec3 vViewPosition;
varying vec3 vNormal;
varying vec3 vTangent;
varying vec3 vBitangent;

void main() {
  vec4 viewPosition = uView * vec4(aPosition, 1.0);
  vViewPosition = viewPosition.xyz;
  vNormal = normalize(uNormalMatrix * aNormal);
  vTangent = normalize(uNormalMatrix * aTangent);
  vBitangent = normalize(uNormalMatrix * aBitangent);
  vUv = aUv * uRepeat;
  gl_Position = uProjection * viewPosition;
}
`;

const OBJECT_FRAGMENT_SHADER = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

varying vec2 vUv;
varying vec3 vViewPosition;
varying vec3 vNormal;
varying vec3 vTangent;
varying vec3 vBitangent;

uniform sampler2D uBaseColorMap;
uniform sampler2D uNormalMap;
uniform sampler2D uRoughnessMap;
uniform sampler2D uMetallicMap;
uniform sampler2D uAOMap;
uniform sampler2D uHeightMap;
uniform sampler2D uEmissiveMap;

uniform vec3 uKeyDirection;
uniform vec3 uKeyColor;
uniform vec3 uFillDirection;
uniform vec3 uFillColor;
uniform vec3 uRimDirection;
uniform vec3 uRimColor;
uniform vec3 uSkyColor;
uniform vec3 uGroundColor;

uniform float uAmbientScale;
uniform float uExposure;
uniform float uNormalStrength;
uniform int uTonemap;
uniform int uShading;

const float PI = 3.141592653589793;

vec3 srgbToLinear(vec3 color) {
  return pow(color, vec3(2.2));
}

vec3 acesTonemap(vec3 color) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((color * (a * color + b)) / (color * (c * color + d) + e), 0.0, 1.0);
}

vec3 directLight(
  vec3 normal,
  vec3 viewDirection,
  vec3 lightDirection,
  vec3 lightColor,
  vec3 diffuseColor,
  vec3 f0,
  float roughness
) {
  float nDotL = max(dot(normal, lightDirection), 0.0);
  if (nDotL <= 0.0) {
    return vec3(0.0);
  }
  vec3 halfVector = normalize(lightDirection + viewDirection);
  float nDotV = max(dot(normal, viewDirection), 1e-4);
  float nDotH = max(dot(normal, halfVector), 0.0);
  float vDotH = max(dot(viewDirection, halfVector), 0.0);

  float alpha = max(roughness * roughness, 1e-3);
  float alpha2 = alpha * alpha;
  float denominator = nDotH * nDotH * (alpha2 - 1.0) + 1.0;
  float distribution = alpha2 / (PI * denominator * denominator);

  float k = alpha * 0.5;
  float geometry =
    (nDotL / (nDotL * (1.0 - k) + k)) * (nDotV / (nDotV * (1.0 - k) + k));

  vec3 fresnel = f0 + (vec3(1.0) - f0) * pow(1.0 - vDotH, 5.0);
  vec3 specular = fresnel * (distribution * geometry / (4.0 * nDotL * nDotV + 1e-4));
  vec3 diffuse = diffuseColor / PI;

  return (diffuse + specular) * lightColor * nDotL;
}

void main() {
  vec2 uv = vUv;

  if (uShading == 2) {
    // Tangent-space normal map, displayed as cooked.
    gl_FragColor = vec4(texture2D(uNormalMap, uv).rgb, 1.0);
    return;
  }
  if (uShading == 3) {
    gl_FragColor = vec4(vec3(texture2D(uRoughnessMap, uv).r), 1.0);
    return;
  }
  if (uShading == 4) {
    gl_FragColor = vec4(vec3(texture2D(uMetallicMap, uv).r), 1.0);
    return;
  }
  if (uShading == 5) {
    gl_FragColor = vec4(vec3(texture2D(uAOMap, uv).r), 1.0);
    return;
  }
  if (uShading == 6) {
    gl_FragColor = vec4(vec3(texture2D(uHeightMap, uv).r), 1.0);
    return;
  }

  vec4 baseTexel = texture2D(uBaseColorMap, uv);
  if (uShading == 1) {
    // Unlit: exact albedo, matching the 2D channel preview.
    gl_FragColor = vec4(baseTexel.rgb, 1.0);
    return;
  }

  vec3 baseColor = srgbToLinear(baseTexel.rgb);
  vec3 geometricNormal = normalize(vNormal);
  vec3 tangent = normalize(vTangent - geometricNormal * dot(geometricNormal, vTangent));
  vec3 bitangent = vBitangent;

  vec3 normalSample = texture2D(uNormalMap, uv).rgb * 2.0 - 1.0;
  normalSample.xy *= uNormalStrength;
  vec3 normal = normalize(tangent * normalSample.x + bitangent * normalSample.y + geometricNormal * normalSample.z);

  vec3 view = normalize(-vViewPosition);

  float roughness = clamp(texture2D(uRoughnessMap, uv).r, 0.045, 1.0);
  float metallic = clamp(texture2D(uMetallicMap, uv).r, 0.0, 1.0);
  float occlusion = texture2D(uAOMap, uv).r;

  vec3 diffuseColor = baseColor * (1.0 - metallic);
  vec3 f0 = mix(vec3(0.04), baseColor, metallic);

  vec3 color = vec3(0.0);
  color += directLight(normal, view, uKeyDirection, uKeyColor, diffuseColor, f0, roughness);
  color += directLight(normal, view, uFillDirection, uFillColor, diffuseColor, f0, roughness);
  color += directLight(normal, view, uRimDirection, uRimColor, diffuseColor, f0, roughness);

  // Hemispherical ambient from the environment preset.
  vec3 hemisphere = mix(uGroundColor, uSkyColor, clamp(normal.y * 0.5 + 0.5, 0.0, 1.0));
  vec3 ambient = hemisphere * diffuseColor * occlusion * uAmbientScale;

  // Cheap environment reflection: fresnel * envColor * (1 - roughness)^2.
  float nDotV = max(dot(normal, view), 1e-4);
  vec3 fresnel = f0 + (vec3(1.0) - f0) * pow(1.0 - nDotV, 5.0);
  vec3 reflected = reflect(-view, normal);
  vec3 envColor = mix(uGroundColor, uSkyColor, clamp(reflected.y * 0.5 + 0.5, 0.0, 1.0));
  envColor += uKeyColor * 0.08;
  float gloss = 1.0 - roughness;
  vec3 environment = fresnel * envColor * gloss * gloss * uAmbientScale * (1.0 + metallic * 1.6);

  color += ambient + environment;
  color += srgbToLinear(texture2D(uEmissiveMap, uv).rgb);

  vec3 exposed = color * uExposure;
  if (uTonemap == 1) {
    gl_FragColor = vec4(pow(acesTonemap(exposed), vec3(1.0 / 2.2)), 1.0);
  } else {
    gl_FragColor = vec4(pow(clamp(exposed, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
  }
}
`;

const BACKGROUND_VERTEX_SHADER = `
attribute vec2 aPosition;
varying vec2 vUv;

void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

const BACKGROUND_FRAGMENT_SHADER = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform vec3 uTopColor;
uniform vec3 uBottomColor;
varying vec2 vUv;

void main() {
  gl_FragColor = vec4(mix(uBottomColor, uTopColor, vUv.y), 1.0);
}
`;

const SHADOW_VERTEX_SHADER = `
attribute vec2 aCorner;

uniform mat4 uProjection;
uniform mat4 uView;
uniform vec3 uCenter;
uniform vec2 uSize;

varying vec2 vCorner;

void main() {
  vCorner = aCorner;
  vec3 worldPosition = uCenter + vec3(aCorner.x * uSize.x, 0.0, aCorner.y * uSize.y);
  gl_Position = uProjection * uView * vec4(worldPosition, 1.0);
}
`;

const SHADOW_FRAGMENT_SHADER = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform float uOpacity;
varying vec2 vCorner;

void main() {
  float distanceFromCenter = length(vCorner);
  float falloff = smoothstep(1.0, 0.0, distanceFromCenter);
  gl_FragColor = vec4(0.0, 0.0, 0.0, falloff * falloff * uOpacity);
}
`;

// ---------------------------------------------------------------------------
// 5. WebGL renderer
// ---------------------------------------------------------------------------

interface SceneState {
  shape: ViewerShape;
  yaw: number;
  pitch: number;
  distance: number;
  targetY: number;
  shading: ViewerShading;
  tonemap: ViewerTonemap;
  exposure: number;
  environment: ViewerEnvironment;
  environmentIntensity: number;
  tiling: number;
  backgroundTop: Vec3;
  backgroundBottom: Vec3;
}

interface ObjectUniforms {
  projection: WebGLUniformLocation | null;
  view: WebGLUniformLocation | null;
  normalMatrix: WebGLUniformLocation | null;
  repeat: WebGLUniformLocation | null;
  shading: WebGLUniformLocation | null;
  tonemap: WebGLUniformLocation | null;
  exposure: WebGLUniformLocation | null;
  normalStrength: WebGLUniformLocation | null;
  keyDirection: WebGLUniformLocation | null;
  keyColor: WebGLUniformLocation | null;
  fillDirection: WebGLUniformLocation | null;
  fillColor: WebGLUniformLocation | null;
  rimDirection: WebGLUniformLocation | null;
  rimColor: WebGLUniformLocation | null;
  skyColor: WebGLUniformLocation | null;
  groundColor: WebGLUniformLocation | null;
  ambientScale: WebGLUniformLocation | null;
}

interface ObjectProgram {
  program: WebGLProgram;
  position: number;
  normal: number;
  uv: number;
  tangent: number;
  bitangent: number;
  uniforms: ObjectUniforms;
}

interface BackgroundProgram {
  program: WebGLProgram;
  position: number;
  topColor: WebGLUniformLocation | null;
  bottomColor: WebGLUniformLocation | null;
}

interface ShadowProgram {
  program: WebGLProgram;
  corner: number;
  projection: WebGLUniformLocation | null;
  view: WebGLUniformLocation | null;
  center: WebGLUniformLocation | null;
  size: WebGLUniformLocation | null;
  opacity: WebGLUniformLocation | null;
}

interface GpuMesh {
  vertexBuffer: WebGLBuffer;
  indexBuffer: WebGLBuffer;
  indexCount: number;
}

function compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) {
    throw new Error("MaterialViewer: unable to allocate a shader");
  }
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) || "unknown error";
    gl.deleteShader(shader);
    throw new Error(`MaterialViewer: shader compilation failed: ${log}`);
  }
  return shader;
}

function createProgram(gl: WebGLRenderingContext, vertexSource: string, fragmentSource: string): WebGLProgram {
  const vertexShader = compileShader(gl, gl.VERTEX_SHADER, vertexSource);
  const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vertexShader);
    gl.deleteShader(fragmentShader);
    throw new Error("MaterialViewer: unable to allocate a program");
  }
  gl.attachShader(program, vertexShader);
  gl.attachShader(program, fragmentShader);
  gl.linkProgram(program);
  gl.deleteShader(vertexShader);
  gl.deleteShader(fragmentShader);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program) || "unknown error";
    gl.deleteProgram(program);
    throw new Error(`MaterialViewer: program link failed: ${log}`);
  }
  return program;
}

function createObjectProgram(gl: WebGLRenderingContext): ObjectProgram {
  const program = createProgram(gl, OBJECT_VERTEX_SHADER, OBJECT_FRAGMENT_SHADER);
  const uniforms: ObjectUniforms = {
    projection: gl.getUniformLocation(program, "uProjection"),
    view: gl.getUniformLocation(program, "uView"),
    normalMatrix: gl.getUniformLocation(program, "uNormalMatrix"),
    repeat: gl.getUniformLocation(program, "uRepeat"),
    shading: gl.getUniformLocation(program, "uShading"),
    tonemap: gl.getUniformLocation(program, "uTonemap"),
    exposure: gl.getUniformLocation(program, "uExposure"),
    normalStrength: gl.getUniformLocation(program, "uNormalStrength"),
    keyDirection: gl.getUniformLocation(program, "uKeyDirection"),
    keyColor: gl.getUniformLocation(program, "uKeyColor"),
    fillDirection: gl.getUniformLocation(program, "uFillDirection"),
    fillColor: gl.getUniformLocation(program, "uFillColor"),
    rimDirection: gl.getUniformLocation(program, "uRimDirection"),
    rimColor: gl.getUniformLocation(program, "uRimColor"),
    skyColor: gl.getUniformLocation(program, "uSkyColor"),
    groundColor: gl.getUniformLocation(program, "uGroundColor"),
    ambientScale: gl.getUniformLocation(program, "uAmbientScale")
  };

  gl.useProgram(program);
  for (let index = 0; index < MAP_KEYS.length; index++) {
    const config = MAP_CONFIGS[MAP_KEYS[index]];
    gl.uniform1i(gl.getUniformLocation(program, config.uniform), index);
  }

  return {
    program,
    position: gl.getAttribLocation(program, "aPosition"),
    normal: gl.getAttribLocation(program, "aNormal"),
    uv: gl.getAttribLocation(program, "aUv"),
    tangent: gl.getAttribLocation(program, "aTangent"),
    bitangent: gl.getAttribLocation(program, "aBitangent"),
    uniforms
  };
}

function createBackgroundProgram(gl: WebGLRenderingContext): BackgroundProgram {
  const program = createProgram(gl, BACKGROUND_VERTEX_SHADER, BACKGROUND_FRAGMENT_SHADER);
  return {
    program,
    position: gl.getAttribLocation(program, "aPosition"),
    topColor: gl.getUniformLocation(program, "uTopColor"),
    bottomColor: gl.getUniformLocation(program, "uBottomColor")
  };
}

function createShadowProgram(gl: WebGLRenderingContext): ShadowProgram {
  const program = createProgram(gl, SHADOW_VERTEX_SHADER, SHADOW_FRAGMENT_SHADER);
  return {
    program,
    corner: gl.getAttribLocation(program, "aCorner"),
    projection: gl.getUniformLocation(program, "uProjection"),
    view: gl.getUniformLocation(program, "uView"),
    center: gl.getUniformLocation(program, "uCenter"),
    size: gl.getUniformLocation(program, "uSize"),
    opacity: gl.getUniformLocation(program, "uOpacity")
  };
}

class SceneRenderer {
  private readonly gl: WebGLRenderingContext;
  private readonly canvas: HTMLCanvasElement;
  private readonly objectProgram: ObjectProgram;
  private readonly backgroundProgram: BackgroundProgram;
  private readonly shadowProgram: ShadowProgram;
  private readonly quadBuffer: WebGLBuffer;
  private readonly fallbacks: Record<keyof ViewerMaps, HTMLCanvasElement>;
  private readonly textures: Record<keyof ViewerMaps, WebGLTexture>;
  private readonly meshes = new Map<ViewerShape, GpuMesh>();

  private readonly viewMatrix = new Float32Array(16);
  private readonly projectionMatrix = new Float32Array(16);
  private readonly normalMatrix = new Float32Array(9);

  constructor(canvas: HTMLCanvasElement, gl: WebGLRenderingContext) {
    this.canvas = canvas;
    this.gl = gl;

    this.objectProgram = createObjectProgram(gl);
    this.backgroundProgram = createBackgroundProgram(gl);
    this.shadowProgram = createShadowProgram(gl);

    const quadBuffer = gl.createBuffer();
    if (!quadBuffer) {
      throw new Error("MaterialViewer: unable to allocate the quad buffer");
    }
    this.quadBuffer = quadBuffer;
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    this.fallbacks = {
      basecolor: solidCanvas(MAP_CONFIGS.basecolor.fallback),
      normal: solidCanvas(MAP_CONFIGS.normal.fallback),
      roughness: solidCanvas(MAP_CONFIGS.roughness.fallback),
      metallic: solidCanvas(MAP_CONFIGS.metallic.fallback),
      height: solidCanvas(MAP_CONFIGS.height.fallback),
      ao: solidCanvas(MAP_CONFIGS.ao.fallback),
      emissive: solidCanvas(MAP_CONFIGS.emissive.fallback)
    };

    this.textures = {
      basecolor: this.createTexture(this.fallbacks.basecolor),
      normal: this.createTexture(this.fallbacks.normal),
      roughness: this.createTexture(this.fallbacks.roughness),
      metallic: this.createTexture(this.fallbacks.metallic),
      height: this.createTexture(this.fallbacks.height),
      ao: this.createTexture(this.fallbacks.ao),
      emissive: this.createTexture(this.fallbacks.emissive)
    };

    gl.disable(gl.CULL_FACE);
    gl.depthFunc(gl.LEQUAL);
  }

  setMaps(maps: ViewerMaps | null): void {
    for (const key of MAP_KEYS) {
      const canvas = maps ? maps[key] : null;
      const source = canvas && canvas.width > 0 && canvas.height > 0 ? canvas : this.fallbacks[key];
      this.uploadTexture(this.textures[key], source);
    }
  }

  draw(state: SceneState): void {
    const gl = this.gl;
    const width = Math.max(1, this.canvas.width);
    const height = Math.max(1, this.canvas.height);
    gl.viewport(0, 0, width, height);

    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    // The depth buffer is only cleared while depth writes are enabled.
    gl.depthMask(true);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.depthMask(false);

    this.drawBackground(state);
    this.computeCamera(state, width / height);
    this.drawShadow(state);
    this.drawObject(state);
  }

  dispose(): void {
    const gl = this.gl;
    for (const key of MAP_KEYS) {
      gl.deleteTexture(this.textures[key]);
    }
    for (const mesh of this.meshes.values()) {
      gl.deleteBuffer(mesh.vertexBuffer);
      gl.deleteBuffer(mesh.indexBuffer);
    }
    this.meshes.clear();
    gl.deleteBuffer(this.quadBuffer);
    gl.deleteProgram(this.objectProgram.program);
    gl.deleteProgram(this.backgroundProgram.program);
    gl.deleteProgram(this.shadowProgram.program);
  }

  private computeCamera(state: SceneState, aspect: number): void {
    const cosPitch = Math.cos(state.pitch);
    const eye: Vec3 = [
      Math.sin(state.yaw) * cosPitch * state.distance,
      state.targetY + Math.sin(state.pitch) * state.distance,
      Math.cos(state.yaw) * cosPitch * state.distance
    ];
    mat4LookAt(this.viewMatrix, eye, [0, state.targetY, 0], [0, 1, 0]);
    mat4Perspective(this.projectionMatrix, FOV_Y, aspect, NEAR_PLANE, FAR_PLANE);
    mat3FromMat4Rotation(this.normalMatrix, this.viewMatrix);
  }

  private drawBackground(state: SceneState): void {
    const gl = this.gl;
    const program = this.backgroundProgram;
    gl.useProgram(program.program);
    gl.uniform3f(program.topColor, state.backgroundTop[0], state.backgroundTop[1], state.backgroundTop[2]);
    gl.uniform3f(program.bottomColor, state.backgroundBottom[0], state.backgroundBottom[1], state.backgroundBottom[2]);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuffer);
    if (program.position >= 0) {
      gl.enableVertexAttribArray(program.position);
      gl.vertexAttribPointer(program.position, 2, gl.FLOAT, false, 0, 0);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  private drawShadow(state: SceneState): void {
    const gl = this.gl;
    const program = this.shadowProgram;
    const shadow = SHADOWS[state.shape];

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);

    gl.useProgram(program.program);
    gl.uniformMatrix4fv(program.projection, false, this.projectionMatrix);
    gl.uniformMatrix4fv(program.view, false, this.viewMatrix);
    gl.uniform3f(program.center, 0, shadow.y, 0);
    gl.uniform2f(program.size, shadow.radiusX, shadow.radiusZ);
    gl.uniform1f(program.opacity, shadow.opacity);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuffer);
    if (program.corner >= 0) {
      gl.enableVertexAttribArray(program.corner);
      gl.vertexAttribPointer(program.corner, 2, gl.FLOAT, false, 0, 0);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.disable(gl.BLEND);
  }

  private drawObject(state: SceneState): void {
    const gl = this.gl;
    const program = this.objectProgram;
    const uniforms = program.uniforms;
    const environment = ENVIRONMENTS[state.environment];
    const intensity = state.environmentIntensity;

    const key = viewDirection(this.viewMatrix, environment.keyDirection);
    const fill = viewDirection(this.viewMatrix, environment.fillDirection);
    const rim = viewDirection(this.viewMatrix, environment.rimDirection);
    const keyScale = environment.keyIntensity * intensity;
    const fillScale = environment.fillIntensity * intensity;
    const rimScale = environment.rimIntensity * intensity;

    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.useProgram(program.program);

    gl.uniformMatrix4fv(uniforms.projection, false, this.projectionMatrix);
    gl.uniformMatrix4fv(uniforms.view, false, this.viewMatrix);
    gl.uniformMatrix3fv(uniforms.normalMatrix, false, this.normalMatrix);
    gl.uniform1f(uniforms.repeat, state.tiling);
    gl.uniform1i(uniforms.shading, SHADING_CODE[state.shading]);
    gl.uniform1i(uniforms.tonemap, TONEMAP_CODE[state.tonemap]);
    gl.uniform1f(uniforms.exposure, state.exposure);
    gl.uniform1f(uniforms.normalStrength, 1);

    gl.uniform3f(uniforms.keyDirection, key[0], key[1], key[2]);
    gl.uniform3f(
      uniforms.keyColor,
      environment.keyColor[0] * keyScale,
      environment.keyColor[1] * keyScale,
      environment.keyColor[2] * keyScale
    );
    gl.uniform3f(uniforms.fillDirection, fill[0], fill[1], fill[2]);
    gl.uniform3f(
      uniforms.fillColor,
      environment.fillColor[0] * fillScale,
      environment.fillColor[1] * fillScale,
      environment.fillColor[2] * fillScale
    );
    gl.uniform3f(uniforms.rimDirection, rim[0], rim[1], rim[2]);
    gl.uniform3f(
      uniforms.rimColor,
      environment.rimColor[0] * rimScale,
      environment.rimColor[1] * rimScale,
      environment.rimColor[2] * rimScale
    );
    gl.uniform3f(uniforms.skyColor, environment.skyColor[0], environment.skyColor[1], environment.skyColor[2]);
    gl.uniform3f(
      uniforms.groundColor,
      environment.groundColor[0],
      environment.groundColor[1],
      environment.groundColor[2]
    );
    gl.uniform1f(uniforms.ambientScale, environment.ambientScale * intensity);

    for (let index = 0; index < MAP_KEYS.length; index++) {
      gl.activeTexture(gl.TEXTURE0 + index);
      gl.bindTexture(gl.TEXTURE_2D, this.textures[MAP_KEYS[index]]);
    }

    const mesh = this.ensureMesh(state.shape);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vertexBuffer);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.indexBuffer);

    const stride = FLOATS_PER_VERTEX * 4;
    this.bindAttribute(program.position, 3, stride, 0);
    this.bindAttribute(program.normal, 3, stride, 3 * 4);
    this.bindAttribute(program.uv, 2, stride, 6 * 4);
    this.bindAttribute(program.tangent, 3, stride, 8 * 4);
    this.bindAttribute(program.bitangent, 3, stride, 11 * 4);

    gl.drawElements(gl.TRIANGLES, mesh.indexCount, gl.UNSIGNED_SHORT, 0);
  }

  private bindAttribute(location: number, size: number, stride: number, offset: number): void {
    if (location < 0) {
      return;
    }
    const gl = this.gl;
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride, offset);
  }

  private ensureMesh(shape: ViewerShape): GpuMesh {
    const cached = this.meshes.get(shape);
    if (cached) {
      return cached;
    }
    const gl = this.gl;
    const data = buildMesh(shape);
    const vertexBuffer = gl.createBuffer();
    const indexBuffer = gl.createBuffer();
    if (!vertexBuffer || !indexBuffer) {
      throw new Error("MaterialViewer: unable to allocate mesh buffers");
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, data.vertices, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data.indices, gl.STATIC_DRAW);
    const mesh: GpuMesh = { vertexBuffer, indexBuffer, indexCount: data.indices.length };
    this.meshes.set(shape, mesh);
    return mesh;
  }

  private createTexture(canvas: HTMLCanvasElement): WebGLTexture {
    const gl = this.gl;
    const texture = gl.createTexture();
    if (!texture) {
      throw new Error("MaterialViewer: unable to allocate a texture");
    }
    this.uploadTexture(texture, canvas);
    return texture;
  }

  /**
   * Uploads a cooked canvas. Canvas rows are uploaded top-first
   * (UNPACK_FLIP_Y_WEBGL disabled) and the meshes use top-down UVs, which keeps
   * brick walls and other directional patterns upright.
   */
  private uploadTexture(texture: WebGLTexture, canvas: HTMLCanvasElement): void {
    const gl = this.gl;
    const width = canvas.width;
    const height = canvas.height;
    if (width < 1 || height < 1) {
      return;
    }
    const tiles = isPowerOfTwo(width) && isPowerOfTwo(height);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    // WebGL1 only accepts REPEAT + mipmaps for power-of-two textures.
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, tiles ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, tiles ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (tiles) {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    } else {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    }
  }
}

// ---------------------------------------------------------------------------
// 6. Software renderer (fallback when WebGL is unavailable)
// ---------------------------------------------------------------------------

interface SoftwareState {
  cssWidth: number;
  cssHeight: number;
  maps: ViewerMaps | null;
  backgroundTop: Vec3;
  backgroundBottom: Vec3;
}

class SoftwareRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly context: CanvasRenderingContext2D | null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.context = canvas.getContext("2d");
  }

  draw(state: SoftwareState): void {
    const context = this.context;
    if (!context) {
      return;
    }
    const width = this.canvas.width;
    const height = this.canvas.height;
    if (width < 2 || height < 2) {
      return;
    }

    // Draw in CSS pixels so the fallback note stays legible on HiDPI screens.
    const viewWidth = state.cssWidth > 0 ? state.cssWidth : width;
    const viewHeight = state.cssHeight > 0 ? state.cssHeight : height;
    const scale = width / viewWidth;

    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, width, height);
    context.setTransform(scale, 0, 0, scale, 0, 0);

    const gradient = context.createLinearGradient(0, 0, 0, viewHeight);
    gradient.addColorStop(0, cssColor(state.backgroundTop));
    gradient.addColorStop(1, cssColor(state.backgroundBottom));
    context.fillStyle = gradient;
    context.fillRect(0, 0, viewWidth, viewHeight);

    const centreX = viewWidth / 2;
    const centreY = viewHeight * 0.47;
    const radius = Math.min(viewWidth, viewHeight) * 0.3;

    // Contact shadow.
    context.save();
    context.translate(centreX, centreY + radius * 1.02);
    context.scale(1, 0.3);
    const shadow = context.createRadialGradient(0, 0, 0, 0, 0, radius);
    shadow.addColorStop(0, "rgba(0, 0, 0, 0.5)");
    shadow.addColorStop(1, "rgba(0, 0, 0, 0)");
    context.fillStyle = shadow;
    context.beginPath();
    context.arc(0, 0, radius, 0, Math.PI * 2);
    context.fill();
    context.restore();

    // Sphere filled with the base color map, then shaded.
    context.save();
    context.beginPath();
    context.arc(centreX, centreY, radius, 0, Math.PI * 2);
    context.clip();
    const baseColor = state.maps ? state.maps.basecolor : null;
    if (baseColor && baseColor.width > 0 && baseColor.height > 0) {
      context.drawImage(baseColor, centreX - radius, centreY - radius, radius * 2, radius * 2);
    } else {
      context.fillStyle = "rgb(179, 179, 179)";
      context.fillRect(centreX - radius, centreY - radius, radius * 2, radius * 2);
    }
    const lighting = context.createRadialGradient(
      centreX - radius * 0.38,
      centreY - radius * 0.42,
      radius * 0.05,
      centreX,
      centreY,
      radius * 1.15
    );
    lighting.addColorStop(0, "rgba(255, 255, 255, 0.22)");
    lighting.addColorStop(0.45, "rgba(255, 255, 255, 0)");
    lighting.addColorStop(0.8, "rgba(0, 0, 0, 0.35)");
    lighting.addColorStop(1, "rgba(0, 0, 0, 0.72)");
    context.fillStyle = lighting;
    context.fillRect(centreX - radius, centreY - radius, radius * 2, radius * 2);
    context.restore();

    context.strokeStyle = "rgba(255, 255, 255, 0.09)";
    context.lineWidth = Math.max(1, radius * 0.012);
    context.beginPath();
    context.arc(centreX, centreY, radius - 0.5, 0, Math.PI * 2);
    context.stroke();

    const fontSize = Math.max(10, Math.round(viewHeight * 0.03));
    context.font = `${fontSize}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    context.textAlign = "center";
    context.textBaseline = "alphabetic";
    context.fillStyle = "rgba(228, 228, 235, 0.55)";
    context.fillText("WebGL unavailable — software preview", centreX, viewHeight - fontSize * 1.5);
  }

  dispose(): void {
    // Nothing to release: the 2D context is owned by the canvas.
  }
}

// ---------------------------------------------------------------------------
// 7. Camera rig
// ---------------------------------------------------------------------------

class CameraRig {
  yaw = DEFAULT_YAW;
  pitch = DEFAULT_PITCH;
  distance = DEFAULT_DISTANCE;
  targetY = DEFAULT_TARGET_Y;

  orbit(deltaX: number, deltaY: number): void {
    this.yaw -= deltaX * ORBIT_SENSITIVITY;
    this.pitch = clamp(this.pitch + deltaY * ORBIT_SENSITIVITY, MIN_PITCH, MAX_PITCH);
    const twoPi = Math.PI * 2;
    this.yaw = ((((this.yaw + Math.PI) % twoPi) + twoPi) % twoPi) - Math.PI;
  }

  zoom(factor: number): void {
    this.distance = clamp(this.distance * factor, MIN_DISTANCE, MAX_DISTANCE);
  }

  setDistance(distance: number): void {
    this.distance = clamp(distance, MIN_DISTANCE, MAX_DISTANCE);
  }

  reset(distance: number): void {
    this.yaw = DEFAULT_YAW;
    this.pitch = DEFAULT_PITCH;
    this.targetY = DEFAULT_TARGET_Y;
    this.distance = clamp(distance, MIN_DISTANCE, MAX_DISTANCE);
  }
}

// ---------------------------------------------------------------------------
// 8. MaterialViewer
// ---------------------------------------------------------------------------

export class MaterialViewer {
  private readonly canvas: HTMLCanvasElement;
  private readonly onRender: ((ms: number) => void) | null;
  private readonly camera = new CameraRig();

  private readonly gl: WebGLRenderingContext | null;
  private renderer: SceneRenderer | null = null;
  private software: SoftwareRenderer | null = null;
  private readonly resizeObserver: ResizeObserver | null;

  private maps: ViewerMaps | null = null;
  private shape: ViewerShape = "roundedCube";
  private environment: ViewerEnvironment = "studio";
  private environmentIntensity = 1;
  private exposure = 1;
  private tonemap: ViewerTonemap = "srgb";
  private shading: ViewerShading = "lit";
  private tiling = 1;
  private backgroundTop: Vec3 = DEFAULT_BACKGROUND_TOP;
  private backgroundBottom: Vec3 = DEFAULT_BACKGROUND_BOTTOM;

  private cssWidth = 0;
  private cssHeight = 0;
  private dragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private animationFrameId = 0;
  private pendingFrameId = 0;
  private disposed = false;
  private contextLost = false;
  private drawErrorReported = false;

  constructor(options: MaterialViewerOptions) {
    this.canvas = options.canvas;
    this.onRender = options.onRender ?? null;

    this.canvas.style.touchAction = "none";

    const gl = this.createContext();
    this.gl = gl;
    if (gl) {
      try {
        this.renderer = new SceneRenderer(this.canvas, gl);
      } catch (error) {
        this.renderer = null;
        console.warn("[materialcraft] WebGL preview unavailable, falling back to software preview.", error);
      }
    }
    if (!this.renderer) {
      this.software = new SoftwareRenderer(this.canvas);
    }

    this.syncCanvasSize();

    this.canvas.addEventListener("pointerdown", this.handlePointerDown);
    this.canvas.addEventListener("pointermove", this.handlePointerMove);
    this.canvas.addEventListener("pointerup", this.handlePointerUp);
    this.canvas.addEventListener("pointercancel", this.handlePointerUp);
    this.canvas.addEventListener("wheel", this.handleWheel, { passive: false });
    this.canvas.addEventListener("webglcontextlost", this.handleContextLost);
    this.canvas.addEventListener("webglcontextrestored", this.handleContextRestored);

    const resizeTarget = this.canvas.parentElement ?? this.canvas;
    if (typeof ResizeObserver !== "undefined") {
      this.resizeObserver = new ResizeObserver(() => {
        this.syncCanvasSize();
        this.scheduleRender();
      });
      this.resizeObserver.observe(resizeTarget);
    } else {
      this.resizeObserver = null;
      window.addEventListener("resize", this.handleWindowResize);
    }

    this.scheduleRender();
  }

  // -- material -------------------------------------------------------------

  setMaps(maps: ViewerMaps | null): void {
    this.maps = maps;
    if (this.renderer && !this.contextLost) {
      this.renderer.setMaps(maps);
    }
    this.renderNow();
  }

  setShape(shape: ViewerShape): void {
    if (this.shape !== shape) {
      this.shape = shape;
      this.camera.setDistance(this.defaultDistance(shape));
    }
    this.renderNow();
  }

  // -- look -----------------------------------------------------------------

  setEnvironment(environment: ViewerEnvironment): void {
    this.environment = environment;
    this.renderNow();
  }

  setEnvironmentIntensity(value: number): void {
    this.environmentIntensity = clamp(value, MIN_ENVIRONMENT_INTENSITY, MAX_ENVIRONMENT_INTENSITY);
    this.renderNow();
  }

  setExposure(value: number): void {
    this.exposure = clamp(value, MIN_EXPOSURE, MAX_EXPOSURE);
    this.renderNow();
  }

  setTonemap(tonemap: ViewerTonemap): void {
    this.tonemap = tonemap;
    this.renderNow();
  }

  setShading(shading: ViewerShading): void {
    this.shading = shading;
    this.renderNow();
  }

  setTextureTiling(repeat: number): void {
    this.tiling = clamp(repeat, MIN_TILING, MAX_TILING);
    this.renderNow();
  }

  setBackground(top: string, bottom: string): void {
    this.backgroundTop = parseColor(top, DEFAULT_BACKGROUND_TOP);
    this.backgroundBottom = parseColor(bottom, DEFAULT_BACKGROUND_BOTTOM);
    this.renderNow();
  }

  // -- camera ---------------------------------------------------------------

  resetView(): void {
    this.camera.reset(this.defaultDistance(this.shape));
    this.renderNow();
  }

  frame(): void {
    this.camera.setDistance(this.defaultDistance(this.shape));
    this.renderNow();
  }

  // -- rendering ------------------------------------------------------------

  /** Renders once and returns the duration in ms. */
  render(): number {
    if (this.disposed) {
      return 0;
    }
    const start = performance.now();
    this.syncCanvasSize();
    try {
      if (this.renderer && !this.contextLost) {
        this.renderer.draw(this.sceneState());
      } else if (this.software) {
        this.software.draw({
          cssWidth: this.cssWidth,
          cssHeight: this.cssHeight,
          maps: this.maps,
          backgroundTop: this.backgroundTop,
          backgroundBottom: this.backgroundBottom
        });
      } else if (this.gl) {
        // Last resort (WebGL present but program creation failed): keep the panel dark.
        this.clearCanvas();
      }
    } catch (error) {
      if (!this.drawErrorReported) {
        this.drawErrorReported = true;
        console.error("[materialcraft] viewer render failed", error);
      }
    }
    const ms = performance.now() - start;
    if (this.onRender) {
      this.onRender(ms);
    }
    return ms;
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;

    window.cancelAnimationFrame(this.animationFrameId);
    window.cancelAnimationFrame(this.pendingFrameId);
    this.animationFrameId = 0;
    this.pendingFrameId = 0;

    this.canvas.removeEventListener("pointerdown", this.handlePointerDown);
    this.canvas.removeEventListener("pointermove", this.handlePointerMove);
    this.canvas.removeEventListener("pointerup", this.handlePointerUp);
    this.canvas.removeEventListener("pointercancel", this.handlePointerUp);
    this.canvas.removeEventListener("wheel", this.handleWheel);
    this.canvas.removeEventListener("webglcontextlost", this.handleContextLost);
    this.canvas.removeEventListener("webglcontextrestored", this.handleContextRestored);

    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    } else {
      window.removeEventListener("resize", this.handleWindowResize);
    }

    this.renderer?.dispose();
    this.software?.dispose();
    this.renderer = null;
    this.software = null;
    this.maps = null;
  }

  // -- internals ------------------------------------------------------------

  private createContext(): WebGLRenderingContext | null {
    const attributes: WebGLContextAttributes = {
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: false,
      depth: true,
      stencil: false,
      premultipliedAlpha: false,
      powerPreference: "high-performance"
    };
    const webgl = this.canvas.getContext("webgl", attributes);
    if (webgl) {
      return webgl;
    }
    return this.canvas.getContext("webgl2", attributes);
  }

  /**
   * Framing distance for a shape. Panels narrower than the reference aspect move
   * the camera back so the object still fits horizontally; wider panels keep the
   * tuned distance and simply gain side margin.
   */
  private defaultDistance(shape: ViewerShape): number {
    const measured = this.cssWidth > 8 && this.cssHeight > 8;
    const aspect = measured ? this.cssWidth / this.cssHeight : REFERENCE_ASPECT;
    const guard = Math.max(1, REFERENCE_ASPECT / Math.max(aspect, 0.4));
    return SHAPE_DISTANCE[shape] * guard;
  }

  /** Clears the GL canvas to the background top colour (degraded fallback only). */
  private clearCanvas(): void {
    const gl = this.gl;
    if (!gl) {
      return;
    }
    gl.viewport(0, 0, Math.max(1, this.canvas.width), Math.max(1, this.canvas.height));
    gl.clearColor(this.backgroundTop[0], this.backgroundTop[1], this.backgroundTop[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }

  private sceneState(): SceneState {
    return {
      shape: this.shape,
      yaw: this.camera.yaw,
      pitch: this.camera.pitch,
      distance: this.camera.distance,
      targetY: this.camera.targetY,
      shading: this.shading,
      tonemap: this.tonemap,
      exposure: this.exposure,
      environment: this.environment,
      environmentIntensity: this.environmentIntensity,
      tiling: this.tiling,
      backgroundTop: this.backgroundTop,
      backgroundBottom: this.backgroundBottom
    };
  }

  /** Reads the CSS size and syncs the backing store (devicePixelRatio capped at 2). */
  private syncCanvasSize(): void {
    const parent = this.canvas.parentElement;
    const cssWidth = Math.max(1, Math.round(parent?.clientWidth || this.canvas.clientWidth || 1));
    const cssHeight = Math.max(1, Math.round(parent?.clientHeight || this.canvas.clientHeight || 1));
    const pixelRatio = Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio || 1);
    const width = Math.max(1, Math.round(cssWidth * pixelRatio));
    const height = Math.max(1, Math.round(cssHeight * pixelRatio));
    this.cssWidth = cssWidth;
    this.cssHeight = cssHeight;
    if (this.canvas.width !== width) {
      this.canvas.width = width;
    }
    if (this.canvas.height !== height) {
      this.canvas.height = height;
    }
  }

  private renderNow(): void {
    if (this.disposed) {
      return;
    }
    this.render();
  }

  /** Coalesced single-frame render used by resize/context events. */
  private scheduleRender(): void {
    if (this.disposed || this.pendingFrameId !== 0) {
      return;
    }
    this.pendingFrameId = window.requestAnimationFrame(() => {
      this.pendingFrameId = 0;
      this.render();
    });
  }

  /** Continuous loop that only runs while the user is dragging. */
  private startDragLoop(): void {
    if (this.disposed || this.animationFrameId !== 0) {
      return;
    }
    const tick = (): void => {
      this.animationFrameId = 0;
      if (this.disposed || !this.dragging) {
        return;
      }
      this.render();
      this.animationFrameId = window.requestAnimationFrame(tick);
    };
    this.animationFrameId = window.requestAnimationFrame(tick);
  }

  private stopDragLoop(): void {
    if (this.animationFrameId === 0) {
      return;
    }
    window.cancelAnimationFrame(this.animationFrameId);
    this.animationFrameId = 0;
  }

  private readonly handlePointerDown = (event: PointerEvent): void => {
    if (this.disposed || event.button !== 0) {
      return;
    }
    this.dragging = true;
    this.lastPointerX = event.clientX;
    this.lastPointerY = event.clientY;
    this.canvas.setPointerCapture(event.pointerId);
    event.preventDefault();
    this.startDragLoop();
  };

  private readonly handlePointerMove = (event: PointerEvent): void => {
    if (!this.dragging) {
      return;
    }
    const deltaX = event.clientX - this.lastPointerX;
    const deltaY = event.clientY - this.lastPointerY;
    this.lastPointerX = event.clientX;
    this.lastPointerY = event.clientY;
    if (deltaX !== 0 || deltaY !== 0) {
      this.camera.orbit(deltaX, deltaY);
    }
  };

  private readonly handlePointerUp = (event: PointerEvent): void => {
    if (!this.dragging) {
      return;
    }
    this.dragging = false;
    if (this.canvas.hasPointerCapture(event.pointerId)) {
      this.canvas.releasePointerCapture(event.pointerId);
    }
    this.stopDragLoop();
    this.render();
  };

  private readonly handleWheel = (event: WheelEvent): void => {
    if (this.disposed) {
      return;
    }
    event.preventDefault();
    const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 100 : 1;
    const delta = clamp(event.deltaY * scale, -240, 240);
    this.camera.zoom(Math.exp(delta * ZOOM_SENSITIVITY));
    this.render();
  };

  private readonly handleWindowResize = (): void => {
    this.syncCanvasSize();
    this.scheduleRender();
  };

  private readonly handleContextLost = (event: Event): void => {
    event.preventDefault();
    this.contextLost = true;
  };

  private readonly handleContextRestored = (): void => {
    if (this.disposed || !this.gl) {
      return;
    }
    this.contextLost = false;
    try {
      this.renderer = new SceneRenderer(this.canvas, this.gl);
      this.renderer.setMaps(this.maps);
    } catch (error) {
      this.renderer = null;
      this.software = new SoftwareRenderer(this.canvas);
      console.warn("[materialcraft] WebGL context restore failed, using software preview.", error);
    }
    this.scheduleRender();
  };
}
