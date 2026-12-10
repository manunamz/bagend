import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Builders shared by the hole and the garden: materials, the round door, a bench, a lantern.
// Everything is primitives, soft and a little chunky, in the manner of the films' Hobbiton.

export const mat = (color: string | number, o: Partial<THREE.MeshStandardMaterialParameters> = {}): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0, ...o });

export const BRASS = mat('#c9a03a', { roughness: 0.55, metalness: 0.35 });
export const IRON = mat('#3a3633', { roughness: 0.7, metalness: 0.3 });
export const DOOR_GREEN = mat('#3f6b2a', { roughness: 0.75 });
export const DARK_WOOD = mat('#4a2c16', { roughness: 0.85 });
export const OAK = mat('#8a5a2e', { roughness: 0.85 });

export const place = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, ry = 0): T => {
  o.position.set(x, y, z);
  o.rotation.y = ry;
  return o;
};

export const shadowed = <T extends THREE.Object3D>(o: T, cast = true, receive = true): T => {
  o.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = cast;
      c.receiveShadow = receive;
    }
  });
  return o;
};

/** A box with soft bevelled edges: the radius is about a tenth of its smallest side. */
export const boxMesh = (w: number, h: number, d: number, material: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh => {
  const r = Math.min(0.04, Math.min(w, h, d) * 0.12);
  return place(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, r), material), x, y, z);
};

/** A plain box, for pieces that butt against each other (walls, piers): bevels would leave lit grooves. */
export const slab = (w: number, h: number, d: number, material: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh =>
  place(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material), x, y, z);

let shadowTex: THREE.CanvasTexture | null = null;
/** A soft dark disc to set under a piece of furniture, so it sits on the floor instead of floating. */
export const contactShadow = (w: number, d: number, x = 0, z = 0, strength = 0.45, y = 0.004): THREE.Mesh => {
  if (!shadowTex) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 64);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.55)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    shadowTex = new THREE.CanvasTexture(canvas);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.3, d * 1.3), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: strength, depthWrite: false, color: '#1a1008' }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  m.renderOrder = 1;
  m.raycast = () => {};
  return m;
};

export const cylMesh = (rTop: number, rBot: number, h: number, material: THREE.Material, x = 0, y = 0, z = 0, seg = 16): THREE.Mesh =>
  place(new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), material), x, y, z);

export const sphereMesh = (r: number, material: THREE.Material, x = 0, y = 0, z = 0, seg = 16): THREE.Mesh =>
  place(new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(8, seg / 2)), material), x, y, z);

/**
 * The round door of a hobbit-hole, standing in the xy plane facing +z, its centre at the origin.
 * Planks, a rim, a brass knob in the exact middle, and hinges on the left.
 */
export const roundDoor = (r = 0.68, knob = true): THREE.Group => {
  const g = new THREE.Group();
  const face = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.07, 48), DOOR_GREEN);
  face.rotation.x = Math.PI / 2;
  g.add(face);
  // plank lines, as thin dark strips across the face
  const line = mat('#2d4d1d');
  for (let i = -3; i <= 3; i++) {
    const y = (i / 4) * r;
    const half = Math.sqrt(Math.max(0, r * r - y * y)) * 0.98;
    g.add(boxMesh(half * 2, 0.012, 0.012, line, 0, y, 0.04));
  }
  // the rim, and the frame in the wall round it
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 10, 48), mat('#2f5220'));
  rim.position.z = 0.02;
  g.add(rim);
  const frame = new THREE.Mesh(new THREE.TorusGeometry(r + 0.07, 0.07, 10, 48), DARK_WOOD);
  frame.position.z = 0.0;
  g.add(frame);
  if (knob) {
    const k = sphereMesh(0.05, BRASS, 0, 0, 0.08, 20);
    g.add(k);
    g.add(cylMesh(0.02, 0.025, 0.06, BRASS, 0, 0, 0.045, 12).rotateX(Math.PI / 2));
  }
  // hinges
  [-0.35, 0.35].forEach((y) => g.add(boxMesh(0.16, 0.05, 0.02, IRON, -r + 0.12, y, 0.05)));
  return g;
};

/** A garden bench of weathered oak. Facing +z. */
export const bench = (wood = OAK): THREE.Group => {
  const g = new THREE.Group();
  const seatY = 0.42;
  g.add(boxMesh(1.4, 0.06, 0.4, wood, 0, seatY, 0));
  [-0.6, 0.6].forEach((x) => {
    g.add(boxMesh(0.08, seatY, 0.36, wood, x, seatY / 2, 0));
    g.add(boxMesh(0.07, 0.5, 0.07, wood, x, seatY + 0.25, -0.17));
  });
  g.add(boxMesh(1.4, 0.1, 0.05, wood, 0, seatY + 0.45, -0.19));
  g.add(boxMesh(1.4, 0.07, 0.05, wood, 0, seatY + 0.26, -0.19));
  return g;
};

/** A lantern: iron cage, glass, a small flame inside. The light itself is the caller's. */
export const lantern = (): THREE.Group => {
  const g = new THREE.Group();
  g.add(cylMesh(0.07, 0.08, 0.02, IRON, 0, 0, 0, 8));
  g.add(cylMesh(0.05, 0.07, 0.03, IRON, 0, 0.21, 0, 8));
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.18, 8), new THREE.MeshStandardMaterial({ color: '#ffd080', emissive: '#ffb347', emissiveIntensity: 0.7, transparent: true, opacity: 0.75, roughness: 0.3 }));
  glass.position.y = 0.1;
  g.add(glass);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    g.add(boxMesh(0.012, 0.2, 0.012, IRON, Math.cos(a) * 0.062, 0.1, Math.sin(a) * 0.062));
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 12), IRON);
  ring.position.y = 0.26;
  g.add(ring);
  return g;
};

let haloTex: THREE.Texture | null = null;
const halo = (): THREE.Sprite => {
  if (!haloTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,200,120,0.55)');
    g.addColorStop(0.35, 'rgba(255,160,70,0.18)');
    g.addColorStop(1, 'rgba(255,140,50,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    haloTex = new THREE.CanvasTexture(c);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.set(0.16, 0.16, 1);
  s.raycast = () => {};
  return s;
};

/** A candle with its flame, a wick, drips down the side, and a soft halo about the flame. */
export const candle = (height = 0.12): THREE.Group => {
  const g = new THREE.Group();
  const wax = mat('#f1e4c2', { roughness: 0.6 });
  g.add(cylMesh(0.016, 0.018, height, wax, 0, height / 2, 0, 10));
  g.add(cylMesh(0.019, 0.016, 0.02, wax, 0, height - 0.01, 0, 10));
  g.add(cylMesh(0.004, 0.006, height * 0.5, wax, 0.015, height * 0.72, 0.004, 5));
  g.add(cylMesh(0.0015, 0.0015, 0.012, mat('#2a1a10'), 0, height + 0.005, 0, 4));
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), new THREE.MeshBasicMaterial({ color: '#ffd27a' }));
  flame.scale.set(1, 1.8, 1);
  flame.position.y = height + 0.022;
  flame.name = 'flame';
  g.add(flame);
  const h = halo();
  h.position.y = height + 0.03;
  g.add(h);
  return g;
};

/** A plain brass candlestick under a candle. */
export const candlestick = (): THREE.Group => {
  const g = new THREE.Group();
  g.add(cylMesh(0.035, 0.05, 0.015, BRASS, 0, 0.007, 0, 14));
  g.add(cylMesh(0.012, 0.016, 0.12, BRASS, 0, 0.07, 0, 10));
  g.add(cylMesh(0.028, 0.02, 0.02, BRASS, 0, 0.14, 0, 12));
  const c = candle(0.1);
  c.position.y = 0.15;
  g.add(c);
  return g;
};

/** A long clay pipe lying flat, bowl at +x. */
export const pipe = (): THREE.Group => {
  const g = new THREE.Group();
  const clay = mat('#e9dcc8', { roughness: 0.7 });
  const stem = cylMesh(0.006, 0.008, 0.26, clay, 0, 0, 0, 8);
  stem.rotation.z = Math.PI / 2;
  g.add(stem);
  g.add(cylMesh(0.02, 0.016, 0.035, clay, 0.14, 0.015, 0, 12));
  return g;
};

/** A stack of books, the top one the colour given. */
export const bookStack = (n: number, colors = ['#6b2a1e', '#2e4a2a', '#2a3a5e', '#7b5a2a']): THREE.Group => {
  const g = new THREE.Group();
  let y = 0;
  for (let i = 0; i < n; i++) {
    const h = 0.03 + Math.random() * 0.025;
    const w = 0.16 + Math.random() * 0.06;
    const d = 0.22 + Math.random() * 0.06;
    const b = boxMesh(w, h, d, mat(colors[i % colors.length], { roughness: 0.8 }), (Math.random() - 0.5) * 0.03, y + h / 2, (Math.random() - 0.5) * 0.03);
    b.rotation.y = (Math.random() - 0.5) * 0.3;
    // pages
    const p = boxMesh(w * 0.92, h * 0.8, d * 0.96, mat('#eadfc4', { roughness: 0.95 }), 0.01, 0, 0.0);
    b.add(p);
    g.add(b);
    y += h;
  }
  return g;
};

/**
 * Bakes a group of many small still meshes into one mesh per material, so a bookcase of two
 * hundred books or a hydrangea of two hundred florets is a handful of draw calls, not hundreds.
 * Meshes with several materials, instanced meshes and anything named are left as they are.
 */
export const mergeByMaterial = (group: THREE.Group): THREE.Group => {
  group.updateMatrixWorld(true);
  const buckets = new Map<THREE.Material, { geos: THREE.BufferGeometry[]; cast: boolean; receive: boolean }>();
  const taken: THREE.Mesh[] = [];
  group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh || Array.isArray(m.material) || m.name) return;
    const geo = m.geometry.clone();
    // into the group's own frame
    const local = new THREE.Matrix4().copy(group.matrixWorld).invert().multiply(m.matrixWorld);
    geo.applyMatrix4(local);
    for (const key of Object.keys(geo.attributes)) if (key !== 'position' && key !== 'normal' && key !== 'uv') geo.deleteAttribute(key);
    if (!geo.getAttribute('uv')) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geo.getAttribute('position').count * 2), 2));
    const b = buckets.get(m.material as THREE.Material) ?? { geos: [], cast: false, receive: false };
    b.geos.push(geo.index ? geo.toNonIndexed() : geo);
    b.cast ||= m.castShadow;
    b.receive ||= m.receiveShadow;
    buckets.set(m.material as THREE.Material, b);
    taken.push(m);
  });
  if (taken.length < 4) return group;
  for (const m of taken) m.removeFromParent();
  for (const [material, b] of buckets) {
    const merged = mergeGeometries(b.geos, false);
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = b.cast;
    mesh.receiveShadow = b.receive;
    group.add(mesh);
  }
  return group;
};

/** A flat shape with round holes punched in it, in the xy plane. */
export const wallShape = (w: number, h: number, holes: THREE.Path[] = [], top?: THREE.Vector2[]): THREE.Shape => {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  if (top) {
    top.forEach((p) => s.lineTo(p.x, p.y));
  } else {
    s.lineTo(w / 2, h);
    s.lineTo(-w / 2, h);
  }
  s.closePath();
  s.holes.push(...holes);
  return s;
};

export const circleHole = (cx: number, cy: number, r: number): THREE.Path => {
  const p = new THREE.Path();
  p.absarc(cx, cy, r, 0, Math.PI * 2, true);
  return p;
};

/**
 * An arched doorway: straight sides up to `straight`, then a half-ellipse to `top`. The hole stops
 * just above the floor: a hole that crosses the wall's edge is dropped by the triangulation.
 */
export const archHole = (cx: number, w: number, straight: number, top: number, floor = 0.01): THREE.Path => {
  const p = new THREE.Path();
  p.moveTo(cx - w / 2, floor);
  p.lineTo(cx - w / 2, straight);
  p.absellipse(cx, straight, w / 2, top - straight, Math.PI, 0, true, 0);
  p.lineTo(cx + w / 2, floor);
  p.closePath();
  return p;
};

/** The profile across a vaulted room: straight walls to `wall`, then an elliptical ceiling to `peak`. */
export const vaultProfile = (width: number, wall: number, peak: number, steps = 24): THREE.Vector2[] => {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = width / 2 - t * width;
    const y = wall + (peak - wall) * Math.sqrt(Math.max(0, 1 - Math.pow((x / (width / 2)), 2)));
    pts.push(new THREE.Vector2(x, y));
  }
  return pts;
};

/**
 * The ceiling of a vaulted room: the profile swept along its length (the local z axis),
 * normals facing in and down. UVs run along the room.
 */
export const vaultCeiling = (profile: THREE.Vector2[], length: number, material: THREE.Material): THREE.Mesh => {
  const geo = new THREE.BufferGeometry();
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const rows = 2;
  for (let r = 0; r <= rows; r++) {
    const z = -length / 2 + (r / rows) * length;
    profile.forEach((p, i) => {
      pos.push(p.x, p.y, z);
      uv.push(i / (profile.length - 1) * 3, (r / rows) * length / 2);
    });
  }
  const n = profile.length;
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < n - 1; i++) {
      const a = r * n + i, b = a + 1, c = a + n, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, material);
  m.receiveShadow = true;
  return m;
};

/** A beam that follows a vault's profile: a square tube along the curve. */
export const vaultBeam = (profile: THREE.Vector2[], material: THREE.Material, thick = 0.07): THREE.Mesh => {
  const curve = new THREE.CatmullRomCurve3(profile.map((p) => new THREE.Vector3(p.x, p.y - thick * 0.6, 0)));
  const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, thick, 4, false), material);
  m.castShadow = true;
  return m;
};
