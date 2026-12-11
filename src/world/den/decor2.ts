import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

import { BRASS, DARK_WOOD, IRON, OAK, boxMesh, cylMesh, mat, mergeByMaterial, shadowed, slab, sphereMesh } from '../build';
import { M } from '../materials';
import { canvasTexture, rnd } from '../textures';
import { turned, turnedLeg } from './furniture';
import { basket, jug } from './furniture2';
import { candleLantern } from './furniture3';

// The props of the back rooms: what hangs in the halls and the atrium (cloaks on pegs, packs on
// the floor under them), the stores of the pantry and the cellars (a ladder, a crate, a bin of
// bottles, hooks, a bracket for a lantern, cobwebs and a rat-hole), and the smoking room's
// hearth things (a basket of logs, the irons, a pointed hat on a chair back, a jar of pipe-weed).
// Each stands on y = 0 at its own centre unless it says otherwise and faces +z when it has a
// front; what hangs on a wall has its back at z = 0. Still parts of one material are merged.

/** Puts folds into a lathe-turned cloth: the radius waves round the circumference, more toward the hem. */
const folded = (m: THREE.Mesh, waves: number, depth: number, height: number): THREE.Mesh => {
  const pos = m.geometry.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), y = pos.getY(i);
    const a = Math.atan2(z, x);
    const k = 1 + depth * Math.sin(a * waves + y * 2) * (1.0 - 0.8 * Math.min(1, y / height));
    pos.setX(i, x * k);
    pos.setZ(i, z * k);
  }
  m.geometry.computeVertexNormals();
  return m;
};

const shade = (hex: string, k: number): string => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();

// ---- on the pegs and under them ----

/** A brass peg at the origin with a hooded cloak hung from it, the hem a little short of the floor when the peg is at 1.2. Against -z. */
export const pegCloak = (color: string): THREE.Group => {
  const g = new THREE.Group();
  const peg = cylMesh(0.012, 0.016, 0.1, BRASS, 0, 0, 0.05, 8);
  peg.rotation.x = Math.PI / 2 - 0.3;
  g.add(peg);
  const cloth = M.cloth(color);
  const body = folded(turned([[0.02, 0], [0.17, 0.02], [0.22, 0.3], [0.19, 0.55], [0.1, 0.74], [0.03, 0.8]], cloth, 24), 9, 0.1, 0.8);
  body.position.set(0, -0.82, 0.09);
  body.scale.z = 0.5;
  g.add(body);
  const hood = sphereMesh(0.1, cloth, 0, -0.09, 0.1, 12);
  hood.scale.set(1, 0.7, 0.7);
  g.add(hood);
  g.add(sphereMesh(0.016, BRASS, 0, -0.04, 0.16, 8));
  shadowed(g);
  return mergeByMaterial(g);
};

/** A traveller's pack set down on the floor: a lumpy canvas body, a flap, two straps, a bedroll on top and a tin cup tied to it. */
export const pack = (color = '#6a5a3a'): THREE.Group => {
  const g = new THREE.Group();
  const canvas = M.cloth(color);
  const body = sphereMesh(0.2, canvas, 0, 0.19, 0, 12);
  body.scale.set(1, 1.05, 0.75);
  g.add(body);
  const flap = boxMesh(0.3, 0.15, 0.05, M.cloth(shade(color, 0.8)), 0, 0.3, 0.13);
  flap.rotation.x = 0.35;
  g.add(flap);
  const strap = mat('#3a2616', { roughness: 0.8 });
  [-0.08, 0.08].forEach((x) => g.add(boxMesh(0.03, 0.3, 0.012, strap, x, 0.2, -0.155)));
  g.add(boxMesh(0.04, 0.05, 0.012, BRASS, 0.08, 0.18, 0.165));
  g.add(cylMesh(0.05, 0.05, 0.3, M.cloth('#7a3b2a'), 0, 0.43, -0.02, 10).rotateZ(Math.PI / 2));
  [-0.1, 0.1].forEach((x) => {
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.005, 5, 12), strap);
    tie.position.set(x, 0.43, -0.02);
    tie.rotation.y = Math.PI / 2;
    g.add(tie);
  });
  g.add(cylMesh(0.026, 0.022, 0.05, mat('#9a9a9a', { roughness: 0.5, metalness: 0.3 }), 0.2, 0.09, 0.06, 10));
  shadowed(g);
  return mergeByMaterial(g);
};

/** A narrow side table for a hall: a top on an apron, four turned legs and a low shelf between them. The top is at `h`. */
export const sideTable = (wood: THREE.Material, w = 0.8, d = 0.32, h = 0.76): THREE.Group => {
  const g = new THREE.Group();
  g.add(boxMesh(w, 0.035, d, wood, 0, h - 0.0175, 0));
  g.add(boxMesh(w - 0.1, 0.07, d - 0.08, wood, 0, h - 0.07, 0));
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
    const leg = turnedLeg(h - 0.035, 0.022, wood);
    leg.position.set(sx * (w / 2 - 0.05), 0, sz * (d / 2 - 0.05));
    g.add(leg);
  });
  g.add(boxMesh(w - 0.14, 0.025, d - 0.12, DARK_WOOD, 0, 0.16, 0));
  shadowed(g);
  return mergeByMaterial(g);
};

/** A board of iron hooks to hang on a wall, `n` of them `step` apart. Against -z, the board at the origin. */
export const wallHooks = (n = 3, step = 0.22): THREE.Group => {
  const g = new THREE.Group();
  const w = (n - 1) * step + 0.16;
  g.add(boxMesh(w, 0.08, 0.025, DARK_WOOD, 0, 0, 0.0125));
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.08 + i * step;
    g.add(cylMesh(0.007, 0.007, 0.08, IRON, x, -0.02, 0.06, 6).rotateX(Math.PI / 2));
    const curl = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.007, 5, 10, Math.PI), IRON);
    curl.position.set(x, -0.04, 0.1);
    curl.rotation.set(0, Math.PI / 2, Math.PI);
    g.add(curl);
  }
  shadowed(g);
  return mergeByMaterial(g);
};

// ---- the stores ----

/** A ladder standing on its feet at the origin, rising up +y; the caller leans it. `len` long, `w` wide. */
export const ladder = (len = 1.6, w = 0.36): THREE.Group => {
  const g = new THREE.Group();
  const wood = M.paleOak();
  [-1, 1].forEach((s) => g.add(boxMesh(0.035, len, 0.055, wood, s * (w / 2 - 0.018), len / 2, 0)));
  const n = Math.floor(len / 0.3);
  for (let i = 0; i < n; i++) g.add(cylMesh(0.014, 0.014, w - 0.04, OAK, 0, 0.18 + i * ((len - 0.3) / (n - 1)), 0, 8).rotateZ(Math.PI / 2));
  shadowed(g);
  return mergeByMaterial(g);
};

/** A slatted crate: corner posts, three slats a side with daylight between, a board floor. Sits on y = 0. */
export const crate = (w = 0.5, h = 0.36, d = 0.4): THREE.Group => {
  const g = new THREE.Group();
  const wood = M.paleOak();
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => g.add(boxMesh(0.04, h, 0.04, wood, sx * (w / 2 - 0.02), h / 2, sz * (d / 2 - 0.02))));
  const slatH = h / 3 - 0.03;
  for (let i = 0; i < 3; i++) {
    const y = 0.04 + slatH / 2 + i * (h / 3);
    [-1, 1].forEach((s) => {
      g.add(slab(w, slatH, 0.014, wood, 0, y, s * (d / 2 - 0.007)));
      g.add(slab(0.014, slatH, d - 0.08, wood, s * (w / 2 - 0.007), y, 0));
    });
  }
  g.add(slab(w - 0.06, 0.016, d - 0.06, DARK_WOOD, 0, 0.03, 0));
  shadowed(g);
  return mergeByMaterial(g);
};

/** A low bin of boards with bottles lying in it, their necks to +z. Sits on y = 0 at its centre. */
export const bottleBin = (): THREE.Group => {
  const g = new THREE.Group();
  const w = 0.56, d = 0.34, h = 0.22;
  g.add(slab(w, 0.016, d, DARK_WOOD, 0, 0.008, 0));
  [-1, 1].forEach((s) => g.add(boxMesh(0.02, h, d, DARK_WOOD, s * (w / 2 - 0.01), h / 2, 0)));
  g.add(boxMesh(w, 0.1, 0.02, DARK_WOOD, 0, 0.06, -d / 2 + 0.01), boxMesh(w, 0.1, 0.02, DARK_WOOD, 0, 0.06, d / 2 - 0.01));
  const glass = new THREE.MeshStandardMaterial({ color: '#3a5a30', roughness: 0.25, transparent: true, opacity: 0.85 });
  const cork = mat('#c9b48a', { roughness: 1 });
  for (let i = 0; i < 6; i++) {
    const row = i < 4 ? 0 : 1;
    const x = row ? -0.1 + (i - 4) * 0.2 : -0.2 + i * 0.13;
    const y = 0.05 + row * 0.075;
    const b = new THREE.Group();
    b.add(turned([[0.03, 0], [0.04, 0.02], [0.04, 0.15], [0.015, 0.2], [0.015, 0.26]], glass, 10));
    b.add(cylMesh(0.014, 0.012, 0.025, cork, 0, 0.27, 0, 8));
    b.rotation.x = Math.PI / 2;
    b.position.set(x, y, -0.12 + (i % 2) * 0.02);
    g.add(b);
  }
  shadowed(g);
  return mergeByMaterial(g);
};

let webTex: THREE.CanvasTexture | null = null;
/** A cobweb's threads: a fan from the top middle with sagging arcs across it, on a clear ground. */
const webTexture = (): THREE.CanvasTexture => {
  if (!webTex) {
    webTex = canvasTexture(128, 128, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(235,228,210,0.85)';
      ctx.lineWidth = 1;
      const cx = w / 2, cy = 2;
      const spokes = 9;
      for (let i = 0; i <= spokes; i++) {
        const a = Math.PI * 0.08 + (i / spokes) * Math.PI * 0.84;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * w * 0.75, cy + Math.sin(a) * h * 0.95);
        ctx.stroke();
      }
      for (let r = 10; r < h * 0.95; r += 9 + rnd() * 5) {
        ctx.beginPath();
        for (let i = 0; i <= spokes; i++) {
          const a = Math.PI * 0.08 + (i / spokes) * Math.PI * 0.84;
          const rr = r * (0.94 + rnd() * 0.1);
          const x = cx + Math.cos(a) * rr * 0.75 * (w / h), y = cy + Math.sin(a) * rr;
          if (i === 0) ctx.moveTo(x, y);
          else {
            const pa = Math.PI * 0.08 + ((i - 0.5) / spokes) * Math.PI * 0.84;
            ctx.quadraticCurveTo(cx + Math.cos(pa) * rr * 0.68 * (w / h), cy + Math.sin(pa) * rr * 0.92, x, y);
          }
        }
        ctx.stroke();
      }
    }, 1);
    webTex.wrapS = webTex.wrapT = THREE.ClampToEdgeWrapping;
  }
  return webTex;
};

let webMat: THREE.MeshStandardMaterial | null = null;
/** A cobweb: a thin translucent square hung from its top middle at the origin, in the xy plane, spreading down. The caller stands it across a corner. */
export const cobweb = (size = 0.45): THREE.Mesh => {
  if (!webMat) webMat = mat('#ffffff', { map: webTexture(), transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide, roughness: 1, emissive: '#8a8478', emissiveIntensity: 0.25 });
  const geo = new THREE.PlaneGeometry(size, size);
  geo.translate(0, -size / 2, 0);
  const m = new THREE.Mesh(geo, webMat);
  m.raycast = () => {};
  return m;
};

/** A rat-hole at the foot of a wall: a dark half-round with crumbled plaster round it and a scatter of grain. Back against -z, on the floor. */
export const ratHole = (): THREE.Group => {
  const g = new THREE.Group();
  // the plaster is worn pale and ragged round the hole, where it has been gnawed and scrabbled at
  const worn = new THREE.Mesh(new THREE.CircleGeometry(0.15, 9, 0, Math.PI), mat('#d8ccb8', { roughness: 1 }));
  worn.scale.set(1.3, 0.9, 1);
  worn.position.set(0, 0.0, 0.006);
  g.add(worn);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.07, 14, 0, Math.PI), mat('#0a0806', { roughness: 1 }));
  hole.position.set(0, 0.0, 0.012);
  g.add(hole);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.014, 5, 14, Math.PI), mat('#c8bda8', { roughness: 1 }));
  rim.position.set(0, 0.0, 0.01);
  g.add(rim);
  const grain = mat('#c8a860', { roughness: 1 });
  [[0.06, 0.04], [0.09, 0.08], [-0.05, 0.07], [0.02, 0.11], [-0.09, 0.05]].forEach(([x, z]) => g.add(sphereMesh(0.006, grain, x, 0.004, z, 5)));
  return mergeByMaterial(g);
};

/** An iron bracket on a wall with a lit lantern hung from its arm. Back at the origin, the arm out along +z; the flame is named 'flame'. */
export const bracketLantern = (): THREE.Group => {
  const g = new THREE.Group();
  g.add(boxMesh(0.04, 0.14, 0.012, IRON, 0, 0, 0.006));
  g.add(boxMesh(0.018, 0.018, 0.24, IRON, 0, 0.05, 0.12));
  const brace = boxMesh(0.014, 0.014, 0.2, IRON, 0, -0.03, 0.08);
  brace.rotation.x = -0.7;
  g.add(brace);
  const curl = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.007, 5, 10, Math.PI), IRON);
  curl.position.set(0, 0.03, 0.235);
  curl.rotation.set(0, Math.PI / 2, Math.PI);
  g.add(curl);
  const ln = mergeByMaterial(candleLantern());
  ln.position.set(0, -0.27, 0.22);
  g.add(ln);
  return mergeByMaterial(g);
};

/** A rack of bottles laid on their sides along z, `rows` shelves of `perRow` each, all of one glass so the whole rack is three draws. Its back is at x = 0 and it runs 2 m along z. */
export const bottleRack = (rows = 4, perRow = 8): THREE.Group => {
  const g = new THREE.Group();
  const glass = new THREE.MeshStandardMaterial({ color: '#4a6a3a', roughness: 0.2, transparent: true, opacity: 0.8 });
  const cork = mat('#c9b48a', { roughness: 1 });
  for (let r = 0; r <= rows; r++) g.add(boxMesh(0.3, 0.025, 2.0, DARK_WOOD, 0, 0.35 + r * 0.32, 0));
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < perRow; i++) {
      const b = new THREE.Group();
      b.add(turned([[0.03, 0], [0.04, 0.02], [0.04, 0.156], [0.015, 0.203], [0.015, 0.26]], glass, 12));
      b.add(cylMesh(0.014, 0.012, 0.025, cork, 0, 0.268, 0, 8));
      b.rotation.x = Math.PI / 2;
      b.position.set(0.02, 0.35 + r * 0.32 + 0.06, -0.88 + i * (1.76 / (perRow - 1)));
      g.add(b);
    }
  }
  shadowed(g);
  return mergeByMaterial(g);
};

/** A basket lying on its side with the apples rolled out of it, on the floor at the origin, open toward +x. */
export const spilledBasket = (): THREE.Group => {
  const g = new THREE.Group();
  const b = basket(0.15, 0.11, 'empty');
  b.rotation.z = -Math.PI / 2 + 0.12;
  b.position.set(-0.05, 0.145, 0);
  g.add(b);
  const red = mat('#b8382e', { roughness: 0.55 }), green = mat('#9ab83a', { roughness: 0.55 });
  [[0.03, 0.03], [0.16, -0.06], [0.24, 0.08], [0.33, -0.02], [0.2, 0.2]].forEach(([x, z], i) => {
    const a = sphereMesh(0.033, i % 2 ? green : red, x, 0.032, z, 10);
    a.scale.y = 0.9;
    g.add(a);
  });
  shadowed(g);
  return mergeByMaterial(g);
};

/** A stoneware bowl with eggs heaped in it. */
export const eggBowl = (): THREE.Group => {
  const g = new THREE.Group();
  g.add(turned([[0.04, 0], [0.09, 0.02], [0.105, 0.06], [0.1, 0.065]], mat('#8a6a4a', { roughness: 0.5 }), 14));
  const shell = mat('#e8dcc0', { roughness: 0.6 }), brown = mat('#c8a070', { roughness: 0.6 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 5) * Math.PI * 2;
    const e = sphereMesh(0.02, i % 2 ? brown : shell, i === 5 ? 0 : Math.cos(a) * 0.045, i === 5 ? 0.085 : 0.06, i === 5 ? 0 : Math.sin(a) * 0.045, 8);
    e.scale.y = 1.3;
    g.add(e);
  }
  shadowed(g);
  return mergeByMaterial(g);
};

// ---- the smoking room ----

/** A basket of logs for the fire: split logs standing in a tall basket, one leaning out. */
export const logBasket = (): THREE.Group => {
  const g = basket(0.2, 0.26, 'empty');
  const bark = mat('#4a3a2a', { roughness: 1 }), end = mat('#c8a878', { roughness: 0.9 });
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + 0.3;
    const r = 0.03 + (i % 3) * 0.006;
    const log = new THREE.Group();
    log.add(cylMesh(r, r, 0.36, bark, 0, 0, 0, 9));
    [-0.181, 0.181].forEach((y) => log.add(cylMesh(r * 0.97, r * 0.97, 0.004, end, 0, y, 0, 9)));
    log.position.set(Math.cos(a) * 0.09, 0.22, Math.sin(a) * 0.09);
    log.rotation.set(Math.sin(a) * 0.22, 0, -Math.cos(a) * 0.22);
    g.add(log);
  }
  shadowed(g);
  return mergeByMaterial(g);
};

/** The fire irons on a stand: a poker, a shovel and tongs hung round a ring on an iron post with a brass knob. */
export const fireIrons = (): THREE.Group => {
  const g = new THREE.Group();
  g.add(cylMesh(0.09, 0.1, 0.02, IRON, 0, 0.01, 0, 12));
  g.add(cylMesh(0.011, 0.013, 0.82, IRON, 0, 0.42, 0, 8));
  g.add(sphereMesh(0.022, BRASS, 0, 0.85, 0, 10));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.006, 5, 16), IRON);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.74;
  g.add(ring);
  const hang = (a: number, build: (t: THREE.Group) => void) => {
    const t = new THREE.Group();
    build(t);
    t.position.set(Math.cos(a) * 0.075, 0.74, Math.sin(a) * 0.075);
    t.rotation.set(Math.sin(a) * 0.05, 0, -Math.cos(a) * 0.05);
    g.add(t);
  };
  // the poker: a rod with a brass knob
  hang(0.4, (t) => { t.add(cylMesh(0.005, 0.006, 0.66, IRON, 0, -0.33, 0, 6)); t.add(sphereMesh(0.014, BRASS, 0, -0.01, 0, 8)); });
  // the shovel: a rod and a small flat blade
  hang(2.5, (t) => { t.add(cylMesh(0.005, 0.006, 0.6, IRON, 0, -0.3, 0, 6)); t.add(boxMesh(0.07, 0.11, 0.008, IRON, 0, -0.65, 0)); t.add(sphereMesh(0.012, BRASS, 0, -0.01, 0, 8)); });
  // the tongs: two arms from a hinge
  hang(4.5, (t) => {
    [-1, 1].forEach((s) => { const arm = cylMesh(0.004, 0.005, 0.6, IRON, s * 0.012, -0.31, 0, 6); arm.rotation.z = s * 0.06; t.add(arm); });
    t.add(sphereMesh(0.012, IRON, 0, -0.02, 0, 8));
  });
  shadowed(g);
  return mergeByMaterial(g);
};

/** A tall pointed hat of felt, the tip bent over, with a band: for leaving on the back of a chair. Sits on y = 0 at its brim's centre. */
export const pointedHat = (color = '#3e4458'): THREE.Group => {
  const g = new THREE.Group();
  const felt = mat(color, { roughness: 1 });
  g.add(cylMesh(0.2, 0.21, 0.012, felt, 0, 0.006, 0, 22));
  g.add(cylMesh(0.05, 0.1, 0.2, felt, 0, 0.11, 0, 12));
  const tip = cylMesh(0.006, 0.05, 0.2, felt, 0.035, 0.3, 0, 10);
  tip.rotation.z = -0.4;
  g.add(tip);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 6, 18), mat('#5a3a2a', { roughness: 0.9 }));
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.025;
  g.add(band);
  shadowed(g);
  return mergeByMaterial(g);
};

/** A lidded stoneware jar with a paper label: pipe-weed. Sits on y = 0. */
export const lidJar = (h = 0.12): THREE.Group => {
  const g = new THREE.Group();
  const glaze = mat('#5a6a5a', { roughness: 0.45 });
  g.add(turned([[0.035, 0], [0.045, 0.01], [0.05, h * 0.5], [0.044, h * 0.85], [0.036, h * 0.9]], glaze, 14));
  g.add(turned([[0, h * 0.9], [0.04, h * 0.9], [0.04, h * 0.97], [0.016, h * 1.03], [0.012, h * 1.12], [0, h * 1.15]], glaze, 12));
  g.add(boxMesh(0.036, 0.024, 0.003, mat('#efe6cf', { roughness: 0.9 }), 0, h * 0.5, 0.049));
  shadowed(g);
  return mergeByMaterial(g);
};

/** A jug of ale on a crate or a table, and the mug beside it. */
export const jugAndMug = (): THREE.Group => {
  const g = new THREE.Group();
  g.add(jug('#5a4a3a', 0.2));
  const pewter = mat('#8a8a86', { roughness: 0.45, metalness: 0.3 });
  const mug = turned([[0.03, 0], [0.034, 0.005], [0.032, 0.09], [0.036, 0.1]], pewter, 12);
  mug.position.set(0.14, 0, 0.04);
  g.add(mug);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.005, 5, 10, Math.PI), pewter);
  handle.position.set(0.175, 0.05, 0.04);
  handle.rotation.z = -Math.PI / 2;
  g.add(handle);
  shadowed(g);
  return mergeByMaterial(g);
};

// ---- the rooms behind the doors: the spare room, the guest room, the back room, the storage ----

/** A rail of turned wooden pegs on a board, `n` of them `step` apart, to hang on a wall. Against -z, the board at the origin, the pegs out along +z. */
export const pegRail = (n = 3, step = 0.24, wood: THREE.Material = DARK_WOOD): THREE.Group => {
  const g = new THREE.Group();
  const w = (n - 1) * step + 0.18;
  g.add(boxMesh(w, 0.09, 0.025, wood, 0, 0, 0.0125));
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.09 + i * step;
    const peg = turned([[0.014, 0], [0.016, 0.03], [0.012, 0.07], [0.018, 0.1], [0.012, 0.115], [0.0, 0.12]], OAK, 10);
    peg.position.set(x, -0.01, 0.025);
    peg.rotation.x = Math.PI / 2 - 0.25;
    g.add(peg);
  }
  shadowed(g);
  return mergeByMaterial(g);
};

/**
 * Something put away under a dust-sheet: a soft-cornered shape of old linen `w` by `h` by `d`,
 * a lower block before it when it is a chair (`seat`), the hem pooling on the floor and a few
 * folds down its sides, so it reads as cloth over a shape and not as a box. Sits on y = 0 at its centre.
 */
export const dustSheet = (w: number, h: number, d: number, seat = 0, color = '#c9c0ae'): THREE.Group => {
  const g = new THREE.Group();
  const cloth = M.cloth(color);
  const r = Math.min(0.14, Math.min(w, h, d) * 0.3);
  const backD = seat > 0 ? d * 0.45 : d;
  const body = new THREE.Mesh(new RoundedBoxGeometry(w, h, backD, 3, r), cloth);
  body.position.set(0, h / 2 + 0.02, seat > 0 ? -(d - backD) / 2 : 0);
  g.add(body);
  if (seat > 0) {
    const front = new THREE.Mesh(new RoundedBoxGeometry(w, seat, d, 3, Math.min(0.12, seat * 0.3)), cloth);
    front.position.set(0, seat / 2 + 0.02, 0);
    g.add(front);
  }
  // the hem spreads where it meets the floor
  g.add(new THREE.Mesh(new RoundedBoxGeometry(w + 0.1, 0.06, d + 0.1, 2, 0.03), cloth).translateY(0.03));
  // folds hanging down the faces, half sunk in them
  const fold = (x: number, y: number, z: number, len: number) => g.add(cylMesh(0.012, 0.024, len, cloth, x, y, z, 6));
  fold(-w * 0.3, h * 0.5, d / 2 - 0.004, h * 0.85);
  fold(w * 0.2, (seat > 0 ? seat : h) * 0.5, d / 2 - 0.004, (seat > 0 ? seat : h) * 0.8);
  fold(w / 2 - 0.004, h * 0.45, -d * 0.2, h * 0.8);
  fold(-w / 2 + 0.004, h * 0.45, d * 0.15, h * 0.8);
  shadowed(g);
  return mergeByMaterial(g);
};

/** A washstand: a cupboard with a china basin and jug on it and a towel over its front edge. Faces +z. */
export const washstand = (wood: THREE.Material): THREE.Group => {
  const g = new THREE.Group();
  g.add(boxMesh(0.6, 0.8, 0.4, wood, 0, 0.4, 0));
  g.add(boxMesh(0.5, 0.42, 0.015, DARK_WOOD, 0, 0.36, 0.2));
  g.add(sphereMesh(0.012, BRASS, 0, 0.36, 0.215, 8));
  const china = mat('#e8e2d0', { roughness: 0.4 });
  const basin = turned([[0.1, 0], [0.19, 0.03], [0.2, 0.1]], china, 16);
  basin.position.set(0, 0.8, 0);
  g.add(basin);
  const jug = turned([[0.05, 0], [0.08, 0.05], [0.07, 0.18], [0.06, 0.22]], china, 14);
  jug.position.set(0, 0.82, 0);
  g.add(jug);
  const towel = M.cloth('#f2ead8');
  g.add(boxMesh(0.2, 0.02, 0.16, towel, 0.17, 0.81, 0.12), boxMesh(0.2, 0.22, 0.02, towel, 0.17, 0.7, 0.21));
  shadowed(g);
  return mergeByMaterial(g);
};
