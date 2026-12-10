import * as THREE from 'three';

import { cylMesh, mat, mergeByMaterial, sphereMesh } from '../build';
import { leafCard } from '../textures';

// The plants round the door, built from parts: bushes of real leaf cards on a twiggy core,
// hydrangeas as heads of many small florets, ivy that climbs a wall leaf by leaf, hollyhocks
// with petalled flowers, and terracotta pots.

let leafTex: THREE.Texture | null = null;
const leafMaterial = (color: string): THREE.MeshStandardMaterial => {
  if (!leafTex) leafTex = leafCard('#ffffff', '#d8e8c0');
  return new THREE.MeshStandardMaterial({ map: leafTex, color, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1 });
};

/**
 * A bush: a cloud of leaf cards over a dark core, each leaf its own instance facing outward and a
 * little up, so the silhouette is ragged with leaves instead of a smooth ball.
 */
export const bush = (radius: number, color = '#3f7a2a', leaves = 140, core = true): THREE.Group => {
  const g = new THREE.Group();
  if (core) {
    const c = sphereMesh(radius * 0.78, mat('#1f3a16', { roughness: 1 }), 0, radius * 0.75, 0, 10);
    c.scale.y = 0.85;
    g.add(c);
  }
  const leafSize = Math.max(0.12, radius * 0.32);
  const geo = new THREE.PlaneGeometry(leafSize, leafSize * 1.3);
  geo.translate(0, leafSize * 0.6, 0);
  const inst = new THREE.InstancedMesh(geo, leafMaterial(color), leaves);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < leaves; i++) {
    const u = Math.random() * Math.PI * 2, v = Math.acos(1 - Math.random() * 1.6);
    const r = radius * (0.75 + Math.random() * 0.3);
    const n = new THREE.Vector3(Math.sin(v) * Math.cos(u), Math.cos(v) * 0.85, Math.sin(v) * Math.sin(u));
    p.copy(n).multiplyScalar(r).add(new THREE.Vector3(0, radius * 0.75, 0));
    // the leaf lies along its outward normal, tipped up a little, and turned any way round it
    const out = n.clone().lerp(up, 0.35).normalize();
    q.setFromUnitVectors(up, out);
    const spin = new THREE.Quaternion().setFromAxisAngle(out, Math.random() * Math.PI * 2);
    q.premultiply(spin);
    const k = 0.8 + Math.random() * 0.5;
    sc.set(k, k, k);
    m.compose(p, q, sc);
    inst.setMatrixAt(i, m);
  }
  inst.castShadow = true;
  inst.raycast = () => {};
  g.add(inst);
  return g;
};

/** A hydrangea: leafy mound with big round heads of florets, blue or pink. */
export const hydrangea = (color = '#8aa0d8'): THREE.Group => {
  const g = bush(0.45, '#4a8a34', 90);
  const floret = mat(color, { roughness: 0.9 });
  const pale = mat(new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.35).getStyle(), { roughness: 0.9 });
  for (let h = 0; h < 7; h++) {
    const a = (h / 7) * Math.PI * 2 + 0.3;
    const cx = Math.cos(a) * 0.32 * (h ? 1 : 0), cz = Math.sin(a) * 0.32 * (h ? 1 : 0);
    const cy = 0.62 + (h ? Math.sin(h * 1.7) * 0.08 : 0.12);
    const headR = 0.11 + Math.random() * 0.03;
    for (let k = 0; k < 26; k++) {
      const u = Math.random() * Math.PI * 2, v = Math.acos(1 - Math.random() * 1.3);
      const f = sphereMesh(0.028, k % 3 ? floret : pale, cx + Math.sin(v) * Math.cos(u) * headR, cy + Math.cos(v) * headR, cz + Math.sin(v) * Math.sin(u) * headR, 6);
      g.add(f);
    }
  }
  return mergeByMaterial(g);
};

/** Ivy climbing a wall: a stem that wanders up, leaves hung off it in a loose lattice. The wall faces +z. */
export const ivy = (height: number, spread: number, color = '#2f6a22'): THREE.Group => {
  const g = new THREE.Group();
  const leafM = leafMaterial(color);
  const geo = new THREE.PlaneGeometry(0.11, 0.13);
  geo.translate(0, 0.06, 0);
  const n = Math.round(height * spread * 110);
  const inst = new THREE.InstancedMesh(geo, leafM, n);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3();
  const stems = 3;
  for (let s = 0; s < stems; s++) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3((s - 1) * spread * 0.4, 0, 0.02),
      new THREE.Vector3((s - 1) * spread * 0.4 + (Math.random() - 0.5) * spread * 0.4, height * 0.35, 0.03),
      new THREE.Vector3((s - 1) * spread * 0.3 + (Math.random() - 0.5) * spread * 0.5, height * 0.7, 0.03),
      new THREE.Vector3((Math.random() - 0.5) * spread * 0.6, height, 0.02),
    ]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.012, 5, false), mat('#4a3a22', { roughness: 1 }));
    g.add(tube);
  }
  for (let i = 0; i < n; i++) {
    const t = Math.pow(Math.random(), 0.8);
    const x = (Math.random() - 0.5) * spread * (0.5 + 0.5 * (1 - t));
    p.set(x, t * height, 0.03 + Math.random() * 0.05);
    const tilt = new THREE.Euler(-0.5 - Math.random() * 0.6, (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 0.8);
    q.setFromEuler(tilt);
    const k = 0.8 + Math.random() * 0.6;
    sc.set(k, k, k);
    m.compose(p, q, sc);
    inst.setMatrixAt(i, m);
  }
  inst.raycast = () => {};
  g.add(inst);
  return g;
};

/** A terracotta pot with a plant in it: geraniums by default. */
export const pot = (r = 0.14, flower = '#c8302a'): THREE.Group => {
  const g = new THREE.Group();
  const clay = mat('#b86a40', { roughness: 0.9 });
  const body = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(r * 0.7, 0), new THREE.Vector2(r * 0.95, r * 1.3), new THREE.Vector2(r, r * 1.35), new THREE.Vector2(r * 1.08, r * 1.5), new THREE.Vector2(r * 1.08, r * 1.65)], 16), clay);
  body.castShadow = true;
  g.add(body);
  g.add(cylMesh(r * 0.9, r * 0.9, 0.02, mat('#3a2a1a', { roughness: 1 }), 0, r * 1.55, 0, 14));
  const leaves = bush(r * 1.1, '#4a8a34', 40);
  leaves.position.y = r * 1.2;
  g.add(leaves);
  const bloom = mat(flower, { roughness: 0.9 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const head = new THREE.Group();
    for (let k = 0; k < 7; k++) head.add(sphereMesh(0.018, bloom, (Math.random() - 0.5) * 0.05, (Math.random() - 0.5) * 0.04, (Math.random() - 0.5) * 0.05, 5));
    head.position.set(Math.cos(a) * r * 0.8, r * 1.2 + r * 1.6 + Math.random() * 0.05, Math.sin(a) * r * 0.8);
    g.add(head);
    g.add(cylMesh(0.004, 0.006, r * 0.9, mat('#4a7a32'), Math.cos(a) * r * 0.8, r * 1.2 + r * 1.1, Math.sin(a) * r * 0.8, 5));
  }
  return mergeByMaterial(g);
};

/** A hollyhock: a tall stalk with round leaves low down and ruffled, five-petalled flowers up it. */
export const hollyhock = (color: string): THREE.Group => {
  const g = new THREE.Group();
  const stem = mat('#3f7a2a', { roughness: 1 });
  const leafM = leafMaterial('#4a8a34');
  const h = 1.2 + Math.random() * 0.5;
  g.add(cylMesh(0.012, 0.02, h, stem, 0, h / 2, 0, 6));
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4;
    const leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16), leafM);
    leaf.position.set(Math.cos(a) * 0.1, 0.12 + i * 0.1, Math.sin(a) * 0.1);
    leaf.rotation.set(-1.2, a, 0);
    g.add(leaf);
  }
  const petal = new THREE.MeshStandardMaterial({ color, roughness: 0.9, side: THREE.DoubleSide });
  const centre = mat('#f2e070', { roughness: 0.9 });
  for (let y = h * 0.42; y < h - 0.05; y += 0.1) {
    const a = y * 19;
    const flower = new THREE.Group();
    for (let k = 0; k < 5; k++) {
      const p = new THREE.Mesh(new THREE.CircleGeometry(0.022, 8), petal);
      const pa = (k / 5) * Math.PI * 2;
      p.position.set(Math.cos(pa) * 0.02, Math.sin(pa) * 0.02, 0.01);
      p.rotation.y = 0.2;
      flower.add(p);
    }
    flower.add(sphereMesh(0.008, centre, 0, 0, 0.02, 5));
    flower.position.set(Math.cos(a) * 0.035, y, Math.sin(a) * 0.035);
    flower.lookAt(Math.cos(a) * 2, y, Math.sin(a) * 2);
    g.add(flower);
    // buds above the open flowers
    if (y > h * 0.85) g.add(sphereMesh(0.012, stem, Math.cos(a + 1) * 0.03, y + 0.05, Math.sin(a + 1) * 0.03, 5));
  }
  g.rotation.z = (Math.random() - 0.5) * 0.12;
  return mergeByMaterial(g);
};

/** A cabbage of layered leaves round a tight heart. */
export const cabbage = (): THREE.Group => {
  const g = new THREE.Group();
  g.add(sphereMesh(0.11, mat('#b8d890', { roughness: 1 }), 0, 0.11, 0, 10));
  const leafM = leafMaterial('#6fa052');
  for (let ring = 0; ring < 2; ring++) {
    const n = 6 + ring * 3;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + ring * 0.3;
      const leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.16 + ring * 0.06, 0.16 + ring * 0.06), leafM);
      const r = 0.1 + ring * 0.07;
      leaf.position.set(Math.cos(a) * r, 0.1 - ring * 0.04, Math.sin(a) * r);
      leaf.lookAt(Math.cos(a) * 2, 0.5 - ring * 0.4, Math.sin(a) * 2);
      g.add(leaf);
    }
  }
  return mergeByMaterial(g);
};
