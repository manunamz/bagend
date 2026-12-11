import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

import { BRASS, DARK_WOOD, IRON, OAK, boxMesh, cylMesh, mat, mergeByMaterial, pipe, shadowed, sphereMesh } from '../build';
import { M } from '../materials';
import { canvasTexture, parchment, rnd } from '../textures';

// Soft things and small things for the furniture: cushions that take a dent, piles of paper,
// closed books, jugs with handles, and the bed with its patchwork quilt. Every builder here
// returns parts of one material each, so the pieces that use them can merge their draws.

/**
 * A cushion: a rounded box whose top is pressed in where someone sat, with a piped seam round
 * the top edge. `dent` is the depth of the hollow as a share of the cushion's thickness.
 */
export const cushion = (w: number, h: number, d: number, cloth: THREE.Material, cord: THREE.Material | null = null, dent = 0.3): THREE.Group => {
  const g = new THREE.Group();
  const r = Math.min(0.05, h * 0.45);
  const geo = new RoundedBoxGeometry(w, h, d, 6, r);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const nrm = geo.getAttribute('normal') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    if (nrm.getY(i) < 0.5) continue;
    const u = pos.getX(i) / (w / 2), v = pos.getZ(i) / (d / 2);
    const k = Math.exp(-(u * u + v * v) * 2.4);
    pos.setY(i, pos.getY(i) - h * dent * k * nrm.getY(i));
  }
  geo.computeVertexNormals();
  const body = new THREE.Mesh(geo, cloth);
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  if (cord) {
    const y = h - 0.004, ix = w / 2 - r * 0.6, iz = d / 2 - r * 0.6;
    [-1, 1].forEach((s) => {
      g.add(cylMesh(0.005, 0.005, d - r, cord, s * ix, y, 0, 6).rotateX(Math.PI / 2));
      g.add(cylMesh(0.005, 0.005, w - r, cord, 0, y, s * iz, 6).rotateZ(Math.PI / 2));
    });
  }
  return g;
};

const paperA = mat('#eadfc4', { roughness: 1 });
const paperB = mat('#e0d2ae', { roughness: 1 });

/** A pile of loose sheets, each a little askew, leaning the way piles lean. Sits on y = 0. */
export const paperPile = (n: number, w = 0.21, d = 0.28, lean = 0.02): THREE.Group => {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const sheet = new THREE.Mesh(new THREE.BoxGeometry(w, 0.0025, d), i % 3 === 1 ? paperB : paperA);
    sheet.position.set((rnd() - 0.5) * 0.02 + lean * i * 0.3, 0.00125 + i * 0.0025, (rnd() - 0.5) * 0.02 - lean * i * 0.2);
    sheet.rotation.y = (rnd() - 0.5) * 0.25;
    sheet.castShadow = true;
    g.add(sheet);
  }
  return mergeByMaterial(g);
};

const pages = mat('#e6dcc2', { roughness: 1 });

/** A closed book lying flat, spine at -x, page edges showing on the other three sides. */
export const closedBook = (w: number, h: number, d: number, color: string): THREE.Group => {
  const g = new THREE.Group();
  const cover = mat(color, { roughness: 0.8 });
  g.add(boxMesh(w, 0.006, d, cover, 0, 0.003, 0), boxMesh(w, 0.006, d, cover, 0, h - 0.003, 0));
  g.add(boxMesh(0.012, h, d, cover, -w / 2 + 0.006, h / 2, 0));
  g.add(boxMesh(w - 0.02, h - 0.008, d - 0.012, pages, 0.004, h / 2, 0));
  return g;
};

/** A stoneware jug with a strap handle on its +x side. */
export const jug = (color: string, h = 0.2): THREE.Group => {
  const g = new THREE.Group();
  const glaze = mat(color, { roughness: 0.5 });
  const pts = [[0.045, 0], [0.065, 0.03], [0.075, 0.45], [0.055, 0.75], [0.05, 0.9], [0.058, 1]].map(([r, y]) => new THREE.Vector2(r * (h / 0.2), y * h));
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 16), glaze);
  body.castShadow = true;
  g.add(body);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(h * 0.22, h * 0.035, 6, 14, Math.PI), glaze);
  handle.position.set(h * 0.33, h * 0.62, 0);
  handle.rotation.z = -Math.PI / 2;
  handle.rotation.y = Math.PI / 2;
  g.add(handle);
  return g;
};

let quiltTex: THREE.CanvasTexture | null = null;
/** A patchwork quilt: squares of four cloths with a running stitch along every seam. */
const quilt = (): THREE.CanvasTexture => {
  if (quiltTex) return quiltTex;
  quiltTex = canvasTexture(256, 256, (ctx, w, h) => {
    const cols = ['#7a2e22', '#3a5a3a', '#c8a048', '#4a5a7a', '#9a4030', '#e4d6b4'];
    const n = 6, s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      ctx.fillStyle = cols[(i * 5 + j * 3 + Math.floor(rnd() * 2)) % cols.length];
      ctx.fillRect(i * s, j * s, s, s);
      if ((i + j) % 2) {
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.beginPath();
        ctx.moveTo(i * s + s / 2, j * s + 4);
        ctx.lineTo(i * s + s - 4, j * s + s / 2);
        ctx.lineTo(i * s + s / 2, j * s + s - 4);
        ctx.lineTo(i * s + 4, j * s + s / 2);
        ctx.fill();
      }
    }
    ctx.strokeStyle = 'rgba(40,20,10,0.5)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 3]);
    for (let i = 1; i < n; i++) {
      ctx.beginPath(); ctx.moveTo(i * s, 0); ctx.lineTo(i * s, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * s); ctx.lineTo(w, i * s); ctx.stroke();
    }
    ctx.setLineDash([]);
    for (let k = 0; k < 900; k++) {
      ctx.fillStyle = `rgba(0,0,0,${0.03 + rnd() * 0.06})`;
      ctx.fillRect(rnd() * w, rnd() * h, 1, 1);
    }
  }, 1);
  return quiltTex;
};

/**
 * A bed: four turned posts, a panelled headboard, side rails, a mattress, bolster and two
 * pillows, and a patchwork quilt that sags in the middle and hangs down both sides. Its head is
 * at -z and it is 1.3 wide by 1.9 long, the same footprint as the old one.
 */
export const bed = (wood: THREE.Material): THREE.Group => {
  const g = new THREE.Group();
  const W = 1.3, L = 1.9;
  // the frame: rails on four posts, the head posts taller and finialled
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
    const head = sz < 0;
    const top = head ? 1.25 : 0.75;
    const post = new THREE.Mesh(new THREE.LatheGeometry([[0.045, 0], [0.055, 0.03], [0.04, 0.08], [0.048, 0.3], [0.04, 0.38], [0.04, top - 0.2], [0.05, top - 0.14], [0.035, top - 0.1], [0.045, top - 0.05], [0.025, top - 0.015], [0.0, top]].map(([r, y]) => new THREE.Vector2(r, y)), 12), wood);
    post.position.set(sx * (W / 2 - 0.05), 0, sz * (L / 2 - 0.05));
    post.castShadow = true;
    g.add(post);
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), wood).translateX(sx * (W / 2 - 0.05)).translateY(top + 0.02).translateZ(sz * (L / 2 - 0.05)));
  });
  g.add(boxMesh(0.07, 0.16, L - 0.1, wood, -(W / 2 - 0.05), 0.4, 0), boxMesh(0.07, 0.16, L - 0.1, wood, W / 2 - 0.05, 0.4, 0));
  g.add(boxMesh(W - 0.1, 0.16, 0.07, wood, 0, 0.4, L / 2 - 0.05));
  // the headboard: a frame round a darker panel
  g.add(boxMesh(W - 0.1, 0.55, 0.05, wood, 0, 0.85, -(L / 2 - 0.05)));
  g.add(boxMesh(W - 0.3, 0.36, 0.02, M.darkOak(), 0, 0.84, -(L / 2 - 0.05) + 0.03));
  g.add(boxMesh(W - 0.06, 0.05, 0.08, wood, 0, 1.14, -(L / 2 - 0.05)));
  // mattress, with a ticking stripe
  g.add(boxMesh(W - 0.14, 0.2, L - 0.14, mat('#e8e0d0', { roughness: 1 }), 0, 0.58, 0));
  // the quilt: a sheet over the mattress that dips in the middle and hangs down each side
  const qw = W + 0.1, qd = L - 0.55;
  const qgeo = new THREE.PlaneGeometry(qw, qd, 16, 12);
  qgeo.rotateX(-Math.PI / 2);
  const qp = qgeo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < qp.count; i++) {
    const x = qp.getX(i), z = qp.getZ(i);
    const over = Math.max(0, Math.abs(x) - (W / 2 - 0.08));
    const sag = 0.035 * Math.cos((x / qw) * Math.PI) * Math.cos((z / qd) * Math.PI);
    const ripple = 0.006 * Math.sin(x * 23 + z * 7) * Math.sin(z * 17);
    qp.setY(i, -sag - over * 2.4 + ripple);
    if (over > 0) qp.setX(i, Math.sign(x) * (W / 2 - 0.08 + over * 0.35));
  }
  qgeo.computeVertexNormals();
  const quiltMat = new THREE.MeshStandardMaterial({ map: quilt(), roughness: 1, side: THREE.DoubleSide });
  quiltMat.map!.repeat.set(2, 3);
  const q = new THREE.Mesh(qgeo, quiltMat);
  q.position.set(0, 0.72, 0.22);
  q.castShadow = true;
  q.receiveShadow = true;
  g.add(q);
  // a turned-back sheet at the head of the quilt
  g.add(boxMesh(W - 0.12, 0.03, 0.24, mat('#f2ead8', { roughness: 1 }), 0, 0.69, -0.42));
  // bolster and pillows
  const linen = mat('#f2ead8', { roughness: 1 });
  const bolster = cylMesh(0.1, 0.1, W - 0.2, linen, 0, 0.76, -(L / 2 - 0.2), 12);
  bolster.rotation.z = Math.PI / 2;
  g.add(bolster);
  [-0.3, 0.3].forEach((x) => {
    const p = cushion(0.5, 0.14, 0.34, linen, null, 0.35);
    p.position.set(x, 0.68, -(L / 2 - 0.42));
    p.rotation.set(-0.35, x * 0.25, 0);
    g.add(p);
  });
  shadowed(g);
  return mergeByMaterial(g);
};

/** A turned brass knob, for drawers and doors. Points along +z. */
export const brassKnob = (x: number, y: number, z: number, r = 0.014): THREE.Group => {
  const g = new THREE.Group();
  g.add(cylMesh(r * 0.6, r * 0.9, 0.012, BRASS, x, y, z + 0.006, 8).rotateX(Math.PI / 2));
  g.add(new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), BRASS).translateX(x).translateY(y).translateZ(z + 0.016));
  return g;
};

/** A small dark peg end, where a tenon is pinned through a leg. Flat against +z. */
export const pegEnd = (x: number, y: number, z: number): THREE.Mesh => cylMesh(0.007, 0.007, 0.004, DARK_WOOD, x, y, z, 6).rotateX(Math.PI / 2);

/** A sheet of parchment lying on a surface, the given fraction of it hanging over an edge at +x. */
export const draped = (w: number, d: number, over: number): THREE.Group => {
  const g = new THREE.Group();
  const m = mat('#ffffff', { map: parchment(0), roughness: 0.95, side: THREE.DoubleSide });
  const flat = new THREE.Mesh(new THREE.PlaneGeometry(w * (1 - over), d), m);
  flat.rotation.x = -Math.PI / 2;
  flat.position.set(-w * over / 2, 0.002, 0);
  g.add(flat);
  const hang = new THREE.Mesh(new THREE.PlaneGeometry(d, w * over), m);
  hang.rotation.y = Math.PI / 2;
  hang.position.set(w * (1 - over) / 2 + 0.003, -w * over / 2, 0);
  g.add(hang);
  return g;
};

// The props of the second pass. Each stands on y = 0 at its own centre unless it says otherwise,
// hanging things hang from their origin, and anything with a front faces +z. They are built the
// way the furniture is: a silhouette first, then one or two painted details, parts of few
// materials merged when nothing in them moves.

/** Lathe-turned stock: a profile of [radius, height] pairs spun round the y axis. */
const spun = (profile: [number, number][], material: THREE.Material, segments = 16): THREE.Mesh => {
  const m = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments), material);
  m.castShadow = true;
  return m;
};

/**
 * A tube along a curve that tapers from one radius to the other, for spouts, handles and
 * scoring: a ring of vertices at each step, the rings stitched into quads.
 */
const taperedTube = (points: THREE.Vector3[], r0: number, r1: number, material: THREE.Material, steps = 10, radial = 8): THREE.Mesh => {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(steps, false);
  const pos: number[] = [], idx: number[] = [], uv: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = curve.getPointAt(t);
    const r = r0 + (r1 - r0) * t;
    const n = frames.normals[i], b = frames.binormals[i];
    for (let j = 0; j < radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      pos.push(p.x + (n.x * Math.cos(a) + b.x * Math.sin(a)) * r, p.y + (n.y * Math.cos(a) + b.y * Math.sin(a)) * r, p.z + (n.z * Math.cos(a) + b.z * Math.sin(a)) * r);
      uv.push(j / radial, t);
    }
  }
  for (let i = 0; i < steps; i++) for (let j = 0; j < radial; j++) {
    const a = i * radial + j, b = i * radial + ((j + 1) % radial), c = a + radial, d = b + radial;
    idx.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, material);
  m.castShadow = true;
  return m;
};

/** A solid wedge of a round thing: a slice of pie, of cake, of cheese. Its point is at the origin, lying flat. */
const wedge = (r: number, h: number, angle: number, material: THREE.Material, bevel = 0.004): THREE.Mesh => {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(r, 0);
  s.absarc(0, 0, r, 0, angle, false);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: h - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 10 });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, bevel, 0);
  const m = new THREE.Mesh(geo, material);
  m.castShadow = true;
  return m;
};

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** Turns an object so its local x runs along `along` and its local y leans toward `up`. */
const orient = (o: THREE.Object3D, along: THREE.Vector3, up: THREE.Vector3): void => {
  const x = along.clone().normalize();
  const y = up.clone().sub(x.clone().multiplyScalar(up.dot(x))).normalize();
  const z = new THREE.Vector3().crossVectors(x, y);
  o.setRotationFromMatrix(new THREE.Matrix4().makeBasis(x, y, z));
};

/**
 * An oak cask standing on its end: bellied staves, four iron hoops, a bung in its side and a
 * tap hole with a spile in it low on the front. The rooms stand them up or lay them on a cradle.
 */
export const cask = (r = 0.3, len = 0.7, wood: THREE.Material = OAK): THREE.Group => {
  const g = new THREE.Group();
  const belly = (t: number) => r * (0.88 + 0.12 * Math.sin(t * Math.PI));
  const profile: [number, number][] = [[0, 0]];
  for (let i = 0; i <= 8; i++) profile.push([belly(i / 8), (i / 8) * len]);
  profile.push([0, len]);
  g.add(spun(profile, wood, 24));
  // the joints between staves, a thin dark line each, in three legs so they follow the belly
  const line = mat('#3a2412', { roughness: 1 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.1;
    for (let k = 0; k < 3; k++) {
      const t0 = k / 3, t1 = (k + 1) / 3, tm = (t0 + t1) / 2;
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.006, len / 3, 0.006), line);
      seg.position.set(Math.cos(a) * belly(tm), tm * len, Math.sin(a) * belly(tm));
      const tilt = Math.atan2(belly(t1) - belly(t0), len / 3);
      seg.rotation.set(0, -a, 0);
      seg.rotateZ(-tilt);
      g.add(seg);
    }
  }
  // the head: three plank joints across the top, so it is a lid of boards and not a disc
  [-0.3, 0, 0.3].forEach((k) => g.add(new THREE.Mesh(new THREE.BoxGeometry(belly(1) * 2 * Math.sqrt(1 - k * k) * 0.96, 0.004, 0.006), line).translateY(len + 0.001).translateZ(k * belly(1))));
  [0.1, 0.3, 0.7, 0.9].forEach((t) => {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(belly(t) + 0.004, 0.011, 5, 28), IRON);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.y = t * len;
    g.add(hoop);
  });
  // the bung at the belly and the tap hole low down, a spile driven in it
  g.add(cylMesh(0.028, 0.034, 0.03, DARK_WOOD, 0, len * 0.5, belly(0.5) + 0.005, 10).rotateX(Math.PI / 2));
  g.add(cylMesh(0.022, 0.022, 0.012, mat('#1c1109', { roughness: 1 }), 0, len * 0.17, belly(0.17) + 0.002, 10).rotateX(Math.PI / 2));
  g.add(cylMesh(0.008, 0.012, 0.06, DARK_WOOD, 0, len * 0.17, belly(0.17) + 0.025, 8).rotateX(Math.PI / 2));
  shadowed(g);
  return mergeByMaterial(g);
};

/**
 * A tufted cushion: a rounded box whose top is pulled down into a dimple at each button, the
 * buttons dark in the dimples, and a cord round the top edge. Sits on y = 0.
 */
const tufted = (w: number, h: number, d: number, cloth: THREE.Material, button: THREE.Material, cord: THREE.Material, spots: [number, number][]): THREE.Group => {
  const g = new THREE.Group();
  const r = Math.min(0.04, h * 0.4);
  const geo = new RoundedBoxGeometry(w, h, d, 10, r);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const nrm = geo.getAttribute('normal') as THREE.BufferAttribute;
  const sigma = Math.min(w, d) * 0.11;
  for (let i = 0; i < pos.count; i++) {
    if (nrm.getY(i) < 0.5) continue;
    let k = 0;
    for (const [sx, sz] of spots) k += Math.exp(-((pos.getX(i) - sx) ** 2 + (pos.getZ(i) - sz) ** 2) / (sigma * sigma));
    pos.setY(i, pos.getY(i) - Math.min(1, k) * h * 0.3);
  }
  geo.computeVertexNormals();
  const body = new THREE.Mesh(geo, cloth);
  body.position.y = h / 2;
  body.castShadow = body.receiveShadow = true;
  g.add(body);
  spots.forEach(([x, z]) => g.add(sphereMesh(h * 0.1, button, x, h - h * 0.3, z, 8)));
  const y = h - 0.004, ix = w / 2 - r * 0.6, iz = d / 2 - r * 0.6;
  [-1, 1].forEach((s) => {
    g.add(cylMesh(0.005, 0.005, d - r, cord, s * ix, y, 0, 6).rotateX(Math.PI / 2));
    g.add(cylMesh(0.005, 0.005, w - r, cord, 0, y, s * iz, 6).rotateZ(Math.PI / 2));
  });
  return g;
};

/** A padded footstool: a tufted cushion with a corded seam on a frame, on four turned feet. */
export const footstool = (color: string): THREE.Group => {
  const g = new THREE.Group();
  const cloth = M.cloth(color);
  const dark = mat(new THREE.Color(color).multiplyScalar(0.45).getStyle(), { roughness: 1 });
  const braid = mat('#a8884a', { roughness: 0.9 });
  g.add(boxMesh(0.42, 0.05, 0.32, OAK, 0, 0.145, 0));
  [[-0.17, -0.12], [0.17, -0.12], [-0.17, 0.12], [0.17, 0.12]].forEach(([x, z]) => {
    const foot = spun([[0.016, 0], [0.024, 0.015], [0.026, 0.04], [0.017, 0.06], [0.024, 0.085], [0.024, 0.12]], OAK, 10);
    foot.position.set(x, 0, z);
    g.add(foot);
  });
  const c = tufted(0.42, 0.13, 0.32, cloth, dark, braid, [[-0.1, -0.07], [0.1, -0.07], [-0.1, 0.07], [0.1, 0.07], [0, 0]]);
  c.position.y = 0.17;
  g.add(c);
  shadowed(g);
  return mergeByMaterial(g);
};

/**
 * A low cupboard on a plinth with a thick moulded top: two doors with fielded panels, a long
 * drawer across the top, brass knobs. The grain comes from the wood it is given. Faces +z.
 */
export const sideboard = (wood: THREE.Material, w = 1.3): THREE.Group => {
  const g = new THREE.Group();
  const D = 0.45, H = 0.82;
  const panel = M.darkOak();
  g.add(boxMesh(w, H - 0.1, D, wood, 0, 0.05 + (H - 0.1) / 2, 0));
  g.add(boxMesh(w + 0.02, 0.08, D + 0.02, DARK_WOOD, 0, 0.04, 0));
  g.add(boxMesh(w + 0.08, 0.05, D + 0.08, wood, 0, H + 0.015, 0));
  g.add(boxMesh(w + 0.1, 0.014, D + 0.1, DARK_WOOD, 0, H - 0.014, 0));
  const f = D / 2;
  // two doors: a frame, a sunk dark border, the raised field in the middle, a knob at the meeting stiles
  [-1, 1].forEach((s) => {
    const x = s * (w / 4);
    const dw = w / 2 - 0.06;
    g.add(boxMesh(dw, 0.5, 0.025, wood, x, 0.36, f));
    g.add(boxMesh(dw - 0.1, 0.38, 0.01, panel, x, 0.36, f + 0.012));
    g.add(boxMesh(dw - 0.17, 0.3, 0.012, wood, x, 0.36, f + 0.019));
    g.add(brassKnob(x - s * (dw / 2 - 0.045), 0.38, f + 0.014, 0.015));
    g.add(pegEnd(x + s * (dw / 2 - 0.03), 0.58, f + 0.013), pegEnd(x + s * (dw / 2 - 0.03), 0.14, f + 0.013));
  });
  // the drawer across the top, proud of the carcass with two knobs
  g.add(boxMesh(w - 0.12, 0.12, 0.025, wood, 0, 0.7, f));
  g.add(boxMesh(w - 0.2, 0.07, 0.01, panel, 0, 0.7, f + 0.012));
  g.add(brassKnob(-w / 4, 0.7, f + 0.012, 0.013), brassKnob(w / 4, 0.7, f + 0.012, 0.013));
  shadowed(g);
  return mergeByMaterial(g);
};

/**
 * A tea tray: a lipped tray with two handles, a round-bellied teapot with its strap handle and a
 * swan spout, two cups on saucers, and a slice of cake on a plate. The tray bottom is on y = 0.
 */
export const teaTray = (): THREE.Group => {
  const g = new THREE.Group();
  const W = 0.48, D = 0.34;
  g.add(boxMesh(W, 0.016, D, DARK_WOOD, 0, 0.008, 0));
  [-1, 1].forEach((s) => {
    g.add(boxMesh(W, 0.03, 0.014, DARK_WOOD, 0, 0.02, s * (D / 2 - 0.007)));
    g.add(boxMesh(0.014, 0.03, D, DARK_WOOD, s * (W / 2 - 0.007), 0.02, 0));
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.007, 6, 12, Math.PI), BRASS);
    handle.position.set(s * (W / 2 + 0.01), 0.03, 0);
    handle.rotation.y = Math.PI / 2;
    g.add(handle);
  });
  const china = mat('#f2ead8', { roughness: 0.4 });
  const blue = mat('#3a5a92', { roughness: 0.45 });
  // the teapot: a foot, a belly, a shoulder and a collar, a blue band round the belly
  const pot = new THREE.Group();
  pot.add(spun([[0.03, 0], [0.045, 0.006], [0.04, 0.012], [0.07, 0.03], [0.085, 0.07], [0.082, 0.1], [0.065, 0.125], [0.04, 0.138], [0.036, 0.15], [0.042, 0.156]], china, 18));
  pot.add(new THREE.Mesh(new THREE.TorusGeometry(0.084, 0.0035, 5, 24), blue).rotateX(Math.PI / 2).translateZ(-0.085));
  pot.add(spun([[0, 0], [0.038, 0], [0.028, 0.012], [0.012, 0.02], [0, 0.02]], china, 14).translateY(0.156));
  pot.add(sphereMesh(0.009, blue, 0, 0.184, 0, 10));
  pot.add(taperedTube([v3(0.075, 0.065, 0), v3(0.11, 0.085, 0), v3(0.13, 0.13, 0), v3(0.138, 0.165, 0)], 0.02, 0.009, china, 8, 10));
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.009, 7, 16, Math.PI), china);
  strap.position.set(-0.088, 0.085, 0);
  strap.rotation.z = Math.PI / 2;
  pot.add(strap);
  pot.position.set(-0.12, 0.016, -0.02);
  pot.rotation.y = 0.25;
  g.add(pot);
  // two cups on saucers, handles outward, a blue line round each
  [[0.08, 0.09, 0.4], [0.13, -0.08, -1.2]].forEach(([x, z, ry]) => {
    const cup = new THREE.Group();
    cup.add(spun([[0, 0], [0.038, 0], [0.05, 0.008], [0.048, 0.012], [0.03, 0.01], [0, 0.009]], china, 16));
    cup.add(spun([[0, 0.012], [0.022, 0.012], [0.028, 0.02], [0.036, 0.05], [0.038, 0.058], [0.033, 0.058], [0.03, 0.052], [0.022, 0.018], [0, 0.016]], china, 14));
    cup.add(cylMesh(0.031, 0.031, 0.004, mat('#6a3a1a', { roughness: 0.3 }), 0, 0.05, 0, 14));
    cup.add(new THREE.Mesh(new THREE.TorusGeometry(0.037, 0.0025, 4, 18), blue).rotateX(Math.PI / 2).translateZ(-0.052));
    const ear = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.004, 5, 10, Math.PI), china);
    ear.position.set(0.04, 0.036, 0);
    ear.rotation.z = Math.PI / 2;
    cup.add(ear);
    cup.position.set(x, 0.016, z);
    cup.rotation.y = ry;
    g.add(cup);
  });
  // a plate with a slice of cake: two layers of sponge and jam between
  const plate = spun([[0, 0], [0.05, 0], [0.064, 0.008], [0.062, 0.011], [0.045, 0.009], [0, 0.008]], china, 18);
  plate.position.set(0.01, 0.016, 0.1);
  g.add(plate);
  const sponge = mat('#dcb470', { roughness: 0.95 });
  const slice = new THREE.Group();
  slice.add(wedge(0.052, 0.016, 0.8, sponge, 0.003));
  slice.add(wedge(0.05, 0.006, 0.8, mat('#8a2030', { roughness: 0.6 }), 0.001).translateY(0.016));
  slice.add(wedge(0.052, 0.016, 0.8, sponge, 0.003).translateY(0.022));
  slice.position.set(-0.01, 0.027, 0.12);
  slice.rotation.y = 1.9;
  g.add(slice);
  shadowed(g);
  return mergeByMaterial(g);
};

/**
 * A wheel of cheese with a wedge cut from it: a dark rind on the wheel, the pale paste showing
 * on the two cut faces, and the wedge itself lying beside, cut side up.
 */
export const cheeseWheel = (r = 0.14, h = 0.1, rind = '#d8a84a', paste = '#f0dc8a'): THREE.Group => {
  const g = new THREE.Group();
  const rindMat = mat(rind, { roughness: 0.85 });
  const pasteMat = mat(paste, { roughness: 0.9 });
  const cut = Math.PI * 0.38;
  const a0 = -Math.PI / 2 + cut / 2;
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(Math.cos(a0) * r, Math.sin(a0) * r);
  s.absarc(0, 0, r, a0, a0 + Math.PI * 2 - cut, false);
  s.closePath();
  const bevel = Math.min(0.012, h * 0.12);
  const geo = new THREE.ExtrudeGeometry(s, { depth: h - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 24 });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, bevel, 0);
  const wheel = new THREE.Mesh(geo, rindMat);
  wheel.castShadow = true;
  wheel.receiveShadow = true;
  g.add(wheel);
  // the paste on each cut face, set a hair proud so the rind shows as a dark edge round it
  [a0, a0 + Math.PI * 2 - cut].forEach((a, i) => {
    const face = boxMesh(r - bevel * 2.2, h - bevel * 2.2, 0.004, pasteMat, 0, 0, 0);
    const mid = (r - bevel * 1.2) / 2;
    const side = i === 0 ? 1 : -1;
    face.position.set(Math.cos(a) * mid + side * Math.sin(a) * 0.0025, h / 2, -Math.sin(a) * mid + side * Math.cos(a) * 0.0025);
    face.rotation.y = a;
    g.add(face);
  });
  // the wedge, lying on one cut face beside the gap, the other cut face tilted up and pale
  const piece = new THREE.Group();
  const ws = new THREE.Shape();
  ws.moveTo(0, 0);
  ws.lineTo(r * 0.96, 0);
  ws.absarc(0, 0, r * 0.96, 0, cut, false);
  ws.closePath();
  const wb = bevel * 0.8;
  const wgeo = new THREE.ExtrudeGeometry(ws, { depth: h * 0.96 - wb * 2, bevelEnabled: true, bevelThickness: wb, bevelSize: wb, bevelSegments: 2, curveSegments: 10 });
  wgeo.translate(0, wb, -(h * 0.96) / 2 + wb);
  const wm = new THREE.Mesh(wgeo, rindMat);
  wm.castShadow = true;
  piece.add(wm);
  const up = boxMesh(r * 0.8, 0.004, h * 0.8, pasteMat, 0, 0, 0);
  up.position.set(Math.cos(cut) * r * 0.47 - Math.sin(cut) * (wb + 0.002), Math.sin(cut) * r * 0.47 + Math.cos(cut) * (wb + 0.002), 0);
  up.rotation.z = cut;
  piece.add(up);
  piece.position.set(r * 0.3, 0, r + 0.08);
  piece.rotation.y = -0.4;
  g.add(piece);
  shadowed(g);
  return mergeByMaterial(g);
};

/**
 * A ham hanging by its shank from a string loop at the origin: a tapered joint, dark cured
 * skin, the pale cut face at the bottom with the bone showing, string wound round the shank.
 */
export const hamJoint = (len = 0.32): THREE.Group => {
  const g = new THREE.Group();
  const skin = mat('#8a4a34', { roughness: 0.85 });
  const fat = mat('#e8cfa8', { roughness: 0.9 });
  const meat = mat('#c9786a', { roughness: 0.85 });
  const bone = mat('#efe6cf', { roughness: 0.7 });
  const string = mat('#d8ccb0', { roughness: 1 });
  const drop = 0.07;
  const ham = spun([[0, 0], [0.3, 0], [0.34, 0.08], [0.345, 0.3], [0.3, 0.52], [0.19, 0.72], [0.11, 0.86], [0.09, 0.95], [0.085, 1.0], [0, 1.0]].map(([r, y]) => [r * len, y * len] as [number, number]), skin, 16);
  ham.scale.x = 0.8;
  ham.position.y = -len - drop;
  g.add(ham);
  // the cut end: a ring of fat, the meat inside it, the bone in the middle
  const rim = cylMesh(len * 0.3, len * 0.3, 0.008, fat, 0, -len - drop + 0.001, 0, 16);
  rim.scale.x = 0.8;
  g.add(rim);
  const face = cylMesh(len * 0.24, len * 0.24, 0.01, meat, 0, -len - drop + 0.001, 0, 16);
  face.scale.x = 0.8;
  g.add(face);
  g.add(cylMesh(len * 0.04, len * 0.045, 0.014, bone, 0, -len - drop, 0, 10));
  g.add(cylMesh(len * 0.05, len * 0.06, len * 0.08, bone, 0, -drop - len * 0.02, 0, 10));
  // the string: a loop at the hook, a drop to the shank, two turns round it
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0035, 5, 14), string);
  loop.position.y = -0.012;
  g.add(loop);
  g.add(cylMesh(0.0035, 0.0035, drop - 0.02, string, 0, -drop / 2 - 0.012, 0, 5));
  [0.93, 0.88].forEach((t) => {
    const turn = new THREE.Mesh(new THREE.TorusGeometry(len * 0.092, 0.0035, 5, 16), string);
    turn.rotation.x = Math.PI / 2;
    turn.position.y = -drop - len + t * len;
    turn.scale.x = 0.8;
    g.add(turn);
  });
  shadowed(g);
  return mergeByMaterial(g);
};

/** A string of linked sausages hung from the origin as a loop, a twist between every two. */
export const sausageString = (n = 6): THREE.Group => {
  const g = new THREE.Group();
  const skin = mat('#a04a36', { roughness: 0.75 });
  const twist = mat('#6a2a1e', { roughness: 0.9 });
  const string = mat('#d8ccb0', { roughness: 1 });
  const seg = 0.078;
  const a = 0.028 + n * 0.0015;
  const b = Math.max(0.07, (n * seg - 1.3 * a) / 4);
  const ellipse = new THREE.EllipseCurve(0, -b, a, b, Math.PI / 2, Math.PI / 2 + Math.PI * 2, false, 0);
  const pts = ellipse.getSpacedPoints(n);
  for (let i = 0; i < n; i++) {
    const p0 = pts[i], p1 = pts[i + 1];
    const dx = p1.x - p0.x, dy = p1.y - p0.y;
    const L = Math.hypot(dx, dy);
    const s = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, L - 0.03, 3, 10), skin);
    s.position.set((p0.x + p1.x) / 2, (p0.y + p1.y) / 2, Math.sin(i * 2.1) * 0.006);
    s.rotation.z = Math.atan2(dy, dx) - Math.PI / 2;
    s.rotation.x = Math.cos(i * 1.7) * 0.15;
    g.add(s);
    if (i > 0) {
      const t = cylMesh(0.008, 0.008, 0.022, twist, p0.x, p0.y, Math.sin(i * 2.1) * 0.003, 6);
      t.rotation.z = Math.atan2(dy, dx) - Math.PI / 2;
      g.add(t);
    }
  }
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.003, 5, 12), string);
  loop.position.y = -0.01;
  g.add(loop);
  shadowed(g);
  return mergeByMaterial(g);
};

/** A pie in a dish: a crimped rim of pastry bumps, a golden domed crust with a slit and a pastry leaf. */
export const pie = (r = 0.1): THREE.Group => {
  const g = new THREE.Group();
  const dish = mat('#9a5a3a', { roughness: 0.6 });
  const crust = mat('#c98c3c', { roughness: 0.85 });
  const edge = mat('#a86a2a', { roughness: 0.9 });
  const h = r * 0.5;
  g.add(spun([[0, 0], [r * 0.7, 0], [r * 0.78, 0.004], [r * 0.98, h * 0.9], [r * 1.12, h], [r * 1.12, h + 0.006], [r * 0.9, h + 0.004], [r * 0.9, h - 0.004]], dish, 20));
  // the crust: a low dome that overhangs the dish a little, darker at the brim
  const dome = new THREE.Mesh(new THREE.SphereGeometry(r * 1.0, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), crust);
  dome.scale.set(1, h * 0.75 / r, 1);
  dome.position.y = h - 0.004;
  g.add(dome);
  const brim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.98, 0.009, 6, 24), edge);
  brim.rotation.x = Math.PI / 2;
  brim.position.y = h + 0.002;
  g.add(brim);
  const bumps = 18;
  for (let i = 0; i < bumps; i++) {
    const a = (i / bumps) * Math.PI * 2;
    g.add(sphereMesh(0.011, crust, Math.cos(a) * r * 0.99, h + 0.006, Math.sin(a) * r * 0.99, 7));
  }
  // the steam slit and a pastry leaf laid over the top
  g.add(boxMesh(0.03, 0.004, 0.006, mat('#3a2010', { roughness: 1 }), r * 0.25, h - 0.004 + h * 0.75 * 0.97, 0));
  const leaf = sphereMesh(0.03, edge, -r * 0.22, h - 0.004 + h * 0.75 * 0.98, 0.01, 10);
  leaf.scale.set(1, 0.18, 0.5);
  leaf.rotation.y = 0.6;
  g.add(leaf);
  g.add(boxMesh(0.05, 0.003, 0.003, mat('#8a5020', { roughness: 1 }), -r * 0.22, h - 0.004 + h * 0.75 * 0.98 + 0.005, 0.01).rotateY(0.6));
  shadowed(g);
  return mergeByMaterial(g);
};

let crustTex: THREE.CanvasTexture | null = null;
/** The colour of a baked loaf: dark on top, fading to a floury pale at the sides and the base. */
const crustGradient = (): THREE.CanvasTexture => {
  if (crustTex) return crustTex;
  crustTex = canvasTexture(64, 64, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#e6c48c');
    grad.addColorStop(0.45, '#c9923e');
    grad.addColorStop(0.8, '#9a5a24');
    grad.addColorStop(1, '#7e4418');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 300; i++) {
      ctx.fillStyle = `rgba(255,240,210,${0.05 + rnd() * 0.12})`;
      ctx.fillRect(rnd() * w, rnd() * h * 0.6, 1, 1);
    }
  }, 1);
  crustTex.wrapS = crustTex.wrapT = THREE.ClampToEdgeWrapping;
  return crustTex;
};

/** A cob loaf: a dark crust fading pale down its sides, a scored cross opened to the crumb. */
export const loaf = (len = 0.3): THREE.Group => {
  const g = new THREE.Group();
  const crust = mat('#ffffff', { map: crustGradient(), roughness: 1 });
  const crumb = mat('#f0dcb0', { roughness: 1 });
  const R = len * 0.4, sy = 0.74, sz = 0.78;
  const body = new THREE.Mesh(new THREE.SphereGeometry(R, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), crust);
  body.scale.set(1.25, sy, sz);
  body.position.y = R * sy * 0.25;
  g.add(body);
  const base = cylMesh(R * 1.2, R * 1.2, 0.01, crust, 0, 0.005, 0, 20);
  base.scale.z = sz;
  g.add(base);
  // the scores: two pale lines of crumb let into the crust, following the dome
  const arc = (along: 'x' | 'z') => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 6; i++) {
      const t = -0.62 + (i / 6) * 1.24;
      const y = R * sy * 0.25 + R * sy * Math.sqrt(Math.max(0.05, 1 - t * t)) - 0.003;
      pts.push(along === 'x' ? v3(t * R * 1.25, y, 0) : v3(0, y, t * R * sz));
    }
    return pts;
  };
  g.add(taperedTube(arc('x'), 0.007, 0.007, crumb, 8, 6));
  g.add(taperedTube(arc('z'), 0.007, 0.007, crumb, 8, 6));
  shadowed(g);
  return mergeByMaterial(g);
};

let weaveTex: THREE.CanvasTexture | null = null;
/** Painted wickerwork: horizontal weavers in two tones passing in front of and behind dark stakes. */
const wicker = (): THREE.CanvasTexture => {
  if (weaveTex) return weaveTex;
  weaveTex = canvasTexture(128, 64, (ctx, w, h) => {
    ctx.fillStyle = '#7a5a30';
    ctx.fillRect(0, 0, w, h);
    const rows = 8, cols = 24, rh = h / rows, cw = w / cols;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const over = (r + c) % 2 === 0;
      ctx.fillStyle = over ? (r % 2 ? '#c49a58' : '#b88c4c') : '#8f6a36';
      ctx.beginPath();
      ctx.roundRect(c * cw + 0.5, r * rh + 1, cw - 1, rh - 2, 2);
      ctx.fill();
      if (over) {
        ctx.fillStyle = 'rgba(255,230,180,0.25)';
        ctx.fillRect(c * cw + 1, r * rh + 1.5, cw - 2, 1.5);
      }
    }
    for (let c = 0; c <= cols; c++) {
      ctx.fillStyle = 'rgba(60,35,10,0.35)';
      ctx.fillRect(c * cw - 0.5, 0, 1, h);
    }
  }, 1);
  return weaveTex;
};

/** A woven basket with a handle arched over it, holding apples or nothing. */
export const basket = (r = 0.18, h = 0.12, filled: 'apples' | 'empty' = 'apples'): THREE.Group => {
  const g = new THREE.Group();
  const weave = mat('#ffffff', { map: wicker(), roughness: 1, side: THREE.DoubleSide });
  const cane = mat('#b88c4c', { roughness: 1 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.82, h, 20, 1, true), weave);
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  g.add(cylMesh(r * 0.82, r * 0.82, 0.008, mat('#6a4a26', { roughness: 1 }), 0, 0.004, 0, 20));
  [h, 0.012].forEach((y, i) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(i ? r * 0.83 : r, 0.011, 6, 24), cane);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    g.add(ring);
  });
  const handle = new THREE.Mesh(new THREE.TorusGeometry(r * 0.98, 0.011, 6, 20, Math.PI), cane);
  handle.position.y = h;
  g.add(handle);
  if (filled === 'apples') {
    const red = mat('#b8382e', { roughness: 0.55 }), green = mat('#9ab83a', { roughness: 0.55 });
    const stalk = mat('#4a3018', { roughness: 1 });
    [[0, 0.02, 0], [0.45, 0.3, 1], [-0.42, 0.35, 0], [0.12, -0.5, 1], [-0.3, -0.3, 0], [0.42, -0.2, 1], [-0.05, 0.1, 1]].forEach(([x, z, k], i) => {
      const ar = 0.036 + (i % 3) * 0.003;
      const y = h - 0.03 + (i === 6 ? 0.05 : 0);
      const a = sphereMesh(ar, k ? green : red, x * r, y, z * r, 12);
      a.scale.y = 0.9;
      g.add(a);
      g.add(cylMesh(0.002, 0.003, 0.012, stalk, x * r, y + ar * 0.9, z * r, 5));
    });
  }
  shadowed(g);
  return mergeByMaterial(g);
};

/** A glass decanter of something red, with a round stopper. Glass over a darker inner body. */
export const decanter = (h = 0.24): THREE.Group => {
  const g = new THREE.Group();
  const glass = new THREE.MeshStandardMaterial({ color: '#e8f0e4', roughness: 0.1, metalness: 0, transparent: true, opacity: 0.22, depthWrite: false });
  const wine = mat('#8a1424', { roughness: 0.3 });
  const k = h / 0.24;
  const outline: [number, number][] = [[0, 0], [0.05, 0], [0.062, 0.015], [0.066, 0.06], [0.058, 0.1], [0.036, 0.13], [0.02, 0.16], [0.018, 0.2], [0.024, 0.22], [0.026, 0.235], [0.018, 0.24]];
  g.add(spun(outline.map(([r, y]) => [r * k, y * k]), glass, 20));
  g.add(spun([[0, 0], [0.047, 0], [0.059, 0.015], [0.062, 0.06], [0.054, 0.1], [0.034, 0.128], [0.02, 0.15], [0, 0.15]].map(([r, y]) => [r * k, y * k]), wine, 20));
  g.add(cylMesh(0.014 * k, 0.012 * k, 0.03 * k, glass, 0, 0.245 * k, 0, 10));
  g.add(sphereMesh(0.024 * k, glass, 0, 0.278 * k, 0, 14));
  shadowed(g);
  return mergeByMaterial(g);
};

/** A pipe rack: three long clay pipes leaning against the rail, bowls down, and a tobacco jar with a lid. */
export const pipeStand = (): THREE.Group => {
  const g = new THREE.Group();
  g.add(boxMesh(0.26, 0.03, 0.09, DARK_WOOD, 0, 0.015, 0));
  [-0.11, 0.11].forEach((x) => g.add(boxMesh(0.02, 0.16, 0.02, DARK_WOOD, x, 0.1, -0.03)));
  g.add(boxMesh(0.26, 0.022, 0.018, DARK_WOOD, 0, 0.17, -0.03));
  const hole = mat('#1c1109', { roughness: 1 });
  [-0.07, 0, 0.07].forEach((x, i) => {
    g.add(cylMesh(0.02, 0.02, 0.004, hole, x, 0.031, 0.015, 10));
    const p = pipe();
    orient(p, v3(0.2 + (i - 1) * 0.06, -0.92, 0.18), v3(0, 0, 1));
    p.position.set(x - 0.028 - (i - 1) * 0.008, 0.163, -0.008);
    g.add(p);
  });
  const jar = new THREE.Group();
  const glaze = mat('#4a5a6a', { roughness: 0.45 });
  jar.add(spun([[0.03, 0], [0.036, 0.004], [0.04, 0.05], [0.035, 0.07], [0.026, 0.075]], glaze, 14));
  jar.add(spun([[0, 0.075], [0.03, 0.075], [0.03, 0.082], [0.012, 0.086], [0.008, 0.098], [0, 0.1]], glaze, 12));
  jar.add(boxMesh(0.03, 0.02, 0.003, mat('#efe6cf', { roughness: 0.9 }), 0, 0.04, 0.038));
  jar.position.set(0.19, 0, 0.0);
  g.add(jar);
  shadowed(g);
  return mergeByMaterial(g);
};

/** A copper kettle: a swan-neck spout, a lid with a black knob, an iron bail handle, soot about the base. */
export const kettle = (): THREE.Group => {
  const g = new THREE.Group();
  const copper = mat('#b5713a', { roughness: 0.45, metalness: 0.3 });
  const soot = mat('#2a2420', { roughness: 1 });
  g.add(spun([[0.06, 0], [0.085, 0.012], [0.095, 0.03]], soot, 18));
  g.add(spun([[0.095, 0.03], [0.1, 0.07], [0.09, 0.11], [0.06, 0.14], [0.05, 0.15], [0.052, 0.158]], copper, 18));
  g.add(spun([[0, 0.158], [0.05, 0.158], [0.036, 0.168], [0.012, 0.174], [0, 0.174]], copper, 14));
  g.add(sphereMesh(0.012, soot, 0, 0.182, 0, 10));
  g.add(taperedTube([v3(0.08, 0.065, 0), v3(0.13, 0.085, 0), v3(0.16, 0.14, 0), v3(0.165, 0.185, 0)], 0.022, 0.009, copper, 8, 10));
  // the bail: two ears on the shoulder, the hoop over the top with a turned wooden grip
  [-1, 1].forEach((s) => g.add(cylMesh(0.008, 0.01, 0.02, IRON, s * 0.07, 0.135, 0, 8).rotateZ(s * 0.6)));
  const bail = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.006, 6, 18, Math.PI), IRON);
  bail.position.y = 0.14;
  g.add(bail);
  g.add(cylMesh(0.011, 0.011, 0.05, DARK_WOOD, 0, 0.225, 0, 10).rotateZ(Math.PI / 2));
  shadowed(g);
  return mergeByMaterial(g);
};

let clockTex: THREE.CanvasTexture | null = null;
/** A painted clock face: a chapter ring with the hours, a minute track, two hands stopped at ten past eleven. */
const clockDial = (): THREE.CanvasTexture => {
  if (clockTex) return clockTex;
  clockTex = canvasTexture(256, 256, (ctx, w, h) => {
    const c = w / 2;
    ctx.fillStyle = '#efe4c8';
    ctx.beginPath(); ctx.arc(c, c, c, 0, Math.PI * 2); ctx.fill();
    const grad = ctx.createRadialGradient(c, c, c * 0.5, c, c, c);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(90,60,20,0.25)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#3a2a1a';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(c, c, c - 8, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(c, c, c - 46, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const r0 = i % 5 ? c - 14 : c - 20;
      ctx.lineWidth = i % 5 ? 1 : 2.5;
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0);
      ctx.lineTo(c + Math.cos(a) * (c - 9), c + Math.sin(a) * (c - 9));
      ctx.stroke();
    }
    const numerals = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    ctx.fillStyle = '#2a1a10';
    ctx.font = 'bold 22px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    numerals.forEach((n, i) => {
      const a = -Math.PI / 2 + (i / 12) * Math.PI * 2;
      ctx.fillText(n, c + Math.cos(a) * (c - 33), c + Math.sin(a) * (c - 33) + 1);
    });
    ctx.font = 'italic 11px Georgia, serif';
    ctx.fillText('Hobbiton', c, c + 36);
    const hand = (a: number, len: number, wide: number) => {
      ctx.save();
      ctx.translate(c, c);
      ctx.rotate(a);
      ctx.fillStyle = '#1a1410';
      ctx.beginPath();
      ctx.moveTo(-wide, 10);
      ctx.lineTo(-wide * 0.5, -len * 0.55);
      ctx.lineTo(0, -len);
      ctx.lineTo(wide * 0.5, -len * 0.55);
      ctx.lineTo(wide, 10);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };
    hand((11 / 12) * Math.PI * 2 + (10 / 60) * (Math.PI / 6), c - 60, 5);
    hand((10 / 60) * Math.PI * 2, c - 28, 3.5);
    ctx.fillStyle = '#c9a03a';
    ctx.beginPath(); ctx.arc(c, c, 5, 0, Math.PI * 2); ctx.fill();
  }, 1);
  return clockTex;
};

/**
 * A long-case clock: a plinth, a trunk with a glazed door and the pendulum swinging behind it,
 * a hood with turned columns, a cornice and a finial, a brass-bezelled painted dial. Faces +z.
 * The pendulum is named, so a room can swing it.
 */
export const longcaseClock = (): THREE.Group => {
  const g = new THREE.Group();
  const wood = M.darkOak();
  const trim = DARK_WOOD;
  const W = 0.4, D = 0.26;
  g.add(boxMesh(W + 0.1, 0.18, D + 0.08, trim, 0, 0.09, 0));
  g.add(boxMesh(W + 0.14, 0.03, D + 0.12, trim, 0, 0.195, 0));
  const f = D / 2;
  // the trunk is hollow behind its door: the body stops short of the front, and the door is a
  // frame round a window, with the pendulum hanging in the dark behind the glass
  g.add(boxMesh(W, 1.1, D - 0.05, wood, 0, 0.2 + 0.55, -0.025));
  const win = { w: W - 0.18, h: 0.62, y: 0.72 };
  [-1, 1].forEach((s) => g.add(boxMesh((W - win.w) / 2, 1.1, 0.05, wood, s * (W / 2 - (W - win.w) / 4), 0.75, f - 0.025)));
  g.add(boxMesh(win.w, 1.3 - (win.y + win.h / 2), 0.05, wood, 0, (1.3 + win.y + win.h / 2) / 2, f - 0.025));
  g.add(boxMesh(win.w, win.y - win.h / 2 - 0.2, 0.05, wood, 0, (0.2 + win.y - win.h / 2) / 2, f - 0.025));
  g.add(boxMesh(win.w + 0.04, win.h + 0.04, 0.012, trim, 0, win.y, f + 0.004));
  const back = new THREE.Mesh(new THREE.PlaneGeometry(win.w, win.h), mat('#30200e', { roughness: 1 }));
  back.position.set(0, win.y, f - 0.048);
  g.add(back);
  const rod = cylMesh(0.004, 0.004, 0.5, BRASS, 0, 0.78, f - 0.028, 6);
  rod.name = 'pendulumRod';
  const bob = cylMesh(0.06, 0.06, 0.012, BRASS, 0, 0.54, f - 0.028, 20).rotateX(Math.PI / 2);
  bob.name = 'pendulumBob';
  const pendulum = new THREE.Group();
  pendulum.add(rod, bob);
  pendulum.name = 'pendulum';
  g.add(pendulum);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(win.w, win.h), new THREE.MeshStandardMaterial({ color: '#cfd8d4', roughness: 0.1, transparent: true, opacity: 0.12, depthWrite: false }));
  glass.position.set(0, win.y, f + 0.002);
  glass.name = 'glass';
  g.add(glass);
  g.add(brassKnob(win.w / 2 + 0.03, win.y, f + 0.004, 0.01));
  // the hood: wider than the trunk, a turned column at each front corner, a stepped cornice and a finial
  const hy = 1.3, hh = 0.52;
  g.add(boxMesh(W + 0.08, 0.04, D + 0.08, trim, 0, hy + 0.02, 0));
  g.add(boxMesh(W + 0.06, hh, D + 0.06, wood, 0, hy + 0.04 + hh / 2, 0));
  [-1, 1].forEach((s) => {
    const col = spun([[0.022, 0], [0.028, 0.02], [0.02, 0.05], [0.02, hh - 0.12], [0.026, hh - 0.09], [0.022, hh - 0.06], [0.03, hh - 0.04]], trim, 10);
    col.position.set(s * (W / 2 + 0.005), hy + 0.04, f + 0.035);
    g.add(col);
  });
  g.add(boxMesh(W + 0.14, 0.035, D + 0.14, trim, 0, hy + 0.04 + hh + 0.017, 0));
  g.add(boxMesh(W + 0.2, 0.05, D + 0.2, wood, 0, hy + 0.04 + hh + 0.06, 0));
  g.add(boxMesh(W + 0.1, 0.03, D + 0.1, trim, 0, hy + 0.04 + hh + 0.1, 0));
  g.add(spun([[0.02, 0], [0.025, 0.02], [0.012, 0.04], [0.016, 0.06], [0, 0.08]], BRASS, 10).translateY(hy + 0.04 + hh + 0.115));
  // the dial in its brass bezel, under a glass, in a square of dark wood
  const dy = hy + 0.04 + hh / 2;
  g.add(boxMesh(W - 0.02, hh - 0.08, 0.012, trim, 0, dy, D / 2 + 0.03 + 0.004));
  const dial = new THREE.Mesh(new THREE.CircleGeometry(0.15, 32), mat('#ffffff', { map: clockDial(), roughness: 0.6 }));
  dial.position.set(0, dy, D / 2 + 0.03 + 0.012);
  g.add(dial);
  const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.009, 6, 36), BRASS);
  bezel.position.set(0, dy, D / 2 + 0.03 + 0.014);
  g.add(bezel);
  shadowed(g);
  return mergeByMaterial(g);
};

/** A stack of plates with coloured rims, each a little off the one below, and a bowl on top. The bottom plate is on y = 0. */
export const plateStack = (n = 6, rim = '#2f5aa0'): THREE.Group => {
  const g = new THREE.Group();
  const china = mat('#f2ead8', { roughness: 0.5 });
  const band = mat(rim, { roughness: 0.5 });
  const other = mat('#8a2a22', { roughness: 0.5 });
  let y = 0;
  for (let i = 0; i < n; i++) {
    const r = i % 3 === 2 ? 0.095 : 0.11;
    const x = Math.sin(i * 2.3) * 0.006, z = Math.cos(i * 1.7) * 0.006;
    const p = spun([[0, 0], [0.055, 0], [0.065, 0.006], [r - 0.012, 0.009], [r, 0.015], [r, 0.018], [r - 0.012, 0.017], [0.06, 0.011], [0, 0.01]], china, 22);
    p.position.set(x, y, z);
    p.rotation.y = i * 0.7;
    g.add(p);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r - 0.002, 0.0035, 5, 28), i % 3 === 2 ? other : band);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x, y + 0.018, z);
    g.add(ring);
    y += 0.018;
  }
  const bowl = spun([[0, 0], [0.045, 0], [0.05, 0.006], [0.078, 0.05], [0.082, 0.058], [0.072, 0.054], [0.046, 0.01], [0, 0.008]], china, 20);
  bowl.position.y = y;
  g.add(bowl);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.079, 0.0035, 5, 28), band);
  lip.rotation.x = Math.PI / 2;
  lip.position.y = y + 0.058;
  g.add(lip);
  shadowed(g);
  return mergeByMaterial(g);
};
