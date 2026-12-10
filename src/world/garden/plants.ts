import * as THREE from 'three';

import { cylMesh, mat, mergeByMaterial, sphereMesh } from '../build';
import { bellSpots, cabbageLeaf, floretCard, heartLeaf, ivyLeaf, leafCard, petalCard, pinnateLeaf, reedCard, roundLeaf, spikeCard } from '../textures';

// The plants of the garden, each built the way it grows: bushes and hedges as clouds of leaf cards
// over a dark heart, hydrangeas as heart-shaped leaves under mop heads of florets, hollyhocks as
// a stalk of cupped flowers over round leaves, foxgloves as a spire of hanging bells, lavender as
// grey spikes, cabbages as layered leaves, and reeds for the shore. Every leaf and petal is a card
// with its stem at the card's base, so the wind can swing it about the stem.

// ---------------------------------------------------------------- cards, materials and wind

/** One clock for all the leaves, wound by whichever leaf mesh draws first each frame. */
const WIND = { value: 0 };
const tick = (): void => {
  WIND.value = performance.now() * 0.001;
};
/** Every mesh under the group winds the wind clock as it draws. */
const breezy = <T extends THREE.Object3D>(g: T): T => {
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.onBeforeRender = tick;
  });
  return g;
};

/**
 * Gives a material a breeze: each vertex swings about the x axis through the mesh's own origin,
 * which for a leaf card is its stem and for a merged plant is its root. The swing grows with
 * height so the base stays put, and the phase comes from where the instance stands.
 */
const windy = (m: THREE.MeshStandardMaterial, swing = 0.07, rate = 1.6): THREE.MeshStandardMaterial => {
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uWind = WIND;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      {
        vec3 seat = modelMatrix[3].xyz;
        #ifdef USE_INSTANCING
        seat += instanceMatrix[3].xyz;
        #endif
        float ph = seat.x * 2.3 + seat.z * 1.9 + seat.y * 3.1;
        float a = (sin(uWind * ${rate.toFixed(2)} + ph) * 0.7 + sin(uWind * ${(rate * 2.3).toFixed(2)} + ph * 1.7) * 0.3) * ${swing.toFixed(3)} * clamp(transformed.y * 5.0, 0.0, 1.0);
        float c = cos(a), s = sin(a);
        transformed.yz = vec2(transformed.y * c - transformed.z * s, transformed.y * s + transformed.z * c);
      }`);
  };
  m.customProgramCacheKey = () => `windy-${swing}-${rate}`;
  return m;
};

type CardKind = 'leaf' | 'round' | 'heart' | 'cabbage' | 'ivy' | 'pinnate' | 'petal' | 'floret' | 'spike' | 'reed' | 'bell';
const painters: Record<CardKind, () => THREE.Texture> = {
  leaf: () => leafCard('#ffffff', '#d8e8c0'),
  round: () => roundLeaf('#ffffff', '#e0f0c8'),
  heart: () => heartLeaf('#ffffff', '#dcecc0'),
  cabbage: () => cabbageLeaf(),
  ivy: () => ivyLeaf('#ffffff', '#dcecc0'),
  pinnate: () => pinnateLeaf('#ffffff', '#d8e8b8'),
  petal: () => petalCard(),
  floret: () => floretCard(),
  spike: () => spikeCard(),
  reed: () => reedCard(),
  bell: () => bellSpots(),
};
const textures = new Map<CardKind, THREE.Texture>();
const texture = (kind: CardKind): THREE.Texture => {
  let t = textures.get(kind);
  if (!t) {
    t = painters[kind]();
    textures.set(kind, t);
  }
  return t;
};

const materials = new Map<string, THREE.MeshStandardMaterial>();
/** A cut-out card material in a colour, cached, so plants of one kind share it and merge together. */
const cardMat = (kind: CardKind, color: string, swing = 0.07, rate = 1.6): THREE.MeshStandardMaterial => {
  const key = `${kind}:${color}:${swing}:${rate}`;
  let m = materials.get(key);
  if (!m) {
    m = windy(new THREE.MeshStandardMaterial({ map: texture(kind), color, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1 }), swing, rate);
    materials.set(key, m);
  }
  return m;
};

/** A card standing on its stem: the base at the origin, growing up +y, facing +z. */
const cardGeo = (w: number, h: number, segments = 1): THREE.PlaneGeometry => {
  const g = new THREE.PlaneGeometry(w, h, 1, segments);
  g.translate(0, h / 2, 0);
  return g;
};

const UP = new THREE.Vector3(0, 1, 0), FWD = new THREE.Vector3(0, 0, 1);
const randDir = (): THREE.Vector3 => new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();

/** A quaternion that points a card's stem (+y) along `dir`, spun about it by `spin`. */
const along = (dir: THREE.Vector3, spin: number, out = new THREE.Quaternion()): THREE.Quaternion => {
  out.setFromUnitVectors(UP, dir);
  return out.premultiply(new THREE.Quaternion().setFromAxisAngle(dir, spin));
};

/** A twig from a to b, as a thin cylinder. */
const twig = (a: THREE.Vector3, b: THREE.Vector3, r: number, material: THREE.Material): THREE.Mesh => {
  const d = b.clone().sub(a);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8, r, d.length(), 5), material);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(UP, d.normalize());
  return m;
};

type Card = { spin: number; scale: number; shade: number; /** when set, `dir` is the card's normal rather than its stem */ face: boolean };
/** Writes a cloud of card instances with a per-instance shade; `fill` sets position, direction, spin, scale and shade. */
const cloud = (n: number, geo: THREE.BufferGeometry, material: THREE.Material, fill: (i: number, p: THREE.Vector3, dir: THREE.Vector3, o: Card) => void, shadow = true): THREE.InstancedMesh => {
  const inst = new THREE.InstancedMesh(geo, material, n);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), dir = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
  const o: Card = { spin: 0, scale: 1, shade: 1, face: false };
  for (let i = 0; i < n; i++) {
    o.spin = Math.random() * Math.PI * 2;
    o.scale = 1;
    o.shade = 1;
    o.face = false;
    fill(i, p, dir, o);
    dir.normalize();
    if (o.face) q.setFromUnitVectors(FWD, dir).premultiply(new THREE.Quaternion().setFromAxisAngle(dir, o.spin));
    else along(dir, o.spin, q);
    sc.setScalar(o.scale);
    m.compose(p, q, sc);
    inst.setMatrixAt(i, m);
    inst.setColorAt(i, col.setScalar(o.shade));
  }
  inst.castShadow = shadow;
  inst.raycast = () => {};
  inst.onBeforeRender = tick;
  return inst;
};

const STEM = mat('#4a7a32', { roughness: 1 });
const HEART_DARK = mat('#17300f', { roughness: 1 });

// ---------------------------------------------------------------- bushes, hedges and climbers

/**
 * A bush: a cloud of leaf cards over a dark heart, in three or four lumps so the outline is a
 * bush and not a ball. Leaves face outward and up, and the top ones are lit paler than the
 * ones low down in the shade.
 */
export const bush = (radius: number, color = '#3f7a2a', leaves = 140, core = true): THREE.Group => {
  const g = new THREE.Group();
  const cy = radius * 0.7;
  if (core) {
    const c = sphereMesh(radius * 0.72, HEART_DARK, 0, cy, 0, 10);
    c.scale.y = 0.8;
    g.add(c);
  }
  const leafSize = Math.max(0.06, radius * 0.22);
  const geo = cardGeo(leafSize, leafSize * 1.35);
  const seed = Math.random() * 6.28;
  const n = new THREE.Vector3();
  const inst = cloud(leaves, geo, cardMat('leaf', color), (_, p, dir, o) => {
    const u = Math.random() * Math.PI * 2, v = Math.acos(1 - Math.random() * 1.7);
    n.set(Math.sin(v) * Math.cos(u), Math.cos(v) * 0.8, Math.sin(v) * Math.sin(u)).normalize();
    // the lumps: the radius swells and shrinks slowly round the bush
    const lump = 0.82 + 0.18 * Math.sin(u * 3 + seed) * Math.cos(v * 2 + seed) + Math.random() * 0.12;
    p.copy(n).multiplyScalar(radius * lump).setY(cy + n.y * radius * lump * 0.9);
    dir.copy(n).lerp(UP, 0.3 + 0.3 * Math.max(0, n.y)).normalize();
    o.scale = 0.75 + Math.random() * 0.55;
    o.shade = 0.6 + 0.5 * (n.y * 0.5 + 0.5) + (Math.random() - 0.5) * 0.2;
  });
  g.add(inst);
  return g;
};

/**
 * A clipped hedge, its length along +x from the origin, standing on `ground(d)` for each metre
 * `d` along it. A dark box inside, and small leaf cards all over its faces so the trimmed shape
 * reads, paler on the top where the sun gets them.
 */
export const hedge = (length: number, height = 1.1, depth = 0.9, ground: (d: number) => number = () => 0, color = '#2f6a22'): THREE.Group => {
  const g = new THREE.Group();
  const segs = Math.max(2, Math.ceil(length / 0.5));
  const box = new THREE.BoxGeometry(length, height + 0.12, depth * 0.86, segs, 1, 1);
  box.translate(length / 2, height / 2 - 0.14, 0);
  const pos = box.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) + ground(pos.getX(i)));
  box.computeVertexNormals();
  const core = new THREE.Mesh(box, HEART_DARK);
  core.castShadow = true;
  core.receiveShadow = true;
  g.add(core);
  const faces = [
    { area: length * depth * 1.6, pick: (p: THREE.Vector3, n: THREE.Vector3) => { p.set(Math.random() * length, height - 0.04, (Math.random() - 0.5) * depth); n.set(0, 1, 0); } },
    { area: length * height, pick: (p: THREE.Vector3, n: THREE.Vector3) => { p.set(Math.random() * length, Math.random() * height, depth / 2); n.set(0, 0, 1); } },
    { area: length * height, pick: (p: THREE.Vector3, n: THREE.Vector3) => { p.set(Math.random() * length, Math.random() * height, -depth / 2); n.set(0, 0, -1); } },
    { area: depth * height, pick: (p: THREE.Vector3, n: THREE.Vector3) => { p.set(0, Math.random() * height, (Math.random() - 0.5) * depth); n.set(-1, 0, 0); } },
    { area: depth * height, pick: (p: THREE.Vector3, n: THREE.Vector3) => { p.set(length, Math.random() * height, (Math.random() - 0.5) * depth); n.set(1, 0, 0); } },
  ];
  const total = faces.reduce((s, f) => s + f.area, 0);
  const count = Math.round(total * 300);
  const geo = cardGeo(0.075, 0.1);
  const n = new THREE.Vector3();
  const inst = cloud(count, geo, cardMat('leaf', color, 0.05), (_, p, dir, o) => {
    let r = Math.random() * total;
    const f = faces.find((f) => (r -= f.area) <= 0) ?? faces[0];
    f.pick(p, n);
    // the long top edges round off a little, and leaves stand just proud of the box
    const toEdge = Math.hypot(height - p.y, depth / 2 - Math.abs(p.z));
    p.addScaledVector(n, Math.random() * 0.07 - Math.max(0, 0.14 - toEdge) * 0.7);
    p.y += ground(p.x);
    dir.copy(n).lerp(randDir(), n.y > 0.5 ? 0.8 : 0.45).normalize();
    if (dir.y < -0.2) dir.y = -0.2;
    o.scale = 0.8 + Math.random() * 0.5;
    o.shade = 0.55 + 0.45 * Math.max(0, n.y) + 0.25 * (p.y - ground(p.x)) / height + (Math.random() - 0.5) * 0.25;
  });
  g.add(inst);
  return g;
};

/** Ivy climbing a wall: a stem that wanders up, lobed leaves hung off it in a loose lattice. The wall faces +z. */
export const ivy = (height: number, spread: number, color = '#2f6a22'): THREE.Group => {
  const g = new THREE.Group();
  const geo = cardGeo(0.085, 0.095);
  const n = Math.round(height * spread * 150);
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
  const e = new THREE.Euler(), q = new THREE.Quaternion();
  const inst = cloud(n, geo, cardMat('ivy', color, 0.05), (_, p, dir, o) => {
    const t = Math.pow(Math.random(), 0.8);
    const x = (Math.random() - 0.5) * spread * (0.5 + 0.5 * (1 - t));
    p.set(x, t * height, 0.03 + Math.random() * 0.04);
    // leaves hang off the wall, tipped away from it and turned any way
    e.set(0.3 + Math.random() * 0.6, (Math.random() - 0.5) * 1.6, 0);
    q.setFromEuler(e);
    dir.copy(UP).applyQuaternion(q);
    o.spin = (Math.random() - 0.5) * 0.8;
    o.scale = 0.75 + Math.random() * 0.6;
    o.shade = 0.75 + Math.random() * 0.4;
  }, false);
  g.add(inst);
  return g;
};

// ---------------------------------------------------------------- flowers

/** A hydrangea: a mound of heart-shaped leaves under big mop heads of four-petalled florets, blue or pink. */
export const hydrangea = (color = '#8aa0d8'): THREE.Group => {
  const g = new THREE.Group();
  const core = sphereMesh(0.32, HEART_DARK, 0, 0.3, 0, 10);
  core.scale.y = 0.85;
  g.add(core);
  const n = new THREE.Vector3();
  g.add(cloud(80, cardGeo(0.13, 0.15), cardMat('heart', '#3f7e2c'), (_, p, dir, o) => {
    const u = Math.random() * Math.PI * 2, v = Math.acos(1 - Math.random() * 1.5);
    n.set(Math.sin(v) * Math.cos(u), Math.cos(v) * 0.8, Math.sin(v) * Math.sin(u)).normalize();
    const r = 0.36 + Math.random() * 0.1;
    p.copy(n).multiplyScalar(r).setY(0.3 + n.y * r * 0.9);
    dir.copy(n).lerp(UP, 0.35).normalize();
    o.scale = 0.8 + Math.random() * 0.5;
    o.shade = 0.65 + 0.45 * (n.y * 0.5 + 0.5) + (Math.random() - 0.5) * 0.2;
  }));
  // the heads: one on top and a ring round it, each a ball of florets facing outward
  const heads: { c: THREE.Vector3; r: number }[] = [{ c: new THREE.Vector3(0, 0.74, 0), r: 0.15 }];
  for (let h = 0; h < 6; h++) {
    const a = (h / 6) * Math.PI * 2 + 0.3;
    heads.push({ c: new THREE.Vector3(Math.cos(a) * 0.3, 0.6 + Math.sin(h * 1.7) * 0.06, Math.sin(a) * 0.3), r: 0.12 + Math.random() * 0.03 });
  }
  const per = 44;
  const base = new THREE.Color(color), pale = base.clone().lerp(new THREE.Color('#ffffff'), 0.4), deep = base.clone().multiplyScalar(0.7);
  const florets = cloud(heads.length * per, cardGeo(0.055, 0.055), cardMat('floret', '#ffffff', 0.03), (i, p, dir, o) => {
    const head = heads[Math.floor(i / per)];
    const u = Math.random() * Math.PI * 2, v = Math.acos(1 - Math.random() * 1.5);
    n.set(Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u));
    p.copy(head.c).addScaledVector(n, head.r * (0.88 + Math.random() * 0.12));
    // the florets face outward from the head
    dir.copy(n).lerp(randDir(), 0.25);
    o.face = true;
    o.scale = 0.8 + Math.random() * 0.5;
  });
  // the cloud wrote grey shades; overwrite them with the two tones of the flower
  const col = new THREE.Color();
  for (let i = 0; i < heads.length * per; i++) {
    const t = Math.random();
    col.copy(t < 0.5 ? base : t < 0.8 ? pale : deep).lerp(base, Math.random() * 0.3);
    florets.setColorAt(i, col);
  }
  g.add(florets);
  return g;
};

/** A terracotta pot with a plant in it: geraniums by default, round leaves and heads of small florets. */
export const pot = (r = 0.14, flower = '#c8302a'): THREE.Group => {
  const g = new THREE.Group();
  const clay = mat('#b86a40', { roughness: 0.9 });
  const body = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(r * 0.7, 0), new THREE.Vector2(r * 0.95, r * 1.3), new THREE.Vector2(r, r * 1.35), new THREE.Vector2(r * 1.08, r * 1.5), new THREE.Vector2(r * 1.08, r * 1.65)], 16), clay);
  body.castShadow = true;
  g.add(body);
  g.add(cylMesh(r * 0.9, r * 0.9, 0.02, mat('#3a2a1a', { roughness: 1 }), 0, r * 1.55, 0, 14));
  const n = new THREE.Vector3();
  g.add(cloud(44, cardGeo(r * 0.55, r * 0.55), cardMat('round', '#4a8a34'), (_, p, dir, o) => {
    const u = Math.random() * Math.PI * 2, v = Math.acos(1 - Math.random() * 1.2);
    n.set(Math.sin(v) * Math.cos(u), Math.cos(v) * 0.7, Math.sin(v) * Math.sin(u)).normalize();
    p.copy(n).multiplyScalar(r * (0.8 + Math.random() * 0.3)).setY(r * 1.5 + Math.max(0.02, n.y * r));
    dir.copy(n).lerp(UP, 0.4).normalize();
    o.scale = 0.8 + Math.random() * 0.5;
    o.shade = 0.7 + 0.4 * Math.max(0, n.y) + Math.random() * 0.15;
  }));
  const heads = 6, per = 9;
  const centres: THREE.Vector3[] = [];
  for (let i = 0; i < heads; i++) {
    const a = (i / heads) * Math.PI * 2 + Math.random() * 0.5;
    const c = new THREE.Vector3(Math.cos(a) * r * 0.75, r * 1.5 + r * 1.7 + Math.random() * r * 0.4, Math.sin(a) * r * 0.75);
    centres.push(c);
    g.add(twig(new THREE.Vector3(c.x * 0.5, r * 1.5, c.z * 0.5), c, 0.004, STEM));
  }
  const florets = cloud(heads * per, cardGeo(r * 0.22, r * 0.22), cardMat('floret', '#ffffff', 0.03), (i, p, dir, o) => {
    const c = centres[Math.floor(i / per)];
    n.copy(randDir());
    n.y = Math.abs(n.y);
    p.copy(c).addScaledVector(n, r * 0.22);
    dir.copy(n);
    o.face = true;
    o.scale = 0.8 + Math.random() * 0.4;
  }, false);
  const col = new THREE.Color(flower), c2 = new THREE.Color();
  for (let i = 0; i < heads * per; i++) florets.setColorAt(i, c2.copy(col).lerp(new THREE.Color('#ffffff'), Math.random() * 0.25));
  g.add(florets);
  return breezy(mergeByMaterial(g));
};

/**
 * A hollyhock: a tall stalk with round crinkled leaves low down on short petioles, open cups of
 * five petals round a yellow heart up the stalk in two tones, and green buds at the top.
 */
export const hollyhock = (color: string): THREE.Group => {
  const g = new THREE.Group();
  const h = 1.35 + Math.random() * 0.5;
  g.add(cylMesh(0.01, 0.018, h, STEM, 0, h / 2, 0, 6));
  const leafM = cardMat('round', '#4a8a34');
  const a0 = Math.random() * 6.28;
  for (let i = 0; i < 7; i++) {
    const a = a0 + i * 2.4, y = 0.06 + i * 0.08;
    const size = 0.28 - i * 0.022;
    const reach = 0.05 + size * 0.3;
    const tip = new THREE.Vector3(Math.cos(a) * reach, y + 0.04, Math.sin(a) * reach);
    g.add(twig(new THREE.Vector3(0, y - 0.01, 0), tip, 0.004, STEM));
    const leaf = new THREE.Mesh(cardGeo(size, size), leafM);
    leaf.position.copy(tip);
    // the leaf lies out from the petiole and droops at the edge
    leaf.quaternion.copy(along(new THREE.Vector3(Math.cos(a), 0.25 - i * 0.05, Math.sin(a)).normalize(), 0));
    leaf.rotateX(0.2);
    leaf.castShadow = true;
    g.add(leaf);
  }
  const tones = [cardMat('petal', color), cardMat('petal', new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.3).getStyle())];
  const heart = mat('#f2d860', { roughness: 0.9 });
  const petalGeo = cardGeo(0.055, 0.064);
  let k = 0;
  for (let y = h * 0.42; y < h * 0.9; y += 0.085, k++) {
    const a = a0 + k * 2.4;
    const out = new THREE.Vector3(Math.cos(a), 0.15, Math.sin(a)).normalize();
    const flower = new THREE.Group();
    const petalM = tones[k % 2];
    for (let j = 0; j < 5; j++) {
      const p = new THREE.Mesh(petalGeo, petalM);
      const pa = (j / 5) * Math.PI * 2 + k;
      // each petal leans out from the heart and curls forward, so the five make a cup
      p.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), pa).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.6));
      p.position.set(Math.cos(pa + Math.PI / 2) * 0.006, Math.sin(pa + Math.PI / 2) * 0.006, 0);
      flower.add(p);
    }
    flower.add(sphereMesh(0.009, heart, 0, 0, 0.012, 6));
    flower.add(cylMesh(0.004, 0.005, 0.02, heart, 0, 0, 0.012, 5).rotateX(Math.PI / 2));
    flower.position.copy(out).multiplyScalar(0.02).setY(y);
    flower.quaternion.setFromUnitVectors(FWD, out);
    g.add(flower);
    g.add(twig(new THREE.Vector3(0, y - 0.01, 0), flower.position, 0.003, STEM));
    // a small leaf at every node
    const leaf = new THREE.Mesh(cardGeo(0.07, 0.07), leafM);
    leaf.position.set(Math.cos(a + 1.2) * 0.012, y + 0.02, Math.sin(a + 1.2) * 0.012);
    leaf.quaternion.copy(along(new THREE.Vector3(Math.cos(a + 1.2), 0.5, Math.sin(a + 1.2)).normalize(), 0));
    g.add(leaf);
  }
  // buds up to the tip, green, the top ones showing a lip of colour
  for (let y = h * 0.9; y < h + 0.02; y += 0.045, k++) {
    const a = a0 + k * 2.4;
    const b = sphereMesh(0.011, STEM, Math.cos(a) * 0.02, y, Math.sin(a) * 0.02, 6);
    b.scale.y = 1.4;
    g.add(b);
    if (y < h * 0.97) g.add(sphereMesh(0.006, heart, Math.cos(a) * 0.024, y + 0.012, Math.sin(a) * 0.024, 5));
  }
  g.rotation.z = (Math.random() - 0.5) * 0.1;
  return breezy(mergeByMaterial(g));
};

let bellProfile: THREE.LatheGeometry | null = null;
/** A foxglove bell a metre long, to be scaled: a tube that swells and flares open at the mouth. */
const bellGeo = (): THREE.LatheGeometry => {
  if (!bellProfile) {
    bellProfile = new THREE.LatheGeometry([
      new THREE.Vector2(0.06, 0), new THREE.Vector2(0.2, 0.15), new THREE.Vector2(0.3, 0.45), new THREE.Vector2(0.31, 0.75), new THREE.Vector2(0.36, 0.92), new THREE.Vector2(0.4, 1.0),
    ], 9);
  }
  return bellProfile;
};

/**
 * A foxglove: a rosette of soft leaves at the foot, a spire of bells that hang from one side,
 * spotted inside, getting smaller toward the tip, and buds at the top.
 */
export const foxglove = (color: string): THREE.Group => {
  const g = new THREE.Group();
  const h = 0.85 + Math.random() * 0.35;
  g.add(cylMesh(0.007, 0.013, h, STEM, 0, h / 2, 0, 6));
  const leafM = cardMat('leaf', '#5a9a44');
  const a0 = Math.random() * 6.28;
  for (let i = 0; i < 7; i++) {
    const a = a0 + i * 0.9;
    const leaf = new THREE.Mesh(cardGeo(0.1, 0.2), leafM);
    leaf.position.set(Math.cos(a) * 0.02, 0.02 + (i % 2) * 0.03, Math.sin(a) * 0.02);
    leaf.quaternion.copy(along(new THREE.Vector3(Math.cos(a), 0.35 + (i % 3) * 0.15, Math.sin(a)).normalize(), 0));
    g.add(leaf);
  }
  for (let i = 0; i < 3; i++) {
    const a = a0 + i * 2.1, y = h * (0.15 + i * 0.1);
    const leaf = new THREE.Mesh(cardGeo(0.05, 0.1), leafM);
    leaf.position.set(0, y, 0);
    leaf.quaternion.copy(along(new THREE.Vector3(Math.cos(a), 0.6, Math.sin(a)).normalize(), 0));
    g.add(leaf);
  }
  const bellM = materials.get(`bell:${color}`) ?? windy(new THREE.MeshStandardMaterial({ map: texture('bell'), color, side: THREE.DoubleSide, roughness: 0.85 }));
  materials.set(`bell:${color}`, bellM);
  const geo = bellGeo();
  const side = Math.random() * Math.PI * 2;
  const n = 15 + Math.floor(Math.random() * 4);
  const axis = new THREE.Vector3();
  for (let k = 0; k < n; k++) {
    const t = k / n;
    const y = h * (0.38 + t * 0.56);
    const a = side + (Math.random() - 0.5) * 1.8 + (k % 2) * 0.5;
    const len = 0.065 - t * 0.035;
    const bell = new THREE.Mesh(geo, bellM);
    bell.scale.set(len * 0.9, len, len * 0.9);
    // the bell hangs out and down from its node, mouth lowest
    axis.set(Math.cos(a) * 0.75, -0.65 - t * 0.2, Math.sin(a) * 0.75).normalize();
    bell.quaternion.setFromUnitVectors(UP, axis);
    bell.position.set(Math.cos(a) * 0.012, y, Math.sin(a) * 0.012);
    bell.castShadow = true;
    g.add(bell);
  }
  for (let k = 0; k < 6; k++) {
    const y = h * 0.94 + k * 0.012, a = side + k * 2.4;
    const b = sphereMesh(0.008 - k * 0.0008, bellM, Math.cos(a) * 0.012, y, Math.sin(a) * 0.012, 5);
    b.scale.y = 1.8;
    g.add(b);
  }
  g.rotation.z = (Math.random() - 0.5) * 0.14;
  return breezy(mergeByMaterial(g));
};

/**
 * Two or three foxgloves that seeded themselves together, each at its own offset and height,
 * merged into one group so a clump costs what a plant does.
 */
export const foxgloveClump = (plants: { color: string; x: number; y: number; z: number }[]): THREE.Group => {
  const g = new THREE.Group();
  for (const p of plants) {
    const f = foxglove(p.color);
    f.position.set(p.x, p.y, p.z);
    g.add(f);
  }
  return breezy(mergeByMaterial(g));
};

/** A clump of lavender: a low mound of narrow grey-green leaves and a crowd of thin stems with purple spikes. */
export const lavender = (): THREE.Group => {
  const g = new THREE.Group();
  const grey = mat('#8fa585', { roughness: 1 });
  g.add(cloud(110, cardGeo(0.012, 0.07), cardMat('leaf', '#8fa585', 0.04), (_, p, dir, o) => {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 0.2;
    p.set(Math.cos(a) * r, 0.02 + Math.random() * 0.12, Math.sin(a) * r);
    dir.set(Math.cos(a) * r * 2, 0.6 + Math.random() * 0.5, Math.sin(a) * r * 2).normalize();
    o.scale = 0.8 + Math.random() * 0.6;
    o.shade = 0.85 + Math.random() * 0.3;
  }, false));
  const spikeM = cardMat('spike', '#ffffff', 0.09);
  const spikeGeo = cardGeo(0.03, 0.11);
  for (let i = 0; i < 26; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 0.16;
    const len = 0.26 + Math.random() * 0.16;
    const lean = new THREE.Vector3(Math.cos(a) * r * 1.6, 1, Math.sin(a) * r * 1.6).normalize();
    const foot = new THREE.Vector3(Math.cos(a) * r, 0.05, Math.sin(a) * r);
    const top = foot.clone().addScaledVector(lean, len);
    g.add(twig(foot, top, 0.003, grey));
    // two crossed cards make the spike round from every side
    for (let c = 0; c < 2; c++) {
      const s = new THREE.Mesh(spikeGeo, spikeM);
      s.position.copy(top).addScaledVector(lean, -0.02);
      s.quaternion.copy(along(lean, a + c * Math.PI / 2));
      g.add(s);
    }
  }
  return breezy(mergeByMaterial(g));
};

/** A cabbage: a pale tight heart wrapped in rings of broad veined leaves, the outer ones open and lying low. */
export const cabbage = (): THREE.Group => {
  const g = new THREE.Group();
  g.add(sphereMesh(0.1, mat('#c8dca0', { roughness: 1 }), 0, 0.1, 0, 10));
  const leafM = cardMat('cabbage', '#c8d8b8', 0.02);
  const a0 = Math.random() * 6.28;
  const rings = [
    { n: 5, size: 0.17, r: 0.05, tilt: 0.3, y: 0.08, curl: 0.5 },
    { n: 7, size: 0.23, r: 0.09, tilt: 0.85, y: 0.05, curl: 0.35 },
    { n: 8, size: 0.28, r: 0.13, tilt: 1.25, y: 0.03, curl: 0.2 },
  ];
  rings.forEach((ring, ri) => {
    const geo = cardGeo(ring.size, ring.size, 4);
    // the leaf curls back toward the heart along its length
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const t = pos.getY(i) / ring.size;
      pos.setZ(i, -ring.curl * ring.size * t * t);
    }
    geo.computeVertexNormals();
    for (let i = 0; i < ring.n; i++) {
      const a = a0 + (i / ring.n) * Math.PI * 2 + ri * 0.4;
      const leaf = new THREE.Mesh(geo, leafM);
      leaf.position.set(Math.cos(a) * ring.r, ring.y, Math.sin(a) * ring.r);
      leaf.quaternion.copy(along(new THREE.Vector3(Math.cos(a) * Math.sin(ring.tilt), Math.cos(ring.tilt), Math.sin(a) * Math.sin(ring.tilt)).normalize(), 0));
      leaf.castShadow = true;
      g.add(leaf);
    }
  });
  g.rotation.y = a0;
  return breezy(mergeByMaterial(g));
};

/** A potato plant: a low leafy clump, four stems leaning out with pinnate leaves along them. */
export const potatoPlant = (): THREE.Group => {
  const g = new THREE.Group();
  const leafM = cardMat('pinnate', '#2f6a22');
  const a0 = Math.random() * 6.28;
  for (let s = 0; s < 4; s++) {
    const a = a0 + s * 1.6 + Math.random() * 0.4;
    const lean = new THREE.Vector3(Math.cos(a) * 0.7, 1, Math.sin(a) * 0.7).normalize();
    const len = 0.2 + Math.random() * 0.1;
    g.add(twig(new THREE.Vector3(0, 0, 0), lean.clone().multiplyScalar(len), 0.004, STEM));
    for (let k = 0; k < 5; k++) {
      const t = 0.25 + k * 0.19;
      const leaf = new THREE.Mesh(cardGeo(0.11, 0.13), leafM);
      leaf.position.copy(lean).multiplyScalar(len * t);
      const la = a + (k % 2 ? 1.1 : -1.1);
      leaf.quaternion.copy(along(new THREE.Vector3(Math.cos(la), 0.5 - k * 0.1, Math.sin(la)).normalize(), 0));
      g.add(leaf);
    }
  }
  return breezy(mergeByMaterial(g));
};

/** The flowers in the lawn: daisies and buttercups as little cards, instanced, tipped a little so they catch the light. */
export const lawnFlowers = (spots: THREE.Vector3[], tex: THREE.Texture): THREE.InstancedMesh => {
  const geo = new THREE.PlaneGeometry(0.08, 0.08);
  geo.rotateX(-Math.PI / 2);
  const inst = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1 }), spots.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1), e = new THREE.Euler();
  spots.forEach((p, i) => {
    e.set((Math.random() - 0.5) * 0.6, Math.random() * Math.PI, (Math.random() - 0.5) * 0.6);
    q.setFromEuler(e);
    const k = 0.6 + Math.random() * 0.7;
    sc.set(k, 1, k);
    m.compose(p, q, sc);
    inst.setMatrixAt(i, m);
  });
  inst.raycast = () => {};
  return inst;
};

/** A sunflower head: a domed seed disc in a spiral, two rows of petals, nodding on its stem. */
export const sunflowerHead = (): THREE.Group => {
  const g = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.45), mat('#3a2410', { roughness: 1 }));
  disc.rotation.x = Math.PI / 2;
  g.add(disc);
  // the seeds, a spiral of small bumps
  const seed = mat('#6a4a22', { roughness: 1 });
  for (let i = 0; i < 60; i++) {
    const r = 0.1 * Math.sqrt(i / 60), a = i * 2.39996;
    g.add(sphereMesh(0.008, seed, Math.cos(a) * r, Math.sin(a) * r, 0.045 - r * 0.25, 4));
  }
  const petal = new THREE.MeshStandardMaterial({ color: '#f2b53a', roughness: 0.9, side: THREE.DoubleSide });
  const petalGeo = new THREE.PlaneGeometry(0.045, 0.13);
  petalGeo.translate(0, 0.065, 0);
  [0, 1].forEach((row) => {
    const n = 14;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + row * (Math.PI / n);
      const p = new THREE.Mesh(petalGeo, petal);
      p.position.set(Math.cos(a) * (0.1 - row * 0.015), Math.sin(a) * (0.1 - row * 0.015), -0.005 - row * 0.012);
      p.rotation.z = a - Math.PI / 2;
      p.rotation.x = row ? -0.25 : -0.1;
      g.add(p);
    }
  });
  return mergeByMaterial(g);
};

/** A whole sunflower: a tall stem with big heart-shaped leaves alternating up it, and the head nodding at the top. */
export const sunflower = (): THREE.Group => {
  const g = new THREE.Group();
  const h = 1.4 + Math.random() * 0.5;
  g.add(cylMesh(0.014, 0.024, h, STEM, 0, h / 2, 0, 6));
  const leafM = cardMat('heart', '#3f7e2c');
  const a0 = Math.random() * 6.28;
  for (let i = 0; i < 6; i++) {
    const t = 0.18 + i * 0.11;
    const a = a0 + i * Math.PI + (Math.random() - 0.5) * 0.6;
    const size = 0.28 - i * 0.025;
    const tip = new THREE.Vector3(Math.cos(a) * 0.07, h * t + 0.03, Math.sin(a) * 0.07);
    g.add(twig(new THREE.Vector3(0, h * t, 0), tip, 0.005, STEM));
    const leaf = new THREE.Mesh(cardGeo(size, size * 1.1), leafM);
    leaf.position.copy(tip);
    // the leaf reaches out and droops, the big low ones most
    leaf.quaternion.copy(along(new THREE.Vector3(Math.cos(a), 0.3 - (5 - i) * 0.12, Math.sin(a)).normalize(), 0));
    leaf.castShadow = true;
    g.add(leaf);
  }
  const head = sunflowerHead();
  head.position.y = h;
  head.rotation.set(-0.5, 0, 0);
  g.add(head);
  return breezy(mergeByMaterial(g));
};

/** The first card of a reed, kept so its twin can cross it. */
const stash = { p: new THREE.Vector3(), dir: new THREE.Vector3(), spin: 0, scale: 1, shade: 1 };

/**
 * Reeds for the shore: `count` clumps of tall blades with a bulrush head, spread about the
 * origin, each two crossed cards. The caller sets the group on the ground; the spread grows
 * with the count, from a tuft to a bed a few metres across.
 */
export const reeds = (count: number): THREE.Group => {
  const g = new THREE.Group();
  const spread = 0.3 + Math.sqrt(count) * 0.22;
  const geo = cardGeo(0.32, 1.3);
  const inst = cloud(count * 2, geo, cardMat('reed', '#ffffff', 0.06, 1.1), (i, p, dir, o) => {
    if (i % 2 === 0) {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * spread;
      p.set(Math.cos(a) * r, -0.05, Math.sin(a) * r);
      dir.set((Math.random() - 0.5) * 0.25, 1, (Math.random() - 0.5) * 0.25).normalize();
      o.scale = 0.75 + Math.random() * 0.5;
      o.shade = 0.8 + Math.random() * 0.35;
      stash.p.copy(p);
      stash.dir.copy(dir);
      stash.spin = o.spin;
      stash.scale = o.scale;
      stash.shade = o.shade;
    } else {
      p.copy(stash.p);
      dir.copy(stash.dir);
      o.spin = stash.spin + Math.PI / 2;
      o.scale = stash.scale;
      o.shade = stash.shade;
    }
  }, false);
  g.add(inst);
  return g;
};
