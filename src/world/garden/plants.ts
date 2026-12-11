import * as THREE from 'three';

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import { cylMesh, mat, mergeByMaterial, sphereMesh } from '../build';
import { bellThroat, cabbageLeaf, fernFrond, floretCard, heartLeaf, ivyLeaf, leafCard, petalCard, pinnateLeaf, reedCard, roundLeaf, spikeCard } from '../textures';

// The plants of the garden, each built the way it grows: bushes and hedges as clouds of leaf cards
// over a dark heart, hydrangeas as heart-shaped leaves under mop heads of florets, hollyhocks as
// a stalk of cupped flowers over round leaves, foxgloves as a spire of hanging bells, lavender as
// grey spikes, cabbages as layered leaves, and reeds for the shore. Every leaf and petal is a card
// with its stem at the card's base, so the wind can swing it about the stem. A plant that is merged
// into a few meshes sways about its root instead, and then every part of it, stalk and heart and
// petal, is given the same breeze, so a flower stays one flower in the wind.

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

type CardKind = 'leaf' | 'round' | 'heart' | 'cabbage' | 'ivy' | 'pinnate' | 'fern' | 'petal' | 'floret' | 'spike' | 'reed';
const painters: Record<CardKind, () => THREE.Texture> = {
  leaf: () => leafCard('#ffffff', '#d8e8c0'),
  round: () => roundLeaf('#ffffff', '#e0f0c8'),
  heart: () => heartLeaf('#ffffff', '#dcecc0'),
  cabbage: () => cabbageLeaf(),
  ivy: () => ivyLeaf('#ffffff', '#dcecc0'),
  pinnate: () => pinnateLeaf('#ffffff', '#d8e8b8'),
  fern: () => fernFrond('#ffffff', '#d8e8b8'),
  petal: () => petalCard(),
  floret: () => floretCard(),
  spike: () => spikeCard(),
  reed: () => reedCard(),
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

const solids = new Map<string, THREE.MeshStandardMaterial>();
/**
 * A plain material for the solid parts of a merged plant (its stalk, the heart of a flower, its
 * buds), given the same breeze as the cards it carries, so the stalk and its flowers and their
 * hearts all lean together and nothing comes adrift in the wind. Cached, like the card materials.
 */
const solidMat = (color: string, swing = 0.07, rate = 1.6, roughness = 1): THREE.MeshStandardMaterial => {
  const key = `${color}:${swing}:${rate}:${roughness}`;
  let m = solids.get(key);
  if (!m) {
    m = windy(mat(color, { roughness }), swing, rate);
    solids.set(key, m);
  }
  return m;
};
const STALK = '#4a7a32';

/**
 * The skin of a foxglove bell. Its colour is painted into the texture in two halves, and the
 * fragment shader reads the plain outside on front faces and the pale freckled throat on back
 * faces, which on a lathe are the inside of the bell. Cached by colour.
 */
const bellMat = (color: string): THREE.MeshStandardMaterial => {
  const key = `bell:${color}`;
  let m = materials.get(key);
  if (!m) {
    m = windy(new THREE.MeshStandardMaterial({ map: bellThroat(color), side: THREE.DoubleSide, roughness: 0.85 }));
    const sway = m.onBeforeCompile;
    m.onBeforeCompile = (shader, renderer) => {
      sway(shader, renderer);
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      {
        vec2 bellUv = vec2((gl_FrontFacing ? 0.01 : 0.51) + vMapUv.x * 0.48, vMapUv.y);
        diffuseColor *= texture2D(map, bellUv);
      }`);
    };
    m.customProgramCacheKey = () => 'bell';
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

/** The geometry of a twig from a to b: a thin tapering cylinder, already in place. */
const twigGeo = (a: THREE.Vector3, b: THREE.Vector3, r: number): THREE.BufferGeometry => {
  const d = b.clone().sub(a);
  const geo = new THREE.CylinderGeometry(r * 0.8, r, d.length(), 5);
  const q = new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize());
  geo.applyQuaternion(q);
  geo.translate(a.x + d.x / 2, a.y + d.y / 2, a.z + d.z / 2);
  return geo;
};

/** A twig from a to b, as a thin cylinder. */
const twig = (a: THREE.Vector3, b: THREE.Vector3, r: number, material: THREE.Material): THREE.Mesh => new THREE.Mesh(twigGeo(a, b, r), material);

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

const STEM = mat(STALK, { roughness: 1 });
const HEART_DARK = mat('#17300f', { roughness: 1 });
const TWIG = mat('#4a3a22', { roughness: 1 });
const TONED = mat('#ffffff', { roughness: 1, vertexColors: true });

/**
 * Pushes a sphere's vertices in and out by a slow noise, so it reads as a lump of growth and not
 * a ball. The push is a function of direction alone, so the seam and the poles stay closed.
 */
const lumpy = (geo: THREE.BufferGeometry, amount: number, seed: number): THREE.BufferGeometry => {
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    n.set(pos.getX(i), pos.getY(i), pos.getZ(i));
    const r = n.length();
    if (r === 0) continue;
    n.divideScalar(r);
    const k = 1 + amount * (Math.sin(n.x * 4.1 + seed) * Math.cos(n.z * 3.7 - seed) + 0.7 * Math.sin(n.y * 5.3 + n.x * 2.2 + seed * 2) + 0.5 * Math.cos((n.x + n.z) * 7.1 + n.y * 4.4 + seed));
    pos.setXYZ(i, n.x * r * k, n.y * r * k, n.z * r * k);
  }
  geo.computeVertexNormals();
  return geo;
};

/** Paints a geometry one colour by vertex, for pieces that merge into a single vertex-coloured mesh. */
const tinted = (geo: THREE.BufferGeometry, c: THREE.Color): THREE.BufferGeometry => {
  const n = geo.getAttribute('position').count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(arr, i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
};

// ---------------------------------------------------------------- bushes, hedges and climbers

/**
 * A bush: a shrub grown in several overlapping lumps, the biggest in the middle and the others
 * set off-centre, so its outline is uneven from every side and not a ball. Each lump is a dark
 * heart of growth with leaf cards all over its shell, the leaves bigger low down in the shade and
 * smaller and paler at the sunny top, and a few stray twigs have got away from the clipping and
 * stand out past the leaves with a leaf or two at their tips.
 */
export const bush = (radius: number, color = '#3f7a2a', leaves = 140, core = true): THREE.Group => {
  const g = new THREE.Group();
  const seed = Math.random() * 6.28;
  const lumps: { c: THREE.Vector3; r: number }[] = [{ c: new THREE.Vector3(0, radius * 0.72, 0), r: radius * 0.78 }];
  const extra = 3 + Math.floor(Math.random() * 3);
  for (let i = 0; i < extra; i++) {
    const a = seed + (i / extra) * Math.PI * 2 + Math.random() * 0.8, d = radius * (0.25 + Math.random() * 0.45);
    const r = radius * (0.4 + Math.random() * 0.32);
    lumps.push({ c: new THREE.Vector3(Math.cos(a) * d, r * 0.75 + Math.random() * radius * 0.4, Math.sin(a) * d), r });
  }
  if (core) {
    const hearts = lumps.map((l) => lumpy(new THREE.SphereGeometry(l.r * 0.82, 10, 7), 0.12, seed + l.c.x).translate(l.c.x, l.c.y * 0.9, l.c.z));
    const heart = new THREE.Mesh(mergeGeometries(hearts, false) ?? hearts[0], HEART_DARK);
    heart.castShadow = true;
    g.add(heart);
  }
  // the stray twigs, from inside a lump out past its leaves
  const twigs: THREE.BufferGeometry[] = [];
  const tips: { p: THREE.Vector3; d: THREE.Vector3 }[] = [];
  const strays = 3 + Math.floor(Math.random() * 3);
  for (let i = 0; i < strays; i++) {
    const l = lumps[Math.floor(Math.random() * lumps.length)];
    const d = randDir();
    d.y = Math.abs(d.y) * 0.7 + 0.25;
    d.normalize();
    const a = l.c.clone().addScaledVector(d, l.r * 0.45), b = l.c.clone().addScaledVector(d, l.r * (1.3 + Math.random() * 0.4));
    twigs.push(twigGeo(a, b, Math.max(0.004, radius * 0.01)));
    tips.push({ p: b, d });
    tips.push({ p: a.clone().lerp(b, 0.75), d: d.clone().lerp(randDir(), 0.5).normalize() });
  }
  const twigMesh = new THREE.Mesh(mergeGeometries(twigs, false) ?? twigs[0], TWIG);
  twigMesh.castShadow = true;
  g.add(twigMesh);
  const leafSize = Math.max(0.06, radius * 0.22);
  const geo = cardGeo(leafSize, leafSize * 1.35);
  const top = radius * 1.55;
  const n = new THREE.Vector3();
  const inst = cloud(leaves + tips.length, geo, cardMat('leaf', color), (i, p, dir, o) => {
    if (i < tips.length) {
      // a leaf at the end of a stray twig, pointing on along it
      p.copy(tips[i].p);
      dir.copy(tips[i].d).lerp(UP, 0.3).normalize();
      o.scale = 0.8 + Math.random() * 0.3;
      o.shade = 0.9 + Math.random() * 0.2;
      return;
    }
    // each leaf sits on the shell of one lump, most on the big one in the middle
    const l = lumps[Math.floor(Math.pow(Math.random(), 1.7) * lumps.length)];
    const u = Math.random() * Math.PI * 2, v = Math.acos(1 - Math.random() * 1.75);
    n.set(Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u));
    const shell = l.r * (0.84 + Math.random() * 0.24 + 0.1 * Math.sin(u * 3 + seed) * Math.cos(v * 2 + seed));
    p.copy(l.c).addScaledVector(n, shell);
    if (p.y < leafSize * 0.3) p.y = leafSize * 0.3 + Math.random() * 0.04;
    dir.copy(n).lerp(UP, 0.25 + 0.35 * Math.max(0, n.y)).normalize();
    const h = THREE.MathUtils.clamp(p.y / top, 0, 1);
    o.scale = (1.3 - 0.5 * h) * (0.8 + Math.random() * 0.4);
    o.shade = 0.55 + 0.55 * h + (Math.random() - 0.5) * 0.2;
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

/**
 * Ferns, one clump at each spot: a crown of fronds leaning out and over from a point on the
 * ground, the inner ones steeper, each a card the size of the clump. All the clumps are one mesh.
 */
export const ferns = (spots: { x: number; y: number; z: number; size: number }[], color = '#3f7a2a'): THREE.Group => {
  const g = new THREE.Group();
  const per = 9;
  const n = new THREE.Vector3();
  g.add(cloud(spots.length * per, cardGeo(0.3, 1), cardMat('fern', color, 0.05, 1.2), (i, p, dir, o) => {
    const s = spots[Math.floor(i / per)], k = i % per;
    const a = (k / per) * Math.PI * 2 + Math.random() * 0.6, tilt = 0.5 + Math.random() * 0.65;
    p.set(s.x + Math.cos(a) * 0.03, s.y, s.z + Math.sin(a) * 0.03);
    n.set(Math.cos(a) * Math.sin(tilt), Math.cos(tilt), Math.sin(a) * Math.sin(tilt));
    dir.copy(n);
    o.spin = (Math.random() - 0.5) * 0.5;
    o.scale = s.size * (0.75 + Math.random() * 0.45);
    o.shade = 0.7 + 0.35 * Math.random();
  }));
  return g;
};

/**
 * Climbers over a whole front, every panel in one mesh: from the foot of each panel a few stems
 * wander up the wall, and leaves hang off them all over the panel, narrowing toward the top.
 * `blooms` scatters flowers of that colour over the panels, for a climbing rose. The wall faces
 * +z; each panel's x, y, z is its foot against the wall.
 */
export const ivyWall = (panels: { x: number; y: number; z: number; height: number; spread: number }[], color = '#2f6a22', kind: 'ivy' | 'round' = 'ivy', blooms?: string): THREE.Group => {
  const g = new THREE.Group();
  const stems: THREE.BufferGeometry[] = [];
  const counts = panels.map((p) => Math.round(p.height * p.spread * 150));
  const total = counts.reduce((a, b) => a + b, 0);
  panels.forEach((p) => {
    for (let s = 0; s < 3; s++) {
      const x0 = p.x + (s - 1) * p.spread * 0.33;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x0, p.y, p.z + 0.02),
        new THREE.Vector3(x0 + (Math.random() - 0.5) * p.spread * 0.4, p.y + p.height * 0.35, p.z + 0.03),
        new THREE.Vector3(x0 * 0.7 + p.x * 0.3 + (Math.random() - 0.5) * p.spread * 0.5, p.y + p.height * 0.7, p.z + 0.03),
        new THREE.Vector3(p.x + (Math.random() - 0.5) * p.spread * 0.6, p.y + p.height, p.z + 0.02),
      ]);
      stems.push(new THREE.TubeGeometry(curve, 16, 0.012, 5, false));
    }
  });
  g.add(new THREE.Mesh(mergeGeometries(stems, false) ?? stems[0], TWIG));
  const e = new THREE.Euler(), q = new THREE.Quaternion();
  let pi = 0, left = counts[0];
  const onWall = (p: THREE.Vector3, dir: THREE.Vector3, o: { spin: number }, pan: { x: number; y: number; z: number; height: number; spread: number }) => {
    const t = Math.pow(Math.random(), 0.85);
    p.set(pan.x + (Math.random() - 0.5) * pan.spread * (0.6 + 0.4 * (1 - t)), pan.y + t * pan.height, pan.z + 0.03 + Math.random() * 0.04);
    e.set(0.3 + Math.random() * 0.6, (Math.random() - 0.5) * 1.6, 0);
    q.setFromEuler(e);
    dir.copy(UP).applyQuaternion(q);
    o.spin = (Math.random() - 0.5) * 0.8;
  };
  g.add(cloud(total, cardGeo(0.09, 0.1), cardMat(kind, color, 0.05), (_, p, dir, o) => {
    while (left <= 0 && pi < panels.length - 1) { pi++; left = counts[pi]; }
    left--;
    onWall(p, dir, o, panels[pi]);
    o.scale = 0.75 + Math.random() * 0.6;
    o.shade = 0.7 + Math.random() * 0.45;
  }, false));
  if (blooms) {
    const per = 22;
    const flowers = cloud(panels.length * per, cardGeo(0.07, 0.07), cardMat('floret', '#ffffff', 0.03), (i, p, dir, o) => {
      onWall(p, dir, o, panels[Math.floor(i / per)]);
      p.z += 0.03;
      o.face = true;
      dir.set((Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6, 1);
      o.scale = 0.8 + Math.random() * 0.5;
    }, false);
    const base = new THREE.Color(blooms), c = new THREE.Color();
    for (let i = 0; i < panels.length * per; i++) flowers.setColorAt(i, c.copy(base).lerp(new THREE.Color('#ffffff'), Math.random() * 0.35));
    g.add(flowers);
  }
  return g;
};

// ---------------------------------------------------------------- flowers

/** A hydrangea: a mound of heart-shaped leaves under big mop heads of four-petalled florets, blue or pink. */
export const hydrangea = (color = '#8aa0d8'): THREE.Group => {
  const g = new THREE.Group();
  const base = new THREE.Color(color), pale = base.clone().lerp(new THREE.Color('#ffffff'), 0.4), deep = base.clone().multiplyScalar(0.7);
  // the heads: one on top and a ring round it, each a ball of florets facing outward
  const heads: { c: THREE.Vector3; r: number }[] = [{ c: new THREE.Vector3(0, 0.74, 0), r: 0.15 }];
  for (let h = 0; h < 6; h++) {
    const a = (h / 6) * Math.PI * 2 + 0.3;
    heads.push({ c: new THREE.Vector3(Math.cos(a) * 0.3, 0.6 + Math.sin(h * 1.7) * 0.06, Math.sin(a) * 0.3), r: 0.12 + Math.random() * 0.03 });
  }
  // the dark heart of the bush, lumpy with growth, and a ball in the flower's deep tone under
  // every mop head, so the heads read solid between their florets; one vertex-coloured mesh for the lot
  const balls = [tinted(lumpy(new THREE.SphereGeometry(0.32, 12, 9), 0.14, 3).scale(1, 0.85, 1).translate(0, 0.3, 0), new THREE.Color('#17300f'))];
  for (const h of heads) balls.push(tinted(new THREE.SphereGeometry(h.r * 0.8, 10, 8).translate(h.c.x, h.c.y, h.c.z), deep));
  g.add(new THREE.Mesh(mergeGeometries(balls, false) ?? balls[0], TONED));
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
  const per = 84;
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
  const stalk = solidMat(STALK);
  g.add(cylMesh(0.01, 0.018, h, stalk, 0, h / 2, 0, 6));
  const leafM = cardMat('round', '#4a8a34');
  const a0 = Math.random() * 6.28;
  for (let i = 0; i < 7; i++) {
    const a = a0 + i * 2.4, y = 0.06 + i * 0.08;
    const size = 0.28 - i * 0.022;
    const reach = 0.05 + size * 0.3;
    const tip = new THREE.Vector3(Math.cos(a) * reach, y + 0.04, Math.sin(a) * reach);
    g.add(twig(new THREE.Vector3(0, y - 0.01, 0), tip, 0.004, stalk));
    const leaf = new THREE.Mesh(cardGeo(size, size), leafM);
    leaf.position.copy(tip);
    // the leaf lies out from the petiole and droops at the edge
    leaf.quaternion.copy(along(new THREE.Vector3(Math.cos(a), 0.25 - i * 0.05, Math.sin(a)).normalize(), 0));
    leaf.rotateX(0.2);
    leaf.castShadow = true;
    g.add(leaf);
  }
  const tones = [cardMat('petal', color), cardMat('petal', new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.3).getStyle())];
  // the heart shares the petals' breeze, so it stays seated in its cup however hard the wind blows
  const heart = solidMat('#f2d860', 0.07, 1.6, 0.9);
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
    g.add(twig(new THREE.Vector3(0, y - 0.01, 0), flower.position, 0.003, stalk));
    // a small leaf at every node
    const leaf = new THREE.Mesh(cardGeo(0.07, 0.07), leafM);
    leaf.position.set(Math.cos(a + 1.2) * 0.012, y + 0.02, Math.sin(a + 1.2) * 0.012);
    leaf.quaternion.copy(along(new THREE.Vector3(Math.cos(a + 1.2), 0.5, Math.sin(a + 1.2)).normalize(), 0));
    g.add(leaf);
  }
  // buds up to the tip, green, the top ones showing a lip of colour
  for (let y = h * 0.9; y < h + 0.02; y += 0.045, k++) {
    const a = a0 + k * 2.4;
    const b = sphereMesh(0.011, stalk, Math.cos(a) * 0.02, y, Math.sin(a) * 0.02, 6);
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
      new THREE.Vector2(0.06, 0), new THREE.Vector2(0.2, 0.15), new THREE.Vector2(0.3, 0.45), new THREE.Vector2(0.31, 0.72), new THREE.Vector2(0.37, 0.9), new THREE.Vector2(0.45, 1.0),
    ], 9);
  }
  return bellProfile;
};

/**
 * A foxglove: a rosette of soft leaves at the foot, a spire of bells that hang from one side,
 * freckled in the throat, getting smaller toward the tip, and buds at the top.
 */
export const foxglove = (color: string): THREE.Group => {
  const g = new THREE.Group();
  const h = 0.85 + Math.random() * 0.35;
  g.add(cylMesh(0.007, 0.013, h, solidMat(STALK), 0, h / 2, 0, 6));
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
  const bellM = bellMat(color);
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
    // the bell hangs out and down from its node, mouth lowest, about a third of the way to straight down
    axis.set(Math.cos(a) * 0.75, -0.42 - t * 0.15, Math.sin(a) * 0.75).normalize();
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
  // the stalks carry the spikes' breeze, so the spikes stay on their stalks
  const grey = solidMat('#8fa585', 0.09);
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
    g.add(twig(new THREE.Vector3(0, 0, 0), lean.clone().multiplyScalar(len), 0.004, solidMat(STALK)));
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

/**
 * A sunflower head, facing +z: the seed disc is a flattened ball, closed front and back, so the
 * roots of the petals are buried in its rim and it sits flush in the ring from every side; a
 * spiral of seed bumps on its face, two rows of petal cards, and a green calyx with a ring of
 * sepals behind. Every part shares one breeze, so the head nods as one piece with its stem.
 */
export const sunflowerHead = (): THREE.Group => {
  const g = new THREE.Group();
  const R = 0.105, dome = 0.044;
  const disc = new THREE.Mesh(new THREE.SphereGeometry(R, 20, 12), solidMat('#3a2410'));
  disc.scale.z = dome / R;
  disc.castShadow = true;
  g.add(disc);
  // the seeds, a spiral of small bumps half-sunk in the face of the disc
  const seed = solidMat('#7a5428');
  for (let i = 0; i < 60; i++) {
    const r = 0.012 + 0.083 * Math.sqrt(i / 60), a = i * 2.39996;
    const z = dome * Math.sqrt(1 - (r / R) * (r / R)) - 0.002;
    g.add(sphereMesh(0.0065, seed, Math.cos(a) * r, Math.sin(a) * r, z, 4));
  }
  // the petals, rooted inside the rim; the front row opens a little forward, the back row leans back
  const petalM = cardMat('petal', '#f2b53a');
  const petalGeo = cardGeo(0.042, 0.135);
  const tilt = new THREE.Quaternion(), turn = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
  [0, 1].forEach((row) => {
    const n = 14, root = row ? 0.08 : 0.092;
    tilt.setFromAxisAngle(X, row ? -0.14 : 0.1);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + row * (Math.PI / n);
      const p = new THREE.Mesh(petalGeo, petalM);
      p.position.set(Math.cos(a) * root, Math.sin(a) * root, row ? -0.014 : -0.004);
      p.quaternion.copy(turn.setFromAxisAngle(Z, a - Math.PI / 2)).multiply(tilt);
      g.add(p);
    }
  });
  // the back: a calyx in the stalk's green, so it merges with the stem, and a ring of sepals in the leaves' green
  const calyx = new THREE.Mesh(new THREE.SphereGeometry(R * 1.08, 12, 8), solidMat(STALK));
  calyx.scale.z = 0.32;
  calyx.position.z = -0.028;
  g.add(calyx);
  const sepalM = cardMat('heart', '#3f7e2c');
  const sepalGeo = cardGeo(0.045, 0.065);
  tilt.setFromAxisAngle(X, -0.35);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.2;
    const sp = new THREE.Mesh(sepalGeo, sepalM);
    sp.position.set(Math.cos(a) * 0.09, Math.sin(a) * 0.09, -0.024);
    sp.quaternion.copy(turn.setFromAxisAngle(Z, a - Math.PI / 2)).multiply(tilt);
    g.add(sp);
  }
  return breezy(mergeByMaterial(g));
};

/** A whole sunflower: a tall stem with big heart-shaped leaves alternating up it, and the head nodding at the top. */
export const sunflower = (): THREE.Group => {
  const g = new THREE.Group();
  const h = 1.4 + Math.random() * 0.5;
  const stalk = solidMat(STALK);
  g.add(cylMesh(0.014, 0.024, h, stalk, 0, h / 2, 0, 6));
  const leafM = cardMat('heart', '#3f7e2c');
  const a0 = Math.random() * 6.28;
  for (let i = 0; i < 6; i++) {
    const t = 0.18 + i * 0.11;
    const a = a0 + i * Math.PI + (Math.random() - 0.5) * 0.6;
    const size = 0.28 - i * 0.025;
    const tip = new THREE.Vector3(Math.cos(a) * 0.07, h * t + 0.03, Math.sin(a) * 0.07);
    g.add(twig(new THREE.Vector3(0, h * t, 0), tip, 0.005, stalk));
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
