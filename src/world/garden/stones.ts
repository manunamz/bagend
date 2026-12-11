import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// The hard stuff of the garden: dry-stone walls laid in courses, the flagstones of the path and
// the big slabs set as steps up the bank to the door, and the odd rock. Each wall or path is an
// instanced draw or two.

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
 * a moss tint worked into its vertex colours toward the rim. The top is at y 0, the body below,
 * `thick` deep. A path stone keeps a domed underside, since only its top shows; a step is a
 * block, its sides going straight down to a flat bed, so the riser under its front edge reads
 * as a stone's edge and not as a bowl.
 */
export const flagstoneGeometry = (seed = 1, thick = 0.18, block = false): THREE.BufferGeometry => {
  const raw = new THREE.IcosahedronGeometry(0.5, 2);
  const geo = mergeVertices(raw, 1e-4);
  const p = geo.getAttribute('position') as THREE.BufferAttribute;
  const rnd = seeded(seed);
  const bumps = [rnd() * 6.28, rnd() * 6.28, rnd() * 6.28];
  const colors = new Float32Array(p.count * 3);
  const grey = new THREE.Color('#a8a08f'), moss = new THREE.Color('#7a9150'), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), z = p.getZ(i);
    const y = p.getY(i);
    const a = Math.atan2(z, x);
    // the outline wanders in and out round the rim, and the top is not quite level
    const k = 0.86 + 0.1 * Math.sin(a * 3 + bumps[0]) + 0.06 * Math.sin(a * 5 + bumps[1]) + 0.04 * Math.cos(a * 2 + bumps[2]);
    const depth = Math.max(0, -y / 0.5);
    let ny: number;
    if (y > 0) ny = y * (0.13 + 0.02 * Math.sin(x * 9 + bumps[0]) * Math.cos(z * 7 + bumps[1])) - 0.06;
    else if (block) {
      ny = -0.06 - depth * thick;
      const r = Math.hypot(x, z);
      if (r > 1e-3) {
        const rr = Math.max(r, 0.5 * (1 - 0.1 * depth));
        x = (x / r) * rr;
        z = (z / r) * rr;
      }
    } else ny = y * thick - 0.06;
    p.setXYZ(i, x * k, ny, z * k);
    const rim = Math.min(1, Math.hypot(x * k, z * k) / 0.45);
    // moss creeps over the rim of a path stone; on a step it keeps to the foot of the riser
    const mossy = Math.max(0, rim - 0.55) * 1.6 * (0.5 + rnd() * 0.5) * (block ? 0.25 + 0.5 * depth : 1);
    c.copy(grey).lerp(moss, mossy);
    c.multiplyScalar(0.9 + rnd() * 0.2);
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
};

/** One stone of a path: where it lies, its size and turn, and for a step the height of its tread. */
export type Flag = { x: number; z: number; w: number; d: number; rot: number; step?: boolean; y?: number };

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

/**
 * The stones of the way down a bank: along the line, wherever the ground is level enough, path
 * stones a stride apart as `flagLayout` lays them; wherever it falls, big slabs set as steps,
 * each with its tread level at the ground along its back edge and its front standing proud as
 * the riser, the next laid as soon as the ground has fallen a riser's worth below the last.
 * Nothing is laid within `keep` of a z in `clear`, so a gate can stand on bare ground.
 */
export const stairLayout = (points: THREE.Vector3[], groundAt: (x: number, z: number) => number, seed = 5, clear: number[] = [], keep = 0.5): Flag[] => {
  const rnd = seeded(seed);
  const out: Flag[] = [];
  let since = 10, lastTop = Infinity;
  const dir = new THREE.Vector3(), side = new THREE.Vector3();
  for (let k = 1; k < points.length; k++) {
    const a = points[k - 1], b = points[k];
    since += a.distanceTo(b);
    if (clear.some((z) => Math.abs(b.z - z) < keep)) continue;
    dir.set(b.x - a.x, 0, b.z - a.z).normalize();
    side.set(-dir.z, 0, dir.x);
    const drop = groundAt(b.x - dir.x * 0.3, b.z - dir.z * 0.3) - groundAt(b.x + dir.x * 0.3, b.z + dir.z * 0.3);
    const rot = Math.atan2(dir.x, dir.z);
    if (drop > 0.06) {
      const d = 0.68 + rnd() * 0.12;
      const top = groundAt(b.x - dir.x * d * 0.42, b.z - dir.z * d * 0.42) + 0.04;
      if (since < 0.46 || (top > lastTop - 0.15 && since < 0.85)) continue;
      const off = (rnd() - 0.5) * 0.12;
      out.push({ x: b.x + side.x * off, z: b.z + side.z * off, w: 1.35 + rnd() * 0.3, d, rot: rot + (rnd() - 0.5) * 0.2, step: true, y: top });
      lastTop = top;
      since = 0;
    } else {
      if (since < 0.78) continue;
      const w = 0.72 + rnd() * 0.26, d = 0.56 + rnd() * 0.18;
      const off = (rnd() - 0.5) * 0.2;
      out.push({ x: b.x + side.x * off, z: b.z + side.z * off, w, d, rot: rot + (rnd() - 0.5) * 0.5 });
      if (rnd() < 0.3) {
        const s = (rnd() < 0.5 ? -1 : 1) * (w * 0.5 + 0.3);
        out.push({ x: b.x + side.x * s, z: b.z + side.z * s + 0.1, w: 0.36 + rnd() * 0.12, d: 0.32 + rnd() * 0.1, rot: rnd() * 6.28 });
      }
      lastTop = groundAt(b.x, b.z) + 0.06;
      since = 0.78 - d - 0.16 - rnd() * 0.1;
    }
  }
  return out;
};

/**
 * The stones of a layout as instanced meshes, the path stones sunk a little into the ground and
 * the steps set at the height of their treads, in one group.
 */
export const flagstones = (flags: Flag[], material: THREE.Material, groundAt: (x: number, z: number) => number, seed = 5): THREE.Group => {
  const g = new THREE.Group();
  const rnd = seeded(seed + 7);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
  [flags.filter((f) => !f.step), flags.filter((f) => f.step)].forEach((list, kind) => {
    if (!list.length) return;
    const inst = new THREE.InstancedMesh(flagstoneGeometry(seed + kind, kind ? 0.5 : 0.18, kind === 1), material, list.length);
    list.forEach((f, i) => {
      pos.set(f.x, f.y ?? groundAt(f.x, f.z) + 0.06, f.z);
      q.setFromEuler(new THREE.Euler(0, f.rot, 0));
      sc.set(f.w, 1, f.d);
      m.compose(pos, q, sc);
      inst.setMatrixAt(i, m);
      // no two stones from the same bed: most warm, a few bluer, some a shade darker
      col.setHSL(rnd() < 0.3 ? 0.58 : 0.07 + rnd() * 0.05, 0.03 + rnd() * 0.07, 0.74 + rnd() * 0.2);
      inst.setColorAt(i, col);
    });
    inst.castShadow = true;
    inst.receiveShadow = true;
    inst.raycast = () => {};
    g.add(inst);
  });
  return g;
};

/**
 * A dry-stone wall: flat stones laid in courses, no two the same length or quite the same grey,
 * two stones deep over a dark hearting so the joints show shade and never sky, a row of coping
 * stones set on edge along the top, and moss creeping over the top course. Runs from a to b,
 * one instanced mesh.
 */
export const dryStoneWall = (a: THREE.Vector3, b: THREE.Vector3, height: number, material: THREE.Material, groundAt: (x: number, z: number) => number, seed = 3): THREE.InstancedMesh => {
  const rnd = seeded(seed);
  const len = a.distanceTo(b);
  const dir = b.clone().sub(a).normalize();
  const side = new THREE.Vector3(-dir.z, 0, dir.x);
  // the turn that lays a stone's length along the wall
  const yaw = Math.atan2(-dir.z, dir.x);
  const courseH = 0.125;
  const courses = Math.max(3, Math.round(height / courseH));
  const top = courses * courseH;
  type Stone = { t: number; y: number; w: number; h: number; d: number; tilt: number; lean: number; out: number; up: boolean; moss: number; dark: boolean };
  const items: Stone[] = [];
  // the hearting: the rubble core, in short dark lengths that each take the ground under them
  for (let t = 0; t < len; t += 1.0) {
    const w = Math.min(1.0, len - t);
    items.push({ t: t + w / 2, y: top / 2, w, h: top - 0.02, d: 0.2, tilt: 0, lean: 0, out: 0, up: false, moss: 0, dark: true });
  }
  // each face is coursed on its own, the joints of one course falling over the middles of the
  // last; stones run two to one in length and a third as tall as they are long
  [1, -1].forEach((face) => {
    for (let c = 0; c < courses; c++) {
      let t = rnd() * 0.3;
      let w = 0;
      while (t < len) {
        w = 0.22 + rnd() * 0.26;
        if (t + w > len) {
          w = len - t;
          if (w < 0.1) break;
        }
        const moss = c === courses - 1 ? 0.3 + rnd() * 0.5 : c === courses - 2 ? rnd() * 0.25 : 0;
        items.push({ t: t + w / 2, y: c * courseH + courseH / 2, w, h: courseH * (0.9 + rnd() * 0.1), d: 0.2 + rnd() * 0.07, tilt: (rnd() - 0.5) * 0.05, lean: (rnd() - 0.5) * 0.06, out: face * (0.115 + rnd() * 0.03), up: false, moss, dark: false });
        t += w + 0.012;
      }
    }
  });
  // coping: thin stones on edge along the top, leaning a little the same way
  for (let t = 0.04; t < len - 0.1; ) {
    const w = 0.08 + rnd() * 0.03;
    const h = 0.24 + rnd() * 0.06;
    items.push({ t: t + w / 2, y: top + h / 2 - 0.02, w, h, d: 0.3 + rnd() * 0.06, tilt: 0.18 + (rnd() - 0.5) * 0.14, lean: (rnd() - 0.5) * 0.1, out: 0, up: true, moss: 0.2 + rnd() * 0.4, dark: false });
    t += w + 0.018 + rnd() * 0.012;
  }
  const geo = new RoundedBoxGeometry(1, 1, 1, 2, 0.1);
  const inst = new THREE.InstancedMesh(geo, material, items.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
  const mossC = new THREE.Color().setHSL(0.21, 0.42, 0.36);
  // the ground under the wall runs on a curve; each stone takes the height under its own spot
  const baseAt = (t: number) => groundAt(a.x + dir.x * t, a.z + dir.z * t) - 0.06;
  items.forEach((s, i) => {
    pos.copy(a).addScaledVector(dir, s.t).addScaledVector(side, s.out);
    pos.y = baseAt(s.t) + s.y;
    q.setFromEuler(new THREE.Euler(s.lean, yaw + (s.up ? s.tilt : 0), s.up ? 0 : s.tilt, 'YXZ'));
    sc.set(s.w, s.h, s.d);
    m.compose(pos, q, sc);
    inst.setMatrixAt(i, m);
    if (s.dark) {
      col.setHSL(0.08, 0.1, 0.1);
    } else {
      // warm greys from pale to dark, a browner stone here and there, lichen on a few, and moss
      // on the course under the coping
      const lichen = rnd() < 0.14;
      col.setHSL(lichen ? 0.19 : 0.06 + rnd() * 0.05, lichen ? 0.2 : 0.06 + rnd() * 0.1, 0.4 + rnd() * 0.34);
      col.lerp(mossC, s.moss * 0.7);
    }
    inst.setColorAt(i, col);
  });
  inst.castShadow = true;
  inst.receiveShadow = true;
  inst.raycast = () => {};
  return inst;
};
