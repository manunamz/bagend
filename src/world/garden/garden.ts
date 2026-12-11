import * as THREE from 'three';

import { Water } from 'three/addons/objects/Water.js';

import { BRASS, DARK_WOOD, DOOR_GREEN, IRON, OAK, bench, boxMesh, contactShadow, cylMesh, mat, mergeByMaterial, place, roundDoor, shadowed, slab, sphereMesh } from '../build';
import { PALETTES, Palette } from '../palette';
import { M } from '../materials';
import { brick, canvasTexture, chessboard, lawnFlower, signboard, stone, waterNormals } from '../textures';
import { bush, cabbage, foxgloveClump, hedge, hollyhock, hydrangea, ivy, lavender, lawnFlowers, pot, potatoPlant, sunflower } from './plants';
import { turned } from '../den/furniture';
import { Flag, dryStoneWall, flagLayout, flagstones } from './stones';
import { Collider, Interactable, Seat, TimeOfDay, World, box, post } from '../types';
import { Grass } from './grass';
import { Butterflies, Fireflies, Fireworks, Smoke, SmokeRings } from './life';
import { Sky } from './sky';
import { LAKE, NEIGHBOURS, ROW_FACE, groundAt, heightAt, makeFacePatch, makeGround, normalAt } from './terrain';
import { TreeSpec, Trees } from './trees';
import { WINDOWS } from '../den/den';

// Outside the round door: the garden on its terrace under the Hill, the brick path down to the
// gate and the lane, the Party Field and its Tree below, and the Water beyond. The light is the
// films' Hobbiton: low gold, long shadows, smoke going up straight.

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

/** the fences are aged, grey with a little green of moss on them */
const FENCE = M.roughWood();

/** the chimneys on the slope of the Hill: over the parlour fire, the kitchen range and the smoking-room fire */
const CHIMNEYS: [number, number][] = [[-5.9, -5.2], [-13.5, -5.4], [-4.45, -13.6]];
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
 * The turf lip over the front of a hole: a roll of turf along a wavy line from x0 to x1, standing
 * at (y, z), with grass blades standing on its crest and hanging over its front edge.
 */
const turfLip = (x0: number, x1: number, y: number, z: number, r = 0.55): THREE.Group => {
  const g = new THREE.Group();
  const pts: THREE.Vector3[] = [];
  const n = Math.max(4, Math.round((x1 - x0) / 0.6));
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    pts.push(new THREE.Vector3(x, y + 0.05 * Math.sin(x * 1.7 + 1) + 0.04 * Math.sin(x * 3.1), z + 0.1 * Math.sin(x * 1.3) + 0.07 * Math.sin(x * 2.9 + 2)));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const tube = new THREE.Mesh(shadeTurf(new THREE.TubeGeometry(curve, n * 2, r, 12, false)), turfMaterial());
  tube.castShadow = true;
  tube.receiveShadow = true;
  g.add(tube);
  // blades: over the crest and down the face of the roll, leaning out and down with their weight
  const count = Math.round((x1 - x0) * 22);
  const inst = new THREE.InstancedMesh(bladeGeometry(), BLADES, count);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let seed = Math.round(x0 * 7 + z * 13) + 1;
  const rnd = () => { seed = (seed * 16807 + 11) % 2147483647; return (seed & 0x7fffffff) / 2147483647; };
  for (let i = 0; i < count; i++) {
    const t = rnd();
    const at = curve.getPoint(t);
    const theta = -0.35 + rnd() * 2.0;
    p.set(at.x + (rnd() - 0.5) * 0.1, at.y + Math.sin(theta) * r * 0.97, at.z + Math.cos(theta) * r * 0.97);
    const dir = new THREE.Vector3(0, Math.sin(theta), Math.cos(theta)).add(new THREE.Vector3((rnd() - 0.5) * 0.4, -0.55, 0.3)).normalize();
    q.setFromUnitVectors(up, dir);
    q.multiply(new THREE.Quaternion().setFromAxisAngle(up, rnd() * Math.PI));
    const len = 0.2 + rnd() * 0.18;
    sc.set(0.035 + rnd() * 0.02, len, 1);
    m.compose(p, q, sc);
    inst.setMatrixAt(i, m);
  }
  inst.raycast = () => {};
  g.add(inst);
  return g;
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
  readonly benchSeat: Seat = { eye: new THREE.Vector3(-5.1, 0.92, 1.0), look: new THREE.Vector3(-1.3, 0.1, 8.2) };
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
  private nightOnly: THREE.Object3D[] = [];
  private windows: THREE.MeshStandardMaterial[] = [];
  private treeLight = new THREE.PointLight("#ffb766", 0, 18, 1.5);
  private trees = new Trees();
  private water: Water | null = null;
  /** a still lake that stands in for the mirror while the garden is drawn through a window */
  private stillWater: THREE.Mesh | null = null;
  private partyLanterns: THREE.Points | null = null;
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
      this.doorPivot.rotation.y = 1.75 * (1 - Math.pow(1 - this.doorOpen, 3));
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
        ctx.ellipse(0, 0, (f.w * 0.5 + 0.12) * sx, (f.d * 0.5 + 0.12) * sz, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
      // the lane
      ctx.fillRect(0, pz(9.7), R, pz(11.9) - pz(9.7));
      // the house front; the Hill above keeps its grass
      ctx.fillRect(px(-30.4), pz(-2.0), px(2.8) - px(-30.4), pz(-0.1) - pz(-2.0));
      // the neighbours' fronts
      NEIGHBOURS.forEach((n) => ctx.fillRect(px(n.x - 2.4), pz(ROW_FACE - 1.6), 4.8 * sx, 1.7 * sz));
      // the beds and the vegetable patch, which keeps a few tufts
      ctx.fillRect(px(-3.3), pz(0.6), px(-1.2) - px(-3.3), pz(3.4) - pz(0.6));
      ctx.fillRect(px(1.4), pz(1.9), px(3.4) - px(1.4), pz(3.6) - pz(1.9));
      ctx.fillStyle = '#333';
      ctx.fillRect(px(4.2), pz(3.2), px(7.4) - px(4.2), pz(6.2) - pz(3.2));
      ctx.fillStyle = '#000';
      // under the bench
      ctx.beginPath();
      ctx.ellipse(px(-5.1), pz(1.0), 0.9 * sx, 0.6 * sz, 0, 0, Math.PI * 2);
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
      // the grass grows right up to the Party Tree and the tents: a bare ring under them reads as
      // a dark disc on the field
    }, 1, false);
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.flipY = false;
    tex.repeat.set(1, 1);
    return { mask: tex, min, size };
  }

  private flagCache: Flag[] | null = null;
  /** The flagstones of the way up to the door: the step before it, then stones down to the gate. */
  private flags(): Flag[] {
    if (!this.flagCache) {
      const pts = this.pathPoints();
      this.flagCache = [{ x: 0, z: 0.55, w: 1.6, d: 0.8, rot: 0 }, ...flagLayout(pts).filter((f) => f.z > 1.2 && f.z < 10.3)];
    }
    return this.flagCache;
  }

  private pathPoints(): THREE.Vector3[] {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0.3), new THREE.Vector3(0.4, 0, 2.2), new THREE.Vector3(0.9, 0, 4.2),
      new THREE.Vector3(0.3, 0, 6.4), new THREE.Vector3(-0.1, 0, 8.2), new THREE.Vector3(0, 0, 9.4), new THREE.Vector3(0, 0, 10.8),
    ]);
    return curve.getPoints(48);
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
    bays.forEach(([a, b, dz]) => {
      const parts = this.bay(a, b, dz, front, brickMat);
      g.add(...parts);
      // the blocks of the front and their turf stand where the hall is; they go when the hall is seen from inside
      this.seenThroughHide.push(parts[0], parts[2]);
    });
    // the ends of the front are buried in turf shoulders, with a bush at the foot of each
    [X0 - 0.4, X1 + 0.4].forEach((x) => {
      const shoulder = new THREE.Mesh(shadeTurf(new THREE.SphereGeometry(1.3, 18, 12)), turfMaterial());
      shoulder.position.set(x, 1.45, -1.1);
      shoulder.scale.set(1.25, 1.0, 1.55);
      shoulder.castShadow = true;
      g.add(shoulder);
      const foot = bush(0.8, '#4a8a34', 150);
      foot.position.set(x + (x < 0 ? -0.4 : 0.4), 0, 0.5);
      g.add(foot);
    });
    // the door, in its brick arch, with the porch over it and a lantern hanging from the porch
    const door = roundDoor(0.72);
    door.position.set(0.72, 0, 0);
    this.dressDoor(door, 0.72);
    shadowed(door);
    this.doorPivot.add(door);
    this.doorPivot.position.set(-0.72, 0.86, -0.25 + 0.3);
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
    const arch = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.12, 10, 56), brickMat);
    arch.position.set(0, 0.86, 0.02);
    g.add(arch);
    const porch = new THREE.Group();
    const porchWood = mat('#5a4030', { roughness: 1, emissive: '#2a1c10', emissiveIntensity: 0.35 });
    porch.add(boxMesh(2.8, 0.16, 0.22, DARK_WOOD, 0, 0, 0));
    [-1.15, 1.15].forEach((x) => {
      porch.add(boxMesh(0.14, 0.14, 0.78, DARK_WOOD, x, -0.08, 0.34));
      const brace = boxMesh(0.11, 0.11, 0.62, DARK_WOOD, x, -0.36, 0.2);
      brace.rotation.x = -0.9;
      porch.add(brace);
      porch.add(boxMesh(0.13, 0.9, 0.13, DARK_WOOD, x, -0.5, 0.62));
    });
    const roof = boxMesh(3.0, 0.1, 1.0, porchWood, 0, 0.14, 0.36);
    roof.rotation.x = 0.28;
    porch.add(roof);
    for (let i = 0; i < 6; i++) {
      const shingle = boxMesh(3.0, 0.025, 0.2, mat(i % 2 ? '#6a4a36' : '#5a4030', { roughness: 1 }), 0, 0.2 + i * 0.045, 0.8 - i * 0.15);
      shingle.rotation.x = 0.28;
      porch.add(shingle);
    }
    porch.position.set(0, 2.06, 0.1);
    g.add(porch);
    const lamp = lanternOutside();
    lamp.position.set(0.85, 1.72, 0.55);
    g.add(lamp);
    g.add(cylMesh(0.006, 0.006, 0.16, IRON, 0.85, 2.0, 0.55, 4));
    const lampLight = new THREE.PointLight('#ffb766', 7, 8, 2);
    lampLight.position.set(0.85, 1.7, 0.7);
    g.add(lampLight);
    this.nightOnly.push(lampLight);
    this.look(door, 'The front door', 'Round, green, with a brass knob in the exact middle. Low on the left someone has scratched a mark in the new paint, and after dark it shows a faint blue.', 'go in', () => this.hooks.door(), 2.4);
    // the windows of the best rooms, each where its room is, lit from inside after dark
    WINDOWS.forEach((x) => {
      const parts = this.roundWindow(x, 1.3, bayZ(x), 0.4, brickMat, frameM);
      g.add(...parts);
      // the pane, frame and bars go when the garden is seen from inside, since the hole has its own
      this.seenThroughHide.push(...parts.slice(0, 4));
    });
    // pots either side of the door, hydrangeas along the foot of the wall, ivy up it
    [[-1.3, 0.25, '#c8302a'], [1.4, 0.3, '#e8a0b0'], [-2.6, 0.2, '#c8302a']].forEach(([x, z, c]) => {
      const p = pot(0.16, c as string);
      p.position.set(x as number, 0, z as number);
      g.add(p);
      this.colliders.push(post(x as number, z as number, 0.2));
    });
    [[-8.2, '#8aa0d8'], [-14.2, '#e8a0c0'], [-3.9, '#8aa0d8'], [2.2, '#b8a0d8'], [-20.6, '#8aa0d8'], [-26.2, '#e8a0c0'], [-30.0, '#8aa0d8']].forEach(([x, c]) => {
      const h = hydrangea(c as string);
      h.position.set(x as number, 0, 0.25 + bayZ(x as number));
      g.add(h);
      this.colliders.push(post(x as number, 0.25, 0.55));
    });
    [[-2.0, 1.9], [2.1, 2.0], [-8.6, 1.6], [-15.9, 2.0], [-24.2, 1.8], [-29.6, 1.5]].forEach(([x, h]) => {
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

    // the bench under the parlour window, for a pipe of a morning, turned to look down the path
    // to the gate and the Party Field past the end of the hollyhock bed
    const BX = -5.1, BZ = 1.0, BY = 0.5;
    const b = bench();
    b.position.set(BX, heightAt(BX, BZ), BZ);
    b.rotation.y = BY;
    const clay = mat('#e9dcc8', { roughness: 0.7 });
    const pipeStem = cylMesh(0.007, 0.009, 0.3, clay, 0.55, 0.46, -0.05, 8);
    pipeStem.rotation.z = Math.PI / 2;
    pipeStem.rotation.y = 0.4;
    b.add(pipeStem, cylMesh(0.022, 0.018, 0.04, clay, 0.68, 0.48, -0.1, 12));
    shadowed(b);
    s.add(b);
    this.colliders.push(post(BX, BZ, 0.8));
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
   * into the bank, a brick plinth, and the turf lip rolling over the top with grass hanging off it.
   * The block runs up to the ground behind, so the Hill reads as one turf from above.
   */
  private bay(a: number, b: number, dz: number, front: THREE.Material, brickMat: THREE.Material, height = 2.85, depth = 1.8): THREE.Object3D[] {
    const w = b - a, cx = (a + b) / 2;
    const turf = turfMaterial();
    const blockGeo = shadeTurf(new THREE.BoxGeometry(w + 0.02, height, depth));
    const block = new THREE.Mesh(blockGeo, [front, front, turf, front, front, front]);
    block.position.set(cx, height / 2, -0.3 + dz - depth / 2);
    block.receiveShadow = true;
    block.castShadow = true;
    const plinth = boxMesh(w, 0.3, 0.08, brickMat, cx, 0.15, -0.27 + dz);
    const lip = turfLip(a - 0.15, b + 0.15, 2.3, -0.6 + dz);
    return [block, plinth, lip];
  }

  /** A round window in a hole's front: brick ring, green frame and cross, the pane lit after dark, a pot on the sill. */
  private roundWindow(x: number, y: number, dz: number, r: number, brickMat: THREE.Material, frameM: THREE.Material): THREE.Object3D[] {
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
    const warch = new THREE.Mesh(new THREE.TorusGeometry(r + 0.14, 0.08, 8, 40), brickMat);
    warch.position.set(x, y, -0.28 + dz);
    out.push(warch);
    out.push(boxMesh(r * 2.5, 0.1, 0.25, brickMat, x, y - 0.52, -0.17 + dz));
    const p = pot(0.1);
    p.position.set(x + 0.2, y - 0.47, -0.12 + dz);
    out.push(p);
    return out;
  }

  /**
   * Makes a round door the colour of the film's: a clean emerald, darker lines between the planks,
   * two long iron hinge straps across it from the hinge side, and no frame of its own, since the
   * timber ring in the wall is the frame.
   */
  private dressDoor(door: THREE.Group, r: number, green = '#1f7d45'): void {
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
    [-0.35, 0.35].forEach((y) => {
      const strap = boxMesh(r * 0.95, 0.05, 0.016, IRON, -r * 0.5 + 0.12, y, 0.055);
      door.add(strap);
      door.add(cylMesh(0.04, 0.04, 0.02, IRON, -r * 0.03 + 0.12, y, 0.06, 10).rotateX(Math.PI / 2));
      door.add(cylMesh(0.014, 0.014, 0.02, BRASS, -r + 0.2, y, 0.066, 8).rotateX(Math.PI / 2), cylMesh(0.014, 0.014, 0.02, BRASS, -r * 0.55 + 0.12, y, 0.066, 8).rotateX(Math.PI / 2));
    });
  }

  // ---------------------------------------------------------------- path, fence, lane

  private path(): void {
    // flagstones sunk in the grass, big enough for two hobbit feet, winding down to the gate
    const flagMat = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.95 });
    this.scene.add(flagstones(this.flags(), flagMat, groundAt));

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
    const fz = 9.0;
    const posts: number[] = [];
    for (let x = -33; x <= 6.01; x += 1.5) if (Math.abs(x) > 0.9) posts.push(x);
    posts.push(-0.8, 0.8);
    posts.sort((a, b) => a - b);
    const tops = posts.map((x) => new THREE.Vector3(x, heightAt(x, fz) + 0.85, fz));
    posts.forEach((x, i) => {
      const h = Math.abs(x) < 1 ? 1.1 : 0.9;
      const p = boxMesh(0.1, h, 0.1, FENCE, x, heightAt(x, fz) + h / 2, fz);
      p.castShadow = true;
      s.add(p);
      if (Math.abs(x) < 1) s.add(sphereMesh(0.08, FENCE, x, heightAt(x, fz) + h + 0.04, fz, 10));
      if (i > 0 && !(posts[i - 1] < 0 && x > 0)) {
        [0.35, 0.7].forEach((y) => s.add(this.bar(tops[i - 1].clone().setY(heightAt(posts[i - 1], fz) + y), tops[i].clone().setY(heightAt(x, fz) + y), 0.06, FENCE)));
      }
    });
    this.colliders.push(box(-16.9, fz, 32.2, 0.2), box(3.4, fz, 5.2, 0.2));
    // the gate, with the sign on it
    const gate = new THREE.Group();
    const gy = heightAt(0, fz);
    for (let i = -3; i <= 3; i++) gate.add(boxMesh(0.07, 0.8, 0.03, FENCE, i * 0.2, 0.42, 0));
    gate.add(boxMesh(1.4, 0.06, 0.04, FENCE, 0, 0.25, 0.02));
    gate.add(boxMesh(1.4, 0.06, 0.04, FENCE, 0, 0.7, 0.02));
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.3), mat('#ffffff', { map: signboard('NO ADMITTANCE\nEXCEPT ON\nPARTY BUSINESS', '#e9dcbb', '#2a1a10', 'bold 34px Georgia, serif'), roughness: 1 }));
    sign.position.set(0, 0.62, 0.045);
    gate.add(sign);
    const signBack = boxMesh(0.64, 0.34, 0.02, OAK, 0, 0.62, 0.03);
    gate.add(signBack);
    gate.position.set(0, gy, fz);
    gate.rotation.y = Math.PI;
    shadowed(gate);
    s.add(gate);
    this.look(sign, 'A sign on the gate', 'NO ADMITTANCE EXCEPT ON PARTY BUSINESS. It has not kept anyone out yet, least of all the party.', undefined, undefined, 3);
    // the letterbox inside the gate
    const lb = new THREE.Group();
    lb.add(cylMesh(0.03, 0.035, 0.9, OAK, 0, 0.45, 0, 8));
    lb.add(boxMesh(0.22, 0.18, 0.3, mat('#2e4a2a', { roughness: 0.8 }), 0, 0.98, 0));
    lb.add(boxMesh(0.14, 0.02, 0.01, BRASS, 0, 1.0, 0.155));
    this.onGround(lb, 1.3, 8.4);
    this.colliders.push(post(1.3, 8.4, 0.15));
    this.look(lb, 'The letterbox', 'Letters from the Sackville-Bagginses, unopened. They are about the spoons. They are always about the spoons.', undefined, undefined, 2.5);
  }

  // ---------------------------------------------------------------- what grows

  private beds(): void {
    const soil = mat('#4a3320', { roughness: 1 });

    // the bed left of the path: hollyhocks against the house and lavender along the front
    const bedL = this.onGround(boxMesh(2.0, 0.12, 2.7, soil), -2.25, 2.0, 0.02);
    bedL.receiveShadow = true;
    const stoneMat = M.stone(1);
    this.onGround(boxMesh(2.1, 0.18, 0.12, stoneMat), -2.25, 3.4, 0.06);
    this.onGround(boxMesh(0.12, 0.18, 2.8, stoneMat), -1.2, 2.0, 0.06);
    this.onGround(boxMesh(0.12, 0.18, 2.8, stoneMat), -3.3, 2.0, 0.06);
    const hollies: THREE.Object3D[] = [];
    ['#e86a8a', '#d83a3a', '#f4e4e0', '#f2c84a', '#c8406a', '#f0a0b0', '#b83050', '#f8d0d8'].forEach((c, i) => {
      const x = -3.0 + (i % 4) * 0.55 + Math.random() * 0.15, z = 0.95 + Math.floor(i / 4) * 0.7 + Math.random() * 0.2;
      hollies.push(this.onGround(hollyhock(c), x, z));
    });
    [[-2.0, 2.95], [-2.75, 2.9], [-1.45, 2.5], [-3.05, 2.3]].forEach(([x, z]) => this.onGround(lavender(), x, z));
    this.colliders.push(box(-2.25, 2.0, 2.1, 2.8));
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
      g.add(...this.bay(x - w / 2, x + w / 2, dz, face, brickMat, 2.5, depth));
      const door = roundDoor(0.58);
      this.dressDoor(door, 0.58, color);
      door.position.set(x, 0.72, ROW_FACE + 0.06);
      g.add(door);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.085, 10, 48), M.darkOak());
      ring.position.set(x, 0.72, ROW_FACE + 0.04);
      g.add(ring);
      const arch = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.1, 8, 48), brickMat);
      arch.position.set(x, 0.72, ROW_FACE + 0.02);
      g.add(arch);
      g.add(...this.roundWindow(x + 1.55, 1.15, dz, 0.3, brickMat, frameM));
      const v = ivy(1.4, 0.9);
      v.position.set(x - 1.5, 0.1, ROW_FACE + 0.02);
      g.add(v);
      const hy = hydrangea(seed % 2 ? '#8aa0d8' : '#e8a0c0');
      hy.position.set(x - 1.9, 0, ROW_FACE + 0.5);
      g.add(hy);
      const p = pot(0.14, seed % 2 ? '#c8302a' : '#e8a0b0');
      p.position.set(x + 0.95, 0, ROW_FACE + 0.35);
      g.add(p);
      // a clump of clipped bushes at either end, grown tall against the corner of the cut, so
      // the end of the front is hidden in leaves and the mound rounds off instead of stopping dead
      [-1, 1].forEach((end) => {
        const sx = x + end * (w / 2 + 0.55);
        const front = bush(1.2, '#2f6a22', 360);
        front.position.set(sx, 0, ROW_FACE - 0.15);
        front.scale.set(1, 1.5, 1.25);
        const back = bush(1.0, '#2f6a22', 220);
        back.position.set(sx, 0.1, ROW_FACE - 1.05);
        back.scale.set(1.05, 1.4, 1.1);
        // the end of the front, behind the leaves, is the dark of the bush's heart
        const shade = boxMesh(0.06, 2.5, 1.7, mat('#17300f', { roughness: 1 }), x + end * (w / 2 + 0.05), 1.25, ROW_FACE - 0.8);
        g.add(front, back, shade);
      });
      const y = groundAt(x, ROW_FACE + 0.4);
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

  private partyField(): void {
    const s = this.scene;
    const tx = 5, tz = 30;
    const ty = heightAt(tx, tz);
    // the tree itself is a real oak, grown once the tree library has loaded; its lanterns hang
    // from the crown then. Here is only its light.
    this.treeLight.position.set(tx, ty + 4.5, tz);

    // the pavilions: tall peaked tents, striped, with a scalloped valance round the eaves, a
    // pennant at the peak and a dark open doorway facing the Tree
    const stripes = (a: string, b: string): THREE.CanvasTexture => canvasTexture(128, 32, (ctx, w, h) => {
      for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? a : b; ctx.fillRect((i * w) / 8, 0, w / 8, h); }
    }, 1);
    const tentCloth: [string, string][] = [['#e8dcc0', '#c84a3a'], ['#e8dcc0', '#3a6aa8'], ['#f0e4c8', '#d4a040']];
    [[-2, 26], [11, 27], [-8, 34]].forEach(([x, z], i) => {
      const y = heightAt(x, z);
      const [pale, bright] = tentCloth[i % 3];
      const tent = new THREE.Group();
      const canvasMat = new THREE.MeshStandardMaterial({ map: stripes(pale, bright), roughness: 1, side: THREE.DoubleSide });
      canvasMat.map!.repeat.set(6, 1);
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
      const valance = new THREE.Mesh(new THREE.CylinderGeometry(2.62, 2.62, 0.28, 14, 1, true), mat(bright, { roughness: 1, side: THREE.DoubleSide }));
      valance.position.y = 1.65;
      tent.add(valance);
      for (let k = 0; k < 14; k++) {
        const a = ((k + 0.5) / 14) * Math.PI * 2;
        const scallop = new THREE.Mesh(new THREE.CircleGeometry(0.28, 10, Math.PI, Math.PI), mat(bright, { roughness: 1, side: THREE.DoubleSide }));
        scallop.position.set(Math.cos(a) * 2.62, 1.52, Math.sin(a) * 2.62);
        scallop.rotation.y = -a + Math.PI / 2;
        tent.add(scallop);
      }
      tent.add(cylMesh(0.08, 0.08, 4.6, OAK, 0, 2.3, 0, 8));
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * Math.PI * 2 + 0.3;
        tent.add(cylMesh(0.05, 0.05, 1.7, OAK, Math.cos(a) * 2.45, 0.85, Math.sin(a) * 2.45, 6));
      }
      const pennant = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.3), new THREE.MeshStandardMaterial({ color: bright, side: THREE.DoubleSide }));
      pennant.position.set(0.35, 4.5, 0);
      tent.add(pennant);
      // every tent turns its doorway toward the Party Tree
      tent.rotation.y = Math.atan2(tx - x, tz - z) - Math.PI / 2;
      tent.position.set(x, y, z);
      shadowed(tent);
      s.add(tent);
      this.colliders.push(post(x, z, 2.6));
    });
    const table = (x: number, z: number, ry: number) => {
      const g = new THREE.Group();
      g.add(boxMesh(4, 0.08, 0.8, OAK, 0, 0.72, 0));
      [-1.6, 1.6].forEach((tx) => {
        g.add(boxMesh(0.08, 0.7, 0.7, OAK, tx, 0.35, 0));
      });
      [-1.2, -0.4, 0.4, 1.2].forEach((tx) => {
        g.add(cylMesh(0.08, 0.08, 0.02, mat('#f2ead8', { roughness: 0.4 }), tx, 0.77, 0.15, 12));
        g.add(cylMesh(0.03, 0.025, 0.1, mat('#d8e8c8', { roughness: 0.3, transparent: true, opacity: 0.6 }), tx + 0.2, 0.81, -0.2, 8));
      });
      g.rotation.y = ry;
      this.onGround(g, x, z);
      this.onGround(contactShadow(4, 1, 0, 0, 0.35, 0), x, z, 0.035).rotation.y = ry;
      this.colliders.push(box(x, z, 4.1, 1));
    };
    table(5, 24.5, 0.1);
    table(10, 32, 1.3);
    // the bunting between poles
    for (let i = 0; i < 2; i++) {
      const a = new THREE.Vector3(-2 + i * 13, 0, 26 + i), b = new THREE.Vector3(5, 0, 30);
      a.y = heightAt(a.x, a.z) + 3.3;
      b.y = ty + 5.5;
      for (let k = 0; k < 14; k++) {
        const t = (k + 0.5) / 14;
        const p = new THREE.Vector3().lerpVectors(a, b, t);
        p.y -= Math.sin(t * Math.PI) * 0.8;
        const tri = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.3, 3), new THREE.MeshStandardMaterial({ color: ['#c82a2a', '#f2c84a', '#2a6ac8', '#f0f0e0'][k % 4], side: THREE.DoubleSide }));
        tri.position.copy(p);
        tri.rotation.x = Math.PI;
        s.add(tri);
      }
    }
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
      const post = cylMesh(0.045, 0.055, lineY + 0.15, FENCE, 0, (lineY + 0.15) / 2, 0, 8);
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
    this.look(barrel(-1.3, 0.55), 'A barrel', 'Rainwater, mostly. Once it was wine from the Old Winyards, and that year the lid went missing.', undefined, undefined, 3);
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
    [-0.55, 0.55].forEach((x) => well.add(boxMesh(0.1, 1.6, 0.1, OAK, x, 1.2, 0)));
    well.add(boxMesh(1.3, 0.08, 0.08, OAK, 0, 2.0, 0));
    const wellRoof = boxMesh(1.5, 0.05, 1.1, mat('#5a4030', { roughness: 1 }), 0, 2.25, 0);
    well.add(wellRoof);
    [-1, 1].forEach((sgn) => { const pitch = boxMesh(1.5, 0.05, 0.7, mat('#5a4030', { roughness: 1 }), 0, 2.2, sgn * 0.32); pitch.rotation.x = -sgn * 0.6; well.add(pitch); });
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
      // the lanterns hang round the crown, lit at night
      const pos: number[] = [];
      for (let i = 0; i < 70; i++) {
        const a = Math.random() * Math.PI * 2, r = 3 + Math.random() * 4.5;
        pos.push(Math.cos(a) * r, spec.height * 0.45 + Math.random() * spec.height * 0.3, Math.sin(a) * r);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const lanterns = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#ffc070', size: 0.4, transparent: true, depthWrite: false, sizeAttenuation: true }));
      lanterns.raycast = () => {};
      lanterns.position.copy(tree.position);
      lanterns.visible = this.night;
      this.scene.add(lanterns);
      this.partyLanterns = lanterns;
      this.nightOnly.push(lanterns);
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
