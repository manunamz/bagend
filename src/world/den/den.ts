import * as THREE from 'three';

import {
  BRASS, DARK_WOOD, IRON, OAK, boxMesh, candle, candlestick, contactShadow, cylMesh, lantern, mat, pipe, roundDoor, shadowed, slab,
  sphereMesh, vaultBeam, vaultCeiling, vaultProfile,
} from '../build';
import { PALETTES } from '../palette';
import { brick, mountainMap, parchment, parlourRug, parquet, plaster, rug, shireMap, signboard, tiles, windowView, wood } from '../textures';
import { Collider, Interactable, Seat, TimeOfDay, World, box, post } from '../types';
import { Fire } from './fire';
import {
  armchair, bookStackDetailed, bookcase, chairWithHeart, coatPegs, dresser, fireplace, hallTable, ironChandelier, longTable, plate, redBook,
  roundWindow, turned, turnedLeg, writingDesk,
} from './furniture';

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
  floor: 'parquet' | 'tiles' | 'planks';
  /** the vault runs along this axis; the profile is across the other */
  along: 'x' | 'z';
  wall: number;
  peak: number;
};

const T = 0.36; // wall thickness

const ROOMS: Room[] = [
  { name: 'hall', x0: -2.4, x1: 2.4, z0: -4.6, z1: -0.4, floor: 'tiles', along: 'z', wall: 1.75, peak: 2.6 },
  { name: 'parlour', x0: -9, x1: -2.4, z0: -4.6, z1: -0.4, floor: 'parquet', along: 'x', wall: 1.75, peak: 2.55 },
  { name: 'dining', x0: -14.5, x1: -9, z0: -4.6, z1: -0.4, floor: 'tiles', along: 'x', wall: 1.7, peak: 2.45 },
  { name: 'kitchen', x0: -20, x1: -14.5, z0: -4.6, z1: -0.4, floor: 'tiles', along: 'x', wall: 1.7, peak: 2.45 },
  { name: 'library', x0: 2.4, x1: 8, z0: -4.6, z1: -0.4, floor: 'parquet', along: 'x', wall: 1.75, peak: 2.55 },
  { name: 'passage', x0: -20, x1: 8, z0: -6.6, z1: -4.6, floor: 'tiles', along: 'x', wall: 1.45, peak: 2.05 },
  { name: 'bedroom', x0: -7, x1: -2.4, z0: -10, z1: -6.6, floor: 'planks', along: 'x', wall: 1.6, peak: 2.3 },
  { name: 'guest', x0: -12, x1: -7.4, z0: -10, z1: -6.6, floor: 'planks', along: 'x', wall: 1.6, peak: 2.3 },
  { name: 'larder', x0: -15.2, x1: -12.4, z0: -9.2, z1: -6.6, floor: 'tiles', along: 'z', wall: 1.6, peak: 2.1 },
  { name: 'bath', x0: 2.4, x1: 5.4, z0: -9.2, z1: -6.6, floor: 'tiles', along: 'z', wall: 1.6, peak: 2.1 },
];

type Opening =
  | { kind: 'round'; at: number; r: number; cy: number }
  | { kind: 'arch'; at: number; w: number; straight: number; top: number }
  | { kind: 'window'; at: number; r: number; cy: number };

type Wall = { x0: number; z0: number; x1: number; z1: number; openings: Opening[] };

const WALLS: Wall[] = [
  // the front, along the face of the Hill: the door and the windows of the best rooms
  { x0: 8, z0: -0.4, x1: -20, z1: -0.4, openings: [
    { kind: 'round', at: 8, r: 0.78, cy: 0.86 },
    { kind: 'window', at: 8 + 5.7, r: 0.42, cy: 1.3 }, { kind: 'window', at: 8 + 11.7, r: 0.4, cy: 1.3 }, { kind: 'window', at: 8 + 17.2, r: 0.4, cy: 1.3 },
    { kind: 'window', at: 8 - 5.2, r: 0.42, cy: 1.3 },
  ] },
  // between the hall and the parlour, and the hall and the library
  { x0: -2.4, z0: -0.4, x1: -2.4, z1: -4.6, openings: [{ kind: 'round', at: 2.1, r: 0.9, cy: 0.9 }] },
  { x0: 2.4, z0: -0.4, x1: 2.4, z1: -4.6, openings: [{ kind: 'round', at: 2.1, r: 0.9, cy: 0.9 }] },
  // parlour to dining, dining to kitchen
  { x0: -9, z0: -0.4, x1: -9, z1: -4.6, openings: [{ kind: 'round', at: 2.1, r: 0.9, cy: 0.9 }] },
  { x0: -14.5, z0: -0.4, x1: -14.5, z1: -4.6, openings: [{ kind: 'arch', at: 2.1, w: 1.2, straight: 1.1, top: 1.7 }] },
  // the ends
  { x0: -20, z0: -0.4, x1: -20, z1: -6.6, openings: [] },
  { x0: 8, z0: -0.4, x1: 8, z1: -9.2, openings: [] },
  // between the best rooms and the passage
  { x0: 8, z0: -4.6, x1: -20, z1: -4.6, openings: [
    { kind: 'round', at: 8, r: 0.9, cy: 0.9 }, { kind: 'arch', at: 8 + 6.8, w: 1.2, straight: 1.1, top: 1.7 },
    { kind: 'arch', at: 8 + 17, w: 1.2, straight: 1.1, top: 1.7 }, { kind: 'arch', at: 8 - 5.2, w: 1.2, straight: 1.1, top: 1.7 },
  ] },
  // between the passage and the back rooms
  { x0: 8, z0: -6.6, x1: -20, z1: -6.6, openings: [
    { kind: 'round', at: 8 + 4.7, r: 0.8, cy: 0.85 }, { kind: 'round', at: 8 + 9.7, r: 0.8, cy: 0.85 }, { kind: 'round', at: 8 + 13.8, r: 0.7, cy: 0.8 },
    { kind: 'round', at: 8 - 3.9, r: 0.8, cy: 0.85 },
  ] },
  // the back rooms' own walls
  { x0: -2.4, z0: -6.6, x1: -2.4, z1: -10, openings: [] },
  { x0: -7, z0: -6.6, x1: -7, z1: -10, openings: [] },
  { x0: -7.4, z0: -6.6, x1: -7.4, z1: -10, openings: [] },
  { x0: -12, z0: -6.6, x1: -12, z1: -10, openings: [] },
  { x0: -12.4, z0: -6.6, x1: -12.4, z1: -9.2, openings: [] },
  { x0: -15.2, z0: -6.6, x1: -15.2, z1: -9.2, openings: [] },
  { x0: 2.4, z0: -6.6, x1: 2.4, z1: -9.2, openings: [] },
  { x0: 5.4, z0: -6.6, x1: 5.4, z1: -9.2, openings: [] },
  { x0: -2.4, z0: -10, x1: -12, z1: -10, openings: [] },
  { x0: -12.4, z0: -9.2, x1: -15.2, z1: -9.2, openings: [] },
  { x0: 2.4, z0: -9.2, x1: 8, z1: -9.2, openings: [] },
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

export class Den implements World {
  readonly scene = new THREE.Scene();
  readonly place = 'Bag End';
  readonly colliders: Collider[] = [];
  readonly interactables: Interactable[] = [];
  readonly spawn = { position: new THREE.Vector3(0, 0, -1.3), yaw: 0 };
  /** the chair at the writing desk under the parlour window */
  readonly deskSeat: Seat = { eye: new THREE.Vector3(-5.7, 0.95, -1.95), look: new THREE.Vector3(-5.7, 0.62, -1.15) };
  private fire = new Fire();
  private rangeFire = new Fire(0.4, 0.35);
  private flames: THREE.Object3D[] = [];
  private windowLights: THREE.SpotLight[] = [];
  private daylight = new THREE.DirectionalLight('#ffd08a', 0.4);
  private windowGlow: THREE.MeshBasicMaterial;
  private hemi = new THREE.HemisphereLight('#ffe2b8', '#3a2414', 0.22);
  private envelopeGlint: THREE.Mesh | null = null;
  private night = 0;
  private doorPivot = new THREE.Group();
  private doorOpen = 0;
  private doorTarget = 0;
  private motes: THREE.Points | null = null;
  private brickMat = mat('#ffffff', { map: brick(1.5), roughness: 1 });
  private plasterMat = mat('#ffffff', { map: plaster('#e9dcc2'), roughness: 1, side: THREE.DoubleSide });
  private oak: THREE.MeshStandardMaterial;

  constructor(private hooks: DenHooks) {
    const s = this.scene;
    s.background = new THREE.Color('#0a0604');
    s.add(this.hemi);
    const rim = new THREE.DirectionalLight('#9fb8d8', 0.3);
    rim.position.set(-6, 2, -8);
    s.add(rim);
    this.windowGlow = new THREE.MeshBasicMaterial({ map: windowView('#9fb8d8', '#5d8a3a', '#e8c9a0') });
    const oakTex = wood('#8a5a2e', '#4e2e14', 3, 1);
    this.oak = mat('#ffffff', { map: oakTex, roughness: 0.8 });
    this.daylight.position.set(-4, 3, 4);
    this.daylight.target.position.set(-4, 0.5, -2);
    s.add(this.daylight, this.daylight.target);

    for (const r of ROOMS) this.buildRoom(r);
    for (const w of WALLS) this.buildWall(w);
    this.frontDoor();
    this.windows();
    this.hall();
    this.parlour();
    this.dining();
    this.kitchen();
    this.library();
    this.passage();
    this.bedrooms();
    this.larder();
    this.bath();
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
  }

  openDoor(): void { this.doorTarget = 1; }
  shutDoor(): void { this.doorTarget = 0; this.doorOpen = 0; this.doorPivot.rotation.y = 0; }

  update(dt: number, time: number): void {
    this.fire.update(dt, time);
    this.rangeFire.update(dt, time);
    if (this.doorOpen !== this.doorTarget) {
      this.doorOpen = THREE.MathUtils.clamp(this.doorOpen + (this.doorTarget ? dt * 1.4 : -dt * 3), 0, 1);
      this.doorPivot.rotation.y = 1.75 * (1 - Math.pow(1 - this.doorOpen, 3));
    }
    this.flames.forEach((f, i) => {
      const k = 1 + Math.sin(time * 11 + i * 2.1) * 0.12 + Math.sin(time * 27 + i) * 0.06;
      f.scale.set(k, 1.8 * k, k);
    });
    if (this.envelopeGlint) (this.envelopeGlint.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.3 + Math.sin(time * 1.3) * 0.25 + this.night * 0.4;
    if (this.motes) {
      const p = this.motes.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        p.setX(i, p.getX(i) + Math.sin(time * 0.3 + i) * 0.00025);
        p.setY(i, p.getY(i) + Math.cos(time * 0.2 + i * 1.7) * 0.0002 - 0.00006);
        if (p.getY(i) < 0.5) p.setY(i, 1.7);
      }
      p.needsUpdate = true;
    }
  }

  // ---------------------------------------------------------------- the shell

  private buildRoom(r: Room): void {
    const s = this.scene;
    const w = r.x1 - r.x0, d = r.z1 - r.z0, cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
    const tex = r.floor === 'parquet' ? parquet(1) : r.floor === 'tiles' ? tiles(1) : wood('#8a5a2e', '#4e2e14', 6, 1);
    tex.repeat.set(w / 2, d / 2);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat('#ffffff', { map: tex, roughness: 0.8 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, 0, cz);
    floor.receiveShadow = true;
    s.add(floor);
    const across = r.along === 'x' ? d : w;
    const length = r.along === 'x' ? w : d;
    const profile = vaultProfile(across, r.wall, r.peak);
    const ceiling = vaultCeiling(profile, length, this.plasterMat);
    if (r.along === 'x') ceiling.rotation.y = Math.PI / 2;
    ceiling.position.set(cx, 0, cz);
    s.add(ceiling);
    // ribs across the vault, a ridge along it, and the plates where the walls meet it
    const step = 1.5;
    for (let u = -length / 2 + step / 2; u < length / 2; u += step) {
      const beam = vaultBeam(profile, DARK_WOOD, 0.07);
      if (r.along === 'x') { beam.rotation.y = Math.PI / 2; beam.position.set(cx + u, 0, cz); }
      else beam.position.set(cx, 0, cz + u);
      s.add(beam);
    }
    const ridge = boxMesh(r.along === 'x' ? length : 0.1, 0.09, r.along === 'x' ? 0.1 : length, DARK_WOOD, cx, r.peak - 0.08, cz);
    s.add(ridge);
    [-1, 1].forEach((side) => {
      const plate = r.along === 'x'
        ? slab(length, 0.1, 0.12, DARK_WOOD, cx, r.wall + 0.02, cz + side * (d / 2 - 0.06 - T / 2))
        : slab(0.12, 0.1, length, DARK_WOOD, cx + side * (w / 2 - 0.06 - T / 2), r.wall + 0.02, cz);
      s.add(plate);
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
    const geo = new THREE.ExtrudeGeometry(shape, { depth: T, bevelEnabled: false });
    geo.translate(0, 0, -T / 2);
    const m = new THREE.Mesh(geo, this.plasterMat);
    m.position.set(wd.x0, 0, wd.z0);
    m.rotation.y = -Math.atan2(uz, ux);
    m.receiveShadow = true;
    m.castShadow = true;
    this.scene.add(m);
    // oak reveals round the round doorways
    for (const o of wd.openings) {
      if (o.kind !== 'round' || o.r < 0.85) continue;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(o.r + 0.06, 0.07, 10, 48, Math.PI * 1.7), OAK);
      ring.rotation.z = Math.PI * 0.65;
      ring.position.set(wd.x0 + ux * o.at, o.cy, wd.z0 + uz * o.at);
      ring.rotation.y = -Math.atan2(uz, ux);
      this.scene.add(ring);
    }
  }

  private frontDoor(): void {
    const s = this.scene;
    const door = roundDoor(0.72);
    door.position.set(0.72, 0, 0);
    shadowed(door);
    this.doorPivot.add(door);
    this.doorPivot.position.set(-0.72, 0.86, -0.42);
    s.add(this.doorPivot);
    const beyond = new THREE.Mesh(new THREE.CircleGeometry(0.78, 32), this.windowGlow);
    beyond.position.set(0, 0.86, -0.1);
    beyond.rotation.y = Math.PI;
    s.add(beyond);
    this.look(door, 'The front door', 'Round, green, and freshly painted. Low down there is a scratch in the paint that was not there yesterday, and it glows a little when nobody is looking.', 'go out', () => this.hooks.door(), 2.2);
    s.add(contactShadow(1.0, 0.6, 0, -0.9, 0.3));
    const matMesh = boxMesh(0.8, 0.02, 0.5, mat('#8a7a5a', { roughness: 1 }), 0, 0.012, -0.95);
    s.add(matMesh);
    this.look(matMesh, 'The doormat', 'Thirteen pairs of boots and one pair of large soft shoes have been wiped on it. It has never recovered.', undefined, undefined, 2.5);
  }

  /** The round windows of the best rooms, their light, and the dust in it. */
  private windows(): void {
    const s = this.scene;
    const glass = this.windowGlow;
    const spots: [number, string][] = [[-5.7, 'parlour'], [-11.7, 'dining'], [-17.2, 'kitchen'], [5.2, 'library']];
    spots.forEach(([x, name]) => {
      const win = roundWindow(this.brickMat, glass, name === 'parlour' || name === 'library' ? 0.42 : 0.4);
      win.position.set(x, 1.3, -0.4 - T / 2 + 0.02);
      win.rotation.y = Math.PI;
      s.add(win);
      const view = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), this.windowGlow);
      view.position.set(x, 1.3, 0.4);
      view.rotation.y = Math.PI;
      s.add(view);
      // curtains tied back
      const cloth = mat('#7a3b2a', { roughness: 1 });
      [-0.6, 0.6].forEach((dx) => {
        const c = cylMesh(0.06, 0.09, 1.0, cloth, x + dx, 1.3, -0.4 - T / 2 - 0.06, 10);
        c.scale.z = 0.5;
        s.add(c);
      });
      if (name === 'parlour' || name === 'library') {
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
    // dust turning in the parlour's light
    const n = 160;
    const dust = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      dust[i * 3] = -6.6 + Math.random() * 1.8;
      dust[i * 3 + 1] = 0.5 + Math.random() * 1.2;
      dust[i * 3 + 2] = -2.6 + Math.random() * 1.9;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dust, 3));
    this.motes = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: '#ffe2b0', size: 0.012, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.motes.raycast = () => {};
    s.add(this.motes);
  }

  // ---------------------------------------------------------------- the rooms

  private hall(): void {
    const s = this.scene;
    const chandelier = ironChandelier(8);
    chandelier.position.set(0, 1.75, -2.5);
    s.add(chandelier);
    chandelier.traverse((o) => { if (o.name === 'flame') this.flames.push(o); });
    const light = new THREE.PointLight('#ffc070', 7, 8, 2);
    light.position.set(0, 1.85, -2.5);
    s.add(light);
    this.look(chandelier, 'The chandelier', 'An iron ring of candles, hung a little low for anyone over four foot. A wizard’s hat has been knocked off by it more than once, and the wizard has said things.', undefined, undefined, 3.2);
    const runner = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 3.2), mat('#7a2e22', { roughness: 1 }));
    runner.rotation.x = -Math.PI / 2;
    runner.position.set(0, 0.012, -2.6);
    runner.receiveShadow = true;
    s.add(runner);
    const table = hallTable(this.oak);
    table.position.set(1.7, 0, -2.0);
    table.rotation.y = -Math.PI / 2;
    s.add(table);
    s.add(contactShadow(0.5, 0.9, 1.7, -2.0, 0.35));
    this.colliders.push(box(1.7, -2.0, 0.5, 0.95));
    this.look(table, 'The hall table', 'Apples in a bowl, a candle, and the morning’s letters. Three of them are from the Sackville-Bagginses, and all three are about the spoons.', undefined, undefined, 2.6);
    const c = candlestick();
    c.position.set(1.7, 0.8, -2.3);
    s.add(c);
    this.flames.push(c.getObjectByName('flame')!);
    const chair = chairWithHeart(this.oak);
    chair.position.set(1.75, 0, -3.3);
    chair.rotation.y = -Math.PI / 2;
    s.add(chair);
    this.colliders.push(post(1.75, -3.3, 0.26));
    this.look(chair, 'The hall chair', 'For taking boots off, and for the long wait while a wizard decides whether he is coming in.', undefined, undefined, 2.5);
    const pegs = coatPegs(this.oak);
    pegs.position.set(-1.6, 0, -0.4 - T / 2 - 0.02);
    pegs.rotation.y = Math.PI;
    s.add(pegs);
    this.look(pegs, 'The coat pegs', 'A hooded travelling cloak, a tall blue hat left behind by someone who went out without it, and a walking stick, kept by the door for leaving in a hurry without a pocket-handkerchief.', undefined, undefined, 2.6);
    const stand = cylMesh(0.1, 0.09, 0.4, mat('#5a4a3a', { roughness: 0.9 }), -2.0, 0.2, -1.1, 12);
    s.add(stand);
    [0.1, -0.08, 0.02].forEach((o, i) => {
      const u = cylMesh(0.012, 0.012, 0.8, [mat('#2a2a3a'), mat('#5a2a2a'), BRASS][i], -2.0 + o, 0.55, -1.1 + o * 0.5, 6);
      u.rotation.z = o * 1.5;
      s.add(u);
    });
    this.colliders.push(post(-2.0, -1.1, 0.14));
    this.look(stand, 'The umbrella stand', 'Three umbrellas, two of them not Bilbo’s, and a walking-cane with a sword in it left by a visiting dwarf who has not yet come back for it.', undefined, undefined, 2.5);
    // the map of the Shire, and a barometer
    const mapM = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.68), mat('#ffffff', { map: shireMap(), roughness: 0.95 }));
    mapM.position.set(-2.4 + T / 2 + 0.05, 1.1, -3.6);
    mapM.rotation.y = Math.PI / 2;
    s.add(mapM);
    const frame = boxMesh(0.96, 0.74, 0.03, DARK_WOOD, -2.4 + T / 2 + 0.015, 1.1, -3.6);
    frame.rotation.y = Math.PI / 2;
    s.add(frame);
    this.look(mapM, 'A map of the Shire', 'Hobbiton, Bywater, the Water and the Hill, drawn in Bilbo’s hand. Beyond the edge of it he has written: here be dragons, probably.', undefined, undefined, 3);
    const baro = new THREE.Group();
    baro.add(cylMesh(0.1, 0.1, 0.03, DARK_WOOD, 0, 0, 0, 20), cylMesh(0.08, 0.08, 0.01, mat('#efe6cf', { roughness: 0.6 }), 0, 0, 0.02, 20), boxMesh(0.003, 0.06, 0.004, IRON, 0, 0.01, 0.03));
    baro.rotation.x = Math.PI / 2;
    baro.position.set(2.4 - T / 2 - 0.02, 1.25, -1.4);
    baro.rotation.y = -Math.PI / 2;
    s.add(baro);
    this.look(baro, 'The barometer', 'It says Change. It has said Change since Bilbo bought it, which he took as a sign, eventually.', undefined, undefined, 2.5);
  }

  private parlour(): void {
    const s = this.scene;
    const cx = -5.7;
    // the fireplace on the inner wall, with its hood
    const fp = fireplace(this.brickMat);
    fp.position.set(cx, 0, -4.6 + T / 2 + 0.3);
    s.add(fp);
    this.fire.group.position.set(cx, 0.04, -4.6 + T / 2 + 0.3);
    this.fire.group.scale.set(0.8, 0.95, 0.8);
    s.add(this.fire.group);
    this.colliders.push(box(cx, -4.3, 2.2, 1.1), post(cx - 1.35, -3.8, 0.3));
    this.look(fp, 'The fire', 'Laid every morning and lit every evening, whether anyone is home or not. The kettle on the crane has been just about to boil for sixty years.', undefined, undefined, 3.5);
    // on the mantel: a clock stopped at eleven, candles, the envelope
    const mantelY = 1.62, mantelZ = -4.6 + T / 2 + 0.5;
    const clock = new THREE.Group();
    clock.add(boxMesh(0.16, 0.24, 0.1, DARK_WOOD, 0, 0.12, 0));
    const faceM = new THREE.Mesh(new THREE.CircleGeometry(0.06, 24), mat('#efe6cf', { roughness: 0.6 }));
    faceM.position.set(0, 0.14, 0.052);
    clock.add(faceM);
    clock.add(boxMesh(0.004, 0.045, 0.004, IRON, 0, 0.16, 0.056).rotateZ(-0.5), boxMesh(0.004, 0.03, 0.004, IRON, 0.01, 0.15, 0.056).rotateZ(0.9));
    clock.add(boxMesh(0.2, 0.03, 0.12, DARK_WOOD, 0, 0.255, 0));
    clock.position.set(cx, mantelY, mantelZ);
    s.add(clock);
    this.look(clock, 'The clock', 'It says eleven. It has said eleven since the morning of the party, and nobody has had the heart to wind it.', undefined, undefined, 3);
    [cx - 0.7, cx + 0.7].forEach((x) => {
      const c = candlestick();
      c.position.set(x, mantelY, mantelZ);
      s.add(c);
      this.flames.push(c.getObjectByName('flame')!);
    });
    const mantelLight = new THREE.PointLight('#ffc070', 3, 4, 2);
    mantelLight.position.set(cx, mantelY + 0.4, mantelZ + 0.2);
    s.add(mantelLight);
    const envelope = boxMesh(0.14, 0.09, 0.006, mat('#e9dcbb', { roughness: 0.9 }), cx + 0.35, mantelY + 0.045, mantelZ + 0.1);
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
    // portraits either side of the hood
    const framed = (x: number, face: string) => {
      const g = new THREE.Group();
      const f = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 8, 32), BRASS);
      f.scale.y = 1.25;
      g.add(f);
      const p = new THREE.Mesh(new THREE.CircleGeometry(0.165, 32), mat('#3a2a1a', { roughness: 1 }));
      p.scale.y = 1.25;
      g.add(p);
      const head = sphereMesh(0.07, mat(face, { roughness: 1 }), 0, 0.03, 0.01, 12);
      head.scale.set(0.85, 1, 0.3);
      g.add(head);
      const body = sphereMesh(0.11, mat('#5a3a2a', { roughness: 1 }), 0, -0.14, 0.01, 12);
      body.scale.set(1, 0.7, 0.3);
      g.add(body);
      g.position.set(x, 1.4, -4.6 + T / 2 + 0.03);
      s.add(g);
      return g;
    };
    this.look(framed(cx - 2.3, '#d8b090'), 'Bungo Baggins', 'Bilbo’s father, who built this hole for his wife, and was never seen to hurry in his life.', undefined, undefined, 3);
    this.look(framed(cx + 2.3, '#e0c0a0'), 'Belladonna Took', 'Bilbo’s mother, one of the Old Took’s remarkable daughters, who did not have adventures after she married, as far as anyone knows.', undefined, undefined, 3);
    // the rug, the armchairs and the little table
    const rugMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 3.0), new THREE.MeshStandardMaterial({ map: parlourRug(), roughness: 1 }));
    rugMesh.rotation.x = -Math.PI / 2;
    rugMesh.rotation.z = Math.PI / 2;
    rugMesh.position.set(cx, 0.012, -2.7);
    rugMesh.receiveShadow = true;
    s.add(rugMesh);
    const chairA = armchair('#6a3a2a');
    chairA.position.set(cx - 1.3, 0, -3.1);
    chairA.rotation.y = Math.PI - 0.6;
    s.add(chairA);
    const chairB = armchair('#3a5a3a');
    chairB.position.set(cx + 1.3, 0, -3.1);
    chairB.rotation.y = Math.PI + 0.6;
    s.add(chairB);
    this.colliders.push(box(cx - 1.3, -3.1, 0.85, 0.85), box(cx + 1.3, -3.1, 0.85, 0.85));
    s.add(contactShadow(0.9, 0.9, cx - 1.3, -3.1), contactShadow(0.9, 0.9, cx + 1.3, -3.1));
    this.look(chairA, 'An armchair', 'Bilbo’s, by the dent in it. The other is for a wizard, who fills it and the room.', undefined, undefined, 3);
    this.look(chairB, 'The other armchair', 'Nobody sits in it but Gandalf, and nobody else would fit. A faint smell of pipe-smoke and fireworks.', undefined, undefined, 3);
    const tx = cx, tz = -3.5;
    const table = new THREE.Group();
    table.add(cylMesh(0.32, 0.32, 0.03, this.oak, 0, 0.52, 0, 24));
    const stem = turned([[0.05, 0], [0.09, 0.02], [0.04, 0.1], [0.06, 0.25], [0.035, 0.4], [0.05, 0.5]], this.oak, 14);
    table.add(stem);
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
    // a bookcase beside the dining doorway, a basket of knitting, a stack on the floor
    const shelves = bookcase(this.oak, 1.3, 4, 1.65);
    shelves.position.set(-9 + T / 2 + 0.2, 0, -1.4);
    shelves.rotation.y = Math.PI / 2;
    s.add(shelves);
    this.colliders.push(box(-9 + T / 2 + 0.2, -1.4, 0.4, 1.4));
    this.look(shelves, 'The bookshelves', 'Elvish grammars, a history of the Shire in six volumes, maps that do not agree with each other, and three copies of a book about dwarves that Bilbo keeps meaning to return.', undefined, undefined, 3);
    const stack = bookStackDetailed(5);
    stack.position.set(cx + 1.9, 0, -2.0);
    s.add(stack);
    // the writing desk under the window, and the chair you sit in
    this.desk(cx, -1.15);
  }

  /** The desk under the parlour window, with everything on it. */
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
    const deskLight = new THREE.PointLight('#ffc070', 4, 4, 2);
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

  private dining(): void {
    const s = this.scene;
    const cx = -11.75, cz = -2.5;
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
    // laid for supper: plates, mugs, a loaf, cheese, a jug, candles down the middle
    for (let i = 0; i < 6; i++) {
      const x = cx - 1.1 + (i % 3) * 1.1, z = cz + (i < 3 ? 0.3 : -0.3);
      const p = plate(['#2f5aa0', '#8a2a22', '#3f7a2a'][i % 3], 0.1);
      p.position.set(x, 0.775, z);
      s.add(p);
      const mug = turned([[0.03, 0], [0.034, 0.03], [0.032, 0.08]], mat(i % 2 ? '#5a6a4a' : '#8a6a3a', { roughness: 0.6 }), 12);
      mug.position.set(x + 0.18, 0.77, z + (i < 3 ? 0.12 : -0.12));
      s.add(mug);
    }
    [-0.9, 0, 0.9].forEach((dx) => {
      const c = candlestick();
      c.position.set(cx + dx, 0.77, cz);
      s.add(c);
      this.flames.push(c.getObjectByName('flame')!);
    });
    const light = new THREE.PointLight('#ffc070', 6, 7, 2);
    light.position.set(cx, 1.3, cz);
    s.add(light);
    const loaf = sphereMesh(0.12, mat('#b27a3a', { roughness: 1 }), cx - 0.4, 0.83, cz, 12);
    loaf.scale.set(1.4, 0.6, 0.8);
    s.add(loaf);
    s.add(cylMesh(0.09, 0.09, 0.07, mat('#e9c76a', { roughness: 0.8 }), cx + 0.45, 0.81, cz, 16));
    const jug = turned([[0.04, 0], [0.07, 0.04], [0.075, 0.14], [0.05, 0.2], [0.055, 0.22]], mat('#4a6a8a', { roughness: 0.5 }), 14);
    jug.position.set(cx + 1.2, 0.77, cz + 0.1);
    s.add(jug);
    this.look(table, 'The dining table', 'Laid for a quiet supper for one, which is to say for two, in case. Thirteen dwarves once sat at it, and the fourteenth stood on it to sing about the plates.', undefined, undefined, 3.5);
    // the dresser against the inner wall, and a rug
    const dr = dresser(this.oak);
    dr.position.set(cx, 0, -4.6 + T / 2 + 0.26);
    s.add(dr);
    s.add(contactShadow(1.6, 0.5, cx, -4.3, 0.4));
    this.colliders.push(box(cx, -4.35, 1.65, 0.6));
    this.look(dr, 'The dresser', 'The good plates, the better plates, and the plates for dwarves. One row short since a certain evening, and nobody will say which.', undefined, undefined, 3);
    const rugMesh = new THREE.Mesh(new THREE.CircleGeometry(1.4, 40), new THREE.MeshStandardMaterial({ map: rug(['#2f5a3a', '#e4d6b4', '#8a2a22', '#3a5a3a']), roughness: 1, transparent: true }));
    rugMesh.rotation.x = -Math.PI / 2;
    rugMesh.position.set(cx, 0.012, cz);
    rugMesh.receiveShadow = true;
    s.add(rugMesh);
    // a sideboard under the window with the cakes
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

  private kitchen(): void {
    const s = this.scene;
    const cx = -17.25;
    // the range: a brick hearth with an oven door, a kettle and pots, and a fire in it
    const range = new THREE.Group();
    range.add(slab(2.0, 1.0, 0.7, this.brickMat, 0, 0.5, 0));
    range.add(slab(2.1, 0.06, 0.8, mat('#4a4a4a', { roughness: 0.8 }), 0, 1.03, 0));
    range.add(slab(0.8, 0.6, 0.05, mat('#15100c'), -0.4, 0.45, 0.36));
    const oven = boxMesh(0.5, 0.4, 0.04, IRON, 0.5, 0.5, 0.37);
    range.add(oven, sphereMesh(0.02, BRASS, 0.7, 0.5, 0.4, 8));
    const hoodK = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 1.0, 0.7, 4, 1, true), this.brickMat);
    hoodK.rotation.y = Math.PI / 4;
    hoodK.position.set(0, 1.9, -0.05);
    hoodK.scale.set(1.3, 1, 0.5);
    range.add(hoodK);
    range.add(slab(0.7, 0.5, 0.5, this.brickMat, 0, 2.5, -0.1));
    range.add(boxMesh(2.0, 0.06, 0.3, OAK, 0, 1.5, 0.3));
    for (let i = 0; i < 4; i++) {
      const pot = turned([[0.05 + i * 0.01, 0], [0.08 + i * 0.01, 0.05], [0.07 + i * 0.01, 0.12]], i % 2 ? IRON : mat('#b87333', { roughness: 0.5, metalness: 0.4 }), 12);
      pot.position.set(-0.8 + i * 0.5, 1.06, 0.1);
      range.add(pot);
    }
    range.position.set(cx, 0, -4.6 + T / 2 + 0.35);
    s.add(range);
    this.rangeFire.group.position.set(cx - 0.4, 0.2, -4.6 + T / 2 + 0.6);
    this.rangeFire.group.scale.set(0.6, 0.7, 0.6);
    s.add(this.rangeFire.group);
    this.colliders.push(box(cx, -4.25, 2.1, 0.8));
    this.look(range, 'The kitchen range', 'A fire under the hob, an oven for the seed cakes, and four pots on the go. The kettle is never off it, which is the first rule of a hobbit kitchen.', undefined, undefined, 3.5);
    // the work table in the middle, with vegetables and a knife
    const work = new THREE.Group();
    work.add(boxMesh(1.6, 0.06, 0.8, this.oak, 0, 0.82, 0));
    [[-0.7, -0.3], [0.7, -0.3], [-0.7, 0.3], [0.7, 0.3]].forEach(([x, z]) => { const l = turnedLeg(0.8, 0.03, this.oak); l.position.set(x, 0, z); work.add(l); });
    work.add(boxMesh(1.4, 0.05, 0.6, this.oak, 0, 0.25, 0));
    work.add(cylMesh(0.15, 0.17, 0.04, mat('#d8c8a0', { roughness: 1 }), -0.4, 0.87, 0, 16));
    [0, 1, 2, 3].forEach((i) => work.add(sphereMesh(0.045, mat(i % 2 ? '#c8a040' : '#d87a3a', { roughness: 0.9 }), -0.4 + Math.cos(i * 1.6) * 0.08, 0.9, Math.sin(i * 1.6) * 0.08, 10)));
    work.add(boxMesh(0.18, 0.004, 0.03, IRON, 0.2, 0.86, 0.1), boxMesh(0.08, 0.02, 0.025, DARK_WOOD, 0.33, 0.86, 0.1));
    const cabbage = sphereMesh(0.13, mat('#9bc47a', { roughness: 1 }), 0.5, 0.95, -0.15, 12);
    work.add(cabbage);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const l = sphereMesh(0.11, mat('#6fa052', { roughness: 1 }), 0.5 + Math.cos(a) * 0.12, 0.9, -0.15 + Math.sin(a) * 0.12, 8);
      l.scale.set(1, 0.4, 0.7);
      work.add(l);
    }
    work.position.set(cx, 0, -2.5);
    shadowed(work);
    s.add(work);
    s.add(contactShadow(1.6, 0.8, cx, -2.5, 0.4));
    this.colliders.push(box(cx, -2.5, 1.7, 0.9));
    this.look(work, 'The kitchen table', 'Potatoes, onions, a cabbage and the good knife. Supper is being thought about, which with hobbits is most of the day.', undefined, undefined, 3);
    // pots and herbs hanging from a beam, shelves of jars, a sink under the window
    const beam = boxMesh(3.0, 0.08, 0.08, DARK_WOOD, cx, 1.7, -2.5);
    s.add(beam);
    for (let i = 0; i < 6; i++) {
      const x = cx - 1.25 + i * 0.5;
      s.add(cylMesh(0.004, 0.004, 0.2, IRON, x, 1.55, -2.5, 4));
      if (i % 2) {
        const pan = turned([[0.02, 0], [0.09, 0.01], [0.1, 0.06]], mat('#b87333', { roughness: 0.5, metalness: 0.4 }), 14);
        pan.position.set(x, 1.4, -2.5);
        s.add(pan);
      } else {
        const bunch = new THREE.Group();
        for (let k = 0; k < 5; k++) bunch.add(sphereMesh(0.03, mat(k % 2 ? '#7a8a4a' : '#c8a040', { roughness: 1 }), (Math.random() - 0.5) * 0.06, 0.08 - k * 0.04, (Math.random() - 0.5) * 0.06, 6));
        bunch.position.set(x, 1.4, -2.5);
        s.add(bunch);
      }
    }
    const shelfX = -20 + T / 2 + 0.16;
    [0.6, 1.0, 1.4].forEach((y, row) => {
      s.add(boxMesh(0.3, 0.03, 3.6, this.oak, shelfX, y, -2.5));
      for (let i = 0; i < 9; i++) {
        const z = -4.2 + i * 0.42;
        const jar = cylMesh(0.05, 0.055, 0.14 - row * 0.02, [mat('#7a4a2a', { roughness: 0.4 }), new THREE.MeshStandardMaterial({ color: '#a8c0a0', roughness: 0.2, transparent: true, opacity: 0.6 }), mat('#c8a040', { roughness: 0.5 })][(i + row) % 3], shelfX, y + 0.085, z, 12);
        s.add(jar);
        s.add(cylMesh(0.052, 0.052, 0.02, mat('#eadfc4', { roughness: 1 }), shelfX, y + 0.16 - row * 0.02, z, 12));
      }
    });
    this.colliders.push(box(shelfX, -2.5, 0.35, 3.7));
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
    const light = new THREE.PointLight('#ffc070', 6, 7, 2);
    light.position.set(cx, 1.6, -2.0);
    s.add(light);
    // a string of onions by the larder way, and a ham
    for (let k = 0; k < 6; k++) s.add(sphereMesh(0.045, mat('#d8a860', { roughness: 0.9 }), -14.7, 1.5 - k * 0.09, -4.0 + (k % 2) * 0.02, 8));
  }

  private library(): void {
    const s = this.scene;
    const cx = 5.2;
    // books on two walls, a map table, the chest with the sword, an armchair with a reading candle
    const shelvesA = bookcase(this.oak, 2.2, 4, 1.65);
    shelvesA.position.set(8 - T / 2 - 0.2, 0, -2.5);
    shelvesA.rotation.y = -Math.PI / 2;
    s.add(shelvesA);
    this.colliders.push(box(8 - T / 2 - 0.2, -2.5, 0.4, 2.3));
    const shelvesB = bookcase(this.oak, 2.6, 4, 1.65);
    shelvesB.position.set(cx + 0.6, 0, -4.6 + T / 2 + 0.2);
    s.add(shelvesB);
    this.colliders.push(box(cx + 0.6, -4.35, 2.7, 0.4));
    this.look(shelvesA, 'The library', 'Every book in the Westfarthing with a map in it, and a great many without. The Elvish ones are on the top shelf, where the Sackville-Bagginses cannot reach.', undefined, undefined, 3);
    this.look(shelvesB, 'More books', 'Histories of the Shire, almanacs of the weather, a treatise on pipe-weed, and the family tree of the Tooks, which takes up two volumes and is not finished.', undefined, undefined, 3);
    const mapTable = new THREE.Group();
    mapTable.add(boxMesh(1.4, 0.05, 0.9, this.oak, 0, 0.8, 0));
    [[-0.6, -0.35], [0.6, -0.35], [-0.6, 0.35], [0.6, 0.35]].forEach(([x, z]) => { const l = turnedLeg(0.78, 0.03, this.oak); l.position.set(x, 0, z); mapTable.add(l); });
    mapTable.add(boxMesh(1.2, 0.04, 0.7, this.oak, 0, 0.3, 0));
    const bigMap = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.75), mat('#ffffff', { map: shireMap(), roughness: 0.95 }));
    bigMap.rotation.x = -Math.PI / 2;
    bigMap.position.y = 0.828;
    mapTable.add(bigMap);
    // a magnifying glass, a compass, dividers, a candle
    const glassRing = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 8, 24), BRASS);
    glassRing.rotation.x = Math.PI / 2;
    glassRing.position.set(0.3, 0.84, 0.15);
    mapTable.add(glassRing, cylMesh(0.008, 0.01, 0.12, DARK_WOOD, 0.4, 0.84, 0.15, 8).rotateZ(Math.PI / 2));
    const compass = cylMesh(0.05, 0.05, 0.02, BRASS, -0.4, 0.84, -0.2, 16);
    mapTable.add(compass, boxMesh(0.003, 0.004, 0.06, IRON, -0.4, 0.855, -0.2));
    mapTable.position.set(cx - 0.6, 0, -2.3);
    mapTable.rotation.y = 0.15;
    shadowed(mapTable);
    s.add(mapTable);
    s.add(contactShadow(1.4, 0.9, cx - 0.6, -2.3, 0.4));
    this.colliders.push(box(cx - 0.6, -2.3, 1.5, 1.0));
    this.look(mapTable, 'The map table', 'The Shire, the Wild, and the Lonely Mountain, under a glass. Bilbo has drawn the road he took in red, and the road home in a different red.', undefined, undefined, 3);
    const c = candlestick();
    c.position.set(cx - 1.1, 0.825, -2.0);
    s.add(c);
    this.flames.push(c.getObjectByName('flame')!);
    const light = new THREE.PointLight('#ffc070', 6, 7, 2);
    light.position.set(cx, 1.5, -2.5);
    s.add(light);
    const chair = armchair('#4a3a5a');
    chair.position.set(cx + 1.6, 0, -1.3);
    chair.rotation.y = Math.PI * 0.75;
    s.add(chair);
    s.add(contactShadow(0.9, 0.9, cx + 1.6, -1.3));
    this.colliders.push(box(cx + 1.6, -1.3, 0.85, 0.85));
    const chest = new THREE.Group();
    chest.add(boxMesh(0.7, 0.4, 0.42, DARK_WOOD, 0, 0.2, 0));
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.7, 16, 1, false, 0, Math.PI), DARK_WOOD);
    lid.rotation.z = Math.PI / 2;
    lid.position.y = 0.4;
    chest.add(lid);
    [-0.25, 0.25].forEach((x) => chest.add(boxMesh(0.05, 0.42, 0.44, IRON, x, 0.2, 0)));
    chest.add(boxMesh(0.08, 0.1, 0.02, BRASS, 0, 0.36, 0.22));
    chest.position.set(2.4 + T / 2 + 0.45, 0, -3.8);
    chest.rotation.y = 0.3;
    shadowed(chest);
    s.add(chest);
    this.colliders.push(box(2.4 + T / 2 + 0.45, -3.8, 0.85, 0.6));
    this.look(chest, 'An old chest', 'Inside, under a travelling blanket: a small sword that once glowed blue when goblins were near, and a shirt of silver rings folded up like nothing at all. He is not sure he should have either.', undefined, undefined, 3);
    const stack = bookStackDetailed(4);
    stack.position.set(cx + 1.2, 0, -2.6);
    s.add(stack);
    // the pipe rack by the window
    const rack = new THREE.Group();
    rack.add(boxMesh(0.4, 0.06, 0.08, this.oak, 0, 0, 0));
    for (let i = 0; i < 4; i++) {
      const p = pipe();
      p.position.set(-0.15 + i * 0.1, 0.04, 0);
      p.rotation.z = Math.PI / 2 - 0.3;
      rack.add(p);
    }
    rack.position.set(cx - 1.8, 1.0, -0.4 - T / 2 - 0.08);
    s.add(rack);
    this.look(rack, 'The pipe rack', 'Four pipes, one of them a dwarf’s, one of them a wizard’s, and one that is never spoken of.', undefined, undefined, 2.5);
  }

  private passage(): void {
    const s = this.scene;
    const runner = new THREE.Mesh(new THREE.PlaneGeometry(26, 0.9), mat('#7a2e22', { roughness: 1 }));
    runner.rotation.x = -Math.PI / 2;
    runner.position.set(-6, 0.012, -5.6);
    runner.receiveShadow = true;
    s.add(runner);
    // candle sconces along the back wall, a bench, pictures
    for (let x = -18; x <= 6; x += 4) {
      const sconce = new THREE.Group();
      sconce.add(boxMesh(0.08, 0.14, 0.03, BRASS, 0, 0, 0), cylMesh(0.03, 0.035, 0.02, BRASS, 0, -0.03, 0.06, 10));
      const c = candle(0.09);
      c.position.set(0, -0.02, 0.06);
      sconce.add(c);
      this.flames.push(c.getObjectByName('flame')!);
      sconce.position.set(x, 1.25, -6.6 + T / 2 + 0.02);
      s.add(sconce);
      const light = new THREE.PointLight('#ffc070', 2.2, 5, 2);
      light.position.set(x, 1.35, -6.2);
      s.add(light);
    }
    const bench = new THREE.Group();
    bench.add(boxMesh(1.2, 0.05, 0.36, this.oak, 0, 0.42, 0));
    [-0.5, 0.5].forEach((x) => bench.add(boxMesh(0.06, 0.4, 0.32, this.oak, x, 0.2, 0)));
    bench.position.set(-12, 0, -6.6 + T / 2 + 0.22);
    s.add(bench);
    this.colliders.push(box(-12, -6.2, 1.25, 0.4));
    // the cellar door at the far west end, and the wardrobe door, both shut
    const cellar = roundDoor(0.62, true);
    (cellar.children[0] as THREE.Mesh).material = mat('#5a3a1e', { roughness: 0.85 });
    cellar.position.set(-20 + T / 2 + 0.05, 0.75, -5.6);
    cellar.rotation.y = Math.PI / 2;
    s.add(cellar);
    this.look(cellar, 'The cellar door', 'Steps down to the cellars: the Old Winyards, the beer barrels, and whatever it was Bilbo brought back in the chest that he would not have in the house.', undefined, undefined, 2.5);
    const wardrobe = roundDoor(0.6, true);
    (wardrobe.children[0] as THREE.Mesh).material = mat('#8a6a2a', { roughness: 0.85 });
    wardrobe.position.set(6.9, 0.72, -6.6 + T / 2 + 0.04);
    s.add(wardrobe);
    this.look(wardrobe, 'A door that will not open', 'A wardrobe: a whole room devoted to clothes, as hobbits of means have. Waistcoats mostly, in every colour but the one he wanted.', undefined, undefined, 2.5);
    // a wizard's staff left in a corner of the passage
    const staff = cylMesh(0.02, 0.028, 1.9, mat('#6a5a4a', { roughness: 1 }), 0.9, 0.95, -6.5, 8);
    staff.rotation.z = 0.08;
    s.add(staff);
    this.look(staff, 'A staff', 'Gnarled, taller than the passage is high, and left leaning in the corner by someone who said he would not be staying. He stayed to supper.', undefined, undefined, 2.5);
  }

  private bedrooms(): void {
    const s = this.scene;
    const bed = (cx: number, cz: number, quilt: string, best: boolean, alongX = false) => {
      const g = new THREE.Group();
      g.add(boxMesh(1.3, 0.3, 1.9, this.oak, 0, 0.3, 0));
      [[-0.6, -0.9], [0.6, -0.9], [-0.6, 0.9], [0.6, 0.9]].forEach(([x, z], i) => {
        const post = turned([[0.04, 0], [0.05, 0.1], [0.035, i < 2 ? 1.1 : 0.6], [0.05, i < 2 ? 1.2 : 0.7]], this.oak, 10);
        post.position.set(x, 0, z);
        g.add(post);
      });
      g.add(boxMesh(1.3, 0.5, 0.05, this.oak, 0, 0.85, -0.92));
      g.add(boxMesh(1.2, 0.18, 1.8, mat('#e8e0d0', { roughness: 1 }), 0, 0.54, 0));
      g.add(boxMesh(1.22, 0.1, 1.3, mat(quilt, { roughness: 1 }), 0, 0.66, 0.25));
      [-0.3, 0.3].forEach((x) => { const pillow = boxMesh(0.5, 0.12, 0.3, mat('#f2ead8', { roughness: 1 }), x, 0.68, -0.65); pillow.rotation.y = x * 0.2; g.add(pillow); });
      if (best) {
        const spread = boxMesh(1.3, 0.03, 0.6, mat('#8a2a22', { roughness: 1 }), 0, 0.72, 0.6);
        g.add(spread);
      }
      g.position.set(cx, 0, cz);
      if (alongX) g.rotation.y = Math.PI / 2;
      shadowed(g);
      s.add(g);
      s.add(contactShadow(alongX ? 1.9 : 1.3, alongX ? 1.3 : 1.9, cx, cz, 0.4));
      this.colliders.push(alongX ? box(cx, cz, 2.0, 1.4) : box(cx, cz, 1.4, 2.0));
      return g;
    };
    const b1 = bed(-5.85, -8.3, '#3a5a3a', true, true);
    this.look(b1, 'Bilbo’s bed', 'A good bed, with the quilt his mother made and three pillows, because one is for reading. The slippers are where he can find them in the dark.', undefined, undefined, 3);
    const nightstand = new THREE.Group();
    nightstand.add(boxMesh(0.4, 0.5, 0.4, this.oak, 0, 0.25, 0), boxMesh(0.44, 0.03, 0.44, DARK_WOOD, 0, 0.515, 0), sphereMesh(0.012, BRASS, 0, 0.3, 0.21, 8));
    const c = candlestick();
    c.position.set(0.08, 0.53, 0.05);
    nightstand.add(c);
    this.flames.push(c.getObjectByName('flame')!);
    const nb = bookStackDetailed(2);
    nb.position.set(-0.1, 0.53, -0.05);
    nightstand.add(nb);
    nightstand.position.set(-6.5, 0, -9.55);
    s.add(nightstand);
    this.colliders.push(box(-6.5, -9.55, 0.45, 0.45));
    const bedLight = new THREE.PointLight('#ffc070', 3.5, 6, 2);
    bedLight.position.set(-6.3, 1.0, -9.2);
    s.add(bedLight);
    [-0.1, 0.12].forEach((dz) => { const slipper = boxMesh(0.22, 0.05, 0.1, mat('#7a2e22', { roughness: 1 }), -5.6, 0.025, -7.45 + dz); s.add(slipper); });
    const chestB = boxMesh(0.45, 0.45, 1.0, DARK_WOOD, -4.55, 0.225, -8.3);
    s.add(chestB, boxMesh(0.02, 0.1, 0.08, BRASS, -4.32, 0.4, -8.3));
    this.colliders.push(box(-4.55, -8.3, 0.5, 1.05));
    const rugB = new THREE.Mesh(new THREE.CircleGeometry(0.8, 32), new THREE.MeshStandardMaterial({ map: rug(['#5a4a7a', '#e4d6b4', '#3a3a5a', '#8a7a9a']), roughness: 1, transparent: true }));
    rugB.rotation.x = -Math.PI / 2;
    rugB.position.set(-3.5, 0.012, -8.6);
    s.add(rugB);
    const mirror = new THREE.Group();
    mirror.add(new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.03, 8, 32), BRASS), new THREE.Mesh(new THREE.CircleGeometry(0.24, 32), new THREE.MeshStandardMaterial({ color: '#c8d0d8', roughness: 0.1, metalness: 0.6 })));
    mirror.position.set(-2.4 - T / 2 - 0.04, 1.2, -8.3);
    mirror.rotation.y = -Math.PI / 2;
    s.add(mirror);
    this.look(mirror, 'A looking-glass', 'Round, like everything here. A hobbit looks into it in the morning and sees mostly breakfast.', undefined, undefined, 2.5);
    // the guest room, kept ready
    const b2 = bed(-9.7, -8.6, '#4a5a8a', false);
    this.look(b2, 'The guest bed', 'Made up and kept made up. Nobody has slept in it since a Took, who left it in a state, and the Took was eleven.', undefined, undefined, 3);
    const wash = new THREE.Group();
    wash.add(boxMesh(0.6, 0.8, 0.4, this.oak, 0, 0.4, 0));
    const basin = turned([[0.1, 0], [0.19, 0.03], [0.2, 0.1]], mat('#e8e2d0', { roughness: 0.4 }), 16);
    basin.position.set(0, 0.8, 0);
    wash.add(basin);
    const jug = turned([[0.05, 0], [0.08, 0.05], [0.07, 0.18], [0.06, 0.22]], mat('#e8e2d0', { roughness: 0.4 }), 14);
    jug.position.set(0, 0.82, 0);
    wash.add(jug);
    wash.position.set(-11.4, 0, -9.3);
    s.add(wash);
    this.colliders.push(box(-11.4, -9.3, 0.65, 0.45));
    const ch = chairWithHeart(this.oak, null);
    ch.position.set(-8.0, 0, -9.4);
    ch.rotation.y = Math.PI * 0.8;
    s.add(ch);
    this.colliders.push(post(-8.0, -9.4, 0.26));
    const guestLight = new THREE.PointLight('#ffc070', 2.5, 6, 2);
    guestLight.position.set(-9.7, 1.3, -8.3);
    s.add(guestLight);
  }

  private larder(): void {
    const s = this.scene;
    const cx = -13.8;
    const cheese = mat('#e9c76a', { roughness: 0.8 });
    const crust = mat('#b27a3a', { roughness: 0.9 });
    const jar = mat('#7a4a2a', { roughness: 0.4 });
    const glass = new THREE.MeshStandardMaterial({ color: '#a8c0a0', roughness: 0.2, transparent: true, opacity: 0.6 });
    [-15.2 + T / 2 + 0.17, -12.4 - T / 2 - 0.17].forEach((x, side) => {
      [0.45, 0.85, 1.25].forEach((y, row) => {
        s.add(boxMesh(0.3, 0.03, 2.2, this.oak, x, y, -8.0));
        for (let i = 0; i < 6; i++) {
          const z = -8.95 + i * 0.36;
          if ((row + side) % 3 === 0) s.add(cylMesh(0.08, 0.08, 0.07, i % 2 ? cheese : crust, x, y + 0.05, z, 14));
          else if ((row + side) % 3 === 1) s.add(cylMesh(0.04, 0.045, 0.14, i % 3 ? jar : glass, x, y + 0.085, z, 12));
          else {
            s.add(cylMesh(0.07, 0.075, 0.05, crust, x, y + 0.04, z, 14));
            if (i % 2) s.add(sphereMesh(0.03, mat('#c23a3a'), x, y + 0.08, z, 8));
          }
        }
      });
      this.colliders.push(box(x, -8.0, 0.36, 2.3));
    });
    [-8.6, -7.6].forEach((z) => {
      s.add(cylMesh(0.004, 0.004, 0.2, IRON, cx, 1.55, z, 4));
      const ham = sphereMesh(0.1, mat('#8a4a3a', { roughness: 0.9 }), cx, 1.35, z, 10);
      ham.scale.set(0.8, 1.3, 0.8);
      s.add(ham);
    });
    const sack = sphereMesh(0.28, mat('#d8ccb0', { roughness: 1 }), cx + 0.5, 0.26, -8.9, 10);
    sack.scale.set(1, 1.1, 0.8);
    s.add(sack);
    const barrel = cylMesh(0.24, 0.22, 0.6, OAK, cx - 0.5, 0.3, -8.9, 14);
    s.add(barrel);
    this.colliders.push(post(cx - 0.5, -8.9, 0.28), post(cx + 0.5, -8.9, 0.3));
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.25), mat('#ffffff', { map: signboard('LARDER', '#e9dcbb', '#3a2a1a', 'italic 48px Georgia, serif'), roughness: 1 }));
    sign.position.set(cx, 1.65, -6.6 - T / 2 - 0.02);
    sign.rotation.y = Math.PI;
    s.add(sign);
    this.look(sack, 'The larder', 'Seed cake, pork pie, three cheeses, apple tart, pickles, a cold chicken and two hams. Thirteen uninvited dwarves could clear it in an evening, and once did.', undefined, undefined, 3.5);
  }

  private bath(): void {
    const s = this.scene;
    const cx = 3.9;
    const copper = mat('#b87333', { roughness: 0.45, metalness: 0.4 });
    const tub = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.3, 0.5, 24, 1, true), copper);
    tub.scale.set(1.5, 1, 1);
    tub.position.set(cx, 0.3, -8.3);
    tub.material.side = THREE.DoubleSide;
    s.add(tub);
    s.add(cylMesh(0.32, 0.32, 0.02, copper, cx, 0.03, -8.3, 24));
    const water = new THREE.Mesh(new THREE.CircleGeometry(0.44, 24), new THREE.MeshStandardMaterial({ color: '#7aa0b8', roughness: 0.1, transparent: true, opacity: 0.7 }));
    water.rotation.x = -Math.PI / 2;
    water.scale.set(1.2, 1, 1);
    water.position.set(cx, 0.46, -8.3);
    s.add(water);
    this.colliders.push(box(cx, -8.3, 1.15, 0.8));
    const rail = boxMesh(0.8, 0.03, 0.03, BRASS, cx + 1.2, 1.1, -8.8);
    s.add(rail, boxMesh(0.5, 0.4, 0.02, mat('#e8e0d0', { roughness: 1 }), cx + 1.2, 0.9, -8.8));
    const stool = new THREE.Group();
    stool.add(cylMesh(0.15, 0.15, 0.03, this.oak, 0, 0.4, 0, 12));
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; stool.add(cylMesh(0.015, 0.02, 0.4, this.oak, Math.cos(a) * 0.1, 0.2, Math.sin(a) * 0.1, 8)); }
    stool.position.set(cx - 1.1, 0, -8.6);
    s.add(stool);
    const pail = turned([[0.1, 0], [0.13, 0.25]], IRON, 12);
    pail.position.set(cx - 1.0, 0, -7.6);
    s.add(pail);
    s.add(boxMesh(0.14, 0.05, 0.08, mat('#f2ead8', { roughness: 0.9 }), cx - 1.1, 0.44, -8.6));
    const light = new THREE.PointLight('#ffc070', 2.5, 5, 2);
    light.position.set(cx, 1.3, -8.0);
    s.add(light);
    const c = candlestick();
    c.position.set(cx + 1.2, 0, -7.2);
    c.position.y = 0;
    s.add(c);
    this.flames.push(c.getObjectByName('flame')!);
    this.look(tub, 'The bath', 'Copper, and hot, with a song about it that Bilbo wrote and sings in it, which is why the door is shut.', undefined, undefined, 3);
  }

  private look(object: THREE.Object3D, name: string, line: string, act?: string, onUse?: () => void, reach?: number): void {
    this.interactables.push({ object, name, line, act, onUse, reach });
  }
}

export { lantern };
