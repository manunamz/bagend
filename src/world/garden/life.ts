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
export class SmokeRings {
  readonly group = new THREE.Group();
  private rings: { mesh: THREE.Mesh; age: number }[] = [];
  private geo = new THREE.TorusGeometry(0.06, 0.018, 8, 32);

  puff(from: THREE.Vector3, dir: THREE.Vector3): void {
    const m = new THREE.MeshBasicMaterial({ color: '#e8e2d8', transparent: true, opacity: 0.5, depthWrite: false });
    const mesh = new THREE.Mesh(this.geo, m);
    mesh.position.copy(from);
    mesh.lookAt(from.clone().add(dir));
    mesh.userData.dir = dir.clone();
    this.group.add(mesh);
    this.rings.push({ mesh, age: 0 });
  }

  update(dt: number): void {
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
export class Fireworks {
  readonly group = new THREE.Group();
  readonly flash = new THREE.PointLight('#ffd080', 0, 60, 1.5);
  onBurst: ((color: string) => void) | null = null;
  private next = 3;
  private rockets: { mesh: THREE.Mesh; vel: THREE.Vector3; age: number; color: string }[] = [];
  private bursts: { points: THREE.Points; vel: Float32Array; age: number }[] = [];
  private colors = ['#ffd27a', '#ff6a4a', '#7ae27a', '#7ab8ff', '#ff9ad0', '#ffffff'];

  constructor(private origin: THREE.Vector3) {
    this.group.add(this.flash);
  }

  update(dt: number, night: boolean): void {
    this.flash.intensity *= Math.exp(-6 * dt);
    this.next -= dt;
    if (night && this.next <= 0) {
      this.launch();
      this.next = 4 + Math.random() * 7;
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

  private burst(at: THREE.Vector3, color: string): void {
    const n = 110;
    const pos = new Float32Array(n * 3), vel = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const u = Math.random() * Math.PI * 2, v = Math.acos(2 * Math.random() - 1), sp = 4 + Math.random() * 4;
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
    this.flash.intensity = 90;
    this.onBurst?.(color);
  }
}
