import * as THREE from 'three';

import { BRASS, IRON, boxMesh, contactShadow, cylMesh, mat, roundDoor, shadowed, sphereMesh } from '../build';
import { M, repeated } from '../materials';
import { post } from '../types';
import { RoomCtx } from './ctx';

// The inner doors that stand open: round, planked on both faces with straps and a knob, hung on a
// pivot at one edge of the doorway like the front door, and swung into the room far enough to walk
// through beside the leaf. The thick oak ring of each doorway is the shell's; these are the leaves.

type OpenDoor = {
  /** the hinge: the edge of the doorway the leaf hangs from, just clear of the doorway's oak ring on the room side */
  hx: number; hz: number;
  /** the leaf's radius: it stands on the floor, and its top meets the top of the doorway's circle */
  r: number;
  /** the world yaw of the leaf's chord from the hinge, once open: 0 runs +x, Math.PI / 2 runs -z */
  yaw: number;
  color: string;
  name: string;
  line: string;
};

/** The leaf of an open door: the front door's build, with planks, two straps and a knob on the back as well. */
const leaf = (r: number, color: string): THREE.Group => {
  const door = roundDoor(r, true);
  (door.children[0] as THREE.Mesh).material = mat(color, { roughness: 0.85 });
  const line = mat(shade(color, 0.7));
  for (let i = -3; i <= 3; i++) {
    const y = (i / 4) * r;
    const half = Math.sqrt(Math.max(0, r * r - y * y)) * 0.98;
    door.add(boxMesh(half * 2, 0.012, 0.012, line, 0, y, -0.04));
  }
  [-0.35, 0.35].forEach((y) => door.add(boxMesh(0.4, 0.05, 0.02, IRON, -r + 0.24, y, -0.05)));
  door.add(sphereMesh(0.045, BRASS, 0, 0, -0.08, 16));
  return shadowed(door);
};

const shade = (hex: string, k: number): string => {
  const c = new THREE.Color(hex).multiplyScalar(k);
  return '#' + c.getHexString();
};

const DOORS: OpenDoor[] = [
  // Bilbo's bedroom, off the west hall: hung at the west edge of its doorway and swung open against the bedroom's wall
  { hx: -28.5, hz: -4.52, r: 0.74, yaw: Math.PI + 0.5236, color: '#7a5636', name: 'The bedroom door',
    line: 'Left open, as it always is, because a hobbit likes to hear the kettle from his pillow. The latch has never once been used.' },
  // the smoking room, off the oak hall: hung at the far edge and swung in beside the sideboard
  { hx: -1.18, hz: -10.8, r: 0.74, yaw: Math.PI - 1.134, color: '#5e3f22', name: 'The smoking-room door',
    line: 'Open since the morning after the party, when he came in with a cup of tea and went out again without it.' },
];

/** The open inner doors, their leaves standing into the rooms with a post collider along each. */
export const innerDoors = (d: RoomCtx): void => {
  for (const o of DOORS) {
    const pivot = new THREE.Group();
    pivot.position.set(o.hx, o.r, o.hz);
    pivot.rotation.y = o.yaw;
    const door = leaf(o.r, o.color);
    door.position.set(o.r, 0, 0);
    pivot.add(door);
    d.scene.add(pivot);
    d.look(door, o.name, o.line, undefined, undefined, 2.4);
    // the leaf stands along its chord: a row of posts along it keeps the player off it
    const ux = Math.cos(o.yaw), uz = -Math.sin(o.yaw);
    for (let t = 0.16; t <= 2 * o.r; t += 0.3) d.colliders.push(post(o.hx + ux * t, o.hz + uz * t, 0.11));
    const cs = contactShadow(2 * o.r, 0.3, 0, 0, 0.3);
    cs.position.set(o.hx + ux * o.r, 0.004, o.hz + uz * o.r);
    cs.rotation.z = o.yaw;
    d.scene.add(cs);
  }
};

/** Points along a spiral in the door's face, from radius r0 to r1 over `turns` turns, starting at angle a0 and turning `dir`. */
const spiral = (cx: number, cy: number, r0: number, r1: number, turns: number, a0: number, dir: 1 | -1, z: number, n = 36): THREE.Vector3[] => {
  const pts: THREE.Vector3[] = [];
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const a = a0 + dir * t * turns * Math.PI * 2;
    const r = r0 + (r1 - r0) * t;
    pts.push(new THREE.Vector3(cx + r * Math.cos(a), cy + r * Math.sin(a), z));
  }
  return pts;
};

/** A wrought strap: an iron tube swept through the points. */
const strap = (pts: THREE.Vector3[], radius = 0.011): THREE.Mesh => {
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
  const m = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(24, pts.length * 3), radius, 6, false), IRON);
  m.castShadow = true;
  return m;
};

/**
 * The inside face of the front door, as the film has it: natural oak planks (the green is the
 * outside only), two great scroll hinges sweeping across from the hinge side and breaking into
 * curls, rivets along the straps, an iron lock box at the opening edge and the brass knob in the
 * middle. In the door's own frame: the door faces +z outside, so this is all at -z; `hinge` says
 * which edge in x the leaf hangs from.
 */
export const frontDoorInside = (r = 0.72, hinge: 1 | -1 = 1): THREE.Group => {
  // the straps sweep from the hinge edge; everything below is drawn with the hinge at -x and mirrored if it is at +x
  const sx = -hinge;
  const g = new THREE.Group();
  const face = new THREE.Mesh(new THREE.CircleGeometry(r * 0.985, 48), repeated(M.oak(), 2.7, 2.7));
  face.position.z = -0.036;
  face.rotation.y = Math.PI;
  face.receiveShadow = true;
  g.add(face);
  // the plank joints, grooved
  const groove = mat('#3a2412', { roughness: 1 });
  for (let i = -3; i <= 3; i++) {
    const x = (i / 4) * r;
    const half = Math.sqrt(Math.max(0, r * r - x * x)) * 0.97;
    g.add(boxMesh(0.01, half * 2, 0.008, groove, x, 0, -0.038));
  }
  const z = -0.046;
  for (const side of [1, -1] as const) {
    const y0 = 0.3 * side;
    // the main strap, from the hinge edge across the middle into a great curl
    const main = [new THREE.Vector3((-r + 0.05) * sx, y0, z), new THREE.Vector3(-0.4 * sx, y0, z), new THREE.Vector3(-0.2 * sx, y0, z), new THREE.Vector3(-0.06 * sx, y0, z),
      ...spiral(0.17 * sx, 0.27 * side, 0.23, 0.03, 1.45, sx > 0 ? Math.PI : 0, (side > 0 ? -1 : 1) * sx as 1 | -1, z, 44)];
    g.add(strap(main, 0.012));
    // a branch that drops toward the middle and curls, and one that climbs toward the rim and curls
    const inner = [new THREE.Vector3(-0.36 * sx, y0, z), new THREE.Vector3(-0.31 * sx, 0.21 * side, z), new THREE.Vector3(-0.24 * sx, 0.13 * side, z),
      ...spiral(-0.12 * sx, 0.1 * side, 0.11, 0.02, 1.2, sx > 0 ? Math.PI : 0, (side > 0 ? 1 : -1) * sx as 1 | -1, z, 30)];
    g.add(strap(inner, 0.009));
    const outer = [new THREE.Vector3(-0.12 * sx, y0, z), new THREE.Vector3(-0.15 * sx, 0.41 * side, z), new THREE.Vector3(-0.11 * sx, 0.5 * side, z),
      ...spiral(-0.01 * sx, 0.51 * side, 0.1, 0.02, 1.15, sx > 0 ? Math.PI : 0, (side > 0 ? -1 : 1) * sx as 1 | -1, z, 30)];
    g.add(strap(outer, 0.009));
    // rivets down the straight run of the strap
    for (let x = -0.6; x < -0.05; x += 0.11) g.add(cylMesh(0.012, 0.012, 0.006, IRON, x * sx, y0, -0.06, 8).rotateX(Math.PI / 2));
  }
  // the lock box at the opening edge, with its keyhole and the bolt's staple
  g.add(boxMesh(0.12, 0.17, 0.035, IRON, (r - 0.15) * sx, 0.02, -0.052));
  g.add(cylMesh(0.008, 0.008, 0.01, mat('#120d0a'), (r - 0.15) * sx, 0.0, -0.071, 8).rotateX(Math.PI / 2));
  g.add(boxMesh(0.05, 0.04, 0.03, IRON, (r - 0.07) * sx, 0.02, -0.05));
  g.add(sphereMesh(0.045, BRASS, 0, 0, -0.08, 16));
  g.add(cylMesh(0.06, 0.06, 0.008, BRASS, 0, 0, -0.04, 20).rotateX(Math.PI / 2));
  return shadowed(g);
};

