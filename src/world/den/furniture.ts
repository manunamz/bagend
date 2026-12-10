import * as THREE from 'three';

import { BRASS, DARK_WOOD, IRON, OAK, boxMesh, candle, cylMesh, mat, mergeByMaterial, place, shadowed, slab, sphereMesh } from '../build';
import { bookRow, parchment, plateFace } from '../textures';

// The furniture of Bag End, built from many small parts: turned legs on a lathe, spindles, heart
// cut-outs, mouldings, knobs, cushions, the plates on the dresser. Detail is parts, not texture.

/** Lathe-turned wood: a profile of [radius, height] pairs spun round the y axis. */
export const turned = (profile: [number, number][], material: THREE.Material, segments = 14): THREE.Mesh => {
  const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  const m = new THREE.Mesh(new THREE.LatheGeometry(pts, segments), material);
  m.castShadow = true;
  return m;
};

/** A turned chair or table leg of the given height. */
export const turnedLeg = (h: number, r: number, material: THREE.Material): THREE.Mesh =>
  turned([
    [r * 0.8, 0], [r * 1.1, h * 0.04], [r * 0.7, h * 0.08], [r * 0.9, h * 0.25], [r * 1.25, h * 0.33], [r * 0.9, h * 0.4],
    [r * 0.75, h * 0.6], [r * 1.15, h * 0.68], [r * 0.8, h * 0.76], [r * 0.85, h * 0.92], [r * 1.0, h],
  ], material);

/** A heart, for the backs of the kitchen chairs. */
const heart = (size: number): THREE.Path => {
  const p = new THREE.Path();
  const s = size;
  p.moveTo(0, -s);
  p.bezierCurveTo(-s * 1.4, -s * 0.2, -s * 1.1, s * 0.9, 0, s * 0.3);
  p.bezierCurveTo(s * 1.1, s * 0.9, s * 1.4, -s * 0.2, 0, -s);
  return p;
};

const CUSHION = mat('#8a2a22', { roughness: 1 });
const PALE_OAK = mat('#b08a52', { roughness: 0.85 });

/** A kitchen chair: turned legs, a shaped seat, a back splat with a heart cut out, stretchers. Faces +z. */
export const chair = (wood: THREE.Material = PALE_OAK, cushion: THREE.Material | null = CUSHION): THREE.Group => {
  const g = new THREE.Group();
  const seatY = 0.44;
  [[-0.17, -0.16], [0.17, -0.16], [-0.17, 0.16], [0.17, 0.16]].forEach(([x, z]) => {
    const leg = turnedLeg(seatY, 0.02, wood);
    leg.position.set(x, 0, z);
    g.add(leg);
  });
  // stretchers between the legs
  [[-0.17, 0, 0, 0.32, true], [0.17, 0, 0, 0.32, true], [0, -0.16, 0.34, 0, false], [0, 0.16, 0.34, 0, false]].forEach(([x, z, w, d, _]) => {
    g.add(cylMesh(0.01, 0.01, Math.max(w as number, d as number), wood, x as number, 0.16, z as number, 8).rotateZ(w ? Math.PI / 2 : 0).rotateX(d ? Math.PI / 2 : 0));
  });
  const seat = boxMesh(0.42, 0.04, 0.4, wood, 0, seatY, 0);
  g.add(seat);
  if (cushion) g.add(boxMesh(0.34, 0.05, 0.32, cushion, 0, seatY + 0.045, 0.01));
  // the back: two posts, a top rail, a splat with a heart
  [-0.18, 0.18].forEach((x) => {
    const post = turned([[0.018, 0], [0.022, 0.1], [0.016, 0.3], [0.02, 0.42], [0.012, 0.46]], wood, 10);
    post.position.set(x, seatY, -0.17);
    post.rotation.x = -0.1;
    g.add(post);
  });
  const rail = boxMesh(0.4, 0.05, 0.03, wood, 0, seatY + 0.44, -0.215);
  rail.rotation.x = -0.1;
  g.add(rail);
  return g;
};

/** The splat's heart has to be where the shape is: rebuild with the hole in place. */
export const chairWithHeart = (wood: THREE.Material = PALE_OAK, cushion: THREE.Material | null = CUSHION): THREE.Group => {
  const g = chair(wood, cushion);
  const splatShape = new THREE.Shape();
  splatShape.moveTo(-0.07, 0);
  splatShape.lineTo(0.07, 0);
  splatShape.lineTo(0.09, 0.4);
  splatShape.lineTo(-0.09, 0.4);
  splatShape.closePath();
  const hole = heart(0.035);
  const pts = hole.getPoints(24).map((p) => new THREE.Vector2(p.x, p.y + 0.25));
  const holePath = new THREE.Path(pts);
  splatShape.holes.push(holePath);
  const splatGeo = new THREE.ExtrudeGeometry(splatShape, { depth: 0.015, bevelEnabled: false });
  splatGeo.translate(0, 0, -0.0075);
  const splat = new THREE.Mesh(splatGeo, wood);
  splat.position.set(0, 0.46, -0.18);
  splat.rotation.x = -0.1;
  splat.castShadow = true;
  g.add(splat);
  return g;
};

/** A deep wing-back armchair with rolled arms, a buttoned back and a loose cushion. Faces +z. */
export const armchair = (color: string): THREE.Group => {
  const g = new THREE.Group();
  const cloth = mat(color, { roughness: 1 });
  const dark = mat(new THREE.Color(color).multiplyScalar(0.75).getStyle(), { roughness: 1 });
  g.add(boxMesh(0.76, 0.3, 0.72, cloth, 0, 0.19, 0));
  g.add(boxMesh(0.56, 0.16, 0.6, cloth, 0, 0.42, 0.04));
  // the back, with a curved top and buttons
  g.add(boxMesh(0.76, 0.62, 0.2, cloth, 0, 0.62, -0.27));
  const top = cylMesh(0.1, 0.1, 0.76, cloth, 0, 0.93, -0.27, 14);
  top.rotation.z = Math.PI / 2;
  g.add(top);
  for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) g.add(sphereMesh(0.012, dark, -0.16 + c * 0.16, 0.6 + r * 0.18, -0.165, 6));
  // wings and rolled arms
  [-1, 1].forEach((s) => {
    g.add(boxMesh(0.14, 0.5, 0.3, cloth, s * 0.31, 0.72, -0.17));
    g.add(boxMesh(0.14, 0.24, 0.68, cloth, s * 0.31, 0.46, 0.02));
    const roll = cylMesh(0.07, 0.07, 0.68, cloth, s * 0.31, 0.6, 0.02, 12);
    roll.rotation.x = Math.PI / 2;
    g.add(roll);
    g.add(sphereMesh(0.07, cloth, s * 0.31, 0.6, 0.36, 10));
  });
  // a skirt and four turned feet
  g.add(boxMesh(0.78, 0.06, 0.74, dark, 0, 0.05, 0));
  [[-0.32, -0.3], [0.32, -0.3], [-0.32, 0.3], [0.32, 0.3]].forEach(([x, z]) => {
    const foot = turned([[0.03, 0], [0.04, 0.02], [0.03, 0.05], [0.035, 0.07]], DARK_WOOD, 10);
    foot.position.set(x, 0, z);
    g.add(foot);
  });
  shadowed(g);
  return g;
};

/** A writing desk: turned legs, a bank of drawers with brass knobs, a moulded top. Faces +z (the chair side). */
export const writingDesk = (wood: THREE.Material): THREE.Group => {
  const g = new THREE.Group();
  const top = boxMesh(1.5, 0.04, 0.8, wood, 0, 0.74, 0);
  g.add(top);
  g.add(boxMesh(1.54, 0.015, 0.84, DARK_WOOD, 0, 0.715, 0));
  [[-0.68, -0.33], [0.68, -0.33], [-0.68, 0.33], [0.68, 0.33]].forEach(([x, z]) => {
    const leg = turnedLeg(0.7, 0.03, wood);
    leg.position.set(x, 0, z);
    g.add(leg);
  });
  // the apron with three drawers facing the chair
  g.add(boxMesh(1.42, 0.14, 0.72, wood, 0, 0.64, 0));
  [-0.45, 0, 0.45].forEach((x) => {
    g.add(boxMesh(0.38, 0.1, 0.02, DARK_WOOD, x, 0.64, 0.37));
    g.add(sphereMesh(0.014, BRASS, x, 0.64, 0.385, 8));
  });
  // a low gallery along the back with pigeon-holes
  g.add(boxMesh(1.5, 0.22, 0.14, wood, 0, 0.87, -0.33));
  for (let i = -3; i <= 3; i++) g.add(boxMesh(0.015, 0.16, 0.12, DARK_WOOD, i * 0.21, 0.86, -0.33));
  for (let i = 0; i < 5; i++) {
    const letter = boxMesh(0.12, 0.09, 0.004, mat('#eadfc4', { roughness: 1 }), -0.53 + i * 0.21 + (i % 2) * 0.03, 0.84, -0.3 + (i % 3) * 0.01);
    letter.rotation.z = (i % 2 ? 1 : -1) * 0.15;
    g.add(letter);
  }
  shadowed(g);
  return g;
};

/** A long refectory table on trestles, with a bench either side. Runs along x. */
export const longTable = (wood: THREE.Material, length = 3): THREE.Group => {
  const g = new THREE.Group();
  g.add(boxMesh(length, 0.06, 0.9, wood, 0, 0.74, 0));
  [-1, 1].forEach((s) => {
    const x = s * (length / 2 - 0.35);
    g.add(boxMesh(0.1, 0.68, 0.7, wood, x, 0.36, 0));
    g.add(boxMesh(0.16, 0.06, 0.8, wood, x, 0.03, 0));
    g.add(boxMesh(0.14, 0.05, 0.84, wood, x, 0.705, 0));
  });
  g.add(boxMesh(length - 0.8, 0.05, 0.08, wood, 0, 0.2, 0));
  [-1, 1].forEach((s) => {
    const bench = new THREE.Group();
    bench.add(boxMesh(length - 0.4, 0.05, 0.3, wood, 0, 0.42, 0));
    [-1, 1].forEach((e) => bench.add(boxMesh(0.06, 0.4, 0.26, wood, e * (length / 2 - 0.5), 0.2, 0)));
    bench.position.z = s * 0.68;
    g.add(bench);
  });
  shadowed(g);
  return g;
};

/** A plate, standing on its edge or lying flat. */
export const plate = (rim = '#2f5aa0', r = 0.09): THREE.Mesh => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.8, 0.008, 24), [mat('#f2ead8', { roughness: 0.5 }), mat('#ffffff', { map: plateFace(rim), roughness: 0.5 }), mat('#f2ead8', { roughness: 0.5 })]);
  return m;
};

/** A dresser: cupboards below, open shelves of plates and jugs above. Back against -z. */
export const dresser = (wood: THREE.Material): THREE.Group => {
  const g = new THREE.Group();
  g.add(boxMesh(1.6, 0.9, 0.5, wood, 0, 0.45, 0));
  g.add(boxMesh(1.64, 0.04, 0.54, DARK_WOOD, 0, 0.92, 0));
  [-0.4, 0.4].forEach((x) => {
    g.add(boxMesh(0.7, 0.7, 0.02, DARK_WOOD, x, 0.42, 0.26));
    g.add(sphereMesh(0.016, BRASS, x + (x < 0 ? 0.3 : -0.3), 0.42, 0.28, 8));
  });
  [-0.4, 0.4].forEach((x) => { g.add(boxMesh(0.7, 0.12, 0.02, DARK_WOOD, x, 0.82, 0.26)); g.add(sphereMesh(0.014, BRASS, x, 0.82, 0.28, 8)); });
  // the shelves above, with a scalloped cornice
  g.add(boxMesh(1.6, 1.1, 0.03, wood, 0, 1.49, -0.22));
  [-0.78, 0.78].forEach((x) => g.add(boxMesh(0.04, 1.1, 0.24, wood, x, 1.49, -0.12)));
  [1.15, 1.5, 1.85].forEach((y, row) => {
    g.add(boxMesh(1.52, 0.03, 0.22, wood, 0, y, -0.12));
    g.add(boxMesh(1.52, 0.02, 0.01, DARK_WOOD, 0, y + 0.02, -0.02));
    const rims = ['#2f5aa0', '#8a2a22', '#3f7a2a', '#b8862a'];
    for (let i = 0; i < 6; i++) {
      const x = -0.63 + i * 0.25;
      const p = plate(rims[(i + row) % rims.length], 0.085 - row * 0.01);
      p.position.set(x, y + 0.1, -0.16);
      p.rotation.x = Math.PI / 2 + 0.15;
      g.add(p);
    }
  });
  g.add(boxMesh(1.6, 0.08, 0.05, DARK_WOOD, 0, 2.06, -0.1));
  // jugs on the top
  [-0.5, 0.5].forEach((x) => {
    const jug = turned([[0.04, 0], [0.06, 0.03], [0.07, 0.1], [0.05, 0.16], [0.055, 0.19]], mat('#c8a040', { roughness: 0.5 }), 14);
    jug.position.set(x, 0.94, 0.05);
    g.add(jug);
  });
  shadowed(g);
  return mergeByMaterial(g);
};

/** A bookcase of real books: every book its own block, leaning and stacked, with page edges. */
export const bookcase = (wood: THREE.Material, width = 1.1, shelves = 4, height = 1.6): THREE.Group => {
  const g = new THREE.Group();
  g.add(boxMesh(width, height, 0.03, wood, 0, height / 2, -0.15));
  [-1, 1].forEach((s) => g.add(boxMesh(0.04, height, 0.32, wood, s * (width / 2 - 0.02), height / 2, 0)));
  g.add(boxMesh(width, 0.04, 0.34, wood, 0, height - 0.02, 0));
  g.add(boxMesh(width, 0.05, 0.34, wood, 0, 0.025, 0));
  g.add(boxMesh(width + 0.06, 0.05, 0.06, DARK_WOOD, 0, height + 0.02, 0.14));
  const colors = ['#6b2a1e', '#2e4a2a', '#2a3a5e', '#7b5a2a', '#4a2a4a', '#8a3a2a', '#3a5a4a', '#5a4a3a', '#8c6a3c', '#2f2f4f', '#9a7a4a', '#4a6a8a'];
  const pages = mat('#e6dcc2', { roughness: 1 });
  const shelfH = (height - 0.1) / shelves;
  for (let s = 0; s < shelves; s++) {
    const y = 0.05 + s * shelfH;
    if (s > 0) g.add(boxMesh(width - 0.08, 0.025, 0.3, wood, 0, y, 0));
    let x = -width / 2 + 0.06;
    let lean = 0;
    while (x < width / 2 - 0.08) {
      const w = 0.025 + Math.random() * 0.03, h = shelfH * (0.55 + Math.random() * 0.35), d = 0.18 + Math.random() * 0.06;
      if (Math.random() < 0.12 && x < width / 2 - 0.3) {
        // a little stack lying on its side
        for (let k = 0; k < 3; k++) {
          const book = boxMesh(d, w, 0.16, mat(colors[Math.floor(Math.random() * colors.length)], { roughness: 0.8 }), x + d / 2, y + 0.013 + k * w, 0.02);
          book.rotation.y = (Math.random() - 0.5) * 0.2;
          g.add(book);
        }
        x += d + 0.03;
        continue;
      }
      const book = new THREE.Group();
      book.add(boxMesh(w, h, d, mat(colors[Math.floor(Math.random() * colors.length)], { roughness: 0.8 }), 0, h / 2, 0));
      book.add(boxMesh(w * 0.7, h * 0.92, d * 0.9, pages, 0, h / 2, 0.03));
      if (Math.random() < 0.5) book.add(boxMesh(w + 0.002, 0.004, d * 0.6, BRASS, 0, h * 0.8, 0));
      book.position.set(x + w / 2, y + 0.013, 0.01);
      if (Math.random() < 0.15) { lean = 0.18; }
      book.rotation.z = lean ? -lean : 0;
      if (lean) lean = 0;
      g.add(book);
      x += w + 0.004;
    }
  }
  shadowed(g, true, true);
  return mergeByMaterial(g);
};

/** The brick fireplace with its wide hood, a kettle on the crane, fire irons and a log basket. Set against -z, opening to +z. */
export const fireplace = (brickMat: THREE.Material): THREE.Group => {
  const g = new THREE.Group();
  const dark = mat('#15100c', { roughness: 1 });
  // the firebox between two piers, with an arched opening
  g.add(slab(0.5, 1.1, 0.6, brickMat, -0.75, 0.55, 0), slab(0.5, 1.1, 0.6, brickMat, 0.75, 0.55, 0));
  g.add(slab(2.0, 0.45, 0.6, brickMat, 0, 1.325, 0));
  g.add(slab(1.0, 1.1, 0.05, dark, 0, 0.55, -0.27), slab(0.05, 1.1, 0.55, dark, -0.49, 0.55, 0), slab(0.05, 1.1, 0.55, dark, 0.49, 0.55, 0));
  const arch = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.09, 8, 24, Math.PI), brickMat);
  arch.position.set(0, 0.82, 0.3);
  g.add(arch);
  // the hood: a brick canopy that leans in to the chimney
  const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.15, 0.9, 4, 1, true), brickMat);
  hood.rotation.y = Math.PI / 4;
  hood.position.set(0, 2.0, 0.05);
  hood.scale.set(1.3, 1, 0.55);
  g.add(hood);
  g.add(slab(0.9, 0.6, 0.6, brickMat, 0, 2.75, -0.05));
  // the mantel shelf, with brackets
  g.add(boxMesh(2.2, 0.07, 0.5, OAK, 0, 1.58, 0.2));
  [-0.9, 0.9].forEach((x) => g.add(boxMesh(0.08, 0.14, 0.3, OAK, x, 1.48, 0.25)));
  // the hearth stone and a brass fender
  g.add(slab(2.2, 0.04, 0.9, mat('#6a6058', { roughness: 1 }), 0, 0.03, 0.7));
  const fender = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.015, 8, 24, Math.PI), BRASS);
  fender.rotation.x = Math.PI / 2;
  fender.rotation.z = Math.PI;
  fender.position.set(0, 0.06, 0.4);
  g.add(fender);
  // the crane and kettle
  g.add(cylMesh(0.012, 0.012, 1.0, IRON, -0.38, 0.5, 0, 6));
  g.add(boxMesh(0.5, 0.015, 0.015, IRON, -0.15, 0.95, 0));
  const kettle = turned([[0.06, 0], [0.1, 0.04], [0.11, 0.12], [0.06, 0.18], [0.04, 0.2]], IRON, 14);
  kettle.position.set(0.05, 0.6, 0);
  g.add(kettle);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.008, 6, 16, Math.PI), IRON);
  handle.position.set(0.05, 0.8, 0);
  g.add(handle);
  g.add(cylMesh(0.004, 0.004, 0.15, IRON, 0.05, 0.88, 0, 4));
  const spout = cylMesh(0.012, 0.02, 0.14, IRON, 0.17, 0.72, 0, 8);
  spout.rotation.z = -0.9;
  g.add(spout);
  // fire irons leaning in the corner, and a basket of logs
  [0, 0.05, 0.1].forEach((dx, i) => {
    const iron = cylMesh(0.008, 0.008, 0.7, IRON, 1.15 + dx, 0.36, 0.35 + dx, 6);
    iron.rotation.z = 0.2 + i * 0.05;
    g.add(iron);
  });
  const basket = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2 + i * 0.012, 0.012, 6, 20), mat('#a07a44', { roughness: 1 }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.03 + i * 0.05;
    basket.add(ring);
  }
  basket.add(cylMesh(0.2, 0.2, 0.02, mat('#8a6a3a'), 0, 0.02, 0, 16));
  for (let i = 0; i < 5; i++) {
    const log = cylMesh(0.04, 0.045, 0.34, mat('#5a3a22', { roughness: 1 }), (i - 2) * 0.06, 0.25 + (i % 2) * 0.05, 0, 8);
    log.rotation.set(0.3, 0, 0.2 + i * 0.1);
    basket.add(log);
  }
  basket.position.set(-1.35, 0, 0.5);
  g.add(basket);
  shadowed(g);
  return g;
};

/** The iron chandelier of the entrance hall: a ring on three chains, candles round it. */
export const ironChandelier = (count = 8): THREE.Group => {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.025, 8, 36), IRON);
  ring.rotation.x = Math.PI / 2;
  g.add(ring);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    g.add(cylMesh(0.03, 0.035, 0.025, IRON, Math.cos(a) * 0.42, 0.015, Math.sin(a) * 0.42, 10));
    const c = candle(0.1);
    c.position.set(Math.cos(a) * 0.42, 0.025, Math.sin(a) * 0.42);
    g.add(c);
  }
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const chain = cylMesh(0.006, 0.006, 0.62, IRON, Math.cos(a) * 0.21, 0.32, Math.sin(a) * 0.21, 4);
    chain.rotation.z = Math.cos(a) * 0.6;
    chain.rotation.x = -Math.sin(a) * 0.6;
    g.add(chain);
  }
  g.add(cylMesh(0.01, 0.01, 0.3, IRON, 0, 0.75, 0, 6));
  return g;
};

/** The hall table: a small table with a bowl of apples, a candle and the day's letters. */
export const hallTable = (wood: THREE.Material): THREE.Group => {
  const g = new THREE.Group();
  g.add(boxMesh(0.9, 0.04, 0.45, wood, 0, 0.78, 0));
  [[-0.38, -0.16], [0.38, -0.16], [-0.38, 0.16], [0.38, 0.16]].forEach(([x, z]) => {
    const leg = turnedLeg(0.76, 0.022, wood);
    leg.position.set(x, 0, z);
    g.add(leg);
  });
  g.add(boxMesh(0.8, 0.08, 0.36, wood, 0, 0.72, 0));
  g.add(boxMesh(0.3, 0.05, 0.02, DARK_WOOD, 0, 0.72, 0.185), sphereMesh(0.012, BRASS, 0, 0.72, 0.2, 8));
  const bowl = turned([[0.06, 0], [0.14, 0.03], [0.17, 0.08], [0.165, 0.09]], mat('#8a6a3a', { roughness: 0.8 }), 18);
  bowl.position.set(-0.22, 0.8, 0);
  g.add(bowl);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    g.add(sphereMesh(0.038, mat(i % 2 ? '#c8402a' : '#9ab83a', { roughness: 0.6 }), -0.22 + Math.cos(a) * 0.07, 0.88 + (i % 2) * 0.02, Math.sin(a) * 0.07, 10));
  }
  for (let i = 0; i < 3; i++) {
    const letter = boxMesh(0.14, 0.004, 0.1, mat('#eadfc4', { roughness: 1 }), 0.2 + i * 0.03, 0.8 + i * 0.005, 0.05 - i * 0.04);
    letter.rotation.y = i * 0.3;
    g.add(letter);
  }
  shadowed(g);
  return g;
};

/** Coat pegs on a board, with a cloak, a hat and a walking stick below. Against -z. */
export const coatPegs = (wood: THREE.Material): THREE.Group => {
  const g = new THREE.Group();
  g.add(boxMesh(1.0, 0.1, 0.03, wood, 0, 1.2, 0));
  [-0.35, -0.12, 0.12, 0.35].forEach((x) => {
    const peg = cylMesh(0.012, 0.016, 0.1, BRASS, x, 1.18, 0.05, 8);
    peg.rotation.x = Math.PI / 2 - 0.3;
    g.add(peg);
  });
  const cloth = mat('#4a5a3a', { roughness: 1 });
  const cloak = turned([[0.02, 0], [0.16, 0.05], [0.22, 0.3], [0.2, 0.5], [0.12, 0.7], [0.03, 0.78]], cloth, 12);
  cloak.position.set(-0.35, 0.42, 0.08);
  cloak.scale.z = 0.55;
  g.add(cloak);
  const hood = sphereMesh(0.1, cloth, -0.35, 1.08, 0.1, 10);
  hood.scale.set(1, 0.6, 0.6);
  g.add(hood);
  const felt = mat('#3e4458', { roughness: 1 });
  const hat = new THREE.Group();
  hat.add(cylMesh(0.2, 0.2, 0.015, felt, 0, 0, 0, 20));
  hat.add(cylMesh(0.01, 0.1, 0.3, felt, 0.02, 0.15, 0, 14));
  hat.position.set(0.12, 1.1, 0.12);
  hat.rotation.x = -0.55;
  g.add(hat);
  const stick = cylMesh(0.012, 0.016, 0.9, OAK, 0.4, 0.45, 0.1, 8);
  stick.rotation.z = -0.12;
  g.add(stick);
  g.add(sphereMesh(0.025, BRASS, 0.455, 0.9, 0.1, 10));
  shadowed(g);
  return g;
};

/** A round window set into a thick wall: brick reveal, oak frame, muntins and a deep sill with a pot. Faces +z (into the room). */
export const roundWindow = (brickMat: THREE.Material, glass: THREE.Material, r = 0.4): THREE.Group => {
  const g = new THREE.Group();
  const reveal = new THREE.Mesh(new THREE.TorusGeometry(r + 0.08, 0.09, 8, 36), brickMat);
  g.add(reveal);
  const frame = new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 8, 36), OAK);
  frame.position.z = 0.05;
  g.add(frame);
  g.add(boxMesh(r * 2, 0.03, 0.03, OAK, 0, 0, 0.05), boxMesh(0.03, r * 2, 0.03, OAK, 0, 0, 0.05));
  const pane = new THREE.Mesh(new THREE.CircleGeometry(r, 32), glass);
  pane.position.z = -0.02;
  g.add(pane);
  g.add(boxMesh(r * 2.4, 0.06, 0.34, OAK, 0, -r - 0.07, 0.1));
  const pot = turned([[0.04, 0], [0.055, 0.08], [0.06, 0.1]], mat('#b86a40', { roughness: 0.9 }), 12);
  pot.position.set(r * 0.6, -r - 0.04, 0.12);
  g.add(pot);
  for (let i = 0; i < 4; i++) g.add(sphereMesh(0.03, mat(i % 2 ? '#c8302a' : '#3a7a2a'), r * 0.6 + (i - 1.5) * 0.03, -r + 0.1 + (i % 2) * 0.03, 0.12, 8));
  shadowed(g, false, true);
  return g;
};

/** A stack of books on the floor or a table. */
export const bookStackDetailed = (n: number): THREE.Group => {
  const g = new THREE.Group();
  const colors = ['#6b2a1e', '#2e4a2a', '#2a3a5e', '#7b5a2a', '#8c6a3c'];
  const pages = mat('#e6dcc2', { roughness: 1 });
  let y = 0;
  for (let i = 0; i < n; i++) {
    const h = 0.03 + Math.random() * 0.025, w = 0.16 + Math.random() * 0.06, d = 0.22 + Math.random() * 0.06;
    const b = new THREE.Group();
    b.add(boxMesh(w, h, d, mat(colors[i % colors.length], { roughness: 0.8 }), 0, h / 2, 0));
    b.add(boxMesh(w * 0.95, h * 0.8, d * 0.92, pages, 0.012, h / 2, 0));
    b.position.set((Math.random() - 0.5) * 0.03, y, (Math.random() - 0.5) * 0.03);
    b.rotation.y = (Math.random() - 0.5) * 0.4;
    g.add(b);
    y += h;
  }
  shadowed(g);
  return mergeByMaterial(g);
};

/** The red book, open on the desk, with its pages. */
export const redBook = (): THREE.Group => {
  const g = new THREE.Group();
  const red = mat('#7a1e18', { roughness: 0.7 });
  g.add(boxMesh(0.46, 0.012, 0.3, red, 0, 0.006, 0));
  g.add(boxMesh(0.04, 0.03, 0.3, red, 0, 0.02, 0));
  const left = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.03, 0.28), mat('#ffffff', { map: parchment(12), roughness: 0.95 }));
  left.position.set(-0.11, 0.027, 0);
  left.rotation.z = 0.04;
  g.add(left);
  const right = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.03, 0.28), mat('#ffffff', { map: parchment(9, 'There and Back Again'), roughness: 0.95 }));
  right.position.set(0.11, 0.027, 0);
  right.rotation.z = -0.04;
  g.add(right);
  // a ribbon
  g.add(boxMesh(0.01, 0.002, 0.34, mat('#c8a040'), 0.02, 0.045, 0.02));
  return g;
};

export { place, bookRow };
