import * as THREE from 'three';

// The lie of the land outside Bag End, as one formula the page and the shaders share: the Hill
// rising steeply behind the door into a grassy dome under the oak, a level strip along the house
// front, a bank falling from there to the lane, which the steps climb, the Party Field falling
// away below the lane to the Water in its basin, the neighbours' holes each in a mound of its
// own, and gentle hills everywhere else.

const ss = (a: number, b: number, x: number): number => {
  const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** The neighbours' holes along Bagshot Row: where each face stands, and how big its mound is. */
export const NEIGHBOURS: { x: number; mound: number }[] = [
  { x: -38.5, mound: 2.0 }, { x: 11, mound: 2.0 }, { x: -45.5, mound: 2.9 }, { x: 18.5, mound: 2.9 },
];
/** The front of every neighbour's hole stands at this z; its mound is cut off just behind it. */
export const ROW_FACE = 1.1;

/** The Water: an ellipse round this point, with its shore where the bed crosses the water level. */
export const LAKE = { x: 2, z: 48.5, rx: 26, rz: 13, level: -4.3 };

/** How far the garden falls from the strip along the house front to the lane. */
export const FALL = 2.6;
/** The terrace step under the beds either side of the steps, held by their retaining walls. */
export const STEP = 0.5;
/** The well, on a little level of its own cut into the bank. */
export const WELL = { x: -11, z: 6.2 };
/** The gate in the fence, on a landing of its own, east of the door, so the steps bend as they climb. */
export const GATE = { x: 1.2, z: 9.0 };

const rampQ = (v: number): number => {
  const c = THREE.MathUtils.clamp(v, 0, 1);
  return c * c * 0.5 + Math.max(v - 1, 0);
};
/** A straight run from a to b with its two corners rounded off: 0 before a, 1 past b. */
const ramp = (a: number, b: number, z: number): number => {
  const u = (z - a) / (b - a);
  return (rampQ(u + 0.12) - rampQ(u - 0.12)) / 0.24;
};

/**
 * The garden's own fall: level to the foot of the beds, a short step where their walls hold the
 * terrace, then the bank running down to the lane. Beyond the ends of the walls the step fades
 * and the bank takes the whole fall.
 */
const fall = (x: number, z: number): number => {
  const held = ss(-5.8, -5.0, x) * (1 - ss(3.9, 4.7, x));
  return -STEP * ss(3.5, 3.95, z) * held - (FALL - STEP * held) * ramp(3.9, 9.9, z);
};
/** the level of the well's pad and of the gate's landing, read off the bank where they sit */
const WELL_Y = fall(WELL.x, WELL.z), GATE_Y = fall(GATE.x, GATE.z);

export const heightAt = (x: number, z: number): number => {
  const hills = 0.6 * (1.1 * Math.sin(x * 0.09 + 1.3) * Math.cos(z * 0.07 + 0.4) + 0.7 * Math.sin(x * 0.21 + z * 0.15 + 2.0) + 0.35 * Math.cos(z * 0.33 - x * 0.11) - 1.96);
  const far = 2.2 * Math.sin(x * 0.035 + 0.5) * Math.sin(z * 0.03 - 1.0);
  const terrace = ss(-2.0, -0.5, z) * (1 - ss(22.0, 27.0, Math.abs(x + 14)));
  const nearHill = (1 - ss(-9.0, 1.0, z)) * Math.exp(-(((x + 14) / 36) ** 2));
  const tame = Math.min(1, terrace + nearHill);
  // the bank: steep right behind the door, and either side of the house it comes forward to the
  // door line, so the hole sits in the Hill and not in front of it
  const zz = z - 1.1 * ss(16.6, 18.2, Math.abs(x + 14));
  const s = 2.9 * (1 - ss(-1.5, -0.1, zz)) + 3.6 * (1 - ss(-18.0, -1.5, zz));
  const theHill = Math.exp(-(((x + 14) / 34) ** 2)) * s * ss(-48, -30, z);
  // the dome of the Hill under the oak, rising a few steps behind the turf lip
  const dome = 4.6 * Math.exp(-(((x - 1) / 12) ** 2) - (((z + 9) / 7) ** 2)) * (1 - ss(-4.5, -2.2, z));
  // the neighbours' mounds, each cut off flat where its front stands
  let mounds = 0;
  for (const n of NEIGHBOURS) mounds += n.mound * Math.exp(-(((x - n.x) / 5) ** 2) - (((z + 3.5) / 3.5) ** 2));
  mounds *= 1 - ss(ROW_FACE - 1.4, ROW_FACE - 0.6, z);
  const field = -3.2 * ss(9.0, 22.0, z);
  const wild = hills + far + field;
  // the garden: its fall to the lane, the well's pad and the gate's landing cut level into the
  // bank, the lane on its own level, and past the lane the field takes over
  let garden = fall(x, z);
  garden = mix(garden, WELL_Y, 1 - ss(1.0, 1.8, Math.hypot(x - WELL.x, z - WELL.z)));
  garden = mix(garden, GATE_Y, (1 - ss(0.9, 1.7, Math.abs(x - GATE.x))) * (1 - ss(0.45, 1.0, Math.abs(z - GATE.z))));
  garden = mix(garden, wild, ss(12.3, 16.0, z));
  const base = mix(wild, garden, tame) + theHill + dome + mounds;
  // the lake: a bed of its own inside the ellipse, and a dry shore all round it
  const d = Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz);
  const bed = -3.3 - 4.0 * Math.max(0, 1 - d * d);
  const dry = mix(Math.max(base, -3.6), base, ss(1.5, 2.0, d));
  let h = mix(bed, dry, ss(1.0, 1.5, d));
  // the stream that leaves it to the west, under the mill
  const channel = Math.exp(-(((z - 47) / 2.4) ** 2)) * (1 - ss(-24, -20, x));
  h = mix(h, Math.min(h, -5.4), channel);
  return h;
};

/** The same formula for a vertex shader: `float terrainH(vec2 p)`. */
export const TERRAIN_GLSL = `
float rampQ(float v) {
  float c = clamp(v, 0.0, 1.0);
  return c * c * 0.5 + max(v - 1.0, 0.0);
}
float ramp(float a, float b, float z) {
  float u = (z - a) / (b - a);
  return (rampQ(u + 0.12) - rampQ(u - 0.12)) / 0.24;
}
float terrainH(vec2 p) {
  float x = p.x, z = p.y;
  float hills = 0.6 * (1.1 * sin(x * 0.09 + 1.3) * cos(z * 0.07 + 0.4) + 0.7 * sin(x * 0.21 + z * 0.15 + 2.0) + 0.35 * cos(z * 0.33 - x * 0.11) - 1.96);
  float far = 2.2 * sin(x * 0.035 + 0.5) * sin(z * 0.03 - 1.0);
  float terrace = smoothstep(-2.0, -0.5, z) * (1.0 - smoothstep(22.0, 27.0, abs(x + 14.0)));
  float nearHill = (1.0 - smoothstep(-9.0, 1.0, z)) * exp(-pow((x + 14.0) / 36.0, 2.0));
  float tame = min(1.0, terrace + nearHill);
  float zz = z - 1.1 * smoothstep(16.6, 18.2, abs(x + 14.0));
  float s = 2.9 * (1.0 - smoothstep(-1.5, -0.1, zz)) + 3.6 * (1.0 - smoothstep(-18.0, -1.5, zz));
  float theHill = exp(-pow((x + 14.0) / 34.0, 2.0)) * s * smoothstep(-48.0, -30.0, z);
  float dome = 4.6 * exp(-pow((x - 1.0) / 12.0, 2.0) - pow((z + 9.0) / 7.0, 2.0)) * (1.0 - smoothstep(-4.5, -2.2, z));
  float mounds = 0.0;
${NEIGHBOURS.map((n) => `  mounds += ${n.mound.toFixed(1)} * exp(-pow((x - (${n.x.toFixed(1)})) / 5.0, 2.0) - pow((z + 3.5) / 3.5, 2.0));`).join('\n')}
  mounds *= 1.0 - smoothstep(${(ROW_FACE - 1.4).toFixed(1)}, ${(ROW_FACE - 0.6).toFixed(1)}, z);
  float field = -3.2 * smoothstep(9.0, 22.0, z);
  float wild = hills + far + field;
  float held = smoothstep(-5.8, -5.0, x) * (1.0 - smoothstep(3.9, 4.7, x));
  float garden = -${STEP.toFixed(2)} * smoothstep(3.5, 3.95, z) * held - (${FALL.toFixed(2)} - ${STEP.toFixed(2)} * held) * ramp(3.9, 9.9, z);
  garden = mix(garden, ${WELL_Y.toFixed(4)}, 1.0 - smoothstep(1.0, 1.8, distance(p, vec2(${WELL.x.toFixed(1)}, ${WELL.z.toFixed(1)}))));
  garden = mix(garden, ${GATE_Y.toFixed(4)}, (1.0 - smoothstep(0.9, 1.7, abs(x - ${GATE.x.toFixed(1)}))) * (1.0 - smoothstep(0.45, 1.0, abs(z - ${GATE.z.toFixed(1)}))));
  garden = mix(garden, wild, smoothstep(12.3, 16.0, z));
  float base = mix(wild, garden, tame) + theHill + dome + mounds;
  float d = length(vec2((x - ${LAKE.x.toFixed(1)}) / ${LAKE.rx.toFixed(1)}, (z - ${LAKE.z.toFixed(1)}) / ${LAKE.rz.toFixed(1)}));
  float bed = -3.3 - 4.0 * max(0.0, 1.0 - d * d);
  float dry = mix(max(base, -3.6), base, smoothstep(1.5, 2.0, d));
  float h = mix(bed, dry, smoothstep(1.0, 1.5, d));
  float channel = exp(-pow((z - 47.0) / 2.4, 2.0)) * (1.0 - smoothstep(-24.0, -20.0, x));
  h = mix(h, min(h, -5.4), channel);
  return h;
}
`;

/** The patch of ground round the house, the bank and the lane that gets a finer mesh, so the banks and the steps read. */
export const FACE = { x0: -52, x1: 26, z0: -11, z1: 13.2 };
const SIZE = 220, SEGS = 180;
const inFace = (x: number, z: number, m = 0) => x > FACE.x0 + m && x < FACE.x1 - m && z > FACE.z0 + m && z < FACE.z1 - m;
const dip = (x: number, z: number): number => {
  const inside = Math.min(x - FACE.x0, FACE.x1 - x, z - FACE.z0, FACE.z1 - z);
  return 0.6 * ss(0, 2.5, inside);
};

/**
 * The height of the ground as it is drawn: the formula on the fine patch, and elsewhere the big
 * mesh's own triangles, which cut corners between their vertices. Anything set on the ground
 * uses this, or it sinks into a triangle here and there and flickers through it.
 */
export const groundAt = (x: number, z: number): number => {
  if (inFace(x, z)) return heightAt(x, z);
  const seg = SIZE / SEGS, half = SIZE / 2;
  // the plane was laid flat by turning it about x, so its rows run along -z
  const yp = -z;
  const ix = Math.min(SEGS - 1, Math.max(0, Math.floor((x + half) / seg)));
  const iy = Math.min(SEGS - 1, Math.max(0, Math.floor((yp + half) / seg)));
  const u = (x + half) / seg - ix, w = (yp + half) / seg - iy;
  const h = (i: number, j: number) => {
    const vx = -half + i * seg, vz = -(-half + j * seg);
    return heightAt(vx, vz) - dip(vx, vz);
  };
  const ha = h(ix, iy), hb = h(ix, iy + 1), hc = h(ix + 1, iy + 1), hd = h(ix + 1, iy);
  // the cell is two triangles split from (0,1) to (1,0)
  if (u + w <= 1) return ha + (hd - ha) * u + (hb - ha) * w;
  return hc + (hb - hc) * (1 - u) + (hd - hc) * (1 - w);
};

/** Lays a plane flat, moves it to (cx, cz), and lifts every vertex to the formula, sampled in world coordinates. */
const displace = (geo: THREE.PlaneGeometry, dip: (x: number, z: number) => number, cx = 0, cz = 0): THREE.Mesh => {
  geo.rotateX(-Math.PI / 2);
  geo.translate(cx, 0, cz);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color(), earth = new THREE.Color('#8a7250'), worn = new THREE.Color('#6a6238'), rim = new THREE.Color().setHSL(0.13, 0.38, 0.33);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const y = heightAt(x, z);
    pos.setY(i, y - dip(x, z));
    // the ground is the shade at the roots of the grass, not a lawn of its own: as dark as the
    // foot of a blade, a touch yellower in the far field, so what shows between the blades reads
    // as the gap between them. Only the lake shore and bed are lighter, sand and dry turf.
    // Where the grass mask leaves the ground bare it keeps its own colour: packed earth along
    // the lane, sand and a dry rim round the Water, both keyed as the mask is, by the lane strip
    // and by height over the water level, never by the lie of the land elsewhere.
    const n = Math.sin(x * 0.7) * Math.cos(z * 0.6) * 0.5 + 0.5;
    const d = Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz);
    c.setHSL(0.275 - n * 0.02 + Math.min(0, y) * 0.003, 0.55, 0.115 + n * 0.03);
    const lane = ss(9.45, 9.7, z) * (1 - ss(11.9, 12.15, z));
    if (lane > 0) c.lerp(earth, lane * (0.92 + n * 0.08));
    // the dancing floor on the Party Field, trodden to dust and bent grass
    const trodden = 1 - ss(0.75, 1.0, Math.hypot((x - 3) / 3.4, (z - 33) / 2.4));
    if (trodden > 0) c.lerp(worn, trodden * (0.7 + n * 0.2));
    const water = d <= 1.3 || (x < -20 && Math.abs(z - 47) < 3.5);
    if (water && y < LAKE.level + 0.08) c.setHSL(0.1, 0.35, 0.38);
    else if (water && y < LAKE.level + 0.45) c.lerp(rim, 1 - ss(LAKE.level + 0.3, LAKE.level + 0.45, y));
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  mesh.receiveShadow = true;
  return mesh;
};

/**
 * The ground: a big displaced plane, coloured green by hand. Under the fine patch it dips away,
 * tapering from nothing at the patch's edge to half a metre inside, so the two surfaces never
 * share a depth and flicker against each other.
 */
export const makeGround = (): THREE.Mesh => displace(new THREE.PlaneGeometry(SIZE, SIZE, SEGS, SEGS), dip);

/** The ground round the house at a fine grain: the banks behind the doors are too steep for the big mesh. */
export const makeFacePatch = (): THREE.Mesh => {
  const w = FACE.x1 - FACE.x0, d = FACE.z1 - FACE.z0;
  return displace(new THREE.PlaneGeometry(w, d, Math.round(w / 0.18), Math.round(d / 0.18)), () => 0, (FACE.x0 + FACE.x1) / 2, (FACE.z0 + FACE.z1) / 2);
};

/** The slope of the ground, for setting things down flat on it. */
export const normalAt = (x: number, z: number): THREE.Vector3 => {
  const e = 0.2;
  const dx = heightAt(x + e, z) - heightAt(x - e, z);
  const dz = heightAt(x, z + e) - heightAt(x, z - e);
  return new THREE.Vector3(-dx, 2 * e, -dz).normalize();
};
