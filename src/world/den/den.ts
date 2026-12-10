import * as THREE from 'three';

import {
  BRASS, DARK_WOOD, IRON, OAK, archHole, bookStack, boxMesh, candle, candlestick, circleHole, contactShadow, cylMesh, lantern, mat,
  pipe, place, roundDoor, shadowed, slab, sphereMesh, vaultBeam, vaultCeiling, vaultProfile, wallShape,
} from '../build';
import { PALETTES } from '../palette';
import { bookRow, brick, mountainMap, parchment, plaster, rug, shireMap, signboard, windowView, wood } from '../textures';
import { Collider, Interactable, Seat, TimeOfDay, World, box, post } from '../types';
import { Fire } from './fire';

// Inside Bag End: the study with its fire, desk and books, the long hall to the round front door,
// and a pantry off the study. Everything is hobbit-sized, which is to say a wizard would stoop.

export type DenHooks = { door(): void; sit(): void; say(text: string): void };

// the study
const W = 7, D = 5, WALL = 1.6, PEAK = 2.35;
// the hall, running north (-z) from the study to the front door
const HX = 1.4, HW = 1.6, HZ0 = -D / 2, HZ1 = -7.2, HWALL = 1.0, HPEAK = 1.55;
// the pantry, west of the study
const PX0 = -W / 2, PX1 = -W / 2 - 1.3, PZ = -1.2, PW = 1.4;

export class Den implements World {
  readonly scene = new THREE.Scene();
  readonly place = 'the study';
  readonly colliders: Collider[] = [];
  readonly interactables: Interactable[] = [];
  readonly spawn = { position: new THREE.Vector3(HX, 0, -5.8), yaw: Math.PI };
  readonly deskSeat: Seat = { eye: new THREE.Vector3(-1.5, 0.95, 0.98), look: new THREE.Vector3(-1.5, 0.62, 1.75) };
  private fire = new Fire();
  private flames: THREE.Object3D[] = [];
  private windowLight = new THREE.SpotLight('#ffd08a', 90, 14, 0.13, 0.6, 1.2);
  private daylight = new THREE.DirectionalLight('#ffd08a', 0.5);
  private windowGlow: THREE.MeshBasicMaterial;
  private hemi = new THREE.HemisphereLight('#ffe2b8', '#3a2414', 0.22);
  private clockHand: THREE.Mesh | null = null;
  private envelopeGlint: THREE.Mesh | null = null;
  private night = 0;
  private doorPivot = new THREE.Group();
  private doorOpen = 0;
  private doorTarget = 0;
  private motes: THREE.Points | null = null;

  constructor(private hooks: DenHooks) {
    const s = this.scene;
    s.background = new THREE.Color('#0a0604');
    s.add(this.hemi);
    // a cool rim from the hall end, so the furniture stands off the walls
    const rim = new THREE.DirectionalLight('#9fb8d8', 0.35);
    rim.position.set(2, 2, -6);
    s.add(rim);
    this.windowGlow = new THREE.MeshBasicMaterial({ map: windowView('#9fb8d8', '#5d8a3a', '#e8c9a0') });
    this.buildStudy();
    this.buildHall();
    this.buildPantry();
    this.furnish();
    this.setLight('golden');
  }

  floorAt(): number { return 0; }

  clamp(p: THREE.Vector3): void {
    const m = 0.3;
    const rooms = [
      { x0: -W / 2 + m, x1: W / 2 + 0.0, z0: -D / 2 + m, z1: D / 2 - m },
      { x0: HX - HW / 2 + m, x1: HX + HW / 2 - m, z0: HZ1 + m, z1: HZ0 + m + 0.1 },
      { x0: PX1 + m, x1: PX0 + m + 0.1, z0: PZ - PW / 2 + m, z1: PZ + PW / 2 - m },
    ];
    let best: { d: number; x: number; z: number } | null = null;
    for (const r of rooms) {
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
    this.windowLight.color.copy(pal.windowLight);
    this.windowLight.intensity = pal.windowIntensity * 16;
    this.daylight.color.copy(pal.windowLight);
    this.daylight.intensity = pal.windowIntensity * 0.18;
    this.windowGlow.map = windowView('#' + pal.sky.getHexString(), t === 'night' ? '#16281a' : '#5d8a3a', '#' + pal.horizon.getHexString());
    this.windowGlow.needsUpdate = true;
    this.hemi.intensity = t === 'night' ? 0.1 : 0.22;
  }

  openDoor(): void { this.doorTarget = 1; }
  shutDoor(): void { this.doorTarget = 0; this.doorOpen = 0; this.doorPivot.rotation.y = 0; }

  update(dt: number, time: number): void {
    this.fire.update(dt, time);
    if (this.doorOpen !== this.doorTarget) {
      this.doorOpen = THREE.MathUtils.clamp(this.doorOpen + (this.doorTarget ? dt * 1.4 : -dt * 3), 0, 1);
      const k = 1 - Math.pow(1 - this.doorOpen, 3);
      this.doorPivot.rotation.y = -1.75 * k;
    }
    if (this.motes) {
      const p = this.motes.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        p.setX(i, p.getX(i) + Math.sin(time * 0.3 + i) * 0.00025);
        p.setY(i, p.getY(i) + Math.cos(time * 0.2 + i * 1.7) * 0.0002 - 0.00006);
        if (p.getY(i) < 0.5) p.setY(i, 1.7);
      }
      p.needsUpdate = true;
    }
    this.flames.forEach((f, i) => {
      const k = 1 + Math.sin(time * 11 + i * 2.1) * 0.12 + Math.sin(time * 27 + i) * 0.06;
      f.scale.set(k, 1.8 * k, k);
    });
    if (this.envelopeGlint) (this.envelopeGlint.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.3 + Math.sin(time * 1.3) * 0.25 + this.night * 0.4;
  }

  // ---------------------------------------------------------------- the rooms

  private buildStudy(): void {
    const s = this.scene;
    const floorTex = wood('#8a5a2e', '#4e2e14', 7, 1);
    floorTex.repeat.set(3, 2);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), mat('#ffffff', { map: floorTex, roughness: 0.75 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    s.add(floor);

    const plasterMat = mat('#ffffff', { map: plaster('#e9dcc2'), roughness: 1, side: THREE.DoubleSide });
    const profile = vaultProfile(D, WALL, PEAK);
    const ceiling = vaultCeiling(profile, W, plasterMat);
    ceiling.rotation.y = Math.PI / 2;
    s.add(ceiling);
    // beams across the vault, a ridge along it, and the plates where walls meet ceiling
    for (let x = -3; x <= 3; x += 1.5) {
      const beam = vaultBeam(profile, DARK_WOOD, 0.075);
      beam.rotation.y = Math.PI / 2;
      beam.position.x = x;
      s.add(beam);
    }
    s.add(boxMesh(W, 0.1, 0.1, DARK_WOOD, 0, PEAK - 0.08, 0));
    s.add(boxMesh(W, 0.12, 0.14, DARK_WOOD, 0, WALL + 0.02, -D / 2 + 0.07));
    s.add(boxMesh(W, 0.12, 0.14, DARK_WOOD, 0, WALL + 0.02, D / 2 - 0.07));

    // the long walls: panelled below, plaster above. South has the round window; north the hall arch.
    const south = new THREE.Mesh(new THREE.ShapeGeometry(wallShape(W, WALL, [circleHole(1.5, 1.2, 0.36)])), plasterMat);
    south.position.z = D / 2;
    south.rotation.y = Math.PI;
    south.receiveShadow = true;
    s.add(south);
    const north = new THREE.Mesh(new THREE.ShapeGeometry(wallShape(W, WALL, [archHole(HX, HW, 0.95, HPEAK)])), plasterMat);
    north.position.z = -D / 2;
    north.receiveShadow = true;
    s.add(north);
    this.wainscot(W, 0.95, 0, -D / 2 + 0.02, 0, [[-HX - HW / 2 - 0.1, -HX + HW / 2 + 0.1]], true);
    this.wainscot(W, 0.95, 0, D / 2 - 0.02, Math.PI);

    // the end walls follow the vault's profile. East holds the fireplace; west the pantry door.
    const top = profile.map((p) => new THREE.Vector2(-p.x, p.y)).reverse();
    const west = new THREE.Mesh(new THREE.ShapeGeometry(wallShape(D, WALL, [archHole(-PZ, 1.1, 0.9, 1.4)], top)), plasterMat);
    west.position.x = -W / 2;
    west.rotation.y = Math.PI / 2;
    west.receiveShadow = true;
    s.add(west);
    this.wainscot(D, 0.95, -W / 2 + 0.02, 0, Math.PI / 2, [[-PZ - 0.65, -PZ + 0.65]]);
    const east = new THREE.Mesh(new THREE.ShapeGeometry(wallShape(D, WALL, [], top)), plasterMat);
    east.position.x = W / 2;
    east.rotation.y = -Math.PI / 2;
    east.receiveShadow = true;
    s.add(east);
    this.wainscot(D, 0.95, W / 2 - 0.02, 0, -Math.PI / 2, [[-0.3, 1.3]]);

    // the round window, its frame, what lies beyond it, and the light that comes through
    const frame = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.04, 10, 40), DARK_WOOD);
    frame.position.set(-1.5, 1.2, D / 2 - 0.02);
    s.add(frame);
    s.add(boxMesh(0.72, 0.03, 0.03, DARK_WOOD, -1.5, 1.2, D / 2 - 0.02));
    s.add(boxMesh(0.03, 0.72, 0.03, DARK_WOOD, -1.5, 1.2, D / 2 - 0.02));
    const view = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), this.windowGlow);
    view.position.set(-1.5, 1.2, D / 2 + 0.5);
    view.rotation.y = Math.PI;
    s.add(view);
    const sill = boxMesh(0.95, 0.05, 0.14, DARK_WOOD, -1.5, 0.82, D / 2 - 0.07);
    s.add(sill);
    this.windowLight.position.set(-1.7, 2.2, D / 2 + 3.2);
    this.windowLight.target.position.set(-1.5, 0.5, 0.6);
    this.windowLight.castShadow = true;
    this.windowLight.shadow.mapSize.set(1024, 1024);
    this.windowLight.shadow.bias = -0.002;
    this.windowLight.shadow.normalBias = 0.03;
    s.add(this.windowLight, this.windowLight.target);
    this.daylight.position.set(-1.7, 2.2, D / 2 + 3.2);
    this.daylight.target.position.set(-1.5, 0.5, 0.6);
    s.add(this.daylight, this.daylight.target);
    // and a curtain tied back each side
    const cloth = mat('#7a3b2a', { roughness: 1 });
    [-2.05, -0.95].forEach((x) => {
      const c = cylMesh(0.07, 0.1, 0.9, cloth, x, 1.2, D / 2 - 0.1, 10);
      c.scale.z = 0.5;
      s.add(c);
    });

    // dust turning in the light from the window
    const n = 160;
    const dust = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      dust[i * 3] = -2.4 + Math.random() * 1.8;
      dust[i * 3 + 1] = 0.5 + Math.random() * 1.2;
      dust[i * 3 + 2] = 0.6 + Math.random() * 1.9;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dust, 3));
    this.motes = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: '#ffe2b0', size: 0.012, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.motes.raycast = () => {};
    s.add(this.motes);
    this.look(view, 'The window', 'The Party Field, the Water and the Hill beyond. The best view in the Shire, and Bilbo would know; he has looked at it for sixty years.', undefined, undefined, 3.5);
  }

  /** Wooden panelling along the bottom of a wall, with gaps left for doorways. */
  private wainscot(length: number, height: number, x: number, z: number, ry: number, gaps: [number, number][] = [], mirror = false): void {
    const g = new THREE.Group();
    const panelTex = wood('#6e4322', '#3e2410', 1, 1);
    panelTex.repeat.set(1, 1);
    const panel = mat('#ffffff', { map: panelTex, roughness: 0.8 });
    const rail = DARK_WOOD;
    let runs: [number, number][] = [[-length / 2, length / 2]];
    for (const [a, b] of gaps) {
      const next: [number, number][] = [];
      for (const [x0, x1] of runs) {
        if (b <= x0 || a >= x1) next.push([x0, x1]);
        else {
          if (a > x0) next.push([x0, a]);
          if (b < x1) next.push([b, x1]);
        }
      }
      runs = next;
    }
    for (const [x0, x1] of runs) {
      const len = x1 - x0;
      const mid = (x0 + x1) / 2;
      g.add(slab(len, height, 0.03, panel, mid, height / 2, 0));
      g.add(boxMesh(len, 0.06, 0.05, rail, mid, height - 0.03, 0.01));
      g.add(boxMesh(len, 0.08, 0.05, rail, mid, 0.04, 0.01));
      for (let px = x0 + 0.5; px < x1 - 0.1; px += 0.5) g.add(boxMesh(0.04, height - 0.1, 0.045, rail, px, height / 2, 0.01));
    }
    if (mirror) g.scale.x = -1;
    g.position.set(x, 0, z);
    g.rotation.y = ry;
    this.scene.add(g);
  }

  private buildHall(): void {
    const s = this.scene;
    const len = HZ0 - HZ1;
    const zc = (HZ0 + HZ1) / 2;
    const floorTex = wood('#8a5a2e', '#4e2e14', 5, 1);
    floorTex.repeat.set(1, 2);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(HW, len), mat('#ffffff', { map: floorTex, roughness: 0.75 }));
    floor.rotation.x = -Math.PI / 2;
    floor.rotation.z = Math.PI / 2;
    floor.position.set(HX, 0.001, zc);
    floor.receiveShadow = true;
    s.add(floor);
    const plasterMat = mat('#ffffff', { map: plaster('#dfcfab'), roughness: 1 });
    const profile = vaultProfile(HW, HWALL, HPEAK);
    const ceiling = vaultCeiling(profile, len, plasterMat);
    ceiling.position.set(HX, 0, zc);
    s.add(ceiling);
    for (let z = HZ0 - 0.9; z > HZ1 + 0.3; z -= 1.1) {
      const beam = vaultBeam(profile, DARK_WOOD, 0.065);
      beam.position.set(HX, 0, z);
      s.add(beam);
    }
    // the side walls, panelled all the way up
    const panelTex = wood('#6e4322', '#3e2410', 1, 1);
    const panel = mat('#ffffff', { map: panelTex, roughness: 0.8 });
    [HX - HW / 2, HX + HW / 2].forEach((x, i) => {
      const w = slab(0.04, HWALL, len, panel, x, HWALL / 2, zc);
      w.receiveShadow = true;
      s.add(w);
      s.add(boxMesh(0.06, 0.06, len, DARK_WOOD, x + (i ? -0.02 : 0.02), HWALL - 0.03, zc));
      for (let z = HZ0 - 0.5; z > HZ1; z -= 0.5) s.add(boxMesh(0.05, HWALL - 0.1, 0.04, DARK_WOOD, x + (i ? -0.02 : 0.02), HWALL / 2, z));
    });
    // the end wall with the round door in it
    const top = profile.map((p) => new THREE.Vector2(-p.x, p.y)).reverse();
    const end = new THREE.Mesh(new THREE.ShapeGeometry(wallShape(HW, HWALL, [circleHole(0, 0.85, 0.7)], top)), plasterMat);
    end.position.set(HX, 0, HZ1);
    end.receiveShadow = true;
    s.add(end);
    // the door hangs on its hinges at the left, so it can swing into the hall
    const door = roundDoor(0.68);
    door.position.set(0.68, 0, 0);
    shadowed(door);
    this.doorPivot.add(door);
    this.doorPivot.position.set(HX - 0.68, 0.85, HZ1 + 0.05);
    s.add(this.doorPivot);
    // behind the door, a hint of green so the hole feels open to the world
    // through the open door: the sky and the garden, painted
    const beyond = new THREE.Mesh(new THREE.CircleGeometry(0.7, 32), this.windowGlow);
    beyond.position.set(HX, 0.85, HZ1 - 0.1);
    s.add(beyond);
    this.colliders.push(box(HX, HZ1 + 0.1, HW, 0.3));
    this.look(door, 'The front door', 'Round, green, and freshly painted. Low down there is a scratch in the paint that was not there yesterday, and it glows a little when nobody is looking.', 'go out', () => this.hooks.door(), 2.2);

    // the beam that has met a wizard's head
    const low = boxMesh(HW, 0.1, 0.12, DARK_WOOD, HX, 1.4, -5.0);
    s.add(low);
    this.look(low, 'A low beam', 'Low enough that a wizard would need to mind his head. Several have not. The dent is about the height of a tall man with a hat.', undefined, undefined, 3);

    // the lantern that lights the hall
    const lamp = lantern();
    lamp.position.set(HX + HW / 2 - 0.16, 1.08, -4.2);
    s.add(lamp);
    const bracket = boxMesh(0.2, 0.025, 0.025, IRON, HX + HW / 2 - 0.1, 1.36, -4.2);
    s.add(bracket);
    s.add(cylMesh(0.006, 0.006, 0.1, IRON, HX + HW / 2 - 0.16, 1.32, -4.2, 6));
    const light = new THREE.PointLight('#ffd2a0', 3.5, 7, 2);
    light.position.set(HX + HW / 2 - 0.24, 1.15, -4.2);
    s.add(light);

    // the map of the Shire on the east wall of the hall
    const mapM = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.6), mat('#ffffff', { map: shireMap(), roughness: 0.95 }));
    mapM.position.set(HX + HW / 2 - 0.075, 0.72, -4.6);
    mapM.rotation.y = -Math.PI / 2;
    s.add(mapM);
    const mapFrame = boxMesh(0.86, 0.66, 0.03, DARK_WOOD, HX + HW / 2 - 0.035, 0.72, -4.6);
    mapFrame.rotation.y = Math.PI / 2;
    s.add(mapFrame);
    this.look(mapM, 'A map of the Shire', 'Hobbiton, Bywater, the Water and the Hill, drawn in Bilbo’s hand. Beyond the edge of it he has written: here be dragons, probably.', undefined, undefined, 3);

    // the coat hooks by the door: a hooded cloak, and a walking stick leaning under it
    const hookX = HX - HW / 2 + 0.05;
    [-6.4, -6.1].forEach((z) => s.add(boxMesh(0.04, 0.04, 0.04, BRASS, hookX, 1.05, z)));
    const cloak = cylMesh(0.09, 0.2, 0.85, mat('#4a5a3a', { roughness: 1 }), hookX + 0.12, 0.6, -6.4, 10);
    cloak.scale.x = 0.6;
    s.add(cloak);
    const hood = sphereMesh(0.1, mat('#4a5a3a', { roughness: 1 }), hookX + 0.1, 1.02, -6.4, 10);
    hood.scale.set(0.6, 0.7, 1);
    s.add(hood);
    const stick = cylMesh(0.014, 0.018, 0.9, OAK, hookX + 0.08, 0.45, -6.75, 8);
    stick.rotation.z = -0.12;
    s.add(stick);
    this.look(cloak, 'A cloak and a stick', 'A hooded travelling cloak and a walking stick, kept by the door for leaving in a hurry, without a pocket-handkerchief.', undefined, undefined, 2.5);

    // the doormat, and an umbrella stand full of mathoms
    const matMesh = boxMesh(0.8, 0.02, 0.5, mat('#8a7a5a', { roughness: 1 }), HX, 0.01, HZ1 + 0.5);
    s.add(matMesh);
    this.look(matMesh, 'The doormat', 'Thirteen pairs of boots and one pair of large soft shoes have been wiped on it. It has never recovered.', undefined, undefined, 2.5);
    const stand = cylMesh(0.1, 0.09, 0.4, mat('#5a4a3a', { roughness: 0.9 }), HX + HW / 2 - 0.18, 0.2, HZ1 + 0.35, 12);
    s.add(stand);
    [0.1, -0.08, 0.02].forEach((o, i) => {
      const u = cylMesh(0.012, 0.012, 0.8, [mat('#2a2a3a'), mat('#5a2a2a'), BRASS][i], HX + HW / 2 - 0.18 + o, 0.55, HZ1 + 0.35 + o * 0.5, 6);
      u.rotation.z = o * 1.5;
      s.add(u);
    });
    this.colliders.push(post(HX + HW / 2 - 0.18, HZ1 + 0.35, 0.14));
    this.look(stand, 'The umbrella stand', 'Three umbrellas, two of them not Bilbo’s, and a walking-cane with a sword in it left by a visiting dwarf who has not yet come back for it.', undefined, undefined, 2.5);

    // a runner down the hall
    const runner = new THREE.Mesh(new THREE.PlaneGeometry(0.8, len - 1.2), mat('#7a2e22', { roughness: 1 }));
    runner.rotation.x = -Math.PI / 2;
    runner.position.set(HX, 0.012, zc + 0.3);
    runner.receiveShadow = true;
    s.add(runner);
  }

  private buildPantry(): void {
    const s = this.scene;
    const depth = PX0 - PX1;
    const xc = (PX0 + PX1) / 2;
    const plasterMat = mat('#ffffff', { map: plaster('#d9c8a4'), roughness: 1 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(depth, PW), mat('#6a6058', { roughness: 1 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(xc, 0.001, PZ);
    s.add(floor);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(depth, PW), plasterMat);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(xc, 1.5, PZ);
    s.add(ceil);
    const back = slab(0.05, 1.5, PW, plasterMat, PX1, 0.75, PZ);
    s.add(back);
    s.add(slab(depth, 1.5, 0.05, plasterMat, xc, 0.75, PZ - PW / 2));
    s.add(slab(depth, 1.5, 0.05, plasterMat, xc, 0.75, PZ + PW / 2));
    // shelves on the back wall, laden
    const shelfMat = OAK;
    const cheese = mat('#e9c76a', { roughness: 0.8 });
    const crust = mat('#b27a3a', { roughness: 0.9 });
    const jar = mat('#7a4a2a', { roughness: 0.4 });
    const glass = new THREE.MeshStandardMaterial({ color: '#a8c0a0', roughness: 0.2, transparent: true, opacity: 0.6 });
    [0.45, 0.85, 1.25].forEach((y, row) => {
      s.add(boxMesh(0.3, 0.03, PW - 0.1, shelfMat, PX1 + 0.17, y, PZ));
      for (let i = 0; i < 6; i++) {
        const z = PZ - PW / 2 + 0.15 + i * 0.22;
        const x = PX1 + 0.17;
        if (row === 0) s.add(cylMesh(0.08, 0.08, 0.07, i % 2 ? cheese : crust, x, y + 0.05, z, 14));
        else if (row === 1) s.add(cylMesh(0.04, 0.045, 0.14, i % 3 ? jar : glass, x, y + 0.085, z, 12));
        else {
          const cake = cylMesh(0.07, 0.075, 0.05, crust, x, y + 0.04, z, 14);
          s.add(cake);
          if (i % 2) s.add(sphereMesh(0.03, mat('#c23a3a'), x, y + 0.08, z, 8));
        }
      }
    });
    // hams hanging from the ceiling
    [-0.3, 0.3].forEach((dz) => {
      s.add(cylMesh(0.004, 0.004, 0.2, IRON, PX1 + 0.7, 1.4, PZ + dz, 4));
      const ham = sphereMesh(0.1, mat('#8a4a3a', { roughness: 0.9 }), PX1 + 0.7, 1.2, PZ + dz, 10);
      ham.scale.set(0.8, 1.3, 0.8);
      s.add(ham);
    });
    this.colliders.push(box(PX1 + 0.17, PZ, 0.36, PW));
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.25), mat('#ffffff', { map: signboard('PANTRY', '#e9dcbb', '#3a2a1a', 'italic 48px Georgia, serif'), roughness: 1 }));
    sign.position.set(PX0 + 0.05, 1.45, PZ);
    sign.rotation.y = Math.PI / 2;
    s.add(sign);
    this.look(back, 'The pantry', 'Seed cake, pork pie, three cheeses, apple tart, pickles, a cold chicken and two hams. Thirteen uninvited dwarves could clear it in an evening, and once did.', undefined, undefined, 3.5);
  }

  // ---------------------------------------------------------------- the things in it

  private furnish(): void {
    const s = this.scene;

    // the fireplace: a brick breast out from the east wall with an arched grate, a mantel over it
    const brickMat = mat('#ffffff', { map: brick(1.5), roughness: 1 });
    const bx = W / 2 - 0.25, bz = 0.5;
    // two piers and a lintel leave the opening of the grate
    const breast = new THREE.Group();
    breast.add(slab(0.5, PEAK - 0.1, 0.4, brickMat, 0, (PEAK - 0.1) / 2, -0.55));
    breast.add(slab(0.5, PEAK - 0.1, 0.4, brickMat, 0, (PEAK - 0.1) / 2, 0.55));
    breast.add(slab(0.5, PEAK - 0.1 - 0.72, 0.7, brickMat, 0, 0.72 + (PEAK - 0.1 - 0.72) / 2, 0));
    breast.add(slab(0.06, 0.72, 0.7, mat('#15100c', { roughness: 1 }), 0.2, 0.36, 0));
    breast.add(slab(0.5, 0.72, 0.03, mat('#15100c', { roughness: 1 }), 0, 0.36, -0.35));
    breast.add(slab(0.5, 0.72, 0.03, mat('#15100c', { roughness: 1 }), 0, 0.36, 0.35));
    breast.position.set(bx, 0, bz);
    shadowed(breast, true, true);
    s.add(breast);
    const grate = breast;
    const hearth = boxMesh(0.4, 0.04, 1.2, mat('#6a6058', { roughness: 1 }), bx - 0.45, 0.03, bz);
    hearth.receiveShadow = true;
    s.add(hearth);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.07, 8, 24, Math.PI), brickMat);
    arch.position.set(bx - 0.26, 0.4, bz);
    arch.rotation.y = Math.PI / 2;
    s.add(arch);
    this.fire.group.position.set(bx - 0.05, 0.04, bz);
    this.fire.group.scale.set(0.75, 0.9, 0.75);
    s.add(this.fire.group);
    this.colliders.push(box(bx - 0.2, bz, 0.9, 1.5));
    const mantel = boxMesh(0.7, 0.07, 1.7, OAK, bx - 0.1, 1.16, bz);
    mantel.castShadow = true;
    s.add(mantel);
    this.look(grate, 'The fire', 'Laid every morning and lit every evening, whether anyone is home or not. A hobbit-hole without a fire is only a hole.', undefined, undefined, 3.5);

    // on the mantel: a clock stopped at eleven, two candlesticks, and an envelope with a name on it
    const clock = new THREE.Group();
    clock.add(boxMesh(0.16, 0.24, 0.1, DARK_WOOD, 0, 0.12, 0));
    const faceM = new THREE.Mesh(new THREE.CircleGeometry(0.06, 24), mat('#efe6cf', { roughness: 0.6 }));
    faceM.position.set(-0.083, 0.14, 0);
    faceM.rotation.y = -Math.PI / 2;
    clock.add(faceM);
    const hand = boxMesh(0.004, 0.045, 0.004, IRON, -0.088, 0.16, 0.0);
    hand.rotation.x = -0.5;
    clock.add(hand);
    const hand2 = boxMesh(0.004, 0.03, 0.004, IRON, -0.088, 0.15, -0.01);
    hand2.rotation.x = 0.9;
    clock.add(hand2);
    clock.position.set(bx - 0.36, 1.2, bz);
    s.add(clock);
    this.clockHand = hand;
    this.look(clock, 'The clock', 'It says eleven. It has said eleven since the morning of the party, and nobody has had the heart to wind it.', undefined, undefined, 3);
    [bz - 0.6, bz + 0.6].forEach((z) => {
      const c = candlestick();
      c.position.set(bx - 0.36, 1.2, z);
      s.add(c);
      this.flames.push(c.getObjectByName('flame')!);
    });
    const mantelLight = new THREE.PointLight('#ffc070', 3, 4, 2);
    mantelLight.position.set(bx - 0.25, 1.55, bz);
    s.add(mantelLight);
    const envelope = boxMesh(0.14, 0.09, 0.006, mat('#e9dcbb', { roughness: 0.9 }), bx - 0.38, 1.245, bz + 0.3);
    envelope.rotation.y = Math.PI / 2 + 0.2;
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

    // portraits of his parents flank the chimney
    const framed = (x: number, z: number, who: string, face: string) => {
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
      g.position.set(x, 1.35, z);
      g.rotation.y = -Math.PI / 2;
      s.add(g);
      return g;
    };
    const bungo = framed(W / 2 - 0.03, bz - 1.35, 'Bungo', '#d8b090');
    const bella = framed(W / 2 - 0.03, bz + 1.45, 'Belladonna', '#e0c0a0');
    this.look(bungo, 'Bungo Baggins', 'Bilbo’s father, who built this hole for his wife, and was never seen to hurry in his life.', undefined, undefined, 3);
    this.look(bella, 'Belladonna Took', 'Bilbo’s mother, one of the Old Took’s remarkable daughters, who did not have adventures after she married, as far as anyone knows.', undefined, undefined, 3);

    // the round rug before the fire, and two armchairs with a little table between
    const rugMesh = new THREE.Mesh(new THREE.CircleGeometry(1.0, 40), new THREE.MeshStandardMaterial({ map: rug(), roughness: 1, transparent: true }));
    rugMesh.rotation.x = -Math.PI / 2;
    rugMesh.position.set(bx - 1.1, 0.012, bz);
    rugMesh.receiveShadow = true;
    s.add(rugMesh);
    s.add(contactShadow(0.9, 0.9, bx - 1.0, bz - 1.1), contactShadow(0.9, 0.9, bx - 1.0, bz + 1.15));
    const chairA = this.armchair(bx - 1.0, bz - 1.1, -Math.PI / 2 + 0.5, '#6a3a2a');
    const chairB = this.armchair(bx - 1.0, bz + 1.15, -Math.PI / 2 - 0.5, '#3a5a3a');
    this.look(chairA, 'An armchair', 'Bilbo’s, by the dent in it. The other is for a wizard, who fills it and the room.', undefined, undefined, 3);
    this.look(chairB, 'The other armchair', 'Nobody sits in it but Gandalf, and nobody else would fit. A faint smell of pipe-smoke and fireworks.', undefined, undefined, 3);
    const tableX = bx - 1.7, tableZ = bz;
    s.add(cylMesh(0.3, 0.3, 0.03, OAK, tableX, 0.5, tableZ, 20));
    s.add(cylMesh(0.03, 0.05, 0.5, OAK, tableX, 0.25, tableZ, 10));
    s.add(cylMesh(0.14, 0.14, 0.02, OAK, tableX, 0.01, tableZ, 12));
    this.colliders.push(post(tableX, tableZ, 0.32));
    s.add(contactShadow(0.7, 0.7, tableX, tableZ, 0.3));
    // tea: a pot, two cups and seed cake with a bite out of one
    const china = mat('#f2ead8', { roughness: 0.4 });
    const pot = sphereMesh(0.08, china, tableX - 0.08, 0.6, tableZ, 14);
    pot.scale.y = 0.8;
    s.add(pot);
    s.add(cylMesh(0.015, 0.02, 0.1, china, tableX + 0.0, 0.62, tableZ + 0.0, 8).rotateZ(-1.1));
    s.add(cylMesh(0.03, 0.02, 0.03, china, tableX - 0.08, 0.68, tableZ, 10));
    [[0.12, 0.1], [0.1, -0.14]].forEach(([dx, dz]) => s.add(cylMesh(0.035, 0.025, 0.04, china, tableX + dx, 0.54, tableZ + dz, 12)));
    const cakeM = mat('#c9933f', { roughness: 0.9 });
    const cake = cylMesh(0.07, 0.075, 0.04, cakeM, tableX - 0.1, 0.54, tableZ + 0.17, 16, );
    s.add(cake);
    const cake2 = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.075, 0.04, 16, 1, false, 0, Math.PI * 1.6), cakeM);
    cake2.position.set(tableX + 0.02, 0.54, tableZ - 0.02);
    s.add(cake2);
    this.look(pot, 'Tea', 'A pot gone cold, two cups and two seed cakes baked for a quiet supper. One already has a bite out of it, which is as far as the quiet supper got.', undefined, undefined, 2.6);

    // the bookcases along the north wall, floor to the plate
    const shelfTex = bookRow();
    for (let x = -3.15; x < 0.1; x += 1.1) {
      const case_ = new THREE.Group();
      case_.add(boxMesh(1.1, 1.58, 0.04, DARK_WOOD, 0, 0.79, -0.15));
      [0.0, 1.56].forEach((y) => case_.add(boxMesh(1.1, 0.04, 0.32, DARK_WOOD, 0, y + 0.02, 0)));
      [-0.54, 0.54].forEach((sx) => case_.add(boxMesh(0.04, 1.58, 0.32, DARK_WOOD, sx, 0.79, 0)));
      for (let i = 1; i < 4; i++) {
        const y = i * 0.39;
        case_.add(boxMesh(1.02, 0.03, 0.3, DARK_WOOD, 0, y, 0));
        const tex = shelfTex.clone();
        tex.offset.x = Math.random();
        tex.needsUpdate = true;
        const books = boxMesh(1.0, 0.32, 0.22, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }), (Math.random() - 0.5) * 0.04, y - 0.39 + 0.19, -0.03);
        case_.add(books);
      }
      const texTop = shelfTex.clone();
      texTop.offset.x = Math.random();
      case_.add(boxMesh(0.96, 0.32, 0.22, new THREE.MeshStandardMaterial({ map: texTop, roughness: 0.9 }), 0, 1.36, -0.03));
      case_.position.set(x, 0, -D / 2 + 0.2);
      shadowed(case_, true, true);
      s.add(case_);
      this.look(case_, 'The bookshelves', 'Elvish grammars, a history of the Shire in six volumes, maps that do not agree with each other, and three copies of a book about dwarves that Bilbo keeps meaning to return.', undefined, undefined, 3);
    }
    this.colliders.push(box(-1.6, -D / 2 + 0.2, 3.4, 0.4));
    s.add(contactShadow(3.4, 0.5, -1.6, -D / 2 + 0.25, 0.4));
    // and a stack or two on the floor
    const stack = bookStack(5);
    stack.position.set(0.3, 0, -D / 2 + 0.35);
    s.add(stack);

    // the coat stand by the hall
    const standX = 0.2, standZ = -D / 2 + 0.7;
    const standG = new THREE.Group();
    standG.add(cylMesh(0.02, 0.025, 1.5, DARK_WOOD, 0, 0.75, 0, 8));
    standG.add(cylMesh(0.18, 0.2, 0.03, DARK_WOOD, 0, 0.015, 0, 14));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const peg = cylMesh(0.012, 0.012, 0.14, DARK_WOOD, Math.cos(a) * 0.08, 1.42, Math.sin(a) * 0.08, 6);
      peg.rotation.set(Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2);
      standG.add(peg);
    }
    const felt = mat('#3e4458', { roughness: 1 });
    const hat = new THREE.Group();
    hat.add(cylMesh(0.3, 0.3, 0.02, felt, 0, 0, 0, 24));
    hat.add(cylMesh(0.015, 0.15, 0.42, felt, 0.03, 0.21, 0, 16));
    hat.position.set(0.08, 1.5, 0.06);
    hat.rotation.z = 0.35;
    standG.add(hat);
    standG.position.set(standX, 0, standZ);
    s.add(standG);
    this.colliders.push(post(standX, standZ, 0.22));
    this.look(standG, 'A tall pointed hat', 'Blue, battered, and left behind on the coat stand by someone who went out without it. He will be back for it; he always is, eventually, and never when expected.', undefined, undefined, 3);

    // the chest in the corner
    const chest = new THREE.Group();
    chest.add(boxMesh(0.7, 0.4, 0.42, DARK_WOOD, 0, 0.2, 0));
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.7, 16, 1, false, 0, Math.PI), DARK_WOOD);
    lid.rotation.z = Math.PI / 2;
    lid.position.y = 0.4;
    chest.add(lid);
    [-0.25, 0.25].forEach((x) => chest.add(boxMesh(0.05, 0.42, 0.44, IRON, x, 0.2, 0)));
    chest.add(boxMesh(0.08, 0.1, 0.02, BRASS, 0, 0.36, 0.22));
    chest.position.set(W / 2 - 0.5, 0, -D / 2 + 0.5);
    chest.rotation.y = -0.3;
    shadowed(chest);
    s.add(chest);
    this.colliders.push(box(W / 2 - 0.5, -D / 2 + 0.5, 0.85, 0.6));
    s.add(contactShadow(0.8, 0.6, W / 2 - 0.5, -D / 2 + 0.5), contactShadow(0.4, 0.4, standX, standZ, 0.35));
    this.look(chest, 'An old chest', 'Inside, under a travelling blanket: a small sword that once glowed blue when goblins were near, and a shirt of silver rings folded up like nothing at all. He is not sure he should have either.', undefined, undefined, 3);

    // a brass chandelier of candles over the middle of the room
    const chandelier = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.02, 8, 32), BRASS);
    ring.rotation.x = Math.PI / 2;
    chandelier.add(ring);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      chandelier.add(cylMesh(0.03, 0.035, 0.02, BRASS, Math.cos(a) * 0.32, 0.01, Math.sin(a) * 0.32, 10));
      const c = candle(0.09);
      c.position.set(Math.cos(a) * 0.32, 0.02, Math.sin(a) * 0.32);
      chandelier.add(c);
      this.flames.push(c.getObjectByName('flame')!);
      chandelier.add(cylMesh(0.006, 0.006, 0.5, IRON, Math.cos(a) * 0.32 * 0.5, 0.3, Math.sin(a) * 0.32 * 0.5, 4).rotateZ(Math.cos(a) * 0.55).rotateX(-Math.sin(a) * 0.55));
    }
    chandelier.add(cylMesh(0.008, 0.008, 0.45, IRON, 0, 0.5, 0, 6));
    chandelier.position.set(0.3, PEAK - 0.75, 0);
    s.add(chandelier);
    const chandelierLight = new THREE.PointLight('#ffc070', 3, 6, 2);
    chandelierLight.position.set(0.3, PEAK - 0.65, 0);
    s.add(chandelierLight);
    this.look(chandelier, 'The chandelier', 'Six candles on a brass ring, hung a little low. A wizard’s hat has been knocked off by it more than once, and the wizard has said things.', undefined, undefined, 3);

    this.desk();
  }

  /** A deep, soft armchair with a high back, facing +z before it is turned. */
  private armchair(x: number, z: number, ry: number, color: string): THREE.Group {
    const g = new THREE.Group();
    const cloth = mat(color, { roughness: 1 });
    const trim = mat(color, { roughness: 1 });
    g.add(boxMesh(0.74, 0.34, 0.7, cloth, 0, 0.17, 0));
    const cushion = boxMesh(0.5, 0.14, 0.56, trim, 0, 0.41, 0.04);
    g.add(cushion);
    g.add(boxMesh(0.74, 0.6, 0.2, cloth, 0, 0.64, -0.27));
    const backTop = cylMesh(0.1, 0.1, 0.74, cloth, 0, 0.94, -0.27, 12);
    backTop.rotation.z = Math.PI / 2;
    g.add(backTop);
    [-0.31, 0.31].forEach((ax) => {
      g.add(boxMesh(0.12, 0.26, 0.66, cloth, ax, 0.47, 0.02));
      const roll = cylMesh(0.065, 0.065, 0.66, cloth, ax, 0.6, 0.02, 12);
      roll.rotation.x = Math.PI / 2;
      g.add(roll);
    });
    [[-0.28, -0.28], [0.28, -0.28], [-0.28, 0.28], [0.28, 0.28]].forEach(([lx, lz]) => g.add(cylMesh(0.03, 0.035, 0.08, DARK_WOOD, lx, -0.0, lz, 8)));
    g.position.set(x, 0.04, z);
    g.rotation.y = ry;
    shadowed(g);
    this.scene.add(g);
    this.colliders.push(box(x, z, 0.8, 0.8));
    return g;
  }

  /** Bilbo's desk under the window, the chair before it, and everything on it. */
  private desk(): void {
    const s = this.scene;
    const dx = -1.5, dz = 1.65;
    const deskTex = wood('#6e4322', '#3e2410', 3, 1);
    const deskMat = mat('#ffffff', { map: deskTex, roughness: 0.75 });
    const g = new THREE.Group();
    g.add(boxMesh(1.5, 0.05, 0.75, deskMat, 0, 0.72, 0));
    // a drawer pedestal each side, and the knee-hole between
    [-0.5, 0.5].forEach((x) => {
      g.add(boxMesh(0.42, 0.68, 0.7, deskMat, x, 0.35, 0));
      [0.15, 0.4, 0.6].forEach((y) => {
        g.add(boxMesh(0.36, 0.14, 0.02, DARK_WOOD, x, y, -0.36));
        g.add(sphereMesh(0.018, BRASS, x, y, -0.375, 8));
      });
    });
    g.add(boxMesh(0.66, 0.1, 0.7, deskMat, 0, 0.64, 0));
    g.position.set(dx, 0, dz);
    g.rotation.y = Math.PI;
    shadowed(g);
    s.add(g);
    this.colliders.push(box(dx, dz, 1.6, 0.85));
    s.add(contactShadow(1.5, 0.8, dx, dz, 0.5), contactShadow(0.5, 0.5, dx, 0.95, 0.35));

    // the chair, a round-backed wooden one, facing the desk
    const chair = new THREE.Group();
    chair.add(cylMesh(0.24, 0.22, 0.04, OAK, 0, 0.45, 0, 20));
    chair.add(cylMesh(0.2, 0.2, 0.03, mat('#7a2e22', { roughness: 1 }), 0, 0.485, 0, 20));
    [[-0.16, -0.16], [0.16, -0.16], [-0.16, 0.16], [0.16, 0.16]].forEach(([lx, lz]) => chair.add(cylMesh(0.02, 0.025, 0.45, OAK, lx, 0.22, lz, 8)));
    const backRail = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.02, 8, 24, Math.PI), OAK);
    backRail.position.set(0, 0.62, -0.19);
    backRail.rotation.z = 0;
    chair.add(backRail);
    for (let i = -2; i <= 2; i++) chair.add(cylMesh(0.012, 0.012, 0.32, OAK, i * 0.08, 0.63, -0.19 - Math.abs(i) * 0.02, 6));
    chair.position.set(dx, 0, 0.95);
    shadowed(chair);
    s.add(chair);
    this.colliders.push(post(dx, 0.95, 0.26));
    this.look(chair, 'Bilbo’s chair', 'Worn to the shape of one particular hobbit. The papers on the desk are not private, exactly; he left them face up.', 'sit down', () => this.hooks.sit(), 2.4);

    // on the desk: the red book, open, with papers under and around it
    const top = 0.745;
    const book = new THREE.Group();
    const red = mat('#7a1e18', { roughness: 0.7 });
    book.add(boxMesh(0.46, 0.012, 0.3, red, 0, 0.006, 0));
    const pages = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.03, 0.28), mat('#ffffff', { map: parchment(12), roughness: 0.95 }));
    pages.position.set(-0.11, 0.027, 0);
    book.add(pages);
    const pages2 = pages.clone();
    pages2.position.x = 0.11;
    (pages2.material as THREE.MeshStandardMaterial) = mat('#ffffff', { map: parchment(9, 'There and Back Again'), roughness: 0.95 });
    pages2.material = mat('#ffffff', { map: parchment(9, 'There and Back Again'), roughness: 0.95 });
    book.add(pages2);
    book.position.set(dx - 0.05, top, dz + 0.02);
    book.rotation.y = 0.06;
    s.add(book);
    this.look(book, 'The red book', 'Thick, bound in red leather, most of its pages still empty. The title has been crossed out and rewritten at least five times. Sit down to read what he has so far.', 'sit down', () => this.hooks.sit(), 2.4);

    const paperMat = (lines: number, title = '') => mat('#ffffff', { map: parchment(lines, title), roughness: 0.95, side: THREE.DoubleSide });
    const sheet = (x: number, z: number, ry: number, lines: number, title = '', lift = 0) => {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.28), paperMat(lines, title));
      p.rotation.set(-Math.PI / 2, 0, ry);
      p.position.set(x, top + 0.002 + lift, z);
      s.add(p);
      return p;
    };
    sheet(dx + 0.45, dz - 0.05, 0.3, 10);
    sheet(dx + 0.5, dz + 0.08, -0.2, 8, '', 0.002);
    sheet(dx - 0.52, dz + 0.1, 0.5, 11, 'Concerning Hobbits', 0.001);
    // Thror's map, part unrolled
    const mapMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.32), mat('#ffffff', { map: mountainMap(), roughness: 0.95, side: THREE.DoubleSide }));
    mapMesh.rotation.set(-Math.PI / 2, 0, -0.35);
    mapMesh.position.set(dx + 0.42, top + 0.006, dz + 0.16);
    s.add(mapMesh);
    const roll = cylMesh(0.02, 0.02, 0.24, mat('#d9c8a0', { roughness: 0.9 }), dx + 0.5, top + 0.02, dz + 0.3, 10);
    roll.rotation.z = Math.PI / 2;
    roll.rotation.y = -0.35;
    s.add(roll);
    this.look(mapMesh, 'A map', 'A lonely mountain with a dragon drawn over it in red, and a hand pointing at a door that is not there. Held up to the moon, there might be more to read.', undefined, undefined, 2.2);

    // inkwell and quill, candle, spectacles, pipe, a mug
    s.add(cylMesh(0.03, 0.035, 0.05, new THREE.MeshStandardMaterial({ color: '#1a1a2a', roughness: 0.3 }), dx + 0.2, top + 0.025, dz + 0.25, 12));
    const quill = new THREE.Group();
    const shaft = cylMesh(0.002, 0.004, 0.22, mat('#f0e8d8'), 0, 0.11, 0, 6);
    quill.add(shaft);
    const feather = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.14), mat('#f0e8d8', { side: THREE.DoubleSide }));
    feather.position.set(0.012, 0.17, 0);
    quill.add(feather);
    quill.position.set(dx + 0.2, top + 0.04, dz + 0.25);
    quill.rotation.set(0.5, 0, 0.6);
    s.add(quill);
    const deskCandle = candlestick();
    deskCandle.position.set(dx - 0.6, top, dz + 0.22);
    s.add(deskCandle);
    this.flames.push(deskCandle.getObjectByName('flame')!);
    const deskLight = new THREE.PointLight('#ffc070', 4, 4, 2);
    deskLight.position.set(dx - 0.6, top + 0.35, dz + 0.22);
    s.add(deskLight);
    const specs = new THREE.Group();
    [-0.025, 0.025].forEach((x) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.0025, 6, 20), BRASS);
      ring.position.x = x;
      ring.rotation.x = Math.PI / 2;
      specs.add(ring);
    });
    specs.position.set(dx - 0.3, top + 0.004, dz - 0.2);
    specs.rotation.y = 0.4;
    s.add(specs);
    const pipeM = pipe();
    pipeM.position.set(dx + 0.1, top + 0.01, dz - 0.25);
    pipeM.rotation.y = 0.25;
    s.add(pipeM);
    this.look(pipeM, 'A clay pipe', 'Long-stemmed, and a pouch of Old Toby beside it, the finest pipe-weed in the Southfarthing. The smoke rings go out of the window on a good evening.', undefined, undefined, 2);
    const mug = cylMesh(0.04, 0.035, 0.09, mat('#5a6a4a', { roughness: 0.6 }), dx - 0.35, top + 0.045, dz + 0.26, 14);
    s.add(mug);
    // a contract, rolled, half out of the drawer
    const contract = cylMesh(0.02, 0.02, 0.3, mat('#e3d2a8', { roughness: 0.9 }), dx + 0.75, 0.6, dz - 0.3, 10);
    contract.rotation.z = Math.PI / 2;
    contract.rotation.y = 0.3;
    s.add(contract);
    this.look(contract, 'A contract', 'Terms of engagement for one burglar: cash on delivery, up to but not exceeding one fourteenth of total profits, funeral expenses to be borne by the company if occasion arises and the matter is not otherwise arranged for.', undefined, undefined, 2.2);
  }

  private look(object: THREE.Object3D, name: string, line: string, act?: string, onUse?: () => void, reach?: number): void {
    this.interactables.push({ object, name, line, act, onUse, reach });
  }
}
