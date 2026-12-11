import { hangingCord } from './decor';
import * as THREE from 'three';

import { BRASS, DARK_WOOD, IRON, OAK, boxMesh, candle, cylMesh, lantern, mat, mergeByMaterial, shadowed, sphereMesh } from '../build';
import { M } from '../materials';
import { canvasTexture, mountainMap, normalFrom, parchment, plateFace, rnd, shireMap } from '../textures';
import { turned } from './furniture';
import { basket, closedBook, cushion, jug } from './furniture2';

// The third pass of props: the rugs with a pile and a fringe and an edge you can see, and the
// life's worth of things the film's rooms are crowded with: bellows and lamps, plants in pots,
// boots and sticks by the door, stools and benches, a candelabra, a chest with its lid up, the
// sacks and buckets of a working kitchen. Each stands on y = 0 at its own centre unless it says
// otherwise, and faces +z when it has a front. Still parts of one material are merged.

// ---- rugs ----

let pileTex: THREE.CanvasTexture | null = null;
/** The nap of a rug: a fine relief of short tufts, made once and tiled over the top of every rug. */
const pileNormal = (): THREE.CanvasTexture => {
  if (!pileTex) {
    const h = canvasTexture(128, 128, (ctx, w, hh) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, hh);
      for (let i = 0; i < 2800; i++) {
        const v = 60 + Math.floor(rnd() * 130);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(rnd() * w, rnd() * hh, 1 + rnd() * 2, 1 + rnd() * 3);
      }
    }, 1, false);
    pileTex = normalFrom(h, 1.4, false, 1);
  }
  return pileTex;
};

/** The pile normal tiled so the tufts come out about a centimetre and a half across whatever the rug's size. */
const pileFor = (w: number, d: number): THREE.CanvasTexture => {
  const n = pileNormal().clone();
  n.repeat.set(w * 7, d * 7);
  n.needsUpdate = true;
  return n;
};

let fringeT: THREE.CanvasTexture | null = null;
let fringeM: THREE.MeshStandardMaterial | null = null;
/** The fringe of a rug: a row of loose cream threads painted on a strip that is clear between them. */
const fringeMat = (): THREE.MeshStandardMaterial => {
  if (!fringeM) {
    fringeT = canvasTexture(512, 32, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.lineWidth = 2;
      for (let x = 2; x < w; x += 5) {
        ctx.strokeStyle = rnd() < 0.5 ? '#e8dcc0' : '#d4c4a0';
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + (rnd() - 0.5) * 3, h * (0.55 + rnd() * 0.45));
        ctx.stroke();
      }
    }, 1);
    fringeT.wrapS = fringeT.wrapT = THREE.ClampToEdgeWrapping;
    fringeM = mat('#ffffff', { map: fringeT, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 1 });
  }
  return fringeM;
};

/**
 * A rug with a thickness: a slab a centimetre thick whose edge shows in its border colour, the
 * pattern on top with the pile's relief over it, and a fringe of threads along both short ends.
 * `w` runs along x and `d`, the long side, along z, so the fringe is at the z ends; the pattern's
 * canvas runs its long side along z. Lies on y = 0 at its centre.
 */
export const rug = (w: number, d: number, map: THREE.Texture, border = '#6a4a30', fringe = true): THREE.Group => {
  const g = new THREE.Group();
  const t = 0.012;
  const top = new THREE.MeshStandardMaterial({ map, normalMap: pileFor(w, d), normalScale: new THREE.Vector2(0.6, 0.6), roughness: 1 });
  const edge = mat(border, { roughness: 1 });
  const slabM = new THREE.Mesh(new THREE.BoxGeometry(w, t, d), [edge, edge, top, edge, edge, edge]);
  slabM.position.y = t / 2;
  slabM.receiveShadow = true;
  g.add(slabM);
  if (fringe) {
    [-1, 1].forEach((e) => {
      const f = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.96, 0.09), fringeMat());
      f.rotation.set(-Math.PI / 2, 0, e > 0 ? 0 : Math.PI);
      f.position.set(0, 0.004, e * (d / 2 + 0.045));
      f.receiveShadow = true;
      g.add(f);
    });
  }
  return g;
};

/** A round rug with a thickness: for the braided textures, whose edge goes in and out and is clear beyond it. */
export const roundRug = (r: number, map: THREE.Texture, border = '#6a4a30'): THREE.Group => {
  const g = new THREE.Group();
  const top = new THREE.MeshStandardMaterial({ map, normalMap: pileFor(r * 2, r * 2), normalScale: new THREE.Vector2(0.5, 0.5), roughness: 1, transparent: true, alphaTest: 0.5 });
  const edge = mat(border, { roughness: 1 });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.985, r * 0.985, 0.012, 40, 1), [edge, top, edge]);
  m.position.y = 0.006;
  m.receiveShadow = true;
  g.add(m);
  return g;
};

/** A half-round hearth rug of braided rag, its straight edge along x at the origin and the half-disc on +z; the fire is at -z. */
export const hearthRug = (r: number, map: THREE.Texture, border = '#6a4a30'): THREE.Group => {
  const g = new THREE.Group();
  const top = new THREE.MeshStandardMaterial({ map, normalMap: pileFor(r * 2, r * 2), normalScale: new THREE.Vector2(0.5, 0.5), roughness: 1, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide });
  const edge = mat(border, { roughness: 1 });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.985, r * 0.985, 0.012, 28, 1, false, 0, Math.PI), [edge, top, edge]);
  m.position.y = 0.006;
  m.rotation.y = -Math.PI / 2;
  m.receiveShadow = true;
  g.add(m);
  g.add(boxMesh(r * 1.97, 0.012, 0.012, edge, 0, 0.006, 0));
  return g;
};

/** A flat-woven kilim: a border of hooks, a field of a dark colour with a chain of lozenges down it. Portrait, long side down the canvas. */
export const kilimRug = (field = '#7a2e22', ground = '#e4d6b4', accent = '#2f5a3a', gold = '#d9b24a'): THREE.CanvasTexture =>
  canvasTexture(384, 576, (ctx, w, h) => {
    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = field;
    ctx.fillRect(30, 30, w - 60, h - 60);
    ctx.fillStyle = accent;
    ctx.fillRect(44, 44, w - 88, h - 88);
    ctx.fillStyle = field;
    ctx.fillRect(56, 56, w - 112, h - 112);
    // hooks in the outer border, the same way round all along
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    const hook = (x: number, y: number, dx: number, dy: number) => {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + dx * 10, y + dy * 10);
      ctx.lineTo(x + dx * 10 - dy * 7, y + dy * 10 + dx * 7);
      ctx.stroke();
    };
    for (let x = 40; x < w - 40; x += 20) { hook(x, 8, 1, 0); hook(x, h - 8, 1, 0); }
    for (let y = 40; y < h - 40; y += 20) { hook(8, y, 0, 1); hook(w - 8, y, 0, 1); }
    // the lozenges, each stepped as a woven one is, a smaller one of the ground colour inside
    const lozenge = (cx: number, cy: number, r: number, color: string) => {
      ctx.fillStyle = color;
      for (let k = 0; k < 6; k++) {
        const hw = r * (1 - k / 6), hh = r * (k / 6) * 1.2;
        ctx.fillRect(cx - hw, cy - hh - r * 0.2, hw * 2, r * 0.4);
        ctx.fillRect(cx - hw, cy + hh - r * 0.2, hw * 2, r * 0.4);
      }
    };
    for (let i = 0; i < 4; i++) {
      const cy = 110 + i * 120;
      lozenge(w / 2, cy, 54, ground);
      lozenge(w / 2, cy, 36, accent);
      lozenge(w / 2, cy, 16, gold);
      [-1, 1].forEach((s) => { lozenge(w / 2 + s * 118, cy + 60, 22, gold); lozenge(w / 2 + s * 118, cy + 60, 9, field); });
    }
    for (let i = 0; i < 5000; i++) {
      const v = Math.floor(rnd() * 255);
      ctx.fillStyle = `rgba(${v},${v},${v},0.07)`;
      ctx.fillRect(rnd() * w, rnd() * h, 2, 2);
    }
  }, 1);

/** A rag runner: narrow stripes of many cloths across it, worn pale down the middle. Long side down the canvas. */
export const ragRunner = (): THREE.CanvasTexture =>
  canvasTexture(192, 768, (ctx, w, h) => {
    const cols = ['#7a2e22', '#4a5a7a', '#c8a048', '#3a5a3a', '#9a4030', '#e4d6b4', '#5a3a4a', '#8a6a3a'];
    let y = 0;
    let i = 0;
    while (y < h) {
      const sh = 6 + rnd() * 16;
      ctx.fillStyle = cols[(i * 3 + Math.floor(rnd() * 2)) % cols.length];
      ctx.fillRect(0, y, w, sh);
      y += sh;
      i++;
    }
    const wear = ctx.createLinearGradient(0, 0, w, 0);
    wear.addColorStop(0, 'rgba(255,240,210,0)');
    wear.addColorStop(0.5, 'rgba(255,240,210,0.22)');
    wear.addColorStop(1, 'rgba(255,240,210,0)');
    ctx.fillStyle = wear;
    ctx.fillRect(0, 0, w, h);
    for (let k = 0; k < 5000; k++) {
      const v = Math.floor(rnd() * 255);
      ctx.fillStyle = `rgba(${v},${v},${v},0.08)`;
      ctx.fillRect(rnd() * w, rnd() * h, 2, 2);
    }
  }, 1);

// ---- the hearth and the lamps ----

/** A pair of bellows lying on their side: two teardrop boards, the leather between, a brass nozzle. Nozzle at -z. */
export const bellows = (): THREE.Group => {
  const g = new THREE.Group();
  const leather = mat('#6a3a22', { roughness: 0.9 });
  const board = (y: number, tilt: number) => {
    const b = new THREE.Group();
    const disc = cylMesh(0.1, 0.1, 0.012, DARK_WOOD, 0, 0, 0.03, 18);
    disc.scale.z = 1.5;
    b.add(disc);
    b.add(boxMesh(0.035, 0.012, 0.22, DARK_WOOD, 0, 0, 0.26));
    b.position.y = y;
    b.rotation.x = tilt;
    return b;
  };
  g.add(board(0.006, 0), board(0.07, 0.22));
  const gusset = sphereMesh(0.09, leather, 0, 0.035, 0.03, 10);
  gusset.scale.set(1, 0.4, 1.45);
  g.add(gusset);
  g.add(cylMesh(0.012, 0.018, 0.1, BRASS, 0, 0.02, -0.15, 8).rotateX(Math.PI / 2));
  shadowed(g);
  return mergeByMaterial(g);
};

/** A brass oil lamp with a glass chimney, lit; the flame is named 'flame'. */
export const oilLamp = (): THREE.Group => {
  const g = new THREE.Group();
  g.add(turned([[0.055, 0], [0.06, 0.012], [0.028, 0.035], [0.022, 0.1], [0.045, 0.125], [0.05, 0.175], [0.03, 0.205], [0.034, 0.215], [0.02, 0.22]], BRASS, 14));
  const glass = new THREE.MeshStandardMaterial({ color: '#ffe2b0', emissive: '#ffb347', emissiveIntensity: 0.45, transparent: true, opacity: 0.4, roughness: 0.2, depthWrite: false });
  g.add(turned([[0.026, 0.215], [0.036, 0.26], [0.03, 0.32], [0.02, 0.37], [0.022, 0.38]], glass, 12));
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), new THREE.MeshBasicMaterial({ color: '#ffd27a' }));
  flame.scale.set(1, 1.8, 1);
  flame.position.y = 0.255;
  flame.name = 'flame';
  g.add(flame);
  return g;
};

/** The garden lantern with a candle lit inside it, for carrying about the hole; the flame is named 'flame'. */
export const candleLantern = (): THREE.Group => {
  const g = lantern();
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 8), new THREE.MeshBasicMaterial({ color: '#ffd27a' }));
  flame.scale.set(1, 1.8, 1);
  flame.position.y = 0.1;
  flame.name = 'flame';
  g.add(flame);
  shadowed(g, true, false);
  return g;
};

/** A three-branched brass candelabra, three candles lit; the flames are named 'flame'. */
export const candelabra = (): THREE.Group => {
  const g = new THREE.Group();
  g.add(turned([[0.07, 0], [0.075, 0.01], [0.035, 0.03], [0.02, 0.08], [0.03, 0.12], [0.02, 0.16], [0.02, 0.24]], BRASS, 14));
  [-1, 0, 1].forEach((s) => {
    if (s) {
      const arm = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.007, 6, 14, Math.PI / 2), BRASS);
      arm.position.set(s * 0.08, 0.16, 0);
      arm.rotation.z = s > 0 ? Math.PI / 2 : 0;
      g.add(arm);
    }
    const y = s ? 0.24 : 0.26;
    g.add(cylMesh(0.028, 0.022, 0.015, BRASS, s * 0.16, y, 0, 12));
    const c = candle(0.1);
    c.position.set(s * 0.16, y + 0.007, 0);
    g.add(c);
  });
  return g;
};

// ---- plants ----

/** A plant in a clay pot: a fern, a geranium in flower, or ivy trailing over the rim. */
export const pottedPlant = (kind: 'fern' | 'geranium' | 'ivy', scale = 1): THREE.Group => {
  const g = new THREE.Group();
  const clay = mat('#b86a40', { roughness: 0.9 });
  g.add(turned([[0.05, 0], [0.065, 0.1], [0.078, 0.13], [0.072, 0.145]], clay, 14));
  g.add(cylMesh(0.064, 0.064, 0.01, mat('#3a2a1a', { roughness: 1 }), 0, 0.13, 0, 12));
  const leaf = mat(kind === 'geranium' ? '#4f8a3a' : kind === 'ivy' ? '#2f6a2a' : '#5f9a4a', { roughness: 1 });
  if (kind === 'fern') {
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + (i % 2) * 0.2;
      const lift = 0.25 + (i % 3) * 0.08;
      const frond = sphereMesh(0.06, leaf, Math.cos(a) * 0.11, 0.17 + (i % 3) * 0.03, Math.sin(a) * 0.11, 6);
      frond.scale.set(0.3, 0.25, 1.7);
      frond.rotation.set(0, -a + Math.PI / 2, 0);
      frond.rotateX(-lift);
      g.add(frond);
    }
  } else if (kind === 'geranium') {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const l = sphereMesh(0.045, leaf, Math.cos(a) * 0.07, 0.18 + (i % 2) * 0.03, Math.sin(a) * 0.07, 7);
      l.scale.set(1, 0.35, 1);
      g.add(l);
    }
    const red = mat('#c8302a', { roughness: 0.8 });
    [[0.03, 0.3, 0.02], [-0.04, 0.33, -0.03], [0.0, 0.29, -0.06]].forEach(([x, y, z]) => {
      g.add(cylMesh(0.003, 0.003, 0.12, leaf, x, y - 0.07, z, 4));
      for (let k = 0; k < 5; k++) g.add(sphereMesh(0.014, red, x + Math.cos(k * 1.3) * 0.02, y + (k % 2) * 0.012, z + Math.sin(k * 1.3) * 0.02, 6));
    });
  } else {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      for (let k = 0; k < 6; k++) {
        const r = 0.06 + k * 0.012, y = 0.15 - k * 0.04 + (k === 0 ? 0.04 : 0);
        const l = sphereMesh(0.028, leaf, Math.cos(a + k * 0.25) * r, y, Math.sin(a + k * 0.25) * r, 6);
        l.scale.set(1, 0.3, 1);
        l.rotation.z = 0.4;
        g.add(l);
      }
    }
    for (let i = 0; i < 6; i++) { const a = i; const l = sphereMesh(0.03, leaf, Math.cos(a) * 0.03, 0.17, Math.sin(a) * 0.03, 6); l.scale.set(1, 0.3, 1); g.add(l); }
  }
  g.scale.setScalar(scale);
  shadowed(g);
  return mergeByMaterial(g);
};

/** A turned plant stand on three feet, its round top at the given height. */
export const plantStand = (h = 0.8): THREE.Group => {
  const g = new THREE.Group();
  g.add(turned([[0.04, 0], [0.07, 0.02], [0.035, 0.08], [0.045, h * 0.4], [0.03, h * 0.6], [0.05, h * 0.85], [0.04, h - 0.03], [0.15, h - 0.02], [0.15, h]], DARK_WOOD, 14));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const foot = boxMesh(0.2, 0.035, 0.045, DARK_WOOD, Math.cos(a) * 0.1, 0.02, Math.sin(a) * 0.1);
    foot.rotation.y = -a;
    g.add(foot);
  }
  shadowed(g);
  return mergeByMaterial(g);
};

// ---- by the door ----

/** A pair of dwarf boots, heavy and iron-shod, set down together and not quite straight. Toes at +z. */
export const boots = (): THREE.Group => {
  const g = new THREE.Group();
  const leather = mat('#3a2616', { roughness: 0.8 });
  const sole = mat('#1a1410', { roughness: 1 });
  const cuff = mat('#6a4a2a', { roughness: 0.9 });
  [-0.075, 0.075].forEach((x, i) => {
    const b = new THREE.Group();
    b.add(boxMesh(0.11, 0.025, 0.3, sole, 0, 0.012, 0.03));
    b.add(boxMesh(0.1, 0.07, 0.28, leather, 0, 0.055, 0.04));
    b.add(sphereMesh(0.05, leather, 0, 0.06, 0.16, 8));
    b.add(cylMesh(0.05, 0.056, 0.22, leather, 0, 0.19, -0.05, 10));
    b.add(cylMesh(0.054, 0.054, 0.025, cuff, 0, 0.3, -0.05, 10));
    [0.12, 0.2].forEach((y) => b.add(boxMesh(0.045, 0.012, 0.004, IRON, 0, y, 0.003)));
    b.position.x = x;
    b.rotation.y = i ? -0.12 : 0.22;
    g.add(b);
  });
  shadowed(g);
  return mergeByMaterial(g);
};

/** A walking stick with a brass knob, standing on its ferrule at the origin and leaning the way it is turned. */
export const walkingStick = (lean = 0.12): THREE.Group => {
  const g = new THREE.Group();
  g.add(cylMesh(0.011, 0.015, 0.9, OAK, 0, 0.45, 0, 8));
  g.add(cylMesh(0.016, 0.016, 0.02, BRASS, 0, 0.01, 0, 8));
  g.add(sphereMesh(0.026, BRASS, 0, 0.91, 0, 10));
  g.rotation.z = lean;
  return g;
};

/** An umbrella furled and standing on its ferrule, leaning the way it is turned. */
export const umbrellaClosed = (color = '#2a2a3a', lean = 0.14): THREE.Group => {
  const g = new THREE.Group();
  const cloth = mat(color, { roughness: 0.9 });
  g.add(cylMesh(0.005, 0.005, 0.06, IRON, 0, 0.03, 0, 6));
  g.add(cylMesh(0.012, 0.035, 0.55, cloth, 0, 0.33, 0, 9));
  g.add(cylMesh(0.035, 0.03, 0.2, cloth, 0, 0.7, 0, 9));
  g.add(cylMesh(0.008, 0.008, 0.16, DARK_WOOD, 0, 0.88, 0, 6));
  const crook = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 6, 12, Math.PI), DARK_WOOD);
  crook.position.set(0.03, 0.96, 0);
  g.add(crook);
  g.rotation.z = lean;
  return g;
};

/** A three-legged milking stool, the seat at 0.42. */
export const stool = (wood: THREE.Material = OAK): THREE.Group => {
  const g = new THREE.Group();
  const top = cylMesh(0.16, 0.15, 0.04, wood, 0, 0.4, 0, 16);
  g.add(top);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    const leg = cylMesh(0.016, 0.02, 0.4, wood, Math.cos(a) * 0.1, 0.2, Math.sin(a) * 0.1, 8);
    leg.rotation.set(Math.sin(a) * 0.18, 0, -Math.cos(a) * 0.18);
    g.add(leg);
  }
  shadowed(g);
  return mergeByMaterial(g);
};

/** A coat thrown over the back of a chair that faces +z: a fold over the crest rail, the length of it down the back, a sleeve hanging past the seat. */
export const coatOnChair = (color = '#4a5a3a'): THREE.Group => {
  const g = new THREE.Group();
  const cloth = M.cloth(color);
  g.add(boxMesh(0.42, 0.07, 0.16, cloth, 0, 0.985, -0.18));
  const back = boxMesh(0.44, 0.5, 0.05, cloth, 0, 0.73, -0.26);
  back.rotation.x = 0.08;
  g.add(back);
  g.add(boxMesh(0.38, 0.06, 0.14, cloth, 0.02, 0.5, 0.0));
  const sleeve = cylMesh(0.035, 0.045, 0.34, cloth, 0.24, 0.72, -0.08, 8);
  sleeve.rotation.z = 0.1;
  g.add(sleeve);
  g.add(cylMesh(0.038, 0.038, 0.02, mat('#2a3a26', { roughness: 1 }), 0.255, 0.55, -0.08, 8));
  [0.9, 0.82, 0.74].forEach((y) => g.add(sphereMesh(0.012, BRASS, -0.05, y, -0.235, 6)));
  shadowed(g);
  return mergeByMaterial(g);
};

/** A woollen throw folded over the arm of an armchair that faces +z, on its +x side, the end of it hanging down outside. */
export const throwOnArm = (color = '#7a5a3a'): THREE.Group => {
  const g = new THREE.Group();
  const cloth = M.cloth(color);
  g.add(boxMesh(0.17, 0.05, 0.44, cloth, 0.3, 0.635, 0.03));
  const fall = boxMesh(0.035, 0.36, 0.4, cloth, 0.385, 0.44, 0.03);
  fall.rotation.z = -0.05;
  g.add(fall);
  g.add(boxMesh(0.05, 0.03, 0.42, cloth, 0.39, 0.265, 0.03));
  shadowed(g);
  return mergeByMaterial(g);
};

// ---- the dining room ----

/** The shaped end of a trestle, in the xy plane: a splayed foot, a waist, a wide bearer. */
const trestleEnd = (w: number, h: number, thick: number, material: THREE.Material): THREE.Mesh => {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(w * 0.42, h * 0.1);
  s.lineTo(w * 0.3, h * 0.22);
  s.lineTo(w * 0.3, h * 0.8);
  s.lineTo(w * 0.46, h * 0.94);
  s.lineTo(w * 0.46, h);
  s.lineTo(-w * 0.46, h);
  s.lineTo(-w * 0.46, h * 0.94);
  s.lineTo(-w * 0.3, h * 0.8);
  s.lineTo(-w * 0.3, h * 0.22);
  s.lineTo(-w * 0.42, h * 0.1);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false });
  geo.translate(0, 0, -thick / 2);
  geo.rotateY(Math.PI / 2);
  const m = new THREE.Mesh(geo, material);
  m.castShadow = true;
  return m;
};

/** A refectory table on shaped trestles with a stretcher through them, no benches. Runs along x; the top is at 0.77. */
export const refectoryTable = (wood: THREE.Material, length = 3): THREE.Group => {
  const g = new THREE.Group();
  g.add(boxMesh(length, 0.06, 0.8, wood, 0, 0.74, 0));
  g.add(boxMesh(length - 0.1, 0.03, 0.74, DARK_WOOD, 0, 0.705, 0));
  [-1, 1].forEach((s) => {
    const x = s * (length / 2 - 0.4);
    const end = trestleEnd(0.78, 0.69, 0.1, wood);
    end.position.set(x, 0, 0);
    g.add(end);
    g.add(boxMesh(0.03, 0.14, 0.03, DARK_WOOD, x + s * 0.09, 0.2, 0));
  });
  g.add(boxMesh(length - 0.6, 0.08, 0.1, wood, 0, 0.2, 0));
  shadowed(g);
  return mergeByMaterial(g);
};

/** A bench to go with the table: a thick plank on two shaped ends and a stretcher. Runs along x; the seat is at 0.445. */
export const bench = (wood: THREE.Material, length = 2.6): THREE.Group => {
  const g = new THREE.Group();
  g.add(boxMesh(length, 0.05, 0.3, wood, 0, 0.42, 0));
  [-1, 1].forEach((e) => {
    const end = trestleEnd(0.28, 0.395, 0.07, wood);
    end.position.set(e * (length / 2 - 0.15), 0, 0);
    g.add(end);
  });
  g.add(boxMesh(length - 0.4, 0.05, 0.06, wood, 0, 0.14, 0));
  shadowed(g);
  return mergeByMaterial(g);
};

/** A glass tumbler, half full of water. */
export const tumbler = (h = 0.08): THREE.Group => {
  const g = new THREE.Group();
  const glass = new THREE.MeshStandardMaterial({ color: '#e8f0f0', roughness: 0.1, transparent: true, opacity: 0.3, depthWrite: false });
  g.add(turned([[0.025, 0], [0.028, 0.004], [0.034, h]], glass, 12));
  g.add(cylMesh(0.028, 0.025, h * 0.45, mat('#c8dce0', { roughness: 0.2, transparent: true, opacity: 0.5 }), 0, h * 0.25, 0, 12));
  return g;
};

/** A bowl of fruit: a turned bowl with apples and a pear heaped in it. */
export const fruitBowl = (): THREE.Group => {
  const g = new THREE.Group();
  g.add(turned([[0.05, 0], [0.12, 0.025], [0.14, 0.07], [0.135, 0.08]], mat('#8a6a3a', { roughness: 0.8 }), 18));
  const red = mat('#c8402a', { roughness: 0.6 }), green = mat('#9ab83a', { roughness: 0.6 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    g.add(sphereMesh(0.036, i % 2 ? red : green, Math.cos(a) * 0.06, 0.07 + (i % 2) * 0.015, Math.sin(a) * 0.06, 10));
  }
  const pear = sphereMesh(0.03, green, 0, 0.11, 0, 10);
  pear.scale.set(1, 1.4, 1);
  g.add(pear);
  shadowed(g);
  return mergeByMaterial(g);
};

// ---- books, papers and small things ----

/** Books on the floor as they fall when read and put down: a flat stack, two leaning on it, one open face down. */
export const bookHeap = (n = 5): THREE.Group => {
  const g = new THREE.Group();
  const colors = ['#6b2a1e', '#2e4a2a', '#2a3a5e', '#7b5a2a', '#8c6a3c', '#4a2a4a'];
  let y = 0;
  for (let i = 0; i < n; i++) {
    const w = 0.15 + rnd() * 0.06, h = 0.025 + rnd() * 0.02, d = 0.2 + rnd() * 0.06;
    const b = closedBook(w, h, d, colors[(i * 2 + 1) % colors.length]);
    b.position.set((rnd() - 0.5) * 0.04, y, (rnd() - 0.5) * 0.04);
    b.rotation.y = (rnd() - 0.5) * 0.6;
    g.add(b);
    y += h;
  }
  const lean = closedBook(0.17, 0.03, 0.24, colors[0]);
  lean.position.set(0.16, 0, 0.0);
  lean.rotation.set(0, 0.2, -0.9);
  g.add(lean);
  const open = new THREE.Group();
  const pages = mat('#ffffff', { map: parchment(8), roughness: 0.95 });
  [-1, 1].forEach((s) => {
    const half = boxMesh(0.11, 0.012, 0.18, pages, s * 0.058, 0.016, 0);
    half.rotation.z = -s * 0.3;
    open.add(half);
    const cover = boxMesh(0.115, 0.006, 0.19, mat(colors[2], { roughness: 0.8 }), s * 0.06, 0.03, 0);
    cover.rotation.z = -s * 0.3;
    open.add(cover);
  });
  open.position.set(-0.2, 0, 0.1);
  open.rotation.y = 0.5;
  g.add(open);
  shadowed(g);
  return mergeByMaterial(g);
};

/** A book lying open, pages up, as it was left on a quilt or a table. */
export const openBook = (color = '#2e4a2a'): THREE.Group => {
  const g = new THREE.Group();
  const cover = mat(color, { roughness: 0.8 });
  [-1, 1].forEach((s) => {
    const c = boxMesh(0.13, 0.006, 0.2, cover, s * 0.066, 0.003, 0);
    c.rotation.z = s * 0.12;
    g.add(c);
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.122, 0.018, 0.19), mat('#ffffff', { map: parchment(10), roughness: 0.95 }));
    p.position.set(s * 0.064, 0.016, 0);
    p.rotation.z = s * 0.12;
    p.castShadow = true;
    g.add(p);
  });
  g.add(boxMesh(0.02, 0.03, 0.2, cover, 0, 0.015, 0));
  return g;
};

/** A stoneware jar with rolled maps and letters standing in it, every roll at its own angle. */
export const scrollJar = (): THREE.Group => {
  const g = new THREE.Group();
  g.add(turned([[0.07, 0], [0.1, 0.05], [0.105, 0.3], [0.085, 0.38], [0.09, 0.4]], mat('#5a6a6a', { roughness: 0.45 }), 16));
  const vellum = mat('#dcc8a0', { roughness: 0.9 });
  const old = mat('#c8b080', { roughness: 0.95 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const roll = cylMesh(0.016 + (i % 2) * 0.006, 0.016 + (i % 2) * 0.006, 0.42 + (i % 3) * 0.08, i % 2 ? old : vellum, Math.cos(a) * 0.045, 0.42, Math.sin(a) * 0.045, 8);
    roll.rotation.set(Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2);
    g.add(roll);
  }
  shadowed(g);
  return mergeByMaterial(g);
};

/** A writing set: a tray with two inkwells, a pounce pot and a quill laid across. */
export const inkwellSet = (): THREE.Group => {
  const g = new THREE.Group();
  g.add(boxMesh(0.22, 0.012, 0.1, DARK_WOOD, 0, 0.006, 0));
  const ink = new THREE.MeshStandardMaterial({ color: '#1a1a2a', roughness: 0.3 });
  [-0.06, 0.02].forEach((x) => {
    g.add(cylMesh(0.022, 0.026, 0.04, ink, x, 0.032, -0.02, 12));
    g.add(cylMesh(0.014, 0.012, 0.012, BRASS, x, 0.058, -0.02, 10));
  });
  g.add(turned([[0.014, 0.012], [0.02, 0.03], [0.012, 0.05], [0.016, 0.055]], BRASS, 10).translateX(0.08).translateZ(-0.02));
  const quill = new THREE.Group();
  quill.add(cylMesh(0.002, 0.003, 0.2, mat('#f0e8d8'), 0, 0, 0, 5).rotateZ(Math.PI / 2));
  const feather = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.028), mat('#e8dcc8', { side: THREE.DoubleSide }));
  feather.position.set(-0.05, 0.012, 0);
  quill.add(feather);
  quill.position.set(0.0, 0.016, 0.03);
  quill.rotation.y = 0.15;
  g.add(quill);
  return g;
};

/** A pair of round spectacles, folded, lying where they were taken off. */
export const spectacles = (): THREE.Group => {
  const g = new THREE.Group();
  [-0.025, 0.025].forEach((x) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.0025, 6, 20), BRASS);
    ring.position.x = x;
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
  });
  g.add(boxMesh(0.012, 0.002, 0.002, BRASS, 0, 0, 0));
  [-1, 1].forEach((s) => g.add(cylMesh(0.0015, 0.0015, 0.07, BRASS, s * 0.045, 0.003, -0.03, 4).rotateX(Math.PI / 2)));
  return g;
};

/** Letters fanned on a table, one opened with its seal broken. */
export const letters = (n = 4): THREE.Group => {
  const g = new THREE.Group();
  const paper = mat('#eadfc4', { roughness: 1 });
  for (let i = 0; i < n; i++) {
    const l = boxMesh(0.15, 0.004, 0.1, paper, i * 0.035, 0.002 + i * 0.004, i * 0.02);
    l.rotation.y = -0.1 - i * 0.22;
    g.add(l);
    if (i === n - 1) {
      const seal = cylMesh(0.009, 0.009, 0.003, mat('#8a1a1a', { roughness: 0.5 }), i * 0.035, 0.006 + i * 0.004, i * 0.02, 8);
      g.add(seal);
    }
  }
  return mergeByMaterial(g);
};

/** A framed map hung on a wall, back against z = 0, facing +z: a plain dark frame round the Shire or the Mountain. */
export const framedMap = (w: number, h: number, which: 'shire' | 'mountain'): THREE.Group => {
  const g = new THREE.Group();
  g.add(boxMesh(w + 0.06, h + 0.06, 0.03, DARK_WOOD, 0, 0, 0.015));
  const map = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat('#ffffff', { map: which === 'shire' ? shireMap() : mountainMap(), roughness: 0.95 }));
  map.position.z = 0.032;
  g.add(map);
  g.add(hangingCord(w + 0.06, h + 0.06));
  return g;
};

// ---- the bedroom ----

/** A dressing gown dropped on the foot of the bed: a heap on the quilt, a sleeve, the tail hanging over the side to +z. */
export const dressingGown = (color = '#5a2a4a'): THREE.Group => {
  const g = new THREE.Group();
  const cloth = M.cloth(color);
  const heap = sphereMesh(0.22, cloth, 0, 0.0, 0, 12);
  heap.scale.set(1.3, 0.3, 1);
  g.add(heap);
  g.add(boxMesh(0.36, 0.05, 0.3, cloth, -0.08, 0.03, 0.12));
  const sleeve = cylMesh(0.04, 0.05, 0.3, cloth, 0.22, 0.01, 0.18, 8);
  sleeve.rotation.set(0.3, 0.4, 1.3);
  g.add(sleeve);
  const tail = boxMesh(0.3, 0.4, 0.035, cloth, -0.05, -0.2, 0.42);
  tail.rotation.x = -0.1;
  g.add(tail);
  g.add(cylMesh(0.012, 0.012, 0.5, mat('#c9a03a', { roughness: 0.9 }), 0.1, 0.02, 0.1, 6).rotateZ(1.2));
  shadowed(g);
  return mergeByMaterial(g);
};

/** A pair of slippers, worn, toes to +z. */
export const slippers = (color = '#7a2e22'): THREE.Group => {
  const g = new THREE.Group();
  const cloth = M.cloth(color);
  [-0.06, 0.06].forEach((x, i) => {
    const s = new THREE.Group();
    s.add(boxMesh(0.085, 0.02, 0.22, mat('#4a2a1a', { roughness: 1 }), 0, 0.01, 0));
    const toe = sphereMesh(0.045, cloth, 0, 0.03, 0.05, 8);
    toe.scale.set(1, 0.7, 1.4);
    s.add(toe);
    s.position.x = x;
    s.rotation.y = i ? -0.15 : 0.1;
    g.add(s);
  });
  shadowed(g);
  return mergeByMaterial(g);
};

/** A chest with its lid thrown back and linen folded in it, a shirt over the edge. Front at +z. */
export const openChest = (w = 1.0, h = 0.45, d = 0.45): THREE.Group => {
  const g = new THREE.Group();
  const t = 0.03;
  g.add(boxMesh(w, t, d, DARK_WOOD, 0, t / 2, 0));
  g.add(boxMesh(w, h, t, DARK_WOOD, 0, h / 2, -d / 2 + t / 2), boxMesh(w, h, t, DARK_WOOD, 0, h / 2, d / 2 - t / 2));
  g.add(boxMesh(t, h, d, DARK_WOOD, -w / 2 + t / 2, h / 2, 0), boxMesh(t, h, d, DARK_WOOD, w / 2 - t / 2, h / 2, 0));
  const lid = new THREE.Group();
  lid.add(boxMesh(w + 0.02, 0.04, d + 0.02, DARK_WOOD, 0, 0.02, d / 2));
  [-w * 0.32, w * 0.32].forEach((x) => lid.add(boxMesh(0.04, 0.012, d, IRON, x, 0.045, d / 2)));
  lid.position.set(0, h, -d / 2);
  lid.rotation.x = -1.95;
  g.add(lid);
  [-w * 0.32, w * 0.32].forEach((x) => g.add(boxMesh(0.04, h, d + 0.012, IRON, x, h / 2, 0)));
  g.add(boxMesh(0.08, 0.1, 0.02, BRASS, 0, h * 0.75, d / 2 + 0.004));
  const linen = mat('#f2ead8', { roughness: 1 });
  const blue = M.cloth('#4a5a7a');
  g.add(boxMesh(w - 0.1, 0.08, d - 0.1, linen, 0, h - 0.1, 0));
  g.add(boxMesh(w * 0.42, 0.06, d - 0.14, blue, -w * 0.22, h - 0.03, 0.01));
  g.add(boxMesh(w * 0.4, 0.05, d - 0.16, linen, w * 0.22, h - 0.035, -0.01));
  const over = boxMesh(0.3, 0.025, 0.2, linen, w * 0.1, h + 0.012, d / 2 - 0.02);
  g.add(over, boxMesh(0.28, 0.2, 0.02, linen, w * 0.1, h - 0.1, d / 2 + 0.015));
  shadowed(g);
  return mergeByMaterial(g);
};

/** Clothes folded on a chair seat that faces +z: a waistcoat, a shirt and a pair of breeches, not very neatly. */
export const clothesOnChair = (): THREE.Group => {
  const g = new THREE.Group();
  g.add(boxMesh(0.34, 0.06, 0.3, M.cloth('#c8a048'), 0, 0.5, 0.02));
  const shirt = boxMesh(0.3, 0.05, 0.26, mat('#f2ead8', { roughness: 1 }), 0.02, 0.555, 0.0);
  shirt.rotation.y = 0.2;
  g.add(shirt);
  const breeches = boxMesh(0.26, 0.06, 0.22, M.cloth('#5a4a3a'), -0.03, 0.61, 0.03);
  breeches.rotation.y = -0.15;
  g.add(breeches);
  const hang = boxMesh(0.12, 0.2, 0.02, mat('#f2ead8', { roughness: 1 }), 0.19, 0.44, 0.1);
  hang.rotation.z = 0.1;
  g.add(hang);
  shadowed(g);
  return mergeByMaterial(g);
};

// ---- the kitchen ----

const plateMats = new Map<string, THREE.Material>();
const rackPlate = (rim: string, r: number): THREE.Mesh => {
  let m = plateMats.get(rim);
  if (!m) {
    m = mat('#ffffff', { map: plateFace(rim), roughness: 0.5 });
    plateMats.set(rim, m);
  }
  const p = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.82, 0.008, 22), m);
  p.castShadow = true;
  return p;
};

/** A plate rack to hang on a wall: two railed shelves of plates standing on edge, cups hung under. Back against -z, hangs from y = 0 downward. */
export const plateRack = (w = 0.8): THREE.Group => {
  const g = new THREE.Group();
  const wood = M.paleOak();
  [-w / 2 + 0.02, w / 2 - 0.02].forEach((x) => g.add(boxMesh(0.035, 0.5, 0.16, wood, x, -0.25, 0.08)));
  const rims = ['#2f5aa0', '#8a2a22', '#3f7a2a', '#e6dcc2', '#b8862a'];
  [-0.46, -0.2].forEach((y, row) => {
    g.add(boxMesh(w, 0.025, 0.16, wood, 0, y, 0.08));
    g.add(cylMesh(0.006, 0.006, w, DARK_WOOD, 0, y + 0.045, 0.14, 6).rotateZ(Math.PI / 2));
    const n = row ? 5 : 4;
    for (let i = 0; i < n; i++) {
      const r = row ? 0.075 : 0.09;
      const p = rackPlate(rims[(i + row * 2) % rims.length], r);
      p.position.set(-w / 2 + 0.1 + i * ((w - 0.2) / (n - 1)), y + 0.015 + r * 0.97, 0.03 + r * 0.2);
      p.rotation.x = Math.PI / 2 + 0.2;
      g.add(p);
    }
  });
  const china = mat('#f2ead8', { roughness: 0.5 });
  [-0.25, -0.08, 0.08, 0.25].forEach((x) => {
    g.add(cylMesh(0.002, 0.002, 0.02, BRASS, x * (w / 0.8), -0.48, 0.1, 4));
    const cup = turned([[0.024, 0], [0.03, 0.02], [0.032, 0.05], [0.034, 0.055]], china, 12);
    cup.position.set(x * (w / 0.8), -0.55, 0.1);
    g.add(cup);
  });
  shadowed(g);
  return mergeByMaterial(g);
};

/** A sack of flour, slumped, its neck tied with string and a dusting of flour on the floor round it. */
export const flourSack = (): THREE.Group => {
  const g = new THREE.Group();
  const cloth = M.cloth('#d8ccb0');
  const body = turned([[0.08, 0], [0.19, 0.03], [0.2, 0.25], [0.17, 0.42], [0.1, 0.5], [0.06, 0.56], [0.08, 0.6]], cloth, 14);
  const pos = body.geometry.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const a = Math.atan2(pos.getZ(i), pos.getX(i));
    const k = 1 + 0.06 * Math.sin(a * 5 + pos.getY(i) * 6);
    pos.setX(i, pos.getX(i) * k);
    pos.setZ(i, pos.getZ(i) * k);
  }
  body.geometry.computeVertexNormals();
  body.rotation.x = 0.12;
  g.add(body);
  const string = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.005, 5, 12), mat('#a08a60', { roughness: 1 }));
  string.rotation.x = Math.PI / 2 + 0.12;
  string.position.set(0, 0.54, -0.065);
  g.add(string);
  g.add(cylMesh(0.24, 0.24, 0.003, mat('#efe8dc', { roughness: 1 }), 0.05, 0.0015, 0.08, 14));
  shadowed(g);
  return mergeByMaterial(g);
};

/** A besom broom standing on its bristles, leaning the way it is turned. */
export const broom = (lean = 0.14): THREE.Group => {
  const g = new THREE.Group();
  g.add(cylMesh(0.012, 0.014, 1.1, OAK, 0, 0.75, 0, 8));
  const straw = mat('#c8a860', { roughness: 1 });
  g.add(cylMesh(0.035, 0.075, 0.3, straw, 0, 0.15, 0, 10));
  g.add(cylMesh(0.04, 0.04, 0.03, mat('#8a6a3a', { roughness: 1 }), 0, 0.28, 0, 10));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const twig = cylMesh(0.004, 0.006, 0.26, straw, Math.cos(a) * 0.06, 0.12, Math.sin(a) * 0.06, 4);
    twig.rotation.set(Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2);
    g.add(twig);
  }
  g.rotation.z = lean;
  shadowed(g);
  return mergeByMaterial(g);
};

/** A wooden bucket: staves, two iron hoops and a rope handle hanging over one side. */
export const bucket = (): THREE.Group => {
  const g = new THREE.Group();
  const wood = M.paleOak();
  g.add(turned([[0.0, 0], [0.11, 0], [0.11, 0.01], [0.13, 0.28], [0.11, 0.28], [0.1, 0.26], [0.085, 0.012]], wood, 16));
  const line = mat('#5a3a1a', { roughness: 1 });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const seam = boxMesh(0.004, 0.27, 0.004, line, Math.cos(a) * 0.122, 0.14, Math.sin(a) * 0.122);
    seam.rotation.set(0, -a, 0);
    seam.rotateZ(Math.cos(0) * 0.07);
    g.add(seam);
  }
  [0.06, 0.23].forEach((y) => {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.115 + y * 0.07, 0.007, 5, 20), IRON);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.y = y;
    g.add(hoop);
  });
  const rope = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.008, 6, 16, Math.PI), mat('#a08a60', { roughness: 1 }));
  rope.position.set(0, 0.26, 0);
  rope.rotation.set(0, 0, 0.3);
  g.add(rope);
  g.add(cylMesh(0.1, 0.1, 0.004, mat('#6a8a9a', { roughness: 0.2 }), 0, 0.2, 0, 14));
  shadowed(g);
  return mergeByMaterial(g);
};

/** A dishcloth hung over an edge at the origin: a fold over, the two halves hanging to -z and +z. */
export const dishcloth = (color = '#b8c8d8'): THREE.Group => {
  const g = new THREE.Group();
  const cloth = M.cloth(color);
  g.add(boxMesh(0.2, 0.012, 0.06, cloth, 0, 0.004, 0));
  g.add(boxMesh(0.2, 0.16, 0.008, cloth, 0, -0.08, 0.03));
  g.add(boxMesh(0.19, 0.12, 0.008, cloth, 0.01, -0.06, -0.03));
  shadowed(g);
  return mergeByMaterial(g);
};

/** A string of garlic hung from its origin: white bulbs with a papery blush, plaited one under another. */
export const garlicString = (n = 5): THREE.Group => {
  const g = new THREE.Group();
  const skin = mat('#ece4d4', { roughness: 0.9 });
  const blush = mat('#c8a8a0', { roughness: 1 });
  g.add(cylMesh(0.004, 0.004, 0.065 * n + 0.05, mat('#d8ccb0'), 0, -(0.065 * n + 0.05) / 2, 0, 4));
  for (let i = 0; i < n; i++) {
    const y = -0.08 - i * 0.065, dx = (i % 2 ? 1 : -1) * 0.016;
    const b = sphereMesh(0.03, skin, dx, y, 0, 10);
    b.scale.set(1, 0.8, 1);
    g.add(b);
    for (let k = 0; k < 4; k++) {
      const a = k * 1.6 + i;
      const clove = sphereMesh(0.012, blush, dx + Math.cos(a) * 0.024, y - 0.004, Math.sin(a) * 0.024, 6);
      clove.scale.set(0.8, 1.2, 0.8);
      g.add(clove);
    }
    g.add(cylMesh(0.003, 0.009, 0.025, mat('#c9b48a'), dx, y + 0.032, 0, 5));
  }
  return mergeByMaterial(g);
};

/** A cheese on a board under a dome of cloth, the edge of the cloth hanging unevenly. */
export const cheeseUnderCloth = (): THREE.Group => {
  const g = new THREE.Group();
  g.add(cylMesh(0.16, 0.16, 0.02, M.paleOak(), 0, 0.01, 0, 18));
  const cloth = M.cloth('#e8e0cc');
  const dome = turned([[0.17, 0.02], [0.14, 0.05], [0.13, 0.11], [0.09, 0.13], [0.0, 0.14]], cloth, 16);
  const pos = dome.geometry.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const a = Math.atan2(pos.getZ(i), pos.getX(i));
    const k = 1 + 0.07 * Math.sin(a * 6) * Math.max(0, 1 - pos.getY(i) / 0.08);
    pos.setX(i, pos.getX(i) * k);
    pos.setZ(i, pos.getZ(i) * k);
  }
  dome.geometry.computeVertexNormals();
  g.add(dome);
  shadowed(g);
  return mergeByMaterial(g);
};

/** A basket of vegetables: carrots, turnips, a leek and onions heaped in a wicker basket. */
export const vegBasket = (): THREE.Group => {
  const g = basket(0.2, 0.14, 'empty');
  const carrot = mat('#e07a2a', { roughness: 0.8 }), turnip = mat('#e8dcc8', { roughness: 0.8 }), onion = mat('#d6a86a', { roughness: 0.95 });
  const leek = mat('#9ac060', { roughness: 1 }), leekWhite = mat('#eef0e0', { roughness: 1 });
  for (let i = 0; i < 4; i++) {
    const c = cylMesh(0.006, 0.02, 0.2, carrot, -0.06 + i * 0.03, 0.15, 0.02 - i * 0.02, 7);
    c.rotation.set(0.3, 0, 1.1 + i * 0.15);
    g.add(c);
  }
  [[0.07, 0.14, 0.05], [0.03, 0.15, -0.09], [-0.09, 0.14, -0.06]].forEach(([x, y, z], i) => {
    const t = sphereMesh(0.038, i === 1 ? onion : turnip, x, y, z, 10);
    t.scale.y = 0.8;
    g.add(t);
  });
  g.add(sphereMesh(0.012, mat('#8a5a9a'), 0.07, 0.17, 0.05, 6));
  const stalk = cylMesh(0.016, 0.02, 0.3, leekWhite, -0.02, 0.2, 0.1, 7);
  stalk.rotation.set(0.9, 0, 0.5);
  g.add(stalk);
  const leaves = cylMesh(0.004, 0.018, 0.2, leek, -0.14, 0.3, 0.18, 6);
  leaves.rotation.set(0.9, 0, 0.5);
  g.add(leaves);
  shadowed(g);
  return mergeByMaterial(g);
};

/** A small water jug and a glass beside it, for a bedside. */
export const waterJugAndGlass = (): THREE.Group => {
  const g = new THREE.Group();
  const j = jug('#e8e2d0', 0.14);
  j.position.x = -0.04;
  g.add(j);
  const t = tumbler(0.07);
  t.position.set(0.07, 0, 0.03);
  g.add(t);
  return g;
};

/** A loose cushion for an armchair, leaning against its back. Its origin is the middle of its bottom edge. */
export const loosePillow = (w: number, h: number, color: string, lean = 0.35): THREE.Group => {
  const c = cushion(w, 0.07, h, M.cloth(color), mat('#4a1810', { roughness: 1 }), 0.25);
  c.rotation.x = -Math.PI / 2 + lean;
  return c;
};
