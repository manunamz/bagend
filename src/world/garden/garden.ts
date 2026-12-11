import * as THREE from 'three';

import { Water } from 'three/addons/objects/Water.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import { BRASS, DARK_WOOD, DOOR_GREEN, IRON, OAK, bench, boxMesh, contactShadow, cylMesh, mat, mergeByMaterial, place, roundDoor, shadowed, slab, sphereMesh } from '../build';
import { PALETTES, Palette } from '../palette';
import { M } from '../materials';
import { brick, canvasTexture, chessboard, lawnFlower, mossPatch, signboard, stone, waterNormals } from '../textures';
import { bush, cabbage, ferns, foxgloveClump, hedge, hollyhock, hydrangea, ivy, ivyWall, lavender, lawnFlowers, pot, potatoPlant, sunflower } from './plants';
import { turned } from '../den/furniture';
import { Flag, dryStoneWall, flagstones, stairLayout } from './stones';
import { Collider, Interactable, Seat, TimeOfDay, World, box, post } from '../types';
import { Grass } from './grass';
import { Butterflies, Fireflies, Fireworks, Smoke, SmokeRings } from './life';
import { Sky } from './sky';
import { GATE, LAKE, NEIGHBOURS, ROW_FACE, groundAt, heightAt, makeFacePatch, makeGround, normalAt } from './terrain';
import { TreeSpec, Trees } from './trees';
import { WINDOWS } from '../den/den';

// Outside the round door: the garden under the Hill, the flight of stone steps winding down the
// bank between the beds to the gate and the lane, the Party Field and its Tree below, and the
// Water beyond. The light is the films' Hobbiton: low gold, long shadows, smoke going up straight.

export type GardenHooks = { door(): void; sit(): void; say(text: string): void };

/** A hanging lantern for the porch: an iron cage with a warm pane, lit after dark by its light. */
const lanternOutside = (): THREE.Group => {
  const g = new THREE.Group();
  g.add(cylMesh(0.07, 0.08, 0.02, IRON, 0, 0, 0, 8), cylMesh(0.05, 0.07, 0.03, IRON, 0, 0.22, 0, 8));
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.19, 8), new THREE.MeshStandardMaterial({ color: '#ffd080', emissive: '#ffb347', emissiveIntensity: 0.6, transparent: true, opacity: 0.75, roughness: 0.3 })).translateY(0.11));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    g.add(boxMesh(0.012, 0.2, 0.012, IRON, Math.cos(a) * 0.062, 0.11, Math.sin(a) * 0.062));
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 12), IRON);
  ring.position.y = 0.27;
  g.add(ring);
  return g;
};

/** where the bench stands: inside the gate beside the path, turned a little toward it */
const BENCH = { x: 3.0, z: 7.5, yaw: -0.45 };

/** the fences are aged, grey with a little green of moss on them */
const FENCE = M.roughWood();

/** the chimneys on the slope of the Hill: over the parlour fire, the kitchen range and the smoking-room fire */
const CHIMNEYS: [number, number][] = [[-5.9, -5.2], [-13.5, -5.4], [-4.45, -13.6], [-23.4, -5.3]];
/** how far a chimney is sunk into the slope, so its downhill foot does not float */
const CHIMNEY_SINK = 0.45;

/** turf for the lips and shoulders of the holes: its vertex colours darken the undersides */
const turfMaterial = (): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 1 });

/** Colours a turf mesh by its normals: bright on top, shaded where it faces down. */
const shadeTurf = (geo: THREE.BufferGeometry, top = '#5f8c30', under = '#2b4a18'): THREE.BufferGeometry => {
  const n = geo.getAttribute('normal') as THREE.BufferAttribute;
  const colors = new Float32Array(n.count * 3);
  const a = new THREE.Color(top), b = new THREE.Color(under), c = new THREE.Color();
  for (let i = 0; i < n.count; i++) {
    c.copy(b).lerp(a, THREE.MathUtils.clamp(n.getY(i) * 0.6 + 0.55, 0, 1));
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
};

let bladeGeo: THREE.BufferGeometry | null = null;
/** One blade of grass for the lips: a tapered strip, pale at the tip, its root at the origin, growing up +y. */
const bladeGeometry = (): THREE.BufferGeometry => {
  if (bladeGeo) return bladeGeo;
  const g = new THREE.BufferGeometry();
  const pos = [-0.5, 0, 0, 0.5, 0, 0, -0.32, 0.5, 0.03, 0.32, 0.5, 0.03, 0, 1, 0.08];
  const col: number[] = [];
  const root = new THREE.Color('#3a6a1c'), tip = new THREE.Color('#a8c84a');
  [0, 0, 0.5, 0.5, 1].forEach((t) => { const c = root.clone().lerp(tip, t); col.push(c.r, c.g, c.b); });
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
  g.computeVertexNormals();
  bladeGeo = g;
  return g;
};
const BLADES = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide });

/**
 * The brow of a hole's front: the sod over the top of the plaster, as the set has it. A strip of
 * earth and root hangs a little over the face, ragged along its length, and behind it the turf
 * runs back and down until it meets the Hill, with grass standing thick all over it, hanging in
 * a fringe over the edge, and bunched into tufts here and there. Where a front ends (`capL`,
 * `capR`) the turf wraps round the corner and banks down the Hill's own slope to the ground, so
 * the end of the front is buried. `ground(x, z)` is the Hill's height in the frame it is built
 * in; the front's face stands at z `zf` and its top at `h`, `depth` back to its rear.
 */
const turfBrow = (x0: number, x1: number, zf: number, h: number, depth: number, ground: (x: number, z: number) => number, seed: number, capL = false, capR = false): THREE.Group => {
  const g = new THREE.Group();
  let sd = Math.round(seed * 131 + 5);
  const rnd = () => { sd = (sd * 16807 + 11) % 2147483647; return (sd & 0x7fffffff) / 2147483647; };
  const noise = (x: number, k: number) => Math.sin(x * 1.9 + seed + k) * 0.5 + Math.sin(x * 4.3 + seed * 1.7 + k * 2) * 0.3 + Math.sin(x * 9.1 + k * 3) * 0.2;
  const SLOPE = 0.62, CREST = -0.08;
  // how far a point stands beyond the ends of the front, where the turf banks down
  const over = (x: number) => Math.max(0, capL ? x0 - x : 0, capR ? x - x1 : 0);
  const crestAt = (x: number) => h + 0.02 + 0.05 * noise(x, 1) - 0.85 * over(x);
  // the turf over the top: the Hill where the Hill is higher, otherwise a slope back from the crest
  const topAt = (x: number, z: number) => Math.max(ground(x, zf + z) - 0.02, crestAt(x) - SLOPE * Math.max(0, CREST - z) + 0.03 * noise(x + z * 3, 4));
  // the bank beyond an end: a steep fall from the crest, never below the ground
  const bankAt = (x: number, z: number) => Math.max(ground(x, zf + z) - 0.03, crestAt(x) - 2.1 * z);
  // the columns: the caps in coarse steps, the front in fine ones, with a column at each corner
  const xs: number[] = [];
  const CAP = 1.9, LAP = 0.14;
  if (capL) for (let x = x0 - CAP; x < x0 - 0.01; x += 0.25) xs.push(x);
  else xs.push(x0 - LAP);
  const n = Math.max(3, Math.round((x1 - x0) / 0.22));
  for (let i = 0; i <= n; i++) xs.push(x0 + ((x1 - x0) * i) / n);
  if (capR) for (let x = x0 + (x1 - x0) + 0.25; x <= x1 + CAP + 0.01; x += 0.25) xs.push(x);
  else xs.push(x1 + LAP);
  const zTop = [-depth - 1.0, -depth - 0.5, -depth, -depth * 0.75, -depth * 0.5, -depth * 0.28, CREST];
  const rows = zTop.length + 4;
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const turf = new THREE.Color(), earth = new THREE.Color('#4a3822'), root = new THREE.Color('#2b4a18'), c = new THREE.Color();
  xs.forEach((x, ci) => {
    const cap = over(x) > 0;
    const crest = crestAt(x);
    const pts: [number, number, number][] = zTop.map((z) => [x, topAt(x, z), zf + z]);
    const n2 = 0.5 + 0.5 * noise(x, 7), n3 = 0.5 + 0.5 * noise(x, 11);
    if (cap) {
      pts.push([x, bankAt(x, 0.12), zf + 0.12], [x, bankAt(x, 0.45), zf + 0.45], [x, bankAt(x, 0.9), zf + 0.9], [x, ground(x, zf + 1.5) - 0.03, zf + 1.5]);
    } else {
      // the hanging edge: out over the face, down its ragged underside, and tucked back into the plaster
      const under = crest - 0.24 - 0.3 * n3;
      pts.push([x, crest - 0.05, zf + 0.1 + 0.16 * n2], [x, under, zf + 0.06 + 0.06 * n2], [x, under - 0.03, zf - 0.03], [x, under - 0.05, zf - 0.04]);
    }
    pts.forEach(([px, py, pz], ri) => {
      pos.push(px, py, pz);
      // the ground between the blades is the dark of their roots; the hanging edge is earth and root
      const shade = 0.125 + 0.02 * noise(px * 1.3 + pz, 5) + 0.012 * noise(px * 4 + pz * 2, 9);
      turf.setHSL(0.275 + 0.01 * noise(px, 2), 0.5, shade);
      if (cap || ri < zTop.length) c.copy(turf);
      else if (ri === zTop.length) c.copy(turf).lerp(earth, 0.5);
      else c.copy(earth).lerp(root, 0.35 + 0.3 * noise(px * 5, ri)).multiplyScalar(0.85 + 0.15 * noise(px * 7, 3));
      col.push(c.r, c.g, c.b);
    });
    if (ci > 0) {
      for (let r = 0; r < rows - 1; r++) {
        const a = (ci - 1) * rows + r, b = ci * rows + r;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const sod = new THREE.Mesh(geo, turfMaterial());
  sod.castShadow = true;
  sod.receiveShadow = true;
  g.add(sod);
  // the grass: thick over the top and the banks, a fringe hanging over the edge, and tufts along the crest
  const xa = xs[0], xb = xs[xs.length - 1], span = xb - xa;
  const topCount = Math.round(span * (depth + 1.0) * 220);
  const fringeCount = Math.round((x1 - x0) * 120);
  const bankCount = Math.round(((capL ? CAP : 0) + (capR ? CAP : 0)) * 1.5 * 220);
  const tufts = Math.round((x1 - x0) / 1.4), perTuft = 16;
  const count = topCount + fringeCount + bankCount + tufts * perTuft;
  const inst = new THREE.InstancedMesh(bladeGeometry(), BLADES, count);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), dir = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let i = 0;
  const blade = (w: number, len: number) => {
    q.setFromUnitVectors(up, dir.normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(up, rnd() * Math.PI));
    sc.set(w, len, 1);
    m.compose(p, q, sc);
    inst.setMatrixAt(i++, m);
  };
  for (let k = 0; k < topCount; k++) {
    const x = xa + rnd() * span, z = -depth - 1.0 + rnd() * (depth + 1.0 + CREST);
    p.set(x, topAt(x, z), zf + z);
    dir.set((rnd() - 0.5) * 0.6, 1, (rnd() - 0.5) * 0.6);
    blade(0.035 + rnd() * 0.025, 0.28 + rnd() * 0.24);
  }
  for (let k = 0; k < fringeCount; k++) {
    const x = x0 + rnd() * (x1 - x0);
    p.set(x, crestAt(x) - 0.04 + rnd() * 0.04, zf + 0.04 + rnd() * 0.12);
    // over the edge and down the plaster, most of it hanging well down over the top of the face
    const hang = rnd();
    dir.set((rnd() - 0.5) * 0.5, hang < 0.6 ? -1.2 - rnd() * 0.8 : -0.2 + rnd() * 0.5, 1);
    blade(0.035 + rnd() * 0.02, hang < 0.6 ? 0.36 + rnd() * 0.24 : 0.26 + rnd() * 0.2);
  }
  for (let k = 0; k < bankCount; k++) {
    const side = capL && (!capR || rnd() < 0.5) ? -1 : 1;
    const x = side < 0 ? x0 - rnd() * CAP : x1 + rnd() * CAP, z = 0.1 + rnd() * 1.4;
    p.set(x, bankAt(x, z), zf + z);
    dir.set((rnd() - 0.5) * 0.6, 1, (rnd() - 0.5) * 0.6);
    blade(0.035 + rnd() * 0.025, 0.26 + rnd() * 0.22);
  }
  for (let t = 0; t < tufts; t++) {
    const tx = x0 + 0.5 + rnd() * Math.max(0.1, x1 - x0 - 1.0), tz = CREST - 0.05 - rnd() * 0.3;
    for (let k = 0; k < perTuft; k++) {
      const x = tx + (rnd() - 0.5) * 0.14, z = tz + (rnd() - 0.5) * 0.14;
      p.set(x, topAt(x, z), zf + z);
      dir.set((rnd() - 0.5) * 1.1, 1, (rnd() - 0.5) * 1.1);
      blade(0.045 + rnd() * 0.02, 0.5 + rnd() * 0.25);
    }
  }
  inst.count = i;
  inst.raycast = () => {};
  g.add(inst);
  return g;
};

/**
 * The block of a bay: a box whose top slopes down from the front to `hb` at the back, so it stays
 * under the sod the brow lays over it and never stands above the Hill behind. The front face is
 * at z 0, the back at -depth, the foot at y 0; the materials go as a box's: +x, -x, top, bottom, front, back.
 */
const bayBlock = (w: number, h: number, depth: number, hb: number): THREE.BufferGeometry => {
  const x = w / 2, zb = -depth;
  const A = [-x, 0, 0], B = [x, 0, 0], C = [x, h, 0], D = [-x, h, 0], E = [x, 0, zb], F = [-x, 0, zb], G = [-x, hb, zb], H = [x, hb, zb];
  const quad = (p: number[], q: number[], r: number[], s: number[]) => [...p, ...q, ...r, ...p, ...r, ...s];
  const faces = [quad(B, E, H, C), quad(F, A, D, G), quad(D, C, H, G), quad(A, F, E, B), quad(A, B, C, D), quad(E, F, G, H)];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(faces.flat(), 3));
  const uv: number[] = [];
  faces.forEach((_, i) => { uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1); geo.addGroup(i * 6, 6, i); });
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
};

let mossMat: THREE.MeshStandardMaterial | null = null;
/**
 * The moss and grass on a front's plaster: soft dark patches and streaks flat on the wall, most
 * of them low down and up under the brow, and tufts of grass growing out of the cracks, hanging
 * down. `clear(x, y)` says where the wall must stay bare, round the door and the windows. The
 * patches are one instanced mesh and the tufts another.
 */
const wallCover = (x0: number, x1: number, zf: number, h: number, clear: (x: number, y: number) => boolean, seed: number): THREE.Group => {
  const g = new THREE.Group();
  let sd = Math.round(seed * 77 + 13);
  const rnd = () => { sd = (sd * 16807 + 11) % 2147483647; return (sd & 0x7fffffff) / 2147483647; };
  if (!mossMat) mossMat = new THREE.MeshStandardMaterial({ map: mossPatch(), transparent: true, alphaTest: 0.08, depthWrite: false, roughness: 1, color: '#ffffff' });
  const n = Math.round((x1 - x0) * 5.5);
  const moss = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mossMat, n);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color(), zAxis = new THREE.Vector3(0, 0, 1);
  let i = 0, guard = 0;
  while (i < n && guard++ < n * 20) {
    const x = x0 + rnd() * (x1 - x0);
    // low down, or up under the brow, or anywhere a little
    const k = rnd();
    const y = k < 0.45 ? 0.1 + rnd() * 0.9 : k < 0.8 ? h - 0.2 - rnd() * 0.9 : 0.2 + rnd() * (h - 0.4);
    if (clear(x, y)) continue;
    p.set(x, y, zf + 0.012 + rnd() * 0.006);
    q.setFromAxisAngle(zAxis, rnd() * Math.PI);
    const w = 0.5 + rnd() * 1.3;
    sc.set(w, w * (0.45 + rnd() * 0.5), 1);
    m.compose(p, q, sc);
    moss.setMatrixAt(i, m);
    col.setHSL(0.26 + rnd() * 0.04, 0.45, 0.22 + rnd() * 0.14);
    moss.setColorAt(i++, col);
  }
  moss.count = i;
  moss.raycast = () => {};
  moss.renderOrder = 1;
  g.add(moss);
  // grass out of the cracks: a tuft here and there, its blades out from the wall and hanging
  const tufts = Math.round((x1 - x0) * 0.9), per = 14;
  const grass = new THREE.InstancedMesh(bladeGeometry(), BLADES, tufts * per);
  const dir = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let j = 0;
  guard = 0;
  for (let t = 0; t < tufts && guard++ < tufts * 20; t++) {
    const tx = x0 + 0.2 + rnd() * (x1 - x0 - 0.4), ty = 0.3 + rnd() * (h - 0.7);
    if (clear(tx, ty)) { t--; continue; }
    for (let k = 0; k < per; k++) {
      p.set(tx + (rnd() - 0.5) * 0.12, ty + (rnd() - 0.5) * 0.06, zf + 0.02);
      dir.set((rnd() - 0.5) * 0.8, -0.2 - rnd() * 0.9, 1).normalize();
      q.setFromUnitVectors(up, dir).multiply(new THREE.Quaternion().setFromAxisAngle(up, rnd() * Math.PI));
      sc.set(0.035 + rnd() * 0.02, 0.22 + rnd() * 0.22, 1);
      m.compose(p, q, sc);
      grass.setMatrixAt(j++, m);
    }
  }
  grass.count = j;
  grass.raycast = () => {};
  g.add(grass);
  return g;
};

let wedgeGeo: THREE.BufferGeometry | null = null;
/** One brick of a ring: a wedge, its inner edge a little narrower than its outer, its foot at the origin and growing out along +y. */
const brickWedge = (): THREE.BufferGeometry => {
  if (wedgeGeo) return wedgeGeo;
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) pos.setX(i, pos.getX(i) * (pos.getY(i) > 0 ? 1 : 0.82));
  geo.translate(0, 0.5, 0);
  geo.computeVertexNormals();
  wedgeGeo = geo;
  return geo;
};
const BRICKS = mat('#ffffff', { roughness: 0.95 });
const MORTAR = mat('#d9cfb6', { roughness: 1 });

/** A ring of bricks to be laid: its centre, the plane it stands in, and its rows, each from radius r0 to r1 in n bricks. */
type Ring = { x: number; y: number; z: number; rows: { r0: number; r1: number; n: number }[]; seed: number };

/**
 * Lays the brick rings of a front as the set has them: wedge-shaped bricks set radially round the
 * door and the windows, two rows round a door, each brick its own size and lean and shade of red,
 * standing proud of a bed of pale mortar that shows in the joints between them. All the rings of
 * one front are one instanced mesh, and their mortar beds one mesh.
 */
const brickRings = (rings: Ring[], depth = 0.1): THREE.Object3D[] => {
  let total = 0;
  rings.forEach((r) => r.rows.forEach((row) => (total += row.n)));
  const bricks = new THREE.InstancedMesh(brickWedge(), BRICKS, total);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color(), axis = new THREE.Vector3(0, 0, 1);
  const beds: THREE.BufferGeometry[] = [];
  const gap = 0.014;
  let i = 0;
  rings.forEach(({ x, y, z, rows, seed }) => {
    let sd = seed * 131 + 7;
    const rnd = () => { sd = (sd * 16807 + 11) % 2147483647; return (sd & 0x7fffffff) / 2147483647; };
    rows.forEach(({ r0, r1, n }, k) => {
      const pitch = (Math.PI * 2) / n;
      for (let j = 0; j < n; j++) {
        // the rows are staggered, and every brick is a little off its line
        const a = (j + 0.5 * k + (rnd() - 0.5) * 0.1) * pitch;
        const rin = r0 + rnd() * 0.01;
        const w = (r0 + (r1 - r0) / 2) * pitch - gap - rnd() * 0.01;
        p.set(x + Math.cos(a) * rin, y + Math.sin(a) * rin, z + depth / 2);
        q.setFromAxisAngle(axis, a - Math.PI / 2 + (rnd() - 0.5) * 0.05);
        sc.set(w, r1 - r0 - gap * 0.6, depth * (0.8 + rnd() * 0.35));
        m.compose(p, q, sc);
        bricks.setMatrixAt(i, m);
        // from brown-red through red to an orange-red, some bricks burnt darker
        col.setHSL(0.025 + rnd() * 0.035, 0.42 + rnd() * 0.2, 0.28 + rnd() * 0.17);
        bricks.setColorAt(i++, col);
      }
    });
    const shape = new THREE.Shape();
    shape.absarc(x, y, rows[rows.length - 1].r1 + 0.012, 0, Math.PI * 2, false);
    const hole = new THREE.Path();
    hole.absarc(x, y, rows[0].r0 - 0.012, 0, Math.PI * 2, true);
    shape.holes.push(hole);
    beds.push(new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false, curveSegments: 40 }).translate(0, 0, z + 0.004));
  });
  bricks.castShadow = true;
  bricks.receiveShadow = true;
  const mortar = new THREE.Mesh(mergeGeometries(beds, false) ?? beds[0], MORTAR);
  mortar.receiveShadow = true;
  return [bricks, mortar];
};

const GRASS: Record<TimeOfDay, [string, string]> = {
  golden: ['#1f4a0c', '#8fb02e'],
  day: ['#174e08', '#72b32a'],
  night: ['#0b1f12', '#3a6a4a'],
};

/**
 * A hipped roof: a ridge along x over a rectangle of eaves, length by width, rising to height.
 * The eaves sit at y 0 and the ridge at y height, the whole thing centred on the origin.
 */
const hippedRoof = (length: number, width: number, height: number): THREE.BufferGeometry => {
  const l = length / 2, w = width / 2, r = Math.max(0.5, l - w);
  const e0 = [-l, 0, -w], e1 = [l, 0, -w], e2 = [l, 0, w], e3 = [-l, 0, w], r0 = [-r, height, 0], r1 = [r, height, 0];
  const tri = (...v: number[][]) => v.flat();
  const pos = [
    ...tri(e3, e2, r1), ...tri(e3, r1, r0),
    ...tri(e1, e0, r0), ...tri(e1, r0, r1),
    ...tri(e0, e3, r0), ...tri(e2, e1, r1),
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const uv: number[] = [];
  for (let i = 0; i < pos.length; i += 3) uv.push(pos[i] * 0.5, pos[i + 1] * 0.5 + pos[i + 2] * 0.5);
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
};

/** A gabled roof with its ridge along z: two slopes and two gable ends, eaves at y 0. */
const gableRoof = (length: number, width: number, height: number): THREE.BufferGeometry => {
  const l = length / 2, w = width / 2;
  const a = [-w, 0, -l], b = [w, 0, -l], c = [w, 0, l], d = [-w, 0, l], p = [0, height, -l], q = [0, height, l];
  const tri = (...v: number[][]) => v.flat();
  const pos = [
    ...tri(d, c, q), ...tri(a, p, b), ...tri(a, d, q), ...tri(a, q, p), ...tri(b, p, q), ...tri(b, q, c),
    ...tri(a, b, p), ...tri(d, q, c),
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const uv: number[] = [];
  for (let i = 0; i < pos.length; i += 3) uv.push(pos[i + 2] * 0.5, pos[i + 1] * 0.5 + pos[i] * 0.5);
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
};

export class Garden implements World {
  readonly scene = new THREE.Scene();
  readonly place = 'the garden';
  readonly colliders: Collider[] = [];
  readonly interactables: Interactable[] = [];
  readonly spawn = { position: new THREE.Vector3(0, 0, 1.3), yaw: Math.PI };
  readonly benchSeat: Seat = { eye: new THREE.Vector3(BENCH.x, groundAt(BENCH.x, BENCH.z) + 0.92, BENCH.z), look: new THREE.Vector3(BENCH.x - 1.5, groundAt(BENCH.x, BENCH.z) - 1.2, BENCH.z + 14) };
  private sun = new THREE.DirectionalLight('#ffd59a', 3);
  private hemi = new THREE.HemisphereLight('#9fb8d8', '#4a5a2a', 0.9);
  /** a cool light from the far side of the sun: a thin bright edge that lifts things off the grass */
  private rim = new THREE.DirectionalLight('#a8c0e8', 0.6);
  private sky = new Sky();
  private grass: Grass;
  private fireflies = new Fireflies();
  private butterflies: Butterflies;
  private smoke: Smoke;
  private rings = new SmokeRings();
  private fireworks = new Fireworks(new THREE.Vector3(5, heightAt(5, 27), 27));
  /** the page wires the bang to the audio */
  onFirework: ((color: string) => void) | null = null;
  onDragon: (() => void) | null = null;
  private nightOnly: THREE.Object3D[] = [];
  private windows: THREE.MeshStandardMaterial[] = [];
  private treeLight = new THREE.PointLight("#ffb766", 0, 18, 1.5);
  private trees = new Trees();
  private water: Water | null = null;
  /** a still lake that stands in for the mirror while the garden is drawn through a window */
  private stillWater: THREE.Mesh | null = null;
  private partyLanterns: THREE.Object3D | null = null;
  private night = false;
  private doorPivot = new THREE.Group();
  /** the circle in the doorway, which the page fills with the hall while the door is open */
  doorView!: THREE.Mesh;
  readonly seenThroughHide: THREE.Object3D[] = [];
  private doorOpen = 0;
  private doorTarget = 0;
  private time: TimeOfDay = 'golden';

  constructor(private hooks: GardenHooks, private quality = 1) {
    const s = this.scene;
    s.add(this.sky.mesh);
    this.sky.mesh.raycast = () => {};
    const ground = makeGround();
    ground.raycast = () => {};
    s.add(ground);
    const face = makeFacePatch();
    face.raycast = () => {};
    s.add(face);
    s.add(this.hemi);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -24; sc.right = 24; sc.top = 24; sc.bottom = -24; sc.near = 1; sc.far = 120;
    this.sun.shadow.bias = -0.0015;
    this.sun.shadow.normalBias = 0.06;
    s.add(this.sun, this.sun.target);
    s.add(this.rim);

    const { mask, min, size } = this.paintMask();
    this.grass = new Grass(mask, min, size, quality);
    this.grass.group.traverse((o) => (o.raycast = () => {}));
    s.add(this.grass.group);
    s.add(this.fireflies.points);

    this.facade();
    this.lawn();
    this.path();
    this.fenceAndGate();
    this.beds();
    this.hedges();
    this.neighbours();
    this.partyField();
    this.theWater();
    this.props();
    this.walls();
    s.add(this.trees.group);

    this.butterflies = new Butterflies([
      new THREE.Vector3(-1.9, 1.0, 2.0), new THREE.Vector3(2.2, 1.1, 2.4), new THREE.Vector3(5.5, 0.7, 4.5),
      new THREE.Vector3(-4, 0.8, 6), new THREE.Vector3(3, 0.9, 7.5),
    ]);
    s.add(this.butterflies.group);
    const chimneyTop = new THREE.Vector3(CHIMNEYS[0][0], heightAt(CHIMNEYS[0][0], CHIMNEYS[0][1]) - CHIMNEY_SINK + 1.9, CHIMNEYS[0][1]);
    this.smoke = new Smoke(chimneyTop, 36, 0.45, new THREE.Vector3(0.3, 0, 0.12), 0.8);
    s.add(this.smoke.points);
    s.add(this.rings.group);
    s.add(this.fireworks.group);
    this.fireworks.onBurst = (c) => this.onFirework?.(c);
    this.fireworks.onDragon = () => this.onDragon?.();
    this.greenDragon();
    this.foxgloves();
    
    s.add(this.treeLight);

    this.setLight('golden');
  }

  floorAt(x: number, z: number): number { return heightAt(x, z); }

  clamp(p: THREE.Vector3): void {
    const r = Math.hypot(p.x, p.z);
    if (r > 75) {
      p.x *= 75 / r;
      p.z *= 75 / r;
    }
    // the Water's edge
    if (p.z > 36.8) p.z = 36.8;
  }

  setLight(t: TimeOfDay): void {
    const p: Palette = PALETTES[t];
    this.time = t;
    this.night = p.night > 0.5;
    this.sun.color.copy(p.sun);
    this.sun.intensity = p.sunIntensity;
    this.rim.position.copy(p.sunDir).multiplyScalar(-1).setY(0.6).normalize().multiplyScalar(40);
    this.rim.intensity = this.night ? 0.25 : 0.6;
    this.hemi.color.copy(p.sky);
    this.hemi.groundColor.copy(p.ground);
    this.hemi.intensity = p.hemi;
    this.scene.fog = new THREE.Fog(p.fog, p.fogNear, p.fogFar);
    this.sky.setPalette(p);
    this.grass.setPalette(p, ...GRASS[t]);
    this.nightOnly.forEach((o) => (o.visible = this.night));
    this.windows.forEach((m) => (m.emissiveIntensity = this.night ? 1.6 : t === 'golden' ? 0.25 : 0.05));
    this.treeLight.intensity = this.night ? 40 : 0;
    this.festive.forEach(({ m, night, golden }) => (m.emissiveIntensity = this.night ? night : t === 'golden' ? golden : 0));
    this.smoke.points.visible = true;
    if (this.water) {
      // the Water takes the hour's sun and a body colour that reads at any angle
      const u = this.water.material.uniforms;
      (u.sunColor.value as THREE.Color).copy(p.sun).multiplyScalar(this.night ? 0.35 : 0.9);
      (u.waterColor.value as THREE.Color).set(this.night ? '#1a2a44' : t === 'day' ? '#4e8fae' : '#4f879c');
      if (this.stillWater) (this.stillWater.material as THREE.MeshStandardMaterial).color.copy(u.waterColor.value as THREE.Color);
    }
  }

  openDoor(): void { this.doorTarget = 1; }
  shutDoor(): void { this.doorTarget = 0; this.doorOpen = 0; this.doorPivot.rotation.y = 0; }

  /** Through a window the lake's mirror would draw the whole garden again; a still lake stands in for it. */
  seenThrough(on: boolean): void {
    if (!this.water || !this.stillWater) return;
    this.water.visible = !on;
    this.stillWater.visible = on;
  }

  update(dt: number, time: number, camera: THREE.PerspectiveCamera): void {
    const cam = camera.position;
    if (this.doorOpen !== this.doorTarget) {
      this.doorOpen = THREE.MathUtils.clamp(this.doorOpen + (this.doorTarget ? dt * 1.4 : -dt * 3), 0, 1);
      this.doorPivot.rotation.y = -1.75 * (1 - Math.pow(1 - this.doorOpen, 3));
    }
    this.sky.update(time, cam);
    this.grass.update(time, cam);
    this.fireflies.update(dt, time, cam, this.night);
    this.butterflies.update(time, !this.night);
    this.smoke.update(dt, time);
    this.rings.update(dt);
    this.fireworks.update(dt, this.night);
    this.trees.update(time);
    if (this.water) {
      this.water.material.uniforms.time.value = time * 0.6;
      this.water.material.uniforms.sunDirection.value.copy(PALETTES[this.time].sunDir);
    }
    if (this.millWheel) this.millWheel.rotation.z = -time * 0.35;
    this.washing.forEach((c, i) => (c.rotation.x = Math.sin(time * 1.3 + i) * 0.1));
    // the sun's shadow box follows you about
    const p = PALETTES[this.time];
    const texel = 48 / 2048;
    const snapped = new THREE.Vector3(Math.round(cam.x / texel) * texel, Math.round(cam.y / texel) * texel, Math.round(cam.z / texel) * texel);
    this.sun.position.copy(snapped).addScaledVector(p.sunDir, 50);
    this.sun.target.position.copy(snapped);
    this.sun.target.updateMatrixWorld();
  }

  /** Daisies and buttercups scattered over the terrace and the field, thicker in patches. */
  private lawn(): void {
    const kinds = [
      { tex: lawnFlower('#f4f0e4', 8, '#f2d060', 6), spots: [] as THREE.Vector3[], share: 0.45 },
      { tex: lawnFlower('#f2c83a', 5, '#d89a20', 6), spots: [] as THREE.Vector3[], share: 0.3 },
      { tex: lawnFlower('#8aa8e8', 4, '#f8f8f8', 5), spots: [] as THREE.Vector3[], share: 0.13 },
      { tex: lawnFlower('#e8a8c8', 12, '#f0c8d8', 4), spots: [] as THREE.Vector3[], share: 0.12 },
    ];
    const inBed = (x: number, z: number) => (x > -3.5 && x < -1.0 && z > 0.4 && z < 3.6) || (x > 1.2 && x < 3.6 && z > 1.7 && z < 3.8) || (x > 4.0 && x < 7.6 && z > 3.0 && z < 6.4);
    for (let i = 0; i < 3200; i++) {
      const x = -24 + Math.random() * 36, z = 0.5 + Math.random() * 30;
      // patches: more where a noise says so, none on the path, the lane, the beds or under the hedges
      const n = Math.sin(x * 0.4) * Math.cos(z * 0.35) + Math.sin(x * 0.13 + z * 0.2);
      if (n < 0.2 && Math.random() > 0.25) continue;
      if (Math.abs(x - 0.3) < 0.8 && z < 11) continue;
      if (z > 9.5 && z < 12) continue;
      if (inBed(x, z) || (Math.abs(x - 6.2) < 0.6 && z < 8.7)) continue;
      let r = Math.random();
      const kind = kinds.find((k) => (r -= k.share) <= 0) ?? kinds[0];
      kind.spots.push(new THREE.Vector3(x, groundAt(x, z) + 0.05 + Math.random() * 0.06, z));
    }
    kinds.forEach((k) => this.scene.add(lawnFlowers(k.spots, k.tex)));
  }

  /** Blows a smoke ring from the bench. */
  puff(camera: THREE.PerspectiveCamera): void {
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const from = camera.position.clone().addScaledVector(dir, 0.35);
    from.y -= 0.06;
    dir.y += 0.25;
    this.rings.puff(from, dir.normalize());
  }

  // ---------------------------------------------------------------- the ground plan

  /** Where there is no grass: under the flagstones, the beds, the lane, the houses, and the Water. */
  private paintMask(): { mask: THREE.Texture; min: THREE.Vector2; size: THREE.Vector2 } {
    const min = new THREE.Vector2(-62, -14), size = new THREE.Vector2(104, 84);
    const R = 1024;
    const px = (x: number) => ((x - min.x) / size.x) * R;
    const pz = (z: number) => ((z - min.y) / size.y) * R;
    const sx = R / size.x, sz = R / size.y;
    const tex = canvasTexture(R, R, (ctx) => {
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, R, R);
      ctx.fillStyle = '#000';
      // each flagstone, a little smaller than the stone so the grass meets its edge
      this.flags().forEach((f) => {
        ctx.save();
        ctx.translate(px(f.x), pz(f.z));
        ctx.rotate(-f.rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, (f.w * 0.5 + 0.04) * sx, (f.d * 0.5 + 0.04) * sz, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
      // the lane
      ctx.fillRect(0, pz(9.7), R, pz(11.9) - pz(9.7));
      // the house front; the Hill's grass runs down over the back of the brow, which meets it there
      ctx.fillRect(px(-30.4), pz(-1.0), px(2.8) - px(-30.4), pz(-0.1) - pz(-1.0));
      // the neighbours' fronts
      NEIGHBOURS.forEach((n) => ctx.fillRect(px(n.x - 2.4), pz(ROW_FACE - 0.9), 4.8 * sx, 1.0 * sz));
      // the beds and the vegetable patch, which keeps a few tufts
      ctx.fillRect(px(-5.0), pz(0.6), px(-2.9) - px(-5.0), pz(3.4) - pz(0.6));
      ctx.fillRect(px(1.4), pz(1.9), px(3.4) - px(1.4), pz(3.6) - pz(1.9));
      ctx.fillStyle = '#333';
      ctx.fillRect(px(4.2), pz(3.2), px(7.4) - px(4.2), pz(6.2) - pz(3.2));
      ctx.fillStyle = '#000';
      // under the bench
      ctx.beginPath();
      ctx.ellipse(px(BENCH.x), pz(BENCH.z), 0.62 * sx, 0.3 * sz, -BENCH.yaw, 0, Math.PI * 2);
      ctx.fill();
      // the Water and the stream: no grass where the ground is under the water, and a bare strip of
      // sand just above it
      const step = 2;
      for (let j = Math.floor(pz(30)); j < R; j += step) {
        const z = min.y + (j / R) * size.y;
        for (let i = 0; i < R; i += step) {
          const x = min.x + (i / R) * size.x;
          const d = Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz);
          if (d > 1.3 && !(x < -20 && Math.abs(z - 47) < 3.5)) continue;
          const h = heightAt(x, z);
          if (h < LAKE.level + 0.08) ctx.fillRect(i, j, step, step);
          else if (h < LAKE.level + 0.3) { ctx.fillStyle = '#777'; ctx.fillRect(i, j, step, step); ctx.fillStyle = '#000'; }
        }
      }
      // the grass grows right up to the Party Tree and the tents: a bare ring under them would
      // read as a dark disc on the field. Only the dancing floor is trodden thin.
      ctx.fillStyle = '#777';
      ctx.beginPath();
      ctx.ellipse(px(3), pz(33), 3.4 * sx, 2.4 * sz, 0, 0, Math.PI * 2);
      ctx.fill();
    }, 1, false);
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.flipY = false;
    tex.repeat.set(1, 1);
    return { mask: tex, min, size };
  }

  private flagCache: Flag[] | null = null;
  /**
   * The stones of the way up to the door: the landing outside it, paved with big flat slabs laid
   * close with grass in the joints, then the flight of steps down the bank to the gate, bare
   * ground under the gate itself, and a last step or two down to the lane.
   */
  private flags(): Flag[] {
    if (!this.flagCache) {
      const landing: Flag[] = [{ x: 0, z: 0.55, w: 1.6, d: 0.8, rot: 0 }];
      [1.3, 2.2, 3.1].forEach((z, i) => {
        landing.push({ x: -0.55 + (i % 2) * 0.08, z, w: 0.95, d: 0.6, rot: (i - 1) * 0.08 });
        landing.push({ x: 0.7 - (i % 2) * 0.06, z: z + 0.04, w: 0.95, d: 0.6, rot: (1 - i) * 0.06 });
      });
      const pts = this.pathPoints(240);
      this.flagCache = [...landing, ...stairLayout(pts, groundAt, 5, [GATE.z]).filter((f) => f.z > 3.45 && f.z < 10.1)];
    }
    return this.flagCache;
  }

  /**
   * The line of the path, as the set has it: from the landing at the door it leaves between the
   * beds heading a little east of south, bows out east over the lawn by the sunflower bed as it
   * goes down the bank, and comes back to the gate, which stands east of the door. Climbing from
   * the lane you bend left, and come to the door from its right-hand side.
   */
  private pathPoints(n = 48): THREE.Vector3[] {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0.3), new THREE.Vector3(0.1, 0, 2.0), new THREE.Vector3(0.5, 0, 3.6), new THREE.Vector3(1.6, 0, 4.6),
      new THREE.Vector3(2.3, 0, 5.6), new THREE.Vector3(2.2, 0, 7.0), new THREE.Vector3(1.6, 0, 8.2), new THREE.Vector3(GATE.x, 0, 9.4), new THREE.Vector3(GATE.x, 0, 10.8),
    ]);
    return curve.getPoints(n);
  }

  private onGround<T extends THREE.Object3D>(o: T, x: number, z: number, dy = 0, tilt = false): T {
    o.position.set(x, groundAt(x, z) + dy, z);
    if (tilt) o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normalAt(x, z));
    this.scene.add(o);
    return o;
  }

  private look(object: THREE.Object3D, name: string, line: string, act?: string, onUse?: () => void, reach?: number): void {
    this.interactables.push({ object, name, line, act, onUse, reach });
  }

  // ---------------------------------------------------------------- the house front

  private facade(): void {
    const s = this.scene;
    // the front of Bag End as the set has it: ochre lime plaster in the face of the Hill, brick
    // arches round the door and every window, a timber porch over the door, and the turf over all
    const front = M.ochre();
    const brickMat = M.brick(2);
    const frameM = mat('#2f5220', { roughness: 0.8 });
    const g = new THREE.Group();
    const X0 = -30.4, X1 = 2.8;
    // the front steps in and out along its length, as the set's does, each room its own bay:
    // bedroom, study, dining room, kitchen, parlour, and the entrance hall with the door
    const bays: [number, number, number][] = [[-30.4, -25, -0.3], [-25, -20, -0.1], [-20, -14.6, -0.3], [-14.6, -9.2, -0.1], [-9.2, -2.6, 0.0], [-2.6, 2.8, 0.3]];
    const bayZ = (x: number): number => (bays.find(([a, b]) => x >= a && x < b) ?? bays[2])[2];
    bays.forEach(([a, b, dz], i) => {
      const parts = this.bay(a, b, dz, front, brickMat, 2.85, 1.8, heightAt, i === 0, i === bays.length - 1);
      g.add(...parts);
      // the blocks of the front and their turf stand where the hall is; they go when the hall is seen from inside
      this.seenThroughHide.push(parts[0], parts[2]);
    });
    // the ends of the front are buried in the Hill, whose turf banks down round them; a shrub
    // stands at the foot of each bank, ferns grow in its shade, and ivy trails over the corner
    const fernSpots: { x: number; y: number; z: number; size: number }[] = [];
    [X0, X1].forEach((x, i) => {
      const out = i === 0 ? -1 : 1;
      const fx = x + out * 1.0, fz = 0.75;
      const foot = bush(0.75, '#4a8a34', 170);
      foot.position.set(fx, groundAt(fx, fz) - 0.03, fz);
      g.add(foot);
      [[0.35, 0.55, 0.42], [0.85, 0.15, 0.5], [1.5, 0.45, 0.38], [0.6, -0.1, 0.34]].forEach(([dx, z, size]) => {
        const sx = x + out * dx;
        fernSpots.push({ x: sx, y: groundAt(sx, z) - 0.01, z, size });
      });
      const trail = ivy(1.4, 1.1);
      trail.position.set(x + out * 0.03, 0.9, -0.85);
      trail.rotation.y = out * Math.PI / 2;
      g.add(trail);
    });
    g.add(ferns(fernSpots));
    // the door, in its brick arch, with the porch over it and a lantern hanging from the porch
    // hinged on the east side, as the film's is, and swinging inward
    const door = roundDoor(0.72);
    door.position.set(-0.72, 0, 0);
    this.dressDoor(door);
    shadowed(door);
    this.doorPivot.add(door);
    this.doorPivot.position.set(0.72, 0.86, -0.25 + 0.3);
    g.add(this.doorPivot);
    const hall = new THREE.Mesh(new THREE.CircleGeometry(0.72, 32), new THREE.MeshBasicMaterial({ color: '#1a1008' }));
    // a hair in front of the door bay's face, so it does not fight it for depth; the shut door still covers it
    hall.position.set(0, 0.86, 0.012);
    g.add(hall);
    this.doorView = hall;
    this.seenThroughHide.push(hall, this.doorPivot);
    // the thick timber ring the door shuts against, and the brick arch round that
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.105, 12, 56), M.darkOak());
    ring.position.set(0, 0.86, 0.04);
    g.add(ring);
    // the brick rings round the door and every window are laid together at the end
    const rings: Ring[] = [{ x: 0, y: 0.86, z: 0.0, rows: [{ r0: 0.93, r1: 1.045, n: 44 }, { r0: 1.055, r1: 1.17, n: 48 }], seed: 1 }];
    // the porch, as the set has it: a pitched roof of boards and shingles on two rafters that run
    // back into the wall and rest on a plate against it under the roof's back edge, a beam along
    // the wall and a fascia along the eaves, carved brackets from the wall up under the rafters
    // at each end with a diagonal brace inside each, and a post under the end of each rafter
    // standing on the ground, with a knee brace up to the rafter. The porch group stands at the
    // wall face, which is at its z -0.1.
    const porch = new THREE.Group();
    const porchWood = mat('#5a4030', { roughness: 1, emissive: '#2a1c10', emissiveIntensity: 0.35 });
    porch.add(boxMesh(3.0, 0.18, 0.2, DARK_WOOD, 0, 0.17, -0.1));
    porch.add(boxMesh(2.8, 0.16, 0.32, DARK_WOOD, 0, 0, -0.05));
    const deck = new THREE.Group();
    deck.rotation.x = 0.28;
    deck.position.set(0, 0.14, 0.36);
    deck.add(boxMesh(3.0, 0.1, 1.18, porchWood, 0, 0, 0));
    // the shingles lie on the boards in courses from the eaves up, each course over the top of the one below
    for (let i = 0; i < 8; i++) deck.add(boxMesh(3.0, 0.025, 0.2, mat(i % 2 ? '#6a4a36' : '#5a4030', { roughness: 1 }), 0, 0.055 + (7 - i) * 0.012, -0.48 + i * 0.15));
    deck.add(boxMesh(3.0, 0.12, 0.1, DARK_WOOD, 0, -0.11, 0.5));
    [-1.12, 1.12].forEach((x) => deck.add(boxMesh(0.14, 0.14, 1.12, DARK_WOOD, x, -0.12, -0.02)));
    porch.add(deck);
    // the bracket: a board the shape of a corbel, its top along the rafter, its nose at the
    // rafter's middle and a scalloped sweep back down to the wall, set a little into the face
    const corbel = new THREE.Shape();
    corbel.moveTo(-0.16, 0.11);
    corbel.lineTo(0.4, -0.05);
    corbel.lineTo(0.4, -0.15);
    corbel.quadraticCurveTo(0.4, -0.24, 0.32, -0.25);
    corbel.quadraticCurveTo(0.26, -0.33, 0.17, -0.41);
    corbel.quadraticCurveTo(0.1, -0.47, 0.01, -0.56);
    corbel.quadraticCurveTo(-0.06, -0.63, -0.16, -0.72);
    corbel.closePath();
    const corbelGeo = new THREE.ExtrudeGeometry(corbel, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 8 });
    [-1.12, 1.12].forEach((x) => {
      const bracket = new THREE.Mesh(corbelGeo, DARK_WOOD);
      bracket.rotation.y = -Math.PI / 2;
      bracket.position.set(x + 0.08, 0, 0);
      porch.add(bracket);
      const brace = boxMesh(0.11, 0.11, 0.82, DARK_WOOD, x, -0.3, 0.1);
      brace.rotation.x = -0.9;
      porch.add(brace);
      // the post stands on the ground beside the landing and runs up into the rafter's end,
      // with a knee brace from the post back up to the rafter
      const foot = groundAt(x, 0.79) - 2.06;
      porch.add(boxMesh(0.13, -0.1 - foot + 0.04, 0.13, DARK_WOOD, x, (foot - 0.06) / 2, 0.69));
      const knee = boxMesh(0.09, 0.09, 0.66, DARK_WOOD, x, -0.37, 0.52);
      knee.rotation.x = 0.955;
      porch.add(knee);
      this.colliders.push(post(x, 0.79, 0.14));
    });
    porch.position.set(0, 2.06, 0.1);
    shadowed(porch);
    g.add(porch);
    const lamp = lanternOutside();
    lamp.position.set(0.85, 1.72, 0.55);
    g.add(lamp);
    g.add(cylMesh(0.006, 0.006, 0.18, IRON, 0.85, 2.06, 0.55, 4));
    const lampLight = new THREE.PointLight('#ffb766', 7, 8, 2);
    lampLight.position.set(0.85, 1.7, 0.7);
    g.add(lampLight);
    this.nightOnly.push(lampLight);
    this.look(door, 'The front door', 'Round, green, with a brass knob in the exact middle. Low on the left someone has scratched a mark in the new paint, and after dark it shows a faint blue.', 'go in', () => this.hooks.door(), 2.4);
    // the windows of the best rooms, each where its room is, lit from inside after dark
    WINDOWS.forEach((x) => {
      const parts = this.roundWindow(x, 1.3, bayZ(x), 0.4, frameM, rings);
      g.add(...parts);
      // the pane, frame and bars go when the garden is seen from inside, since the hole has its own
      this.seenThroughHide.push(...parts.slice(0, 4));
    });
    // the two small round windows either side of the door, as the film's front has them; the
    // hall has its own on the inside, so these go when the garden is seen from in there
    [-1.7, 1.7].forEach((x) => {
      const parts = this.roundWindow(x, 1.3, 0.3, 0.3, frameM, rings);
      g.add(...parts);
      this.seenThroughHide.push(...parts.slice(0, 4));
    });
    g.add(...brickRings(rings));
    // the face is mostly hidden, as the set's is: climbers up and across every bay between the
    // windows, roses on some, and a run over the top of each window; moss over the plaster that
    // shows, and grass out of the cracks. The door, the porch and the windows stay clear.
    // the openings and a margin of a hand's two breadths round each: nothing green crosses them
    const MARGIN = 0.25;
    const clear = (x: number, y: number): boolean => (Math.abs(x) < 2.6 && y < 2.45) || WINDOWS.some((wx) => Math.hypot(x - wx, y - 1.3) < 0.62 + MARGIN || (Math.abs(x - wx) < 0.55 && y > 0.6 && y < 1.3));
    const ivyPanels: { x: number; y: number; z: number; height: number; spread: number }[] = [], rosePanels: typeof ivyPanels = [];
    let k = 0;
    bays.forEach(([a, b, dz]) => {
      const z = -0.3 + dz;
      // the door bay keeps its own ivy either side of the porch and nothing across the front
      if (a < 0 && b > 0) return;
      const inBay = WINDOWS.filter((wx) => wx > a && wx < b).sort((p, q) => p - q);
      const edges = [a + 0.15, ...inBay.flatMap((wx) => [wx - 0.62 - MARGIN - 0.05, wx + 0.62 + MARGIN + 0.05]), b - 0.15];
      for (let i = 0; i < edges.length; i += 2) {
        const lo = edges[i], hi = edges[i + 1], width = hi - lo;
        if (width < 0.7) continue;
        const parts = width > 2.6 ? 2 : 1;
        for (let j = 0; j < parts; j++) {
          const cx = lo + (width * (j + 0.5)) / parts;
          const panel = { x: cx, y: 0.05, z, height: 2.1 + 0.6 * Math.abs(Math.sin(cx * 1.3 + 2)), spread: (width / parts) * 0.92 };
          (k++ % 3 === 1 ? rosePanels : ivyPanels).push(panel);
        }
      }
      // a run of ivy over the top of each window, above its ring
      inBay.forEach((wx) => ivyPanels.push({ x: wx, y: 1.3 + 0.62 + MARGIN + 0.02, z, height: 0.5, spread: 1.3 }));
    });
    g.add(ivyWall(ivyPanels, '#2f6a22'));
    g.add(ivyWall(rosePanels, '#3f7e2c', 'round', '#e8a0b0'));
    bays.forEach(([a, b, dz], i) => g.add(wallCover(a + 0.1, b - 0.1, -0.3 + dz, 2.85, clear, 3 + i)));
    // ferns and shrubs along the foot between the hydrangeas
    [-9.9, -16.1, -22.0, -28.6].forEach((x) => {
      const shrub = bush(0.5, '#3f7a2a', 110);
      shrub.position.set(x, groundAt(x, 0.5 + bayZ(x)) - 0.03, 0.5 + bayZ(x));
      g.add(shrub);
    });
    [-5.0, -7.2, -10.8, -13.0, -15.3, -18.5, -20.0, -23.6, -25.0, -27.0, -29.2].forEach((x, i) => fernSpots.push({ x, y: groundAt(x, 0.42 + bayZ(x)) - 0.01, z: 0.42 + bayZ(x), size: 0.34 + (i % 3) * 0.05 }));
    // pots either side of the door, hydrangeas along the foot of the wall, ivy up it
    [[-1.3, 0.25, '#c8302a'], [1.4, 0.3, '#e8a0b0'], [-2.6, 0.2, '#c8302a']].forEach(([x, z, c]) => {
      const p = pot(0.16, c as string);
      p.position.set(x as number, groundAt(x as number, z as number), z as number);
      g.add(p);
      this.colliders.push(post(x as number, z as number, 0.2));
    });
    g.add(ferns(fernSpots));
    [[-8.2, '#8aa0d8'], [-14.2, '#e8a0c0'], [-3.9, '#8aa0d8'], [2.2, '#b8a0d8'], [-20.6, '#8aa0d8'], [-26.2, '#e8a0c0'], [-30.0, '#8aa0d8'], [-11.2, '#e8a0c0'], [-17.8, '#8aa0d8'], [-24.2, '#b8a0d8']].forEach(([x, c]) => {
      const h = hydrangea(c as string);
      h.position.set(x as number, groundAt(x as number, 0.25 + bayZ(x as number)) - 0.02, 0.25 + bayZ(x as number));
      g.add(h);
      this.colliders.push(post(x as number, 0.25, 0.55));
    });
    [[-3.0, 1.6], [2.85, 1.6], [-8.6, 1.6], [-15.9, 2.0], [-24.2, 1.8], [-29.6, 1.5]].forEach(([x, h]) => {
      const v = ivy(h, 1.1);
      v.position.set(x, 0.1, -0.26 + bayZ(x));
      g.add(v);
    });
    s.add(g);
    bays.forEach(([a, b, dz]) => this.colliders.push(box((a + b) / 2, -1.2 + dz, b - a, 1.9)));
    this.colliders.push(post(X0 - 0.5, -0.5, 1.2), post(X1 + 0.5, -0.5, 1.2));
    this.look(g.children[0], 'The front of Bag End', 'Ochre plaster in the face of the Hill, brick round every window, and a porch over the door for the rain. The best rooms are along this front, for they are the only ones with windows.', undefined, undefined, 6);

    // the chimneys up on the slope of the Hill, over the parlour fire and the kitchen range, smoking
    CHIMNEYS.forEach(([cx, cz], i) => {
      const chimney = new THREE.Group();
      chimney.add(boxMesh(0.6, 1.9, 0.6, brickMat, 0, 0.95, 0));
      chimney.add(boxMesh(0.76, 0.1, 0.76, brickMat, 0, 1.7, 0));
      chimney.add(cylMesh(0.14, 0.17, 0.3, mat('#8a5a3a'), 0, 1.85, 0, 12));
      shadowed(chimney);
      this.onGround(chimney, cx, cz, -CHIMNEY_SINK);
      this.colliders.push(post(cx, cz, 0.5));
      if (i === 0) this.look(chimney, 'The chimney', 'Smoke from the parlour fire. When it comes out in rings, Bilbo has company, and the company is smoking too.', undefined, undefined, 8);
      if (i === 1) {
        const smoke = new Smoke(new THREE.Vector3(cx, heightAt(cx, cz) - CHIMNEY_SINK + 1.9, cz), 24, 0.45, new THREE.Vector3(0.3, 0, 0.12), 0.8);
        s.add(smoke.points);
        this.extraSmoke.push(smoke);
      }
    });

    // the bench at the bottom of the slope, on the grass just inside the gate beside the path,
    // as the set has it, turned to the path and the field beyond, for a pipe of a morning
    const BX = BENCH.x, BZ = BENCH.z, BY = BENCH.yaw;
    const b = bench();
    b.position.set(BX, groundAt(BX, BZ), BZ);
    b.rotation.y = BY;
    const clay = mat('#e9dcc8', { roughness: 0.7 });
    const pipeStem = cylMesh(0.007, 0.009, 0.3, clay, 0.55, 0.46, -0.05, 8);
    pipeStem.rotation.z = Math.PI / 2;
    pipeStem.rotation.y = 0.4;
    b.add(pipeStem, cylMesh(0.022, 0.018, 0.04, clay, 0.68, 0.48, -0.1, 12));
    shadowed(b);
    s.add(b);
    this.colliders.push(box(BX, BZ, 1.5, 0.9));
    this.onGround(contactShadow(1.5, 0.6, 0, 0, 0.4, 0), BX, BZ, 0.035).rotation.y = BY;
    this.look(b, 'The bench', 'Where Bilbo sits of a morning with a pipe. A wizard sat beside him here once and talked him into something; and later, in a cart below, talked a cousin into something else.', 'sit down', () => this.hooks.sit(), 2.4);
    // a boot-scraper and a watering can
    s.add(boxMesh(0.3, 0.12, 0.03, IRON, -1.0, 0.1, 0.25));
    const can = new THREE.Group();
    can.add(cylMesh(0.1, 0.11, 0.22, mat('#6a8a5a', { roughness: 0.6, metalness: 0.3 }), 0, 0.11, 0, 14));
    const spout = cylMesh(0.015, 0.025, 0.3, mat('#6a8a5a', { roughness: 0.6, metalness: 0.3 }), 0.17, 0.2, 0, 8);
    spout.rotation.z = -1.0;
    can.add(spout);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.012, 6, 16, Math.PI), mat('#6a8a5a', { roughness: 0.6, metalness: 0.3 }));
    handle.position.y = 0.22;
    can.add(handle);
    this.onGround(can, -1.6, 0.6);
    this.look(can, 'A watering can', 'Full. Sam fills it before breakfast and empties it after, and never seems to carry it in between.', undefined, undefined, 2.5);
  }

  /**
   * One bay of a hole's front, from x a to b, its face at z -0.3 + dz: the plastered block cut
   * into the bank, a brick plinth, and the brow of turf over the top, its sod hanging over the
   * plaster and its grass running back to meet the Hill. The brow wraps the corner and banks
   * down to the ground at an end of the front (`capL`, `capR`).
   */
  private bay(a: number, b: number, dz: number, front: THREE.Material, brickMat: THREE.Material, height = 2.85, depth = 1.8, ground: (x: number, z: number) => number = heightAt, capL = false, capR = false): THREE.Object3D[] {
    const w = b - a, cx = (a + b) / 2;
    const turf = turfMaterial();
    const blockGeo = shadeTurf(bayBlock(w + 0.02, height, depth, height - 0.62 * (depth - 0.08) - 0.1));
    // the outer ends of a front are turf, since they stand in the Hill; the steps between bays are plaster
    const block = new THREE.Mesh(blockGeo, [capR ? turf : front, capL ? turf : front, turf, front, front, turf]);
    block.position.set(cx, 0, -0.3 + dz);
    block.receiveShadow = true;
    block.castShadow = true;
    const plinth = boxMesh(w, 0.3, 0.08, brickMat, cx, 0.15, -0.27 + dz);
    const brow = turfBrow(a, b, -0.3 + dz, height, depth, ground, cx, capL, capR);
    return [block, plinth, brow];
  }

  /**
   * A round window in a hole's front: green frame and cross, the pane lit after dark, a brick
   * sill with a pot on it. Its ring of bricks is added to `rings`, to be laid with the front's others.
   */
  private roundWindow(x: number, y: number, dz: number, r: number, frameM: THREE.Material, rings: Ring[]): THREE.Object3D[] {
    const glow = new THREE.MeshStandardMaterial({ color: '#3a3020', emissive: '#ffb347', emissiveIntensity: 0.3, roughness: 0.3 });
    this.windows.push(glow);
    const out: THREE.Object3D[] = [];
    const pane = new THREE.Mesh(new THREE.CircleGeometry(r, 32), glow);
    pane.position.set(x, y, -0.27 + dz);
    out.push(pane);
    const frame = new THREE.Mesh(new THREE.TorusGeometry(r + 0.02, 0.045, 10, 40), frameM);
    frame.position.set(x, y, -0.24 + dz);
    out.push(frame);
    out.push(boxMesh(r * 2, 0.035, 0.03, frameM, x, y, -0.23 + dz), boxMesh(0.035, r * 2, 0.03, frameM, x, y, -0.23 + dz));
    rings.push({ x, y, z: -0.3 + dz, rows: [{ r0: r + 0.075, r1: r + 0.22, n: Math.round(((r + 0.15) * Math.PI * 2) / 0.1) }], seed: Math.round(x * 7 + 50) });
    out.push(boxMesh(r * 2.5, 0.1, 0.25, M.brick(2), x, y - 0.52, -0.17 + dz));
    const p = pot(0.1);
    p.position.set(x + 0.2, y - 0.47, -0.12 + dz);
    out.push(p);
    return out;
  }

  /**
   * Makes a round door the colour of the film's: a clean emerald, darker lines between the planks,
   * the knob in the middle, and no frame of its own, since the timber ring in the wall is the
   * frame. No hinges show on this side: the great scroll hinges are all on the inside face.
   */
  private dressDoor(door: THREE.Group, green = '#1f7d45'): void {
    const face = mat(green, { roughness: 0.7 });
    const line = mat('#145a30', { roughness: 0.8 });
    const dark = new THREE.Color('#2d4d1d'), rimC = new THREE.Color('#2f5220');
    door.children.forEach((c) => {
      const m = c as THREE.Mesh;
      if (!m.isMesh) return;
      const mm = m.material as THREE.MeshStandardMaterial;
      if (mm === DOOR_GREEN) m.material = face;
      else if (mm.color?.equals(dark)) m.material = line;
      else if (mm.color?.equals(rimC)) m.material = mat('#175c33', { roughness: 0.8 });
      else if (mm === DARK_WOOD) m.visible = false;
    });
  }

  // ---------------------------------------------------------------- path, fence, lane

  private path(): void {
    // flagstones sunk in the grass along the level, then big slabs set as steps down the bank,
    // each big enough for two hobbit feet and a basket
    const flagMat = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.95 });
    this.scene.add(flagstones(this.flags(), flagMat, groundAt));
    // the terrace steps down to the bank either side of the steps as a grassy slope, as the set
    // has it, with no wall: the beds' soil is held by their thin stone edging alone, and ferns
    // and tufts of longer grass grow on the slope
    const WZ = 4.1;
    this.scene.add(ferns([[-4.6, 0.38], [-3.2, 0.3], [-1.6, 0.34], [2.0, 0.3], [3.4, 0.4], [4.6, 0.32]].map(([x, size]) => ({ x, y: groundAt(x, WZ + 0.2) - 0.01, z: WZ + 0.2, size }))));

    // the lane along the bottom of the garden, packed earth
    const lane: number[] = [], lidx: number[] = [];
    // in half-metre steps, so it follows the ground instead of the ground showing through it
    const steps = 240;
    for (let i = 0; i <= steps; i++) {
      const x = -60 + (i / steps) * 120;
      [9.9, 11.7].forEach((z) => lane.push(x, groundAt(x, z) + 0.04, z));
      if (i < steps) {
        const a = i * 2;
        lidx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    const lgeo = new THREE.BufferGeometry();
    lgeo.setAttribute('position', new THREE.Float32BufferAttribute(lane, 3));
    lgeo.setIndex(lidx);
    lgeo.computeVertexNormals();
    const laneMesh = new THREE.Mesh(lgeo, mat('#8a7250', { roughness: 1 }));
    laneMesh.receiveShadow = true;
    this.scene.add(laneMesh);
  }

  /** A beam between two points on the ground. */
  private bar(a: THREE.Vector3, b: THREE.Vector3, t: number, material: THREE.Material): THREE.Mesh {
    const len = a.distanceTo(b);
    const m = new THREE.Mesh(new THREE.BoxGeometry(t, t, len), material);
    m.position.lerpVectors(a, b, 0.5);
    m.lookAt(b);
    m.castShadow = true;
    return m;
  }

  private fenceAndGate(): void {
    const s = this.scene;
    const fz = GATE.z, gx = GATE.x;
    const posts: number[] = [];
    for (let x = -33; x <= 6.01; x += 1.5) if (Math.abs(x - gx) > 0.9) posts.push(x);
    posts.push(gx - 0.8, gx + 0.8);
    posts.sort((a, b) => a - b);
    // the fence is wattle, as the set's is: pairs of hazel stakes driven in along the lane, and
    // thin rods woven in and out between them, course on course, grey-brown and gone a little
    // mossy. Every rod is one instance of a thin cane, laid from stake to stake with a bend in it.
    const fence = new THREE.Group();
    const rodMat = mat('#7d6c52', { roughness: 1 });
    const spans = posts.map((x, i) => (i > 0 && !(posts[i - 1] < gx && x > gx) ? [posts[i - 1], x] : null)).filter((v): v is number[] => !!v);
    const courses = 13;
    const rods = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.011, 0.013, 1, 5).rotateZ(Math.PI / 2), rodMat, spans.length * courses);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
    let ri = 0;
    spans.forEach(([x0, x1], si) => {
      const y0 = heightAt(x0, fz), y1 = heightAt(x1, fz);
      for (let c = 0; c < courses; c++) {
        // each course weaves to the other side of the stakes from the one below
        const side = (c + si) % 2 ? 1 : -1;
        const t = 0.1 + c * 0.062;
        p.set((x0 + x1) / 2, (y0 + y1) / 2 + t, fz + side * 0.028);
        const len = Math.hypot(x1 - x0, y1 - y0) + 0.08;
        q.setFromEuler(new THREE.Euler((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.06, Math.atan2(y1 - y0, x1 - x0) + (Math.random() - 0.5) * 0.02));
        sc.set(len, 0.8 + Math.random() * 0.5, 0.8 + Math.random() * 0.5);
        m.compose(p, q, sc);
        rods.setMatrixAt(ri, m);
        col.setHSL(0.09 + Math.random() * 0.03, 0.18 + Math.random() * 0.12, 0.3 + Math.random() * 0.14).lerp(new THREE.Color('#4f6a2e'), Math.random() * 0.25);
        rods.setColorAt(ri++, col);
      }
    });
    rods.castShadow = true;
    rods.receiveShadow = true;
    fence.add(rods);
    posts.forEach((x) => {
      const gatePost = Math.abs(x - gx) < 1;
      const h = gatePost ? 1.15 : 0.98;
      // the stakes stand in pairs, one either side of the weave, the gate's posts stouter
      [-0.045, 0.045].forEach((dz, k) => {
        if (gatePost && k) return;
        const stake = cylMesh(gatePost ? 0.06 : 0.025, gatePost ? 0.07 : 0.032, h, FENCE, x + (gatePost ? 0 : (k ? 0.03 : -0.03)), heightAt(x, fz) + h / 2 - 0.08, fz + (gatePost ? 0 : dz), 7);
        stake.rotation.z = (Math.random() - 0.5) * 0.05;
        stake.castShadow = true;
        fence.add(stake);
      });
      if (gatePost) fence.add(sphereMesh(0.075, FENCE, x, heightAt(x, fz) + h - 0.06, fz, 10));
    });
    s.add(fence);
    this.colliders.push(box((-33 + gx - 0.8) / 2, fz, gx - 0.8 + 33, 0.2), box((gx + 0.8 + 6) / 2, fz, 6 - gx - 0.8, 0.2));
    // the gate, with the sign on it
    // a plain rustic gate: a top rail and a bottom rail, a few uprights, and a brace across
    const gate = new THREE.Group();
    const gy = heightAt(gx, fz);
    [-0.62, -0.21, 0.21, 0.62].forEach((x) => gate.add(cylMesh(0.028, 0.032, 0.86, FENCE, x, 0.47, 0, 6)));
    gate.add(cylMesh(0.035, 0.035, 1.46, FENCE, 0, 0.88, 0.02, 7).rotateZ(Math.PI / 2));
    gate.add(cylMesh(0.03, 0.03, 1.46, FENCE, 0, 0.16, 0.02, 7).rotateZ(Math.PI / 2));
    gate.add(cylMesh(0.025, 0.025, 1.5, FENCE, 0, 0.52, -0.03, 6).rotateZ(Math.PI / 2 - 0.46));
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.3), mat('#ffffff', { map: signboard('NO ADMITTANCE\nEXCEPT ON\nPARTY BUSINESS', '#e9dcbb', '#2a1a10', 'bold 34px Georgia, serif'), roughness: 1 }));
    sign.position.set(0, 0.62, 0.045);
    gate.add(sign);
    const signBack = boxMesh(0.64, 0.34, 0.02, OAK, 0, 0.62, 0.03);
    gate.add(signBack);
    gate.position.set(gx, gy, fz);
    gate.rotation.y = Math.PI;
    shadowed(gate);
    s.add(gate);
    this.look(sign, 'A sign on the gate', 'NO ADMITTANCE EXCEPT ON PARTY BUSINESS. It has not kept anyone out yet, least of all the party.', undefined, undefined, 3);
    // the letterbox inside the gate
    const lb = new THREE.Group();
    lb.add(cylMesh(0.03, 0.035, 0.9, OAK, 0, 0.45, 0, 8));
    lb.add(boxMesh(0.22, 0.18, 0.3, mat('#2e4a2a', { roughness: 0.8 }), 0, 0.98, 0));
    lb.add(boxMesh(0.14, 0.02, 0.01, BRASS, 0, 1.0, 0.155));
    this.onGround(lb, gx - 1.35, 8.3);
    this.colliders.push(post(gx - 1.35, 8.3, 0.15));
    this.look(lb, 'The letterbox', 'Letters from the Sackville-Bagginses, unopened. They are about the spoons. They are always about the spoons.', undefined, undefined, 2.5);
  }

  // ---------------------------------------------------------------- what grows

  private beds(): void {
    const soil = mat('#4a3320', { roughness: 1 });

    // the bed left of the path: hollyhocks against the house and lavender along the front
    const bedL = this.onGround(boxMesh(2.0, 0.12, 2.7, soil), -3.95, 2.0, 0.02);
    bedL.receiveShadow = true;
    const stoneMat = M.stone(1);
    this.onGround(boxMesh(2.1, 0.18, 0.12, stoneMat), -3.95, 3.4, 0.06);
    this.onGround(boxMesh(0.12, 0.18, 2.8, stoneMat), -2.9, 2.0, 0.06);
    this.onGround(boxMesh(0.12, 0.18, 2.8, stoneMat), -5.0, 2.0, 0.06);
    const hollies: THREE.Object3D[] = [];
    ['#e86a8a', '#d83a3a', '#f4e4e0', '#f2c84a', '#c8406a', '#f0a0b0', '#b83050', '#f8d0d8'].forEach((c, i) => {
      const x = -4.7 + (i % 4) * 0.55 + Math.random() * 0.15, z = 0.95 + Math.floor(i / 4) * 0.7 + Math.random() * 0.2;
      hollies.push(this.onGround(hollyhock(c), x, z));
    });
    [[-3.7, 2.95], [-4.45, 2.9], [-3.15, 2.5], [-4.75, 2.3]].forEach(([x, z]) => this.onGround(lavender(), x, z));
    this.colliders.push(box(-3.95, 2.0, 2.1, 2.8));
    this.look(hollies[0], 'Hollyhocks', 'Along the path the way Belladonna planted them, and every summer since. The bees know the way without being told.', undefined, undefined, 3);

    // the bed right of the path: sunflowers that look at the Hill
    const bedR = this.onGround(boxMesh(2.0, 0.12, 1.7, soil), 2.4, 2.75, 0.02);
    bedR.receiveShadow = true;
    this.onGround(boxMesh(2.1, 0.18, 0.12, stoneMat), 2.4, 3.6, 0.06);
    this.onGround(boxMesh(2.1, 0.18, 0.12, stoneMat), 2.4, 1.9, 0.06);
    const suns = [[1.7, 2.3], [2.4, 2.9], [3.1, 2.4], [2.0, 3.2], [2.9, 3.3]].map(([x, z]) => this.onGround(sunflower(), x, z));
    this.colliders.push(box(2.4, 2.75, 2.1, 1.8));
    this.look(suns[1], 'Sunflowers', 'Sam Gamgee’s. He talks to them, and they have grown taller for it than any in the Shire, and a good deal taller than Sam.', undefined, undefined, 3);

    // the vegetable patch: cabbages in rows, and potatoes earthed up in a ridge
    const cabbages: THREE.Object3D[] = [];
    for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) cabbages.push(this.onGround(cabbage(), 4.6 + i * 0.7, 3.6 + r * 0.6));
    for (let i = 0; i < 4; i++) {
      const mound = this.onGround(sphereMesh(0.3, soil, 0, 0, 0, 10), 4.6 + i * 0.7, 5.6, -0.12);
      mound.scale.set(1, 0.4, 1.5);
      for (let k = 0; k < 2; k++) this.onGround(potatoPlant(), 4.6 + i * 0.7 + (k - 0.5) * 0.1, 5.35 + k * 0.45, 0.06);
    }
    this.look(cabbages[5], 'The vegetable patch', 'Cabbages, and beyond them po-ta-toes, says the gardener, and then tells you what to do with them: boil them, mash them, put them in a stew.', undefined, undefined, 3.5);

    // Sam's barrow, left where he was interrupted
    const barrow = new THREE.Group();
    barrow.add(boxMesh(0.5, 0.25, 0.8, OAK, 0, 0.35, 0));
    barrow.add(boxMesh(0.44, 0.1, 0.74, soil, 0, 0.42, 0));
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.035, 8, 20), IRON);
    wheel.position.set(0, 0.17, 0.45);
    barrow.add(wheel);
    barrow.add(cylMesh(0.02, 0.02, 0.4, IRON, 0, 0.17, 0.45, 8).rotateZ(Math.PI / 2));
    [-0.2, 0.2].forEach((x) => {
      barrow.add(cylMesh(0.018, 0.022, 0.7, OAK, x, 0.3, -0.6, 8).rotateX(Math.PI / 2 - 0.3));
      barrow.add(boxMesh(0.04, 0.3, 0.04, OAK, x, 0.1, -0.2));
    });
    barrow.rotation.y = 0.7;
    shadowed(barrow);
    this.onGround(barrow, 3.6, 6.2);
    this.colliders.push(post(3.6, 6.2, 0.5));
    this.onGround(contactShadow(1.0, 1.0, 0, 0, 0.35, 0), 3.6, 6.2, 0.035);
    this.look(barrow, 'A wheelbarrow', 'Sam’s, left where he was interrupted. Sam is often interrupted; it is a talking sort of garden, and he will stop for anyone.', undefined, undefined, 3);
  }

  private hedges(): void {
    const row = (x0: number, z0: number, x1: number, z1: number, name?: string) => {
      const len = Math.hypot(x1 - x0, z1 - z0), y0 = groundAt(x0, z0);
      const g = hedge(len, 1.15, 0.9, (d) => groundAt(x0 + ((x1 - x0) * d) / len, z0 + ((z1 - z0) * d) / len) - y0);
      g.position.set(x0, y0, z0);
      g.rotation.y = Math.atan2(-(z1 - z0), x1 - x0);
      this.scene.add(g);
      if (name) this.look(g, name, 'Clipped every second Tuesday by Sam, whether it needs it or not. A hedge is mostly an excuse to be in the garden.', undefined, undefined, 3);
      return g;
    };
    row(-33.5, 0.5, -33.5, 8.5, 'The hedge');
    row(6.2, 0.5, 6.2, 8.5);
    row(-34.5, 9.6, -42, 9.6);
    row(7, 9.6, 14, 9.6);
    this.colliders.push(box(-33.5, 4.5, 1.0, 8.5), box(6.2, 4.5, 1.0, 8.5));
  }

  // ---------------------------------------------------------------- the neighbours and the field

  private neighbours(): void {
    const brickMat = M.brick(2);
    const frameM = mat('#2f5220', { roughness: 0.8 });
    const hole = (x: number, color: string, face: THREE.Material, name: string, line: string, seed: number) => {
      const g = new THREE.Group();
      const w = 4.8, depth = 1.6;
      // the face stands at ROW_FACE; the bay builder puts a face at -0.3 + dz, so dz carries it there
      const dz = ROW_FACE + 0.3;
      const y = groundAt(x, ROW_FACE + 0.4);
      g.add(...this.bay(x - w / 2, x + w / 2, dz, face, brickMat, 2.5, depth, (gx, gz) => heightAt(gx, gz) - y, true, true));
      const door = roundDoor(0.58);
      this.dressDoor(door, color);
      door.position.set(x, 0.72, ROW_FACE + 0.06);
      g.add(door);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.085, 10, 48), M.darkOak());
      ring.position.set(x, 0.72, ROW_FACE + 0.04);
      g.add(ring);
      const rings: Ring[] = [{ x, y: 0.72, z: ROW_FACE, rows: [{ r0: 0.75, r1: 0.85, n: 36 }, { r0: 0.86, r1: 0.96, n: 40 }], seed: seed + 10 }];
      g.add(...this.roundWindow(x + 1.55, 1.15, dz, 0.3, frameM, rings));
      g.add(...brickRings(rings));
      // climbers up the wall beside the door and over the top of it and the window, moss and
      // grass over the plaster that shows
      g.add(ivyWall([{ x, y: 2.0, z: ROW_FACE, height: 0.45, spread: 1.6 }, { x: x + 1.55, y: 1.95, z: ROW_FACE, height: 0.5, spread: 0.8 }], '#2f6a22'));
      g.add(ivyWall([{ x: x - 1.75, y: 0.05, z: ROW_FACE, height: 1.9, spread: 0.85 }], '#3f7e2c', 'round', seed % 2 ? '#e8a0b0' : '#f4e4e0'));
      g.add(wallCover(x - 2.3, x + 2.3, ROW_FACE, 2.5, (px, py) => Math.hypot(px - x, py - 0.72) < 1.23 || Math.hypot(px - x - 1.55, py - 1.15) < 0.8 || (Math.abs(px - x - 1.55) < 0.5 && py > 0.5 && py < 1.15), seed));
      const hy = hydrangea(seed % 2 ? '#8aa0d8' : '#e8a0c0');
      hy.position.set(x - 1.9, 0, ROW_FACE + 0.5);
      g.add(hy);
      const p = pot(0.14, seed % 2 ? '#c8302a' : '#e8a0b0');
      p.position.set(x + 0.95, 0, ROW_FACE + 0.35);
      g.add(p);
      // the ends of the front are buried in the mound, whose turf banks down round them, with a
      // shrub at the foot of each bank and a fern or two beside it
      const spots: { x: number; y: number; z: number; size: number }[] = [];
      [-1, 1].forEach((end) => {
        const fx = x + end * (w / 2 + 0.9), fz = ROW_FACE + 0.7;
        const foot = bush(0.7, '#2f6a22', 150);
        foot.position.set(fx, groundAt(fx, fz) - y - 0.03, fz);
        g.add(foot);
        [[0.4, 0.45, 0.36], [1.4, 0.3, 0.42]].forEach(([dx, dzz, size]) => {
          const sx = x + end * (w / 2 + dx), sz = ROW_FACE + dzz;
          spots.push({ x: sx, y: groundAt(sx, sz) - y - 0.01, z: sz, size });
        });
      });
      g.add(ferns(spots, '#2f6a22'));
      g.position.y = y;
      shadowed(g);
      this.scene.add(g);
      this.colliders.push(box(x, ROW_FACE - depth / 2, w, depth + 0.2), post(x - 1.9, ROW_FACE + 0.5, 0.5), post(x - w / 2 - 0.55, ROW_FACE - 0.6, 1.3), post(x + w / 2 + 0.55, ROW_FACE - 0.6, 1.3));
      this.look(door, name, line, undefined, undefined, 4);
      // the chimney on the mound behind, smoking
      const chimney = new THREE.Group();
      chimney.add(boxMesh(0.45, 1.5, 0.45, brickMat, 0, 0.75, 0), boxMesh(0.58, 0.08, 0.58, brickMat, 0, 1.35, 0));
      shadowed(chimney);
      const cx = x - 1.0, cz = ROW_FACE - 2.6;
      this.onGround(chimney, cx, cz, -0.4);
      const smoke = new Smoke(new THREE.Vector3(cx, heightAt(cx, cz) + 1.0, cz), 20, 0.4, new THREE.Vector3(0.3, 0, 0.1), 0.6);
      this.scene.add(smoke.points);
      this.extraSmoke.push(smoke);
    };
    const [gamgee, red, blue, brown] = NEIGHBOURS;
    hole(gamgee.x, '#c8a030', M.plaster('#dcc9a0'), 'Number Three, Bagshot Row', 'Where the Gamgees live, under the Hill below Bag End. Smoke means the Gaffer is in, and has opinions about the potatoes.', 1);
    hole(red.x, '#8a2a2a', M.ochre(), 'A red door', 'Another hole in the Hill. Its people are at the Green Dragon, where a Brandybuck has promised a song.', 2);
    hole(blue.x, '#3a5a8a', M.plaster('#e6d8b8'), 'A blue door', 'The Boffins’. They keep the quietest hole on the Row and the loudest dog.', 3);
    hole(brown.x, '#8a6a2a', M.plaster('#d8c090'), 'A brown door', 'Old Noakes, who has opinions about the Bagginses and shares them at the Ivy Bush.', 4);
  }
  private extraSmoke: Smoke[] = [];

  /** The lamps and lanterns of the party: their paper and cloth, brightened from inside after dark. */
  private festive: { m: THREE.MeshStandardMaterial; night: number; golden: number }[] = [];
  /** the paper of every lantern on the field, shared, so the Tree's lanterns can take it too */
  private partyGlow: THREE.MeshStandardMaterial | null = null;

  /**
   * The Party Field as the films dressed it: pavilions of unbleached canvas with coloured trim,
   * long tables under white cloths with benches and candle lanterns, lanterns on tall poles,
   * bunting strung between the poles and the Tree, a banner slung from its branches over the
   * dancing floor, and after dark the tents glowing from the lamps inside them.
   */
  private partyField(): void {
    const s = this.scene;
    const tx = 5, tz = 30;
    const ty = heightAt(tx, tz);
    // the tree itself is a real oak, grown once the tree library has loaded; its lanterns hang
    // from the crown then. Here is only its light.
    this.treeLight.position.set(tx, ty + 4.5, tz);
    const glow = new THREE.MeshStandardMaterial({ color: '#f4e2b8', emissive: '#ffb347', emissiveIntensity: 0, roughness: 0.6 });
    this.festive.push({ m: glow, night: 1.8, golden: 0.12 });
    this.partyGlow = glow;
    // everything that stands still on the field goes in here and is merged by material at the end
    const party = new THREE.Group();

    // the pavilions: unbleached canvas, cream and oatmeal, with narrow faded stripes, the colour
    // kept for the trim: a scalloped valance round the eaves, a cap and a pennant at the peak,
    // and a dark open doorway facing the Tree. After dark the lamp inside shows through the cloth.
    const stripes = (canvas: string, tint: string): THREE.CanvasTexture => canvasTexture(128, 32, (ctx, w, h) => {
      ctx.fillStyle = canvas;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = tint;
      for (let i = 0; i < 4; i++) {
        const cx = (i * w) / 4 + w / 8;
        ctx.globalAlpha = 0.1;
        ctx.fillRect(cx - 9, 0, 18, h);
        ctx.globalAlpha = 0.3;
        ctx.fillRect(cx - 3, 0, 6, h);
      }
      ctx.globalAlpha = 1;
    }, 1);
    const tentCloth: [string, string][] = [['#e6d8ba', '#b5503f'], ['#dccaa6', '#5a78a0'], ['#ecdfc4', '#c9a24a']];
    [[-2, 26], [11, 27], [-8, 34]].forEach(([x, z], i) => {
      const y = groundAt(x, z);
      const [canvas, trim] = tentCloth[i % 3];
      const tent = new THREE.Group();
      const map = stripes(canvas, trim);
      map.repeat.set(6, 1);
      const canvasMat = new THREE.MeshStandardMaterial({ map, emissive: '#ffb060', emissiveMap: map, emissiveIntensity: 0, roughness: 1, side: THREE.DoubleSide });
      this.festive.push({ m: canvasMat, night: 0.7, golden: 0 });
      const trimMat = mat(trim, { roughness: 1, side: THREE.DoubleSide });
      const cone = new THREE.Mesh(new THREE.ConeGeometry(2.7, 2.6, 14, 1, true), canvasMat);
      cone.position.y = 3.0;
      tent.add(cone);
      const wall = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 1.7, 14, 1, true, 0.35, Math.PI * 2 - 0.7), canvasMat);
      wall.position.y = 0.85;
      tent.add(wall);
      // the doorway, dark inside
      const doorway = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.45, 1.7, 4, 1, true, -0.35, 0.7), new THREE.MeshStandardMaterial({ color: '#241a10', roughness: 1, side: THREE.DoubleSide }));
      doorway.position.y = 0.85;
      tent.add(doorway);
      const valance = new THREE.Mesh(new THREE.CylinderGeometry(2.62, 2.62, 0.28, 14, 1, true), trimMat);
      valance.position.y = 1.65;
      tent.add(valance);
      for (let k = 0; k < 14; k++) {
        const a = ((k + 0.5) / 14) * Math.PI * 2;
        const scallop = new THREE.Mesh(new THREE.CircleGeometry(0.28, 10, Math.PI, Math.PI), trimMat);
        scallop.position.set(Math.cos(a) * 2.62, 1.52, Math.sin(a) * 2.62);
        scallop.rotation.y = -a + Math.PI / 2;
        tent.add(scallop);
      }
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.5, 14, 1, true), trimMat);
      cap.position.y = 4.1;
      tent.add(cap);
      tent.add(cylMesh(0.08, 0.08, 4.6, OAK, 0, 2.3, 0, 8));
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * Math.PI * 2 + 0.3;
        tent.add(cylMesh(0.05, 0.05, 1.7, OAK, Math.cos(a) * 2.45, 0.85, Math.sin(a) * 2.45, 6));
      }
      const pennant = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.3), trimMat);
      pennant.position.set(0.35, 4.5, 0);
      tent.add(pennant);
      // every tent turns its doorway toward the Party Tree
      tent.rotation.y = Math.atan2(tx - x, tz - z) - Math.PI / 2;
      tent.position.set(x, y, z);
      party.add(tent);
      this.colliders.push(post(x, z, 2.6));
      const lamp = new THREE.PointLight('#ffb766', 9, 7.5, 2);
      lamp.position.set(x, y + 1.3, z);
      s.add(lamp);
      this.nightOnly.push(lamp);
    });

    // the long tables: a white cloth hanging over every edge, plates and cups, a candle lantern
    // at either end, and a bench down each side
    const cloth = M.cloth('#efe6d4');
    const table = (x: number, z: number, ry: number) => {
      const g = new THREE.Group();
      g.add(boxMesh(4, 0.08, 0.8, OAK, 0, 0.72, 0));
      [-1.6, 1.6].forEach((lx) => g.add(boxMesh(0.08, 0.7, 0.7, OAK, lx, 0.35, 0)));
      g.add(boxMesh(4.2, 0.03, 1.0, cloth, 0, 0.775, 0));
      [-0.5, 0.5].forEach((sz) => g.add(boxMesh(4.2, 0.32, 0.02, cloth, 0, 0.62, sz)));
      [-2.1, 2.1].forEach((sx) => g.add(boxMesh(0.02, 0.32, 1.0, cloth, sx, 0.62, 0)));
      [-1.2, -0.4, 0.4, 1.2].forEach((lx) => {
        g.add(cylMesh(0.08, 0.08, 0.02, mat('#f2ead8', { roughness: 0.4 }), lx, 0.8, 0.15, 12));
        g.add(cylMesh(0.03, 0.025, 0.1, mat('#d8e8c8', { roughness: 0.3, transparent: true, opacity: 0.6 }), lx + 0.2, 0.84, -0.2, 8));
      });
      [-1.0, 1.0].forEach((lx) => {
        g.add(boxMesh(0.12, 0.16, 0.12, glow, lx, 0.89, -0.08));
        g.add(boxMesh(0.16, 0.025, 0.16, IRON, lx, 0.98, -0.08), boxMesh(0.16, 0.02, 0.16, IRON, lx, 0.8, -0.08));
      });
      [-0.78, 0.78].forEach((sz) => [-1.0, 1.0].forEach((bx) => {
        const b = bench();
        b.position.set(bx, 0, sz);
        b.rotation.y = sz > 0 ? Math.PI : 0;
        g.add(b);
      }));
      g.rotation.y = ry;
      g.position.set(x, groundAt(x, z), z);
      party.add(g);
      this.onGround(contactShadow(4.4, 2.4, 0, 0, 0.3, 0), x, z, 0.035).rotation.y = ry;
      const across = Math.abs(Math.sin(ry)) > 0.7;
      this.colliders.push(box(x, z, across ? 2.6 : 4.4, across ? 4.4 : 2.6));
    };
    table(5, 24.5, 0.1);
    table(10, 32, 1.3);
    table(-3, 30.5, -0.25);

    // lanterns on tall poles about the field, each pole's arm turned toward the Tree
    const poles: [number, number][] = [[-5.5, 23.5], [1.5, 22.5], [9.5, 23.5], [14, 29.5], [10, 36.5], [2.5, 37.5], [-5, 37]];
    const poleTop = (i: number): THREE.Vector3 => new THREE.Vector3(poles[i][0], groundAt(poles[i][0], poles[i][1]) + 3.0, poles[i][1]);
    poles.forEach(([x, z]) => {
      const g = new THREE.Group();
      g.add(cylMesh(0.06, 0.075, 3.08, OAK, 0, 1.46, 0, 8));
      g.add(boxMesh(0.5, 0.05, 0.05, OAK, 0.2, 2.85, 0));
      g.add(cylMesh(0.006, 0.006, 0.1, IRON, 0.42, 2.78, 0, 4));
      g.add(boxMesh(0.2, 0.03, 0.2, IRON, 0.42, 2.72, 0), boxMesh(0.16, 0.22, 0.16, glow, 0.42, 2.6, 0), boxMesh(0.2, 0.02, 0.2, IRON, 0.42, 2.48, 0));
      g.rotation.y = Math.atan2(-(tz - z), tx - x);
      g.position.set(x, groundAt(x, z), z);
      party.add(g);
      this.colliders.push(post(x, z, 0.15));
    });

    // the bunting: lines sagging from pole to pole and from the poles up into the Tree, hung
    // with little flags, every flag one instance
    const treeTop = new THREE.Vector3(tx, ty + 5.5, tz);
    const lines: [THREE.Vector3, THREE.Vector3][] = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]].map(([a, b]) => [poleTop(a), poleTop(b)] as [THREE.Vector3, THREE.Vector3]);
    [1, 3, 5, 6].forEach((i) => lines.push([poleTop(i), treeTop.clone().add(new THREE.Vector3((poles[i][0] - tx) * 0.3, 0, (poles[i][1] - tz) * 0.3))]));
    const flagGeo = new THREE.BufferGeometry();
    flagGeo.setAttribute('position', new THREE.Float32BufferAttribute([-0.11, 0, 0, 0.11, 0, 0, 0, -0.26, 0], 3));
    flagGeo.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    flagGeo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 0.5, 0], 2));
    const flagColors = ['#b5503f', '#efe3c8', '#d4a848', '#5a78a0', '#6e8a52', '#efe3c8'].map((c) => new THREE.Color(c));
    const spots: { p: THREE.Vector3; yaw: number }[] = [];
    const lineMat = mat('#d8d0c0', { roughness: 1 });
    lines.forEach(([a, b]) => {
      const mid = a.clone().lerp(b, 0.5);
      mid.y -= 1.0;
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      party.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.008, 3), lineMat));
      const n = Math.floor(curve.getLength() / 0.42);
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n;
        const d = curve.getTangent(t);
        spots.push({ p: curve.getPoint(t), yaw: Math.atan2(-d.z, d.x) });
      }
    });
    const flags = new THREE.InstancedMesh(flagGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, side: THREE.DoubleSide }), spots.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion();
    spots.forEach(({ p, yaw }, i) => {
      q.setFromEuler(new THREE.Euler(0, yaw, 0));
      m.compose(p, q, new THREE.Vector3(1, 1, 1));
      flags.setMatrixAt(i, m);
      flags.setColorAt(i, flagColors[i % flagColors.length]);
    });
    flags.raycast = () => {};
    flags.castShadow = true;
    s.add(flags);

    // the banner over the dancing floor, painted on a bedsheet and slung between two branches
    const bannerTex = canvasTexture(1024, 224, (ctx, w, h) => {
      ctx.fillStyle = '#efe3c8';
      ctx.fillRect(0, 0, w, h);
      // the sheet's weave and a few old creases
      ctx.strokeStyle = 'rgba(120,100,70,0.08)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 40; i++) { ctx.beginPath(); ctx.moveTo(i * 26, 0); ctx.lineTo(i * 26 + 10, h); ctx.stroke(); }
      ctx.fillStyle = '#7a2e1e';
      ctx.font = 'italic 150px "Snell Roundhand", "Apple Chancery", "Brush Script MT", "URW Chancery L", cursive';
      ctx.textBaseline = 'middle';
      // letter by letter, each a little off the line, the way a brush and a ladder paint them
      const word = 'Eleventy-one';
      const widths = [...word].map((ch) => ctx.measureText(ch).width);
      let x0 = (w - widths.reduce((a, b) => a + b, 0)) / 2;
      [...word].forEach((ch, i) => {
        ctx.save();
        ctx.translate(x0 + widths[i] / 2, h / 2 + Math.sin(i * 1.7) * 5);
        ctx.rotate(Math.sin(i * 2.3) * 0.04);
        ctx.globalAlpha = 0.92;
        ctx.fillText(ch, -widths[i] / 2, 0);
        ctx.globalAlpha = 0.35;
        ctx.fillText(ch, -widths[i] / 2 + 2, 2);
        ctx.restore();
        x0 += widths[i];
      });
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#7a2e1e';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(w * 0.2, h * 0.84);
      ctx.quadraticCurveTo(w * 0.5, h * 0.95, w * 0.8, h * 0.84);
      ctx.stroke();
    }, 1);
    const bannerGeo = new THREE.PlaneGeometry(5.4, 1.1, 24, 3);
    const bp = bannerGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < bp.count; i++) {
      const u = bp.getX(i) / 5.4 + 0.5;
      bp.setY(i, bp.getY(i) - 0.22 * Math.sin(u * Math.PI));
      bp.setZ(i, 0.06 * Math.sin(u * Math.PI * 3) + 0.03 * Math.sin(bp.getY(i) * 7));
    }
    bannerGeo.computeVertexNormals();
    const banner = new THREE.Mesh(bannerGeo, new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 1, side: THREE.DoubleSide }));
    const bannerAt = new THREE.Vector3(3.5, ty + 5.6, 33.4);
    banner.position.copy(bannerAt);
    banner.rotation.y = Math.PI;
    banner.castShadow = true;
    s.add(banner);
    const rope = mat('#c8b890', { roughness: 1 });
    [-1, 1].forEach((side) => {
      const corner = bannerAt.clone().add(new THREE.Vector3(side * 2.7, 0.55, 0));
      const branch = bannerAt.clone().add(new THREE.Vector3(side * 3.6, 1.9, -0.8));
      s.add(this.bar(corner, branch, 0.015, rope));
    });
    this.look(banner, 'The banner', 'ELEVENTY-ONE, painted on a bedsheet by the Gamgee children, who were told the number and spelled it their own way. Nobody has corrected it, and nobody would dare.', undefined, undefined, 40);

    shadowed(party);
    s.add(mergeByMaterial(party));

    // the cart that came up the lane, fireworks and all: a plank bed on two big spoked wheels,
    // shafts out front, a crate and a sheaf of rockets under a blanket that hides nothing
    const cart = new THREE.Group();
    cart.add(boxMesh(1.6, 0.12, 1.0, OAK, 0, 0.72, 0));
    [[0, 0.52], [0, -0.52]].forEach(([bx, bz]) => cart.add(boxMesh(1.6, 0.36, 0.05, OAK, bx, 0.92, bz)));
    [[0.78, 0], [-0.78, 0]].forEach(([bx, bz]) => cart.add(boxMesh(0.05, 0.36, 1.0, OAK, bx, 0.92, bz)));
    cart.add(cylMesh(0.05, 0.05, 1.5, DARK_WOOD, 0, 0.55, 0, 8).rotateX(Math.PI / 2));
    [-0.72, 0.72].forEach((wz) => {
      const wheel = new THREE.Group();
      wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.05, 8, 24), DARK_WOOD));
      for (let i = 0; i < 6; i++) { const sp = boxMesh(0.05, 1.08, 0.05, OAK, 0, 0, 0); sp.rotation.z = (i / 6) * Math.PI; wheel.add(sp); }
      wheel.add(cylMesh(0.1, 0.1, 0.12, DARK_WOOD, 0, 0, 0, 10).rotateX(Math.PI / 2));
      wheel.position.set(0, 0.55, wz);
      cart.add(wheel);
    });
    [-0.3, 0.3].forEach((sx) => cart.add(cylMesh(0.035, 0.035, 1.5, OAK, -1.5, 0.6, sx, 6).rotateZ(Math.PI / 2 + 0.12)));
    cart.add(boxMesh(0.5, 0.4, 0.5, mat('#9a7a4a', { roughness: 1 }), 0.45, 0.98, -0.15));
    for (let i = 0; i < 6; i++) cart.add(cylMesh(0.04, 0.04, 0.9 + (i % 3) * 0.15, mat(['#c82a2a', '#2a6ac8', '#f2c84a'][i % 3]), -0.35 + (i % 3) * 0.2, 1.2, (i > 2 ? 0.25 : -0.05), 8).rotateZ((i - 2.5) * 0.08));
    const blanket = boxMesh(0.9, 0.08, 0.8, M.cloth('#7a6a5a'), -0.2, 1.0, 0.1);
    blanket.rotation.z = 0.1;
    cart.add(blanket);
    cart.rotation.y = 0.12;
    shadowed(cart);
    this.onGround(cart, -3.5, 11.0);
    this.colliders.push(post(-3.5, 11.0, 1.2));
    this.onGround(contactShadow(2.4, 1.6, 0, 0, 0.35, 0), -3.5, 11.0, 0.035);
    this.look(cart, 'A cart in the lane', 'Fireworks, in a cart, under an old blanket that is fooling nobody. Two young hobbits have been seen near it, and one dragon is expected.', undefined, undefined, 5);
  }

  private theWater(): void {
    const s = this.scene;
    const level = LAKE.level;
    // the lake, which reflects the sky and the trees (three's Water: a mirror with ripples). The
    // plane is wider than the basin, and the ground round the basin is kept above the water, so
    // the shore is where the bed comes up through the surface and nowhere else.
    const lakeGeo = new THREE.CircleGeometry(LAKE.rx * 1.25, 72);
    lakeGeo.scale(1, LAKE.rz / LAKE.rx, 1);
    if (this.quality < 1) {
      const plain = new THREE.Mesh(lakeGeo, new THREE.MeshStandardMaterial({ color: '#4f879c', roughness: 0.2, metalness: 0.1 }));
      plain.rotation.x = -Math.PI / 2;
      plain.position.set(LAKE.x, level, LAKE.z);
      plain.raycast = () => {};
      s.add(plain);
    } else {
      this.water = new Water(lakeGeo, {
        textureWidth: 512, textureHeight: 512, waterNormals: waterNormals(), sunDirection: new THREE.Vector3(0, 1, 0),
        sunColor: '#ffffff', waterColor: '#4f879c', distortionScale: 1.6, fog: true,
      });
      this.water.rotation.x = -Math.PI / 2;
      this.water.position.set(LAKE.x, level, LAKE.z);
      this.water.raycast = () => {};
      s.add(this.water);
      this.stillWater = new THREE.Mesh(lakeGeo, new THREE.MeshStandardMaterial({ color: '#4f879c', roughness: 0.2, metalness: 0.1 }));
      this.stillWater.rotation.x = -Math.PI / 2;
      this.stillWater.position.set(LAKE.x, level, LAKE.z);
      this.stillWater.raycast = () => {};
      this.stillWater.visible = false;
      s.add(this.stillWater);
    }
    // the stream that leaves it to the west
    const streamGeo = new THREE.PlaneGeometry(64, 4.6);
    const stream = new THREE.Mesh(streamGeo, new THREE.MeshStandardMaterial({ color: '#4a7f94', roughness: 0.25, metalness: 0.1, transparent: true, opacity: 0.9 }));
    stream.rotation.x = -Math.PI / 2;
    stream.position.set(-54, level - 0.15, 47);
    stream.raycast = () => {};
    s.add(stream);
    this.reeds();

    // the Old Mill at the outlet: a stone ground floor, a boarded upper storey under a pitched
    // roof, and the big wheel turning in the stream beside it
    const mill = new THREE.Group();
    const stoneMat = M.fittedStone(3);
    const boards = M.paleOak();
    mill.add(slab(4.2, 3.0, 3.8, stoneMat, 0, 1.5, 0));
    mill.add(slab(4.5, 2.6, 4.1, boards, 0, 4.3, 0));
    mill.add(boxMesh(4.7, 0.16, 4.3, DARK_WOOD, 0, 3.05, 0));
    for (let i = -2; i <= 2; i++) mill.add(boxMesh(0.14, 2.6, 0.14, DARK_WOOD, i * 1.0, 4.3, 2.08), boxMesh(0.14, 2.6, 0.14, DARK_WOOD, i * 1.0, 4.3, -2.08));
    [-2.15, 2.15].forEach((ex) => mill.add(boxMesh(0.14, 2.6, 0.14, DARK_WOOD, ex, 4.3, 0)));
    // the roof: two thick slopes that stand out past the walls on every side, boards filling the
    // gables under them, and a ridge beam over the join
    const roofMat = mat('#7a5c44', { roughness: 1, emissive: '#3a2a1c', emissiveIntensity: 0.45 });
    const roofY = 5.6, rise = 2.0, halfW = 2.25 + 0.6, halfL = 2.05 + 0.55;
    const pitch = Math.atan2(rise, halfW), run = Math.hypot(halfW, rise);
    [-1, 1].forEach((sx) => {
      const slope = boxMesh(run + 0.14, 0.18, halfL * 2, roofMat, (sx * halfW) / 2, roofY + rise / 2, 0);
      slope.rotation.z = -sx * pitch;
      mill.add(slope);
    });
    mill.add(boxMesh(0.4, 0.24, halfL * 2 + 0.1, DARK_WOOD, 0, roofY + rise + 0.04, 0));
    const gable = new THREE.BufferGeometry();
    gable.setAttribute('position', new THREE.Float32BufferAttribute([-2.25, 0, 2.05, 2.25, 0, 2.05, 0, rise, 2.05, 2.25, 0, -2.05, -2.25, 0, -2.05, 0, rise, -2.05], 3));
    gable.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 1, 1, 0, 0, 2, 0, 1, 1], 2));
    gable.computeVertexNormals();
    const gables = new THREE.Mesh(gable, boards);
    gables.position.y = roofY;
    mill.add(gables);
    const glow = new THREE.MeshStandardMaterial({ color: '#4a3a20', emissive: '#ffb347', emissiveIntensity: 0.3, roughness: 0.4 });
    this.windows.push(glow);
    [[-1.2, 4.4], [1.2, 4.4], [0, 1.8]].forEach(([wx, wy]) => mill.add(boxMesh(0.7, 0.8, 0.06, glow, wx, wy, 1.95), boxMesh(0.82, 0.92, 0.05, DARK_WOOD, wx, wy, 1.94)));
    mill.add(boxMesh(1.0, 1.7, 0.1, DARK_WOOD, -1.9, 0.85, -0.8).rotateY(Math.PI / 2));
    mill.add(boxMesh(1.1, 1.6, 0.1, DARK_WOOD, -2.12, 0.8, 0.9), boxMesh(0.06, 0.06, 0.04, BRASS, -2.17, 0.8, 1.2));
    const wheelR = 2.7;
    const wheel = new THREE.Group();
    [-0.3, 0.3].forEach((wz) => {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(wheelR, 0.09, 8, 28), DARK_WOOD);
      rim.position.z = wz;
      wheel.add(rim);
    });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const spoke = boxMesh(0.09, wheelR * 2, 0.09, DARK_WOOD, 0, 0, 0);
      spoke.rotation.z = a;
      wheel.add(spoke);
      const paddle = boxMesh(0.6, 0.32, 0.85, boards, Math.cos(a) * wheelR, Math.sin(a) * wheelR, 0);
      paddle.rotation.z = a;
      wheel.add(paddle);
    }
    wheel.add(cylMesh(0.14, 0.14, 1.4, DARK_WOOD, 0, 0, 0, 10).rotateX(Math.PI / 2));
    wheel.position.set(0, 1.35, 2.6);
    // the wheel turns as one piece, so it is merged on its own and kept out of the mill's merge
    mergeByMaterial(wheel);
    wheel.traverse((o) => (o.name = 'wheel'));
    mill.add(wheel);
    mill.add(boxMesh(0.2, 0.2, 1.0, DARK_WOOD, 0, 1.35, 1.95));
    const noticeboard = boxMesh(1.2, 0.8, 0.06, DARK_WOOD, -3.3, 1.3, 1.2);
    mill.add(noticeboard, boxMesh(0.08, 1.4, 0.08, DARK_WOOD, -3.3, 0.7, 1.2));
    mill.position.set(-23, groundAt(-23, 43.5) - 0.2, 43.5);
    shadowed(mill);
    s.add(mergeByMaterial(mill));
    this.colliders.push(box(-23, 43.5, 4.4, 4.0));
    this.look(mill, 'The Old Mill', 'At the outlet of the Water, where the road from Bywater crosses. Sandyman keeps it, the noticeboard outside it keeps the gossip, and the hobbits of Hobbiton keep an eye on Sandyman.', undefined, undefined, 70);
    this.millWheel = wheel;

    // the stone bridge over the stream, in two arches
    const bridge = new THREE.Group();
    const deckY = 1.9;
    bridge.add(slab(2.6, 0.4, 9, stoneMat, 0, deckY, 0));
    [-1.2, 1.2].forEach((x) => bridge.add(slab(0.25, 0.5, 9, stoneMat, x, deckY + 0.4, 0)));
    [-4.3, 0, 4.3].forEach((z) => bridge.add(slab(2.6, deckY, 0.9, stoneMat, 0, deckY / 2, z)));
    [-2.15, 2.15].forEach((z) => {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.22, 8, 24, Math.PI), stoneMat);
      arch.position.set(0, 0.5, z);
      arch.rotation.y = Math.PI / 2;
      bridge.add(arch);
    });
    bridge.position.set(-32, level - 0.6, 47);
    shadowed(bridge);
    s.add(bridge);
    this.look(bridge, 'The stone bridge', 'Two arches over the stream below the mill, and the way to the Green Dragon. Hobbits cross it slowly, because the Dragon is on the other side and will keep.', undefined, undefined, 80);
  }

  /** Reeds in clumps round the shore of the Water, where the ground is just under or just over it. */
  private reeds(): void {
    const n = 560;
    const geo = new THREE.PlaneGeometry(0.05, 1.0);
    geo.translate(0, 0.5, 0);
    const col = new Float32Array(geo.getAttribute('position').count * 3);
    const a = new THREE.Color('#4e6e2a'), b = new THREE.Color('#9aa858');
    for (let i = 0; i < col.length / 3; i++) { const c = a.clone().lerp(b, (geo.getAttribute('position') as THREE.BufferAttribute).getY(i)); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const inst = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }), n);
    const heads = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.03, 0.035, 0.16, 6), mat('#5a3a22', { roughness: 1 }), Math.round(n / 3));
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3();
    let seed = 17;
    const rnd = () => { seed = (seed * 16807 + 11) % 2147483647; return (seed & 0x7fffffff) / 2147483647; };
    let i = 0, h = 0, guard = 0;
    while (i < n && guard++ < 20000) {
      // clumps: a spot on the shore, then a dozen reeds about it
      const t = rnd() * Math.PI * 2, r = 0.82 + rnd() * 0.14;
      const cx = LAKE.x + Math.cos(t) * LAKE.rx * r, cz = LAKE.z + Math.sin(t) * LAKE.rz * r;
      if (cz < 37.2 || cx > 40) continue;
      const y0 = groundAt(cx, cz);
      if (y0 < LAKE.level - 0.5 || y0 > LAKE.level + 0.45) continue;
      for (let k = 0; k < 10 && i < n; k++) {
        const x = cx + (rnd() - 0.5) * 2.0, z = cz + (rnd() - 0.5) * 2.0;
        const y = groundAt(x, z);
        if (y < LAKE.level - 0.5 || y > LAKE.level + 0.5) continue;
        p.set(x, Math.max(y, LAKE.level - 0.3), z);
        q.setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.3, rnd() * Math.PI, (rnd() - 0.5) * 0.3));
        const len = 0.8 + rnd() * 0.7;
        sc.set(1, len, 1);
        m.compose(p, q, sc);
        inst.setMatrixAt(i++, m);
        if (h < heads.count && rnd() < 0.33) {
          p.y += len - 0.08;
          sc.set(1, 1, 1);
          m.compose(p, q, sc);
          heads.setMatrixAt(h++, m);
        }
      }
    }
    inst.count = i;
    heads.count = h;
    inst.raycast = () => {};
    heads.raycast = () => {};
    inst.castShadow = true;
    this.scene.add(inst, heads);
  }
  private millWheel: THREE.Object3D | null = null;

  /** The things that say who lives here: a washing line, a bee skep, barrels, a pumpkin, cheese, a chessboard. */
  private props(): void {
    const s = this.scene;
    // the washing line beside the house, at a hobbit's reach, with the week's wash pegged on it
    const lineY = 1.55;
    const A = new THREE.Vector3(4.4, 0, 2.6), B = new THREE.Vector3(7.0, 0, 5.2);
    [A, B].forEach((p) => {
      const post = cylMesh(0.045, 0.055, lineY + 0.23, FENCE, 0, (lineY + 0.15) / 2 - 0.04, 0, 8);
      this.onGround(post, p.x, p.z);
    });
    const a = new THREE.Vector3(A.x, groundAt(A.x, A.z) + lineY, A.z), b = new THREE.Vector3(B.x, groundAt(B.x, B.z) + lineY, B.z);
    s.add(this.bar(a, b, 0.012, mat('#d8d0c0')));
    const along = b.clone().sub(a).normalize();
    const facing = Math.atan2(along.x, along.z) + Math.PI / 2;
    const pegMat = mat('#c8b48a', { roughness: 1 });
    // a cloth hanging from the line: a shape with a wavy hem, or a shirt with its arms out
    const cloth = (w: number, h: number, color: string, shirt: boolean): THREE.Mesh => {
      const sh = new THREE.Shape();
      if (shirt) {
        sh.moveTo(-w * 0.3, 0); sh.lineTo(w * 0.3, 0); sh.lineTo(w * 0.3, -h * 0.2); sh.lineTo(w * 0.5, -h * 0.25); sh.lineTo(w * 0.45, -h * 0.5);
        sh.lineTo(w * 0.3, -h * 0.47); sh.lineTo(w * 0.3, -h); sh.lineTo(-w * 0.3, -h); sh.lineTo(-w * 0.3, -h * 0.47); sh.lineTo(-w * 0.45, -h * 0.5);
        sh.lineTo(-w * 0.5, -h * 0.25); sh.lineTo(-w * 0.3, -h * 0.2); sh.closePath();
      } else {
        sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(w / 2, -h * 0.92);
        for (let i = 4; i >= 0; i--) sh.quadraticCurveTo(w * (i / 4 - 0.5) + w * 0.1, -h * 1.02, w * (i / 4 - 0.5), -h * 0.94);
        sh.closePath();
      }
      const m = new THREE.Mesh(new THREE.ShapeGeometry(sh, 4), M.cloth(color));
      (m.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
      m.castShadow = true;
      return m;
    };
    const wash: [number, number, string, boolean][] = [[0.6, 0.8, '#e8e2d6', false], [0.55, 0.7, '#b7443a', true], [0.5, 0.75, '#6a7a9a', false], [0.62, 0.72, '#e8e2d6', true], [0.45, 0.6, '#c8a040', false]];
    wash.forEach(([w, h, color, shirt], i) => {
      const t = (i + 0.5) / wash.length;
      const p = new THREE.Vector3().lerpVectors(a, b, t);
      const g = new THREE.Group();
      g.add(cloth(w, h, color, shirt));
      [-w * 0.28, w * 0.28].forEach((px) => g.add(boxMesh(0.02, 0.08, 0.03, pegMat, px, -0.01, 0)));
      g.position.copy(p);
      g.position.y -= 0.012;
      g.rotation.y = facing;
      s.add(g);
      this.washing.push(g);
    });
    this.look(this.washing[1], 'The washing', 'Out on the line, which means the Gaffer’s weather forecast was wrong again. It usually is, and he usually says so first.', undefined, undefined, 5);
    // a bee skep in the lavender, and a barrel by the door
    const skep = new THREE.Group();
    const straw = mat('#c9a35a', { roughness: 1 });
    for (let i = 0; i < 6; i++) {
      const r = 0.22 - i * 0.025;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.04, 8, 20), straw);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.04 + i * 0.07;
      skep.add(ring);
    }
    skep.add(cylMesh(0.3, 0.3, 0.04, FENCE, 0, 0.02, 0, 12));
    this.onGround(skep, -4.6, 3.6);
    this.colliders.push(post(-4.6, 3.6, 0.35));
    this.look(skep, 'A bee skep', 'Bilbo’s bees, in a straw hive under the hollyhocks. They are the only tenants who never complain about the rent.', undefined, undefined, 3);
    const barrel = (x: number, z: number) => {
      const g = new THREE.Group();
      g.add(cylMesh(0.26, 0.23, 0.7, OAK, 0, 0.35, 0, 14));
      [0.12, 0.58].forEach((y) => g.add(new THREE.Mesh(new THREE.TorusGeometry(0.265, 0.018, 6, 20), IRON).rotateX(Math.PI / 2).translateZ(-y)));
      this.onGround(g, x, z);
      this.colliders.push(post(x, z, 0.3));
      return g;
    };
    this.look(barrel(-1.75, 0.5), 'A barrel', 'Rainwater, mostly. Once it was wine from the Old Winyards, and that year the lid went missing.', undefined, undefined, 3);
    barrel(-3.9, 0.9);
    // a giant pumpkin in the vegetable patch
    const pumpkin = new THREE.Group();
    const orange = mat('#d9782a', { roughness: 0.8 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const lobe = sphereMesh(0.22, orange, Math.cos(a) * 0.12, 0.2, Math.sin(a) * 0.12, 10);
      lobe.scale.set(1, 0.85, 1);
      pumpkin.add(lobe);
    }
    pumpkin.add(cylMesh(0.03, 0.045, 0.12, mat('#5a6a3a'), 0, 0.42, 0, 6).rotateX(0.3));
    this.onGround(pumpkin, 6.8, 4.5);
    this.look(pumpkin, 'A pumpkin', 'The biggest in the Westfarthing three years running, says Sam, and he keeps the ribbons.', undefined, undefined, 3);
    // cheese wheels on a stump outside the yellow door, and a chessboard outside the red one
    const stump = (x: number, z: number) => this.onGround(cylMesh(0.3, 0.36, 0.45, mat('#5a4030', { roughness: 1 }), 0, 0.22, 0, 12), x, z);
    stump(-36.0, 2.4);
    const cheese = new THREE.Group();
    [0, 0.12].forEach((y, i) => cheese.add(cylMesh(0.22 - i * 0.02, 0.22 - i * 0.02, 0.11, mat(i ? '#e9c76a' : '#d9a848', { roughness: 0.8 }), 0, 0.5 + y, 0, 18)));
    this.onGround(cheese, -36.0, 2.4);
    this.look(cheese, 'Cheese', 'Two wheels left out to breathe, by the yellow door. Whoever lives here has been told about mice and does not believe in them.', undefined, undefined, 4);
    const table = new THREE.Group();
    table.add(boxMesh(0.7, 0.05, 0.7, OAK, 0, 0.6, 0));
    table.add(cylMesh(0.04, 0.06, 0.6, OAK, 0, 0.3, 0, 8));
    const board = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), mat('#ffffff', { map: chessboard(), roughness: 0.6 }));
    board.rotation.x = -Math.PI / 2;
    board.position.y = 0.63;
    table.add(board);
    for (let i = 0; i < 10; i++) {
      const piece = cylMesh(0.016, 0.022, 0.06 + (i % 3) * 0.02, mat(i % 2 ? '#2a1a10' : '#e8dcc0', { roughness: 0.6 }), -0.2 + (i % 5) * 0.1, 0.66, -0.2 + Math.floor(i / 5) * 0.4, 8);
      table.add(piece);
    }
    [[-0.5, 0], [0.5, 0]].forEach(([dx, dz]) => table.add(boxMesh(0.3, 0.05, 0.3, OAK, dx, 0.4, dz), boxMesh(0.04, 0.4, 0.04, OAK, dx, 0.2, dz)));
    this.onGround(table, 13.2, 2.6);
    this.colliders.push(post(13.2, 2.6, 0.6));
    this.look(table, 'A game of chess', 'Left mid-game outside the red door, white to move. It has been white to move since before the party.', undefined, undefined, 4);
    // the well in the front garden, as the plan has it: a stone ring, a little roof, the bucket
    const well = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.65, 0.8, 24, 1, true), M.stone(1));
    ring.position.y = 0.4;
    (ring.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    well.add(ring, cylMesh(0.6, 0.6, 0.02, mat('#101418', { roughness: 1 }), 0, 0.3, 0, 24));
    // the posts stand on the ground through the stone ring, up into a little gabled roof of boards
    // under a ridge board, with the beam for the windlass across them
    [-0.62, 0.62].forEach((x) => well.add(boxMesh(0.1, 2.12, 0.1, OAK, x, 1.06, 0)));
    well.add(boxMesh(1.4, 0.08, 0.08, OAK, 0, 2.0, 0));
    [-1, 1].forEach((sgn) => { const pitch = boxMesh(1.5, 0.05, 0.72, mat('#5a4030', { roughness: 1 }), 0, 2.25, sgn * 0.3); pitch.rotation.x = sgn * 0.6; well.add(pitch); });
    well.add(boxMesh(1.54, 0.07, 0.1, DARK_WOOD, 0, 2.46, 0));
    well.add(cylMesh(0.04, 0.04, 1.0, OAK, 0, 1.8, 0, 10).rotateZ(Math.PI / 2));
    well.add(cylMesh(0.006, 0.006, 0.7, IRON, 0, 1.45, 0, 4));
    const bucket = turned([[0.09, 0], [0.11, 0.18]], OAK, 12);
    bucket.position.y = 1.0;
    well.add(bucket);
    this.onGround(well, -11, 6.2);
    this.colliders.push(post(-11, 6.2, 0.75));
    this.look(well, 'The well', 'Cold and sweet, and deeper than it looks. Every hobbit on the Row has dropped a bucket in it and one of them a cousin.', undefined, undefined, 3);
    // flour sacks by the mill: tied at the neck, leaning on one another
    const sackCloth = M.cloth('#d8ccb0');
    const sack = (lean: number): THREE.Group => {
      const g = new THREE.Group();
      const body = sphereMesh(0.3, sackCloth, 0, 0.3, 0, 12);
      body.scale.set(0.95, 1.15, 0.8);
      const neck = cylMesh(0.1, 0.17, 0.14, sackCloth, 0, 0.66, 0, 10);
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.014, 6, 12), mat('#8a6a3a'));
      tie.rotation.x = Math.PI / 2;
      tie.position.y = 0.62;
      const top = sphereMesh(0.11, sackCloth, 0, 0.72, 0, 8);
      top.scale.y = 0.6;
      g.add(body, neck, tie, top);
      g.rotation.z = lean;
      shadowed(g);
      return g;
    };
    [[-20.1, 41.2, 0.15], [-19.5, 41.4, -0.2], [-20.0, 41.9, 0.05]].forEach(([x, z, lean]) => this.onGround(sack(lean), x, z));
    const stacked = sack(0);
    stacked.rotation.z = Math.PI / 2;
    this.onGround(stacked, -19.4, 42.1, 0.26);
  }
  private washing: THREE.Object3D[] = [];

  /** Dry-stone walls along the lane, with a gap for the field gate. */
  private walls(): void {
    const stoneMat = M.wallStone();
    const wall = (x0: number, x1: number, z: number, seed: number) => {
      this.scene.add(dryStoneWall(new THREE.Vector3(x0, 0, z), new THREE.Vector3(x1, 0, z), 0.8, stoneMat, groundAt, seed));
      this.colliders.push(box((x0 + x1) / 2, z, x1 - x0, 0.55));
    };
    wall(-40, -2, 12.4, 3);
    wall(2, 40, 12.4, 9);
    // the field gate
    const gate = new THREE.Group();
    for (let i = -3; i <= 3; i++) gate.add(boxMesh(0.07, 0.9, 0.03, FENCE, i * 0.5, 0.5, 0));
    gate.add(boxMesh(3.6, 0.06, 0.04, FENCE, 0, 0.3, 0.02), boxMesh(3.6, 0.06, 0.04, FENCE, 0, 0.8, 0.02));
    this.onGround(gate, 0, 12.4);
  }

  /** Grows the real trees once the library is here: the oak on the Hill, the Party Tree, the orchard, pines by the lake. */
  async plantTrees(): Promise<void> {
    const tx = 5, tz = 30;
    const specs: TreeSpec[] = [
      { preset: 'oak_large', x: 1.0, z: -6.0, height: 11, seed: 7, sink: 0.4, name: 'The oak on the Hill', line: 'The great oak over the door, which Bilbo has looked up at from the bench every evening of his life. At the set in Matamata it was built by hand, leaf by leaf, and painted twice.', reach: 40 },
      { preset: 'oak_large', x: tx, z: tz, height: 15, seed: 3, name: 'The Party Tree', line: 'The great tree in the field below, hung with lanterns for a birthday. The speech under it ended rather suddenly, and nobody in Hobbiton has quite stopped talking about it.', reach: 80 },
      { preset: 'pine_large', x: 24, z: 40, height: 16, seed: 11, name: 'The pine by the Water', line: 'The tall pine on the lakeshore was here before anyone thought of hobbits, and was what first brought them.', reach: 80 },
      { preset: 'pine_medium', x: 31, z: 34, height: 11, seed: 12 },
      { preset: 'ash_medium', x: -17, z: 15, height: 7, seed: 21 },
      { preset: 'aspen_medium', x: 21, z: 18, height: 7, seed: 22 },
      { preset: 'oak_medium', x: -30, z: 27, height: 8, seed: 23 },
      { preset: 'oak_medium', x: 28, z: -7, height: 8, seed: 24 },
      { preset: 'ash_medium', x: -31, z: -5, height: 7, seed: 25 },
      { preset: 'oak_small', x: 36, z: 10, height: 5, seed: 26 },
      { preset: 'aspen_medium', x: -38, z: 14, height: 7, seed: 27 },
      { preset: 'oak_medium', x: 8, z: -22, height: 9, seed: 28 },
      { preset: 'ash_medium', x: -10, z: -20, height: 8, seed: 29 },
      { preset: 'oak_medium', x: -2, z: -31, height: 9, seed: 30 },
      { preset: 'pine_medium', x: -40, z: 30, height: 10, seed: 31 },
    ];
    // the orchard, in rows below the lane
    for (let i = 0; i < 6; i++) specs.push({ preset: 'oak_small', x: -24 + (i % 3) * 3.2, z: 16 + Math.floor(i / 3) * 3.2, height: 3.2, seed: 40 + i, sink: 0.1 });
    const keep = this.quality < 1 ? specs.filter((t) => t.height >= 9 || t.name) : specs;
    this.trees.onPlanted = (spec, tree) => {
      if (spec.name !== 'The Party Tree') return;
      // paper lanterns hung all round the crown, cream by day and lit from inside after dark,
      // and strings of small lights looped through the branches, which only show at night
      let seed = 97;
      const rnd = () => { seed = (seed * 16807 + 11) % 2147483647; return (seed & 0x7fffffff) / 2147483647; };
      const crown = (): THREE.Vector3 => {
        const a = rnd() * Math.PI * 2, r = 2.5 + rnd() * 4.8;
        return new THREE.Vector3(Math.cos(a) * r, spec.height * (0.4 + rnd() * 0.35), Math.sin(a) * r);
      };
      const n = 120;
      const lanterns = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 8, 6), this.partyGlow!, n);
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
      for (let i = 0; i < n; i++) {
        const k = 0.8 + rnd() * 0.45;
        m.compose(crown(), q, new THREE.Vector3(k, k * 0.85, k));
        lanterns.setMatrixAt(i, m);
        col.setHSL(0.05 + rnd() * 0.08, 0.55, 0.72 + rnd() * 0.16);
        lanterns.setColorAt(i, col);
      }
      lanterns.raycast = () => {};
      lanterns.position.copy(tree.position);
      const pos: number[] = [];
      for (let k = 0; k < 14; k++) {
        const a = crown(), b = crown(), mid = a.clone().lerp(b, 0.5);
        mid.y -= 0.8;
        const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
        const count = Math.max(6, Math.round(curve.getLength() / 0.3));
        for (let i = 0; i <= count; i++) {
          const p = curve.getPoint(i / count);
          pos.push(p.x, p.y, p.z);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const strings = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#ffd890', size: 0.16, transparent: true, depthWrite: false, sizeAttenuation: true }));
      strings.raycast = () => {};
      strings.position.copy(tree.position);
      strings.visible = this.night;
      this.scene.add(lanterns, strings);
      this.partyLanterns = lanterns;
      this.nightOnly.push(strings);
    };
    await this.trees.plant(keep);
    this.colliders.push(...this.trees.colliders);
    this.interactables.push(...this.trees.interactables);
    this.onTreesPlanted?.();
  }
  /** the page re-reads the interactables after the trees come in */
  onTreesPlanted: (() => void) | null = null;

  /** The inn across the Water: stone below, timber-framed above, under a long hipped thatch, its windows lit after dark. */
  private greenDragon(): void {
    const s = this.scene;
    const x = -4, z = 67;
    const y = groundAt(x, z);
    const inn = new THREE.Group();
    const stoneMat = M.fittedStone(3);
    const lime = M.plaster('#e8dcc0');
    const L = 13, W = 6.4;
    inn.add(slab(L, 2.4, W, stoneMat, 0, 1.2, 0));
    // the upper storey juts out a little on its beam, cream render between dark studs
    inn.add(boxMesh(L + 0.4, 0.2, W + 0.4, DARK_WOOD, 0, 2.45, 0));
    inn.add(slab(L + 0.3, 2.1, W + 0.3, lime, 0, 3.55, 0));
    for (let i = -6; i <= 6; i++) [1, -1].forEach((side) => inn.add(boxMesh(0.16, 2.1, 0.12, DARK_WOOD, i * 1.05, 3.55, side * (W / 2 + 0.2))));
    [1, -1].forEach((side) => inn.add(boxMesh(L + 0.4, 0.16, 0.12, DARK_WOOD, 0, 4.5, side * (W / 2 + 0.2))));
    [1, -1].forEach((side) => [-2, -0.7, 0.7, 2].forEach((zz) => inn.add(boxMesh(0.12, 2.1, 0.16, DARK_WOOD, side * (L / 2 + 0.2), 3.55, zz))));
    const thatch = new THREE.Mesh(hippedRoof(L + 1.6, W + 1.8, 3.2), mat('#b39456', { roughness: 1 }));
    thatch.position.y = 4.6;
    inn.add(thatch);
    inn.add(cylMesh(0.3, 0.3, L - W + 0.4, mat('#9a7c44', { roughness: 1 }), 0, 7.75, 0, 8).rotateZ(Math.PI / 2));
    const glow = new THREE.MeshStandardMaterial({ color: '#4a3a20', emissive: '#ffb347', emissiveIntensity: 0.3, roughness: 0.4 });
    this.windows.push(glow);
    const front = W / 2 + 0.02;
    [-4.6, -2.4, 2.4, 4.6].forEach((wx) => inn.add(boxMesh(1.0, 1.0, 0.08, glow, wx, 1.5, front), boxMesh(1.12, 1.12, 0.06, DARK_WOOD, wx, 1.5, front - 0.01)));
    [-4.2, -1.4, 1.4, 4.2].forEach((wx) => inn.add(boxMesh(0.8, 0.8, 0.08, glow, wx, 3.5, front + 0.18), boxMesh(0.92, 0.92, 0.06, DARK_WOOD, wx, 3.5, front + 0.17)));
    // the door under a little porch of its own
    inn.add(boxMesh(1.2, 2.0, 0.1, mat('#2f5a28', { roughness: 0.8 }), 0, 1.0, front + 0.02), boxMesh(1.4, 2.1, 0.06, DARK_WOOD, 0, 1.05, front - 0.02));
    inn.add(boxMesh(2.2, 0.12, 1.2, DARK_WOOD, 0, 2.2, front + 0.5));
    [-0.9, 0.9].forEach((px) => inn.add(boxMesh(0.14, 2.1, 0.14, DARK_WOOD, px, 1.1, front + 0.95)));
    const chimney = boxMesh(0.8, 2.2, 0.8, M.brick(2), 4.0, 7.0, -0.6);
    inn.add(chimney);
    // the sign, hung from a bracket at the corner
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.9), new THREE.MeshStandardMaterial({ map: signboard('THE GREEN\nDRAGON', '#2f5220', '#e9dcbb', 'bold 56px Georgia, serif'), roughness: 1, side: THREE.DoubleSide }));
    sign.position.set(-L / 2 - 1.1, 3.0, front + 0.3);
    sign.rotation.y = Math.PI / 2;
    inn.add(sign, boxMesh(0.06, 0.06, 1.8, IRON, -L / 2 - 0.9, 3.55, front + 0.3).rotateY(Math.PI / 2), boxMesh(0.06, 1.2, 0.06, IRON, -L / 2 - 0.2, 3.0, front + 0.3));
    [[-5.5, 1.6], [5.5, 1.6]].forEach(([lx, ly]) => {
      const lamp = boxMesh(0.2, 0.3, 0.2, new THREE.MeshStandardMaterial({ color: '#ffd080', emissive: '#ffb347', emissiveIntensity: 1.5 }), lx, ly, front + 0.2);
      inn.add(lamp);
      this.nightOnly.push(lamp);
    });
    // benches and a barrel out front
    [-3.2, 3.2].forEach((bx) => { const b = bench(); b.position.set(bx, 0, front + 1.2); b.rotation.y = Math.PI; inn.add(b); });
    inn.add(cylMesh(0.3, 0.27, 0.8, OAK, 6.2, 0.4, front + 0.8, 12));
    inn.position.set(x, y, z);
    inn.rotation.y = Math.PI;
    shadowed(inn);
    s.add(mergeByMaterial(inn));
    this.colliders.push(box(x, z, L + 0.6, W + 0.6));
    const smoke = new Smoke(new THREE.Vector3(x - 4.0, y + 8.2, z + 0.6), 24, 0.4, new THREE.Vector3(0.3, 0, 0.1), 0.8);
    s.add(smoke.points);
    this.extraSmoke.push(smoke);
    this.look(inn, 'The Green Dragon', 'The inn across the Water, with a thatched roof and the best beer in the Eastfarthing. A Brandybuck has promised a song tonight, and a Took has promised to sing over him.', undefined, undefined, 120);
  }

  /** Foxgloves along the path, pink and purple and white, the way the beds spill over. */
  private foxgloves(): void {
    const colors = ['#c86aa0', '#9a5ab8', '#f0e0e8', '#d884b4', '#b05090'];
    const pts = this.pathPoints();
    let k = 0;
    for (let i = 0; i < 10; i++) {
      const p = pts[6 + i * 4];
      if (!p) break;
      const side = i % 2 ? 1 : -1;
      // they seed themselves in twos and threes a little way off the path; each clump is one
      // merged group, set on the ground at its first plant, the others stepped to their own ground
      const n = 2 + (i % 2);
      const cx = p.x + side * (0.95 + (i % 3) * 0.15), cz = p.z + (i % 2) * 0.3 - 0.1;
      const plants: { color: string; x: number; y: number; z: number }[] = [];
      for (let j = 0; j < n; j++, k++) {
        const x = cx + side * j * 0.22, z = cz + (j % 2) * 0.28;
        plants.push({ color: colors[(k + i) % colors.length], x: x - cx, y: groundAt(x, z) - groundAt(cx, cz), z: z - cz });
      }
      this.onGround(foxgloveClump(plants), cx, cz);
    }
  }

  /** Call once a frame after `update` for the small smoke of the neighbours. */
  updateExtra(dt: number, time: number): void {
    this.extraSmoke.forEach((s) => s.update(dt, time));
  }
}
