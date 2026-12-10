import * as THREE from 'three';

import { Water } from 'three/addons/objects/Water.js';

import { BRASS, DARK_WOOD, IRON, OAK, bench, boxMesh, contactShadow, cylMesh, mat, place, roundDoor, shadowed, slab, sphereMesh } from '../build';
import { PALETTES, Palette } from '../palette';
import { brick, canvasTexture, chessboard, flagstones, ochre, plaster, signboard, stone, waterNormals } from '../textures';
import { bush, cabbage, hollyhock, hydrangea, ivy, pot } from './plants';
import { Collider, Interactable, Seat, TimeOfDay, World, box, post } from '../types';
import { Grass } from './grass';
import { Butterflies, Fireflies, Fireworks, Smoke, SmokeRings } from './life';
import { Sky } from './sky';
import { groundAt, heightAt, makeFacePatch, makeGround, normalAt } from './terrain';
import { TreeSpec, Trees } from './trees';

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
const FENCE = mat('#8a8468', { roughness: 1 });

const GRASS: Record<TimeOfDay, [string, string]> = {
  golden: ['#1f4a0c', '#8fb02e'],
  day: ['#174e08', '#72b32a'],
  night: ['#0b1f12', '#3a6a4a'],
};

export class Garden implements World {
  readonly scene = new THREE.Scene();
  readonly place = 'the garden';
  readonly colliders: Collider[] = [];
  readonly interactables: Interactable[] = [];
  readonly spawn = { position: new THREE.Vector3(0, 0, 1.3), yaw: Math.PI };
  readonly benchSeat: Seat = { eye: new THREE.Vector3(2.4, 0.92, 0.85), look: new THREE.Vector3(2.9, 0.1, 9) };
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
  private partyLanterns: THREE.Points | null = null;
  private night = false;
  private doorPivot = new THREE.Group();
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
    const chimneyTop = new THREE.Vector3(-5.7, heightAt(-5.7, -4.4) + 1.45, -4.4);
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
    if (p.z > 37.5) p.z = 37.5;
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
  }

  openDoor(): void { this.doorTarget = 1; }
  shutDoor(): void { this.doorTarget = 0; this.doorOpen = 0; this.doorPivot.rotation.y = 0; }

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
    this.washing.forEach((c, i) => (c.rotation.z = Math.sin(time * 1.3 + i) * 0.12));
    // the sun's shadow box follows you about
    const p = PALETTES[this.time];
    const texel = 48 / 2048;
    const snapped = new THREE.Vector3(Math.round(cam.x / texel) * texel, Math.round(cam.y / texel) * texel, Math.round(cam.z / texel) * texel);
    this.sun.position.copy(snapped).addScaledVector(p.sunDir, 50);
    this.sun.target.position.copy(snapped);
    this.sun.target.updateMatrixWorld();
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

  /** Where there is no grass: the path, the beds, the lane, under the house and the tree. */
  private paintMask(): { mask: THREE.Texture; min: THREE.Vector2; size: THREE.Vector2 } {
    const min = new THREE.Vector2(-24, -12), size = new THREE.Vector2(48, 48);
    const px = (x: number) => ((x - min.x) / size.x) * 512;
    const pz = (z: number) => ((z - min.y) / size.y) * 512;
    const tex = canvasTexture(512, 512, (ctx) => {
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = '#000';
      ctx.strokeStyle = '#000';
      ctx.lineCap = 'round';
      ctx.lineWidth = (1.2 / 48) * 512;
      ctx.beginPath();
      this.pathPoints().forEach((p, i) => (i ? ctx.lineTo(px(p.x), pz(p.z)) : ctx.moveTo(px(p.x), pz(p.z))));
      ctx.stroke();
      // the lane
      ctx.fillRect(0, pz(9.7), 512, pz(11.9) - pz(9.7));
      // the house front and the step before the door; the Hill above keeps its grass
      ctx.fillRect(px(-19.8), pz(-2.0), px(7.8) - px(-19.8), pz(-0.1) - pz(-2.0));
      ctx.beginPath();
      ctx.ellipse(px(0), pz(0.6), (1.4 / 48) * 512, (0.9 / 48) * 512, 0, 0, Math.PI * 2);
      ctx.fill();
      // the beds and the vegetable patch, which keeps a few tufts
      ctx.fillRect(px(-3.3), pz(0.6), px(-1.2) - px(-3.3), pz(3.4) - pz(0.6));
      ctx.fillRect(px(1.4), pz(1.9), px(3.4) - px(1.4), pz(3.6) - pz(1.9));
      ctx.fillStyle = '#333';
      ctx.fillRect(px(4.2), pz(3.2), px(7.4) - px(4.2), pz(6.2) - pz(3.2));
      ctx.fillStyle = '#000';
      // under the bench
      ctx.fillRect(px(1.6), pz(0.5), px(3.2) - px(1.6), pz(1.3) - pz(0.5));
      // the grass grows right up to the Party Tree and the tents: a bare ring under them reads as
      // a dark disc on the field
    }, 1, false);
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.flipY = false;
    tex.repeat.set(1, 1);
    return { mask: tex, min, size };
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
    const front = mat('#ffffff', { map: ochre(), roughness: 1 });
    const turf = mat('#4f7a2a', { roughness: 1 });
    const brickMat = mat('#ffffff', { map: brick(2), roughness: 1 });
    const frameM = mat('#2f5220', { roughness: 0.8 });
    const g = new THREE.Group();
    const X0 = -19.8, X1 = 7.8;
    // the front steps in and out along its length, as the set's does, each room its own bay
    const bays: [number, number, number][] = [[-19.8, -14.7, -0.35], [-14.7, -8.9, -0.1], [-8.9, -2.6, 0.0], [-2.6, 2.6, 0.3], [2.6, 7.8, 0.05]];
    const bayZ = (x: number): number => (bays.find(([a, b]) => x >= a && x < b) ?? bays[2])[2];
    bays.forEach(([a, b, dz]) => {
      const w = b - a, cx = (a + b) / 2;
      const block = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, 2.3, 1.8), [front, front, turf, front, front, front]);
      block.position.set(cx, 1.15, -1.2 + dz);
      block.receiveShadow = true;
      block.castShadow = true;
      g.add(block);
      g.add(boxMesh(w, 0.3, 0.08, brickMat, cx, 0.15, -0.27 + dz));
      const brow = cylMesh(0.55, 0.55, w + 0.3, turf, cx, 2.3, -0.6 + dz, 14);
      brow.rotation.z = Math.PI / 2;
      g.add(brow);
      // grass hangs down over the lip
      for (let x = a + 0.5; x < b; x += 0.9) {
        const tuft = bush(0.3, '#7ab84a', 36, false);
        tuft.position.set(x + Math.sin(x * 3) * 0.2, 2.05, -0.28 + dz);
        tuft.rotation.x = 1.1;
        g.add(tuft);
      }
    });
    [X0 - 0.2, X1 + 0.2].forEach((x) => {
      const shoulder = sphereMesh(1.3, turf, x, 1.1, -1.0, 14);
      shoulder.scale.set(1, 1.0, 1.3);
      g.add(shoulder);
      const foot = bush(0.9, '#4a8a34', 160);
      foot.position.set(x + (x < 0 ? -0.3 : 0.3), 0, -0.3);
      g.add(foot);
    });
    // the door, in its brick arch, with the porch over it and a lantern hanging from the porch
    const door = roundDoor(0.72);
    door.position.set(0.72, 0, 0);
    shadowed(door);
    this.doorPivot.add(door);
    this.doorPivot.position.set(-0.72, 0.86, -0.25 + 0.3);
    g.add(this.doorPivot);
    const hall = new THREE.Mesh(new THREE.CircleGeometry(0.72, 32), new THREE.MeshBasicMaterial({ color: '#1a1008' }));
    hall.position.set(0, 0.86, 0.0);
    g.add(hall);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.11, 10, 48), brickMat);
    arch.position.set(0, 0.86, 0.02);
    g.add(arch);
    const porch = new THREE.Group();
    porch.add(boxMesh(2.6, 0.14, 0.2, DARK_WOOD, 0, 0, 0));
    [-1.1, 1.1].forEach((x) => {
      porch.add(boxMesh(0.12, 0.12, 0.7, DARK_WOOD, x, -0.08, 0.3));
      const brace = boxMesh(0.1, 0.1, 0.6, DARK_WOOD, x, -0.35, 0.18);
      brace.rotation.x = -0.9;
      porch.add(brace);
    });
    const roof = boxMesh(2.9, 0.06, 0.9, mat('#5a4030', { roughness: 1 }), 0, 0.14, 0.33);
    roof.rotation.x = 0.28;
    porch.add(roof);
    for (let i = 0; i < 5; i++) {
      const shingle = boxMesh(2.9, 0.02, 0.18, mat(i % 2 ? '#6a4a36' : '#5a4030', { roughness: 1 }), 0, 0.18 + i * 0.045, 0.72 - i * 0.16);
      shingle.rotation.x = 0.28;
      porch.add(shingle);
    }
    porch.position.set(0, 2.02, 0.1);
    g.add(porch);
    const lamp = lanternOutside();
    lamp.position.set(0.85, 1.72, 0.55);
    g.add(lamp);
    g.add(cylMesh(0.006, 0.006, 0.16, IRON, 0.85, 2.0, 0.55, 4));
    const lampLight = new THREE.PointLight('#ffb766', 7, 8, 2);
    lampLight.position.set(0.85, 1.7, 0.7);
    g.add(lampLight);
    this.nightOnly.push(lampLight);
    const step = boxMesh(1.8, 0.1, 0.7, mat('#8a8070', { roughness: 1 }), 0, 0.05, 0.4);
    step.receiveShadow = true;
    g.add(step);
    this.look(door, 'The front door', 'Round, green, with a brass knob in the exact middle. Low on the left someone has scratched a mark in the new paint, and after dark it shows a faint blue.', 'go in', () => this.hooks.door(), 2.4);
    // the windows of the best rooms, each where its room is, lit from inside after dark
    [-5.7, -11.7, -17.2, 5.2].forEach((x) => {
      const glow = new THREE.MeshStandardMaterial({ color: '#3a3020', emissive: '#ffb347', emissiveIntensity: 0.3, roughness: 0.3 });
      this.windows.push(glow);
      const dz = bayZ(x);
      const pane = new THREE.Mesh(new THREE.CircleGeometry(0.4, 32), glow);
      pane.position.set(x, 1.3, -0.27 + dz);
      g.add(pane);
      const frame = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.045, 10, 40), frameM);
      frame.position.set(x, 1.3, -0.24 + dz);
      g.add(frame);
      g.add(boxMesh(0.8, 0.035, 0.03, frameM, x, 1.3, -0.23 + dz), boxMesh(0.035, 0.8, 0.03, frameM, x, 1.3, -0.23 + dz));
      const warch = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.08, 8, 40), brickMat);
      warch.position.set(x, 1.3, -0.28 + dz);
      g.add(warch);
      g.add(boxMesh(1.0, 0.1, 0.25, brickMat, x, 0.78, -0.17 + dz));
      // a pot of geraniums on the sill
      const p = pot(0.1);
      p.position.set(x + 0.2, 0.83, -0.12 + dz);
      g.add(p);
    });
    // pots either side of the door, hydrangeas along the foot of the wall, ivy up it
    [[-1.3, 0.25, '#c8302a'], [1.4, 0.3, '#e8a0b0'], [-2.6, 0.2, '#c8302a']].forEach(([x, z, c]) => {
      const p = pot(0.16, c as string);
      p.position.set(x as number, 0, z as number);
      g.add(p);
      this.colliders.push(post(x as number, z as number, 0.2));
    });
    [[-8.6, '#8aa0d8'], [-14.5, '#e8a0c0'], [-3.9, '#8aa0d8'], [3.2, '#b8a0d8'], [-19.2, '#8aa0d8']].forEach(([x, c]) => {
      const h = hydrangea(c as string);
      h.position.set(x as number, 0, 0.25 + bayZ(x as number));
      g.add(h);
      this.colliders.push(post(x as number, 0.25, 0.55));
    });
    [[-2.0, 1.9], [2.1, 2.0], [-8.4, 1.6], [-15.9, 2.0], [6.9, 1.5]].forEach(([x, h]) => {
      const v = ivy(h, 1.1);
      v.position.set(x, 0.1, -0.26 + bayZ(x));
      g.add(v);
    });
    s.add(g);
    bays.forEach(([a, b, dz]) => this.colliders.push(box((a + b) / 2, -1.2 + dz, b - a, 1.9)));
    this.colliders.push(post(X0 - 0.5, -0.5, 1.0), post(X1 + 0.5, -0.5, 1.0));
    this.look(g.children[0], 'The front of Bag End', 'Ochre plaster in the face of the Hill, brick round every window, and a porch over the door for the rain. The best rooms are along this front, for they are the only ones with windows.', undefined, undefined, 6);

    // the chimneys up on the Hill, over the parlour fire and the kitchen range, smoking
    [[-5.7, -4.4], [-17.2, -4.6]].forEach(([cx, cz], i) => {
      const chimney = new THREE.Group();
      chimney.add(boxMesh(0.55, 1.5, 0.55, brickMat, 0, 0.75, 0));
      chimney.add(boxMesh(0.7, 0.1, 0.7, brickMat, 0, 1.3, 0));
      chimney.add(cylMesh(0.14, 0.17, 0.3, mat('#8a5a3a'), 0, 1.45, 0, 12));
      shadowed(chimney);
      this.onGround(chimney, cx, cz, -0.2);
      this.colliders.push(post(cx, cz, 0.5));
      if (i === 0) this.look(chimney, 'The chimney', 'Smoke from the parlour fire. When it comes out in rings, Bilbo has company, and the company is smoking too.', undefined, undefined, 8);
      if (i === 1) {
        const smoke = new Smoke(new THREE.Vector3(cx, heightAt(cx, cz) + 1.45, cz), 24, 0.45, new THREE.Vector3(0.3, 0, 0.12), 0.8);
        s.add(smoke.points);
        this.extraSmoke.push(smoke);
      }
    });

    // the bench by the door, for a pipe of a morning
    const b = bench();
    b.position.set(2.4, heightAt(2.4, 0.9), 0.9);
    shadowed(b);
    s.add(b);
    this.colliders.push(box(2.4, 0.9, 1.5, 0.5));
    this.onGround(contactShadow(1.5, 0.6, 0, 0, 0.4, 0), 2.4, 0.9, 0.035);
    this.look(b, 'The bench', 'Where Bilbo sits of a morning with a pipe. A wizard sat beside him here once and talked him into something; and later, in a cart below, talked a cousin into something else.', 'sit down', () => this.hooks.sit(), 2.4);
    const clay = mat('#e9dcc8', { roughness: 0.7 });
    const pipeStem = cylMesh(0.007, 0.009, 0.3, clay, 3.0, heightAt(2.4, 0.9) + 0.46, 0.85, 8);
    pipeStem.rotation.z = Math.PI / 2;
    pipeStem.rotation.y = 0.4;
    s.add(pipeStem);
    s.add(cylMesh(0.022, 0.018, 0.04, clay, 3.13, heightAt(2.4, 0.9) + 0.48, 0.8, 12));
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

  // ---------------------------------------------------------------- path, fence, lane

  private path(): void {
    const pts = this.pathPoints();
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    const half = 0.55;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const q = pts[Math.min(i + 1, pts.length - 1)];
      const o = pts[Math.max(i - 1, 0)];
      const t = new THREE.Vector2(q.x - o.x, q.z - o.z).normalize();
      const n = new THREE.Vector2(-t.y, t.x);
      [-1, 1].forEach((side) => {
        const x = p.x + n.x * half * side, z = p.z + n.y * half * side;
        pos.push(x, groundAt(x, z) + 0.04, z);
        uv.push(side * 0.5 + 0.5, i * 0.6);
      });
      if (i < pts.length - 1) {
        const a = i * 2;
        idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const tex = flagstones(1);
    tex.repeat.set(1, 1);
    const path = new THREE.Mesh(geo, mat('#ffffff', { map: tex, roughness: 1 }));
    path.receiveShadow = true;
    this.scene.add(path);

    // the lane along the bottom of the garden, packed earth
    const lane: number[] = [], lidx: number[] = [];
    for (let i = 0; i <= 60; i++) {
      const x = -60 + (i / 60) * 120;
      [9.9, 11.7].forEach((z) => lane.push(x, groundAt(x, z) + 0.04, z));
      if (i < 60) {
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
    for (let x = -21; x <= 10.51; x += 1.5) if (Math.abs(x) > 0.9) posts.push(x);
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
    this.colliders.push(box(-10.9, fz, 20.2, 0.2), box(5.6, fz, 9.6, 0.2));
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
    const s = this.scene;
    const soil = mat('#4a3320', { roughness: 1 });
    const stem = mat('#3f7a2a', { roughness: 1 });
    const leaf = mat('#4a8a32', { roughness: 1 });

    const sunflower = (x: number, z: number) => {
      const g = new THREE.Group();
      const h = 1.4 + Math.random() * 0.5;
      g.add(cylMesh(0.014, 0.024, h, stem, 0, h / 2, 0, 6));
      [0.4, 0.7, 1.0].forEach((y, i) => {
        const l = sphereMesh(0.12, leaf, (i % 2 ? 0.1 : -0.1), y * h * 0.8, 0, 8);
        l.scale.set(1, 0.3, 0.6);
        g.add(l);
      });
      const head = new THREE.Group();
      head.add(cylMesh(0.09, 0.09, 0.03, mat('#4a2a10', { roughness: 1 }), 0, 0, 0, 20));
      const petal = mat('#f2b53a', { roughness: 0.9, side: THREE.DoubleSide });
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const p = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.12), petal);
        p.position.set(Math.cos(a) * 0.14, 0, Math.sin(a) * 0.14);
        p.rotation.order = 'YXZ';
        p.rotation.set(-Math.PI / 2, Math.atan2(-Math.cos(a), -Math.sin(a)), 0);
        head.add(p);
      }
      head.position.y = h;
      head.rotation.set(1.0, 0, 0);
      g.add(head);
      return this.onGround(g, x, z);
    };
    const lavender = (x: number, z: number) => {
      const g = new THREE.Group();
      for (let i = 0; i < 9; i++) {
        const a = Math.random() * Math.PI * 2, r = Math.random() * 0.12;
        g.add(cylMesh(0.004, 0.006, 0.3, mat('#6a8a5a'), Math.cos(a) * r, 0.15, Math.sin(a) * r, 4));
        const f = sphereMesh(0.02, mat('#8a6ab8'), Math.cos(a) * r, 0.32, Math.sin(a) * r, 6);
        f.scale.y = 2.2;
        g.add(f);
      }
      return this.onGround(g, x, z);
    };

    // the bed left of the path: hollyhocks and lavender against the house
    const bedL = this.onGround(boxMesh(2.0, 0.12, 2.7, soil), -2.25, 2.0, 0.02);
    bedL.receiveShadow = true;
    const stoneMat = mat('#ffffff', { map: stone(1), roughness: 1 });
    this.onGround(boxMesh(2.1, 0.18, 0.12, stoneMat), -2.25, 3.4, 0.06);
    this.onGround(boxMesh(0.12, 0.18, 2.8, stoneMat), -1.2, 2.0, 0.06);
    this.onGround(boxMesh(0.12, 0.18, 2.8, stoneMat), -3.3, 2.0, 0.06);
    const hollies: THREE.Object3D[] = [];
    ['#e86a8a', '#d83a3a', '#f4e4e0', '#f2c84a', '#c8406a', '#f0a0b0'].forEach((c, i) => hollies.push(this.onGround(hollyhock(c), -3.0 + (i % 3) * 0.6 + Math.random() * 0.2, 1.0 + Math.floor(i / 3) * 0.8)));
    lavender(-2.0, 2.9); lavender(-2.7, 2.9); lavender(-1.5, 2.4);
    this.colliders.push(box(-2.25, 2.0, 2.1, 2.8));
    this.look(hollies[0], 'Hollyhocks', 'Along the path the way Belladonna planted them, and every summer since. The bees know the way without being told.', undefined, undefined, 3);

    // the bed right of the path: sunflowers that look at the Hill
    const bedR = this.onGround(boxMesh(2.0, 0.12, 1.7, soil), 2.4, 2.75, 0.02);
    bedR.receiveShadow = true;
    this.onGround(boxMesh(2.1, 0.18, 0.12, stoneMat), 2.4, 3.6, 0.06);
    this.onGround(boxMesh(2.1, 0.18, 0.12, stoneMat), 2.4, 1.9, 0.06);
    const suns = [sunflower(1.7, 2.3), sunflower(2.4, 2.9), sunflower(3.1, 2.4), sunflower(2.0, 3.2), sunflower(2.9, 3.3)];
    this.colliders.push(box(2.4, 2.75, 2.1, 1.8));
    this.look(suns[1], 'Sunflowers', 'Sam Gamgee’s. He talks to them, and they have grown taller for it than any in the Shire, and a good deal taller than Sam.', undefined, undefined, 3);

    // the vegetable patch: cabbages in rows, and potatoes
    const cabbages: THREE.Object3D[] = [];
    for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) cabbages.push(this.onGround(cabbage(), 4.6 + i * 0.7, 3.6 + r * 0.6));
    for (let i = 0; i < 4; i++) {
      const mound = this.onGround(sphereMesh(0.3, soil, 0, 0, 0, 10), 4.6 + i * 0.7, 5.6, -0.12);
      mound.scale.set(1, 0.4, 1.5);
      for (let k = 0; k < 3; k++) {
        const tuft = this.onGround(new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 6), leaf), 4.6 + i * 0.7 + (k - 1) * 0.12, 5.4 + k * 0.22, 0.1);
        tuft.rotation.z = (k - 1) * 0.4;
      }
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
    const hedge = mat('#2f5a22', { roughness: 1 });
    const row = (x0: number, z0: number, x1: number, z1: number, name?: string) => {
      const g = new THREE.Group();
      const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.55);
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
        const b = sphereMesh(0.5 + Math.random() * 0.15, hedge, x, heightAt(x, z) + 0.45, z, 10);
        b.scale.y = 0.85;
        b.castShadow = true;
        g.add(b);
      }
      this.scene.add(g);
      if (name) this.look(g, name, 'Clipped every second Tuesday by Sam, whether it needs it or not. A hedge is mostly an excuse to be in the garden.', undefined, undefined, 3);
      return g;
    };
    row(-21.5, 0.5, -21.5, 8.5, 'The hedge');
    row(10.2, 0.5, 10.2, 8.5);
    row(-22.5, 9.6, -30, 9.6);
    row(11, 9.6, 18, 9.6);
    this.colliders.push(box(-21.5, 4.5, 1.0, 8.5), box(10.2, 4.5, 1.0, 8.5));
  }

  // ---------------------------------------------------------------- the neighbours and the field

  private neighbours(): void {
    const front = mat('#ffffff', { map: plaster('#dcc9a0'), roughness: 1 });
    const turf = mat('#4f7a2a', { roughness: 1 });
    const brickMat = mat('#ffffff', { map: brick(2), roughness: 1 });
    const hole = (x: number, z: number, color: string, name: string, line: string) => {
      const g = new THREE.Group();
      const block = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.1, 1.6), [front, front, turf, front, front, front]);
      block.position.set(0, 1.05, -0.9);
      block.castShadow = true;
      g.add(block);
      const door = roundDoor(0.58);
      (door.children[0] as THREE.Mesh).material = mat(color, { roughness: 0.75 });
      door.position.set(0, 0.7, -0.08);
      g.add(door);
      const arch = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.08, 8, 40), brickMat);
      arch.position.set(0, 0.7, -0.1);
      g.add(arch);
      const w = new THREE.Mesh(new THREE.CircleGeometry(0.28, 24), new THREE.MeshStandardMaterial({ color: '#3a3020', emissive: '#ffb347', emissiveIntensity: 0.3 }));
      this.windows.push(w.material as THREE.MeshStandardMaterial);
      w.position.set(1.4, 1.1, -0.09);
      g.add(w);
      const chimney = boxMesh(0.4, 0.9, 0.4, brickMat, -0.8, 2.3, -1.2);
      g.add(chimney);
      const y = heightAt(x, z + 0.4);
      g.position.set(x, y, z);
      this.scene.add(g);
      this.colliders.push(box(x, z - 0.9, 4.4, 1.8));
      this.look(door, name, line, undefined, undefined, 4);
      const smoke = new Smoke(new THREE.Vector3(x - 0.8, y + 2.8, z - 1.2), 20, 0.4, new THREE.Vector3(0.3, 0, 0.1), 0.6);
      this.scene.add(smoke.points);
      this.extraSmoke.push(smoke);
    };
    hole(-27, -0.6, '#c8a030', 'Number Three, Bagshot Row', 'Where the Gamgees live, under the Hill below Bag End. Smoke means the Gaffer is in, and has opinions about the potatoes.');
    hole(15.5, -0.8, '#8a2a2a', 'A red door', 'Another hole in the Hill. Its people are at the Green Dragon, where a Brandybuck has promised a song.');
    hole(-34, -2.0, '#3a5a8a', 'A blue door', 'The Boffins’. They keep the quietest hole on the Row and the loudest dog.');
    hole(23.5, -2.4, '#8a6a2a', 'A brown door', 'Old Noakes, who has opinions about the Bagginses and shares them at the Ivy Bush.');
  }
  private extraSmoke: Smoke[] = [];

  private partyField(): void {
    const s = this.scene;
    const tx = 5, tz = 30;
    const ty = heightAt(tx, tz);
    // the tree itself is a real oak, grown once the tree library has loaded; its lanterns hang
    // from the crown then. Here is only its light.
    this.treeLight.position.set(tx, ty + 4.5, tz);

    // the tents, the tables and a cart
    const canvas = [mat('#e0d2ae', { roughness: 1 }), mat('#c8705c', { roughness: 1 }), mat('#d4b060', { roughness: 1 })];
    [[-2, 26], [11, 27], [3, 35]].forEach(([x, z], i) => {
      const y = heightAt(x, z);
      const tent = new THREE.Group();
      tent.add(place(new THREE.Mesh(new THREE.ConeGeometry(2.4, 2.0, 12), canvas[i % 3]), 0, 2.2, 0));
      tent.add(cylMesh(0.06, 0.06, 3.3, OAK, 0, 1.65, 0, 8));
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        const wall = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.3), new THREE.MeshStandardMaterial({ color: canvas[i % 3].color, side: THREE.DoubleSide, roughness: 1 }));
        wall.position.set(Math.cos(a) * 2.3, 0.65, Math.sin(a) * 2.3);
        wall.rotation.y = -a + Math.PI / 2;
        tent.add(wall);
      }
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.3), new THREE.MeshStandardMaterial({ color: '#c82a2a', side: THREE.DoubleSide }));
      flag.position.set(0.25, 3.4, 0);
      tent.add(flag);
      tent.position.set(x, y, z);
      shadowed(tent);
      s.add(tent);
      this.colliders.push(post(x, z, 2.5));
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
    // the cart that came up the lane, fireworks and all
    const cart = new THREE.Group();
    cart.add(boxMesh(1.4, 0.5, 0.9, OAK, 0, 0.6, 0));
    [-0.5, 0.5].forEach((x) => {
      const w = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.06, 8, 20), DARK_WOOD);
      w.position.set(x, 0.4, 0.5);
      cart.add(w);
      const w2 = w.clone();
      w2.position.z = -0.5;
      cart.add(w2);
    });
    [-0.3, 0.3].forEach((x) => cart.add(cylMesh(0.03, 0.03, 1.4, OAK, x, 0.55, -1.3, 6).rotateX(Math.PI / 2)));
    for (let i = 0; i < 5; i++) cart.add(cylMesh(0.04, 0.04, 0.8 + Math.random() * 0.3, mat(['#c82a2a', '#2a6ac8', '#f2c84a'][i % 3]), (i - 2) * 0.2, 1.05, (i % 2) * 0.3 - 0.15, 8).rotateZ((i - 2) * 0.1));
    cart.rotation.y = 1.4;
    shadowed(cart);
    this.onGround(cart, -3.5, 12.5);
    this.colliders.push(post(-3.5, 12.5, 1.1));
    this.onGround(contactShadow(1.6, 1.2, 0, 0, 0.35, 0), -3.5, 12.5, 0.035);
    this.look(cart, 'A cart in the lane', 'Fireworks, in a cart, under an old blanket that is fooling nobody. Two young hobbits have been seen near it, and one dragon is expected.', undefined, undefined, 5);
  }

  private theWater(): void {
    const s = this.scene;
    const level = -4.3;
    // the lake, which reflects the sky and the trees (three's Water: a mirror with ripples)
    const lakeGeo = new THREE.CircleGeometry(30, 64);
    lakeGeo.scale(1, 0.55, 1);
    if (this.quality < 1) {
      const plain = new THREE.Mesh(lakeGeo, new THREE.MeshStandardMaterial({ color: '#3f6a86', roughness: 0.2, metalness: 0.1 }));
      plain.rotation.x = -Math.PI / 2;
      plain.position.set(2, level, 47);
      plain.raycast = () => {};
      s.add(plain);
    } else {
      this.water = new Water(lakeGeo, {
        textureWidth: 512, textureHeight: 512, waterNormals: waterNormals(), sunDirection: new THREE.Vector3(0, 1, 0),
        sunColor: '#ffffff', waterColor: '#2d5a70', distortionScale: 1.6, fog: true,
      });
      this.water.rotation.x = -Math.PI / 2;
      this.water.position.set(2, level, 47);
      this.water.raycast = () => {};
      s.add(this.water);
    }
    // the stream that leaves it to the west
    const streamGeo = new THREE.PlaneGeometry(60, 4.2);
    const stream = new THREE.Mesh(streamGeo, new THREE.MeshStandardMaterial({ color: '#3f6a86', roughness: 0.25, metalness: 0.1, transparent: true, opacity: 0.9 }));
    stream.rotation.x = -Math.PI / 2;
    stream.position.set(-52, level - 0.15, 47);
    stream.raycast = () => {};
    s.add(stream);

    // the Old Mill at the outlet, its wheel in the stream
    const mill = new THREE.Group();
    const stoneMat = mat('#ffffff', { map: stone(2), roughness: 1 });
    mill.add(slab(4, 3.6, 3.6, stoneMat, 0, 1.8, 0));
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.3, 2.0, 4), mat('#6a4a30', { roughness: 1 }));
    roof.position.y = 4.6;
    roof.rotation.y = Math.PI / 4;
    mill.add(roof);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.12, 8, 24), DARK_WOOD);
    wheel.position.set(0, 1.0, 2.6);
    for (let i = 0; i < 8; i++) {
      const spoke = boxMesh(0.08, 3.3, 0.08, DARK_WOOD, 0, 0, 0);
      spoke.rotation.z = (i / 8) * Math.PI * 2;
      wheel.add(spoke);
      const paddle = boxMesh(0.5, 0.3, 0.06, DARK_WOOD, Math.cos((i / 8) * Math.PI * 2) * 1.7, Math.sin((i / 8) * Math.PI * 2) * 1.7, 0);
      paddle.rotation.z = (i / 8) * Math.PI * 2;
      wheel.add(paddle);
    }
    mill.add(wheel);
    mill.add(boxMesh(1.0, 1.6, 0.1, DARK_WOOD, -1.8, 0.8, -1.0).rotateY(Math.PI / 2));
    const noticeboard = boxMesh(1.2, 0.8, 0.06, DARK_WOOD, -3.2, 1.3, 1.2);
    mill.add(noticeboard, boxMesh(0.08, 1.4, 0.08, DARK_WOOD, -3.2, 0.7, 1.2));
    mill.position.set(-23, heightAt(-23, 43.5), 43.5);
    shadowed(mill);
    s.add(mill);
    this.colliders.push(box(-23, 43.5, 4.2, 3.8));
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
      const arch2 = arch.clone();
      arch2.position.x = 0;
      bridge.add(arch2);
    });
    bridge.position.set(-32, level - 0.6, 47);
    shadowed(bridge);
    s.add(bridge);
    this.look(bridge, 'The stone bridge', 'Two arches over the stream below the mill, and the way to the Green Dragon. Hobbits cross it slowly, because the Dragon is on the other side and will keep.', undefined, undefined, 80);
  }
  private millWheel: THREE.Mesh | null = null;

  /** The things that say who lives here: a washing line, a bee skep, barrels, a pumpkin, cheese, a chessboard. */
  private props(): void {
    const s = this.scene;
    // the washing line beside the house
    const lineY = 1.5;
    [[5.2, 2.2], [8.2, 4.4]].forEach(([x, z]) => {
      const post = cylMesh(0.04, 0.05, lineY + 0.1, FENCE, 0, (lineY + 0.1) / 2, 0, 8);
      this.onGround(post, x, z);
    });
    const a = new THREE.Vector3(5.2, heightAt(5.2, 2.2) + lineY, 2.2), b = new THREE.Vector3(8.2, heightAt(8.2, 4.4) + lineY, 4.4);
    s.add(this.bar(a, b, 0.012, mat('#d8d0c0')));
    const cloths = ['#e8e2d6', '#b7443a', '#6a7a9a', '#e8e2d6', '#c8a040'];
    for (let i = 0; i < 5; i++) {
      const t = (i + 0.5) / 5;
      const p = new THREE.Vector3().lerpVectors(a, b, t);
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.34 + (i % 2) * 0.2, 0.42 + (i % 3) * 0.1), new THREE.MeshStandardMaterial({ color: cloths[i], side: THREE.DoubleSide, roughness: 1 }));
      cloth.position.set(p.x, p.y - 0.24, p.z);
      cloth.lookAt(p.x + (b.z - a.z), cloth.position.y, p.z - (b.x - a.x));
      cloth.castShadow = true;
      s.add(cloth);
      this.washing.push(cloth);
    }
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
    stump(-25, 1.2);
    const cheese = new THREE.Group();
    [0, 0.12].forEach((y, i) => cheese.add(cylMesh(0.22 - i * 0.02, 0.22 - i * 0.02, 0.11, mat(i ? '#e9c76a' : '#d9a848', { roughness: 0.8 }), 0, 0.5 + y, 0, 18)));
    this.onGround(cheese, -25, 1.2);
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
    this.onGround(table, 16.5, 1.6);
    this.colliders.push(post(16.5, 1.6, 0.6));
    this.look(table, 'A game of chess', 'Left mid-game outside the red door, white to move. It has been white to move since before the party.', undefined, undefined, 4);
    // flour sacks by the mill
    for (let i = 0; i < 4; i++) {
      const sack = sphereMesh(0.3, mat('#d8ccb0', { roughness: 1 }), 0, 0.28, 0, 10);
      sack.scale.set(1, 1.1, 0.8);
      this.onGround(sack, -20.2 + (i % 2) * 0.55, 41.4 + Math.floor(i / 2) * 0.5, (i > 1 ? 0.5 : 0));
    }
  }
  private washing: THREE.Mesh[] = [];

  /** Dry-stone walls along the lane, with a gap for the field gate. */
  private walls(): void {
    const stoneMat = mat('#ffffff', { map: stone(1), roughness: 1 });
    const wall = (x0: number, x1: number, z: number) => {
      for (let x = x0; x < x1; x += 1.0) {
        const y = heightAt(x + 0.5, z);
        const piece = slab(1.02, 0.7, 0.45, stoneMat, x + 0.5, y + 0.3, z);
        piece.rotation.z = (Math.sin(x * 3.1) * 0.02);
        piece.castShadow = true;
        this.scene.add(piece);
        if (Math.sin(x * 7.3) > 0.3) this.scene.add(sphereMesh(0.14, stoneMat, x + 0.5 + Math.sin(x) * 0.3, y + 0.7, z, 8));
      }
      this.colliders.push(box((x0 + x1) / 2, z, x1 - x0, 0.5));
    };
    wall(-40, -2, 12.4);
    wall(2, 40, 12.4);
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

  /** The inn across the Water, thatched, its windows lit after dark. */
  private greenDragon(): void {
    const s = this.scene;
    const x = -4, z = 67;
    const y = groundAt(x, z);
    const inn = new THREE.Group();
    const stoneMat = mat('#ffffff', { map: stone(2), roughness: 1 });
    inn.add(slab(10, 3.4, 6, stoneMat, 0, 1.7, 0));
    const thatch = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 10.8, 20, 1, false, 0, Math.PI), mat('#b89a5a', { roughness: 1 }));
    thatch.rotation.z = Math.PI / 2;
    thatch.rotation.y = Math.PI / 2;
    thatch.scale.set(0.75, 1, 1);
    thatch.position.y = 3.4;
    inn.add(thatch);
    [-3.3, 3.3].forEach((ex) => inn.add(slab(0.3, 3.0, 5.2, stoneMat, ex * 1.5, 4.6, 0)));
    const glow = new THREE.MeshStandardMaterial({ color: '#4a3a20', emissive: '#ffb347', emissiveIntensity: 0.3, roughness: 0.4 });
    this.windows.push(glow);
    [-3.4, -1.4, 1.4, 3.4].forEach((wx) => inn.add(boxMesh(0.9, 0.9, 0.08, glow, wx, 1.7, 3.0), boxMesh(1.0, 1.0, 0.06, DARK_WOOD, wx, 1.7, 2.98)));
    inn.add(boxMesh(1.1, 1.9, 0.1, mat('#3f6b2a', { roughness: 0.8 }), 0, 0.95, 3.02));
    inn.add(boxMesh(0.6, 1.6, 0.6, mat('#ffffff', { map: brick(2), roughness: 1 }), 3.5, 5.6, -1.2));
    // the sign, hung from a bracket
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.9), new THREE.MeshStandardMaterial({ map: signboard('THE GREEN\nDRAGON', '#2f5220', '#e9dcbb', 'bold 56px Georgia, serif'), roughness: 1, side: THREE.DoubleSide }));
    sign.position.set(-5.6, 3.0, 3.4);
    inn.add(sign, boxMesh(1.6, 0.06, 0.06, IRON, -5.4, 3.55, 3.4), boxMesh(0.06, 1.2, 0.06, IRON, -4.9, 3.0, 3.1));
    [[-5.2, 1.2, 3.4], [5.2, 1.2, 3.4]].forEach(([lx, ly, lz]) => {
      const lamp = boxMesh(0.2, 0.3, 0.2, new THREE.MeshStandardMaterial({ color: '#ffd080', emissive: '#ffb347', emissiveIntensity: 1.5 }), lx, ly, lz);
      inn.add(lamp);
      this.nightOnly.push(lamp);
    });
    inn.position.set(x, y, z);
    inn.rotation.y = Math.PI;
    shadowed(inn);
    s.add(inn);
    this.colliders.push(box(x, z, 10.4, 6.4));
    const smoke = new Smoke(new THREE.Vector3(x - 3.5, y + 6.4, z + 1.2), 24, 0.4, new THREE.Vector3(0.3, 0, 0.1), 0.8);
    s.add(smoke.points);
    this.extraSmoke.push(smoke);
    this.look(inn, 'The Green Dragon', 'The inn across the Water, with a thatched roof and the best beer in the Eastfarthing. A Brandybuck has promised a song tonight, and a Took has promised to sing over him.', undefined, undefined, 120);
  }

  /** Foxgloves along the path, pink and purple and white, the way the beds spill over. */
  private foxgloves(): void {
    const stem = mat('#4a7a32', { roughness: 1 });
    const colors = ['#c86aa0', '#9a5ab8', '#f0e0e8', '#d884b4'];
    const pts = this.pathPoints();
    for (let i = 0; i < 10; i++) {
      const p = pts[6 + i * 4];
      if (!p) break;
      const side = i % 2 ? 1 : -1;
      const x = p.x + side * (0.95 + (i % 3) * 0.15), z = p.z + (i % 2) * 0.3;
      const g = new THREE.Group();
      const h = 0.8 + (i % 4) * 0.12;
      g.add(cylMesh(0.01, 0.016, h, stem, 0, h / 2, 0, 6));
      const bell = mat(colors[i % colors.length], { roughness: 0.9 });
      for (let k = 0; k < 9; k++) {
        const y = h * 0.4 + (k / 9) * h * 0.55;
        const a = k * 2.1;
        const b = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.07, 7), bell);
        b.position.set(Math.cos(a) * 0.04, y, Math.sin(a) * 0.04);
        b.rotation.set(Math.PI + 0.5, a, 0);
        g.add(b);
      }
      for (let k = 0; k < 3; k++) {
        const l = sphereMesh(0.07, stem, (k - 1) * 0.07, 0.08, 0, 7);
        l.scale.y = 0.3;
        g.add(l);
      }
      g.rotation.z = (i % 2 ? 1 : -1) * 0.08;
      this.onGround(g, x, z);
    }
  }

  /** Call once a frame after `update` for the small smoke of the neighbours. */
  updateExtra(dt: number, time: number): void {
    this.extraSmoke.forEach((s) => s.update(dt, time));
  }
}
