import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// The hard stuff of the garden: dry-stone walls laid in courses, the flagstone steps up to the
// door, and the odd rock. Each wall or path is one instanced draw.

/** A small deterministic random, so the stones lie the same way every load. */
const seeded = (seed: number) => {
  let r = seed;
  return () => { r = (r * 16807 + 11) % 2147483647; return (r & 0x7fffffff) / 2147483647; };
};

/** One irregular stone, as a geometry to instance: an icosahedron pushed about and flattened. */
export const stoneGeometry = (seed = 1, flat = 0.6): THREE.BufferGeometry => {
  const geo = new THREE.IcosahedronGeometry(0.5, 1);
  const p = geo.getAttribute('position') as THREE.BufferAttribute;
  const rnd = seeded(seed);
  for (let i = 0; i < p.count; i++) {
    const k = 0.8 + rnd() * 0.4;
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * flat, p.getZ(i) * k);
  }
  geo.computeVertexNormals();
  return geo;
};

/**
 * A flagstone: a rounded, slightly uneven slab a metre across before scaling, smooth-shaded, with
 * a moss tint worked into its vertex colours toward the rim. The top is at y 0, the body below.
 */
export const flagstoneGeometry = (seed = 1): THREE.BufferGeometry => {
  const raw = new THREE.IcosahedronGeometry(0.5, 2);
  const geo = mergeVertices(raw, 1e-4);
  const p = geo.getAttribute('position') as THREE.BufferAttribute;
  const rnd = seeded(seed);
  const bumps = [rnd() * 6.28, rnd() * 6.28, rnd() * 6.28];
  const colors = new Float32Array(p.count * 3);
  const grey = new THREE.Color('#a8a08f'), moss = new THREE.Color('#7a9150'), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const a = Math.atan2(z, x);
    // the outline wanders in and out round the rim, and the top is not quite level
    const k = 0.86 + 0.1 * Math.sin(a * 3 + bumps[0]) + 0.06 * Math.sin(a * 5 + bumps[1]) + 0.04 * Math.cos(a * 2 + bumps[2]);
    const top = y > 0 ? 0.13 + 0.02 * Math.sin(x * 9 + bumps[0]) * Math.cos(z * 7 + bumps[1]) : 0.18;
    p.setXYZ(i, x * k, y * top - 0.06, z * k);
    const rim = Math.min(1, Math.hypot(x * k, z * k) / 0.45);
    c.copy(grey).lerp(moss, Math.max(0, rim - 0.55) * 1.6 * (0.5 + rnd() * 0.5));
    c.multiplyScalar(0.9 + rnd() * 0.2);
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
};

export type Flag = { x: number; z: number; w: number; d: number; rot: number };

/**
 * Where the flagstones of a path lie: big stones along the line, each a step from the last, now
 * and then a smaller one beside it. The same layout drives the stones and the grass mask.
 */
export const flagLayout = (points: THREE.Vector3[], seed = 5): Flag[] => {
  const rnd = seeded(seed);
  const out: Flag[] = [];
  let travelled = 0, nextAt = 0.2;
  for (let k = 1; k < points.length; k++) {
    const a = points[k - 1], b = points[k];
    const step = a.distanceTo(b);
    travelled += step;
    if (travelled < nextAt) continue;
    const dir = new THREE.Vector3(b.x - a.x, 0, b.z - a.z).normalize();
    const side = new THREE.Vector3(-dir.z, 0, dir.x);
    const w = 0.72 + rnd() * 0.26, d = 0.56 + rnd() * 0.18;
    const off = (rnd() - 0.5) * 0.2;
    out.push({ x: b.x + side.x * off, z: b.z + side.z * off, w, d, rot: Math.atan2(dir.x, dir.z) + (rnd() - 0.5) * 0.5 });
    if (rnd() < 0.3) {
      const s = (rnd() < 0.5 ? -1 : 1) * (w * 0.5 + 0.3);
      out.push({ x: b.x + side.x * s, z: b.z + side.z * s + 0.1, w: 0.36 + rnd() * 0.12, d: 0.32 + rnd() * 0.1, rot: rnd() * 6.28 });
    }
    nextAt = travelled + d + 0.16 + rnd() * 0.1;
  }
  return out;
};

/** The flagstones of a layout, each sunk a little into the ground, as one instanced mesh. */
export const flagstones = (flags: Flag[], material: THREE.Material, groundAt: (x: number, z: number) => number, seed = 5): THREE.InstancedMesh => {
  const inst = new THREE.InstancedMesh(flagstoneGeometry(seed), material, flags.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3();
  flags.forEach((f, i) => {
    pos.set(f.x, groundAt(f.x, f.z) + 0.06, f.z);
    q.setFromEuler(new THREE.Euler(0, f.rot, 0));
    sc.set(f.w, 1, f.d);
    m.compose(pos, q, sc);
    inst.setMatrixAt(i, m);
  });
  inst.castShadow = true;
  inst.receiveShadow = true;
  inst.raycast = () => {};
  return inst;
};

/**
 * A dry-stone wall: flat stones laid in courses, each course offset from the last, a row of
 * coping stones set on edge along the top, and no two stones quite the same grey. Runs from a
 * to b, one instanced mesh.
 */
export const dryStoneWall = (a: THREE.Vector3, b: THREE.Vector3, height: number, material: THREE.Material, groundAt: (x: number, z: number) => number, seed = 3): THREE.InstancedMesh => {
  const rnd = seeded(seed);
  const len = a.distanceTo(b);
  const dir = b.clone().sub(a).normalize();
  const side = new THREE.Vector3(-dir.z, 0, dir.x);
  const yaw = Math.atan2(dir.x, dir.z);
  const courseH = 0.17;
  const courses = Math.max(2, Math.round(height / courseH));
  const items: { t: number; y: number; w: number; h: number; d: number; tilt: number; lean: number; out: number; up: boolean }[] = [];
  for (let c = 0; c < courses; c++) {
    let t = (c % 2) * 0.18 + rnd() * 0.08;
    while (t < len) {
      const w = 0.3 + rnd() * 0.28;
      if (t + w > len + 0.1) break;
      // the wall is two stones deep: a stone on the lane side, and one on the garden side
      items.push({ t: t + w / 2, y: c * courseH + courseH / 2, w, h: courseH * (0.8 + rnd() * 0.35), d: 0.22 + rnd() * 0.08, tilt: (rnd() - 0.5) * 0.1, lean: (rnd() - 0.5) * 0.08, out: 0.11 + rnd() * 0.04, up: false });
      items.push({ t: t + w / 2 + 0.1, y: c * courseH + courseH / 2, w: w * (0.8 + rnd() * 0.3), h: courseH * (0.8 + rnd() * 0.35), d: 0.22 + rnd() * 0.08, tilt: (rnd() - 0.5) * 0.1, lean: (rnd() - 0.5) * 0.08, out: -0.11 - rnd() * 0.04, up: false });
      t += w + 0.025;
    }
  }
  // coping: thin stones on edge along the top, leaning a little the same way
  const copeW = 0.09;
  for (let t = 0.05; t < len - 0.1; t += copeW + 0.03 + rnd() * 0.02) {
    items.push({ t: t + copeW / 2, y: courses * courseH + 0.12, w: copeW, h: 0.26 + rnd() * 0.06, d: 0.34 + rnd() * 0.06, tilt: 0.18 + (rnd() - 0.5) * 0.15, lean: (rnd() - 0.5) * 0.1, out: 0, up: true });
  }
  const geo = new RoundedBoxGeometry(1, 1, 1, 3, 0.2);
  const inst = new THREE.InstancedMesh(geo, material, items.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
  // the ground under the wall runs on a curve; each stone takes the height under its own spot
  const baseAt = (t: number) => groundAt(a.x + dir.x * t, a.z + dir.z * t) - 0.06;
  items.forEach((s, i) => {
    pos.copy(a).addScaledVector(dir, s.t).addScaledVector(side, s.out);
    pos.y = baseAt(s.t) + s.y;
    q.setFromEuler(new THREE.Euler(s.lean, yaw + (s.up ? s.tilt : 0), s.up ? 0 : s.tilt, 'YXZ'));
    sc.set(s.w, s.h, s.d);
    m.compose(pos, q, sc);
    inst.setMatrixAt(i, m);
    // warm greys, the odd stone browner or greener with lichen
    const lichen = rnd() < 0.18;
    col.setHSL(lichen ? 0.16 : 0.08, lichen ? 0.22 : 0.06 + rnd() * 0.08, 0.58 + rnd() * 0.24);
    inst.setColorAt(i, col);
  });
  inst.castShadow = true;
  inst.receiveShadow = true;
  inst.raycast = () => {};
  return inst;
};
