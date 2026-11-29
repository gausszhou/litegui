export type Vec3 = [number, number, number];

export interface UVRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A box face and the part of the texture it is unwrapped to. */
export interface FaceInfo {
  axis: 0 | 1 | 2;
  sign: 1 | -1;
  /** Half extent along the face normal. */
  halfN: number;
  /** Half extents of the face rectangle in the two tangential axes. */
  halfA: number;
  halfB: number;
  rect: UVRect;
}

export interface PartMaterial {
  tint: Vec3;
  metallic: number;
  roughness: number;
  /** Sample the texture set's base colour (multiplied by tint). */
  textured: boolean;
  /** Emissive contribution for LEDs and glass. */
  emissive?: Vec3;
  glass?: boolean;
}

export interface MeshPart {
  id: string;
  name: string;
  setId: string;
  material: PartMaterial;
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  indices: Uint32Array;
  faces: FaceInfo[];
  center: Vec3;
  radius: number;
}

export interface RayHit {
  part: MeshPart;
  distance: number;
  point: Vec3;
  normal: Vec3;
  u: number;
  v: number;
}

const FACE_ORDER: Array<[0 | 1 | 2, 1 | -1]> = [
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [2, 1],
  [2, -1]
];

const AXIS_A: Array<0 | 1 | 2> = [2, 2, 0, 0, 0, 0];
const AXIS_B: Array<0 | 1 | 2> = [1, 1, 2, 2, 1, 1];

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

interface BoxOptions {
  id: string;
  name: string;
  setId: string;
  material: PartMaterial;
  w: number;
  h: number;
  d: number;
  radius?: number;
  segments?: number;
  position?: Vec3;
  /** One rect per box face, in +X, -X, +Y, -Y, +Z, -Z order. */
  islands?: UVRect[];
}

const FULL_RECT: UVRect = { x: 0.06, y: 0.06, w: 0.88, h: 0.88 };

/** Builds a rounded box with one UV island per face, the way a texture painter unwraps a prop. */
export function roundedBoxMesh(options: BoxOptions): MeshPart {
  const { w, h, d } = options;
  const radius = Math.min(options.radius ?? Math.min(w, h, d) * 0.08, Math.min(w, h, d) / 2);
  const segments = options.segments ?? 6;
  const half: Vec3 = [w / 2, h / 2, d / 2];
  const inner: Vec3 = [
    Math.max(0.001, half[0] - radius),
    Math.max(0.001, half[1] - radius),
    Math.max(0.001, half[2] - radius)
  ];
  const offset = options.position ?? [0, 0, 0];
  const islands = options.islands ?? FACE_ORDER.map(() => ({ ...FULL_RECT }));

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const faces: FaceInfo[] = [];

  FACE_ORDER.forEach(([axis, sign], faceIndex) => {
    const axisA = AXIS_A[faceIndex];
    const axisB = AXIS_B[faceIndex];
    const rect = islands[faceIndex] ?? FULL_RECT;
    const base = positions.length / 3;
    const faceNormal: Vec3 = [0, 0, 0];
    faceNormal[axis] = sign;

    for (let j = 0; j <= segments; j++) {
      for (let i = 0; i <= segments; i++) {
        const a = -half[axisA] + (2 * half[axisA] * i) / segments;
        const b = -half[axisB] + (2 * half[axisB] * j) / segments;
        const p: Vec3 = [0, 0, 0];
        p[axis] = sign * half[axis];
        p[axisA] = a;
        p[axisB] = b;

        const clamped: Vec3 = [
          clamp(p[0], -inner[0], inner[0]),
          clamp(p[1], -inner[1], inner[1]),
          clamp(p[2], -inner[2], inner[2])
        ];
        let dx = p[0] - clamped[0];
        let dy = p[1] - clamped[1];
        let dz = p[2] - clamped[2];
        const length = Math.hypot(dx, dy, dz);
        let normal: Vec3 = faceNormal;
        if (length > 1e-6) {
          dx /= length;
          dy /= length;
          dz /= length;
          normal = [dx, dy, dz];
        }
        const point: Vec3 = [
          clamped[0] + dx * radius + offset[0],
          clamped[1] + dy * radius + offset[1],
          clamped[2] + dz * radius + offset[2]
        ];

        positions.push(point[0], point[1], point[2]);
        normals.push(normal[0], normal[1], normal[2]);
        uvs.push(rect.x + (i / segments) * rect.w, rect.y + (j / segments) * rect.h);
      }
    }

    for (let j = 0; j < segments; j++) {
      for (let i = 0; i < segments; i++) {
        const a = base + j * (segments + 1) + i;
        const b = a + 1;
        const c = a + segments + 1;
        const dd = c + 1;
        indices.push(a, b, c, b, dd, c);
      }
    }

    faces.push({
      axis,
      sign,
      halfN: half[axis],
      halfA: half[axisA],
      halfB: half[axisB],
      rect
    });
  });

  return finalizePart(options, positions, normals, uvs, indices, faces);
}

interface CylinderOptions {
  id: string;
  name: string;
  setId: string;
  material: PartMaterial;
  radius: number;
  depth: number;
  axis: 0 | 1 | 2;
  segments?: number;
  position?: Vec3;
  sideRect?: UVRect;
  capRect?: UVRect;
}

export function cylinderMesh(options: CylinderOptions): MeshPart {
  const segments = options.segments ?? 40;
  const { radius, depth, axis } = options;
  const offset = options.position ?? [0, 0, 0];
  const side = options.sideRect ?? { x: 0.05, y: 0.1, w: 0.9, h: 0.5 };
  const cap = options.capRect ?? { x: 0.3, y: 0.62, w: 0.4, h: 0.34 };
  const axisA = ((axis + 1) % 3) as 0 | 1 | 2;
  const axisB = ((axis + 2) % 3) as 0 | 1 | 2;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const faces: FaceInfo[] = [];
  const halfDepth = depth / 2;

  const write = (radial: number, along: number, normal: Vec3, u: number, v: number): number => {
    const p: Vec3 = [0, 0, 0];
    p[axis] = along;
    p[axisA] = Math.cos(radial) * radius;
    p[axisB] = Math.sin(radial) * radius;
    positions.push(p[0] + offset[0], p[1] + offset[1], p[2] + offset[2]);
    normals.push(normal[0], normal[1], normal[2]);
    uvs.push(u, v);
    return positions.length / 3 - 1;
  };

  // side wall
  const sideBase = positions.length / 3;
  for (let i = 0; i <= segments; i++) {
    const angle = (i / segments) * Math.PI * 2;
    const nx = Math.cos(angle);
    const ny = Math.sin(angle);
    const normal: Vec3 = [0, 0, 0];
    normal[axisA] = nx;
    normal[axisB] = ny;
    const u = side.x + (i / segments) * side.w;
    write(angle, -halfDepth, normal, u, side.y);
    write(angle, halfDepth, normal, u, side.y + side.h);
  }
  for (let i = 0; i < segments; i++) {
    const a = sideBase + i * 2;
    indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  faces.push({
    axis,
    sign: 1,
    halfN: halfDepth,
    halfA: radius,
    halfB: radius,
    rect: side
  });

  // caps
  for (const sign of [1, -1] as const) {
    const normal: Vec3 = [0, 0, 0];
    normal[axis] = sign;
    const centerIndex = positions.length / 3;
    positions.push(offset[0], offset[1], offset[2]);
    normals.push(normal[0], normal[1], normal[2]);
    uvs.push(cap.x + cap.w / 2, cap.y + cap.h / 2);
    const ringBase = positions.length / 3;
    for (let i = 0; i <= segments; i++) {
      const angle = (i / segments) * Math.PI * 2;
      write(angle, sign * halfDepth, normal, 0, 0);
      const u = cap.x + cap.w / 2 + Math.cos(angle) * cap.w * 0.48;
      const v = cap.y + cap.h / 2 + Math.sin(angle) * cap.h * 0.48;
      uvs[uvs.length - 2] = u;
      uvs[uvs.length - 1] = v;
    }
    for (let i = 0; i < segments; i++) {
      if (sign > 0) indices.push(centerIndex, ringBase + i, ringBase + i + 1);
      else indices.push(centerIndex, ringBase + i + 1, ringBase + i);
    }
    faces.push({
      axis,
      sign,
      halfN: halfDepth,
      halfA: radius,
      halfB: radius,
      rect: cap
    });
  }

  return finalizePart(options, positions, normals, uvs, indices, faces);
}

function finalizePart(
  options: { id: string; name: string; setId: string; material: PartMaterial },
  positions: number[],
  normals: number[],
  uvs: number[],
  indices: number[],
  faces: FaceInfo[]
): MeshPart {
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], positions[i + k]);
      max[k] = Math.max(max[k], positions[i + k]);
    }
  }
  const center: Vec3 = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
  const radius = Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]) / 2;
  return {
    id: options.id,
    name: options.name,
    setId: options.setId,
    material: options.material,
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    indices: new Uint32Array(indices),
    faces,
    center,
    radius
  };
}

const PLASTIC_TINT: Vec3 = [1, 1, 1];
const ORANGE_TINT: Vec3 = [1, 1, 1];

export const BODY_ISLANDS: UVRect[] = [
  { x: 0.03, y: 0.03, w: 0.45, h: 0.45 }, // +X right side, carries the crayon doodles
  { x: 0.52, y: 0.03, w: 0.2, h: 0.2 }, // -X left side
  { x: 0.52, y: 0.27, w: 0.45, h: 0.12 }, // +Y top
  { x: 0.52, y: 0.43, w: 0.45, h: 0.12 }, // -Y bottom
  { x: 0.03, y: 0.52, w: 0.57, h: 0.45 }, // +Z front
  { x: 0.64, y: 0.52, w: 0.33, h: 0.45 } // -Z back
];

/** The sample project: a cream 1970s portable TV, unwrapped into three texture sets. */
export function buildModel(): MeshPart[] {
  const parts: MeshPart[] = [];
  const plastic = "plastic-shell";
  const handle = "carry-handle";
  const knobs = "knobs-and-chrome";
  const cream: Vec3 = [0.86, 0.82, 0.72];
  const chrome: Vec3 = [0.86, 0.88, 0.9];

  parts.push(
    roundedBoxMesh({
      id: "body",
      name: "Plastic shell",
      setId: plastic,
      material: { tint: PLASTIC_TINT, metallic: 0.04, roughness: 0.52, textured: true },
      w: 3.2,
      h: 2.4,
      d: 1.7,
      radius: 0.24,
      segments: 12,
      islands: BODY_ISLANDS
    })
  );

  // cream frame inset on the charcoal front face
  parts.push(
    roundedBoxMesh({
      id: "screen-frame",
      name: "Screen frame",
      setId: plastic,
      material: { tint: cream, metallic: 0.02, roughness: 0.5, textured: false },
      w: 1.84,
      h: 1.51,
      d: 0.06,
      radius: 0.17,
      segments: 6,
      position: [-0.66, 0.04, 0.9]
    })
  );

  // thin dark inner bezel between the cream frame and the glass
  parts.push(
    roundedBoxMesh({
      id: "inner-bezel",
      name: "Inner bezel",
      setId: "screen-glass",
      material: { tint: [0.05, 0.05, 0.045], metallic: 0.2, roughness: 0.45, textured: false },
      w: 1.8,
      h: 1.47,
      d: 0.03,
      radius: 0.14,
      segments: 4,
      position: [-0.66, 0.04, 0.955]
    })
  );

  // recessed glass tube
  parts.push(
    roundedBoxMesh({
      id: "glass",
      name: "Screen glass",
      setId: "screen-glass",
      material: { tint: [0.028, 0.045, 0.043], metallic: 0.06, roughness: 0.18, textured: false, glass: true },
      w: 1.72,
      h: 1.39,
      d: 0.04,
      radius: 0.13,
      segments: 6,
      position: [-0.66, 0.04, 0.968]
    })
  );

  // speaker grill on the charcoal face
  parts.push(
    roundedBoxMesh({
      id: "grill",
      name: "Speaker grill",
      setId: plastic,
      material: { tint: [0.055, 0.058, 0.06], metallic: 0.3, roughness: 0.55, textured: false },
      w: 0.66,
      h: 0.44,
      d: 0.05,
      radius: 0.04,
      segments: 3,
      position: [0.66, -0.54, 0.9]
    })
  );
  for (let i = 0; i < 6; i++) {
    parts.push(
      roundedBoxMesh({
        id: `grill-slat-${i}`,
        name: "Grill slat",
        setId: plastic,
        material: { tint: [0.26, 0.255, 0.24], metallic: 0.55, roughness: 0.42, textured: false },
        w: 0.55,
        h: 0.02,
        d: 0.025,
        radius: 0.01,
        segments: 1,
        position: [0.66, -0.7 + i * 0.065, 0.93]
      })
    );
  }

  // LEDs and chrome buttons under the knobs
  for (let i = 0; i < 2; i++) {
    parts.push(
      cylinderMesh({
        id: `led-${i}`,
        name: i === 0 ? "Power LED" : "Standby LED",
        setId: "screen-glass",
        material: {
          tint: i === 0 ? [0.95, 0.32, 0.14] : [0.98, 0.55, 0.25],
          metallic: 0.1,
          roughness: 0.3,
          textured: false,
          emissive: i === 0 ? [1.6, 0.4, 0.08] : [0.7, 0.25, 0.06]
        },
        radius: 0.03,
        depth: 0.02,
        axis: 2,
        segments: 18,
        position: [0.34 + i * 0.14, -0.88, 0.9]
      })
    );
  }
  for (let i = 0; i < 2; i++) {
    parts.push(
      cylinderMesh({
        id: `button-${i}`,
        name: "Chrome button",
        setId: plastic,
        material: { tint: chrome, metallic: 1, roughness: 0.25, textured: false },
        radius: 0.05,
        depth: 0.04,
        axis: 2,
        segments: 24,
        position: [0.66 + i * 0.17, -0.88, 0.9]
      })
    );
  }

  // plinth with the vent slot
  parts.push(
    roundedBoxMesh({
      id: "plinth",
      name: "Plinth",
      setId: plastic,
      material: { tint: [0.84, 0.8, 0.7], metallic: 0.03, roughness: 0.6, textured: false },
      w: 3.04,
      h: 0.2,
      d: 1.62,
      radius: 0.06,
      segments: 3,
      position: [0, -1.2, 0]
    })
  );
  for (let i = 0; i < 18; i++) {
    parts.push(
      roundedBoxMesh({
        id: `vent-${i}`,
        name: "Vent",
        setId: plastic,
        material: { tint: [0.12, 0.12, 0.11], metallic: 0.25, roughness: 0.62, textured: false },
        w: 0.038,
        h: 0.115,
        d: 0.025,
        radius: 0.008,
        segments: 1,
        position: [-1.26 + i * 0.096, -1.2, 0.818]
      })
    );
  }

  // feet
  for (const sign of [-1, 1] as const) {
    parts.push(
      roundedBoxMesh({
        id: `foot-${sign}`,
        name: "Foot",
        setId: plastic,
        material: { tint: [0.05, 0.05, 0.05], metallic: 0.1, roughness: 0.7, textured: false },
        w: 0.3,
        h: 0.12,
        d: 0.45,
        radius: 0.05,
        segments: 2,
        position: [sign * 1.02, -1.32, 0.3]
      })
    );
  }

  // carrying handle: chrome tube with a black grip
  parts.push(
    roundedBoxMesh({
      id: "handle-bar",
      name: "Handle bar",
      setId: handle,
      material: { tint: chrome, metallic: 1, roughness: 0.14, textured: true },
      w: 1.96,
      h: 0.16,
      d: 0.16,
      radius: 0.08,
      segments: 4,
      position: [0, 1.44, 0],
      islands: [
        { x: 0.03, y: 0.05, w: 0.94, h: 0.26 },
        { x: 0.03, y: 0.05, w: 0.94, h: 0.26 },
        { x: 0.03, y: 0.05, w: 0.94, h: 0.26 },
        { x: 0.03, y: 0.05, w: 0.94, h: 0.26 },
        { x: 0.03, y: 0.05, w: 0.94, h: 0.26 },
        { x: 0.03, y: 0.05, w: 0.94, h: 0.26 }
      ]
    })
  );
  parts.push(
    roundedBoxMesh({
      id: "handle-grip",
      name: "Handle grip",
      setId: handle,
      material: { tint: [0.05, 0.043, 0.036], metallic: 0.05, roughness: 0.78, textured: false },
      w: 1.06,
      h: 0.2,
      d: 0.2,
      radius: 0.09,
      segments: 3,
      position: [0, 1.45, 0]
    })
  );
  for (const sign of [-1, 1] as const) {
    parts.push(
      roundedBoxMesh({
        id: `handle-post-${sign}`,
        name: "Handle post",
        setId: handle,
        material: { tint: chrome, metallic: 1, roughness: 0.16, textured: true },
        w: 0.16,
        h: 0.6,
        d: 0.16,
        radius: 0.08,
        segments: 4,
        position: [sign * 0.9, 1.22, 0],
        islands: [
          { x: 0.1, y: 0.4, w: 0.8, h: 0.55 },
          { x: 0.1, y: 0.4, w: 0.8, h: 0.55 },
          { x: 0.1, y: 0.4, w: 0.8, h: 0.55 },
          { x: 0.1, y: 0.4, w: 0.8, h: 0.55 },
          { x: 0.1, y: 0.4, w: 0.8, h: 0.55 },
          { x: 0.1, y: 0.4, w: 0.8, h: 0.55 }
        ]
      })
    );
  }
  for (const sign of [-1, 1] as const) {
    parts.push(
      cylinderMesh({
        id: `handle-mount-${sign}`,
        name: "Handle mount",
        setId: handle,
        material: { tint: chrome, metallic: 1, roughness: 0.2, textured: true },
        radius: 0.22,
        depth: 0.05,
        axis: 0,
        segments: 28,
        position: [sign * 1.59, 0.8, 0.3],
        sideRect: { x: 0.12, y: 0.12, w: 0.76, h: 0.76 },
        capRect: { x: 0.2, y: 0.2, w: 0.6, h: 0.6 }
      })
    );
  }

  // knobs
  const knobPositions: Array<[number, number]> = [
    [0.66, 0.54],
    [0.66, 0.0]
  ];
  knobPositions.forEach(([x, y], index) => {
    parts.push(
      cylinderMesh({
        id: `knob-ring-${index}`,
        name: "Knob bezel",
        setId: knobs,
        material: { tint: chrome, metallic: 1, roughness: 0.3, textured: false },
        radius: 0.29,
        depth: 0.05,
        axis: 2,
        segments: 40,
        position: [x, y, 0.905]
      })
    );
    parts.push(
      cylinderMesh({
        id: `knob-${index}`,
        name: "Knob",
        setId: knobs,
        material: { tint: ORANGE_TINT, metallic: 0.18, roughness: 0.4, textured: true },
        radius: 0.205,
        depth: 0.15,
        axis: 2,
        segments: 40,
        position: [x, y, 0.96],
        sideRect: index === 0 ? { x: 0.03, y: 0.05, w: 0.44, h: 0.9 } : { x: 0.53, y: 0.05, w: 0.44, h: 0.9 },
        capRect: index === 0 ? { x: 0.05, y: 0.1, w: 0.4, h: 0.8 } : { x: 0.55, y: 0.1, w: 0.4, h: 0.8 }
      })
    );
    parts.push(
      roundedBoxMesh({
        id: `knob-marker-${index}`,
        name: "Knob marker",
        setId: knobs,
        material: { tint: [0.1, 0.08, 0.06], metallic: 0.1, roughness: 0.5, textured: false },
        w: 0.022,
        h: 0.13,
        d: 0.02,
        radius: 0.008,
        segments: 1,
        position: [x, y + 0.06, 1.043]
      })
    );
  });

  return parts;
}

/** Projects a world point onto every box face it is close to; used to paint across UV seams. */
export function projectPointToFaces(
  part: MeshPart,
  point: Vec3,
  marginWorld: number
): Array<{ face: FaceInfo; u: number; v: number }> {
  const projections: Array<{ face: FaceInfo; u: number; v: number }> = [];
  for (const face of part.faces) {
    const axisA = (face.axis + 1) % 3;
    const axisB = (face.axis + 2) % 3;
    const planeDistance = Math.abs(point[face.axis] - face.sign * face.halfN);
    const normalLimit = face.halfN * 0.12 + marginWorld;
    if (planeDistance > normalLimit) continue;
    const a = point[axisA];
    const b = point[axisB];
    if (Math.abs(a) > face.halfA + marginWorld || Math.abs(b) > face.halfB + marginWorld) continue;
    const u = face.rect.x + clamp(a / (2 * face.halfA) + 0.5, 0, 1) * face.rect.w;
    const v = face.rect.y + clamp(b / (2 * face.halfB) + 0.5, 0, 1) * face.rect.h;
    projections.push({ face, u, v });
  }
  return projections;
}

export function uvScaleForFace(face: FaceInfo, radiusWorld: number): [number, number] {
  return [(radiusWorld / (2 * face.halfA)) * face.rect.w, (radiusWorld / (2 * face.halfB)) * face.rect.h];
}

export function raycast(parts: MeshPart[], origin: Vec3, direction: Vec3): RayHit | null {
  let closest: RayHit | null = null;
  for (const part of parts) {
    const { positions, normals, uvs, indices } = part;
    for (let i = 0; i < indices.length; i += 3) {
      const ia = indices[i] * 3;
      const ib = indices[i + 1] * 3;
      const ic = indices[i + 2] * 3;
      const ax = positions[ia];
      const ay = positions[ia + 1];
      const az = positions[ia + 2];
      const e1x = positions[ib] - ax;
      const e1y = positions[ib + 1] - ay;
      const e1z = positions[ib + 2] - az;
      const e2x = positions[ic] - ax;
      const e2y = positions[ic + 1] - ay;
      const e2z = positions[ic + 2] - az;
      const px = direction[1] * e2z - direction[2] * e2y;
      const py = direction[2] * e2x - direction[0] * e2z;
      const pz = direction[0] * e2y - direction[1] * e2x;
      const det = e1x * px + e1y * py + e1z * pz;
      if (Math.abs(det) < 1e-8) continue;
      const invDet = 1 / det;
      const tx = origin[0] - ax;
      const ty = origin[1] - ay;
      const tz = origin[2] - az;
      const u = (tx * px + ty * py + tz * pz) * invDet;
      if (u < 0 || u > 1) continue;
      const qx = ty * e1z - tz * e1y;
      const qy = tz * e1x - tx * e1z;
      const qz = tx * e1y - ty * e1x;
      const v = (direction[0] * qx + direction[1] * qy + direction[2] * qz) * invDet;
      if (v < 0 || u + v > 1) continue;
      const t = (e2x * qx + e2y * qy + e2z * qz) * invDet;
      if (t <= 0.001) continue;
      if (!closest || t < closest.distance) {
        const w = 1 - u - v;
        const ua = indices[i] * 2;
        const ub = indices[i + 1] * 2;
        const uc = indices[i + 2] * 2;
        const nx = normals[ia] * w + normals[ib] * u + normals[ic] * v;
        const ny = normals[ia + 1] * w + normals[ib + 1] * u + normals[ic + 1] * v;
        const nz = normals[ia + 2] * w + normals[ib + 2] * u + normals[ic + 2] * v;
        const nLength = Math.hypot(nx, ny, nz) || 1;
        closest = {
          part,
          distance: t,
          point: [origin[0] + direction[0] * t, origin[1] + direction[1] * t, origin[2] + direction[2] * t],
          normal: [nx / nLength, ny / nLength, nz / nLength],
          u: uvs[ua] * w + uvs[ub] * u + uvs[uc] * v,
          v: uvs[ua + 1] * w + uvs[ub + 1] * u + uvs[uc + 1] * v
        };
      }
    }
  }
  return closest;
}

export function modelBounds(parts: MeshPart[]): { min: Vec3; max: Vec3; center: Vec3; radius: number } {
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const part of parts) {
    for (let i = 0; i < part.positions.length; i += 3) {
      for (let k = 0; k < 3; k++) {
        min[k] = Math.min(min[k], part.positions[i + k]);
        max[k] = Math.max(max[k], part.positions[i + k]);
      }
    }
  }
  const center: Vec3 = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
  const radius = Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]) / 2;
  return { min, max, center, radius };
}
