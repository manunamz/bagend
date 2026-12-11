import * as THREE from 'three';

import { heightAt } from './terrain';

// The small moving things of the garden: fireflies after dark, butterflies by day, smoke from the
// chimney, and the rings a hobbit blows from a pipe on the bench.

const soft = (color: string, size: number) => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.5)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  return new THREE.PointsMaterial({ map: tex, color, size, transparent: true, depthWrite: false, sizeAttenuation: true, blending: THREE.NormalBlending });
};

export class Fireflies {
  readonly points: THREE.Points;
  private pos: Float32Array;
  private phase: Float32Array;
  private material: THREE.PointsMaterial;
  private n = 80;

  constructor(private range = 22) {
    this.pos = new Float32Array(this.n * 3);
    this.phase = new Float32Array(this.n);
    for (let i = 0; i < this.n; i++) {
      this.put(i, 0, 4, true);
      this.phase[i] = Math.random() * 100;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.material = soft('#c8ff5a', 0.14);
    this.material.blending = THREE.AdditiveBlending;
    this.points = new THREE.Points(geo, this.material);
    this.points.frustumCulled = false;
    this.points.raycast = () => {};
  }

  private put(i: number, cx: number, cz: number, anywhere: boolean): void {
    const a = Math.random() * Math.PI * 2;
    const r = anywhere ? Math.sqrt(Math.random()) * this.range : this.range * (0.7 + Math.random() * 0.3);
    const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    this.pos[i * 3] = x;
    this.pos[i * 3 + 1] = heightAt(x, z) + 0.3 + Math.random();
    this.pos[i * 3 + 2] = z;
  }

  update(dt: number, time: number, cam: THREE.Vector3, night: boolean): void {
    this.points.visible = night;
    if (!night) return;
    for (let i = 0; i < this.n; i++) {
      const x = this.pos[i * 3] + Math.sin(time * 0.7 + this.phase[i]) * 0.3 * dt;
      const z = this.pos[i * 3 + 2] + Math.cos(time * 0.6 + this.phase[i] * 1.3) * 0.3 * dt;
      if (Math.hypot(x - cam.x, z - cam.z) > this.range) {
        this.put(i, cam.x, cam.z, false);
        continue;
      }
      this.pos[i * 3] = x;
      this.pos[i * 3 + 2] = z;
      const g = heightAt(x, z);
      this.pos[i * 3 + 1] = THREE.MathUtils.clamp(this.pos[i * 3 + 1] + Math.sin(time * 0.9 + this.phase[i]) * 0.2 * dt, g + 0.2, g + 1.5);
    }
    // the whole swarm blinks in and out of step
    this.material.opacity = 0.55 + Math.sin(time * 2.1) * 0.25;
    this.points.geometry.getAttribute('position').needsUpdate = true;
  }
}

export class Butterflies {
  readonly group = new THREE.Group();
  private items: { mesh: THREE.Group; home: THREE.Vector3; phase: number; wings: THREE.Mesh[] }[] = [];

  constructor(spots: THREE.Vector3[]) {
    const colors = ['#f2b53a', '#e8e4d8', '#c7652b', '#7aa0d8'];
    spots.forEach((home, i) => {
      const g = new THREE.Group();
      const m = new THREE.MeshStandardMaterial({ color: colors[i % colors.length], side: THREE.DoubleSide, roughness: 1 });
      const wings = [-1, 1].map((s) => {
        const w = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.05), m);
        w.position.x = s * 0.03;
        g.add(w);
        return w;
      });
      g.position.copy(home);
      this.group.add(g);
      this.items.push({ mesh: g, home, phase: Math.random() * 10, wings });
    });
  }

  update(time: number, day: boolean): void {
    this.group.visible = day;
    if (!day) return;
    for (const b of this.items) {
      const t = time * 0.6 + b.phase;
      b.mesh.position.set(b.home.x + Math.sin(t) * 0.8 + Math.sin(t * 2.3) * 0.2, b.home.y + 0.3 + Math.sin(t * 1.7) * 0.25, b.home.z + Math.cos(t * 0.8) * 0.8);
      b.mesh.rotation.y = t;
      const flap = Math.sin(time * 18 + b.phase) * 1.1;
      b.wings[0].rotation.y = flap;
      b.wings[1].rotation.y = -flap;
    }
  }
}

/** Smoke that rises from a point and drifts off with the wind. */
export class Smoke {
  readonly points: THREE.Points;
  private pos: Float32Array;
  private age: Float32Array;
  private n: number;

  constructor(private origin: THREE.Vector3, n = 40, private rise = 0.5, private wind = new THREE.Vector3(0.35, 0, 0.1), size = 0.6) {
    this.n = n;
    this.pos = new Float32Array(n * 3);
    this.age = new Float32Array(n);
    for (let i = 0; i < n; i++) this.reset(i, Math.random());
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    const m = soft('#d8d2c8', size);
    m.opacity = 0.35;
    this.points = new THREE.Points(geo, m);
    this.points.frustumCulled = false;
    this.points.raycast = () => {};
  }

  private reset(i: number, age = 0): void {
    this.age[i] = age;
    this.pos[i * 3] = this.origin.x + (Math.random() - 0.5) * 0.1 + this.wind.x * age * 8;
    this.pos[i * 3 + 1] = this.origin.y + age * 8 * this.rise;
    this.pos[i * 3 + 2] = this.origin.z + (Math.random() - 0.5) * 0.1 + this.wind.z * age * 8;
  }

  update(dt: number, time: number): void {
    for (let i = 0; i < this.n; i++) {
      this.age[i] += dt / 8;
      if (this.age[i] > 1) this.reset(i);
      this.pos[i * 3] += (this.wind.x + Math.sin(time + i) * 0.1) * dt;
      this.pos[i * 3 + 1] += this.rise * dt;
      this.pos[i * 3 + 2] += (this.wind.z + Math.cos(time * 0.7 + i) * 0.1) * dt;
    }
    this.points.geometry.getAttribute('position').needsUpdate = true;
  }
}

/** Smoke rings from a pipe: each a thin ring that grows, drifts up and fades. */
/**
 * Smoke rings from the pipe on the bench, and every third time a ship: a little three-master of
 * smoke that sails out after the ring, through it, and away over the garden until it thins to
 * nothing, as a wizard once sent one through a hobbit's ring.
 */
export class SmokeRings {
  readonly group = new THREE.Group();
  private rings: { mesh: THREE.Mesh; age: number }[] = [];
  private geo = new THREE.TorusGeometry(0.06, 0.018, 8, 32);
  private ships: { points: THREE.Points; mat: THREE.PointsMaterial; dir: THREE.Vector3; age: number }[] = [];
  private pending: { from: THREE.Vector3; dir: THREE.Vector3; wait: number } | null = null;
  private puffs = 0;
  private shipGeo: THREE.BufferGeometry | null = null;

  puff(from: THREE.Vector3, dir: THREE.Vector3): void {
    const m = new THREE.MeshBasicMaterial({ color: '#e8e2d8', transparent: true, opacity: 0.5, depthWrite: false });
    const mesh = new THREE.Mesh(this.geo, m);
    mesh.position.copy(from);
    mesh.lookAt(from.clone().add(dir));
    mesh.userData.dir = dir.clone();
    this.group.add(mesh);
    this.rings.push({ mesh, age: 0 });
    this.puffs++;
    if (this.puffs % 3 === 0) this.pending = { from: from.clone(), dir: dir.clone(), wait: 0.7 };
  }

  /** The ship's shape, once: hull, keel, three masts with square sails, a bowsprit and a pennant, in points. */
  private shipShape(): THREE.BufferGeometry {
    if (this.shipGeo) return this.shipGeo;
    const pts: number[] = [];
    const add = (x: number, y: number, z: number) => pts.push(x, y, z);
    // the hull, bow toward +z, with a sheer that lifts both ends, and a keel below it
    for (let i = 0; i <= 44; i++) {
      const t = i / 44, z = (t - 0.5) * 0.56;
      const sheer = Math.pow(Math.abs(t - 0.5) * 2, 1.7) * 0.07;
      add(0, sheer, z);
      if (t > 0.08 && t < 0.92) {
        add(0.035, sheer - 0.01, z);
        add(-0.035, sheer - 0.01, z);
        if (i % 2 === 0) add(0, sheer - 0.045 + Math.abs(t - 0.5) * 0.05, z);
      }
    }
    // a high stern castle and the bowsprit
    for (let i = 0; i < 6; i++) add((i % 2 ? 0.02 : -0.02), 0.06 + i * 0.015, -0.26 + i * 0.012);
    for (let i = 0; i < 7; i++) add(0, 0.06 + i * 0.012, 0.28 + i * 0.02);
    // three masts, each with a square sail that bellies toward the bow
    [[-0.14, 0.26], [0.02, 0.32], [0.16, 0.24]].forEach(([mz, h]) => {
      for (let i = 0; i <= 10; i++) add(0, 0.02 + (h * i) / 10, mz);
      const w = h * 0.32;
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 6; c++) {
          const u = c / 5, v = r / 4;
          const x = (u - 0.5) * 2 * w;
          const belly = (1 - Math.pow((u - 0.5) * 2, 2)) * 0.035;
          add(x, 0.07 + v * (h - 0.1), mz + belly);
        }
      }
      // the yard across the top of the sail
      for (let c = 0; c <= 6; c++) add((c / 6 - 0.5) * 2 * w * 1.1, 0.07 + (h - 0.1), mz);
    });
    // a pennant from the mainmast
    for (let i = 0; i < 5; i++) add(0, 0.345 + Math.sin(i) * 0.006, 0.02 - i * 0.012);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.shipGeo = geo;
    return geo;
  }

  private ship(from: THREE.Vector3, dir: THREE.Vector3): void {
    const mat = soft('#ece6dc', 0.03);
    mat.opacity = 0.6;
    const points = new THREE.Points(this.shipShape(), mat);
    // it sails across the view, from the left, through where the ring has drifted to, and on
    const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
    const start = from.clone().addScaledVector(dir, 0.75).addScaledVector(right, -0.6);
    start.y -= 0.12;
    points.position.copy(start);
    points.lookAt(start.clone().add(right));
    points.frustumCulled = false;
    points.raycast = () => {};
    this.group.add(points);
    this.ships.push({ points, mat, dir: right, age: 0 });
  }

  update(dt: number): void {
    if (this.pending) {
      this.pending.wait -= dt;
      if (this.pending.wait <= 0) {
        this.ship(this.pending.from, this.pending.dir);
        this.pending = null;
      }
    }
    for (const sh of [...this.ships]) {
      sh.age += dt;
      const k = sh.age / 8;
      // it sails on, lifts a little, grows as smoke does, rolls on an unseen swell, and thins away
      sh.points.position.addScaledVector(sh.dir, dt * 0.42 * (1 - k * 0.5));
      sh.points.position.y += dt * 0.025 + Math.sin(sh.age * 1.8) * 0.0025;
      const grow = 1 + sh.age * 0.5;
      sh.points.scale.setScalar(grow);
      sh.points.rotateZ(Math.sin(sh.age * 1.1) * 0.002);
      sh.mat.size = 0.03 * grow;
      sh.mat.opacity = 0.6 * Math.max(0, 1 - k) * Math.min(1, sh.age * 2);
      if (k >= 1) {
        this.group.remove(sh.points);
        sh.mat.dispose();
        this.ships.splice(this.ships.indexOf(sh), 1);
      }
    }
    for (const r of [...this.rings]) {
      r.age += dt;
      const k = r.age / 4;
      r.mesh.position.addScaledVector(r.mesh.userData.dir as THREE.Vector3, dt * 0.6 * (1 - k));
      r.mesh.position.y += dt * 0.18;
      const s = 1 + r.age * 1.4;
      r.mesh.scale.set(s, s, 1 + r.age * 0.3);
      r.mesh.rotation.z += dt * 0.4;
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = 0.5 * (1 - k);
      if (k >= 1) {
        this.group.remove(r.mesh);
        (r.mesh.material as THREE.Material).dispose();
        this.rings.splice(this.rings.indexOf(r), 1);
      }
    }
  }
}

/** Fireworks over the Party Field after dark: a rocket goes up, and bursts into a shower of sparks. */
/**
 * The dragon: the one firework of the evening that is not a firework but a creature, a chain of
 * red and gold fire with a head, wings that beat, and a tail of embers, that comes in low over
 * the Water, sweeps the field so the tents duck, swings over the garden gate and climbs to burst
 * over the Tree. Every segment of its body follows the head along one curve a little later, so
 * it bends the way a snake does; the wings are two fans of sparks hung off its shoulders.
 */
class Dragon {
  readonly head = new THREE.Vector3();
  private curve: THREE.CatmullRomCurve3;
  private t = 0;
  private readonly span = 10.5;
  private readonly segments = 36;
  /** where each wing spark sits on its wing: along the span and back along the chord */
  private wingSeed: Float32Array;
  private body: THREE.Points;
  private crown: THREE.Points;
  private wings: THREE.Points;
  private embers: THREE.Points;
  private emberVel: Float32Array;
  private emberAge: Float32Array;
  private emberNext = 0;
  private light = new THREE.PointLight('#ff5a2a', 0, 48, 1.6);
  private tmp = new THREE.Vector3();
  private tangent = new THREE.Vector3();
  private side = new THREE.Vector3();

  constructor(origin: THREE.Vector3, private group: THREE.Group) {
    const o = origin;
    const at = (x: number, y: number, z: number) => new THREE.Vector3(o.x + x, o.y + y, o.z + z);
    this.curve = new THREE.CatmullRomCurve3([
      at(-8, 15, 22), at(-14, 9, 12), at(-15, 5, 0), at(-6, 4.5, -7), at(4, 8, -9), at(14, 10, -3), at(13, 13, 5), at(4, 17, 9), at(-3, 21, 2),
    ], false, 'catmullrom', 0.6);
    const make = (n: number, color: string, size: number) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      const m = soft(color, size);
      m.blending = THREE.AdditiveBlending;
      const pts = new THREE.Points(geo, m);
      pts.frustumCulled = false;
      pts.raycast = () => {};
      group.add(pts);
      return pts;
    };
    this.body = make(this.segments, '#ff5a2a', 0.8);
    this.crown = make(3, '#ffd27a', 1.4);
    // the wings are two sheets of sparks, denser toward the leading edge and the body
    this.wings = make(2 * 110, '#ff8a3a', 0.3);
    this.wingSeed = new Float32Array(2 * 110 * 2);
    for (let i = 0; i < 2 * 110; i++) {
      this.wingSeed[i * 2] = Math.pow(Math.random(), 0.8);
      this.wingSeed[i * 2 + 1] = Math.pow(Math.random(), 1.6);
    }
    this.embers = make(900, '#ffb050', 0.3);
    this.emberVel = new Float32Array(900 * 3);
    this.emberAge = new Float32Array(900).fill(9);
    const ep = this.embers.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < 900; i++) ep.setXYZ(i, 0, -100, 0);
    group.add(this.light);
  }

  /** Flies the dragon on; false once it has reached the end and is ready to burst. */
  update(dt: number): boolean {
    this.t += dt;
    const u = Math.min(1, this.t / this.span);
    const bp = this.body.geometry.getAttribute('position') as THREE.BufferAttribute;
    const seat = (k: number, out: THREE.Vector3) => {
      // each segment is a little behind the head along the curve, with a bob of its own
      const uk = Math.max(0, u - k * 0.0095);
      this.curve.getPointAt(uk, out);
      out.y += Math.sin(this.t * 2.2 - k * 0.45) * 0.35;
    };
    for (let k = 0; k < this.segments; k++) {
      seat(k, this.tmp);
      bp.setXYZ(k, this.tmp.x, this.tmp.y, this.tmp.z);
    }
    bp.needsUpdate = true;
    seat(0, this.head);
    this.curve.getTangentAt(u, this.tangent);
    this.side.crossVectors(this.tangent, new THREE.Vector3(0, 1, 0)).normalize();
    // the head is three sparks: a bright one and two a little either side, like eyes in the glow
    const cp = this.crown.geometry.getAttribute('position') as THREE.BufferAttribute;
    cp.setXYZ(0, this.head.x, this.head.y + 0.15, this.head.z);
    cp.setXYZ(1, this.head.x + this.side.x * 0.35, this.head.y + 0.25, this.head.z + this.side.z * 0.35);
    cp.setXYZ(2, this.head.x - this.side.x * 0.35, this.head.y + 0.25, this.head.z - this.side.z * 0.35);
    cp.needsUpdate = true;
    // the wings beat from the shoulders, two fans of seven sparks a side, in two rows
    const wp = this.wings.geometry.getAttribute('position') as THREE.BufferAttribute;
    const flap = Math.sin(this.t * 5.5);
    seat(5, this.tmp);
    for (let i = 0; i < 2 * 110; i++) {
      const sign = i < 110 ? -1 : 1;
      const span = this.wingSeed[i * 2], chord = this.wingSeed[i * 2 + 1];
      // a swept wing: the leading edge reaches out and a little forward, the trailing edge sweeps back
      const reach = 0.4 + span * 3.6;
      const back = 0.1 + chord * (0.6 + span * 1.9) - span * 0.3;
      const lift = flap * span * 1.1 + span * 0.35 - chord * 0.5 * span;
      wp.setXYZ(i,
        this.tmp.x + this.side.x * sign * reach - this.tangent.x * back,
        this.tmp.y + lift,
        this.tmp.z + this.side.z * sign * reach - this.tangent.z * back);
    }
    wp.needsUpdate = true;
    // embers fall from the back half of the body
    const ep = this.embers.geometry.getAttribute('position') as THREE.BufferAttribute;
    this.emberNext -= dt;
    while (this.emberNext <= 0) {
      this.emberNext += 0.004;
      let slot = -1;
      for (let i = 0; i < 900; i++) if (this.emberAge[i] > 2.2) { slot = i; break; }
      if (slot < 0) break;
      // most stream from the tail, a few from the wing tips
      const fromWing = Math.random() < 0.25;
      if (fromWing) {
        const i = Math.floor(Math.random() * 2 * 110);
        this.tmp.set(wp.getX(i), wp.getY(i), wp.getZ(i));
      } else seat(8 + Math.floor(Math.random() * (this.segments - 8)), this.tmp);
      ep.setXYZ(slot, this.tmp.x, this.tmp.y, this.tmp.z);
      this.emberVel[slot * 3] = (Math.random() - 0.5) * 1.2 - this.tangent.x * 1.5;
      this.emberVel[slot * 3 + 1] = Math.random() * 0.6;
      this.emberVel[slot * 3 + 2] = (Math.random() - 0.5) * 1.2 - this.tangent.z * 1.5;
      this.emberAge[slot] = 0;
    }
    for (let i = 0; i < 900; i++) {
      if (this.emberAge[i] > 2.2) continue;
      this.emberAge[i] += dt;
      if (this.emberAge[i] > 2.2) { ep.setXYZ(i, 0, -100, 0); continue; }
      this.emberVel[i * 3 + 1] -= 1.4 * dt;
      ep.setXYZ(i, ep.getX(i) + this.emberVel[i * 3] * dt, ep.getY(i) + this.emberVel[i * 3 + 1] * dt, ep.getZ(i) + this.emberVel[i * 3 + 2] * dt);
    }
    ep.needsUpdate = true;
    this.light.position.copy(this.head);
    this.light.intensity = 34 + Math.sin(this.t * 9) * 8;
    return u < 1;
  }

  dispose(): void {
    for (const p of [this.body, this.crown, this.wings, this.embers]) {
      this.group.remove(p);
      p.geometry.dispose();
    }
    this.group.remove(this.light);
  }
}

export class Fireworks {
  readonly group = new THREE.Group();
  readonly flash = new THREE.PointLight('#ffd080', 0, 60, 1.5);
  onBurst: ((color: string) => void) | null = null;
  /** called as the dragon takes wing, for its roar */
  onDragon: (() => void) | null = null;
  private next = 3;
  private dragonNext = 16;
  private dragon: Dragon | null = null;
  private rockets: { mesh: THREE.Mesh; vel: THREE.Vector3; age: number; color: string }[] = [];
  private bursts: { points: THREE.Points; vel: Float32Array; age: number }[] = [];
  private colors = ['#ffd27a', '#ff6a4a', '#7ae27a', '#7ab8ff', '#ff9ad0', '#ffffff'];

  constructor(private origin: THREE.Vector3) {
    this.group.add(this.flash);
  }

  update(dt: number, night: boolean): void {
    this.flash.intensity *= Math.exp(-6 * dt);
    this.next -= dt;
    if (night && this.next <= 0 && !this.dragon) {
      this.launch();
      this.next = 4 + Math.random() * 7;
    }
    // now and then, the dragon: the rockets wait while it is about
    if (night) this.dragonNext -= dt;
    if (night && !this.dragon && this.dragonNext <= 0) {
      this.dragon = new Dragon(this.origin, this.group);
      this.dragonNext = 60 + Math.random() * 40;
      this.next = Math.max(this.next, 3);
      this.onDragon?.();
    }
    if (this.dragon && !this.dragon.update(dt)) {
      this.burst(this.dragon.head, '#ff4a26', 2.4);
      this.dragon.dispose();
      this.dragon = null;
    }
    for (const r of [...this.rockets]) {
      r.age += dt;
      r.vel.y -= 2.5 * dt;
      r.mesh.position.addScaledVector(r.vel, dt);
      if (r.age > 1.6) {
        this.burst(r.mesh.position, r.color);
        this.group.remove(r.mesh);
        this.rockets.splice(this.rockets.indexOf(r), 1);
      }
    }
    for (const b of [...this.bursts]) {
      b.age += dt;
      const p = b.points.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        b.vel[i * 3 + 1] -= 3.5 * dt;
        b.vel[i * 3] *= 1 - 0.9 * dt;
        b.vel[i * 3 + 2] *= 1 - 0.9 * dt;
        p.setXYZ(i, p.getX(i) + b.vel[i * 3] * dt, p.getY(i) + b.vel[i * 3 + 1] * dt, p.getZ(i) + b.vel[i * 3 + 2] * dt);
      }
      p.needsUpdate = true;
      (b.points.material as THREE.PointsMaterial).opacity = Math.max(0, 1 - b.age / 2.4);
      if (b.age > 2.4) {
        this.group.remove(b.points);
        b.points.geometry.dispose();
        this.bursts.splice(this.bursts.indexOf(b), 1);
      }
    }
  }

  private launch(): void {
    const color = this.colors[Math.floor(Math.random() * this.colors.length)];
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), new THREE.MeshBasicMaterial({ color: '#ffe0a0' }));
    mesh.position.copy(this.origin).add(new THREE.Vector3((Math.random() - 0.5) * 8, 0, (Math.random() - 0.5) * 8));
    this.group.add(mesh);
    this.rockets.push({ mesh, vel: new THREE.Vector3((Math.random() - 0.5) * 2, 12 + Math.random() * 4, (Math.random() - 0.5) * 2), age: 0, color });
  }

  private burst(at: THREE.Vector3, color: string, scale = 1): void {
    const n = Math.round(110 * scale);
    const pos = new Float32Array(n * 3), vel = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const u = Math.random() * Math.PI * 2, v = Math.acos(2 * Math.random() - 1), sp = (4 + Math.random() * 4) * Math.sqrt(scale);
      pos[i * 3] = at.x; pos[i * 3 + 1] = at.y; pos[i * 3 + 2] = at.z;
      vel[i * 3] = Math.sin(v) * Math.cos(u) * sp;
      vel[i * 3 + 1] = Math.cos(v) * sp;
      vel[i * 3 + 2] = Math.sin(v) * Math.sin(u) * sp;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = soft(color, 0.5);
    m.blending = THREE.AdditiveBlending;
    const points = new THREE.Points(geo, m);
    points.frustumCulled = false;
    points.raycast = () => {};
    this.group.add(points);
    this.bursts.push({ points, vel, age: 0 });
    this.flash.position.copy(at);
    this.flash.color.set(color);
    this.flash.intensity = 90 * scale;
    this.onBurst?.(color);
  }
}
