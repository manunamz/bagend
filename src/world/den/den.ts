import * as THREE from 'three';

import {
  BRASS, DARK_WOOD, IRON, OAK, boxMesh, candlestick, contactShadow, cylMesh, lantern, mat, mergeByMaterial, pipe, roundDoor, shadowed, slab,
  sphereMesh, vaultCeiling, vaultProfile,
} from '../build';
import { PALETTES } from '../palette';
import { M, repeated } from '../materials';
import { braidedRug, contractSheet, mountainMap, parchment, parlourRug, runnerRug, shireMap, signboard, windowView } from '../textures';
import { Collider, Interactable, Seat, TimeOfDay, World, box, post } from '../types';
import {
  barometer, bottle, carvedPost, clothJar, copperPan, crock, curtain, curtainRod, framedPicture, herbBunch, hood, onionString, ovalPortrait,
  sconce, smallChest, tapestry, tin, wallMirror, wallPlate,
} from './decor';
import { Fire } from './fire';
import {
  armchair, bookStackDetailed, bookcase, chairWithHeart, coatPegs, dresser, fireplace, hallTable, ironChandelier, longTable, plate, redBook,
  roundWindow, turned, turnedLeg, writingDesk,
} from './furniture';
import {
  basket, bed, cask, cheeseWheel, decanter, footstool, hamJoint, jug, kettle, loaf, longcaseClock, pie, pipeStand, plateStack, sausageString,
  sideboard, teaTray,
} from './furniture2';

// Inside Bag End, laid out as the book has it: a tunnel that goes into the side of the Hill, with
// round doors off it on either hand. The best rooms are on the left-hand side going in, for those
// are the only ones with windows, deep-set round windows looking over the garden. Bedrooms, the
// bath, the larder and the cellar door are on the other side, deeper in. No stairs.
//
// The front door faces +z; going in is -z. The passage runs along the front behind the best rooms.

export type DenHooks = { door(): void; sit(): void; say(text: string): void };

type Room = {
  name: string;
  x0: number; x1: number; z0: number; z1: number;
  floor: 'parquet' | 'tiles' | 'planks' | 'stone';
  /** the vault runs along this axis; the profile is across the other */
  along: 'x' | 'z';
  wall: number;
  peak: number;
};

const T = 0.36; // wall thickness

// The rooms the films showed, where Weta's plan of Bag End puts them. The door is at the east
// end of the front; the best rooms run west from it along the garden: parlour, kitchen, dining
// room, study, bedroom. Behind them the east hall leads to the atrium, and the pantry is behind
// that, with the wine and cold cellars the dwarves raided beyond it. From the entrance the oak
// hall runs back to the smoking room, where Bilbo sat by the fire with a wizard the morning he
// ran out of the door; from the atrium the west hall runs on past the study to the back of the
// hole. The rooms that were only ever behind a door (the spare room, the guest room, the back
// room, the storage, the back door) are shut doors in the right places.
const ROOMS: Room[] = [
  { name: 'entrance', x0: -2.6, x1: 2.6, z0: -4.8, z1: -0.4, floor: 'tiles', along: 'z', wall: 1.75, peak: 2.6 },
  { name: 'parlour', x0: -9.2, x1: -2.6, z0: -4.8, z1: -0.4, floor: 'parquet', along: 'x', wall: 1.75, peak: 2.55 },
  { name: 'kitchen', x0: -14.6, x1: -9.2, z0: -4.8, z1: -0.4, floor: 'tiles', along: 'x', wall: 1.7, peak: 2.45 },
  { name: 'dining', x0: -20, x1: -14.6, z0: -4.8, z1: -0.4, floor: 'tiles', along: 'x', wall: 1.7, peak: 2.45 },
  { name: 'study', x0: -25, x1: -20, z0: -4.8, z1: -0.4, floor: 'parquet', along: 'x', wall: 1.75, peak: 2.5 },
  { name: 'bedroom', x0: -30.4, x1: -25, z0: -4.8, z1: -0.4, floor: 'planks', along: 'x', wall: 1.65, peak: 2.4 },
  { name: 'easthall', x0: -9.2, x1: -2.6, z0: -6.8, z1: -4.8, floor: 'tiles', along: 'x', wall: 1.45, peak: 2.05 },
  { name: 'atrium', x0: -17, x1: -9.2, z0: -9.4, z1: -4.8, floor: 'parquet', along: 'x', wall: 1.85, peak: 2.9 },
  { name: 'pantry', x0: -15, x1: -11, z0: -13, z1: -9.4, floor: 'tiles', along: 'z', wall: 1.6, peak: 2.1 },
  { name: 'winecellar', x0: -15.6, x1: -13, z0: -16.6, z1: -13, floor: 'stone', along: 'z', wall: 1.5, peak: 1.95 },
  { name: 'coldcellar', x0: -13, x1: -10.4, z0: -16.6, z1: -13, floor: 'stone', along: 'z', wall: 1.5, peak: 1.95 },
  { name: 'oakhall', x0: -0.9, x1: 0.9, z0: -11.2, z1: -4.8, floor: 'tiles', along: 'z', wall: 1.45, peak: 2.05 },
  { name: 'smoking', x0: -8, x1: -0.9, z0: -13.2, z1: -8.6, floor: 'parquet', along: 'x', wall: 1.75, peak: 2.55 },
  { name: 'westhall', x0: -25.4, x1: -17, z0: -7, z1: -4.8, floor: 'tiles', along: 'x', wall: 1.45, peak: 2.05 },
];

type Opening =
  | { kind: 'round'; at: number; r: number; cy: number }
  | { kind: 'arch'; at: number; w: number; straight: number; top: number }
  | { kind: 'window'; at: number; r: number; cy: number };

type Wall = { x0: number; z0: number; x1: number; z1: number; openings: Opening[] };

const R = (at: number, r = 0.9): Opening => ({ kind: 'round', at, r, cy: r - 0.12 });
const A = (at: number): Opening => ({ kind: 'arch', at, w: 1.2, straight: 1.1, top: 1.7 });
const W = (at: number, r = 0.42): Opening => ({ kind: 'window', at, r, cy: 1.3 });

/** The windows of the front rooms, by x, used by the house front outside as well. */
export const WINDOWS = [-5.9, -11.9, -17.3, -22.5, -27.7];

const WALLS: Wall[] = [
  // the front, along the face of the Hill: the door and the windows of the best rooms
  { x0: 2.6, z0: -0.4, x1: -30.4, z1: -0.4, openings: [
    { kind: 'round', at: 2.6, r: 0.78, cy: 0.86 }, W(2.6 - 1.7, 0.28),
    ...WINDOWS.map((x, i) => W(2.6 - x, i === 0 || i === 3 ? 0.42 : 0.4)),
  ] },
  // between the front rooms: entrance | parlour | kitchen | dining | study | bedroom
  { x0: -2.6, z0: -0.4, x1: -2.6, z1: -4.8, openings: [R(2.2)] },
  { x0: -9.2, z0: -0.4, x1: -9.2, z1: -4.8, openings: [R(2.2)] },
  { x0: -14.6, z0: -0.4, x1: -14.6, z1: -4.8, openings: [A(2.2)] },
  { x0: -20, z0: -0.4, x1: -20, z1: -4.8, openings: [R(2.2, 0.85)] },
  { x0: -25, z0: -0.4, x1: -25, z1: -4.8, openings: [R(2.2, 0.8)] },
  { x0: 2.6, z0: -0.4, x1: 2.6, z1: -4.8, openings: [] },
  { x0: -30.4, z0: -0.4, x1: -30.4, z1: -4.8, openings: [] },
  // between the front rooms and what is behind: the entrance opens on the oak hall, the parlour
  // on the east hall, the kitchen on the atrium, the study on the west hall; the bedroom is closed
  { x0: 2.6, z0: -4.8, x1: -30.4, z1: -4.8, openings: [R(2.6, 0.78), A(2.6 + 5.9), A(2.6 + 11.9), R(2.6 + 22.5, 0.8)] },
  // the east hall and the atrium
  { x0: -2.6, z0: -4.8, x1: -2.6, z1: -6.8, openings: [] },
  { x0: -9.2, z0: -4.8, x1: -9.2, z1: -9.4, openings: [R(1.0, 0.9)] },
  { x0: -17, z0: -4.8, x1: -17, z1: -9.4, openings: [R(1.1, 0.8)] },
  { x0: -2.6, z0: -6.8, x1: -9.2, z1: -6.8, openings: [] },
  { x0: -9.2, z0: -9.4, x1: -17, z1: -9.4, openings: [R(3.8, 0.85)] },
  // the pantry, with the storage room shut beside it and the two cellars through its back wall
  { x0: -11, z0: -9.4, x1: -11, z1: -13, openings: [] },
  { x0: -15, z0: -9.4, x1: -15, z1: -13, openings: [] },
  { x0: -10.4, z0: -13, x1: -15.6, z1: -13, openings: [R(1.6, 0.75), R(3.6, 0.75)] },
  { x0: -10.4, z0: -13, x1: -10.4, z1: -16.6, openings: [] },
  { x0: -15.6, z0: -13, x1: -15.6, z1: -16.6, openings: [] },
  { x0: -13, z0: -13, x1: -13, z1: -16.6, openings: [] },
  { x0: -10.4, z0: -16.6, x1: -15.6, z1: -16.6, openings: [] },
  // the oak hall north from the entrance, and the smoking room off it to the west
  { x0: 0.9, z0: -4.8, x1: 0.9, z1: -11.2, openings: [] },
  { x0: -0.9, z0: -4.8, x1: -0.9, z1: -11.2, openings: [R(5.2, 0.8)] },
  { x0: 0.9, z0: -11.2, x1: -0.9, z1: -11.2, openings: [] },
  { x0: -0.9, z0: -11.2, x1: -0.9, z1: -13.2, openings: [] },
  { x0: -0.9, z0: -13.2, x1: -8, z1: -13.2, openings: [] },
  { x0: -8, z0: -8.6, x1: -8, z1: -13.2, openings: [] },
  { x0: -8, z0: -8.6, x1: -0.9, z1: -8.6, openings: [] },
  // the west hall from the atrium past the study, to the guest and back rooms and the back door
  { x0: -17, z0: -7, x1: -25.4, z1: -7, openings: [] },
  { x0: -25.4, z0: -4.8, x1: -25.4, z1: -7, openings: [] },
];
/** The ceiling's height over a point of a room, 0 outside it. */
const vaultAt = (r: Room, x: number, z: number): number => {
  const m = T / 2 + 0.02;
  if (x < r.x0 - m || x > r.x1 + m || z < r.z0 - m || z > r.z1 + m) return 0;
  const across = r.along === 'x' ? [r.z0, r.z1, z] : [r.x0, r.x1, x];
  const c = (across[0] + across[1]) / 2, half = (across[1] - across[0]) / 2;
  const t = THREE.MathUtils.clamp((across[2] - c) / half, -1, 1);
  return r.wall + (r.peak - r.wall) * Math.sqrt(1 - t * t);
};

/** The ribs of the vaults come this close together, as the film's do. */
const RIB_STEP = 0.45;
/** The oak dado runs this high up the walls. */
const DADO = 0.9;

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

/** The room a point of the floor is in, if any. */
const roomAt = (x: number, z: number): Room | undefined => ROOMS.find((r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1);

/** Half the width of an opening at a height, for cutting the dado round it: 0 where the wall is solid. */
const openingHalf = (o: Opening, y: number): number => {
  if (o.kind === 'window') return 0;
  if (o.kind === 'arch') return o.w / 2;
  // a round door that clears the floor has a sill below it, and the panelling stops at its full width;
  // a round doorway cut by the floor is followed round its curve
  if (o.cy > o.r) return o.r;
  return Math.sqrt(Math.max(0, o.r * o.r - (y - o.cy) * (y - o.cy)));
};

type ShutDoor = { x: number; z: number; ry: number; r: number; color: string; name: string; line: string };

/** The doors to the rooms the films did not show, shut, where the plan has them. */
const SHUT_DOORS: ShutDoor[] = [
  { x: 0.9, z: -8.0, ry: -Math.PI / 2, r: 0.66, color: '#7a5a3a', name: 'The spare room', line: 'Made up for guests who were not expected, which at Bag End is most of them.' },
  { x: -29.5, z: -4.8, ry: 0, r: 0.62, color: '#6a4a2a', name: 'A wardrobe', line: 'A whole room devoted to clothes, as hobbits of means have. Waistcoats mostly, in every colour but the one he wanted.' },
  { x: -15, z: -10.05, ry: Math.PI / 2, r: 0.6, color: '#5a3a1e', name: 'The storage', line: 'Crates, sacks, a ladder, and everything Bilbo meant to throw away and did not. Mathoms, mostly.' },
  { x: -23.6, z: -7, ry: 0, r: 0.62, color: '#6a4a2a', name: 'The guest room', line: 'Kept for Gandalf, who never sleeps in it, and for dwarves, who sleep anywhere.' },
  { x: -19.6, z: -7, ry: 0, r: 0.62, color: '#5a4a3a', name: 'The back room', line: 'Where the things go that are too good to throw away and too odd to put anywhere else.' },
  { x: -25.4, z: -5.9, ry: Math.PI / 2, r: 0.62, color: '#3a5a3a', name: 'The back door', line: 'Out to the back garden and the Hill. The way Bilbo left, the night of the party, with a bag and no handkerchief.' },
];

export class Den implements World {
  readonly scene = new THREE.Scene();
  readonly place = 'Bag End';
  readonly colliders: Collider[] = [];
  readonly interactables: Interactable[] = [];
  readonly spawn = { position: new THREE.Vector3(0, 0, -1.3), yaw: 0 };
  /** the chair at the writing desk under the parlour window, as in the film */
  readonly deskSeat: Seat = { eye: new THREE.Vector3(-5.9, 0.95, -1.95), look: new THREE.Vector3(-5.9, 0.62, -1.15) };
  private fire = new Fire();
  private rangeFire = new Fire(0.4, 0.35);
  private smokingFire = new Fire(0.5, 0.45);
  private flames: THREE.Object3D[] = [];
  private windowLights: THREE.SpotLight[] = [];
  private daylight = new THREE.DirectionalLight('#ffd08a', 0.4);
  private windowGlow: THREE.MeshBasicMaterial;
  private hemi = new THREE.HemisphereLight('#ffe2b8', '#3a2414', 0.22);
  private envelopeGlint: THREE.Mesh | null = null;
  /** the general fill lights of the rooms, which ease off at night so the fires and candles carry them */
  private fillLights: THREE.PointLight[] = [];
  private night = 0;
  private doorPivot = new THREE.Group();
  /** the circle behind the door, which the page fills with the garden while the door is open */
  doorView!: THREE.Mesh;
  /** every pane and view plane painted with the garden; the page swaps them for the live garden on desktop */
  readonly windowViews: THREE.Mesh[] = [];
  readonly seenThroughHide: THREE.Object3D[] = [];
  private doorOpen = 0;
  private doorTarget = 0;
  private motes: THREE.Points | null = null;
  private brickMat = M.brickIndoor(2);
  private plasterMat = M.limePlaster('#e9dcc2');
  private wallMat = repeated(M.limePlaster('#e9dcc2'), 0.45, 0.45);
  /** the cellars are cut in the rock: a cooler, greyer plaster, rougher than the best rooms' */
  private cellarPlasterMat = M.cellarPlaster();
  private cellarWallMat = repeated(M.cellarPlaster(), 0.6, 0.6);
  private oak: THREE.MeshStandardMaterial;
  /** the ribs, plates, ridges, dado and posts of every room, baked into a few meshes at the end */
  private shell = new THREE.Group();
  private moteSeeds: Float32Array | null = null;

  constructor(private hooks: DenHooks) {
    const s = this.scene;
    s.background = new THREE.Color('#0a0604');
    s.add(this.hemi);
    const rim = new THREE.DirectionalLight('#9fb8d8', 0.3);
    rim.position.set(-6, 2, -8);
    s.add(rim);
    this.windowGlow = new THREE.MeshBasicMaterial({ map: windowView('#9fb8d8', '#5d8a3a', '#e8c9a0') });
    this.oak = M.oak();
    this.daylight.position.set(-4, 3, 4);
    this.daylight.target.position.set(-4, 0.5, -2);
    s.add(this.daylight, this.daylight.target);

    for (const r of ROOMS) this.buildRoom(r);
    for (const w of WALLS) this.buildWall(w);
    this.frontDoor();
    this.windows();
    this.entrance();
    this.parlour();
    this.kitchen();
    this.dining();
    this.study();
    this.bedroom();
    this.easthall();
    this.atrium();
    this.pantry();
    this.cellars();
    this.oakhall();
    this.smoking();
    this.westhall();
    this.shutDoors();
    // the panelling goes on last, so its posts can keep clear of the furniture against the walls
    for (const w of WALLS) this.panelling(w);
    s.add(mergeByMaterial(this.shell));
    this.setLight('golden');
  }

  floorAt(): number { return 0; }

  clamp(p: THREE.Vector3): void {
    const m = 0.3;
    // the rooms, and short connectors through every doorway
    const rects: { x0: number; x1: number; z0: number; z1: number }[] = ROOMS.map((r) => ({ x0: r.x0 + m, x1: r.x1 - m, z0: r.z0 + m, z1: r.z1 - m }));
    for (const w of WALLS) {
      // the front wall's door leads outside: no connector through it
      if (w.z0 === -0.4 && w.z1 === -0.4) continue;
      const dx = Math.sign(w.x1 - w.x0), dz = Math.sign(w.z1 - w.z0);
      for (const o of w.openings) {
        if (o.kind === 'window') continue;
        const cx = w.x0 + dx * o.at, cz = w.z0 + dz * o.at;
        const half = (o.kind === 'round' ? o.r * 0.7 : o.w / 2) - 0.05;
        if (dx) rects.push({ x0: cx - half, x1: cx + half, z0: cz - T, z1: cz + T });
        else rects.push({ x0: cx - T, x1: cx + T, z0: cz - half, z1: cz + half });
      }
    }
    let best: { d: number; x: number; z: number } | null = null;
    for (const r of rects) {
      const x = THREE.MathUtils.clamp(p.x, r.x0, r.x1);
      const z = THREE.MathUtils.clamp(p.z, r.z0, r.z1);
      const d = Math.hypot(x - p.x, z - p.z);
      if (!best || d < best.d) best = { d, x, z };
    }
    if (best) {
      p.x = best.x;
      p.z = best.z;
    }
  }

  setLight(t: TimeOfDay): void {
    const pal = PALETTES[t];
    this.night = pal.night;
    this.windowLights.forEach((l) => {
      l.color.copy(pal.windowLight);
      l.intensity = pal.windowIntensity * 14;
    });
    this.daylight.color.copy(pal.windowLight);
    this.daylight.intensity = pal.windowIntensity * 0.16;
    this.windowGlow.map = windowView('#' + pal.sky.getHexString(), t === 'night' ? '#16281a' : '#5d8a3a', '#' + pal.horizon.getHexString());
    this.windowGlow.needsUpdate = true;
    this.hemi.intensity = t === 'night' ? 0.1 : 0.22;
    this.fillLights.forEach((l) => { l.intensity = l.userData.base * (1 - 0.45 * pal.night); });
  }

  /** A fill light for a room, remembered so the night can dim it. */
  private fill(color: string, intensity: number, distance: number, x: number, y: number, z: number): THREE.PointLight {
    const l = new THREE.PointLight(color, intensity, distance, 2);
    l.position.set(x, y, z);
    l.userData.base = intensity;
    this.fillLights.push(l);
    this.scene.add(l);
    return l;
  }

  openDoor(): void { this.doorTarget = 1; }
  shutDoor(): void { this.doorTarget = 0; this.doorOpen = 0; this.doorPivot.rotation.y = 0; }

  update(dt: number, time: number): void {
    this.fire.update(dt, time);
    this.rangeFire.update(dt, time);
    this.smokingFire.update(dt, time);
    if (this.doorOpen !== this.doorTarget) {
      this.doorOpen = THREE.MathUtils.clamp(this.doorOpen + (this.doorTarget ? dt * 1.4 : -dt * 3), 0, 1);
      this.doorPivot.rotation.y = 1.75 * (1 - Math.pow(1 - this.doorOpen, 3));
    }
    this.flames.forEach((f, i) => {
      const k = 1 + Math.sin(time * 11 + i * 2.1) * 0.12 + Math.sin(time * 27 + i) * 0.06;
      f.scale.set(k, 1.8 * k, k);
    });
    if (this.envelopeGlint) (this.envelopeGlint.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.3 + Math.sin(time * 1.3) * 0.25 + this.night * 0.4;
    if (this.motes && this.moteSeeds) {
      const p = this.motes.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = p.array as Float32Array;
      for (let i = 0; i < p.count; i++) {
        // each mote drifts slowly down the beam and turns a little, then is set back near the glass
        this.moteSeeds[i * 2] += dt * 0.012;
        if (this.moteSeeds[i * 2] > 1) this.moteSeeds[i * 2] -= 1;
        this.placeMote(arr, i, this.moteSeeds[i * 2], time);
      }
      p.needsUpdate = true;
    }
  }

  /** Puts a mote at a fraction `t` of the way down the parlour window's beam, with a slow turn about it. */
  private placeMote(arr: Float32Array, i: number, t: number, time = 0): void {
    const seed = this.moteSeeds ? this.moteSeeds[i * 2 + 1] : 0;
    const x0 = -5.9, y0 = 1.3, z0 = -0.6, x1 = -5.9, y1 = 0.3, z1 = -2.6;
    const spread = 0.12 + t * 0.4;
    const a = seed + time * 0.15 + i;
    const r = spread * (0.3 + 0.7 * ((i * 7919) % 100) / 100);
    arr[i * 3] = x0 + (x1 - x0) * t + Math.cos(a) * r;
    arr[i * 3 + 1] = y0 + (y1 - y0) * t + Math.sin(a * 0.7) * r * 0.5;
    arr[i * 3 + 2] = z0 + (z1 - z0) * t + Math.sin(a) * r * 0.5;
  }

  // ---------------------------------------------------------------- the shell

  private buildRoom(r: Room): void {
    const s = this.scene;
    const w = r.x1 - r.x0, d = r.z1 - r.z0, cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
    const base = r.floor === 'parquet' ? M.parquet() : r.floor === 'tiles' ? M.tiles() : r.floor === 'stone' ? M.stone(1) : M.oak();
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), repeated(base, w / 2, d / 2));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, 0, cz);
    floor.receiveShadow = true;
    s.add(floor);
    const across = r.along === 'x' ? d : w;
    const length = r.along === 'x' ? w : d;
    const profile = vaultProfile(across, r.wall, r.peak, 32);
    const ceiling = vaultCeiling(profile, length, r.floor === 'stone' ? this.cellarPlasterMat : this.plasterMat);
    if (r.along === 'x') ceiling.rotation.y = Math.PI / 2;
    ceiling.position.set(cx, 0, cz);
    s.add(ceiling);
    // close-set oak ribs across the vault, as the film's rooms have, a ridge along it, and the
    // thick wall plates they spring from
    const oak = M.oak();
    const ribGeo = ribGeometry(profile, 0.09, 0.11);
    const count = Math.max(1, Math.floor((length - 0.25) / RIB_STEP));
    const start = -((count - 1) / 2) * RIB_STEP;
    for (let i = 0; i < count; i++) {
      const u = start + i * RIB_STEP;
      const rib = new THREE.Mesh(ribGeo, oak);
      rib.castShadow = true;
      if (r.along === 'x') { rib.rotation.y = Math.PI / 2; rib.position.set(cx + u, 0, cz); }
      else rib.position.set(cx, 0, cz + u);
      this.shell.add(rib);
    }
    this.shell.add(slab(r.along === 'x' ? length : 0.12, 0.1, r.along === 'x' ? 0.12 : length, oak, cx, r.peak - 0.09, cz));
    [-1, 1].forEach((side) => {
      const plate = r.along === 'x'
        ? slab(length, 0.14, 0.2, oak, cx, r.wall - 0.05, cz + side * (d / 2 - T / 2 - 0.07))
        : slab(0.2, 0.14, length, oak, cx + side * (w / 2 - T / 2 - 0.07), r.wall - 0.05, cz);
      this.shell.add(plate);
    });
  }

  /** A thick wall with its doorways and windows cut, its top following the vaults either side. */
  private buildWall(wd: Wall): void {
    const dx = wd.x1 - wd.x0, dz = wd.z1 - wd.z0;
    const len = Math.hypot(dx, dz);
    const ux = dx / len, uz = dz / len;
    const topAt = (u: number): number => {
      const x = wd.x0 + ux * u, z = wd.z0 + uz * u;
      return Math.max(1.2, ...ROOMS.map((r) => vaultAt(r, x, z))) + 0.05;
    };
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(len, 0);
    const steps = Math.max(8, Math.round(len * 4));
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
        // a round door that clears the floor: a whole circle, with a sill below it
        path.absarc(o.at, o.cy, o.r, 0, Math.PI * 2, true);
      } else {
        // a round doorway: a circle with its foot cut off by the floor
        const a0 = Math.asin((0.01 - o.cy) / o.r);
        path.absarc(o.at, o.cy, o.r, Math.PI - a0, a0 + Math.PI * 2, true);
        path.closePath();
      }
      shape.holes.push(path);
    }
    const geo = new THREE.ExtrudeGeometry(shape, { depth: T, bevelEnabled: false, curveSegments: 48 });
    geo.translate(0, 0, -T / 2);
    // a wall with a cellar on either side of it is cellar wall, cooler and greyer, from both sides
    const cellar = [0.2, 0.5, 0.8].some((f) => [-1, 1].some((side) => roomAt(wd.x0 + ux * len * f - uz * side * (T / 2 + 0.25), wd.z0 + uz * len * f + ux * side * (T / 2 + 0.25))?.floor === 'stone'));
    const m = new THREE.Mesh(geo, cellar ? this.cellarWallMat : this.wallMat);
    m.position.set(wd.x0, 0, wd.z0);
    m.rotation.y = -Math.atan2(uz, ux);
    m.receiveShadow = true;
    m.castShadow = true;
    this.scene.add(m);
    // oak reveals round the round doorways, ending where the circle meets the floor
    for (const o of wd.openings) {
      if (o.kind !== 'round' || o.r < 0.8) continue;
      const R0 = o.r + 0.06;
      const foot = Math.acos(THREE.MathUtils.clamp(o.cy / R0, -1, 1));
      const ring = new THREE.Mesh(new THREE.TorusGeometry(R0, 0.07, 10, 64, Math.PI * 2 - foot * 2), M.oak());
      ring.rotation.z = -Math.PI / 2 + foot;
      ring.position.set(wd.x0 + ux * o.at, o.cy, wd.z0 + uz * o.at);
      ring.rotation.y = -Math.atan2(uz, ux);
      this.scene.add(ring);
    }
  }

  /**
   * Oak panelling to dado height along every wall that faces a room, with a cap rail, a skirting
   * and a chunky post between bays, cut round the doorways and kept clear of the furniture.
   */
  private panelling(wd: Wall): void {
    const dx = wd.x1 - wd.x0, dz = wd.z1 - wd.z0;
    const len = Math.hypot(dx, dz);
    const ux = dx / len, uz = dz / len;
    const oak = M.oak(), dark = M.darkOak();
    for (const side of [-1, 1] as const) {
      // the wall's local +z is the world normal (-uz, ux); which rooms lie that way, sampled along it
      const toWorld = (u: number, n: number) => ({ x: wd.x0 + ux * u - uz * n * side, z: wd.z0 + uz * u + ux * n * side });
      const frame = new THREE.Group();
      frame.position.set(wd.x0, 0, wd.z0);
      frame.rotation.y = -Math.atan2(uz, ux);
      this.shell.add(frame);
      const runs: { u0: number; u1: number; room: Room }[] = [];
      const step = 0.1;
      let current: { u0: number; u1: number; room: Room } | null = null;
      for (let u = 0; u <= len + 1e-6; u += step) {
        const q = toWorld(Math.min(u, len), T / 2 + 0.25);
        const room = roomAt(q.x, q.z);
        // the pantry and the cellars are plain stores: no panelling
        const wants = room && room.name !== 'pantry' && room.floor !== 'stone' ? room : null;
        if (wants && current && current.room === wants) current.u1 = Math.min(u, len);
        else {
          if (current) runs.push(current);
          current = wants ? { u0: Math.min(u, len), u1: Math.min(u, len), room: wants } : null;
        }
      }
      if (current) runs.push(current);
      // every cut through the dado on this wall: the openings, and the shut doors hung on it
      const cuts: { at: number; half: (y: number) => number }[] = wd.openings.filter((o) => o.kind !== 'window').map((o) => ({ at: o.at, half: (y) => openingHalf(o, y) }));
      for (const d of SHUT_DOORS) {
        const u = (d.x - wd.x0) * ux + (d.z - wd.z0) * uz;
        const off = Math.abs((d.x - wd.x0) * -uz + (d.z - wd.z0) * ux);
        if (u > 0 && u < len && off < T / 2 + 0.2) cuts.push({ at: u, half: () => d.r + 0.12 });
      }
      const z0 = side > 0 ? T / 2 : -T / 2;
      for (const run of runs) {
        if (run.u1 - run.u0 < 0.3) continue;
        // panels between the cuts
        const edges = cuts.filter((c) => c.at > run.u0 - 1 && c.at < run.u1 + 1).sort((p, q) => p.at - q.at);
        type Bound = { u: number; cut?: { at: number; half: (y: number) => number }; dir: 1 | -1 };
        const bounds: Bound[] = [{ u: run.u0, dir: 1 }];
        for (const c of edges) bounds.push({ u: c.at - c.half(0), cut: c, dir: -1 }, { u: c.at + c.half(0), cut: c, dir: 1 });
        bounds.push({ u: run.u1, dir: -1 });
        for (let i = 0; i < bounds.length - 1; i += 2) {
          const L = bounds[i], Rb = bounds[i + 1];
          const left = (y: number) => Math.max(run.u0, L.cut ? L.cut.at + L.cut.half(y) : L.u);
          const right = (y: number) => Math.min(run.u1, Rb.cut ? Rb.cut.at - Rb.cut.half(y) : Rb.u);
          if (right(0) - left(0) < 0.12 && right(DADO) - left(DADO) < 0.12) continue;
          const shape = new THREE.Shape();
          const n = 10;
          shape.moveTo(left(0), 0);
          shape.lineTo(right(0), 0);
          for (let k = 1; k <= n; k++) { const y = (k / n) * DADO; shape.lineTo(right(y), y); }
          for (let k = n; k >= 0; k--) { const y = (k / n) * DADO; shape.lineTo(left(y), y); }
          shape.closePath();
          const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.035, bevelEnabled: false, curveSegments: 4 });
          geo.translate(0, 0, side > 0 ? z0 : z0 - 0.035);
          const panel = new THREE.Mesh(geo, oak);
          panel.receiveShadow = true;
          frame.add(panel);
          // the cap rail and the skirting, straight, between the cuts at their heights
          const capL = left(DADO), capR = right(DADO);
          if (capR - capL > 0.1) frame.add(slab(capR - capL, 0.05, 0.06, dark, (capL + capR) / 2, DADO + 0.025, z0 + side * 0.03));
          const skL = left(0), skR = right(0);
          if (skR - skL > 0.1) frame.add(slab(skR - skL, 0.11, 0.05, dark, (skL + skR) / 2, 0.055, z0 + side * 0.025));
        }
        // posts between bays, where nothing stands against the wall
        const spots: number[] = [run.u0 + 0.1];
        for (let u = run.u0 + 1.45; u < run.u1 - 0.6; u += 1.4) spots.push(u);
        spots.push(run.u1 - 0.1);
        for (const u of spots) {
          if (cuts.some((c) => Math.abs(u - c.at) < c.half(DADO) + 0.2)) continue;
          if (wd.openings.some((o) => o.kind === 'window' && Math.abs(u - o.at) < 0.8)) continue;
          const q = toWorld(u, T / 2 + 0.12);
          if (this.colliders.some((c) => c.kind === 'box' && q.x > c.minX - 0.05 && q.x < c.maxX + 0.05 && q.z > c.minZ - 0.05 && q.z < c.maxZ + 0.05)) continue;
          const h = vaultAt(run.room, q.x, q.z);
          const top = Math.abs(h - run.room.wall) < 0.02 ? run.room.wall - 0.12 : h + 0.03;
          frame.add(slab(0.13, top, 0.13, oak, u, top / 2, z0 + side * 0.065));
          frame.add(slab(0.2, 0.05, 0.17, dark, u, top - 0.025, z0 + side * 0.085));
          frame.add(slab(0.19, 0.08, 0.16, dark, u, 0.04, z0 + side * 0.08));
        }
      }
    }
  }

  private frontDoor(): void {
    const s = this.scene;
    const door = roundDoor(0.72);
    door.position.set(0.72, 0, 0);
    // the inside of the door: planks, two hinge straps and a knob, so it is not a flat disc from the hall
    const line = mat('#2d4d1d');
    for (let i = -3; i <= 3; i++) {
      const y = (i / 4) * 0.72;
      const half = Math.sqrt(Math.max(0, 0.72 * 0.72 - y * y)) * 0.98;
      door.add(boxMesh(half * 2, 0.012, 0.012, line, 0, y, -0.04));
    }
    [-0.35, 0.35].forEach((y) => door.add(boxMesh(0.4, 0.05, 0.02, IRON, -0.72 + 0.24, y, -0.05)));
    door.add(sphereMesh(0.045, BRASS, 0, 0, -0.08, 16));
    shadowed(door);
    this.doorPivot.add(door);
    this.doorPivot.position.set(-0.72, 0.86, -0.42);
    s.add(this.doorPivot);
    const beyond = new THREE.Mesh(new THREE.CircleGeometry(0.78, 32), this.windowGlow);
    beyond.position.set(0, 0.86, -0.1);
    beyond.rotation.y = Math.PI;
    s.add(beyond);
    this.doorView = beyond;
    this.seenThroughHide.push(beyond, this.doorPivot);
    this.look(door, 'The front door', 'Round, green, and freshly painted. Low down there is a scratch in the paint that was not there yesterday, and it glows a little when nobody is looking.', 'go out', () => this.hooks.door(), 2.2);
    s.add(contactShadow(1.0, 0.6, 0, -0.9, 0.3));
    const matMesh = boxMesh(0.8, 0.02, 0.5, mat('#8a7a5a', { roughness: 1 }), 0, 0.012, -0.95);
    s.add(matMesh);
    this.look(matMesh, 'The doormat', 'Thirteen pairs of boots and one pair of large soft shoes have been wiped on it. It has never recovered.', undefined, undefined, 2.5);
  }

  /** A shut round door in a wall, with a line about what lies behind it. Faces the room it is seen from. */
  private shutDoorAt(x: number, z: number, ry: number, r: number, color: string, name: string, line: string): void {
    const d = roundDoor(r, true);
    (d.children[0] as THREE.Mesh).material = mat(color, { roughness: 0.85 });
    d.position.set(x, r + 0.1, z);
    d.rotation.y = ry;
    shadowed(d);
    this.scene.add(d);
    this.look(d, name, line, undefined, undefined, 2.6);
  }

  private shutDoors(): void {
    const f = T / 2 + 0.05;
    for (const d of SHUT_DOORS) {
      // the door hangs on the face of its wall, on the side of the room it is seen from
      const x = d.x + (d.ry === Math.PI / 2 ? f : d.ry === -Math.PI / 2 ? -f : 0);
      const z = d.z + (d.ry === 0 ? f : 0);
      this.shutDoorAt(x, z, d.ry, d.r, d.color, d.name, d.line);
    }
  }

  /** The round windows of the best rooms, their light, and the dust in it. */
  private windows(): void {
    const s = this.scene;
    const glass = this.windowGlow;
    WINDOWS.forEach((x, i) => {
      const win = roundWindow(this.brickMat, glass, i === 0 || i === 3 ? 0.42 : 0.4);
      win.position.set(x, 1.3, -0.4 - T / 2 + 0.02);
      win.rotation.y = Math.PI;
      s.add(win);
      const view = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), this.windowGlow);
      view.position.set(x, 1.3, 0.4);
      view.rotation.y = Math.PI;
      s.add(view);
      // curtains on a rod, tied back either side
      const cloth = M.cloth('#7a3b2a');
      const rod = curtainRod(1.5);
      rod.position.set(x, 1.92, -0.4 - T / 2 - 0.09);
      s.add(rod);
      [-0.6, 0.6].forEach((dx) => {
        const c = curtain(1.0, cloth, dx > 0 ? -1 : 1);
        c.position.set(x + dx, 1.9, -0.4 - T / 2 - 0.09);
        s.add(c);
      });
      if (i === 0 || i === 3) {
        const spot = new THREE.SpotLight('#ffd08a', 60, 14, 0.14, 0.6, 1.2);
        spot.position.set(x - 0.2, 2.2, 3.2);
        spot.target.position.set(x, 0.5, -2.2);
        spot.castShadow = true;
        spot.shadow.mapSize.set(1024, 1024);
        spot.shadow.bias = -0.002;
        spot.shadow.normalBias = 0.03;
        s.add(spot, spot.target);
        this.windowLights.push(spot);
      }
      this.look(view, 'The window', 'Deep-set and round, looking over the garden and the meadows beyond, sloping down to the Water. The best rooms are all on this side, for these are the only ones with windows.', undefined, undefined, 3.5);
    });
    // the little window by the door
    const small = roundWindow(this.brickMat, glass, 0.28);
    small.position.set(1.7, 1.3, -0.4 - T / 2 + 0.02);
    small.rotation.y = Math.PI;
    s.add(small);
    const smallView = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), this.windowGlow);
    smallView.position.set(1.7, 1.3, 0.4);
    smallView.rotation.y = Math.PI;
    s.add(smallView);
    // dust turning in the shaft of light from the parlour window: tiny soft specks, only in the beam
    const n = 70;
    const dust = new Float32Array(n * 3);
    this.moteSeeds = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      this.moteSeeds[i * 2] = Math.random();
      this.moteSeeds[i * 2 + 1] = Math.random() * Math.PI * 2;
      this.placeMote(dust, i, Math.random());
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dust, 3));
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(255,235,200,1)');
    g.addColorStop(0.4, 'rgba(255,225,180,0.5)');
    g.addColorStop(1, 'rgba(255,220,170,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 32);
    const speck = new THREE.CanvasTexture(c);
    this.motes = new THREE.Points(dustGeo, new THREE.PointsMaterial({ map: speck, color: '#ffe2b0', size: 0.016, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
    this.motes.raycast = () => {};
    s.add(this.motes);
    // the painted panes and the view planes behind them, for the page to make live
    s.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m.material === this.windowGlow && m !== this.doorView) this.windowViews.push(m);
    });
    this.seenThroughHide.push(...this.windowViews);
  }

  /** A small bracket clock for a mantelpiece, its hands at eleven. */
  private mantelClock(): THREE.Group {
    const clock = new THREE.Group();
    clock.add(boxMesh(0.16, 0.24, 0.1, DARK_WOOD, 0, 0.12, 0));
    const faceM = new THREE.Mesh(new THREE.CircleGeometry(0.06, 24), mat('#efe6cf', { roughness: 0.6 }));
    faceM.position.set(0, 0.14, 0.052);
    clock.add(faceM);
    clock.add(boxMesh(0.004, 0.045, 0.004, IRON, 0, 0.16, 0.056).rotateZ(-0.5), boxMesh(0.004, 0.03, 0.004, IRON, 0.01, 0.15, 0.056).rotateZ(0.9));
    clock.add(boxMesh(0.2, 0.03, 0.12, DARK_WOOD, 0, 0.255, 0));
    return clock;
  }

  /**
   * The contract: one long sheet of parchment, written close from top to bottom in clauses, lying
   * along +x from the origin, bending over the table's edge at x = 0, falling `drop` to the floor
   * and curling up again at its foot. A ribbon of quads along that path, so it is one piece.
   */
  private contractRibbon(width: number, flat: number, drop: number, curl: number): THREE.Mesh {
    const tex = contractSheet();
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    const path: THREE.Vector2[] = [];
    const rb = 0.035, rc = 0.055, re = 0.03;
    path.push(new THREE.Vector2(-flat, 0.002), new THREE.Vector2(-flat * 0.5, 0.001), new THREE.Vector2(0, 0));
    for (let i = 1; i <= 5; i++) { const a = (i / 5) * Math.PI / 2; path.push(new THREE.Vector2(rb * Math.sin(a), -rb + rb * Math.cos(a))); }
    path.push(new THREE.Vector2(rb, -(drop - rc)));
    for (let i = 1; i <= 5; i++) { const a = (i / 5) * Math.PI / 2; path.push(new THREE.Vector2(rb + rc - rc * Math.cos(a), -(drop - rc) - rc * Math.sin(a))); }
    const foot = rb + rc + curl;
    path.push(new THREE.Vector2(foot, -drop));
    for (let i = 1; i <= 6; i++) { const a = (i / 6) * Math.PI * 0.8; path.push(new THREE.Vector2(foot + re * Math.sin(a), -drop + re - re * Math.cos(a))); }
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    let len = 0;
    const lens = path.map((p, i) => { if (i > 0) len += p.distanceTo(path[i - 1]); return len; });
    path.forEach((p, i) => {
      pos.push(p.x, p.y, -width / 2, p.x, p.y, width / 2);
      uv.push(0, 1 - lens[i] / len, 1, 1 - lens[i] / len);
      if (i > 0) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat('#ffffff', { map: tex, roughness: 0.9, side: THREE.DoubleSide }));
    m.castShadow = true;
    return m;
  }

  // ---------------------------------------------------------------- the rooms

  private entrance(): void {
    const s = this.scene;
    const chandelier = ironChandelier(8);
    chandelier.position.set(0, 1.75, -2.6);
    s.add(chandelier);
    chandelier.traverse((o) => { if (o.name === 'flame') this.flames.push(o); });
    this.fill('#ffc070', 3.5, 8, 0, 1.85, -2.6);
    this.look(chandelier, 'The chandelier', 'An iron ring of candles, hung a little low for anyone over four foot. A wizard’s hat has been knocked off by it more than once, and the wizard has said things.', undefined, undefined, 3.2);
    const runner = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 3.4), new THREE.MeshStandardMaterial({ map: runnerRug(), roughness: 1 }));
    runner.rotation.x = -Math.PI / 2;
    runner.position.set(0, 0.012, -2.6);
    runner.receiveShadow = true;
    s.add(runner);
    // the carved post of the film's hall, at the corner by the table, and a sconce either side of the way in
    const postM = carvedPost(1.75);
    postM.position.set(2.6 - T / 2 - 0.3, 0, -0.4 - T / 2 - 0.3);
    s.add(postM);
    this.colliders.push(post(2.6 - T / 2 - 0.3, -0.4 - T / 2 - 0.3, 0.2));
    this.look(postM, 'The carved post', 'Oak, carved with a vine that climbs it and never reaches the top. Bungo had it done by a dwarf, which was unusual, and paid him in cake, which was not.', undefined, undefined, 2.5);
    [[-2.6 + T / 2 + 0.02, -1.6, Math.PI / 2], [2.6 - T / 2 - 0.02, -1.0, -Math.PI / 2]].forEach(([x, z, ry]) => {
      const sc = sconce();
      sc.position.set(x, 1.45, z);
      sc.rotation.y = ry;
      s.add(sc);
      this.flames.push(sc.getObjectByName('flame')!);
      const l = new THREE.PointLight('#ffc070', 1.4, 4, 2);
      l.position.set(x + (ry > 0 ? 0.35 : -0.35), 1.5, z);
      s.add(l);
    });
    const table = hallTable(this.oak);
    table.position.set(1.85, 0, -2.0);
    table.rotation.y = -Math.PI / 2;
    s.add(table);
    s.add(contactShadow(0.5, 0.9, 1.85, -2.0, 0.35));
    this.colliders.push(box(1.85, -2.0, 0.5, 0.95));
    this.look(table, 'The hall table', 'Apples in a bowl, a candle, and the morning’s letters. Three of them are from the Sackville-Bagginses, and all three are about the spoons.', undefined, undefined, 2.6);
    const c = candlestick();
    c.position.set(1.85, 0.8, -2.3);
    s.add(c);
    this.flames.push(c.getObjectByName('flame')!);
    const chair = chairWithHeart(this.oak);
    chair.position.set(1.9, 0, -3.5);
    chair.rotation.y = -Math.PI / 2;
    s.add(chair);
    this.colliders.push(post(1.9, -3.5, 0.26));
    this.look(chair, 'The hall chair', 'For taking boots off, and for the long wait while a wizard decides whether he is coming in.', undefined, undefined, 2.5);
    const pegs = coatPegs(this.oak);
    pegs.position.set(-1.6, 0, -0.4 - T / 2 - 0.02);
    pegs.rotation.y = Math.PI;
    s.add(pegs);
    this.look(pegs, 'The coat pegs', 'A hooded travelling cloak, a tall blue hat left behind by someone who went out without it, and a walking stick, kept by the door for leaving in a hurry without a pocket-handkerchief.', undefined, undefined, 2.6);
    const stand = cylMesh(0.1, 0.09, 0.4, mat('#5a4a3a', { roughness: 0.9 }), -2.2, 0.2, -1.1, 12);
    s.add(stand);
    [0.1, -0.08, 0.02].forEach((o, i) => {
      const u = cylMesh(0.012, 0.012, 0.8, [mat('#2a2a3a'), mat('#5a2a2a'), BRASS][i], -2.2 + o, 0.55, -1.1 + o * 0.5, 6);
      u.rotation.z = o * 1.5;
      s.add(u);
    });
    this.colliders.push(post(-2.2, -1.1, 0.14));
    this.look(stand, 'The umbrella stand', 'Three umbrellas, two of them not Bilbo’s, and a walking-cane with a sword in it left by a visiting dwarf who has not yet come back for it.', undefined, undefined, 2.5);
    const mapM = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.68), mat('#ffffff', { map: shireMap(), roughness: 0.95 }));
    mapM.position.set(-2.6 + T / 2 + 0.05, 1.1, -3.8);
    mapM.rotation.y = Math.PI / 2;
    s.add(mapM);
    const frame = boxMesh(0.96, 0.74, 0.03, DARK_WOOD, -2.6 + T / 2 + 0.015, 1.1, -3.8);
    frame.rotation.y = Math.PI / 2;
    s.add(frame);
    this.look(mapM, 'A map of the Shire', 'Hobbiton, Bywater, the Water and the Hill, drawn in Bilbo’s hand. Beyond the edge of it he has written: here be dragons, probably.', undefined, undefined, 3);
    const baro = barometer();
    baro.position.set(2.6 - T / 2 - 0.02, 1.3, -4.1);
    baro.rotation.y = -Math.PI / 2;
    s.add(baro);
    // a small travelling chest under the map, and a picture of the Hill over the hall chair
    const chest = smallChest();
    chest.position.set(-2.6 + T / 2 + 0.25, 0, -3.8);
    chest.rotation.y = Math.PI / 2;
    s.add(chest);
    s.add(contactShadow(0.6, 0.4, -2.6 + T / 2 + 0.25, -3.8, 0.35));
    this.colliders.push(box(-2.6 + T / 2 + 0.25, -3.8, 0.45, 0.65));
    this.look(chest, 'A travelling chest', 'Packed, unpacked, and packed again. The handkerchiefs are in it this time; it is the rest that he will forget.', undefined, undefined, 2.4);
    const pic = framedPicture(0.5, 0.38, 'hill');
    pic.position.set(2.6 - T / 2 - 0.02, 1.45, -3.0);
    pic.rotation.y = -Math.PI / 2;
    s.add(pic);
    this.look(pic, 'A picture of the Hill', 'Bag End from the lane, painted the summer the oak was planted, when the door was blue. It did not stay blue.', undefined, undefined, 2.6);
    this.look(baro, 'The barometer', 'It says Change. It has said Change since Bilbo bought it, which he took as a sign, eventually.', undefined, undefined, 2.5);
  }

  private parlour(): void {
    const s = this.scene;
    const cx = -5.9;
    // the fireplace on the inner wall, with its hood, as in the film
    const fp = fireplace(this.brickMat);
    fp.position.set(cx, 0, -4.8 + T / 2 + 0.3);
    s.add(fp);
    // the fire sits in the builder's grate basket
    this.fire.group.position.set(cx, 0.05, -4.8 + T / 2 + 0.36);
    s.add(this.fire.group);
    this.colliders.push(box(cx, -4.5, 2.2, 1.1), post(cx - 1.35, -4.0, 0.3));
    this.look(fp, 'The fire', 'Laid every morning and lit every evening, whether anyone is home or not. The kettle on the crane has been just about to boil for sixty years.', undefined, undefined, 3.5);
    // the chimney breast comes out as far as the shelf, so the mantel things stand on a board in front of it
    const mantelY = 1.645, mantelZ = -4.8 + T / 2 + 0.3 + 0.38;
    s.add(boxMesh(2.3, 0.03, 0.22, DARK_WOOD, cx, 1.63, -4.8 + T / 2 + 0.3 + 0.33));
    const clock = this.mantelClock();
    clock.position.set(cx, mantelY, mantelZ);
    s.add(clock);
    this.look(clock, 'The clock', 'It says eleven. It has said eleven since the morning of the party, and nobody has had the heart to wind it.', undefined, undefined, 3);
    [cx - 0.7, cx + 0.7].forEach((x) => {
      const c = candlestick();
      c.position.set(x, mantelY, mantelZ);
      s.add(c);
      this.flames.push(c.getObjectByName('flame')!);
    });
    const mantelLight = new THREE.PointLight('#ffc070', 0.9, 4, 2);
    mantelLight.position.set(cx, mantelY + 0.25, mantelZ + 0.5);
    s.add(mantelLight);
    const envelope = boxMesh(0.14, 0.09, 0.006, mat('#e9dcbb', { roughness: 0.9 }), cx + 0.35, mantelY + 0.045, mantelZ + 0.03);
    envelope.rotation.y = 0.2;
    envelope.rotation.x = -0.15;
    s.add(envelope);
    const seal = new THREE.Mesh(new THREE.CircleGeometry(0.012, 10), mat('#8a1a1a', { roughness: 0.5 }));
    seal.position.set(0, -0.01, 0.004);
    envelope.add(seal);
    const glint = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.003, 6, 16), mat('#ffd36a', { metalness: 0.4, roughness: 0.4, emissive: '#ffb020', emissiveIntensity: 0.5 }));
    glint.position.set(0.03, 0.015, 0.0);
    glint.rotation.x = 0.3;
    envelope.add(glint);
    this.envelopeGlint = glint;
    this.look(envelope, 'An envelope', 'Sealed, and addressed in a shaky hand: Frodo. It weighs more than a letter should, and it has been left on the mantelpiece on purpose, after some argument.', undefined, undefined, 2.5);
    const framed = (x: number, skin: string, coat: string, hair: string) => {
      const g = ovalPortrait(skin, coat, hair);
      g.position.set(x, 1.45, -4.8 + T / 2 + 0.03);
      s.add(g);
      return g;
    };
    // plates on the breast either side of the mantel, as the film's parlour has, and a picture of the Water
    [[-0.85, '#2f5aa0'], [0.85, '#8a2a22']].forEach(([dx, rim]) => {
      const pl = wallPlate(0.11, rim as string);
      pl.position.set(cx + (dx as number), 1.93, -4.8 + T / 2 + 0.3 + 0.31);
      s.add(pl);
    });
    const water = framedPicture(0.46, 0.34, 'water');
    water.position.set(-9.2 + T / 2 + 0.02, 1.5, -3.6);
    water.rotation.y = Math.PI / 2;
    s.add(water);
    this.look(water, 'A picture of the Water', 'The mill and the bridge at Bywater, in the flat light of an afternoon with nothing to do. His mother painted it, and signed it, which she did not often do.', undefined, undefined, 2.6);
    this.look(framed(cx - 2.3, '#d8b090', '#4a3a2a', '#6a4a2a'), 'Bungo Baggins', 'Bilbo’s father, who built this hole for his wife, and was never seen to hurry in his life.', undefined, undefined, 3);
    this.look(framed(cx + 2.3, '#e8c8a8', '#2f5a3a', '#3a2a1a'), 'Belladonna Took', 'Bilbo’s mother, one of the Old Took’s remarkable daughters, who did not have adventures after she married, as far as anyone knows.', undefined, undefined, 3);
    const rugMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 3.0), new THREE.MeshStandardMaterial({ map: parlourRug(), roughness: 1 }));
    rugMesh.rotation.x = -Math.PI / 2;
    rugMesh.rotation.z = Math.PI / 2;
    rugMesh.position.set(cx, 0.012, -2.8);
    rugMesh.receiveShadow = true;
    s.add(rugMesh);
    const chairA = armchair('#6a3a2a');
    chairA.position.set(cx - 1.3, 0, -3.3);
    chairA.rotation.y = Math.PI - 0.6;
    s.add(chairA);
    const chairB = armchair('#3a5a3a');
    chairB.position.set(cx + 1.3, 0, -3.3);
    chairB.rotation.y = Math.PI + 0.6;
    s.add(chairB);
    this.colliders.push(box(cx - 1.3, -3.3, 0.85, 0.85), box(cx + 1.3, -3.3, 0.85, 0.85));
    s.add(contactShadow(0.9, 0.9, cx - 1.3, -3.3), contactShadow(0.9, 0.9, cx + 1.3, -3.3));
    this.look(chairA, 'An armchair', 'Bilbo’s, by the dent in it. The other is for a wizard, who fills it and the room.', undefined, undefined, 3);
    this.look(chairB, 'The other armchair', 'Nobody sits in it but Gandalf, and nobody else would fit. A faint smell of pipe-smoke and fireworks.', undefined, undefined, 3);
    const tx = cx + 0.2, tz = -3.1;
    const table = new THREE.Group();
    table.add(cylMesh(0.32, 0.32, 0.03, this.oak, 0, 0.52, 0, 24));
    table.add(turned([[0.05, 0], [0.09, 0.02], [0.04, 0.1], [0.06, 0.25], [0.035, 0.4], [0.05, 0.5]], this.oak, 14));
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const foot = boxMesh(0.22, 0.035, 0.05, this.oak, Math.cos(a) * 0.12, 0.02, Math.sin(a) * 0.12);
      foot.rotation.y = -a;
      table.add(foot);
    }
    table.position.set(tx, 0, tz);
    s.add(table);
    s.add(contactShadow(0.7, 0.7, tx, tz, 0.3));
    this.colliders.push(post(tx, tz, 0.34));
    const china = mat('#f2ead8', { roughness: 0.4 });
    const pot = turned([[0.03, 0], [0.08, 0.03], [0.085, 0.09], [0.05, 0.13], [0.03, 0.14]], china, 16);
    pot.position.set(tx - 0.08, 0.55, tz);
    s.add(pot);
    s.add(cylMesh(0.012, 0.018, 0.1, china, tx + 0.02, 0.64, tz, 8).rotateZ(-1.1));
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.008, 6, 14, Math.PI), china);
    handle.position.set(tx - 0.16, 0.62, tz);
    handle.rotation.z = Math.PI / 2;
    s.add(handle);
    s.add(cylMesh(0.03, 0.02, 0.03, china, tx - 0.08, 0.7, tz, 10));
    [[0.14, 0.12], [0.12, -0.14]].forEach(([dx, dz]) => {
      s.add(cylMesh(0.035, 0.028, 0.04, china, tx + dx, 0.57, tz + dz, 14));
      s.add(cylMesh(0.05, 0.05, 0.005, china, tx + dx, 0.552, tz + dz, 14));
    });
    const cakeM = mat('#c9933f', { roughness: 0.9 });
    s.add(cylMesh(0.07, 0.075, 0.04, cakeM, tx - 0.1, 0.57, tz + 0.18, 16));
    const cake2 = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.075, 0.04, 16, 1, false, 0, Math.PI * 1.6), cakeM);
    cake2.position.set(tx + 0.04, 0.57, tz - 0.02);
    s.add(cake2);
    this.look(pot, 'Tea', 'A pot gone cold, two cups and two seed cakes baked for a quiet supper. One already has a bite out of it, which is as far as the quiet supper got.', undefined, undefined, 2.6);
    const shelves = bookcase(this.oak, 1.3, 4, 1.65);
    shelves.position.set(-9.2 + T / 2 + 0.2, 0, -1.3);
    shelves.rotation.y = Math.PI / 2;
    s.add(shelves);
    this.colliders.push(box(-9.2 + T / 2 + 0.2, -1.3, 0.4, 1.4));
    this.look(shelves, 'The bookshelves', 'Elvish grammars, a history of the Shire in six volumes, maps that do not agree with each other, and three copies of a book about dwarves that Bilbo keeps meaning to return.', undefined, undefined, 3);
    const stack = bookStackDetailed(5);
    stack.position.set(cx + 2.0, 0, -2.0);
    s.add(stack);
    this.desk(cx, -1.15);
  }

  /** The desk under the parlour window, piled with papers, as the film has it. */
  private desk(dx: number, dz: number): void {
    const s = this.scene;
    const desk = writingDesk(this.oak);
    desk.position.set(dx, 0, dz);
    desk.rotation.y = Math.PI;
    s.add(desk);
    s.add(contactShadow(1.5, 0.8, dx, dz, 0.45));
    this.colliders.push(box(dx, dz, 1.6, 0.9));
    const chair = chairWithHeart(this.oak);
    chair.position.set(dx, 0, dz - 0.85);
    s.add(chair);
    this.colliders.push(post(dx, dz - 0.85, 0.26));
    s.add(contactShadow(0.5, 0.5, dx, dz - 0.85, 0.3));
    this.look(chair, 'Bilbo’s chair', 'Worn to the shape of one particular hobbit. The papers on the desk are not private, exactly; he left them face up.', 'sit down', () => this.hooks.sit(), 2.4);
    const top = 0.765;
    const book = redBook();
    book.position.set(dx - 0.05, top, dz - 0.02);
    book.rotation.y = 0.06;
    s.add(book);
    this.look(book, 'The red book', 'Thick, bound in red leather, most of its pages still empty. The title has been crossed out and rewritten at least five times. Sit down to read what he has so far.', 'sit down', () => this.hooks.sit(), 2.4);
    const sheet = (x: number, z: number, ry: number, lines: number, title = '', lift = 0) => {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.28), mat('#ffffff', { map: parchment(lines, title), roughness: 0.95, side: THREE.DoubleSide }));
      p.rotation.set(-Math.PI / 2, 0, ry);
      p.position.set(x, top + 0.002 + lift, z);
      s.add(p);
      return p;
    };
    sheet(dx + 0.45, dz + 0.05, 0.3, 10);
    sheet(dx + 0.5, dz - 0.08, -0.2, 8, '', 0.002);
    sheet(dx - 0.52, dz - 0.1, 0.5, 11, 'Concerning Hobbits', 0.001);
    sheet(dx - 0.3, dz + 0.22, -0.7, 9, '', 0.003);
    const mapMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.32), mat('#ffffff', { map: mountainMap(), roughness: 0.95, side: THREE.DoubleSide }));
    mapMesh.rotation.set(-Math.PI / 2, 0, -0.35);
    mapMesh.position.set(dx + 0.42, top + 0.006, dz - 0.16);
    s.add(mapMesh);
    const roll = cylMesh(0.02, 0.02, 0.24, mat('#d9c8a0', { roughness: 0.9 }), dx + 0.5, top + 0.02, dz - 0.3, 10);
    roll.rotation.z = Math.PI / 2;
    roll.rotation.y = -0.35;
    s.add(roll);
    this.look(mapMesh, 'A map', 'A lonely mountain with a dragon drawn over it in red, and a hand pointing at a door that is not there. Held up to the moon, there might be more to read.', undefined, undefined, 2.2);
    s.add(cylMesh(0.03, 0.035, 0.05, new THREE.MeshStandardMaterial({ color: '#1a1a2a', roughness: 0.3 }), dx + 0.2, top + 0.025, dz - 0.25, 12));
    const quill = new THREE.Group();
    quill.add(cylMesh(0.002, 0.004, 0.22, mat('#f0e8d8'), 0, 0.11, 0, 6));
    const feather = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.14), mat('#f0e8d8', { side: THREE.DoubleSide }));
    feather.position.set(0.012, 0.17, 0);
    quill.add(feather);
    quill.position.set(dx + 0.2, top + 0.04, dz - 0.25);
    quill.rotation.set(0.5, 0, 0.6);
    s.add(quill);
    const deskCandle = candlestick();
    deskCandle.position.set(dx - 0.6, top, dz - 0.22);
    s.add(deskCandle);
    this.flames.push(deskCandle.getObjectByName('flame')!);
    const deskLight = new THREE.PointLight('#ffc070', 1.8, 4, 2);
    deskLight.position.set(dx - 0.6, top + 0.35, dz - 0.22);
    s.add(deskLight);
    const specs = new THREE.Group();
    [-0.025, 0.025].forEach((x) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.0025, 6, 20), BRASS);
      ring.position.x = x;
      ring.rotation.x = Math.PI / 2;
      specs.add(ring);
    });
    specs.add(boxMesh(0.012, 0.002, 0.002, BRASS, 0, 0, 0));
    specs.position.set(dx - 0.3, top + 0.004, dz + 0.2);
    specs.rotation.y = 0.4;
    s.add(specs);
    const pipeM = pipe();
    pipeM.position.set(dx + 0.1, top + 0.01, dz + 0.25);
    pipeM.rotation.y = 0.25;
    s.add(pipeM);
    this.look(pipeM, 'A clay pipe', 'Long-stemmed, and a pouch of Old Toby beside it, the finest pipe-weed in the Southfarthing. The smoke rings go out of the window on a good evening.', undefined, undefined, 2);
    const mug = turned([[0.035, 0], [0.04, 0.03], [0.038, 0.09]], mat('#5a6a4a', { roughness: 0.6 }), 14);
    mug.position.set(dx - 0.35, top, dz - 0.26);
    s.add(mug);
    const mugHandle = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.006, 6, 12, Math.PI), mat('#5a6a4a', { roughness: 0.6 }));
    mugHandle.position.set(dx - 0.31, top + 0.045, dz - 0.26);
    mugHandle.rotation.z = -Math.PI / 2;
    s.add(mugHandle);
    const contract = cylMesh(0.02, 0.02, 0.3, mat('#e3d2a8', { roughness: 0.9 }), dx + 0.76, 0.6, dz + 0.3, 10);
    contract.rotation.z = Math.PI / 2;
    contract.rotation.y = 0.3;
    s.add(contract);
    this.look(contract, 'A contract', 'Terms of engagement for one burglar: cash on delivery, up to but not exceeding one fourteenth of total profits, funeral expenses to be borne by the company if occasion arises and the matter is not otherwise arranged for.', undefined, undefined, 2.2);
  }

  private kitchen(): void {
    const s = this.scene;
    const cx = -11.9;
    const range = new THREE.Group();
    // the brick body, with the firebox cut right through it so the fire is seen: a dark back,
    // an iron frame round the mouth and two bars across it
    const body = new THREE.Shape();
    body.moveTo(-1, 0); body.lineTo(1, 0); body.lineTo(1, 1); body.lineTo(-1, 1); body.closePath();
    const mouth = new THREE.Path();
    mouth.moveTo(-0.7, 0.22); mouth.lineTo(-0.1, 0.22); mouth.lineTo(-0.1, 0.57); mouth.lineTo(-0.7, 0.57); mouth.closePath();
    body.holes.push(mouth);
    const bodyGeo = new THREE.ExtrudeGeometry(body, { depth: 0.7, bevelEnabled: false });
    bodyGeo.translate(0, 0, -0.35);
    const bodyMesh = new THREE.Mesh(bodyGeo, repeated(this.brickMat, 0.5, 0.5));
    bodyMesh.castShadow = bodyMesh.receiveShadow = true;
    range.add(bodyMesh);
    const soot = mat('#15100c', { roughness: 1 });
    range.add(slab(0.6, 0.35, 0.04, soot, -0.4, 0.395, 0.03));
    range.add(boxMesh(0.68, 0.03, 0.03, IRON, -0.4, 0.585, 0.36), boxMesh(0.68, 0.03, 0.03, IRON, -0.4, 0.205, 0.36), boxMesh(0.03, 0.41, 0.03, IRON, -0.715, 0.395, 0.36), boxMesh(0.03, 0.41, 0.03, IRON, -0.085, 0.395, 0.36));
    [0.3, 0.4].forEach((y) => range.add(cylMesh(0.008, 0.008, 0.6, IRON, -0.4, y, 0.34, 6).rotateZ(Math.PI / 2)));
    range.add(slab(2.1, 0.06, 0.8, mat('#4a4a4a', { roughness: 0.8 }), 0, 1.03, 0));
    range.add(boxMesh(0.5, 0.4, 0.04, IRON, 0.5, 0.5, 0.37), sphereMesh(0.02, BRASS, 0.7, 0.5, 0.4, 8));
    // a plastered hood over the range, a heavy beam along its front edge, and copper pans hung under it
    const hoodMat = M.limePlaster('#ead9b8');
    range.add(slab(2.2, 0.8, 0.7, hoodMat, 0, 1.98, -0.05));
    range.add(slab(2.3, 0.16, 0.18, M.darkOak(), 0, 1.5, 0.32));
    [-0.7, -0.25, 0.3, 0.75].forEach((x, i) => {
      const pan = copperPan(i % 2 ? 0.09 : 0.11);
      pan.position.set(x, 1.42, 0.3);
      pan.rotation.y = (i % 2 ? 0.3 : -0.2);
      range.add(pan);
    });
    for (let i = 0; i < 4; i++) {
      if (i === 1) continue;
      const pot = turned([[0.05 + i * 0.01, 0], [0.08 + i * 0.01, 0.05], [0.07 + i * 0.01, 0.12]], i % 2 ? IRON : mat('#b87333', { roughness: 0.5, metalness: 0.4 }), 12);
      pot.position.set(-0.8 + i * 0.5, 1.06, 0.1);
      range.add(pot);
    }
    const kt = kettle();
    kt.position.set(-0.3, 1.06, 0.14);
    kt.rotation.y = 0.6;
    range.add(kt);
    // the range stands against the inner wall, west of the way through to the atrium
    range.position.set(-13.5, 0, -4.8 + T / 2 + 0.35);
    s.add(range);
    // the fire sits in the firebox, its light at the mouth
    this.rangeFire.group.position.set(-13.9, 0.23, -4.8 + T / 2 + 0.35 + 0.17);
    this.rangeFire.group.scale.set(0.6, 0.7, 0.6);
    s.add(this.rangeFire.group);
    this.colliders.push(box(-13.5, -4.45, 2.1, 0.8));
    this.look(range, 'The kitchen range', 'A fire under the hob, an oven for the seed cakes, and four pots on the go. The kettle is never off it, which is the first rule of a hobbit kitchen.', undefined, undefined, 3.5);
    const work = new THREE.Group();
    work.add(boxMesh(1.6, 0.06, 0.8, this.oak, 0, 0.82, 0));
    [[-0.7, -0.3], [0.7, -0.3], [-0.7, 0.3], [0.7, 0.3]].forEach(([x, z]) => { const l = turnedLeg(0.8, 0.03, this.oak); l.position.set(x, 0, z); work.add(l); });
    work.add(boxMesh(1.4, 0.05, 0.6, this.oak, 0, 0.25, 0));
    work.add(cylMesh(0.15, 0.17, 0.04, mat('#d8c8a0', { roughness: 1 }), -0.4, 0.87, 0, 16));
    [0, 1, 2, 3].forEach((i) => { const p = sphereMesh(0.045, mat(i % 2 ? '#8a6a48' : '#9a7a54', { roughness: 1 }), -0.4 + Math.cos(i * 1.6) * 0.08, 0.9, Math.sin(i * 1.6) * 0.08, 10); p.scale.set(1.2, 0.8, 0.95); p.rotation.y = i; work.add(p); });
    work.add(boxMesh(0.18, 0.004, 0.03, IRON, -0.05, 0.86, -0.3), boxMesh(0.08, 0.02, 0.025, DARK_WOOD, 0.08, 0.86, -0.3));
    // tea for whoever has knocked: the tray by the cabbage
    const tray = teaTray();
    tray.position.set(0.05, 0.85, 0.2);
    tray.rotation.y = -0.2;
    work.add(tray);
    work.add(sphereMesh(0.13, mat('#9bc47a', { roughness: 1 }), 0.5, 0.95, -0.15, 12));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const l = sphereMesh(0.11, mat('#6fa052', { roughness: 1 }), 0.5 + Math.cos(a) * 0.12, 0.9, -0.15 + Math.sin(a) * 0.12, 8);
      l.scale.set(1, 0.4, 0.7);
      work.add(l);
    }
    work.position.set(cx, 0, -2.6);
    shadowed(work);
    s.add(work);
    s.add(contactShadow(1.6, 0.8, cx, -2.6, 0.4));
    this.colliders.push(box(cx, -2.6, 1.7, 0.9));
    this.look(work, 'The kitchen table', 'Potatoes, a cabbage, the good knife, and a tray of tea for the visitor at the door, who was not expected and did not say no.', undefined, undefined, 3);
    // a beam over the table hung with herbs, onions and a pan or two
    const beam = boxMesh(3.0, 0.1, 0.1, DARK_WOOD, cx, 1.7, -2.6);
    s.add(beam);
    const hangers: ((i: number) => THREE.Object3D)[] = [
      () => herbBunch('#6f8a4a'), () => onionString(5), (i) => copperPan(i % 4 ? 0.08 : 0.1), () => herbBunch('#8a9a5a'), () => onionString(4), () => herbBunch('#5f7a3a'),
    ];
    for (let i = 0; i < 6; i++) {
      const x = cx - 1.25 + i * 0.5;
      const h = hangers[i](i);
      h.position.set(x, 1.65, -2.6);
      h.rotation.y = i * 0.7;
      s.add(h);
    }
    // shelves on the west wall beside the way through to the dining room: crocks, bottles, a jar of
    // plums, the tea tin, a few of each, big enough to read from the door
    const shelfX = -14.6 + T / 2 + 0.16;
    const shelfThings: ((y: number, z: number) => THREE.Object3D)[][] = [
      [() => crock(0.24, 0.09), () => bottle(0.26), () => clothJar(0.16)],
      [() => tin(0.14), () => crock(0.16, 0.07), () => bottle(0.22)],
      [() => clothJar(0.14), () => crock(0.2, 0.08), () => tin(0.12)],
    ];
    [0.55, 1.0, 1.4].forEach((y, row) => {
      s.add(boxMesh(0.3, 0.03, 1.4, this.oak, shelfX, y, -3.9));
      [-4.4, -3.95, -3.45].forEach((z, i) => {
        const thing = shelfThings[row][i](y, z);
        thing.position.set(shelfX + (i % 2) * 0.03, y + 0.015, z + (i === 1 ? 0.05 : 0));
        s.add(thing);
      });
    });
    this.colliders.push(box(shelfX, -3.9, 0.35, 1.5));
    const sink = new THREE.Group();
    sink.add(boxMesh(1.0, 0.8, 0.5, this.oak, 0, 0.4, 0));
    const basin = turned([[0.2, 0], [0.3, 0.02], [0.32, 0.18]], mat('#e8e2d0', { roughness: 0.4 }), 18);
    basin.position.set(0, 0.8, 0);
    sink.add(basin);
    const pail = turned([[0.1, 0], [0.13, 0.25]], IRON, 12);
    pail.position.set(0.65, 0, 0);
    sink.add(pail);
    sink.position.set(cx, 0, -0.4 - T / 2 - 0.28);
    s.add(sink);
    this.colliders.push(box(cx, -0.85, 1.1, 0.55));
    this.fill('#ffc070', 3, 7, cx, 1.6, -2.2);
    // a sconce by the way through to the atrium, and plates and a picture on the wall over the sink
    const sc = sconce();
    sc.position.set(-10.2, 1.45, -4.8 + T / 2 + 0.02);
    s.add(sc);
    this.flames.push(sc.getObjectByName('flame')!);
    [[-10.4, 1.3, '#3f7a2a'], [-13.3, 1.25, '#2f5aa0'], [-13.75, 1.45, '#8a2a22']].forEach(([x, y, rim]) => {
      const pl = wallPlate(0.1, rim as string);
      pl.position.set(x as number, y as number, -0.4 - T / 2 - 0.02);
      pl.rotation.y = Math.PI;
      s.add(pl);
    });
    const onions = onionString(6);
    onions.position.set(-9.6, 1.6, -0.4 - T / 2 - 0.12);
    s.add(onions);
  }

  private dining(): void {
    const s = this.scene;
    const cx = -17.3, cz = -2.6;
    const table = longTable(this.oak, 3.2);
    table.position.set(cx, 0, cz);
    s.add(table);
    s.add(contactShadow(3.2, 1.0, cx, cz, 0.4));
    this.colliders.push(box(cx, cz, 3.3, 0.95), box(cx, cz - 0.68, 2.8, 0.32), box(cx, cz + 0.68, 2.8, 0.32));
    [-1, 1].forEach((e) => {
      const ch = chairWithHeart(this.oak);
      ch.position.set(cx + e * 1.95, 0, cz);
      ch.rotation.y = e > 0 ? -Math.PI / 2 : Math.PI / 2;
      s.add(ch);
      this.colliders.push(post(cx + e * 1.95, cz, 0.26));
    });
    // supper is over: the plates washed and stacked at the west end, the mugs gathered, one of
    // them on its side, and the crumbs not yet swept
    const top = 0.77;
    const cleared = new THREE.Group();
    const stackA = plateStack(7, '#2f5aa0');
    stackA.position.set(cx - 1.25, top, cz - 0.2);
    const stackB = plateStack(4, '#8a2a22');
    stackB.position.set(cx - 1.25, top, cz + 0.15);
    stackB.rotation.y = 0.5;
    cleared.add(stackA, stackB);
    this.look(stackA, 'The washing-up', 'Done, every plate of it, by thirteen dwarves throwing them from hand to hand across the kitchen while they sang. Not one was so much as chipped, which annoyed him more than a breakage would have.', undefined, undefined, 2.8);
    const mugM = (i: number) => mat(i % 2 ? '#5a6a4a' : '#8a6a3a', { roughness: 0.6 });
    [[-0.85, 0.3], [-0.7, 0.42], [-0.95, 0.5], [1.3, -0.35]].forEach(([dx, dz], i) => {
      const mug = turned([[0.03, 0], [0.034, 0.03], [0.032, 0.08]], mugM(i), 12);
      mug.position.set(cx + dx, top, cz + dz);
      cleared.add(mug);
    });
    const tipped = turned([[0.03, 0], [0.034, 0.03], [0.032, 0.08]], mugM(1), 12);
    tipped.position.set(cx + 0.95, top + 0.032, cz + 0.3);
    tipped.rotation.set(0, 0.3, Math.PI / 2 - 0.1);
    cleared.add(tipped);
    const crumb = mat('#b27a3a', { roughness: 1 });
    [[0.2, 0.3], [0.32, 0.36], [0.5, -0.3], [-0.2, -0.35], [0.9, 0.42], [-0.4, 0.33], [0.05, -0.28]].forEach(([dx, dz]) => cleared.add(cylMesh(0.01, 0.012, 0.005, crumb, cx + dx, top + 0.003, cz + dz, 6)));
    shadowed(cleared);
    s.add(mergeByMaterial(cleared));
    // the map of the mountain spread flat in the middle of the board, a candle on one corner and a
    // mug holding down the other, the way it was read that night
    const map = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.65), mat('#ffffff', { map: mountainMap(), roughness: 0.95, side: THREE.DoubleSide }));
    map.rotation.set(-Math.PI / 2, 0, Math.PI / 2 + 0.12);
    map.position.set(cx + 0.3, top + 0.004, cz);
    map.receiveShadow = true;
    s.add(map);
    this.look(map, 'The map of the Mountain', 'A mountain with a dragon drawn over it in red, runes along the top, and a hand in the margin pointing at nothing. It was laid out on this table by a dwarf who meant business, and it has been left here since, because nobody wanted to be the one to fold it.', undefined, undefined, 2.6);
    const holdMug = turned([[0.03, 0], [0.034, 0.03], [0.032, 0.08]], mugM(0), 12);
    holdMug.position.set(cx + 0.6, top + 0.005, cz + 0.2);
    s.add(holdMug);
    [-1.5, 0.02].forEach((dx, i) => {
      const c = candlestick();
      c.position.set(cx + dx, top + (i ? 0.005 : 0), cz + (i ? -0.26 : 0.35));
      s.add(c);
      this.flames.push(c.getObjectByName('flame')!);
    });
    this.fill('#ffc070', 2.8, 7, cx, 1.3, cz);
    const loaf = sphereMesh(0.11, mat('#b27a3a', { roughness: 1 }), cx - 0.55, 0.83, cz + 0.35, 12);
    loaf.scale.set(1.4, 0.6, 0.8);
    s.add(loaf);
    const heel = cheeseWheel(0.09, 0.07);
    heel.position.set(cx - 0.3, top, cz - 0.38);
    heel.rotation.y = 2.4;
    s.add(heel);
    const jug = turned([[0.04, 0], [0.07, 0.04], [0.075, 0.14], [0.05, 0.2], [0.055, 0.22]], mat('#4a6a8a', { roughness: 0.5 }), 14);
    jug.position.set(cx + 1.25, top, cz + 0.1);
    s.add(jug);
    this.look(table, 'The dining table', 'Cleared, which it was not an hour ago. Thirteen dwarves sat at it, and the fourteenth stood on it to make a point, and the pantry was never the same.', undefined, undefined, 3.5);
    const dr = dresser(this.oak);
    dr.position.set(cx, 0, -4.8 + T / 2 + 0.26);
    s.add(dr);
    s.add(contactShadow(1.6, 0.5, cx, -4.5, 0.4));
    this.colliders.push(box(cx, -4.55, 1.65, 0.6));
    // plates hung in a row over the dresser, a picture of the lane on the west wall, a sconce by the arch
    [[-19.45, 1.4], [-18.95, 1.3], [-16.15, 1.35]].forEach(([x, y], i) => {
      const pl = wallPlate(i % 2 ? 0.1 : 0.085, ['#2f5aa0', '#8a2a22', '#3f7a2a'][i]);
      pl.position.set(x, y, -4.8 + T / 2 + 0.02);
      s.add(pl);
    });
    const lane = framedPicture(0.44, 0.34, 'lane');
    lane.position.set(-20 + T / 2 + 0.02, 1.5, -1.3);
    lane.rotation.y = Math.PI / 2;
    s.add(lane);
    const scD = sconce();
    scD.position.set(-15.4, 1.45, -4.8 + T / 2 + 0.02);
    s.add(scD);
    this.flames.push(scD.getObjectByName('flame')!);
    this.look(dr, 'The dresser', 'The good plates, the better plates, and the plates for dwarves. One row short since a certain evening, and nobody will say which.', undefined, undefined, 3);
    const rugMesh = new THREE.Mesh(new THREE.CircleGeometry(1.4, 40), new THREE.MeshStandardMaterial({ map: braidedRug(['#2f5a3a', '#e4d6b4', '#8a2a22', '#3a5a3a']), roughness: 1, transparent: true }));
    rugMesh.rotation.x = -Math.PI / 2;
    rugMesh.position.set(cx, 0.012, cz);
    rugMesh.receiveShadow = true;
    s.add(rugMesh);
    const side = boxMesh(1.3, 0.8, 0.45, this.oak, cx, 0.4, -0.4 - T / 2 - 0.26);
    s.add(side);
    this.colliders.push(box(cx, -0.85, 1.4, 0.5));
    [0, 1, 2].forEach((i) => {
      const cake = cylMesh(0.08, 0.085, 0.05, mat(['#c9933f', '#b27a3a', '#d8a85a'][i], { roughness: 0.9 }), cx - 0.4 + i * 0.4, 0.83, -0.85, 16);
      s.add(cake);
      if (i === 1) s.add(sphereMesh(0.03, mat('#c23a3a'), cx, 0.88, -0.85, 8));
    });
    this.look(side, 'The sideboard', 'Seed cake, a plum cake and an apple tart, under cloths that are not fooling anybody.', undefined, undefined, 2.6);
  }

  /** Bilbo's study: books on two walls, the map table, the chest with the sword, an armchair with a candle. */
  private study(): void {
    const s = this.scene;
    const cx = -22.5;
    const shelvesA = bookcase(this.oak, 2.2, 4, 1.65);
    shelvesA.position.set(cx + 1.2, 0, -4.8 + T / 2 + 0.2);
    s.add(shelvesA);
    this.colliders.push(box(cx + 1.2, -4.55, 2.3, 0.4));
    const shelvesB = bookcase(this.oak, 1.8, 4, 1.65);
    shelvesB.position.set(-20 - T / 2 - 0.2, 0, -3.5);
    shelvesB.rotation.y = -Math.PI / 2;
    s.add(shelvesB);
    this.colliders.push(box(-20 - T / 2 - 0.2, -3.5, 0.4, 1.9));
    this.look(shelvesA, 'The study shelves', 'Every book in the Westfarthing with a map in it, and a great many without. The Elvish ones are on the top shelf, where the Sackville-Bagginses cannot reach.', undefined, undefined, 3);
    this.look(shelvesB, 'More books', 'Histories of the Shire, almanacs of the weather, a treatise on pipe-weed, and the family tree of the Tooks, which takes up two volumes and is not finished.', undefined, undefined, 3);
    const mapTable = new THREE.Group();
    mapTable.add(boxMesh(1.4, 0.05, 0.9, this.oak, 0, 0.8, 0));
    [[-0.6, -0.35], [0.6, -0.35], [-0.6, 0.35], [0.6, 0.35]].forEach(([x, z]) => { const l = turnedLeg(0.78, 0.03, this.oak); l.position.set(x, 0, z); mapTable.add(l); });
    mapTable.add(boxMesh(1.2, 0.04, 0.7, this.oak, 0, 0.3, 0));
    const bigMap = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.75), mat('#ffffff', { map: shireMap(), roughness: 0.95 }));
    bigMap.rotation.x = -Math.PI / 2;
    bigMap.position.y = 0.828;
    mapTable.add(bigMap);
    const glassRing = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 8, 24), BRASS);
    glassRing.rotation.x = Math.PI / 2;
    glassRing.position.set(0.3, 0.84, 0.15);
    mapTable.add(glassRing, cylMesh(0.008, 0.01, 0.12, DARK_WOOD, 0.4, 0.84, 0.15, 8).rotateZ(Math.PI / 2));
    mapTable.add(cylMesh(0.05, 0.05, 0.02, BRASS, -0.4, 0.84, -0.2, 16), boxMesh(0.003, 0.004, 0.06, IRON, -0.4, 0.855, -0.2));
    mapTable.position.set(cx - 0.4, 0, -2.4);
    mapTable.rotation.y = 0.15;
    shadowed(mapTable);
    s.add(mapTable);
    s.add(contactShadow(1.4, 0.9, cx - 0.4, -2.4, 0.4));
    this.colliders.push(box(cx - 0.4, -2.4, 1.5, 1.0));
    this.look(mapTable, 'The map table', 'The Shire, the Wild, and the Lonely Mountain, under a glass. Bilbo has drawn the road he took in red, and the road home in a different red.', undefined, undefined, 3);
    const c = candlestick();
    c.position.set(cx - 0.9, 0.825, -2.1);
    s.add(c);
    this.flames.push(c.getObjectByName('flame')!);
    this.fill('#ffc070', 2.6, 7, cx, 1.5, -2.5);
    // a tapestry of the Party Tree over the chest, and a sconce by the door to the bedroom
    const tap = tapestry(0.5, 0.62);
    tap.position.set(-25 + T / 2 + 0.03, 1.58, -2.2);
    tap.rotation.y = Math.PI / 2;
    s.add(tap);
    this.look(tap, 'A tapestry', 'The Party Tree in wool, with every bird in the Shire in it and one that is not. A gift from the Brandybucks, who had it made the year he came back.', undefined, undefined, 2.6);
    const scS = sconce();
    scS.position.set(-20 - T / 2 - 0.02, 1.45, -1.2);
    scS.rotation.y = -Math.PI / 2;
    s.add(scS);
    this.flames.push(scS.getObjectByName('flame')!);
    const chair = armchair('#4a3a5a');
    chair.position.set(cx + 1.5, 0, -1.4);
    chair.rotation.y = Math.PI * 0.75;
    s.add(chair);
    s.add(contactShadow(0.9, 0.9, cx + 1.5, -1.4));
    this.colliders.push(box(cx + 1.5, -1.4, 0.85, 0.85));
    const chest = new THREE.Group();
    chest.add(boxMesh(0.7, 0.4, 0.42, DARK_WOOD, 0, 0.2, 0));
    // the lid, hinged at the back and propped open a hand's width on the sword, whose hilt
    // stands out of the gap
    const hinge = new THREE.Group();
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.7, 16, 1, false, 0, Math.PI), DARK_WOOD);
    lid.rotation.z = Math.PI / 2;
    lid.position.z = 0.21;
    hinge.add(lid);
    [-0.25, 0.25].forEach((x) => hinge.add(boxMesh(0.05, 0.03, 0.44, IRON, x, 0.01, 0.21)));
    hinge.position.set(0, 0.4, -0.21);
    hinge.rotation.x = -0.42;
    chest.add(hinge);
    [-0.25, 0.25].forEach((x) => chest.add(boxMesh(0.05, 0.4, 0.44, IRON, x, 0.2, 0)));
    chest.add(boxMesh(0.08, 0.1, 0.02, BRASS, 0, 0.36, 0.22));
    const sword = new THREE.Group();
    sword.add(boxMesh(0.03, 0.006, 0.22, mat('#d8dde2', { roughness: 0.35, metalness: 0.3 }), 0, 0, -0.1));
    sword.add(boxMesh(0.16, 0.025, 0.03, BRASS, 0, 0, 0.02));
    sword.add(cylMesh(0.014, 0.016, 0.12, mat('#2a1e16', { roughness: 0.9 }), 0, 0, 0.095, 10).rotateX(Math.PI / 2));
    sword.add(sphereMesh(0.022, BRASS, 0, 0, 0.165, 10));
    sword.position.set(0.1, 0.43, 0.2);
    sword.rotation.set(0.5, 0.15, 0);
    chest.add(sword);
    this.look(sword, 'A small sword', 'Elvish work, found in a troll-hoard and worn once in anger. It glows at the edges when there are goblins about, which in the Shire is never, so far.', undefined, undefined, 2.4);
    chest.position.set(-25 + T / 2 + 0.45, 0, -4.0);
    chest.rotation.y = 0.3;
    shadowed(chest);
    s.add(chest);
    this.colliders.push(box(-25 + T / 2 + 0.45, -4.0, 0.85, 0.6));
    // the shirt of silver rings, folded on a travelling blanket beside the chest
    const blanket = boxMesh(0.5, 0.012, 0.42, M.cloth('#4a3a2e'), -25 + T / 2 + 1.05, 0.006, -4.1);
    blanket.rotation.y = 0.2;
    s.add(blanket);
    const shirt = boxMesh(0.3, 0.05, 0.24, mat('#c8d0d8', { roughness: 0.45, metalness: 0.3 }), -25 + T / 2 + 1.05, 0.037, -4.1);
    shirt.rotation.y = 0.35;
    s.add(shirt, boxMesh(0.26, 0.02, 0.1, mat('#c8d0d8', { roughness: 0.45, metalness: 0.3 }), -25 + T / 2 + 1.03, 0.07, -4.14).rotateY(0.35));
    s.add(contactShadow(0.6, 0.5, -25 + T / 2 + 1.05, -4.1, 0.3));
    this.look(shirt, 'A shirt of silver rings', 'Light as linen and folded as small. A dwarf gave it to him for a parting gift, and the dwarf, as it turned out, had been more generous than he knew.', undefined, undefined, 2.4);
    this.look(chest, 'An old chest', 'Opened this morning for the first time in years, and the travelling blanket taken out and laid on the floor. He is not sure he should still have either of the things that were under it.', undefined, undefined, 3);
    const stack = bookStackDetailed(4);
    stack.position.set(cx + 1.0, 0, -2.9);
    s.add(stack);
    const rack = new THREE.Group();
    rack.add(boxMesh(0.4, 0.06, 0.08, this.oak, 0, 0, 0));
    for (let i = 0; i < 4; i++) {
      const p = pipe();
      p.position.set(-0.15 + i * 0.1, 0.04, 0);
      p.rotation.z = Math.PI / 2 - 0.3;
      rack.add(p);
    }
    rack.position.set(cx + 1.6, 1.0, -0.4 - T / 2 - 0.08);
    s.add(rack);
    this.look(rack, 'The pipe rack', 'Four pipes, one of them a dwarf’s, one of them a wizard’s, and one that is never spoken of.', undefined, undefined, 2.5);
  }

  /** Bilbo's bedroom at the west end, with the back door shut in its far wall. */
  private bedroom(): void {
    const s = this.scene;
    const cx = -27.7;
    const g = bed(this.oak);
    // the bed stands along the inner wall, its head to the west
    g.position.set(cx, 0, -3.9);
    g.rotation.y = Math.PI / 2;
    shadowed(g);
    s.add(g);
    s.add(contactShadow(1.9, 1.3, cx, -3.9, 0.4));
    this.colliders.push(box(cx, -3.9, 2.0, 1.4));
    this.look(g, 'Bilbo’s bed', 'A good bed, with the quilt his mother made and three pillows, because one is for reading. The slippers are where he can find them in the dark.', undefined, undefined, 3);
    const nightstand = new THREE.Group();
    nightstand.add(boxMesh(0.4, 0.5, 0.4, this.oak, 0, 0.25, 0), boxMesh(0.44, 0.03, 0.44, DARK_WOOD, 0, 0.515, 0), sphereMesh(0.012, BRASS, 0, 0.3, 0.21, 8));
    const c = candlestick();
    c.position.set(0.08, 0.53, 0.05);
    nightstand.add(c);
    this.flames.push(c.getObjectByName('flame')!);
    const nb = bookStackDetailed(2);
    nb.position.set(-0.1, 0.53, -0.05);
    nightstand.add(nb);
    nightstand.position.set(cx - 1.3, 0, -3.0);
    s.add(nightstand);
    this.colliders.push(box(cx - 1.3, -3.0, 0.45, 0.45));
    this.fill('#ffc070', 2.2, 6, cx - 1.2, 1.0, -3.0);
    [-0.1, 0.12].forEach((dz) => { const slipper = boxMesh(0.22, 0.05, 0.1, M.cloth('#7a2e22'), cx - 0.3, 0.025, -3.05 + dz); s.add(slipper); });
    const chestB = boxMesh(1.0, 0.45, 0.45, DARK_WOOD, cx + 1.5, 0.225, -3.9);
    s.add(chestB, boxMesh(0.08, 0.1, 0.02, BRASS, cx + 1.5, 0.4, -3.67));
    this.colliders.push(box(cx + 1.5, -3.9, 1.05, 0.5));
    const rugB = new THREE.Mesh(new THREE.CircleGeometry(0.8, 32), new THREE.MeshStandardMaterial({ map: braidedRug(['#5a4a7a', '#e4d6b4', '#3a3a5a', '#8a7a9a']), roughness: 1, transparent: true }));
    rugB.rotation.x = -Math.PI / 2;
    rugB.position.set(cx, 0.012, -2.2);
    s.add(rugB);
    const mirror = wallMirror(0.25);
    mirror.position.set(-25 - T / 2 - 0.04, 1.3, -1.8);
    mirror.rotation.y = -Math.PI / 2;
    s.add(mirror);
    // a small picture of a tree over the bed, and a sconce by the glass
    const treePic = framedPicture(0.36, 0.28, 'tree');
    treePic.position.set(cx, 1.6, -4.8 + T / 2 + 0.02);
    s.add(treePic);
    const scB = sconce();
    scB.position.set(-25 - T / 2 - 0.02, 1.45, -3.2);
    scB.rotation.y = -Math.PI / 2;
    s.add(scB);
    this.flames.push(scB.getObjectByName('flame')!);
    this.look(mirror, 'A looking-glass', 'Round, like everything here. A hobbit looks into it in the morning and sees mostly breakfast.', undefined, undefined, 2.5);
    const wash = new THREE.Group();
    wash.add(boxMesh(0.6, 0.8, 0.4, this.oak, 0, 0.4, 0));
    const basin = turned([[0.1, 0], [0.19, 0.03], [0.2, 0.1]], mat('#e8e2d0', { roughness: 0.4 }), 16);
    basin.position.set(0, 0.8, 0);
    wash.add(basin);
    const jug = turned([[0.05, 0], [0.08, 0.05], [0.07, 0.18], [0.06, 0.22]], mat('#e8e2d0', { roughness: 0.4 }), 14);
    jug.position.set(0, 0.82, 0);
    wash.add(jug);
    wash.position.set(-25 - T / 2 - 0.4, 0, -1.0);
    s.add(wash);
    this.colliders.push(box(-25 - T / 2 - 0.4, -1.0, 0.65, 0.45));
  }

  /** The east hall, from the parlour back to the atrium: a runner, sconces, a bench, the staff in the corner. */
  private easthall(): void {
    const s = this.scene;
    const runner = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 5.6), new THREE.MeshStandardMaterial({ map: runnerRug(), roughness: 1 }));
    runner.rotation.x = -Math.PI / 2;
    runner.rotation.z = Math.PI / 2;
    runner.position.set(-5.9, 0.012, -5.8);
    runner.receiveShadow = true;
    s.add(runner);
    [-4.0, -7.8].forEach((x) => {
      const sc = sconce();
      sc.position.set(x, 1.4, -6.8 + T / 2 + 0.02);
      s.add(sc);
      this.flames.push(sc.getObjectByName('flame')!);
      const light = new THREE.PointLight('#ffb860', 0.8, 5, 2);
      light.position.set(x, 1.5, -6.2);
      s.add(light);
    });
    // a pair of small pictures along the hall
    [[-5.0, 'tree'], [-6.8, 'lane']].forEach(([x, kind]) => {
      const pic = framedPicture(0.34, 0.26, kind as 'tree' | 'lane');
      pic.position.set(x as number, 1.45, -6.8 + T / 2 + 0.02);
      s.add(pic);
    });
    const bench = new THREE.Group();
    bench.add(boxMesh(1.2, 0.05, 0.36, this.oak, 0, 0.42, 0));
    [-0.5, 0.5].forEach((x) => bench.add(boxMesh(0.06, 0.4, 0.32, this.oak, x, 0.2, 0)));
    bench.position.set(-5.9, 0, -6.8 + T / 2 + 0.22);
    s.add(bench);
    this.colliders.push(box(-5.9, -6.4, 1.25, 0.4));
    const staff = cylMesh(0.02, 0.028, 1.9, mat('#6a5a4a', { roughness: 1 }), -3.1, 0.95, -6.5, 8);
    staff.rotation.z = 0.08;
    s.add(staff);
    this.look(staff, 'A staff', 'Gnarled, taller than the hall is high, and left leaning in the corner by someone who said he would not be staying. He stayed to supper.', undefined, undefined, 2.5);
  }

  /** The atrium: the hub of the hole, where thirteen dwarves hung their hoods. */
  private atrium(): void {
    const s = this.scene;
    const cx = -13.1, cz = -7.1;
    const chandelier = ironChandelier(10);
    chandelier.position.set(cx, 2.0, cz);
    s.add(chandelier);
    chandelier.traverse((o) => { if (o.name === 'flame') this.flames.push(o); });
    this.fill('#ffc070', 4.5, 10, cx, 2.1, cz);
    const rugMesh = new THREE.Mesh(new THREE.CircleGeometry(1.8, 48), new THREE.MeshStandardMaterial({ map: braidedRug(['#7a2e22', '#e4d6b4', '#2f5a3a', '#b8864a']), roughness: 1, transparent: true }));
    rugMesh.rotation.x = -Math.PI / 2;
    rugMesh.position.set(cx, 0.012, cz);
    rugMesh.receiveShadow = true;
    s.add(rugMesh);
    // a round table in the middle with flowers and the day's post
    const table = new THREE.Group();
    table.add(cylMesh(0.55, 0.55, 0.04, this.oak, 0, 0.76, 0, 32));
    table.add(turned([[0.08, 0], [0.14, 0.03], [0.06, 0.12], [0.09, 0.4], [0.05, 0.6], [0.07, 0.74]], this.oak, 16));
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const foot = boxMesh(0.36, 0.05, 0.07, this.oak, Math.cos(a) * 0.2, 0.025, Math.sin(a) * 0.2);
      foot.rotation.y = -a;
      table.add(foot);
    }
    const vase = turned([[0.04, 0], [0.07, 0.06], [0.05, 0.18], [0.06, 0.22]], mat('#4a6a8a', { roughness: 0.5 }), 14);
    vase.position.y = 0.78;
    table.add(vase);
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4;
      table.add(cylMesh(0.004, 0.005, 0.25, mat('#4a7a32'), Math.cos(a) * 0.04, 1.1, Math.sin(a) * 0.04, 5));
      table.add(sphereMesh(0.03, mat(['#f2c84a', '#e86a8a', '#f4e4e0'][i % 3], { roughness: 0.9 }), Math.cos(a) * 0.06, 1.24, Math.sin(a) * 0.06, 8));
    }
    table.position.set(cx, 0, cz);
    shadowed(table);
    s.add(table);
    s.add(contactShadow(1.2, 1.2, cx, cz, 0.4));
    this.colliders.push(post(cx, cz, 0.6));
    this.look(table, 'The atrium table', 'Flowers from the garden, and the post. Thirteen hoods once hung on the pegs round this room, blue and yellow and green, and two of them were on the floor.', undefined, undefined, 3);
    // pegs round the walls for hoods, and a bench
    const hoods = ['#2f5aa0', '#d9b24a', '#3f7a2a', null, '#8a2a22', '#6a4a8a'];
    for (let i = 0; i < 6; i++) {
      // the second peg steps aside from the bay post that stands at -14.9
      const x = cx - 3.0 + i * 1.2 + (i === 1 ? 0.28 : 0);
      s.add(cylMesh(0.012, 0.016, 0.1, BRASS, x, 1.4, -9.4 + T / 2 + 0.05, 8).rotateX(Math.PI / 2 - 0.3));
      const color = hoods[i];
      if (!color) continue;
      const hd = hood(color);
      hd.position.set(x, 1.42, -9.4 + T / 2 + 0.06);
      s.add(hd);
    }
    // a picture of the Hill and a plate either side of the way through to the pantry
    const pics = [framedPicture(0.4, 0.3, 'hill'), framedPicture(0.4, 0.3, 'water')];
    [-14.6, -11.6].forEach((x, i) => {
      pics[i].position.set(x, 1.5, -9.4 + T / 2 + 0.02);
      s.add(pics[i]);
    });
    const scA = sconce();
    scA.position.set(-9.2 - T / 2 - 0.02, 1.45, -8.3);
    scA.rotation.y = -Math.PI / 2;
    s.add(scA);
    this.flames.push(scA.getObjectByName('flame')!);
    const bench = new THREE.Group();
    bench.add(boxMesh(1.6, 0.05, 0.36, this.oak, 0, 0.42, 0));
    [-0.7, 0.7].forEach((x) => bench.add(boxMesh(0.06, 0.4, 0.32, this.oak, x, 0.2, 0)));
    bench.position.set(cx + 2.4, 0, -9.4 + T / 2 + 0.22);
    s.add(bench);
    this.colliders.push(box(cx + 2.4, -9.0, 1.65, 0.4));
    // a tall clock, and pictures either side of the pantry door
    const tall = longcaseClock();
    tall.position.set(-17 + T / 2 + 0.2, 0, -6.0);
    tall.rotation.y = Math.PI / 2;
    shadowed(tall);
    s.add(tall);
    this.colliders.push(box(-17 + T / 2 + 0.2, -6.0, 0.4, 0.5));
    this.look(tall, 'The long-case clock', 'It keeps time, which is more than the one on the mantel does. Every hour it says so, and every hour Bilbo says there is no need to go on about it.', undefined, undefined, 3);
  }

  /** The pantry behind the atrium, as thirteen dwarves left it, and the cellar doors beyond. */
  private pantry(): void {
    const s = this.scene;
    const cx = -13.0;
    const stock = new THREE.Group();
    const put = (o: THREE.Object3D, x: number, y: number, z: number, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; stock.add(o); return o; };
    // the east shelves run the length of the wall; the west ones stop short of the storage door
    // in the front corner. Three rows each, and the things on them big enough to read from the door
    const ex = -11 - T / 2 - 0.17, wx = -15 + T / 2 + 0.17;
    [0.45, 0.85, 1.25].forEach((y) => stock.add(boxMesh(0.3, 0.03, 2.4, this.oak, ex, y, -11.0), boxMesh(0.3, 0.03, 1.45, this.oak, wx, y, -11.5)));
    this.colliders.push(box(ex, -11.0, 0.36, 2.5), box(wx, -11.5, 0.36, 1.55));
    // east, bottom: two wheels of cheese one on the other, a crock, apples, a loaf
    const big = put(cheeseWheel(0.14, 0.1), ex, 0.465, -11.9, 0.8);
    put(cheeseWheel(0.09, 0.07, '#e0b860', '#f4e4a0'), ex, 0.565, -11.9, 2.1);
    put(crock(0.24, 0.1), ex, 0.465, -11.35);
    put(basket(0.13, 0.1, 'apples'), ex, 0.465, -10.8);
    put(loaf(0.28), ex, 0.465, -10.2, Math.PI / 2 + 0.2);
    // east, middle: the shelf the dwarves cleared. Two pies left at one end, bare board the rest of
    // the way, and what they dropped on the floor beneath it
    put(pie(0.1), ex, 0.865, -12.05);
    put(pie(0.09), ex, 0.865, -11.75);
    const left = plate('#8a2a22', 0.1);
    left.position.set(ex + 0.02, 0.87, -10.4);
    left.rotation.y = 0.4;
    stock.add(left);
    const fallen = plate('#2f5aa0', 0.1);
    fallen.position.set(ex - 0.32, 0.03, -10.7);
    fallen.rotation.set(0.25, 0.9, 0.1);
    stock.add(fallen);
    const dropped = pie(0.1);
    dropped.position.set(ex - 0.38, 0.02, -11.15);
    dropped.rotation.set(0.0, 1.1, 1.25);
    stock.add(dropped);
    [[-0.3, -10.95], [-0.42, -10.85], [-0.36, -11.3], [-0.5, -11.05]].forEach(([dx, z]) => stock.add(cylMesh(0.012, 0.015, 0.006, mat('#b27a3a', { roughness: 1 }), ex + dx, 0.003, z, 6)));
    // east, top: bottles, a jar of plums, the tea tin
    put(bottle(0.26), ex, 0.265 + 1.0, -12.0);
    put(bottle(0.24), ex + 0.03, 0.265 + 1.0, -11.8);
    put(clothJar(0.16), ex, 1.265, -11.35);
    put(crock(0.18, 0.08), ex, 1.265, -10.85);
    put(tin(0.14), ex, 1.265, -10.3);
    // west, bottom to top: apples, crocks, a cheese, a loaf, bottles and jars
    put(basket(0.15, 0.11, 'apples'), wx, 0.465, -12.0);
    put(crock(0.24, 0.1), wx, 0.465, -11.45);
    put(crock(0.18, 0.08), wx, 0.465, -11.0);
    put(cheeseWheel(0.13, 0.09, '#c89a3a', '#efe0a0'), wx, 0.865, -12.0, 2.6);
    put(loaf(0.26), wx, 0.865, -11.45, Math.PI / 2 - 0.3);
    put(bottle(0.26), wx, 0.865, -11.0);
    put(bottle(0.22), wx + 0.04, 0.865, -10.85);
    put(clothJar(0.16), wx, 1.265, -12.0);
    put(tin(0.14), wx, 1.265, -11.6);
    put(clothJar(0.14), wx, 1.265, -11.2);
    put(crock(0.16, 0.07), wx, 1.265, -10.85);
    // the hams hang from hooks in the vault, high enough to walk under, and a string of sausages
    [[cx + 0.8, -11.8, 0.42], [cx - 0.8, -10.9, 0.38], [cx + 0.9, -10.3, 0.36]].forEach(([x, z, len]) => {
      stock.add(cylMesh(0.006, 0.006, 0.22, IRON, x, 1.98, z, 4));
      put(hamJoint(len), x, 1.88, z);
    });
    stock.add(cylMesh(0.006, 0.006, 0.22, IRON, cx - 0.6, 1.98, -11.9, 4));
    put(sausageString(6), cx - 0.6, 1.88, -11.9);
    // a sack in the back corner by the wine cellar door, and a cask stood on end in the front corner
    const sack = sphereMesh(0.28, mat('#d8ccb0', { roughness: 1 }), cx - 1.55, 0.26, -12.5, 10);
    sack.scale.set(1, 1.1, 0.8);
    stock.add(sack, cylMesh(0.1, 0.12, 0.1, mat('#d8ccb0', { roughness: 1 }), cx - 1.55, 0.56, -12.5, 8));
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.008, 5, 12), mat('#8a6a4a'));
    tie.rotation.x = Math.PI / 2;
    tie.position.set(cx - 1.55, 0.58, -12.5);
    stock.add(tie);
    put(cask(0.26, 0.7), cx + 1.3, 0, -9.95, 0.6);
    this.colliders.push(post(cx - 1.55, -12.5, 0.3), post(cx + 1.3, -9.95, 0.28));
    shadowed(stock);
    s.add(mergeByMaterial(stock));
    this.fill('#ffc070', 1.6, 6, cx, 1.6, -11.0);
    this.look(big, 'The pantry', 'Seed cake, pork pie, three cheeses, apple tart, pickles, a cold chicken and two hams. Thirteen uninvited dwarves cleared it in an evening, and left the shelves looking surprised.', undefined, undefined, 3.5);
    this.look(fallen, 'A plate on the floor', 'Whole, which is more than it had any right to be, and nowhere near where it was put. The pie beside it was carried off the shelf by a dwarf whose hands were already full.', undefined, undefined, 2.4);
  }

  /** The wine cellar and the cold cellar through the back of the pantry: the ale the dwarves carried up, Old Winyards, cheese and butter and hams. */
  private cellars(): void {
    const s = this.scene;
    const stone = mat('#8a8278', { roughness: 1 });
    // the wine cellar: three casks on a cradle along the west wall, their ends to the room, the
    // middle one tapped with a bowl under the drip; a rack of bottles on the east wall
    const still = new THREE.Group();
    const cradleX = -15.6 + T / 2 + 0.03;
    [0.14, 0.56].forEach((dx) => still.add(boxMesh(0.12, 0.1, 2.3, DARK_WOOD, cradleX + dx, 0.05, -14.9)));
    [-14.1, -14.9, -15.7].forEach((z, i) => {
      const c = cask(0.3, 0.7);
      c.rotation.z = -Math.PI / 2;
      c.position.set(cradleX, 0.4, z);
      still.add(c);
      [0.14, 0.56].forEach((dx) => [-1, 1].forEach((side) => still.add(boxMesh(0.1, 0.08, 0.08, DARK_WOOD, cradleX + dx, 0.14, z + side * 0.27))));
      if (i === 1) {
        // the tap, low on the end, and a bowl on the floor under it
        const spigot = cylMesh(0.014, 0.016, 0.1, BRASS, cradleX + 0.74, 0.22, z, 8);
        spigot.rotation.z = -Math.PI / 2;
        still.add(spigot, cylMesh(0.008, 0.008, 0.05, BRASS, cradleX + 0.78, 0.19, z, 6), boxMesh(0.05, 0.012, 0.016, BRASS, cradleX + 0.74, 0.26, z));
        const bowl = turned([[0.05, 0], [0.09, 0.02], [0.1, 0.07]], mat('#7a4a2a', { roughness: 0.4 }), 14);
        bowl.position.set(cradleX + 0.82, 0, z);
        still.add(bowl);
        this.look(c, 'The ale', 'Three casks of the Dragon’s best, carried up for a party of fourteen by the guests themselves, with a song for each. The tap has not been dry since.', undefined, undefined, 3);
      }
    });
    this.colliders.push(box(cradleX + 0.35, -14.9, 0.8, 2.4));
    // one more stood on its end by the door, with the jug that goes down for it
    const upright = cask(0.26, 0.7);
    upright.position.set(-13.55, 0, -13.65);
    upright.rotation.y = 0.4;
    still.add(upright);
    const jug1 = jug('#7a5a3a', 0.22);
    jug1.position.set(-13.5, 0.7, -13.6);
    still.add(jug1);
    this.colliders.push(post(-13.55, -13.65, 0.28));
    this.look(upright, 'The jug', 'Stone, chipped at the lip, and the only one allowed in the cellar. It makes the trip to the tap more often than Bilbo admits.', undefined, undefined, 2.5);
    shadowed(still);
    s.add(mergeByMaterial(still));
    const rack = new THREE.Group();
    for (let r = 0; r < 4; r++) {
      rack.add(boxMesh(0.3, 0.025, 2.0, DARK_WOOD, 0, 0.35 + r * 0.32, 0));
      for (let i = 0; i < 8; i++) {
        const b = bottle(0.26);
        b.rotation.x = Math.PI / 2;
        b.position.set(0.02, 0.35 + r * 0.32 + 0.06, -0.88 + i * 0.25);
        rack.add(b);
      }
    }
    rack.add(boxMesh(0.3, 0.025, 2.0, DARK_WOOD, 0, 1.63, 0));
    rack.position.set(-13 - T / 2 - 0.18, 0, -15.2);
    s.add(rack);
    this.colliders.push(box(-13.35, -15.2, 0.4, 2.1));
    this.look(rack, 'Old Winyards', 'A strong red wine from the Southfarthing, laid down by his father. He has not opened one since the party, and he has not had a reason not to.', undefined, undefined, 3);
    s.add(boxMesh(0.9, 0.04, 0.5, stone, -14.3, 0.8, -16.6 + T / 2 + 0.3));
    const jug2 = jug('#4a6a8a', 0.2);
    jug2.position.set(-14.5, 0.82, -16.1);
    s.add(jug2);
    // the cold cellar: stone shelves either side, inside the walls, with wheels of cheese, crocks
    // of butter and a pat or two; hams and a side of bacon from hooks
    const cx = -11.7;
    const cold = new THREE.Group();
    const butter = mat('#f1e3a8', { roughness: 0.7 });
    [-13 + T / 2 + 0.3, -10.4 - T / 2 - 0.3].forEach((x, side) => {
      [0.5, 0.95].forEach((y, row) => {
        cold.add(boxMesh(0.55, 0.05, 3.0, stone, x, y, -14.8));
        for (let i = 0; i < 4; i++) {
          const z = -13.65 - i * 0.75;
          const k = (row + side + i) % 3;
          if (k === 0) {
            const big = cheeseWheel(0.16, 0.1, i % 2 ? '#d8a84a' : '#c89a3a', '#f0dc8a');
            big.position.set(x, y + 0.025, z);
            big.rotation.y = i * 0.9;
            cold.add(big);
            if (i % 2 === 0) { const small = cheeseWheel(0.1, 0.07, '#e0b860', '#f4e4a0'); small.position.set(x, y + 0.125, z); small.rotation.y = 1.2; cold.add(small); }
          } else if (k === 1) {
            const c = crock(0.22, 0.1);
            c.position.set(x, y + 0.025, z);
            cold.add(c);
          } else {
            cold.add(boxMesh(0.24, 0.1, 0.17, butter, x, y + 0.075, z), boxMesh(0.2, 0.08, 0.14, butter, x + 0.02, y + 0.165, z + 0.01));
          }
        }
      });
      this.colliders.push(box(x, -14.8, 0.6, 3.1));
    });
    // the hooks are over the edge of the west shelf, where a hobbit walks past them and not into them
    [-14.3, -15.1, -15.9].forEach((z, i) => {
      cold.add(cylMesh(0.006, 0.006, 0.26, IRON, cx - 0.32, 1.85, z, 4));
      if (i === 1) {
        // the side of bacon: a flat slab on a string
        const side = boxMesh(0.14, 0.4, 0.06, mat('#8a4a3e', { roughness: 0.95 }), cx - 0.32, 1.55, z);
        cold.add(side, boxMesh(0.05, 0.41, 0.07, mat('#c9a888', { roughness: 1 }), cx - 0.32 + 0.05, 1.55, z));
      } else {
        const ham = hamJoint(0.4);
        ham.position.set(cx - 0.32, 1.78, z);
        cold.add(ham);
      }
    });
    shadowed(cold);
    s.add(mergeByMaterial(cold));
    this.look(cold, 'The cold cellar', 'Cheese keeps, butter keeps, and the ham keeps until a dwarf named Bombur looks at it.', undefined, undefined, 3);
    [[-14.3, -14.8], [-11.7, -14.8]].forEach(([x, z]) => {
      this.fill('#ffb860', 0.9, 5, x, 1.3, z);
      const ln = lantern();
      ln.position.set(x, 1.55, z);
      s.add(ln);
      const fl = ln.getObjectByName('flame');
      if (fl) this.flames.push(fl);
    });
  }

  /** The oak hall from the entrance to the smoking room: panelled, with a runner, and the spare room shut off it. */
  private oakhall(): void {
    const s = this.scene;
    const runner = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 5.6), new THREE.MeshStandardMaterial({ map: runnerRug(), roughness: 1 }));
    runner.rotation.x = -Math.PI / 2;
    runner.position.set(0, 0.012, -8.0);
    runner.receiveShadow = true;
    s.add(runner);
    [-6.4, -9.6].forEach((z) => {
      const sc = sconce();
      sc.position.set(0.9 - T / 2 - 0.02, 1.4, z);
      sc.rotation.y = -Math.PI / 2;
      s.add(sc);
      this.flames.push(sc.getObjectByName('flame')!);
      const light = new THREE.PointLight('#ffb860', 0.8, 5, 2);
      light.position.set(0.4, 1.5, z);
      s.add(light);
    });
    const pic = framedPicture(0.36, 0.28, 'hill');
    pic.position.set(0, 1.4, -11.2 + T / 2 + 0.02);
    s.add(pic);
    const table = hallTable(this.oak);
    table.position.set(0, 0, -11.2 + T / 2 + 0.3);
    table.scale.set(0.8, 1, 0.8);
    s.add(table);
    this.colliders.push(box(0, -10.85, 1.0, 0.5));
  }

  /**
   * The smoking room, built for The Hobbit: the fire Bilbo sat beside the morning after the
   * dwarves, with a wizard at his shoulder, tea for two, and a contract on the table that is
   * a good deal longer than the table.
   */
  private smoking(): void {
    const s = this.scene;
    const cx = -4.45, back = -13.2;
    const fp = fireplace(this.brickMat);
    fp.position.set(cx, 0, back + T / 2 + 0.3);
    s.add(fp);
    this.smokingFire.group.position.set(cx, 0.05, back + T / 2 + 0.36);
    s.add(this.smokingFire.group);
    this.colliders.push(box(cx, back + 0.3, 2.2, 1.1));
    this.look(fp, 'The smoking-room fire', 'Lit the morning after the dwarves, for a hobbit who had decided not to go anywhere, and left burning when he went.', undefined, undefined, 3.5);
    // the mantel: the clock, a candle either side, as the parlour has
    const mantelY = 1.645, mantelZ = back + T / 2 + 0.3 + 0.38;
    s.add(boxMesh(2.3, 0.03, 0.22, DARK_WOOD, cx, 1.63, back + T / 2 + 0.3 + 0.33));
    const clock = this.mantelClock();
    clock.position.set(cx, mantelY, mantelZ);
    s.add(clock);
    this.look(clock, 'The other clock', 'It says a little after ten. It is right, which is more than can be said for the one in the parlour, and nobody consults it.', undefined, undefined, 3);
    [cx - 0.7, cx + 0.7].forEach((x) => {
      const c = candlestick();
      c.position.set(x, mantelY, mantelZ);
      s.add(c);
      this.flames.push(c.getObjectByName('flame')!);
    });
    const mantelLight = new THREE.PointLight('#ffc070', 0.8, 4, 2);
    mantelLight.position.set(cx, mantelY + 0.25, mantelZ + 0.5);
    s.add(mantelLight);
    const rugMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.2), new THREE.MeshStandardMaterial({ map: parlourRug(), roughness: 1 }));
    rugMesh.rotation.x = -Math.PI / 2;
    rugMesh.position.set(cx, 0.012, back + 1.9);
    rugMesh.receiveShadow = true;
    s.add(rugMesh);
    // two chairs turned in to the fire and to each other, the table between them
    const chairZ = back + 1.75;
    const chairA = armchair('#5a3a2a');
    chairA.position.set(cx - 1.15, 0, chairZ);
    chairA.rotation.y = Math.PI - 0.75;
    const chairB = armchair('#3a4a5a');
    chairB.position.set(cx + 1.15, 0, chairZ);
    chairB.rotation.y = Math.PI + 0.75;
    s.add(chairA, chairB);
    this.colliders.push(box(cx - 1.15, chairZ, 0.85, 0.85), box(cx + 1.15, chairZ, 0.85, 0.85));
    s.add(contactShadow(0.9, 0.9, cx - 1.15, chairZ), contactShadow(0.9, 0.9, cx + 1.15, chairZ));
    this.look(chairA, 'Bilbo’s chair by the fire', 'He sat here the morning after, with the house empty and the washing-up done, and thought about staying. The thought lasted until the contract.', undefined, undefined, 3);
    this.look(chairB, 'A chair for a wizard', 'Too small for him. He takes it anyway, and his knees come up to his beard.', undefined, undefined, 3);
    // a grey cloak thrown over the back of the wizard's chair: a fold over the roll, the length
    // of it down the back, and the hood bunched at one side
    const grey = M.cloth('#8a8680');
    const cloak = new THREE.Group();
    cloak.add(boxMesh(0.5, 0.08, 0.26, grey, 0, 1.01, -0.26));
    const fall = boxMesh(0.52, 0.52, 0.07, grey, 0, 0.74, -0.42);
    fall.rotation.x = -0.12;
    cloak.add(fall, boxMesh(0.56, 0.12, 0.09, grey, 0.02, 0.5, -0.46), sphereMesh(0.09, grey, 0.14, 0.98, -0.34, 10));
    shadowed(cloak);
    chairB.add(cloak);
    this.look(cloak, 'A grey cloak', 'Left over the back of the chair, which means its owner is still in the house, or wants you to think so.', undefined, undefined, 2.6);
    // a footstool before Bilbo's chair, toward the fire
    const stool = footstool('#6a3a2a');
    stool.position.set(cx - 1.15 + 0.4, 0, chairZ - 0.5);
    stool.rotation.y = -0.75;
    s.add(stool);
    s.add(contactShadow(0.5, 0.4, cx - 0.75, chairZ - 0.5, 0.3));
    this.colliders.push(box(cx - 0.75, chairZ - 0.5, 0.45, 0.4));
    this.look(stool, 'A footstool', 'For feet, which hobbits take seriously. It was kicked over once, the morning he changed his mind, and it stayed over until the autumn.', undefined, undefined, 2.4);
    // the tea table: the tray on one side, the contract on the other, running off the edge toward
    // the door and curling on the floor
    const tz = back + 1.75;
    const table = new THREE.Group();
    table.add(cylMesh(0.42, 0.42, 0.03, this.oak, 0, 0.52, 0, 28));
    table.add(turned([[0.06, 0], [0.11, 0.02], [0.05, 0.1], [0.07, 0.25], [0.045, 0.4], [0.06, 0.5]], this.oak, 14));
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const foot = boxMesh(0.3, 0.04, 0.06, this.oak, Math.cos(a) * 0.15, 0.02, Math.sin(a) * 0.15);
      foot.rotation.y = -a;
      table.add(foot);
    }
    table.position.set(cx, 0, tz);
    shadowed(table);
    s.add(table);
    s.add(contactShadow(0.9, 0.9, cx, tz, 0.3));
    this.colliders.push(post(cx, tz, 0.46));
    const tray = teaTray();
    tray.position.set(cx - 0.15, 0.535, tz);
    tray.rotation.y = 0.15;
    s.add(tray);
    this.look(tray, 'Tea for two', 'Two cups, one of them a good deal bigger than the other. The pot was filled at ten and has not been touched: the hobbit had a contract to read, and the wizard had a hobbit to watch.', undefined, undefined, 2.6);
    const contract = new THREE.Group();
    contract.add(this.contractRibbon(0.2, 0.34, 0.535, 0.3));
    contract.position.set(cx, 0.537, tz);
    contract.rotation.y = -0.42;
    // the sheet starts at the table's rim in its own frame: slide it so its bend sits on the edge
    contract.children[0].position.x = 0.42;
    s.add(contract);
    this.look(contract, 'The contract', 'Long, and longer unrolled. Terms, provisions, what is owed and what is not, and a paragraph about funeral arrangements that he read twice.', undefined, undefined, 2.6);
    const pp = pipe();
    pp.position.set(cx + 0.1, 0.54, tz - 0.3);
    pp.rotation.y = 1.9;
    s.add(pp);
    // the east wall, by the door: the sideboard with the decanter, two glasses and the pipes
    const sx = -0.9 - T / 2 - 0.25, sz = -12.1;
    const sb = sideboard(this.oak, 1.3);
    sb.position.set(sx, 0, sz);
    sb.rotation.y = -Math.PI / 2;
    shadowed(sb);
    s.add(sb);
    s.add(contactShadow(0.5, 1.35, sx, sz, 0.4));
    this.colliders.push(box(sx, sz, 0.5, 1.35));
    const dec = decanter(0.24);
    dec.position.set(sx, 0.86, sz - 0.3);
    s.add(dec);
    const glassM = new THREE.MeshStandardMaterial({ color: '#d8e0e4', roughness: 0.15, transparent: true, opacity: 0.55 });
    [-0.08, 0.08].forEach((dz) => s.add(cylMesh(0.028, 0.022, 0.075, glassM, sx + 0.04, 0.8975, sz - 0.05 + dz, 12)));
    const pipes = pipeStand();
    pipes.position.set(sx, 0.86, sz + 0.35);
    pipes.rotation.y = -Math.PI / 2;
    s.add(pipes);
    const sbCandle = candlestick();
    sbCandle.position.set(sx - 0.05, 0.86, sz + 0.58);
    s.add(sbCandle);
    this.flames.push(sbCandle.getObjectByName('flame')!);
    const sbLight = new THREE.PointLight('#ffc070', 0.9, 4, 2);
    sbLight.position.set(sx - 0.3, 1.2, sz + 0.4);
    s.add(sbLight);
    this.look(sb, 'The sideboard', 'A decanter of the Old Winyards, two glasses, and the pipe rack. One pipe is a great deal longer than the others and did not come from the Shire.', undefined, undefined, 2.8);
    const rugB = new THREE.Mesh(new THREE.CircleGeometry(0.7, 36), new THREE.MeshStandardMaterial({ map: braidedRug(['#3a4a5a', '#e4d6b4', '#5a3a2a', '#8a7a5a']), roughness: 1, transparent: true }));
    rugB.rotation.x = -Math.PI / 2;
    rugB.position.set(sx - 0.75, 0.012, sz);
    rugB.receiveShadow = true;
    s.add(rugB);
    const shelf = bookcase(this.oak, 1.2, 3, 1.3);
    shelf.position.set(-8 + T / 2 + 0.17, 0, back + 2.3);
    shelf.rotation.y = Math.PI / 2;
    s.add(shelf);
    this.colliders.push(box(-7.6, back + 2.3, 0.4, 1.3));
    const tap = tapestry(0.6, 0.7);
    tap.position.set(cx + 2.4, 1.35, back + T / 2 + 0.02);
    s.add(tap);
    [cx - 2.4].forEach((x) => {
      const pic = framedPicture(0.4, 0.3, 'water');
      pic.position.set(x, 1.4, back + T / 2 + 0.02);
      s.add(pic);
    });
    [-8.6 - T / 2 - 0.02].forEach((z) => {
      const sc = sconce();
      sc.position.set(cx + 2.2, 1.45, z);
      sc.rotation.y = Math.PI;
      s.add(sc);
      this.flames.push(sc.getObjectByName('flame')!);
    });
    this.fill('#ffc070', 1.4, 7, cx, 1.9, back + 2.2);
  }

  /** The west hall from the atrium past the study: a runner, a chest, and the guest room, the back room and the back door shut off it. */
  private westhall(): void {
    const s = this.scene;
    const runner = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 7.4), new THREE.MeshStandardMaterial({ map: runnerRug(), roughness: 1 }));
    runner.rotation.x = -Math.PI / 2;
    runner.rotation.z = Math.PI / 2;
    runner.position.set(-21.2, 0.012, -5.9);
    runner.receiveShadow = true;
    s.add(runner);
    [-18.2, -21.6].forEach((x) => {
      const sc = sconce();
      sc.position.set(x, 1.4, -7 + T / 2 + 0.02);
      s.add(sc);
      this.flames.push(sc.getObjectByName('flame')!);
      const light = new THREE.PointLight('#ffb860', 0.8, 5, 2);
      light.position.set(x, 1.5, -6.4);
      s.add(light);
    });
    const chest = smallChest(0.7, 0.4, 0.4);
    chest.position.set(-21.6, 0, -7 + T / 2 + 0.25);
    s.add(chest);
    this.colliders.push(box(-21.6, -6.6, 0.75, 0.45));
    this.look(chest, 'A chest in the hall', 'Walking sticks, a coil of rope, and the handkerchiefs he did not take.', undefined, undefined, 2.6);
    const pic = framedPicture(0.34, 0.26, 'lane');
    pic.position.set(-24.4, 1.45, -7 + T / 2 + 0.02);
    s.add(pic);
    // a lantern hung from the vault at the back door end, so the walk ends on light
    s.add(cylMesh(0.006, 0.006, 0.22, IRON, -24.6, 1.95, -5.9, 4));
    const ln = lantern();
    ln.position.set(-24.6, 1.58, -5.9);
    s.add(ln);
    const fl = ln.getObjectByName('flame');
    if (fl) this.flames.push(fl);
    this.fill('#ffb860', 1.0, 5, -24.6, 1.5, -5.9);
  }

  private look(object: THREE.Object3D, name: string, line: string, act?: string, onUse?: () => void, reach?: number): void {
    this.interactables.push({ object, name, line, act, onUse, reach });
  }
}

export { lantern };
