import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import { slab } from '../build';
import { M } from '../materials';
import { Collider, box } from '../types';
import { Arch, archOf, DESK_WINDOW, faces, heightAtInset, insetAt, isHall, Opening, PLATE_DEPTH, RIB_STEP, Room, roomAt, ROOMS, sectionNormal, T, vaultAt, Wall, WALLS } from './plan';
import { S, sized } from './surfaces';

// The shell of the hole: the floors, the vaults with their ribs, the thick walls with their doorways
// and windows cut and lined in oak, and the shade baked into all of it once the rooms are furnished.
// Each room is a round-cornered tunnel: its walls curve into the vault through a cove, its vertical
// corners are rounded in plan, and the vault closes with rounded ends.

/** What the shell builders need of the hole. */
export interface ShellCtx {
  scene: THREE.Scene;
  /** the ribs, plates, ridges, dado and posts of every room, baked into a few meshes at the end */
  shell: THREE.Group;
  colliders: Collider[];
  cellarPlasterMat: THREE.MeshStandardMaterial;
  cellarWallMat: THREE.MeshStandardMaterial;
  /** a plainer, faster shell for phones and software renderers: a quarter of the segments, no baked shade */
  lite?: boolean;
}

/** How much coarser the lite shell is: every density below is divided by this. */
const coarse = (): number => (ctx?.lite ? 4 : 1);
/** A segment count, coarsened in lite mode but never below six. */
const seg = (n: number): number => Math.max(6, Math.round(n / coarse()));

/** The height the plaster corners begin to round in the panelled rooms: just over the cap rail. */
const ROUND_FROM = 0.98;
/** The underside of the lintels over the hall doorways: a hobbit passes, a wizard stoops. */
const LINTEL_Y = 1.38;
const LINTEL_H = 0.22;

/** Kept from buildRoom for the bake, which runs once the rooms are furnished. */
let ctx: ShellCtx | null = null;

/**
 * Cuts every triangle of a non-indexed geometry along horizontal planes `step` apart, so a tall
 * wall face carries vertices all the way up for the baked shade; the triangles' uvs are redrawn
 * from their positions afterwards by the caller.
 */
const sliceAcross = (geo: THREE.BufferGeometry, step: number): THREE.BufferGeometry => {
  const src = geo.index ? geo.toNonIndexed() : geo;
  const pa = src.getAttribute('position') as THREE.BufferAttribute;
  const na = src.getAttribute('normal') as THREE.BufferAttribute;
  const pos: number[] = [], nrm: number[] = [];
  type P = [number, number, number];
  const clip = (poly: P[], keep: (p: P) => number): P[] => {
    const out: P[] = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const da = keep(a), db = keep(b);
      if (da >= 0) out.push(a);
      if ((da >= 0) !== (db >= 0)) {
        const t = da / (da - db);
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
      }
    }
    return out;
  };
  for (let i = 0; i < pa.count; i += 3) {
    const tri: P[] = [0, 1, 2].map((k) => [pa.getX(i + k), pa.getY(i + k), pa.getZ(i + k)]);
    const n = [na.getX(i), na.getY(i), na.getZ(i)];
    const y0 = Math.min(tri[0][1], tri[1][1], tri[2][1]), y1 = Math.max(tri[0][1], tri[1][1], tri[2][1]);
    const bands = Math.max(1, Math.ceil((y1 - y0) / step));
    for (let b = 0; b < bands; b++) {
      const lo = y0 + ((y1 - y0) * b) / bands, hi = y0 + ((y1 - y0) * (b + 1)) / bands;
      let poly = bands === 1 ? tri : clip(clip(tri, (p) => p[1] - lo), (p) => hi - p[1]);
      if (poly.length < 3) continue;
      for (let k = 1; k < poly.length - 1; k++) {
        pos.push(...poly[0], ...poly[k], ...poly[k + 1]);
        nrm.push(...n, ...n, ...n);
      }
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  return out;
};

/**
 * A rib that follows a vault: a flat-faced oak board swept along the profile, `width` along the
 * room and `depth` proud of the plaster, its back buried a little in it. Three strips (the face
 * and the two sides) with their own vertices, so the edges stay crisp.
 */
const ribGeometry = (profile: THREE.Vector2[], width: number, depth: number): THREE.BufferGeometry => {
  const n = profile.length;
  const pts = profile.map((p, i) => {
    const a = profile[Math.max(0, i - 1)], b = profile[Math.min(n - 1, i + 1)];
    const t = new THREE.Vector2(b.x - a.x, b.y - a.y).normalize();
    return { p, nrm: new THREE.Vector2(-t.y, t.x) };
  });
  const inner = (k: typeof pts[0], z: number) => [k.p.x + k.nrm.x * depth, k.p.y + k.nrm.y * depth, z];
  const outer = (k: typeof pts[0], z: number) => [k.p.x - k.nrm.x * 0.03, k.p.y - k.nrm.y * 0.03, z];
  const strips: [(k: typeof pts[0]) => number[], (k: typeof pts[0]) => number[]][] = [
    [(k) => inner(k, -width / 2), (k) => inner(k, width / 2)],
    [(k) => outer(k, -width / 2), (k) => inner(k, -width / 2)],
    [(k) => inner(k, width / 2), (k) => outer(k, width / 2)],
  ];
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  let base = 0;
  for (const [A, B] of strips) {
    let len = 0;
    pts.forEach((k, i) => {
      if (i > 0) len += k.p.distanceTo(pts[i - 1].p);
      pos.push(...A(k), ...B(k));
      uv.push(len, 0, len, 0.2);
    });
    for (let i = 0; i < n - 1; i++) {
      const a = base + i * 2, b = a + 1, c = a + 2, d = a + 3;
      idx.push(a, b, c, b, d, c);
    }
    base += n * 2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
};

/** The room's clear extents: half its length along the vault and the arch across it. */
const extents = (r: Room): { a: Arch; L: number; cx: number; cz: number } => {
  const f = faces(r);
  const a = archOf(r);
  const L = (r.along === 'x' ? f.x1 - f.x0 : f.z1 - f.z0) / 2;
  return { a, L, cx: (f.x0 + f.x1) / 2, cz: (f.z0 + f.z1) / 2 };
};

/**
 * The section of the vault at `u` along the room, as a rib would follow it: the full arch down the
 * middle, and toward the ends a lower arch whose crown runs flat under the rounded end of the vault.
 */
const ribProfile = (r: Room, a: Arch, L: number, u: number): THREE.Vector2[] => {
  const half = a.half;
  const ys: number[] = [];
  const yj = a.wall + a.rc * Math.sin(a.junction);
  for (let k = 1; k <= 12; k++) ys.push(a.wall + a.rc * Math.sin((a.junction * k) / 12));
  for (let k = 1; k <= 16; k++) ys.push(yj + ((a.peak - yj) * k) / 16);
  const side: THREE.Vector2[] = [new THREE.Vector2(half + 0.02, a.wall - 0.04), new THREE.Vector2(half, a.wall)];
  let top: THREE.Vector2 | null = null;
  const au = Math.abs(u);
  for (const y of ys) {
    const i = insetAt(a, y);
    const b = L - i, rho = Math.max(r.corner - i, 0);
    let x: number;
    if (au <= b - rho) x = half - i;
    else if (au <= b) x = half - i - rho + Math.sqrt(Math.max(0, rho * rho - (au - (b - rho)) * (au - (b - rho))));
    else {
      // the end of the vault passes over this rib: it runs flat under it from here
      const is = L - au;
      const ys2 = heightAtInset(a, is);
      const rs = Math.max(r.corner - is, 0);
      top = new THREE.Vector2(Math.max(0, half - is - rs), ys2);
      break;
    }
    side.push(new THREE.Vector2(x, y));
  }
  if (top) side.push(top);
  const last = side[side.length - 1];
  const out = [...side];
  // across the crown and down the other side; a crown at the very ridge needs no second point
  const mirror = side.slice(0, last.x < 0.01 ? -1 : undefined).reverse();
  for (const p of mirror) out.push(new THREE.Vector2(-p.x, p.y));
  return out;
};

/** The world position of a point of a room given along and across the vault. */
const at = (r: Room, cx: number, cz: number, u: number, v: number): [number, number] => (r.along === 'x' ? [cx + u, cz + v] : [cx + v, cz + u]);

export const buildRoom = (h: ShellCtx, r: Room): void => {
  ctx = h;
  const s = h.scene;
  const w = r.x1 - r.x0, d = r.z1 - r.z0;
  const base = r.floor === 'parquet' ? S.parquet() : r.floor === 'tiles' ? M.tiles() : r.floor === 'flags' ? S.flags() : r.floor === 'stone' ? S.cellarFlags() : S.boards();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d, Math.ceil(w / (0.25 * coarse())), Math.ceil(d / (0.25 * coarse()))), sized(base, w / 2, d / 2));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set((r.x0 + r.x1) / 2, 0, (r.z0 + r.z1) / 2);
  floor.receiveShadow = true;
  floor.userData.shell = true;
  s.add(floor);
  const { a, L, cx, cz } = extents(r);
  const oak = M.oak();
  // close-set oak ribs across the vault, as the film's rooms have, springing from the wall plates
  // and following the vault down through the cove; the ones toward the ends run lower and flatter
  // under the rounded end of the vault
  const length = L * 2;
  const count = Math.max(1, Math.floor((length - 0.25) / RIB_STEP));
  const start = -((count - 1) / 2) * RIB_STEP;
  const ribGeos = new Map<string, THREE.BufferGeometry>();
  for (let i = 0; i < count; i++) {
    const u = start + i * RIB_STEP;
    if (Math.abs(u) > L - r.corner - 0.08) continue;
    const key = (Math.abs(u) <= L - a.half ? 'mid' : Math.abs(u).toFixed(3));
    let geo = ribGeos.get(key);
    if (!geo) {
      geo = ribGeometry(ribProfile(r, a, L, u), 0.1, 0.12);
      ribGeos.set(key, geo);
    }
    const rib = new THREE.Mesh(geo, oak);
    rib.castShadow = true;
    rib.receiveShadow = true;
    if (r.along === 'x') { rib.rotation.y = Math.PI / 2; rib.position.set(cx + u, 0, cz); }
    else rib.position.set(cx, 0, cz + u);
    h.shell.add(rib);
  }
  // the ridge beam, along the flat of the crown between the rounded ends
  const ridge = length - 2 * a.half;
  if (ridge > 0.4) {
    const beam = slab(r.along === 'x' ? ridge : 0.13, 0.13, r.along === 'x' ? 0.13 : ridge, oak, cx, r.peak - 0.09, cz);
    beam.receiveShadow = true;
    h.shell.add(beam);
  }
  // the thick wall plates the ribs spring from, along every face between the rounded corners,
  // cut where a doorway's ring rises through them
  const plateDepth = PLATE_DEPTH + 0.02;
  for (const side of [-1, 1] as const) {
    for (const across of [false, true]) {
      // the face: along the vault at v = side * half, or across it at u = side * L
      const runHalf = across ? a.half : L;
      const cuts: [number, number][] = [];
      for (const wd of WALLS) {
        const dx = wd.x1 - wd.x0, dz = wd.z1 - wd.z0;
        const len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len;
        for (const o of wd.openings) {
          if (o.kind === 'window') continue;
          const ox = wd.x0 + ux * o.at, oz = wd.z0 + uz * o.at;
          // is this opening on this face?
          const [fx, fz] = at(r, cx, cz, across ? side * (L + T / 2) : 0, across ? 0 : side * (a.half + T / 2));
          const onFace = across ? (r.along === 'x' ? Math.abs(ox - fx) < 0.02 : Math.abs(oz - fz) < 0.02) : (r.along === 'x' ? Math.abs(oz - fz) < 0.02 : Math.abs(ox - fx) < 0.02);
          if (!onFace) continue;
          const along = across ? (r.along === 'x' ? oz - cz : ox - cx) : (r.along === 'x' ? ox - cx : oz - cz);
          if (Math.abs(along) > runHalf + 0.5) continue;
          const top = o.kind === 'round' ? o.cy + o.r : o.top;
          if (top + 0.17 < r.wall - 0.08) continue;
          const half = (o.kind === 'round' ? o.r : o.w / 2) + 0.2;
          cuts.push([along - half, along + half]);
        }
      }
      let pieces: [number, number][] = [[-runHalf + r.corner, runHalf - r.corner]];
      for (const [c0, c1] of cuts) {
        const next: [number, number][] = [];
        for (const [p0, p1] of pieces) {
          if (c1 <= p0 || c0 >= p1) { next.push([p0, p1]); continue; }
          if (c0 > p0) next.push([p0, c0]);
          if (c1 < p1) next.push([c1, p1]);
        }
        pieces = next;
      }
      for (const [p0, p1] of pieces) {
        if (p1 - p0 < 0.12) continue;
        const mid = (p0 + p1) / 2, len = p1 - p0;
        // the plate lies against the face the run is on: across the vault for the long faces,
        // along it for the end faces
        const off = side * ((across ? L : a.half) - plateDepth / 2 + 0.02);
        const [px, pz] = across ? at(r, cx, cz, off, mid) : at(r, cx, cz, mid, off);
        const alongX = across ? r.along !== 'x' : r.along === 'x';
        const plate = slab(alongX ? len : plateDepth, 0.16, alongX ? plateDepth : len, oak, px, r.wall, pz);
        plate.receiveShadow = true;
        h.shell.add(plate);
      }
    }
  }
};

/** A tube swept along a path in the xy plane, round in section, at z. */
const sweep = (path: THREE.Vector2[], radius: number, z: number, closed: boolean, radial = seg(10)): THREE.BufferGeometry => {
  const n = path.length;
  const pos: number[] = [], nrm: number[] = [], uv: number[] = [], idx: number[] = [];
  let len = 0;
  for (let i = 0; i < n; i++) {
    const p = path[i];
    const a = path[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = path[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    const t = new THREE.Vector2(b.x - a.x, b.y - a.y).normalize();
    const side = new THREE.Vector2(-t.y, t.x);
    if (i > 0) len += p.distanceTo(path[i - 1]);
    for (let k = 0; k <= radial; k++) {
      const ang = (k / radial) * Math.PI * 2;
      const nx = side.x * Math.cos(ang), ny = side.y * Math.cos(ang), nz = Math.sin(ang);
      pos.push(p.x + nx * radius, p.y + ny * radius, z + nz * radius);
      nrm.push(nx, ny, nz);
      uv.push(len, k / radial);
    }
  }
  const rings = closed ? n : n - 1;
  for (let i = 0; i < rings; i++) {
    const i2 = closed ? (i + 1) % n : i + 1;
    for (let k = 0; k < radial; k++) {
      const a = i * (radial + 1) + k, b = a + 1, c = i2 * (radial + 1) + k, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
};

/**
 * A strip through the wall's thickness along an outline in the wall's xy plane, facing into the
 * opening: the planked reveal of a door tunnel. The outline's `inward` normals point into the hole.
 */
const reveal = (outline: { p: THREE.Vector2; inward: THREE.Vector2 }[], depth: number, scale: number): THREE.BufferGeometry => {
  const pos: number[] = [], nrm: number[] = [], uv: number[] = [], idx: number[] = [];
  let len = 0;
  const steps = 3;
  outline.forEach((o, i) => {
    if (i > 0) len += o.p.distanceTo(outline[i - 1].p);
    for (let k = 0; k <= steps; k++) {
      const z = -depth / 2 + (k / steps) * depth;
      pos.push(o.p.x, o.p.y, z);
      nrm.push(o.inward.x, o.inward.y, 0);
      uv.push(len / scale, (k / steps) * depth / scale);
    }
  });
  for (let i = 0; i < outline.length - 1; i++) {
    for (let k = 0; k < steps; k++) {
      const a = i * (steps + 1) + k, b = a + 1, c = (i + 1) * (steps + 1) + k, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
};

/** The outline of an opening in the wall's plane, offset outward by `off`, with normals pointing into it. */
const outlineOf = (o: Opening, off: number): { p: THREE.Vector2; inward: THREE.Vector2 }[] => {
  const pts: { p: THREE.Vector2; inward: THREE.Vector2 }[] = [];
  if (o.kind === 'round' || o.kind === 'window') {
    const R = o.r + off;
    const whole = o.r <= o.cy - 0.01 || o.kind === 'window';
    // a doorway cut by the floor starts and ends where its circle meets it
    const a0 = whole ? -Math.PI / 2 : Math.asin((0.01 - o.cy) / R);
    const a1 = whole ? Math.PI * 1.5 : Math.PI - a0;
    const n = 56;
    for (let k = 0; k <= n; k++) {
      const a = a0 + ((a1 - a0) * k) / n;
      pts.push({ p: new THREE.Vector2(o.at + Math.cos(a) * R, o.cy + Math.sin(a) * R), inward: new THREE.Vector2(-Math.cos(a), -Math.sin(a)) });
    }
    return pts;
  }
  const hw = o.w / 2 + off, rise = o.top - o.straight + off;
  pts.push({ p: new THREE.Vector2(o.at - hw, 0.0), inward: new THREE.Vector2(1, 0) });
  pts.push({ p: new THREE.Vector2(o.at - hw, o.straight), inward: new THREE.Vector2(1, 0) });
  const n = 28;
  for (let k = 1; k < n; k++) {
    const a = Math.PI - (Math.PI * k) / n;
    const nx = Math.cos(a) * rise, ny = Math.sin(a) * hw;
    const l = Math.hypot(nx, ny) || 1;
    pts.push({ p: new THREE.Vector2(o.at + Math.cos(a) * hw, o.straight + Math.sin(a) * rise), inward: new THREE.Vector2(-nx / l, -ny / l) });
  }
  pts.push({ p: new THREE.Vector2(o.at + hw, o.straight), inward: new THREE.Vector2(-1, 0) });
  pts.push({ p: new THREE.Vector2(o.at + hw, 0.0), inward: new THREE.Vector2(-1, 0) });
  return pts;
};

/** A solid with a quadrilateral plan and its own top heights at each corner: the jambs of the window embrasures. */
const hull = (plan: [number, number][], y0: number, tops: number[], material: THREE.Material): THREE.Mesh => {
  const pos: number[] = [], idx: number[] = [];
  const quad = (a: number[], b: number[], c: number[], d: number[]) => {
    const base = pos.length / 3;
    pos.push(...a, ...b, ...c, ...d);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  const lo = plan.map(([x, z]) => [x, y0, z]), hi = plan.map(([x, z], i) => [x, tops[i], z]);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    quad(lo[i], lo[j], hi[j], hi[i]);
  }
  quad(hi[0], hi[1], hi[2], hi[3]);
  quad(lo[3], lo[2], lo[1], lo[0]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(pos.filter((_, i) => i % 3 !== 2).map((v) => v * 0.6), 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, material);
  m.receiveShadow = true;
  m.castShadow = true;
  return m;
};

/** A thick wall with its doorways and windows cut, its openings lined in oak, its top hidden in the vaults either side. */
export const buildWall = (h: ShellCtx, wd: Wall): void => {
  const dx = wd.x1 - wd.x0, dz = wd.z1 - wd.z0;
  const len = Math.hypot(dx, dz);
  const ux = dx / len, uz = dz / len;
  const ry = -Math.atan2(uz, ux);
  const toWorld = (u: number, n: number): [number, number] => [wd.x0 + ux * u - uz * n, wd.z0 + uz * u + ux * n];
  // the wall rises well into the coves, which hide its top from both rooms
  const topAt = (u: number): number => {
    const [x, z] = toWorld(u, 0);
    return Math.max(1.2, ...ROOMS.map((r) => vaultAt(r, x, z))) + 0.6;
  };
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  // both long edges are stepped, so the face triangulates into strips that the slicing below
  // can cut into cells dense enough for the baked shade
  const steps = Math.max(4, Math.round(len * 2));
  for (let i = 1; i <= steps; i++) shape.lineTo((i / steps) * len, 0);
  for (let i = steps; i >= 0; i--) {
    const u = (i / steps) * len;
    shape.lineTo(u, topAt(u));
  }
  shape.closePath();
  for (const o of wd.openings) {
    const path = new THREE.Path();
    if (o.kind === 'window') {
      path.absarc(o.at, o.cy, o.r, 0, Math.PI * 2, true);
    } else if (o.kind === 'arch') {
      path.moveTo(o.at - o.w / 2, 0.01);
      path.lineTo(o.at - o.w / 2, o.straight);
      path.absellipse(o.at, o.straight, o.w / 2, o.top - o.straight, Math.PI, 0, true, 0);
      path.lineTo(o.at + o.w / 2, 0.01);
      path.closePath();
    } else if (o.r <= o.cy - 0.01) {
      path.absarc(o.at, o.cy, o.r, 0, Math.PI * 2, true);
    } else {
      const a0 = Math.asin((0.01 - o.cy) / o.r);
      path.absarc(o.at, o.cy, o.r, Math.PI - a0, a0 + Math.PI * 2, true);
      path.closePath();
    }
    shape.holes.push(path);
  }
  let geo: THREE.BufferGeometry = new THREE.ExtrudeGeometry(shape, { depth: T, bevelEnabled: false, curveSegments: 48 });
  geo.translate(0, 0, -T / 2);
  // dense enough for the baked shade to run down it
  geo = sliceAcross(geo, 0.38 * coarse());
  const uvs = geo.getAttribute('uv') as THREE.BufferAttribute;
  const ps = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < ps.count; i++) uvs.setXY(i, ps.getX(i) * 0.5, ps.getY(i) * 0.5);
  // a wall with a cellar on either side of it is cellar wall, cooler and greyer, from both sides
  const cellar = [0.2, 0.5, 0.8].some((f) => [-1, 1].some((side) => roomAt(...toWorld(len * f, side * (T / 2 + 0.25)))?.floor === 'stone'));
  const m = new THREE.Mesh(geo, cellar ? h.cellarWallMat : S.wallPlaster());
  m.position.set(wd.x0, 0, wd.z0);
  m.rotation.y = ry;
  m.receiveShadow = true;
  m.castShadow = true;
  m.userData.shell = true;
  h.scene.add(m);
  // everything that dresses the openings is built in the wall's own frame
  const frame = new THREE.Group();
  frame.position.set(wd.x0, 0, wd.z0);
  frame.rotation.y = ry;
  h.shell.add(frame);
  const oak = M.oak(), dark = M.darkOak();
  const shadowed = <Q extends THREE.Object3D>(o: Q): Q => { o.traverse((c) => { (c as THREE.Mesh).receiveShadow = true; }); return o; };
  const roomOn = (u: number, side: 1 | -1): Room | undefined => roomAt(...toWorld(u, side * (T / 2 + 0.3)));
  const front = wd.z0 === -0.4 && wd.z1 === -0.4;
  for (const o of wd.openings) {
    if (o.kind === 'window') {
      // the round windows sit deep in a thick wall: a splayed embrasure projects into the room
      // with a wide oak sill on brackets; the pane and the view beyond stay where they are
      const side: 1 | -1 = roomOn(o.at, 1) ? 1 : -1;
      const room = roomOn(o.at, side);
      if (!room) continue;
      const face = side * T / 2;
      const sillY = o.cy - o.r - 0.12;
      const deep = o.r >= 0.35;
      const reach = deep ? o.r + 0.62 : o.r + 0.3;
      // Bilbo's desk stands under the study window with its gallery of pigeon-holes against the
      // wall: there the sill stays shallow and the jambs begin above the gallery
      const [wx] = toWorld(o.at, 0);
      const desk = front && Math.abs(wx - DESK_WINDOW) < 0.1;
      const sillDepth = desk ? 0.2 : 0.42;
      const sill = slab(reach * 2 + 0.06, 0.05, sillDepth, oak, o.at, sillY - 0.025, face + side * (sillDepth / 2 - 0.08));
      frame.add(shadowed(sill));
      for (const s of [-1, 1]) {
        const bx = o.at + s * (o.r + (deep ? 0.36 : 0.18));
        if (!desk) frame.add(shadowed(slab(0.07, 0.14, 0.2, dark, bx, sillY - 0.12, face + side * 0.1)));
        if (!deep) continue;
        const inner0 = o.r + 0.14, inner1 = o.r + 0.44, outer = reach;
        const plan: [number, number][] = s > 0
          ? [[o.at + inner0, face], [o.at + outer, face], [o.at + outer, face + side * 0.3], [o.at + inner1, face + side * 0.3]]
          : [[o.at - outer, face], [o.at - inner0, face], [o.at - inner1, face + side * 0.3], [o.at - outer, face + side * 0.3]];
        const top = room.wall;
        const jamb = hull(plan, desk ? 1.03 : sillY, [top + 0.05, top + 0.05, top - 0.22, top - 0.22], S.wallPlaster());
        jamb.userData.shell = true;
        frame.add(jamb);
        const [wx, wz] = toWorld(o.at + s * (o.r + 0.38), side * (T / 2 + 0.15));
        h.colliders.push(Math.abs(ux) > 0.5 ? box(wx, wz, 0.5, 0.3) : box(wx, wz, 0.3, 0.5));
      }
      continue;
    }
    const whole = o.kind === 'round' && o.r <= o.cy - 0.01;
    // the planked reveal through the wall, a shade inside the hole so it covers the plaster's cut
    const lined = new THREE.Mesh(reveal(outlineOf(o, -0.006), T + 0.01, 0.6), S.lining());
    lined.receiveShadow = true;
    frame.add(lined);
    // a thick oak ring on each face; the front door has its own carved surround instead
    const doorway = o.kind === 'round' ? o.r : o.w / 2;
    if (front && whole) {
      // the inside of the front door, as filmed: a wide carved ring of oak round it, a run of
      // bosses on its field and a second, thinner ring outside that, the plaster rising over it
      const side: 1 | -1 = roomOn(o.at, 1) ? 1 : -1;
      const z0 = side * (T / 2 - 0.01);
      const profile = [[o.r + 0.47, 0.0], [o.r + 0.42, 0.07], [o.r + 0.36, 0.08], [o.r + 0.3, 0.13], [o.r + 0.08, 0.13], [o.r - 0.01, 0.1], [o.r - 0.01, 0]].map(([rad, zz]) => new THREE.Vector2(rad, zz));
      const ring = new THREE.Mesh(new THREE.LatheGeometry(profile, seg(64)), oak);
      ring.rotation.x = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      ring.position.set(o.at, o.cy, z0);
      ring.castShadow = true;
      ring.receiveShadow = true;
      frame.add(shadowed(ring));
      const groove = new THREE.Mesh(new THREE.TorusGeometry(o.r + 0.33, 0.012, 6, seg(64)), dark);
      groove.position.set(o.at, o.cy, z0 + side * 0.13);
      frame.add(groove);
      for (let k = 0; k < 16; k++) {
        const ang = (k / 16) * Math.PI * 2 + Math.PI / 16;
        const boss = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), dark);
        boss.position.set(o.at + Math.cos(ang) * (o.r + 0.19), o.cy + Math.sin(ang) * (o.r + 0.19), z0 + side * 0.14);
        frame.add(boss);
      }
      continue;
    }
    for (const side of [-1, 1] as const) {
      const room = roomOn(o.at, side);
      if (!room) continue;
      const z0 = side * (T / 2 - 0.005);
      if (o.kind === 'round') {
        const R0 = o.r + 0.07;
        const foot = whole ? 0 : Math.acos(THREE.MathUtils.clamp(o.cy / R0, -1, 1));
        const ring = new THREE.Mesh(new THREE.TorusGeometry(R0, 0.08, seg(10), seg(64), Math.PI * 2 - foot * 2), oak);
        ring.rotation.z = -Math.PI / 2 + foot;
        ring.position.set(o.at, o.cy, z0);
        ring.castShadow = true;
        frame.add(shadowed(ring));
      } else {
        const path = outlineOf(o, 0.065).map((q) => q.p);
        const ring = new THREE.Mesh(sweep(path, 0.055, z0, false), oak);
        ring.castShadow = true;
        frame.add(shadowed(ring));
      }
      // the halls are low and heavy: a lintel across the top of every doorway into one
      if (isHall(room)) {
        const lintel = slab(doorway * 2 + 0.66, LINTEL_H, 0.24, dark, o.at, LINTEL_Y + LINTEL_H / 2, side * (T / 2 + 0.08));
        lintel.castShadow = true;
        frame.add(shadowed(lintel));
      }
    }
    // a worn threshold board across the floor of the tunnel
    if (!whole) {
      const chord = o.kind === 'round' ? 2 * Math.sqrt(Math.max(0, o.r * o.r - o.cy * o.cy)) : o.w;
      frame.add(shadowed(slab(chord + 0.16, 0.03, T + 0.2, S.threshold(), o.at, 0.015, 0)));
    }
  }
};

/**
 * The vault and rounded corners of a room as one lofted mesh: rings of the room's plan outline,
 * rounded at the corners, inset step by step as they rise from the wall top through the cove to the
 * ridge, so the vault is a barrel along the room that closes with rounded ends. Below the springing
 * only the corner arcs show, the straight runs being buried in the walls. A corner that has
 * furniture or a doorway hard against it stays square to the springing.
 */
const loft = (r: Room, colliders: Collider[]): THREE.BufferGeometry => {
  const { a, L, cx, cz } = extents(r);
  const A = a.half;
  const hall = isHall(r);
  // where each corner may begin to round: over the cap rail, unless something stands in it
  const starts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([su, sv]) => {
    const [kx, kz] = at(r, cx, cz, su * L, sv * A);
    const reach = r.corner + 0.08;
    const near = (x0: number, x1: number, z0: number, z1: number) => {
      const dx = kx < cx ? x0 - kx : kx - x1, dz = kz < cz ? z0 - kz : kz - z1;
      const inX = x1 > kx - 0.1 && x0 < kx + 0.1 || dx < reach && dx > -0.5;
      const inZ = z1 > kz - 0.1 && z0 < kz + 0.1 || dz < reach && dz > -0.5;
      return inX && inZ && dx < reach && dz < reach;
    };
    const blocked = colliders.some((c) => (c.kind === 'box' ? near(c.minX, c.maxX, c.minZ, c.maxZ) : near(c.x - c.r, c.x + c.r, c.z - c.r, c.z + c.r)))
      || WALLS.some((wd) => {
        const dx = wd.x1 - wd.x0, dz = wd.z1 - wd.z0, len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len;
        return wd.openings.some((o) => {
          if (o.kind === 'window') return false;
          const ox = wd.x0 + ux * o.at, oz = wd.z0 + uz * o.at;
          const half = o.kind === 'round' ? o.r : o.w / 2;
          const onX = Math.abs(ox - kx) < T && Math.abs(oz - kz) < half + reach;
          const onZ = Math.abs(oz - kz) < T && Math.abs(ox - kx) < half + reach;
          return onX || onZ;
        });
      });
    return hall || r.floor === 'stone' || r.name === 'pantry' ? r.wall : blocked ? r.wall + 0.05 : ROUND_FROM;
  });
  const smooth = (t: number) => { const k = THREE.MathUtils.clamp(t, 0, 1); return k * k * (3 - 2 * k); };
  // the rows: up the corners below the springing, then round the cove and over the crown
  const rows: number[] = [];
  const y0 = Math.min(...starts);
  const Q = coarse();
  for (let y = y0; y < a.wall - 0.01; y += 0.12 * Q) rows.push(y);
  rows.push(a.wall);
  const coveSteps = Q > 1 ? 3 : 8;
  for (let k = 1; k <= coveSteps; k++) rows.push(a.wall + a.rc * Math.sin((a.junction * k) / coveSteps));
  const yj = rows[rows.length - 1];
  const crownSteps = Math.max(Q > 1 ? 2 : 3, Math.round((a.half - a.rc) / (0.22 * Q)));
  for (let k = 1; k <= crownSteps; k++) rows.push(yj + ((a.peak - yj) * k) / crownSteps);
  const nA = Math.max(2, Math.ceil((2 * L) / (0.25 * Q))), nB = Math.max(2, Math.ceil((2 * A) / (0.25 * Q))), nC = Q > 1 ? 2 : 6;
  const N = 2 * nA + 2 * nB + 4 * nC;
  const pos: number[] = [], nrm: number[] = [], uv: number[] = [];
  let ringArc: number[] = [];
  const runs: number[][] = [];
  let profileArc = 0, lastY = y0, lastI = 0;
  const alongX = r.along === 'x';
  rows.forEach((y, row) => {
    // above the springing the vault stands a shade proud of the wall faces, which rise on behind
    // it, so the two never fight; the plate hides the step
    const i = insetAt(a, y) + (y >= a.wall - 0.001 ? 0.012 : 0);
    const [nh, nv] = sectionNormal(a, y);
    if (row > 0) profileArc += Math.hypot(y - lastY, i - lastI);
    lastY = y; lastI = i;
    const U = Math.max(L - i, 0), V = Math.max(A - i, 0);
    const bury = y < a.wall - 0.01 ? 0.02 : 0;
    const rho = starts.map((st) => Math.min(Math.max(r.corner - i, 0), r.corner * smooth((y - st) / 0.5), U, V));
    // the ring, as (u, v) points with their inward plan normals: side, corner, side, corner...
    // each point knows which straight run it is on (its corner arcs' interiors are on none), so
    // the runs below the springing, which lie in the wall faces, can be left out of the mesh
    const ring: { u: number; v: number; nu: number; nv: number; run: number }[] = [];
    const side = (p0: [number, number], p1: [number, number], n: number, nu: number, nv: number, run: number) => {
      for (let k = 0; k < n; k++) {
        const t = k / n;
        ring.push({ u: p0[0] + (p1[0] - p0[0]) * t, v: p0[1] + (p1[1] - p0[1]) * t, nu, nv, run });
      }
    };
    const corner = (cu: number, cv: number, rad: number, a0: number, run: number) => {
      for (let k = 0; k < nC; k++) {
        const ang = a0 + ((Math.PI / 2) * k) / nC;
        ring.push({ u: cu + Math.cos(ang) * rad, v: cv + Math.sin(ang) * rad, nu: -Math.cos(ang), nv: -Math.sin(ang), run: k === 0 ? run : -1 });
      }
    };
    // corner k sits at (su, sv): 0 (-,-), 1 (+,-), 2 (+,+), 3 (-,+)
    side([-U + rho[0], -V], [U - rho[1], -V], nA, 0, 1, 0);
    corner(U - rho[1], -V + rho[1], rho[1], -Math.PI / 2, 0);
    side([U, -V + rho[1]], [U, V - rho[2]], nB, -1, 0, 1);
    corner(U - rho[2], V - rho[2], rho[2], 0, 1);
    side([U - rho[2], V], [-U + rho[3], V], nA, 0, -1, 2);
    corner(-U + rho[3], V - rho[3], rho[3], Math.PI / 2, 2);
    side([-U, V - rho[3]], [-U, -V + rho[0]], nB, 1, 0, 3);
    corner(-U + rho[0], -V + rho[0], rho[0], Math.PI, 3);
    ring.push({ ...ring[0] });
    runs.push(ring.map((q) => q.run));
    if (row === 0) {
      let acc = 0;
      ringArc = ring.map((q, k) => { if (k > 0) acc += Math.hypot(q.u - ring[k - 1].u, q.v - ring[k - 1].v); return acc; });
    }
    ring.forEach((q, k) => {
      const b = q.run >= 0 ? bury : 0;
      const [x, z] = at(r, cx, cz, q.u - q.nu * b, q.v - q.nv * b);
      pos.push(x, y, z);
      const [hx, hz] = alongX ? [q.nu * nh, q.nv * nh] : [q.nv * nh, q.nu * nh];
      const l = Math.hypot(hx, nv, hz) || 1;
      nrm.push(hx / l, nv / l, hz / l);
      if (hall) uv.push(profileArc / 1.1, ringArc[k] / 1.1);
      else uv.push(ringArc[k] * 0.5, profileArc * 0.5);
    });
  });
  const idx: number[] = [];
  const stride = N + 1;
  for (let row = 0; row < rows.length - 1; row++) {
    const below = rows[row + 1] < a.wall + 0.001;
    for (let k = 0; k < N; k++) {
      // below the springing the straight runs are the wall faces themselves: only the corners show
      if (below && runs[row][k] >= 0 && runs[row][k] === runs[row][k + 1]) continue;
      const p = row * stride + k, q = p + 1, p2 = p + stride, q2 = q + stride;
      if (alongX) idx.push(p, q, p2, q, q2, p2);
      else idx.push(p, p2, q, q, p2, q2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
};

/** The faces of every room with their arches, for the bake. */
const roomData = ROOMS.map((r) => ({ r, f: faces(r), a: archOf(r), m: T / 2 + 0.03 }));

/**
 * The shade of the hole: ambient occlusion baked into vertex colours, so the corners, the junction
 * of wall and vault, the floor along the walls and under the furniture, and the insides of the
 * door tunnels and window reveals are darker, and the open floor and the crown of the vault are not.
 * A distance heuristic, from the plan: the nearest wall faces of the room, the floor, the vault
 * overhead, and the colliders of what stands on the floor. Every still mesh with a standard
 * material gets its colours and a copy of its material that reads them; the shell's own meshes
 * also take the shade of the furniture. Runs last, once the shell is merged, since the merge
 * strips colours; it also builds the vaults themselves, which want the furniture's colliders.
 */
export const bakeShellShade = (scene: THREE.Scene, colliders: Collider[]): void => {
  const t0 = performance.now();
  const h = ctx;
  if (h) {
    const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
    for (const r of ROOMS) {
      const mat = isHall(r) ? S.hallBoards() : r.floor === 'stone' ? h.cellarPlasterMat : S.vaultPlaster();
      const list = byMat.get(mat) ?? [];
      list.push(loft(r, colliders));
      byMat.set(mat, list);
    }
    for (const [mat, geos] of byMat) {
      const merged = mergeGeometries(geos, false);
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, mat);
      mesh.receiveShadow = true;
      mesh.userData.shell = true;
      scene.add(mesh);
    }
  }
  // the lite shell keeps its vaults but not the shade: the bake is the slow part of the load
  if (h?.lite) return;
  scene.updateMatrixWorld(true);
  const shellGroup = h?.shell ?? null;
  const K = (d: number, reach: number): number => (d <= 0 ? 1 : d >= reach ? 0 : (1 - d / reach) * (1 - d / reach));
  const boxes = colliders.map((c) => (c.kind === 'box' ? c : { kind: 'box' as const, minX: c.x - c.r, maxX: c.x + c.r, minZ: c.z - c.r, maxZ: c.z + c.r }));
  const walls = WALLS.map((wd) => {
    const dx = wd.x1 - wd.x0, dz = wd.z1 - wd.z0, len = Math.hypot(dx, dz);
    return { x0: wd.x0, z0: wd.z0, ux: dx / len, uz: dz / len, len };
  });
  const roomOf = (x: number, z: number) => {
    let best: typeof roomData[0] | null = null, bestD = 9;
    for (const rd of roomData) {
      const d = Math.max(rd.r.x0 - x, x - rd.r.x1, rd.r.z0 - z, z - rd.r.z1);
      if (d < bestD) { bestD = d; best = rd; }
    }
    return bestD <= T / 2 + 0.03 ? best : null;
  };
  /** inside a wall's thickness: the door tunnels and the reveals */
  const inWall = (x: number, z: number): boolean => {
    for (const w of walls) {
      const u = (x - w.x0) * w.ux + (z - w.z0) * w.uz;
      if (u < -0.05 || u > w.len + 0.05) continue;
      const n = Math.abs(-(x - w.x0) * w.uz + (z - w.z0) * w.ux);
      if (n < T / 2 - 0.015) return true;
    }
    return false;
  };
  const shade = (x: number, y: number, z: number, nx: number, ny: number, nz: number, shell: boolean, only: typeof roomData[0] | null): number => {
    const rd = only ?? roomOf(x, z);
    if (!rd) return 0;
    const { r, f, a } = rd;
    const dx = Math.min(x - f.x0, f.x1 - x), dz = Math.min(z - f.z0, f.z1 - z);
    const floor = ny < 0.7 ? 0.45 * K(y, 0.38) : 0;
    // the tunnels through the walls are shaded by the thickness about them, not by the room
    if (shell && (dx < -0.01 || dz < -0.01) && inWall(x, z)) return Math.min(0.82, 0.3 + floor);
    let ao = 0.5 * (K(dx, 0.55) * (1 - Math.abs(nx)) + K(dz, 0.55) * (1 - Math.abs(nz))) + floor;
    // the vault overhead: the cove's foot is darkest, the crown clear
    const inset = Math.max(0, dx >= r.corner || dz >= r.corner ? Math.min(dx, dz) : r.corner - Math.hypot(r.corner - dx, r.corner - dz));
    const ceiling = heightAtInset(a, inset);
    ao += 0.5 * K(ceiling - y, 0.45) * (1 - Math.max(0, -ny));
    if (shell && y < 1.3) {
      let k = 0;
      for (const b of boxes) {
        if (x < b.minX - 0.32 || x > b.maxX + 0.32 || z < b.minZ - 0.32 || z > b.maxZ + 0.32) continue;
        const cx = Math.max(b.minX, Math.min(b.maxX, x)), cz = Math.max(b.minZ, Math.min(b.maxZ, z));
        const d = Math.hypot(x - cx, z - cz) - 0.04;
        k = Math.max(k, K(d, 0.3));
      }
      ao += 0.55 * k * (1 - y / 1.3);
    }
    return Math.min(0.82, ao);
  };
  // the colours a shade maps to, looked up rather than raised to powers a million times over
  const LUT = 512;
  const lut = new Float32Array(LUT * 3);
  for (let i = 0; i < LUT; i++) {
    const sh = Math.pow(1 - (i / (LUT - 1)) * 0.82, 1.9);
    lut[i * 3] = sh;
    lut[i * 3 + 1] = Math.pow(sh, 1.12);
    lut[i * 3 + 2] = Math.pow(sh, 1.3);
  }
  const swapped = new Map<THREE.Material, THREE.Material>();
  const seenGeo = new Set<THREE.BufferGeometry>();
  const nm = new THREE.Matrix3();
  const bb = new THREE.Box3();
  let verts = 0;
  const targets: THREE.Mesh[] = [];
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || m.name || (m as THREE.InstancedMesh).isInstancedMesh || (o as THREE.Sprite).isSprite) return;
    const mat = m.material as THREE.Material;
    if (Array.isArray(m.material) || !(mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) return;
    if (!m.geometry.getAttribute('position')) return;
    targets.push(m);
  });
  // the shell first, then the furniture, the pieces nearest the floor first, until the budget of
  // vertices is spent: what is left keeps its material and goes unshaded, never black
  type Job = { m: THREE.Mesh; shell: boolean; rooms: typeof roomData; low: number; count: number };
  const jobs: Job[] = [];
  for (const m of targets) {
    const shell = !!m.userData.shell || (shellGroup !== null && m.parent === shellGroup);
    // the rooms this mesh reaches into; a piece that stands clear of every wall, the floor and
    // the vault takes no shade and is left alone
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    bb.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld);
    const rooms = roomData.filter((rd) => bb.max.x > rd.r.x0 - rd.m && bb.min.x < rd.r.x1 + rd.m && bb.max.z > rd.r.z0 - rd.m && bb.min.z < rd.r.z1 + rd.m);
    if (rooms.length === 0) continue;
    if (!shell && rooms.length === 1) {
      const { r, f } = rooms[0];
      if (bb.min.y > 0.42 && bb.max.y < r.wall - 0.12 && bb.min.x > f.x0 + 0.58 && bb.max.x < f.x1 - 0.58 && bb.min.z > f.z0 + 0.58 && bb.max.z < f.z1 - 0.58) continue;
    }
    jobs.push({ m, shell, rooms, low: bb.min.y, count: m.geometry.getAttribute('position').count });
  }
  jobs.sort((p, q) => (p.shell !== q.shell ? (p.shell ? -1 : 1) : p.low - q.low));
  let budget = 1500000;
  for (const { m, shell, rooms, count: n } of jobs) {
    if (!shell) {
      if (budget <= 0) continue;
      budget -= n;
    }
    let geo = m.geometry;
    if (seenGeo.has(geo)) {
      geo = geo.clone();
      m.geometry = geo;
    }
    seenGeo.add(geo);
    const pa = geo.getAttribute('position') as THREE.BufferAttribute;
    const na = geo.getAttribute('normal') as THREE.BufferAttribute | undefined;
    const count = pa.count;
    verts += count;
    const colors = new Float32Array(count * 3);
    nm.getNormalMatrix(m.matrixWorld);
    const e = m.matrixWorld.elements, ne = nm.elements;
    const pv = pa.array as ArrayLike<number>, nv = na ? (na.array as ArrayLike<number>) : null;
    const only = rooms.length === 1 ? rooms[0] : null;
    for (let i = 0; i < count; i++) {
      const lx = pv[i * 3], ly = pv[i * 3 + 1], lz = pv[i * 3 + 2];
      const x = e[0] * lx + e[4] * ly + e[8] * lz + e[12];
      const y = e[1] * lx + e[5] * ly + e[9] * lz + e[13];
      const z = e[2] * lx + e[6] * ly + e[10] * lz + e[14];
      let nx = 0, ny = 1, nz = 0;
      if (nv) {
        const ax = nv[i * 3], ay = nv[i * 3 + 1], az = nv[i * 3 + 2];
        nx = ne[0] * ax + ne[3] * ay + ne[6] * az;
        ny = ne[1] * ax + ne[4] * ay + ne[7] * az;
        nz = ne[2] * ax + ne[5] * ay + ne[8] * az;
        const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        nx /= l; ny /= l; nz /= l;
      }
      const ao = shade(x, y, z, nx, ny, nz, shell, only);
      const li = Math.round((ao / 0.82) * (LUT - 1)) * 3;
      colors[i * 3] = lut[li];
      colors[i * 3 + 1] = lut[li + 1];
      colors[i * 3 + 2] = lut[li + 2];
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const original = m.material as THREE.MeshStandardMaterial;
    let lit = swapped.get(original);
    if (!lit) {
      const c = original.clone();
      c.vertexColors = true;
      lit = c;
      swapped.set(original, lit);
    }
    m.material = lit;
  }
  const ms = performance.now() - t0;
  if (ms > 400) console.warn(`shell shade: ${verts} vertices in ${ms.toFixed(0)} ms`);
};
