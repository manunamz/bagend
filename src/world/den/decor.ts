import * as THREE from 'three';

import { BRASS, DARK_WOOD, IRON, OAK, boxMesh, candle, cylMesh, mat, mergeByMaterial, shadowed, sphereMesh } from '../build';
import { M } from '../materials';
import { dialFace, painting, plateFace, portrait } from '../textures';
import { turned } from './furniture';

// The things on the walls of Bag End and the small props that make a room lived in: framed
// pictures and portraits, plates hung up, a looking-glass, sconces, herbs and onions on strings
// in the kitchen, copper pans, the dwarves' hoods on their pegs, the carved post in the hall.
// Everything faces +z and hangs from its origin unless it says otherwise.

const canvasMat = (tex: THREE.CanvasTexture): THREE.MeshStandardMaterial => mat('#ffffff', { map: tex, roughness: 0.9 });

/**
 * A small painting in a moulded wooden frame, its back against the wall at z=0: an outer step,
 * a raised inner step with a gilt slip against the canvas, the way a parlour frame is cut.
 */
export const framedPicture = (w: number, h: number, kind: 'hill' | 'water' | 'tree' | 'lane', frame: THREE.Material = DARK_WOOD): THREE.Group => {
  const g = new THREE.Group();
  // four bars round the picture, each of the given width and depth, standing off the wall by z0
  const ring = (inW: number, inH: number, t: number, d: number, z0: number, m: THREE.Material) => {
    g.add(boxMesh(inW + t * 2, t, d, m, 0, inH / 2 + t / 2, z0 + d / 2), boxMesh(inW + t * 2, t, d, m, 0, -inH / 2 - t / 2, z0 + d / 2));
    g.add(boxMesh(t, inH, d, m, -inW / 2 - t / 2, 0, z0 + d / 2), boxMesh(t, inH, d, m, inW / 2 + t / 2, 0, z0 + d / 2));
  };
  ring(w + 0.024, h + 0.024, 0.024, 0.026, 0, frame);
  ring(w + 0.008, h + 0.008, 0.012, 0.04, 0, frame);
  ring(w, h, 0.005, 0.034, 0.006, BRASS);
  const canvas = new THREE.Mesh(new THREE.PlaneGeometry(w, h), canvasMat(painting(kind)));
  canvas.position.z = 0.018;
  g.add(canvas);
  g.add(hangingCord(w + 0.048, h + 0.048));
  return mergeByMaterial(g);
};

/**
 * The cord a picture hangs by: from the frame's top corners up to a nail in the wall above it,
 * so a frame sits flat on the wall instead of floating in front of it. In the frame's own plane.
 */
export const hangingCord = (w: number, h: number, rise = 0.07): THREE.Group => {
  const g = new THREE.Group();
  const cord = mat('#5a4a36', { roughness: 1 });
  const top = h / 2 - 0.01, nailY = h / 2 + rise;
  for (const side of [-1, 1]) {
    const x0 = side * (w / 2 - 0.015), len = Math.hypot(x0, nailY - top);
    const c = cylMesh(0.0025, 0.0025, len, cord, x0 / 2, (top + nailY) / 2, 0.004, 4);
    c.rotation.z = Math.atan2(x0, nailY - top);
    g.add(c);
  }
  g.add(cylMesh(0.006, 0.006, 0.012, IRON, 0, nailY, 0.004, 6).rotateX(Math.PI / 2));
  g.add(sphereMesh(0.007, IRON, 0, nailY, 0.01, 6));
  return g;
};

/** A portrait in an oval brass frame: a painted hobbit bust. */
export const ovalPortrait = (skin: string, coat: string, hair: string): THREE.Group => {
  const g = new THREE.Group();
  const f = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 8, 40), BRASS);
  f.scale.y = 1.3;
  f.position.z = 0.02;
  g.add(f);
  const p = new THREE.Mesh(new THREE.CircleGeometry(0.168, 40), canvasMat(portrait(skin, coat, hair)));
  p.scale.y = 1.3;
  p.position.z = 0.015;
  g.add(p);
  return g;
};

/** A plate hung on the wall, face out. */
export const wallPlate = (r: number, rim = '#2f5aa0'): THREE.Group => {
  const g = new THREE.Group();
  const face = new THREE.Mesh(new THREE.CircleGeometry(r, 32), mat('#ffffff', { map: plateFace(rim), roughness: 0.45 }));
  face.position.z = 0.012;
  g.add(face);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(r - 0.004, 0.008, 6, 32), mat('#f2ead8', { roughness: 0.45 }));
  lip.position.z = 0.012;
  g.add(lip);
  return g;
};

/** A round looking-glass in a brass frame. */
export const wallMirror = (r: number): THREE.Group => {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.03, 8, 40), BRASS));
  const glass = new THREE.Mesh(new THREE.CircleGeometry(r - 0.01, 40), new THREE.MeshStandardMaterial({ color: '#aeb8c4', roughness: 0.12, metalness: 0.5 }));
  glass.position.z = 0.005;
  g.add(glass);
  return g;
};

/** A brass wall sconce: a backplate, a drip pan on an arm and a candle. The flame is named 'flame'. */
export const sconce = (): THREE.Group => {
  const g = new THREE.Group();
  const plate = new THREE.Mesh(new THREE.CircleGeometry(0.075, 20), BRASS);
  plate.scale.y = 1.6;
  plate.position.z = 0.004;
  g.add(plate);
  g.add(cylMesh(0.008, 0.008, 0.09, BRASS, 0, -0.08, 0.05, 6).rotateX(Math.PI / 2));
  g.add(cylMesh(0.035, 0.028, 0.014, BRASS, 0, -0.07, 0.09, 12));
  const c = candle(0.09);
  c.position.set(0, -0.063, 0.09);
  g.add(c);
  return g;
};

/** A bunch of herbs tied at the stalks and hung head down from its origin. */
export const herbBunch = (leaf = '#6f8a4a'): THREE.Group => {
  const g = new THREE.Group();
  const m = mat(leaf, { roughness: 1 });
  g.add(cylMesh(0.002, 0.002, 0.06, mat('#d8ccb0'), 0, -0.03, 0, 4));
  g.add(cylMesh(0.014, 0.01, 0.02, mat('#d8ccb0', { roughness: 1 }), 0, -0.07, 0, 8));
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + (i % 2) * 0.3;
    const spread = 0.03 + (i % 3) * 0.015;
    const l = sphereMesh(0.035, m, Math.cos(a) * spread, -0.16 - (i % 3) * 0.03, Math.sin(a) * spread, 6);
    l.scale.set(0.5, 1.4, 0.25);
    l.rotation.set(0, -a, Math.cos(a) * 0.5);
    g.add(l);
  }
  return mergeByMaterial(g);
};

/** A string of onions: papery bulbs with their roots, plaited one under another, hung from its origin. */
export const onionString = (n = 5): THREE.Group => {
  const g = new THREE.Group();
  const skin = mat('#d6a86a', { roughness: 0.95 });
  const top = mat('#a8803e', { roughness: 1 });
  g.add(cylMesh(0.004, 0.004, 0.07 * n + 0.06, mat('#d8ccb0'), 0, -(0.07 * n + 0.06) / 2, 0, 4));
  for (let i = 0; i < n; i++) {
    const y = -0.09 - i * 0.075, dx = (i % 2 ? 1 : -1) * 0.018;
    const b = sphereMesh(0.038, skin, dx, y, 0, 10);
    b.scale.set(1, 0.85, 1);
    g.add(b);
    g.add(cylMesh(0.004, 0.012, 0.03, top, dx, y + 0.04, 0, 6));
    g.add(cylMesh(0.008, 0.002, 0.02, mat('#c9b48a'), dx, y - 0.042, 0, 5));
  }
  return mergeByMaterial(g);
};

/** A flat copper pan with a riveted handle, hung from the hole in the handle's end at the origin. */
export const copperPan = (r = 0.1): THREE.Group => {
  const g = new THREE.Group();
  const copper = mat('#b87333', { roughness: 0.45, metalness: 0.5 });
  const pan = turned([[0.01, 0], [r * 0.85, 0.006], [r, 0.03], [r + 0.012, 0.036]], copper, 18);
  pan.rotation.x = Math.PI / 2;
  pan.position.set(0, -0.16 - r, 0.0);
  g.add(pan);
  g.add(boxMesh(0.028, 0.17, 0.006, copper, 0, -0.085, 0.004));
  g.add(sphereMesh(0.006, IRON, 0, -0.02, 0.008, 6));
  return g;
};

/**
 * A dwarf's hood hanging limp from a peg by its point: a long cowl of wool, narrow at the top
 * where the point flops over the peg, flaring down to the opening at the bottom where the darker
 * lining shows, soft folds and dents down its length, and the liripipe hanging beside it to a
 * tassel. Matte cloth all through, nothing domed or rimmed. The origin is the peg; the hood hangs
 * below it with its back near z = 0 against the wall and its front toward +z. `length` is the
 * drop from the peg to the opening.
 */
export const hood = (color: string, length = 0.5, seed = 0): THREE.Group => {
  const g = new THREE.Group();
  const cloth = M.cloth(color);
  const lining = M.cloth(shadeHex(color, 0.4));
  // the cowl: rings of a profile that flares from the point to the opening, each ring pinched into
  // folds and dented, flattened a little against the wall, swaying slightly as it hangs
  const profile: [number, number][] = [[0, 0.014], [0.08, 0.022], [0.18, 0.036], [0.3, 0.052], [0.44, 0.07], [0.58, 0.088], [0.72, 0.104], [0.86, 0.118], [1, 0.128]];
  const rows = profile.length, segs = 16;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  profile.forEach(([t, r], i) => {
    const y = -t * length;
    const sway = 0.03 * Math.sin(t * 2.2 + seed);
    for (let k = 0; k <= segs; k++) {
      const a = (k / segs) * Math.PI * 2;
      const fold = 1 + (0.1 + 0.08 * t) * Math.cos(a * 4 + i * 0.5 + seed) + 0.06 * Math.sin(a * 7 - t * 3 + seed * 2);
      const rr = r * fold;
      pos.push(Math.cos(a) * rr + sway, y, Math.sin(a) * rr * 0.55 + r * 0.55 + 0.012);
      uv.push(k / segs, t);
    }
  });
  for (let i = 0; i < rows - 1; i++) for (let k = 0; k < segs; k++) {
    const a = i * (segs + 1) + k, b = a + 1, c = a + segs + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const cowl = new THREE.Mesh(geo, cloth);
  cowl.material = cloth.clone();
  (cowl.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  cowl.castShadow = true;
  g.add(cowl);
  // the opening at the bottom: the lining dark inside, tilted toward the room
  const inside = new THREE.Mesh(new THREE.CircleGeometry(0.11, 18), lining);
  inside.scale.set(1, 0.6, 1);
  inside.position.set(0.0, -length + 0.015, 0.075);
  inside.rotation.x = Math.PI / 2 - 0.5;
  g.add(inside);
  // the point, flopped over the peg to the front
  const flop = cylMesh(0.006, 0.016, 0.1, cloth, 0, 0.02, 0.05, 7);
  flop.rotation.x = 1.25;
  flop.rotation.z = 0.3 * Math.sin(seed + 1);
  g.add(flop);
  // the liripipe hanging beside the cowl from the peg, to a tassel
  const pipe = cylMesh(0.009, 0.014, length + 0.18, cloth, 0.1 + 0.02 * Math.cos(seed), -(length + 0.18) / 2, 0.03, 7);
  pipe.rotation.z = -0.06;
  g.add(pipe);
  const gold = mat('#b8923a', { roughness: 1 });
  const tx = 0.1 + 0.02 * Math.cos(seed) + 0.06 * (length + 0.18) * 0.5;
  g.add(cylMesh(0.01, 0.01, 0.02, gold, tx, -(length + 0.19), 0.03, 6));
  g.add(cylMesh(0.012, 0.024, 0.045, gold, tx, -(length + 0.22), 0.03, 7));
  shadowed(g);
  return g;
};

/** A hex colour made darker (k below 1) or lighter, for linings and shadows of a cloth. */
const shadeHex = (hex: string, k: number): string =>
  '#' + [1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('');

/** The carved post of the entrance hall: turned oak, a ring and a leafed capital, standing on the floor at its origin. */
export const carvedPost = (h = 1.75): THREE.Group => {
  const g = new THREE.Group();
  const oak = M.oak();
  g.add(turned([[0.14, 0], [0.15, 0.03], [0.1, 0.06], [0.11, 0.3], [0.095, 0.5], [0.12, 0.55], [0.095, 0.6], [0.09, h - 0.5], [0.12, h - 0.45], [0.09, h - 0.4], [0.1, h - 0.2], [0.16, h - 0.06], [0.17, h]], oak, 16));
  // a vine wound up the shaft, as the one in the film's hall has, and leaves at the top
  const vine = mat('#5a3a1e', { roughness: 0.9 });
  for (let i = 0; i < 18; i++) {
    const t = i / 18, a = t * Math.PI * 3;
    const b = sphereMesh(0.022, vine, Math.cos(a) * 0.1, 0.65 + t * (h - 1.25), Math.sin(a) * 0.1, 6);
    b.scale.set(1.4, 0.8, 1);
    b.rotation.y = -a;
    g.add(b);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const leaf = sphereMesh(0.05, vine, Math.cos(a) * 0.15, h - 0.15, Math.sin(a) * 0.15, 6);
    leaf.scale.set(1, 0.5, 0.4);
    leaf.rotation.y = -a;
    g.add(leaf);
  }
  shadowed(g);
  return mergeByMaterial(g);
};

/** A round barometer in a dark wood case with a brass bezel and a painted dial. */
export const barometer = (): THREE.Group => {
  const g = new THREE.Group();
  g.add(cylMesh(0.13, 0.13, 0.04, DARK_WOOD, 0, 0, 0.02, 32).rotateX(Math.PI / 2));
  const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.008, 6, 32), BRASS);
  bezel.position.z = 0.042;
  g.add(bezel);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.1, 32), mat('#ffffff', { map: dialFace(), roughness: 0.5 }));
  face.position.z = 0.042;
  g.add(face);
  g.add(boxMesh(0.06, 0.08, 0.03, DARK_WOOD, 0, 0.16, 0.015));
  return g;
};

/** A small travelling chest with iron straps, for the hall. Its origin is on the floor at its centre. */
export const smallChest = (w = 0.6, h = 0.36, d = 0.38): THREE.Group => {
  const g = new THREE.Group();
  g.add(boxMesh(w, h * 0.72, d, DARK_WOOD, 0, h * 0.36, 0));
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(d / 2, d / 2, w, 14, 1, false, 0, Math.PI), DARK_WOOD);
  lid.rotation.z = Math.PI / 2;
  lid.position.y = h * 0.72;
  g.add(lid);
  [-w * 0.32, w * 0.32].forEach((x) => {
    g.add(boxMesh(0.04, h * 0.74, d + 0.012, IRON, x, h * 0.36, 0));
    const strap = new THREE.Mesh(new THREE.TorusGeometry(d / 2 + 0.004, 0.012, 6, 14, Math.PI), IRON);
    strap.rotation.y = Math.PI / 2;
    strap.position.set(x, h * 0.72, 0);
    g.add(strap);
  });
  g.add(boxMesh(0.06, 0.07, 0.015, BRASS, 0, h * 0.62, d / 2 + 0.004));
  shadowed(g);
  return mergeByMaterial(g);
};

/** A curtain hung from a rod and tied back at the waist: gathered at the top, pinched by its band, flaring below. Hangs from its origin. */
export const curtain = (h: number, cloth: THREE.Material, tieSide = 1): THREE.Group => {
  const g = new THREE.Group();
  const prof: [number, number][] = [[0.09, 0], [0.11, -h * 0.08], [0.1, -h * 0.3], [0.055, -h * 0.5], [0.045, -h * 0.56], [0.075, -h * 0.7], [0.12, -h * 0.92], [0.13, -h]];
  const body = turned(prof, cloth, 12);
  body.scale.z = 0.45;
  body.position.x = tieSide * 0.01;
  g.add(body);
  // the heading's folds: a few ridges down the cloth
  for (let i = 0; i < 4; i++) {
    const a = -0.9 + i * 0.6;
    const fold = cylMesh(0.012, 0.012, h * 0.3, cloth, Math.sin(a) * 0.1, -h * 0.15, Math.cos(a) * 0.1 * 0.45 + 0.01, 5);
    g.add(fold);
  }
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 14), mat('#c9a03a', { roughness: 0.6 }));
  band.scale.z = 0.5;
  band.position.set(tieSide * 0.01, -h * 0.54, 0);
  g.add(band);
  return g;
};

/** A curtain rod with turned finials, along x, centred at the origin. */
export const curtainRod = (w: number): THREE.Group => {
  const g = new THREE.Group();
  g.add(cylMesh(0.014, 0.014, w, DARK_WOOD, 0, 0, 0, 8).rotateZ(Math.PI / 2));
  [-1, 1].forEach((s) => {
    g.add(sphereMesh(0.028, DARK_WOOD, s * (w / 2 + 0.02), 0, 0, 8));
    g.add(boxMesh(0.04, 0.05, 0.08, OAK, s * (w / 2 - 0.08), -0.02, -0.04));
  });
  return g;
};

/** A stoneware crock, glazed brown above, bare below. */
export const crock = (h = 0.22, r = 0.08): THREE.Mesh => {
  const m = turned([[r * 0.7, 0], [r, h * 0.2], [r * 1.05, h * 0.65], [r * 0.85, h * 0.9], [r * 0.9, h]], mat('#7a4a2a', { roughness: 0.35 }), 14);
  return m;
};

/** A corked bottle of green glass. */
export const bottle = (h = 0.24): THREE.Group => {
  const g = new THREE.Group();
  g.add(turned([[0.03, 0], [0.04, 0.02], [0.04, h * 0.6], [0.015, h * 0.78], [0.015, h]], new THREE.MeshStandardMaterial({ color: '#4a6a3a', roughness: 0.2, transparent: true, opacity: 0.8 }), 12));
  g.add(cylMesh(0.014, 0.012, 0.025, mat('#c9b48a', { roughness: 1 }), 0, h + 0.008, 0, 8));
  return g;
};

/** A jar of preserves with a cloth tied over its mouth. */
export const clothJar = (h = 0.16): THREE.Group => {
  const g = new THREE.Group();
  g.add(turned([[0.04, 0], [0.055, 0.03], [0.055, h * 0.85], [0.045, h]], new THREE.MeshStandardMaterial({ color: '#c8c0a0', roughness: 0.25, transparent: true, opacity: 0.75 }), 12));
  g.add(cylMesh(0.05, 0.05, h * 0.7, mat('#a83a3a', { roughness: 0.6 }), 0, h * 0.37, 0, 12));
  const cloth = turned([[0.045, 0], [0.065, 0.015], [0.06, 0.03], [0.03, 0.04]], M.cloth('#b8c8d8'), 10);
  cloth.position.y = h - 0.01;
  g.add(cloth);
  const string = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.004, 4, 12), mat('#d8ccb0'));
  string.rotation.x = Math.PI / 2;
  string.position.y = h + 0.012;
  g.add(string);
  return g;
};

/** A tea tin, painted green with a gold band. */
export const tin = (h = 0.14): THREE.Group => {
  const g = new THREE.Group();
  g.add(cylMesh(0.045, 0.045, h, mat('#2f5a3a', { roughness: 0.4, metalness: 0.2 }), 0, h / 2, 0, 12));
  g.add(cylMesh(0.047, 0.047, 0.02, BRASS, 0, h * 0.55, 0, 12));
  g.add(cylMesh(0.047, 0.047, 0.012, mat('#2f5a3a', { roughness: 0.4, metalness: 0.2 }), 0, h + 0.004, 0, 12));
  return g;
};

/** A tasselled sampler or small tapestry on a rod: a woven panel with a border and a simple tree. */
export const tapestry = (w = 0.5, h = 0.6): THREE.Group => {
  const g = new THREE.Group();
  const canvas = document.createElement('canvas');
  canvas.width = 128; canvas.height = 160;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#5a3a2a';
  ctx.fillRect(0, 0, 128, 160);
  ctx.fillStyle = '#2f5a3a';
  ctx.fillRect(10, 10, 108, 140);
  ctx.strokeStyle = '#d9b24a';
  ctx.lineWidth = 3;
  ctx.strokeRect(16, 16, 96, 128);
  ctx.fillStyle = '#7a5a30';
  ctx.fillRect(60, 90, 8, 40);
  ctx.fillStyle = '#8fb060';
  [[64, 70, 26], [48, 84, 16], [80, 84, 16], [64, 52, 14]].forEach(([x, y, r]) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); });
  ctx.fillStyle = '#d9b24a';
  for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(28 + i * 12, 138, 2.5, 0, Math.PI * 2); ctx.fill(); }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat('#ffffff', { map: tex, roughness: 1 }));
  panel.position.set(0, -h / 2 - 0.02, 0.01);
  g.add(panel);
  g.add(cylMesh(0.012, 0.012, w + 0.1, DARK_WOOD, 0, 0, 0.02, 8).rotateZ(Math.PI / 2));
  [-1, 1].forEach((s) => g.add(sphereMesh(0.02, DARK_WOOD, s * (w / 2 + 0.06), 0, 0.02, 8)));
  for (let i = 0; i < 5; i++) g.add(cylMesh(0.006, 0.002, 0.05, mat('#d9b24a'), -w / 2 + 0.05 + i * (w - 0.1) / 4, -h - 0.04, 0.01, 5));
  return g;
};


/** A small bracket clock for a mantelpiece, its hands at eleven. */
export const mantelClock = (): THREE.Group => {
  const clock = new THREE.Group();
  clock.add(boxMesh(0.16, 0.24, 0.1, DARK_WOOD, 0, 0.12, 0));
  const faceM = new THREE.Mesh(new THREE.CircleGeometry(0.06, 24), mat('#efe6cf', { roughness: 0.6 }));
  faceM.position.set(0, 0.14, 0.052);
  clock.add(faceM);
  clock.add(boxMesh(0.004, 0.045, 0.004, IRON, 0, 0.16, 0.056).rotateZ(-0.5), boxMesh(0.004, 0.03, 0.004, IRON, 0.01, 0.15, 0.056).rotateZ(0.9));
  clock.add(boxMesh(0.2, 0.03, 0.12, DARK_WOOD, 0, 0.255, 0));
  return clock;
};
