import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

import { BRASS, DARK_WOOD, IRON, OAK, boxMesh, candle, cylMesh, mat, mergeByMaterial, place, shadowed, slab, sphereMesh } from '../build';
import { M } from '../materials';
import { bookRow, parchment, plateFace } from '../textures';
import { brassKnob, closedBook, cushion, draped, jug, paperPile, pegEnd } from './furniture2';

// The furniture of Bag End, built the way the real pieces are: turned legs and stretchers, rails
// pegged through posts, panels in frames, mouldings under table tops, cushions that have been sat
// on. Members are a fifth thicker than life, because hobbits build chunky. Every piece merges
// its still parts by material when it is done, so a chair is three draws and not thirty.

/** Lathe-turned wood: a profile of [radius, height] pairs spun round the y axis. */
export const turned = (profile: [number, number][], material: THREE.Material, segments = 14): THREE.Mesh => {
  const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  const m = new THREE.Mesh(new THREE.LatheGeometry(pts, segments), material);
  m.castShadow = true;
  return m;
};

/** A turned chair or table leg of the given height: a foot, a vase, a long taper and a collar under the seat. */
export const turnedLeg = (h: number, r: number, material: THREE.Material): THREE.Mesh =>
  turned([
    [r * 0.85, 0], [r * 1.15, h * 0.03], [r * 1.15, h * 0.07], [r * 0.75, h * 0.1], [r * 0.95, h * 0.24], [r * 1.3, h * 0.31], [r * 1.3, h * 0.35],
    [r * 0.85, h * 0.41], [r * 0.78, h * 0.6], [r * 1.2, h * 0.68], [r * 1.2, h * 0.72], [r * 0.85, h * 0.78], [r * 0.9, h * 0.93], [r * 1.05, h * 0.96], [r * 1.05, h],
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

const SEAT = 0.44;
const RAKE = 0.09;

/**
 * The frame of a country chair, unmerged so a splat can still be added: turned front legs, back
 * posts that run from the floor to a finial, an H of stretchers, a thick seat with a tied-on
 * cushion, a crest rail and a lower rail. The back rakes a little. Faces +z.
 */
const chairFrame = (wood: THREE.Material, cushionMat: THREE.Material | null): THREE.Group => {
  const g = new THREE.Group();
  const fx = 0.19, fz = 0.18, bx = 0.19, bz = -0.17;
  [-1, 1].forEach((s) => {
    const front = turnedLeg(SEAT - 0.02, 0.026, wood);
    front.position.set(s * fx, 0, fz);
    g.add(front);
    const back = turnedLeg(SEAT - 0.02, 0.026, wood);
    back.position.set(s * bx, 0, bz);
    g.add(back);
    // the post above the seat leans back, ending in a turned finial
    const post = turned([[0.026, 0], [0.03, 0.05], [0.022, 0.09], [0.022, 0.4], [0.028, 0.43], [0.018, 0.46], [0.03, 0.49], [0.024, 0.52], [0.0, 0.545]], wood, 10);
    post.position.set(s * bx, SEAT - 0.025, bz);
    post.rotation.x = -RAKE;
    g.add(post);
  });
  // stretchers: a pair each side, one across the front and one at the back
  [-1, 1].forEach((s) => [0.14, 0.27].forEach((y) => g.add(cylMesh(0.014, 0.014, fz - bz + 0.02, wood, s * fx, y, (fz + bz) / 2, 8).rotateX(Math.PI / 2))));
  g.add(cylMesh(0.014, 0.014, fx * 2, wood, 0, 0.2, fz, 8).rotateZ(Math.PI / 2));
  g.add(cylMesh(0.014, 0.014, bx * 2, wood, 0, 0.2, bz, 8).rotateZ(Math.PI / 2));
  // the seat: a thick plank, a touch wider at the front
  const seat = boxMesh(0.46, 0.045, 0.43, wood, 0, SEAT, 0.005);
  g.add(seat);
  [-1, 1].forEach((s) => g.add(pegEnd(s * fx, SEAT, 0.223)));
  if (cushionMat) {
    const c = cushion(0.37, 0.05, 0.34, cushionMat, mat('#4a1810', { roughness: 1 }), 0.3);
    c.position.set(0, SEAT + 0.022, 0.015);
    g.add(c);
    // tapes tying it to the back posts
    [-1, 1].forEach((s) => g.add(boxMesh(0.018, 0.01, 0.07, cushionMat, s * 0.16, SEAT + 0.03, -0.16)));
  }
  // the rails of the back, raked with the posts
  const rail = (y: number, w: number, h: number, d: number) => {
    const r = boxMesh(w, h, d, wood, 0, SEAT + y, bz - Math.sin(RAKE) * y);
    r.rotation.x = -RAKE;
    return r;
  };
  g.add(rail(0.44, bx * 2, 0.065, 0.032));
  g.add(rail(0.49, 0.2, 0.04, 0.032));
  g.add(rail(0.1, bx * 2, 0.035, 0.026));
  return g;
};

/** A kitchen chair: turned legs, a thick seat, a raked back with a crest rail, stretchers. Faces +z. */
export const chair = (wood: THREE.Material = M.paleOak(), cushion: THREE.Material | null = M.cloth('#8a2a22')): THREE.Group => {
  const g = chairFrame(wood, cushion);
  shadowed(g);
  return mergeByMaterial(g);
};

/** The same chair with a splat between the rails, a heart cut out of it. */
export const chairWithHeart = (wood: THREE.Material = M.paleOak(), cushion: THREE.Material | null = M.cloth('#8a2a22')): THREE.Group => {
  const g = chairFrame(wood, cushion);
  const splatShape = new THREE.Shape();
  splatShape.moveTo(-0.065, 0);
  splatShape.lineTo(0.065, 0);
  splatShape.lineTo(0.095, 0.34);
  splatShape.lineTo(-0.095, 0.34);
  splatShape.closePath();
  const hole = heart(0.038);
  const pts = hole.getPoints(24).map((p) => new THREE.Vector2(p.x, p.y + 0.21));
  splatShape.holes.push(new THREE.Path(pts));
  const splatGeo = new THREE.ExtrudeGeometry(splatShape, { depth: 0.018, bevelEnabled: false });
  splatGeo.translate(0, 0, -0.009);
  const splat = new THREE.Mesh(splatGeo, wood);
  const y0 = 0.115;
  splat.position.set(0, SEAT + y0, -0.17 - Math.sin(RAKE) * y0);
  splat.rotation.x = -RAKE;
  g.add(splat);
  shadowed(g);
  return mergeByMaterial(g);
};

/**
 * A wing-back armchair, sized for a hobbit: a deep seat on bun feet, a loose cushion with a dent,
 * rolled arms that scroll at the front, flared wings and a buttoned back that leans. Faces +z.
 */
export const armchair = (color: string): THREE.Group => {
  const g = new THREE.Group();
  const cloth = M.cloth(color);
  const dark = mat(new THREE.Color(color).multiplyScalar(0.45).getStyle(), { roughness: 1 });
  const piping = mat(new THREE.Color(color).multiplyScalar(1.45).getStyle(), { roughness: 1 });
  // the deck and its skirt
  g.add(boxMesh(0.66, 0.24, 0.6, cloth, 0, 0.22, 0.02));
  g.add(boxMesh(0.68, 0.07, 0.62, dark, 0, 0.11, 0.02));
  [[-0.28, -0.24], [0.28, -0.24], [-0.28, 0.28], [0.28, 0.28]].forEach(([x, z]) => {
    const foot = turned([[0.03, 0], [0.045, 0.015], [0.048, 0.04], [0.038, 0.065], [0.03, 0.09]], DARK_WOOD, 10);
    foot.position.set(x, 0, z);
    g.add(foot);
  });
  const seat = cushion(0.5, 0.13, 0.5, cloth, piping, 0.3);
  seat.position.set(0, 0.335, 0.08);
  g.add(seat);
  // the back leans, its top rolled; the front is pulled in where the buttons are, in three rows,
  // and piped down both edges where the wings meet it
  const back = new THREE.Group();
  back.add(boxMesh(0.56, 0.6, 0.13, cloth, 0, 0.3, -0.015));
  // the front of the back is a padded sheet over the box: it folds back to the box at its
  // edges and is pulled in at each button, so the buttons sit in real dimples
  const sheet = new THREE.PlaneGeometry(0.54, 0.58, 22, 24);
  const sp = sheet.getAttribute('position') as THREE.BufferAttribute;
  const spots: [number, number][] = [[-0.15, -0.1], [0, -0.1], [0.15, -0.1], [-0.075, 0.03], [0.075, 0.03], [-0.15, 0.16], [0, 0.16], [0.15, 0.16]];
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i), y = sp.getY(i);
    const edge = Math.min(0.27 - Math.abs(x), 0.29 - Math.abs(y));
    const t = Math.max(0, Math.min(1, 1 - edge / 0.05));
    const fold = 0.031 * t * t * (3 - 2 * t);
    let k = 0;
    for (const [sx, sy] of spots) k += Math.exp(-((x - sx) ** 2 + (y - sy) ** 2) / 0.0011);
    sp.setZ(i, -fold - Math.min(1, k) * 0.028);
  }
  sheet.computeVertexNormals();
  const front = new THREE.Mesh(sheet, cloth);
  front.position.set(0, 0.3, 0.081);
  back.add(front);
  spots.forEach(([sx, sy]) => back.add(sphereMesh(0.012, dark, sx, 0.3 + sy, 0.081 - 0.024, 8)));
  [-1, 1].forEach((s) => back.add(cylMesh(0.007, 0.007, 0.58, piping, s * 0.272, 0.3, 0.078, 6)));
  back.add(cylMesh(0.085, 0.085, 0.56, cloth, 0, 0.6, 0, 12).rotateZ(Math.PI / 2));
  back.position.set(0, 0.32, -0.2);
  back.rotation.x = -0.14;
  g.add(back);
  // wings and arms
  [-1, 1].forEach((s) => {
    const wing = boxMesh(0.11, 0.46, 0.26, cloth, 0, 0, 0);
    wing.position.set(s * 0.305, 0.78, -0.1);
    wing.rotation.set(-0.14, -s * 0.3, 0);
    g.add(wing);
    g.add(boxMesh(0.13, 0.2, 0.5, cloth, s * 0.3, 0.43, 0.03));
    g.add(cylMesh(0.075, 0.075, 0.5, cloth, s * 0.3, 0.53, 0.03, 12).rotateX(Math.PI / 2));
    g.add(sphereMesh(0.075, cloth, s * 0.3, 0.53, 0.28, 12));
    g.add(cylMesh(0.055, 0.055, 0.008, dark, s * 0.3, 0.53, 0.352, 12).rotateX(Math.PI / 2));
  });
  shadowed(g);
  return mergeByMaterial(g);
};

/**
 * A writing desk: turned legs with an H-stretcher, three drawers with brass knobs, a moulded top
 * with a leather writing surface, and a gallery of pigeon-holes along the back stuffed with letters.
 * It comes with its own clutter: leaning piles of paper, two closed books, a map half off the edge.
 * Faces +z (the chair side); the top surface is at 0.76.
 */
export const writingDesk = (wood: THREE.Material): THREE.Group => {
  const g = new THREE.Group();
  const leather = mat('#2e4634', { roughness: 0.65 });
  g.add(boxMesh(1.5, 0.04, 0.8, wood, 0, 0.74, 0));
  // the moulding under the top: two steps, the lower one darker
  g.add(boxMesh(1.53, 0.014, 0.83, wood, 0, 0.727, 0));
  g.add(boxMesh(1.55, 0.012, 0.85, DARK_WOOD, 0, 0.715, 0));
  g.add(boxMesh(0.74, 0.006, 0.44, leather, 0, 0.762, 0.07));
  [[-0.68, -0.34], [0.68, -0.34], [-0.68, 0.34], [0.68, 0.34]].forEach(([x, z]) => {
    const leg = turnedLeg(0.7, 0.036, wood);
    leg.position.set(x, 0, z);
    g.add(leg);
  });
  [-0.68, 0.68].forEach((x) => g.add(boxMesh(0.04, 0.035, 0.64, wood, x, 0.14, 0)));
  g.add(boxMesh(1.32, 0.035, 0.04, wood, 0, 0.14, 0));
  // the apron, and three drawers facing the chair, each proud of it with a knob
  g.add(boxMesh(1.42, 0.14, 0.72, wood, 0, 0.64, 0));
  [-0.45, 0, 0.45].forEach((x) => {
    g.add(boxMesh(0.38, 0.1, 0.03, DARK_WOOD, x, 0.64, 0.365));
    g.add(brassKnob(x, 0.64, 0.38));
  });
  g.add(pegEnd(-0.68, 0.64, 0.375), pegEnd(0.68, 0.64, 0.375));
  // the gallery along the back: a shelf over seven pigeon-holes
  g.add(boxMesh(1.5, 0.24, 0.025, wood, 0, 0.88, -0.385));
  g.add(boxMesh(1.52, 0.03, 0.15, wood, 0, 1.0, -0.325));
  g.add(boxMesh(1.54, 0.014, 0.17, DARK_WOOD, 0, 1.02, -0.325));
  for (let i = -3; i <= 3; i++) g.add(boxMesh(0.015, 0.23, 0.125, DARK_WOOD, i * 0.21, 0.875, -0.325));
  [-0.745, 0.745].forEach((x) => g.add(boxMesh(0.02, 0.24, 0.14, wood, x, 0.88, -0.33)));
  const paper = mat('#eadfc4', { roughness: 1 });
  for (let i = 0; i < 5; i++) {
    const letter = boxMesh(0.12, 0.09, 0.004, paper, -0.53 + i * 0.21 + (i % 2) * 0.03 - 0.1 * (i === 3 ? 1 : 0), 0.81, -0.3 + (i % 3) * 0.01);
    letter.rotation.z = (i % 2 ? 1 : -1) * 0.15;
    g.add(letter);
  }
  [-0.63, 0.21].forEach((x) => g.add(cylMesh(0.014, 0.014, 0.11, mat('#d9c8a0', { roughness: 0.9 }), x, 0.775, -0.33, 8).rotateX(Math.PI / 2)));
  g.add(boxMesh(0.03, 0.15, 0.1, mat('#2e4a2a', { roughness: 0.8 }), 0.66, 0.835, -0.33));
  // the clutter on top
  const pileA = paperPile(16, 0.21, 0.28, 0.015);
  pileA.position.set(0.6, 0.76, -0.12);
  pileA.rotation.y = -0.2;
  g.add(pileA);
  const pileB = paperPile(8, 0.2, 0.26, -0.02);
  pileB.position.set(-0.6, 0.76, 0.08);
  pileB.rotation.y = 0.35;
  g.add(pileB);
  const bookA = closedBook(0.18, 0.045, 0.24, '#2e4a2a');
  bookA.position.set(0.62, 0.76, 0.28);
  bookA.rotation.y = 0.12;
  g.add(bookA);
  const bookB = closedBook(0.15, 0.035, 0.2, '#5a4a3a');
  bookB.position.set(0.63, 0.805, 0.3);
  bookB.rotation.y = -0.3;
  g.add(bookB);
  const map = draped(0.3, 0.24, 0.5);
  map.position.set(-0.675, 0.762, -0.19);
  map.rotation.y = Math.PI + 0.1;
  g.add(map);
  shadowed(g);
  return mergeByMaterial(g);
};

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

/** A long refectory table on shaped trestles, a stretcher tusk-tenoned through them, a bench either side. Runs along x; the top is at 0.77. */
export const longTable = (wood: THREE.Material, length = 3): THREE.Group => {
  const g = new THREE.Group();
  g.add(boxMesh(length, 0.06, 0.8, wood, 0, 0.74, 0));
  g.add(boxMesh(length - 0.1, 0.03, 0.74, DARK_WOOD, 0, 0.705, 0));
  [-1, 1].forEach((s) => {
    const x = s * (length / 2 - 0.4);
    const end = trestleEnd(0.78, 0.69, 0.1, wood);
    end.position.set(x, 0, 0);
    g.add(end);
    g.add(pegEnd(x + 0.051, 0.66, 0.2).rotateY(Math.PI / 2), pegEnd(x + 0.051, 0.66, -0.2).rotateY(Math.PI / 2));
    // the tusk through the trestle, wedged on the outside
    g.add(boxMesh(0.03, 0.14, 0.03, DARK_WOOD, x + s * 0.09, 0.2, 0));
  });
  g.add(boxMesh(length - 0.6, 0.08, 0.1, wood, 0, 0.2, 0));
  [-1, 1].forEach((s) => {
    const bench = new THREE.Group();
    bench.add(boxMesh(length - 0.4, 0.05, 0.3, wood, 0, 0.42, 0));
    [-1, 1].forEach((e) => {
      const end = trestleEnd(0.28, 0.395, 0.07, wood);
      end.position.set(e * (length / 2 - 0.55), 0, 0);
      bench.add(end);
    });
    bench.add(boxMesh(length - 1.2, 0.05, 0.06, wood, 0, 0.14, 0));
    bench.position.z = s * 0.68;
    g.add(bench);
  });
  shadowed(g);
  return mergeByMaterial(g);
};

/** A plate, standing on its edge or lying flat. */
export const plate = (rim = '#2f5aa0', r = 0.09): THREE.Mesh => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.8, 0.008, 24), [mat('#f2ead8', { roughness: 0.5 }), mat('#ffffff', { map: plateFace(rim), roughness: 0.5 }), mat('#f2ead8', { roughness: 0.5 })]);
  return m;
};

const plateMats = new Map<string, THREE.Material>();
/** A plate of one material, so a dresser-full of them merges into a draw per rim colour. */
const shelfPlate = (rim: string, r: number): THREE.Mesh => {
  let m = plateMats.get(rim);
  if (!m) {
    m = mat('#ffffff', { map: plateFace(rim), roughness: 0.5 });
    plateMats.set(rim, m);
  }
  const p = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.82, 0.008, 24), m);
  p.castShadow = true;
  return p;
};

/** A board with a scalloped lower edge, in the xy plane, for the cornice of the dresser. */
const scallop = (w: number, h: number, n: number, thick: number, material: THREE.Material): THREE.Mesh => {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, h);
  s.lineTo(w / 2, h);
  s.lineTo(w / 2, h * 0.5);
  const step = w / n;
  for (let i = n - 1; i >= 0; i--) s.absarc(-w / 2 + (i + 0.5) * step, h * 0.5, step / 2, 0, Math.PI, true);
  s.lineTo(-w / 2, h);
  const geo = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false });
  geo.translate(0, 0, -thick / 2);
  const m = new THREE.Mesh(geo, material);
  m.castShadow = true;
  return m;
};

/** A dresser: panelled cupboards and two drawers below, three railed shelves of plates and jugs above, a scalloped cornice. Back against -z. */
export const dresser = (wood: THREE.Material): THREE.Group => {
  const g = new THREE.Group();
  const panel = M.darkOak();
  // the base: carcass on a plinth, two fielded doors, two drawers, a counter
  g.add(boxMesh(1.6, 0.84, 0.5, wood, 0, 0.5, 0));
  g.add(boxMesh(1.62, 0.09, 0.52, DARK_WOOD, 0, 0.045, 0));
  g.add(boxMesh(1.68, 0.045, 0.58, wood, 0, 0.935, 0.0));
  g.add(boxMesh(1.7, 0.012, 0.6, DARK_WOOD, 0, 0.91, 0));
  [-0.39, 0.39].forEach((x) => {
    g.add(boxMesh(0.68, 0.58, 0.025, wood, x, 0.4, 0.255));
    g.add(boxMesh(0.5, 0.4, 0.016, panel, x, 0.4, 0.268));
    g.add(brassKnob(x - Math.sign(x) * 0.27, 0.42, 0.268, 0.016));
    g.add(boxMesh(0.68, 0.15, 0.025, wood, x, 0.8, 0.255));
    g.add(boxMesh(0.56, 0.08, 0.012, panel, x, 0.8, 0.262));
    g.add(brassKnob(x - 0.18, 0.8, 0.268), brassKnob(x + 0.18, 0.8, 0.268));
  });
  // the shelves above: a back board, sides, three shelves each with a plate rail, a cornice
  g.add(boxMesh(1.6, 1.14, 0.03, wood, 0, 1.52, -0.22));
  [-0.785, 0.785].forEach((x) => g.add(boxMesh(0.035, 1.14, 0.26, wood, x, 1.52, -0.1)));
  const rims = ['#2f5aa0', '#e6dcc2', '#8a2a22', '#2f5aa0', '#3f7a2a', '#e6dcc2', '#b8862a'];
  const standPlate = (rim: string, r: number, x: number, shelfY: number) => {
    const p = shelfPlate(rim, r);
    p.position.set(x, shelfY + 0.015 + r * 0.97, -0.2 + r * 0.22);
    p.rotation.x = Math.PI / 2 + 0.22;
    g.add(p);
  };
  [1.2, 1.5, 1.8].forEach((y, row) => {
    g.add(boxMesh(1.54, 0.03, 0.24, wood, 0, y, -0.11));
    g.add(cylMesh(0.008, 0.008, 1.54, DARK_WOOD, 0, y + 0.05, -0.05, 6).rotateZ(Math.PI / 2));
    if (row === 0) {
      [-0.42, -0.14, 0.14, 0.42].forEach((x, i) => standPlate(rims[(i * 2) % rims.length], i === 2 ? 0.095 : 0.11, x, y));
      const j = jug('#4a6a8a', 0.2);
      j.position.set(-0.68, y + 0.015, -0.1);
      g.add(j);
      const bowl = turned([[0.05, 0], [0.09, 0.02], [0.1, 0.06], [0.095, 0.07]], mat('#c8a040', { roughness: 0.5 }), 16);
      bowl.position.set(0.68, y + 0.015, -0.1);
      g.add(bowl);
    } else if (row === 1) {
      [-0.64, -0.35, -0.06, 0.23, 0.52].forEach((x, i) => standPlate(rims[(i + 3) % rims.length], i % 3 === 1 ? 0.105 : 0.085, x, y));
      const j = jug('#3f6a3a', 0.15);
      j.position.set(0.71, y + 0.015, -0.1);
      j.rotation.y = -0.4;
      g.add(j);
    } else {
      [-0.625, -0.375, -0.125, 0.125, 0.375, 0.625].forEach((x, i) => standPlate(rims[(i + 1) % rims.length], i % 3 === 2 ? 0.085 : 0.07, x, y));
      // cups hung by their handles from the shelf above the middle row
      [-0.45, -0.15, 0.15, 0.45].forEach((x) => {
        g.add(cylMesh(0.002, 0.002, 0.02, BRASS, x, y - 0.025, -0.03, 4));
        const cup = turned([[0.025, 0], [0.032, 0.02], [0.034, 0.055], [0.036, 0.06]], mat('#f2ead8', { roughness: 0.5 }), 12);
        cup.position.set(x, y - 0.095, -0.03);
        g.add(cup);
      });
    }
  });
  g.add(scallop(1.58, 0.1, 9, 0.02, wood).translateY(2.0).translateZ(0.02));
  g.add(boxMesh(1.72, 0.07, 0.1, DARK_WOOD, 0, 2.1, -0.02));
  g.add(boxMesh(1.66, 0.03, 0.3, wood, 0, 2.08, -0.1));
  // jugs and a crock on the counter
  const j1 = jug('#c8a040', 0.22);
  j1.position.set(-0.55, 0.958, 0.05);
  j1.rotation.y = 0.5;
  g.add(j1);
  const j2 = jug('#8a3a2a', 0.17);
  j2.position.set(0.55, 0.958, 0.02);
  j2.rotation.y = -0.8;
  g.add(j2);
  const crock = turned([[0.06, 0], [0.075, 0.02], [0.08, 0.14], [0.065, 0.17], [0.068, 0.18]], mat('#8a7a5a', { roughness: 0.7 }), 14);
  crock.position.set(0.1, 0.958, -0.1);
  g.add(crock);
  shadowed(g);
  return mergeByMaterial(g);
};

const coverMats = new Map<string, THREE.Material>();
/** The cloth of a book's cover, one material per colour, so a shelf of books merges into a draw per colour. */
const cover = (color: string): THREE.Material => {
  let m = coverMats.get(color);
  if (!m) {
    m = mat(color, { roughness: 0.8 });
    coverMats.set(color, m);
  }
  return m;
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
          const book = boxMesh(d, w, 0.16, cover(colors[Math.floor(Math.random() * colors.length)]), x + d / 2, y + 0.013 + k * w, 0.02);
          book.rotation.y = (Math.random() - 0.5) * 0.2;
          g.add(book);
        }
        x += d + 0.03;
        continue;
      }
      const book = new THREE.Group();
      book.add(boxMesh(w, h, d, cover(colors[Math.floor(Math.random() * colors.length)]), 0, h / 2, 0));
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

/**
 * The parlour fireplace as the film has it: a wide brick arch between two piers under a heavy
 * timber mantel, a plastered chimney breast above with a beam across it, a sooted firebox with
 * an iron grate, the kettle on its crane, fire irons and a basket of logs. Set against -z,
 * opening to +z; the mantel shelf top is at 1.615.
 */
export const fireplace = (brickMat: THREE.Material): THREE.Group => {
  const g = new THREE.Group();
  const soot = (brickMat as THREE.MeshStandardMaterial).clone();
  soot.color = new THREE.Color('#3a2c24');
  soot.roughness = 1;
  const plaster = M.plaster("#c9a670");
  // piers, the arch and the lintel over it
  g.add(slab(0.5, 1.45, 0.6, brickMat, -0.75, 0.725, 0), slab(0.5, 1.45, 0.6, brickMat, 0.75, 0.725, 0));
  g.add(slab(1.0, 0.16, 0.6, brickMat, 0, 1.37, 0));
  // the spandrels either side of the arch, so the ring sits on brick and not on the dark of the firebox
  g.add(slab(0.1, 0.5, 0.6, brickMat, -0.45, 1.1, 0), slab(0.1, 0.5, 0.6, brickMat, 0.45, 1.1, 0));
  const arch = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.085, 8, 28, Math.PI), brickMat);
  arch.position.set(0, 0.82, 0.3);
  g.add(arch);
  // the firebox, black with soot
  g.add(slab(1.0, 1.3, 0.05, soot, 0, 0.65, -0.27), slab(0.05, 1.3, 0.55, soot, -0.49, 0.65, 0), slab(0.05, 1.3, 0.55, soot, 0.49, 0.65, 0));
  g.add(slab(1.0, 0.1, 0.55, soot, 0, 1.25, 0));
  // the grate: a basket of bars on four legs
  [-0.22, -0.11, 0, 0.11, 0.22].forEach((x) => g.add(cylMesh(0.008, 0.008, 0.2, IRON, x, 0.14, 0.18, 6)));
  [0.06, 0.24].forEach((y) => g.add(cylMesh(0.009, 0.009, 0.56, IRON, 0, y, 0.18, 6).rotateZ(Math.PI / 2)));
  [-0.27, 0.27].forEach((x) => [0.06, 0.24].forEach((y) => g.add(cylMesh(0.009, 0.009, 0.3, IRON, x, y, 0.03, 6).rotateX(Math.PI / 2))));
  [[-0.27, -0.12], [0.27, -0.12], [-0.27, 0.18], [0.27, 0.18]].forEach(([x, z]) => g.add(cylMesh(0.01, 0.012, 0.06, IRON, x, 0.03, z, 6)));
  g.add(slab(0.54, 0.01, 0.28, IRON, 0, 0.06, 0.03));
  // the mantel: a beam on corbels, a shelf on the beam
  g.add(boxMesh(2.2, 0.14, 0.28, OAK, 0, 1.51, 0.2));
  g.add(boxMesh(2.3, 0.035, 0.48, OAK, 0, 1.5975, 0.09));
  g.add(boxMesh(2.32, 0.012, 0.5, DARK_WOOD, 0, 1.575, 0.09));
  [-0.95, 0.95].forEach((x) => g.add(boxMesh(0.12, 0.2, 0.2, OAK, x, 1.35, 0.3)));
  [-1.0, -0.5, 0.5, 1.0].forEach((x) => g.add(pegEnd(x, 1.51, 0.341)));
  // the chimney breast: ochre plaster with a timber beam across the top, set back from the
  // front of the shelf so a clock and candles can stand on it
  g.add(slab(2.0, 0.6, 0.4, plaster, 0, 1.9, -0.1));
  g.add(boxMesh(2.2, 0.12, 0.16, OAK, 0, 2.24, 0.07));
  [-0.95, 0.95].forEach((x) => g.add(boxMesh(0.1, 0.6, 0.06, OAK, x, 1.9, 0.1)));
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
  g.add(cylMesh(0.008, 0.008, 0.42, IRON, -0.24, 0.8, 0, 5).rotateZ(0.75));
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
  // fire irons in a stand, and a basket of logs
  g.add(cylMesh(0.05, 0.055, 0.015, IRON, 1.18, 0.0075, 0.4, 10));
  [0, 0.05, 0.1].forEach((dx, i) => {
    const iron = cylMesh(0.008, 0.008, 0.7, IRON, 1.15 + dx, 0.36, 0.35 + dx, 6);
    iron.rotation.z = 0.2 + i * 0.05;
    g.add(iron);
    g.add(sphereMesh(0.014, BRASS, 1.15 + dx - Math.sin(0.2 + i * 0.05) * 0.35, 0.36 + Math.cos(0.2 + i * 0.05) * 0.35, 0.35 + dx, 6));
  });
  const basket = new THREE.Group();
  const wicker = mat('#a07a44', { roughness: 1 });
  for (let i = 0; i < 6; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2 + i * 0.012, 0.012, 6, 20), wicker);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.03 + i * 0.05;
    basket.add(ring);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    basket.add(cylMesh(0.008, 0.008, 0.3, wicker, Math.cos(a) * 0.23, 0.15, Math.sin(a) * 0.23, 5).rotateX(Math.cos(a) * -0.1).rotateZ(Math.sin(a) * 0.1));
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
  return mergeByMaterial(g);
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
  return mergeByMaterial(g);
};

/** The hall table: turned legs on an H-stretcher, a drawer, a bowl of apples and the day's letters. The top is at 0.80. */
export const hallTable = (wood: THREE.Material): THREE.Group => {
  const g = new THREE.Group();
  g.add(boxMesh(0.9, 0.04, 0.45, wood, 0, 0.78, 0));
  g.add(boxMesh(0.93, 0.012, 0.48, DARK_WOOD, 0, 0.757, 0));
  [[-0.38, -0.16], [0.38, -0.16], [-0.38, 0.16], [0.38, 0.16]].forEach(([x, z]) => {
    const leg = turnedLeg(0.76, 0.026, wood);
    leg.position.set(x, 0, z);
    g.add(leg);
  });
  [-0.38, 0.38].forEach((x) => g.add(cylMesh(0.014, 0.014, 0.3, wood, x, 0.14, 0, 8).rotateX(Math.PI / 2)));
  g.add(cylMesh(0.014, 0.014, 0.74, wood, 0, 0.14, 0, 8).rotateZ(Math.PI / 2));
  g.add(boxMesh(0.8, 0.09, 0.36, wood, 0, 0.715, 0));
  g.add(boxMesh(0.3, 0.06, 0.02, DARK_WOOD, 0, 0.715, 0.185), brassKnob(0, 0.715, 0.19, 0.012));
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
  return mergeByMaterial(g);
};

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

/** Coat pegs on a board, with a hooded cloak, a scarf, a hat and a walking stick below. Against -z. */
export const coatPegs = (wood: THREE.Material): THREE.Group => {
  const g = new THREE.Group();
  g.add(boxMesh(1.0, 0.1, 0.03, wood, 0, 1.2, 0));
  [-0.35, -0.12, 0.12, 0.35].forEach((x) => {
    const peg = cylMesh(0.012, 0.016, 0.1, BRASS, x, 1.18, 0.05, 8);
    peg.rotation.x = Math.PI / 2 - 0.3;
    g.add(peg);
  });
  const cloth = mat('#4a5a3a', { roughness: 1 });
  const cloak = folded(turned([[0.02, 0], [0.19, 0.02], [0.24, 0.3], [0.2, 0.55], [0.11, 0.74], [0.03, 0.8]], cloth, 28), 9, 0.1, 0.8);
  cloak.position.set(-0.35, 0.4, 0.08);
  cloak.scale.z = 0.5;
  g.add(cloak);
  const hood = sphereMesh(0.11, cloth, -0.35, 1.1, 0.1, 12);
  hood.scale.set(1, 0.7, 0.7);
  g.add(hood);
  g.add(sphereMesh(0.018, BRASS, -0.35, 1.16, 0.15, 8));
  const scarf = boxMesh(0.07, 0.55, 0.015, M.cloth('#7a2e22'), -0.1, 0.9, 0.07);
  scarf.rotation.z = 0.05;
  g.add(scarf);
  g.add(boxMesh(0.07, 0.4, 0.015, M.cloth('#7a2e22'), -0.14, 0.97, 0.085).rotateZ(-0.08));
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
  return mergeByMaterial(g);
};

/** A round window set into a thick wall: brick reveal, oak frame, muntins and a deep sill with a pot. Faces +z (into the room). */
export const roundWindow = (brickMat: THREE.Material, glass: THREE.Material, r = 0.4): THREE.Group => {
  // the window sits in the deep splayed embrasure the shell builds round it, on that embrasure's
  // wide sill: here only the oak frame in the wall's face, the pane, and a pot on the sill
  const g = new THREE.Group();
  void brickMat;
  const frame = new THREE.Mesh(new THREE.TorusGeometry(r + 0.045, 0.06, 10, 48), OAK);
  frame.position.z = 0.01;
  g.add(frame);
  const inner = new THREE.Mesh(new THREE.TorusGeometry(r, 0.03, 8, 40), OAK);
  inner.position.z = 0.04;
  g.add(inner);
  g.add(boxMesh(r * 2, 0.03, 0.03, OAK, 0, 0, 0.05), boxMesh(0.03, r * 2, 0.03, OAK, 0, 0, 0.05));
  const pane = new THREE.Mesh(new THREE.CircleGeometry(r, 32), glass);
  pane.position.z = -0.02;
  g.add(pane);
  const pot = turned([[0.04, 0], [0.055, 0.08], [0.06, 0.1]], mat('#b86a40', { roughness: 0.9 }), 12);
  pot.position.set(r * 0.75, -r - 0.12, 0.16);
  g.add(pot);
  for (let i = 0; i < 4; i++) g.add(sphereMesh(0.03, mat(i % 2 ? '#c8302a' : '#3a7a2a'), r * 0.75 + (i - 1.5) * 0.03, -r + 0.02 + (i % 2) * 0.03, 0.16, 8));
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
    b.add(boxMesh(w, h, d, cover(colors[i % colors.length]), 0, h / 2, 0));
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
