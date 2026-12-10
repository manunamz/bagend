import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

import { BRASS, DARK_WOOD, boxMesh, cylMesh, mat, mergeByMaterial, shadowed } from '../build';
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
