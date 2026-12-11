import * as THREE from 'three';

import { mat } from '../build';
import { M } from '../materials';
import { normalFrom, wood } from '../textures';

// The carved and moulded oak of the hole's timber: mouldings run along a wall with a real
// profile (the cap rail with its cove and bead, the skirting, the head beam of the entrance),
// raised-and-fielded panels, the pegs at the joints, the planked infill above the dado in the
// halls, and the carved uprights with a vine climbing them, after the post in the film's hall.
// Everything is still geometry on shared materials, so the panelling bakes down to a few draws.

/** A cross-section as (proud of the wall, height) pairs, starting and ending on the wall plane. */
export type Profile = [number, number][];

/** The cap rail of the panelling: a cove rising to a fillet, and a bead along the top edge. */
export const CAP: Profile = [
  [0, 0], [0.028, 0], [0.028, 0.014], [0.03, 0.03], [0.038, 0.04], [0.052, 0.045], [0.064, 0.046], [0.064, 0.052],
  [0.069, 0.058], [0.07, 0.064], [0.066, 0.07], [0.058, 0.073], [0.045, 0.074], [0, 0.074],
];
/** The height of the cap rail. */
export const CAP_H = 0.074;

/** The skirting: a thick board with a bead worked along it and a chamfer on its top edge, which the bottom rail sits on. */
export const SKIRT: Profile = [[0, 0], [0.05, 0], [0.05, 0.1], [0.056, 0.108], [0.05, 0.116], [0.05, 0.125], [0.042, 0.14], [0, 0.14]];
export const SKIRT_H = 0.14;

/** The head beam of the entrance hall, chamfered along both edges. */
export const BEAM: Profile = [[0, 0], [0.044, 0], [0.062, 0.018], [0.062, 0.082], [0.044, 0.1], [0, 0.1]];
export const BEAM_H = 0.1;

/**
 * A moulding of the given profile run along +x from 0 to `length`, its back on the plane z = 0
 * and standing out toward +z. The grain runs along it.
 */
export const moulding = (profile: Profile, length: number, material: THREE.Material): THREE.Mesh => {
  const shape = new THREE.Shape();
  profile.forEach(([out, y], i) => (i ? shape.lineTo(-out, y) : shape.moveTo(-out, y)));
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false });
  geo.rotateY(Math.PI / 2);
  const m = new THREE.Mesh(geo, material);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
};

/** An edge of a piece of panelling: where it is along the wall at a height, so it can follow a round doorway. */
export type Edge = (y: number) => number;

const bends = (f: Edge, y0: number, y1: number): boolean => Math.abs(f(y0) - f(y1)) > 1e-4 || Math.abs(f((y0 + y1) / 2) - f(y0)) > 1e-4;

/** The outline between two edges from y0 to y1, sampled finely only where an edge bends. */
export const outline = (left: Edge, right: Edge, y0: number, y1: number): THREE.Shape => {
  const n = bends(left, y0, y1) || bends(right, y0, y1) ? 10 : 1;
  const s = new THREE.Shape();
  s.moveTo(left(y0), y0);
  for (let k = 0; k <= n; k++) { const y = y0 + ((y1 - y0) * k) / n; s.lineTo(right(y), y); }
  for (let k = n; k >= 1; k--) { const y = y0 + ((y1 - y0) * k) / n; s.lineTo(left(y), y); }
  s.closePath();
  return s;
};

/** The narrowest the gap between two edges gets over a band of heights. */
export const narrowest = (left: Edge, right: Edge, y0: number, y1: number): number => {
  let w = Infinity;
  for (let k = 0; k <= 10; k++) { const y = y0 + ((y1 - y0) * k) / 10; w = Math.min(w, right(y) - left(y)); }
  return w;
};

/** A flat board between two edges, `depth` thick, its back on z = 0. */
export const board = (left: Edge, right: Edge, y0: number, y1: number, depth: number, material: THREE.Material, alongGrain = false): THREE.Mesh => {
  const geo = new THREE.ExtrudeGeometry(outline(left, right, y0, y1), { depth, bevelEnabled: false });
  if (alongGrain) {
    // the grain of a rail runs along it, not up it: the painted grain runs along v
    const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) { const u = uv.getX(i); uv.setXY(i, uv.getY(i), u); }
  }
  const m = new THREE.Mesh(geo, material);
  m.receiveShadow = true;
  return m;
};

/**
 * A raised-and-fielded panel: the field a step proud, bevelled down all round to the ground at
 * z = 0, which it sits on. `left` and `right` bound the field's top face; the bevel spreads
 * `bevel` beyond them at the ground.
 */
export const raisedField = (left: Edge, right: Edge, y0: number, y1: number, rise: number, bevel: number, material: THREE.Material): THREE.Mesh => {
  const geo = new THREE.ExtrudeGeometry(outline(left, right, y0, y1), { depth: 0.002, bevelEnabled: true, bevelThickness: rise, bevelSize: bevel, bevelSegments: 1 });
  // the near bevel is buried in the ground; the far one climbs from it to the field
  geo.translate(0, 0, -0.002);
  const m = new THREE.Mesh(geo, material);
  m.receiveShadow = true;
  return m;
};

let pegGeo: THREE.CylinderGeometry | null = null;
/** An oak peg through a joint of the frame, its end a little proud of the face at z = 0. */
export const peg = (x: number, y: number, z: number, material: THREE.Material): THREE.Mesh => {
  if (!pegGeo) {
    pegGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.024, 8);
    pegGeo.rotateX(Math.PI / 2);
  }
  const m = new THREE.Mesh(pegGeo, material);
  m.position.set(x, y, z);
  return m;
};

let plankMat: THREE.MeshStandardMaterial | null = null;
/** The darker oak of the halls' planking, made once. */
export const hallPlank = (): THREE.MeshStandardMaterial => {
  if (!plankMat) {
    const tex = wood('#6e4524', '#36200c', 5, 1);
    plankMat = new THREE.MeshStandardMaterial({ map: tex, normalMap: normalFrom(tex, 1.6, false), normalScale: new THREE.Vector2(0.55, 0.55), roughness: 0.82, metalness: 0 });
  }
  return plankMat;
};

let carvedMat: THREE.MeshStandardMaterial | null = null;
/** The vine and leaves on the uprights: oak in shadow, so the relief reads. */
export const carved = (): THREE.MeshStandardMaterial => {
  if (!carvedMat) carvedMat = mat('#5a3a1c', { roughness: 0.88 });
  return carvedMat;
};

/** The heights a column of planking is blocked at, by a doorway or a door it crosses. */
export type Blocked = (u: number) => [number, number][];

/**
 * Vertical planking between u0 and u1, from `bottom` up to `top(u)`, cut round whatever blocks
 * it, on a dark ground that shows in the gaps. Boards of slightly uneven width, as a hand-cut
 * wall has. Returns the ground and the boards, their backs on z = 0.
 */
export const planking = (u0: number, u1: number, bottom: number, top: (u: number) => number, blocked: Blocked, material: THREE.Material, ground: THREE.Material): THREE.Mesh[] => {
  const boards: THREE.Shape[] = [], grounds: THREE.Shape[] = [];
  const gap = 0.006;
  let u = u0, i = 0;
  const rect = (list: THREE.Shape[], a: number, b: number, y0: number, y1: number) => {
    if (b - a < 0.01 || y1 - y0 < 0.015) return;
    const s = new THREE.Shape();
    s.moveTo(a, y0); s.lineTo(b, y0); s.lineTo(b, y1); s.lineTo(a, y1); s.closePath();
    list.push(s);
  };
  while (u < u1 - 0.02) {
    // a width that wanders, the same for the same wall each load
    const w = 0.13 + ((i * 7919) % 13) * 0.006;
    const a = u, b = Math.min(u1, u + w);
    const mid = (a + b) / 2;
    const yTop = Math.min(top(a), top(b), top(mid));
    // the clear spans of this column: from the bottom to the top, less what blocks it
    let spans: [number, number][] = [[bottom, yTop]];
    for (const [y0, y1] of blocked(mid).concat(blocked(a), blocked(b))) {
      const next: [number, number][] = [];
      for (const [s0, s1] of spans) {
        if (y1 <= s0 || y0 >= s1) { next.push([s0, s1]); continue; }
        if (y0 > s0) next.push([s0, y0]);
        if (y1 < s1) next.push([y1, s1]);
      }
      spans = next;
    }
    for (const [s0, s1] of spans) {
      rect(boards, a + (i ? gap / 2 : 0), b - gap / 2, s0, s1);
      rect(grounds, a - 0.001, b + 0.001, s0, s1);
    }
    u = b;
    i++;
  }
  const out: THREE.Mesh[] = [];
  if (grounds.length) {
    const g = new THREE.Mesh(new THREE.ExtrudeGeometry(grounds, { depth: 0.008, bevelEnabled: false }), ground);
    g.receiveShadow = true;
    out.push(g);
  }
  if (boards.length) {
    const geo = new THREE.ExtrudeGeometry(boards, { depth: 0.013, bevelEnabled: false });
    geo.translate(0, 0, 0.008);
    const b = new THREE.Mesh(geo, material);
    b.receiveShadow = true;
    out.push(b);
  }
  return out;
};

/** A leaf, pointing +x from its stalk at the origin. */
const leafShape = (len: number, wide: number): THREE.Shape => {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(len * 0.35, wide, len * 0.72, wide * 0.55);
  s.quadraticCurveTo(len * 0.9, wide * 0.25, len, 0);
  s.quadraticCurveTo(len * 0.9, -wide * 0.25, len * 0.72, -wide * 0.55);
  s.quadraticCurveTo(len * 0.35, -wide, 0, 0);
  return s;
};

let leafGeo: THREE.ExtrudeGeometry | null = null;
let berryGeo: THREE.SphereGeometry | null = null;

/** A block with its edges bevelled in and out: the cap and the base of an upright. */
const block = (w: number, zBack: number, zFront: number, h: number, bevel: number, material: THREE.Material): THREE.Mesh => {
  const s = new THREE.Shape();
  // the shape lies in (x, -z); extruded along y
  s.moveTo(-w / 2 + bevel, -zBack); s.lineTo(w / 2 - bevel, -zBack); s.lineTo(w / 2 - bevel, -zFront + bevel); s.lineTo(-w / 2 + bevel, -zFront + bevel); s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: h - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1 });
  geo.translate(0, 0, bevel);
  geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, material);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
};

/**
 * A carved upright: a chamfered oak post standing on the floor at its origin, its back `into`
 * the wall (which is the plane z = 0) and `out` proud of it, with a moulded base, a collar at
 * the cap rail, a moulded cap under the plate, and a vine winding up its face with leaves and
 * berries carved a little proud, in the manner of the post in the film's entrance hall.
 */
export const carvedUpright = (h: number, w = 0.17, out = 0.07, into = 0.09, collarAt = 0.9): THREE.Group => {
  const g = new THREE.Group();
  const oak = M.oak();
  const c = 0.028;
  // the shaft: a post with its two front corners chamfered
  const s = new THREE.Shape();
  s.moveTo(-w / 2, into); s.lineTo(w / 2, into); s.lineTo(w / 2, -out + c); s.lineTo(w / 2 - c, -out); s.lineTo(-w / 2 + c, -out); s.lineTo(-w / 2, -out + c); s.closePath();
  const shaft = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false });
  shaft.rotateX(-Math.PI / 2);
  const shaftM = new THREE.Mesh(shaft, oak);
  shaftM.castShadow = true;
  shaftM.receiveShadow = true;
  g.add(shaftM);
  // the base, the collar and the cap
  const base = block(w + 0.05, -into, out + 0.025, 0.12, 0.02, oak);
  g.add(base);
  const collar = block(w + 0.03, -into, out + 0.014, 0.085, 0.012, oak);
  collar.position.y = collarAt - 0.005;
  g.add(collar);
  const capH = 0.08;
  const cap = block(w + 0.06, -into, out + 0.03, capH, 0.025, oak);
  cap.position.y = h - capH;
  g.add(cap);
  // the vine, wandering up the face and onto the chamfers
  const y0 = collarAt + 0.12, y1 = h - capH - 0.06;
  if (y1 - y0 > 0.15) {
    const turns = (y1 - y0) / 0.5;
    const face = w / 2 - c;
    const at = (t: number): THREE.Vector3 => {
      const x = Math.sin(t * Math.PI * turns + 0.4) * (w / 2 - 0.024);
      const z = out - Math.max(0, Math.abs(x) - face) - 0.004;
      return new THREE.Vector3(x, y0 + t * (y1 - y0), z);
    };
    const pts: THREE.Vector3[] = [];
    const n = Math.max(12, Math.round((y1 - y0) * 24));
    for (let i = 0; i <= n; i++) pts.push(at(i / n));
    const curve = new THREE.CatmullRomCurve3(pts);
    const vine = new THREE.Mesh(new THREE.TubeGeometry(curve, n * 2, 0.018, 6, false), carved());
    vine.castShadow = true;
    g.add(vine);
    if (!leafGeo) {
      leafGeo = new THREE.ExtrudeGeometry(leafShape(0.08, 0.024), { depth: 0.008, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 1, curveSegments: 4 });
      leafGeo.translate(0, 0, 0.005);
      berryGeo = new THREE.SphereGeometry(0.01, 6, 4);
    }
    // leaves off the vine every so often, each side in turn, on the face where there is room
    const leaves = Math.max(1, Math.floor((y1 - y0) / 0.09));
    for (let i = 0; i < leaves; i++) {
      const t = (i + 0.5) / leaves;
      const p = at(t), q = at(Math.min(1, t + 0.02));
      if (Math.abs(p.x) > face - 0.012) continue;
      const side = i % 2 ? 1 : -1;
      const dir = Math.atan2(q.y - p.y, q.x - p.x);
      const leaf = new THREE.Mesh(leafGeo, carved());
      leaf.position.set(p.x + side * 0.006, p.y, out - 0.006);
      leaf.rotation.z = dir + side * 1.0;
      leaf.castShadow = true;
      g.add(leaf);
      if (i % 3 === 1) {
        // a cluster of three berries in the crook of the leaf
        for (let k = 0; k < 3; k++) {
          const b = new THREE.Mesh(berryGeo!, carved());
          const a = dir + side * 1.9 + k * 0.5;
          b.position.set(p.x + Math.cos(a) * 0.02 + side * 0.006, p.y + Math.sin(a) * 0.02 + 0.004, out + 0.002);
          g.add(b);
        }
      }
    }
  }
  return g;
};
