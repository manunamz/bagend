import * as THREE from 'three';

import { boxMesh, contactShadow, lantern, mat, mergeByMaterial, roundDoor, shadowed } from '../build';
import { PALETTES } from '../palette';
import { M, repeated } from '../materials';
import { windowView } from '../textures';
import { Collider, Interactable, Seat, TimeOfDay, World } from '../types';
import { DenHooks, RoomCtx } from './ctx';
import { curtain, curtainRod } from './decor';
import { Fire } from './fire';
import { SUN_DIR, SUN_Y, SUN_Z, WindowSun, castNear, setWindowSun, tuneLights, windowSun } from './light';
import { roundWindow } from './furniture';
import { DESK_WINDOW, ROOMS, SHUT_DOORS, T, WALLS, WINDOWS, roomAt } from './plan';
import { atrium, cellars, easthall, oakhall, pantry, smoking, westhall } from './rooms-back';
import { frontDoorInside, innerDoors } from './doors';
import { extraRooms } from './rooms-extra';
import { bedroom, dining, entrance, kitchen, parlour, study } from './rooms-front';
import { ShellCtx, bakeShellShade, buildRoom, buildWall } from './shell';
import { panelling } from './timber';

export type { DenHooks } from './ctx';
export { WINDOWS } from './plan';

// Inside Bag End, laid out as the book has it: a tunnel that goes into the side of the Hill, with
// round doors off it on either hand. The best rooms are on the left-hand side going in, for those
// are the only ones with windows, deep-set round windows looking over the garden. Bedrooms, the
// bath, the larder and the cellar door are on the other side, deeper in. No stairs.
//
// The front door faces +z; going in is -z. The passage runs along the front behind the best rooms.
// The plan (rooms, walls, doors) is in plan.ts, the shell builders in shell.ts, and the rooms'
// furnishing in rooms-front.ts and rooms-back.ts; this class owns the lights, the door and the windows.

export class Den implements World {
  readonly scene = new THREE.Scene();
  readonly place = 'Bag End';
  readonly colliders: Collider[] = [];
  readonly interactables: Interactable[] = [];
  readonly spawn = { position: new THREE.Vector3(0, 0, -1.3), yaw: 0 };
  /** the chair at the writing desk under the parlour window, as in the film */
  readonly deskSeat: Seat = { eye: new THREE.Vector3(DESK_WINDOW, 0.95, -1.8), look: new THREE.Vector3(DESK_WINDOW, 0.62, -1.15) };
  /** the three fires: the parlour's and the smoking room's throw shadows across their rooms; the range's is small and throws none */
  private fire: Fire;
  private rangeFire: Fire;
  private smokingFire: Fire;
  private studyFire: Fire;
  private flames: THREE.Object3D[] = [];
  /** the sun through each front window: a spotlight outside and the shaft of light inside */
  private suns: WindowSun[] = [];
  /** a faint wash from the garden side, with no shadows: the least light the front rooms ever have */
  private daylight = new THREE.DirectionalLight('#ffd08a', 0.08);
  private windowGlow: THREE.MeshBasicMaterial;
  /** the little light that is everywhere: just enough that the deepest shade is not black */
  private hemi = new THREE.HemisphereLight('#ffe2b8', '#3a2414', 0.07);
  /** the candle and sconce lights the rooms hung, tuned into pools once the rooms are built */
  private candleLights: THREE.PointLight[] = [];
  private frame = 0;
  /** what the room builders are given to build with */
  private ctx: RoomCtx;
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
  /** the cellars are cut in the rock: a cooler, greyer plaster, rougher than the best rooms' */
  private cellarPlasterMat = M.cellarPlaster();
  private cellarWallMat = repeated(M.cellarPlaster(), 0.6, 0.6);
  private oak: THREE.MeshStandardMaterial;
  /** the ribs, plates, ridges, dado and posts of every room, baked into a few meshes at the end */
  private shell = new THREE.Group();
  private moteSeeds: Float32Array | null = null;

  /**
   * @param lite a plainer, faster hole for phones and software renderers: no baked shade, a coarser
   * shell, no shadow maps, one light per room, no dust
   */
  constructor(private hooks: DenHooks, private lite = false) {
    const s = this.scene;
    this.fire = new Fire(0.55, 0.52, 18, lite ? 0 : 1024);
    this.rangeFire = new Fire(0.4, 0.35, 6, 0);
    this.smokingFire = new Fire(0.5, 0.45, 15, lite ? 0 : 1024);
    this.studyFire = new Fire(0.5, 0.45, 13, 0);
    s.background = new THREE.Color('#0a0604');
    s.add(this.hemi);
    const rim = new THREE.DirectionalLight('#9fb8d8', 0.06);
    rim.position.set(-6, 2, -8);
    s.add(rim);
    this.windowGlow = new THREE.MeshBasicMaterial({ map: windowView('#9fb8d8', '#5d8a3a', '#e8c9a0') });
    this.oak = M.oak();
    this.ctx = {
      scene: s, colliders: this.colliders, flames: this.flames, hooks: this.hooks, oak: this.oak, brickMat: this.brickMat, windowGlow: this.windowGlow,
      fire: this.fire, rangeFire: this.rangeFire, smokingFire: this.smokingFire, studyFire: this.studyFire, envelopeGlint: null,
      look: (o, name, line, act, onUse, reach) => this.look(o, name, line, act, onUse, reach),
      fill: (color, intensity, distance, x, y, z) => this.fill(color, intensity, distance, x, y, z),
    };
    this.daylight.position.set(-4, 3, 4);
    this.daylight.target.position.set(-4, 0.5, -2);
    s.add(this.daylight, this.daylight.target);

    const shellCtx: ShellCtx = { scene: s, shell: this.shell, colliders: this.colliders, cellarPlasterMat: this.cellarPlasterMat, cellarWallMat: this.cellarWallMat, lite: this.lite };
    for (const r of ROOMS) buildRoom(shellCtx, r);
    for (const w of WALLS) buildWall(shellCtx, w);
    this.frontDoor();
    this.windows();
    entrance(this.ctx);
    parlour(this.ctx);
    kitchen(this.ctx);
    dining(this.ctx);
    study(this.ctx);
    bedroom(this.ctx);
    easthall(this.ctx);
    atrium(this.ctx);
    pantry(this.ctx);
    cellars(this.ctx);
    oakhall(this.ctx);
    smoking(this.ctx);
    westhall(this.ctx);
    extraRooms(this.ctx);
    innerDoors(this.ctx);
    this.shutDoors();
    // the panelling goes on last, so its posts can keep clear of the furniture against the walls
    for (const w of WALLS) panelling(shellCtx, w);
    s.add(mergeByMaterial(this.shell));
    this.tuneLights();
    bakeShellShade(s, this.colliders);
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
    this.suns.forEach((w) => setWindowSun(w, pal));
    this.daylight.color.copy(pal.windowLight);
    this.daylight.intensity = pal.windowIntensity * 0.03;
    this.windowGlow.map = windowView('#' + pal.sky.getHexString(), t === 'night' ? '#16281a' : '#5d8a3a', '#' + pal.horizon.getHexString());
    this.windowGlow.needsUpdate = true;
    // by day the least light is warm and comes from the windows; at night it is the moon's, cool and very little
    this.hemi.color.set(t === 'night' ? '#6a7aa8' : t === 'day' ? '#fff4e4' : '#ffe2b8');
    this.hemi.groundColor.set(t === 'night' ? '#12100c' : '#3a2414');
    this.hemi.intensity = t === 'night' ? 0.03 : t === 'day' ? 0.13 : 0.07;
    // at night the fills ease off and the candles and fires carry the rooms
    this.fillLights.forEach((l) => { l.intensity = l.userData.base * (1 - 0.55 * pal.night); });
    this.candleLights.forEach((l) => { l.intensity = l.userData.base * (1 + 0.25 * pal.night); });
    if (this.motes) this.motes.visible = pal.night < 0.5;
  }

  /**
   * Once every room is built: its candle and fill lights become pools by the rule of their room,
   * and what stands near a fire casts its shadow.
   */
  private tuneLights(): void {
    const fires = [this.fire, this.rangeFire, this.smokingFire, this.studyFire];
    this.candleLights = tuneLights(this.scene, new Set(this.fillLights), new Set(), this.lite);
    this.fillLights = this.fillLights.filter((l) => l.parent);
    this.scene.updateMatrixWorld(true);
    castNear(this.scene, fires.filter((f) => f.spot.castShadow).map((f) => f.group.getWorldPosition(new THREE.Vector3())), 3.0);
  }

  /** A fill light for a room, remembered so the night can dim it. */
  private fill(color: string, intensity: number, distance: number, x: number, y: number, z: number): THREE.PointLight {
    const l = new THREE.PointLight(color, intensity, distance, 2);
    l.position.set(x, y, z);
    l.userData.base = intensity;
    l.userData.room = roomAt(x, z)?.name;
    this.fillLights.push(l);
    this.scene.add(l);
    return l;
  }

  openDoor(): void { this.doorTarget = 1; }
  shutDoor(): void { this.doorTarget = 0; this.doorOpen = 0; this.doorPivot.rotation.y = 0; }

  update(dt: number, time: number, camera?: THREE.Camera): void {
    this.frame++;
    for (const f of [this.fire, this.rangeFire, this.smokingFire, this.studyFire]) {
      f.update(dt, time);
      if (camera) f.near(camera.position.distanceTo(f.group.position), this.frame);
    }
    // the sun does not move: its shadows are kept, and redrawn now and then in case something has
    if (this.frame % 90 === 1) this.suns.forEach((w) => { if (w.spot.castShadow) w.spot.shadow.needsUpdate = true; });
    this.suns.forEach((w) => { w.mat.uniforms.uTime.value = time; });
    if (this.doorOpen !== this.doorTarget) {
      this.doorOpen = THREE.MathUtils.clamp(this.doorOpen + (this.doorTarget ? dt * 1.4 : -dt * 3), 0, 1);
      this.doorPivot.rotation.y = -1.75 * (1 - Math.pow(1 - this.doorOpen, 3));
    }
    this.flames.forEach((f, i) => {
      const k = 1 + Math.sin(time * 11 + i * 2.1) * 0.12 + Math.sin(time * 27 + i) * 0.06;
      f.scale.set(k, 1.8 * k, k);
    });
    if (this.ctx.envelopeGlint) (this.ctx.envelopeGlint.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.3 + Math.sin(time * 1.3) * 0.25 + this.night * 0.4;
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

  /** Puts a mote at a fraction `t` of the way down the study window's beam, with a slow turn about it. */
  private placeMote(arr: Float32Array, i: number, t: number, time = 0): void {
    const seed = this.moteSeeds ? this.moteSeeds[i * 2 + 1] : 0;
    // down the study's shaft of sun, from just inside the glass to where it meets the floor
    const x0 = DESK_WINDOW + SUN_DIR.x * 0.3, y0 = SUN_Y + SUN_DIR.y * 0.3, z0 = SUN_Z + SUN_DIR.z * 0.3;
    const reach = (SUN_Y - 0.05) / -SUN_DIR.y;
    const x1 = DESK_WINDOW + SUN_DIR.x * reach, y1 = SUN_Y + SUN_DIR.y * reach, z1 = SUN_Z + SUN_DIR.z * reach;
    const spread = 0.2 + t * 0.45;
    const a = seed + time * 0.15 + i;
    const r = spread * (0.3 + 0.7 * ((i * 7919) % 100) / 100);
    arr[i * 3] = x0 + (x1 - x0) * t + Math.cos(a) * r;
    arr[i * 3 + 1] = y0 + (y1 - y0) * t + Math.sin(a * 0.7) * r * 0.5;
    arr[i * 3 + 2] = z0 + (z1 - z0) * t + Math.sin(a) * r * 0.5;
  }


  private frontDoor(): void {
    const s = this.scene;
    const door = roundDoor(0.72);
    // the door hangs on the east side (+x, the left hand as you face it from inside) and opens inward:
    // the builder's outside straps move to that edge
    door.position.set(-0.72, 0, 0);
    door.children.forEach((c) => { if (Math.abs(c.position.x + 0.6) < 0.01 && Math.abs(c.position.z - 0.05) < 0.01) c.position.x = 0.6; });
    // the inside of the door is the film's: oak planks, the great scroll hinges sweeping from the hinge edge, the lock box and the knob
    door.add(frontDoorInside(0.72, 1));
    shadowed(door);
    this.doorPivot.add(door);
    this.doorPivot.position.set(0.72, 0.86, -0.42);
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
      // the sun through every window; only the study's throws shadows (the desk and the chair stand in it), the
      // others are cones narrow enough to pass through the glass whole
      // every window has its visible shaft; only the parlour's and the study's carry a spotlight (the
      // study's with shadows), since each light is paid for in every fragment of the hole
      const lit = x === DESK_WINDOW || x === -5.9;
      const sun = windowSun(s, x, i === 0 || i === 3 ? 0.42 : 0.4, x === DESK_WINDOW && !this.lite, this.lite || !lit);
      this.suns.push(sun);
      this.seenThroughHide.push(sun.shaft);
      this.look(view, 'The window', 'Deep-set and round, looking over the garden and the meadows beyond, sloping down to the Water. The best rooms are all on this side, for these are the only ones with windows.', undefined, undefined, 3.5);
    });
    // the little windows either side of the door, as the film's front has them
    [1.7, -1.7].forEach((x) => {
      const small = roundWindow(this.brickMat, glass, 0.28);
      small.position.set(x, 1.3, -0.4 - T / 2 + 0.02);
      small.rotation.y = Math.PI;
      s.add(small);
      const smallView = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), this.windowGlow);
      smallView.position.set(x, 1.3, 0.4);
      smallView.rotation.y = Math.PI;
      s.add(smallView);
    });
    // dust turning in the shaft of light from the study window: tiny soft specks, only in the beam
    if (!this.lite) this.dust();
    // the painted panes and the view planes behind them, for the page to make live
    s.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m.material === this.windowGlow && m !== this.doorView) this.windowViews.push(m);
    });
    this.seenThroughHide.push(...this.windowViews);
  }

  /** The dust in the study window's beam. */
  private dust(): void {
    const s = this.scene;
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
    this.motes = new THREE.Points(dustGeo, new THREE.PointsMaterial({ map: speck, color: '#fff0d0', size: 0.022, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
    this.motes.renderOrder = 6;
    this.motes.raycast = () => {};
    s.add(this.motes);
  }

  private look(object: THREE.Object3D, name: string, line: string, act?: string, onUse?: () => void, reach?: number): void {
    this.interactables.push({ object, name, line, act, onUse, reach });
  }
}

export { lantern };