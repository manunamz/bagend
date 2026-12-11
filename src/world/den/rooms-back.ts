import * as THREE from 'three';

import { BRASS, DARK_WOOD, IRON, boxMesh, candlestick, contactShadow, cylMesh, lantern, mat, mergeByMaterial, pipe, shadowed, sphereMesh } from '../build';
import { M } from '../materials';
import { braidedRug, contractSheet, parlourRug, runnerRug } from '../textures';
import { box, post } from '../types';
import { RoomCtx } from './ctx';
import { bottle, clothJar, crock, framedPicture, hood, mantelClock, onionString, ovalPortrait, sconce, smallChest, tapestry, tin, wallPlate } from './decor';
import { bottleBin, bottleRack, bracketLantern, cobweb, crate, eggBowl, fireIrons, jugAndMug, ladder, lidJar, logBasket, pack, pegCloak, pointedHat, ratHole, sideTable, spilledBasket, wallHooks } from './decor2';
import { armchair, bookcase, coatPegs, fireplace, hallTable, ironChandelier, plate, turned } from './furniture';
import { basket, cask, cheeseWheel, cushion, decanter, footstool, hamJoint, jug, loaf, longcaseClock, paperPile, pie, pipeStand, sausageString, sideboard, teaTray } from './furniture2';
import { bookHeap, boots, candleLantern, flourSack, framedMap, garlicString, hearthRug, kilimRug, letters, loosePillow, openBook, plantStand, pottedPlant, roundRug, rug, stool } from './furniture3';
import { T } from './plan';

// The rooms behind the front ones: the east hall and the atrium, the pantry and the cellars beyond
// it, the oak hall and the smoking room, and the west hall to the back door. Each is crowded the
// way the film's rooms are: a life's worth of things in every bay, and a clear walk through.

/**
 * Gives the meshes of a group one material per look. The shared builders make a fresh material
 * each time they are called, so twenty crocks are twenty materials and merge into twenty draws;
 * two standard materials that are alike in everything that shows are made the same one here,
 * and the merge after it collapses them.
 */
const unify = (group: THREE.Object3D): THREE.Object3D => {
  const seen = new Map<string, THREE.Material>();
  group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || Array.isArray(m.material) || m.name) return;
    const mt = m.material as THREE.MeshStandardMaterial;
    if (!mt.isMeshStandardMaterial || mt.map || mt.normalMap || mt.emissiveMap || mt.alphaMap) return;
    const key = [mt.color.getHex(), mt.roughness, mt.metalness, mt.opacity, mt.transparent, mt.side, mt.emissive.getHex(), mt.emissiveIntensity, mt.alphaTest, mt.depthWrite, mt.flatShading, mt.vertexColors].join('|');
    const had = seen.get(key);
    if (had) m.material = had;
    else seen.set(key, mt);
  });
  return group;
};

/** Puts a room's still clutter in the scene as a few merged draws, every flame in it registered first. */
const settle = (d: RoomCtx, still: THREE.Group): void => {
  still.traverse((o) => { if (o.name === 'flame') d.flames.push(o); });
  shadowed(still);
  unify(still);
  d.scene.add(mergeByMaterial(still));
};

/** Puts a thing in the scene on its own, so it can be looked at. */
const placed = <O extends THREE.Object3D>(d: RoomCtx, o: O, x: number, y: number, z: number, ry = 0): O => {
  o.position.set(x, y, z);
  o.rotation.y = ry;
  o.traverse((c) => { if (c.name === 'flame') d.flames.push(c); });
  d.scene.add(o);
  return o;
};

/** A small candle light set just before a flame, so the pool sits on the wall beside its sconce and not on it. */
const glow = (d: RoomCtx, x: number, y: number, z: number, intensity = 0.6): void => {
  const light = new THREE.PointLight('#ffb860', intensity, 3.2, 2);
  light.position.set(x, y, z);
  d.scene.add(light);
};

/**
 * Stops the shadow passes drawing a room's things. No light that throws shadows reaches the halls,
 * the atrium, the pantry or the cellars, so a caster there costs the fires' shadow maps a draw a
 * frame for nothing; in the smoking room the big pieces keep casting and only the small things
 * stop; what stands within three metres of the fire is given back its shadow by the fire's own rule.
 */
const quiet = (d: RoomCtx, from: number, keepBig = false): void => {
  for (let i = from; i < d.scene.children.length; i++) {
    d.scene.children[i].traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || !m.castShadow) return;
      if (keepBig) {
        const g = m.geometry;
        if (!g.boundingSphere) g.computeBoundingSphere();
        if ((g.boundingSphere?.radius ?? 0) * Math.max(m.scale.x, m.scale.y, m.scale.z) >= 0.3) return;
      }
      m.castShadow = false;
    });
  }
};

/** A plain oak bench against a wall: a thick seat on two slab ends, `len` long along x. */
const wallBench = (wood: THREE.Material, len: number): THREE.Group => {
  const g = new THREE.Group();
  g.add(boxMesh(len, 0.05, 0.36, wood, 0, 0.42, 0));
  [-len / 2 + 0.1, len / 2 - 0.1].forEach((x) => g.add(boxMesh(0.06, 0.4, 0.32, wood, x, 0.2, 0)));
  g.add(boxMesh(len - 0.3, 0.04, 0.05, wood, 0, 0.12, 0));
  shadowed(g);
  return mergeByMaterial(g);
};

/** A seat cushion for a bench, dented where it is sat on. */
const seatCushion = (color: string): THREE.Group => cushion(0.4, 0.06, 0.3, M.cloth(color), mat('#4a1810', { roughness: 1 }), 0.3);

/**
 * The contract: one long sheet of parchment, written close from top to bottom in clauses, lying
 * along +x from the origin, bending over the table's edge at x = 0, falling `drop` to the floor
 * and curling up again at its foot. A ribbon of quads along that path, so it is one piece.
 */
const contractRibbon = (width: number, flat: number, drop: number, curl: number): THREE.Mesh => {
  const tex = contractSheet();
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  const path: THREE.Vector2[] = [];
  const rb = 0.035, rc = 0.055, re = 0.03;
  path.push(new THREE.Vector2(-flat, 0.002), new THREE.Vector2(-flat * 0.5, 0.001), new THREE.Vector2(0, 0));
  for (let i = 1; i <= 5; i++) { const a = (i / 5) * Math.PI / 2; path.push(new THREE.Vector2(rb * Math.sin(a), -rb + rb * Math.cos(a))); }
  path.push(new THREE.Vector2(rb, -(drop - rc)));
  for (let i = 1; i <= 5; i++) { const a = (i / 5) * Math.PI / 2; path.push(new THREE.Vector2(rb + rc - rc * Math.cos(a), -(drop - rc) - rc * Math.sin(a))); }
  const foot = rb + rc + curl;
  path.push(new THREE.Vector2(foot, -drop));
  for (let i = 1; i <= 6; i++) { const a = (i / 6) * Math.PI * 0.8; path.push(new THREE.Vector2(foot + re * Math.sin(a), -drop + re - re * Math.cos(a))); }
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  let len = 0;
  const lens = path.map((p, i) => { if (i > 0) len += p.distanceTo(path[i - 1]); return len; });
  path.forEach((p, i) => {
    pos.push(p.x, p.y, -width / 2, p.x, p.y, width / 2);
    uv.push(0, 1 - lens[i] / len, 1, 1 - lens[i] / len);
    if (i > 0) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat('#ffffff', { map: tex, roughness: 0.9, side: THREE.DoubleSide }));
  m.castShadow = true;
  return m;
};

/**
 * The east hall, from the parlour back to the atrium, the hall a wizard stoops along: a fringed
 * runner, sconces, a bench with a cushion, a side table with the lantern and the post on it, pegs
 * with a cloak and a hat and boots under them, pictures in every bay, and the staff in the corner.
 */
export const easthall = (d: RoomCtx): void => {
  const s = d.scene;
  const from = s.children.length;
  const still = new THREE.Group();
  const back = -6.8 + T / 2, front = -4.8 - T / 2;
  const runner = rug(0.8, 5.6, runnerRug(), '#7a2e22');
  runner.rotation.y = Math.PI / 2;
  runner.position.set(-5.9, 0, -5.8);
  s.add(runner);
  [-5.3, -7.1].forEach((x) => {
    const sc = mergeByMaterial(sconce());
    sc.position.set(x, 1.4, back + 0.006);
    s.add(sc);
    d.flames.push(sc.getObjectByName('flame')!);
    glow(d, x, 1.45, back + 0.14);
  });
  // the pegs by the parlour door: a cloak, a scarf, a hat and a stick, and a pair of boots under them
  const pegs = coatPegs(d.oak);
  pegs.position.set(-4.15, 0, back + 0.02);
  s.add(pegs);
  d.colliders.push(box(-4.15, back + 0.14, 1.0, 0.3));
  d.look(pegs, 'The hall pegs', 'A cloak for the weather, a hat for the look of it, and the stick that goes with both. They hang here because this is the door he goes out of when he does not want to be seen going.', undefined, undefined, 2.6);
  const bootsM = placed(d, boots(), -4.45, 0, back + 0.3, 0.15);
  d.colliders.push(post(-4.45, back + 0.3, 0.17));
  d.look(bootsM, 'Boots under the pegs', 'Hobnailed, and a size that no hobbit takes. Set down neatly, which is more than the rest of the evening was.', undefined, undefined, 2.4);
  // the bench, with a cushion and a book left on it, and a picture over it
  const bench = wallBench(d.oak, 1.2);
  bench.position.set(-5.9, 0, back + 0.22);
  s.add(bench);
  d.colliders.push(box(-5.9, back + 0.22, 1.25, 0.4));
  const cush = seatCushion('#8a2a22');
  cush.position.set(-6.15, 0.445, back + 0.22);
  still.add(cush);
  const bk = openBook('#2a3a5e');
  bk.position.set(-5.6, 0.447, back + 0.2);
  bk.rotation.y = 0.3;
  still.add(bk);
  // the side table toward the atrium: the lantern for the cellars and the day's post on it, the map over it
  const table = sideTable(d.oak, 0.8, 0.32, 0.76);
  table.position.set(-7.6, 0, back + 0.19);
  s.add(table);
  s.add(contactShadow(0.8, 0.35, -7.6, back + 0.19, 0.35));
  d.colliders.push(box(-7.6, back + 0.19, 0.85, 0.36));
  const lamp = placed(d, mergeByMaterial(candleLantern()), -7.8, 0.76, back + 0.19);
  glow(d, -7.8, 0.86, back + 0.36, 0.5);
  d.look(lamp, 'The cellar lantern', 'For the trip down to the ale, which is made more often than the trip to the gate. It is lit, which means someone is meaning to go.', undefined, undefined, 2.4);
  const postM = letters(3);
  postM.position.set(-7.4, 0.76, back + 0.2);
  postM.rotation.y = 0.5;
  still.add(postM);
  const mapM = framedMap(0.56, 0.42, 'shire');
  mapM.position.set(-7.6, 1.28, back + 0.006);
  still.add(mapM);
  // pictures and a portrait in the bays of both walls
  [[-5.9, 1.3, 'tree', 0.34, 0.26], [-8.5, 1.3, 'water', 0.3, 0.24]].forEach(([x, y, kind, w, h]) => {
    const pic = framedPicture(w as number, h as number, kind as 'tree' | 'water');
    pic.position.set(x as number, y as number, back + 0.006);
    still.add(pic);
  });
  [[-5.4, 1.3, 'lane', 0.36, 0.28], [-6.9, 1.3, 'water', 0.4, 0.3], [-8.3, 1.3, 'hill', 0.34, 0.26]].forEach(([x, y, kind, w, h]) => {
    const pic = framedPicture(w as number, h as number, kind as 'lane' | 'water' | 'hill');
    pic.position.set(x as number, y as number, front - 0.006);
    pic.rotation.y = Math.PI;
    still.add(pic);
  });
  const plateM = wallPlate(0.09, '#8a2a22');
  plateM.position.set(-6.15, 1.3, front - 0.006);
  plateM.rotation.y = Math.PI;
  still.add(plateM);
  const bungo = ovalPortrait('#d8b090', '#5a3a2a', '#6a4a2a');
  bungo.position.set(-7.75, 1.3, front - 0.006);
  bungo.rotation.y = Math.PI;
  s.add(bungo);
  d.look(bungo, 'A portrait in the hall', 'Bungo Baggins, painted the year he finished the hole, looking as if he had just been told what it cost.', undefined, undefined, 2.6);
  const staff = cylMesh(0.02, 0.028, 1.9, mat('#6a5a4a', { roughness: 1 }), -3.1, 0.95, -6.5, 8);
  staff.rotation.z = 0.08;
  s.add(staff);
  d.look(staff, 'A staff', 'Gnarled, taller than the hall is high, and left leaning in the corner by someone who said he would not be staying. He stayed to supper.', undefined, undefined, 2.5);
  settle(d, still);  quiet(d, from);
};

/** The atrium: the hub of the hole, where thirteen dwarves hung their hoods. */
export const atrium = (d: RoomCtx): void => {
  const s = d.scene;
  const from = s.children.length;
  const still = new THREE.Group();
  const cx = -13.1, cz = -7.1;
  const back = -9.4 + T / 2, front = -4.8 - T / 2, west = -17 + T / 2, east = -9.2 - T / 2;
  const chandelier = ironChandelier(10);
  chandelier.position.set(cx, 2.0, cz);
  s.add(chandelier);
  chandelier.traverse((o) => { if (o.name === 'flame') d.flames.push(o); });
  d.fill('#ffc070', 4.5, 10, cx, 2.1, cz);
  // a long kilim under the table, its fringe toward the halls either end
  const rugM = rug(2.6, 4.2, kilimRug('#7a2e22', '#e4d6b4', '#2f5a3a', '#d9b24a'), '#7a2e22');
  rugM.rotation.y = Math.PI / 2;
  rugM.position.set(cx, 0, cz);
  s.add(rugM);
  // a round table in the middle with flowers, a candle and the day's post
  const table = new THREE.Group();
  table.add(cylMesh(0.55, 0.55, 0.04, d.oak, 0, 0.76, 0, 32));
  table.add(turned([[0.08, 0], [0.14, 0.03], [0.06, 0.12], [0.09, 0.4], [0.05, 0.6], [0.07, 0.74]], d.oak, 16));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const foot = boxMesh(0.36, 0.05, 0.07, d.oak, Math.cos(a) * 0.2, 0.025, Math.sin(a) * 0.2);
    foot.rotation.y = -a;
    table.add(foot);
  }
  const vase = turned([[0.04, 0], [0.07, 0.06], [0.05, 0.18], [0.06, 0.22]], mat('#4a6a8a', { roughness: 0.5 }), 14);
  vase.position.y = 0.78;
  table.add(vase);
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4;
    table.add(cylMesh(0.004, 0.005, 0.25, mat('#4a7a32'), Math.cos(a) * 0.04, 1.1, Math.sin(a) * 0.04, 5));
    table.add(sphereMesh(0.03, mat(['#f2c84a', '#e86a8a', '#f4e4e0'][i % 3], { roughness: 0.9 }), Math.cos(a) * 0.06, 1.24, Math.sin(a) * 0.06, 8));
  }
  table.position.set(cx, 0, cz);
  shadowed(table);
  s.add(mergeByMaterial(table));
  s.add(contactShadow(1.2, 1.2, cx, cz, 0.4));
  d.colliders.push(post(cx, cz, 0.6));
  d.look(table, 'The atrium table', 'Flowers from the garden, and the post. Thirteen hoods once hung on the pegs round this room, blue and yellow and green, and two of them were on the floor.', undefined, undefined, 3);
  const tc = mergeByMaterial(candlestick());
  tc.position.set(cx + 0.3, 0.78, cz + 0.14);
  s.add(tc);
  d.flames.push(tc.getObjectByName('flame')!);
  glow(d, cx + 0.3, 1.06, cz + 0.28, 0.5);
  const postM = letters(3);
  postM.position.set(cx - 0.32, 0.78, cz - 0.18);
  postM.rotation.y = 0.5;
  still.add(postM);
  // a board of pegs on the back wall west of the pantry door, the hoods hung close so they lap
  // one another the way thirteen on six pegs would, in the dwarves' muted wools, and one that
  // fell crumpled on the floor under them; the boots and packs are set down beneath
  const peg = (x: number, z: number, out: 1 | -1) => still.add(cylMesh(0.012, 0.016, 0.1, BRASS, x, 1.4, z, 8).rotateX(out * (Math.PI / 2 - 0.3)));
  const row: [number, string, number, number][] = [[-16.25, '#2f5aa0', 0.5, 1], [-16.05, '#c8a048', 0.44, 2], [-15.85, '#3f6a2a', 0.56, 3], [-15.65, '#8a2a22', 0.42, 4], [-15.45, '#6a6a66', 0.58, 5], [-15.25, '#6a4a2a', 0.48, 6]];
  row.forEach(([x, color, length, seed]) => {
    peg(x, back + 0.05, 1);
    const hd = hood(color, length, seed);
    hd.position.set(x, 1.42, back + 0.03);
    still.add(hd);
  });
  const fallen = hood('#2f5a3a', 0.5, 7);
  fallen.rotation.set(-Math.PI / 2, 0, 0.4);
  fallen.scale.set(1.1, 0.35, 1);
  fallen.position.set(-15.7, 0.012, back + 0.55);
  still.add(fallen);
  // three more pegs on the front wall between the dining room door and the fern, with hoods of the second shades
  [[-14.6, '#8a6a2a', 0.46, 8], [-14.1, '#4a5a7a', 0.54, 9], [-13.6, '#9a3a2a', 0.5, 10]].forEach(([x, color, length, seed]) => {
    peg(x as number, front - 0.05, -1);
    const hd = hood(color as string, length as number, seed as number);
    hd.position.set(x as number, 1.42, front - 0.03);
    hd.rotation.y = Math.PI;
    still.add(hd);
  });
  const packA = placed(d, pack('#6a5a3a'), -14.6, 0, front - 0.3, 0.2);
  d.colliders.push(post(-14.6, front - 0.3, 0.22));
  d.look(packA, 'A pack', 'A dwarf’s, by the weight of it, and by the fact that it has an axe-handle sticking out of the top. It was set down here on the first night and has not been picked up, which is how he knew there would be a second night.', undefined, undefined, 2.4);
  placed(d, boots(), -14.1, 0, front - 0.26, Math.PI + 0.2);
  d.colliders.push(post(-14.1, front - 0.26, 0.17));
  placed(d, pack('#4a5a4a'), -13.6, 0, front - 0.36, -0.3);
  d.colliders.push(post(-13.6, front - 0.36, 0.2));
  const bootsB = placed(d, boots(), -15.4, 0, back + 0.27, 0.1);
  d.colliders.push(post(-15.4, back + 0.27, 0.17));
  d.look(bootsB, 'Boots under the hoods', 'Thirteen pairs came in and twelve went out. Nobody has owned up to the odd pair, and nobody has come back for it.', undefined, undefined, 2.4);
  placed(d, pack('#5a4a3a'), -16.0, 0, back + 0.32, 0.4);
  d.colliders.push(post(-16.0, back + 0.32, 0.2));
  // a tall fern on a stand between the hoods and the kitchen arch, and a picture over it
  const standM = plantStand(0.8);
  standM.position.set(-13.0, 0, front - 0.3);
  still.add(standM);
  const fern = placed(d, pottedPlant('fern', 1.5), -13.0, 0.8, front - 0.3);
  d.colliders.push(post(-13.0, front - 0.3, 0.26));
  d.look(fern, 'A fern on a stand', 'It stands where everyone coming in from the kitchen brushes it, and it has grown toward the door to meet them.', undefined, undefined, 2.4);
  // the chest in the east bay of the front wall, by the way through to the east hall
  const chest = smallChest(0.6, 0.36, 0.38);
  chest.position.set(-10.6, 0, front - 0.22);
  chest.rotation.y = Math.PI;
  s.add(chest);
  s.add(contactShadow(0.6, 0.4, -10.6, front - 0.22, 0.35));
  d.colliders.push(box(-10.6, front - 0.22, 0.65, 0.42));
  d.look(chest, 'A chest by the arch', 'Spare candles, a tinderbox, and the string that every parcel in the Shire has come tied with, saved.', undefined, undefined, 2.4);
  // pictures in every bay: the back wall either side of the pantry door, the front wall over the fern and the chest, the side walls
  const pics: [number, number, number, 'hill' | 'water' | 'tree' | 'lane', number, number, number][] = [
    [-14.6, 1.3, back + 0.006, 'hill', 0.4, 0.3, 0], [-11.6, 1.3, back + 0.006, 'water', 0.4, 0.3, 0],
    [-13.0, 1.3, front - 0.006, 'hill', 0.4, 0.3, Math.PI], [-10.6, 1.3, front - 0.006, 'lane', 0.4, 0.3, Math.PI],
    [west + 0.006, 1.3, -7.6, 'tree', 0.4, 0.3, Math.PI / 2], [east - 0.006, 1.3, -7.5, 'water', 0.4, 0.3, -Math.PI / 2],
  ];
  pics.forEach(([x, y, z, kind, w, h, ry]) => {
    const pic = framedPicture(w, h, kind);
    pic.position.set(x, y, z);
    pic.rotation.y = ry;
    still.add(pic);
  });
  [[-10.95, 1.28, '#2f5aa0'], [-10.3, 1.42, '#3f7a2a']].forEach(([x, y, rim]) => {
    const pl = wallPlate(0.09, rim as string);
    pl.position.set(x as number, y as number, back + 0.006);
    still.add(pl);
  });
  const scA = mergeByMaterial(sconce());
  scA.position.set(east - 0.006, 1.45, -8.3);
  scA.rotation.y = -Math.PI / 2;
  s.add(scA);
  d.flames.push(scA.getObjectByName('flame')!);
  // the bench on the back wall, with cushions, and a second on the west wall between the door and the clock
  const bench = wallBench(d.oak, 1.6);
  bench.position.set(cx + 2.4, 0, back + 0.22);
  s.add(bench);
  d.colliders.push(box(cx + 2.4, back + 0.22, 1.65, 0.4));
  [[cx + 1.95, '#2f5a3a'], [cx + 2.85, '#c8a048']].forEach(([x, color]) => {
    const c = seatCushion(color as string);
    c.position.set(x as number, 0.445, back + 0.22);
    still.add(c);
  });
  const bench2 = wallBench(d.oak, 1.2);
  bench2.position.set(west + 0.22, 0, -7.6);
  bench2.rotation.y = Math.PI / 2;
  s.add(bench2);
  d.colliders.push(box(west + 0.22, -7.6, 0.4, 1.25));
  [[-7.3, '#7a2e22'], [-7.9, '#4a5a7a']].forEach(([z, color]) => {
    const c = seatCushion(color as string);
    c.position.set(west + 0.22, 0.445, z as number);
    c.rotation.y = Math.PI / 2;
    still.add(c);
  });
  d.look(bench2, 'A bench under the clock', 'For sitting on while the clock is wound, which takes longer than it should because the key is kept somewhere else.', undefined, undefined, 2.6);
  // a tall clock on the west wall
  const tall = longcaseClock();
  tall.position.set(west + 0.2, 0, -8.7);
  tall.rotation.y = Math.PI / 2;
  shadowed(tall);
  s.add(tall);
  d.colliders.push(box(west + 0.2, -8.7, 0.4, 0.5));
  d.look(tall, 'The long-case clock', 'It keeps time, which is more than the one on the mantel does. Every hour it says so, and every hour Bilbo says there is no need to go on about it.', undefined, undefined, 3);
  settle(d, still);  quiet(d, from);
};

/** The pantry behind the atrium, as thirteen dwarves left it, and the cellar doors beyond. */
export const pantry = (d: RoomCtx): void => {
  const s = d.scene;
  const from = s.children.length;
  const cx = -13.0;
  const front = -9.4 - T / 2;
  const stock = new THREE.Group();
  const put = (o: THREE.Object3D, x: number, y: number, z: number, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; stock.add(o); return o; };
  // the east shelves run the length of the wall; the west ones sit between the storage doorway and
  // the wine cellar door's ring, clear of both. Three rows each, and the things on them big enough to read from the door
  const ex = -11 - T / 2 - 0.17, wx = -15 + T / 2 + 0.17;
  [0.45, 0.85, 1.25].forEach((y) => stock.add(boxMesh(0.3, 0.03, 2.4, d.oak, ex, y, -11.0), boxMesh(0.3, 0.03, 0.85, d.oak, wx, y, -12.0)));
  d.colliders.push(box(ex, -11.0, 0.36, 2.5), box(wx, -12.0, 0.36, 0.95));
  // east, bottom: two wheels of cheese one on the other, a crock, a jar, apples, a loaf, a bowl of eggs
  const big = put(cheeseWheel(0.14, 0.1), ex, 0.465, -11.9, 0.8);
  put(cheeseWheel(0.09, 0.07, '#e0b860', '#f4e4a0'), ex, 0.565, -11.9, 2.1);
  put(crock(0.24, 0.1), ex, 0.465, -11.35);
  put(clothJar(0.13), ex + 0.02, 0.465, -11.08);
  put(basket(0.13, 0.1, 'apples'), ex, 0.465, -10.8);
  put(loaf(0.28), ex, 0.465, -10.2, Math.PI / 2 + 0.2);
  put(eggBowl(), ex, 0.465, -9.95);
  // east, middle: the shelf the dwarves cleared. Two pies left at one end, bare board the rest of
  // the way, and what they dropped on the floor beneath it
  put(pie(0.1), ex, 0.865, -12.05);
  put(pie(0.09), ex, 0.865, -11.75);
  const left = plate('#8a2a22', 0.1);
  left.position.set(ex + 0.02, 0.87, -10.4);
  left.rotation.y = 0.4;
  stock.add(left);
  const fallen = plate('#2f5aa0', 0.1);
  fallen.position.set(ex - 0.32, 0.03, -10.7);
  fallen.rotation.set(0.25, 0.9, 0.1);
  stock.add(fallen);
  const dropped = pie(0.1);
  dropped.position.set(ex - 0.38, 0.02, -11.15);
  dropped.rotation.set(0.0, 1.1, 1.25);
  stock.add(dropped);
  [[-0.3, -10.95], [-0.42, -10.85], [-0.36, -11.3], [-0.5, -11.05]].forEach(([dx, z]) => stock.add(cylMesh(0.012, 0.015, 0.006, mat('#b27a3a', { roughness: 1 }), ex + dx, 0.003, z, 6)));
  // east, top: bottles, jars of plums and pickles, the tea tin
  put(bottle(0.26), ex, 0.265 + 1.0, -12.0);
  put(bottle(0.24), ex + 0.03, 0.265 + 1.0, -11.8);
  put(crock(0.14, 0.06), ex, 1.265, -11.6);
  put(clothJar(0.16), ex, 1.265, -11.35);
  put(crock(0.18, 0.08), ex, 1.265, -10.85);
  put(clothJar(0.13), ex + 0.02, 1.265, -10.6);
  put(tin(0.14), ex, 1.265, -10.3);
  put(bottle(0.22), ex, 1.265, -10.05);
  // west, bottom to top: apples, crocks, cheeses, a loaf, a pie, bottles and jars
  put(basket(0.15, 0.11, 'apples'), wx, 0.465, -12.3);
  put(cheeseWheel(0.09, 0.07, '#e0b860', '#f4e4a0'), wx, 0.465, -12.05, 1.4);
  put(crock(0.24, 0.1), wx, 0.465, -11.85);
  put(crock(0.18, 0.08), wx, 0.465, -11.65);
  put(cheeseWheel(0.13, 0.09, '#c89a3a', '#efe0a0'), wx, 0.865, -12.3, 2.6);
  put(pie(0.08), wx, 0.865, -12.08);
  put(loaf(0.26), wx, 0.865, -11.85, Math.PI / 2 - 0.3);
  put(bottle(0.26), wx, 0.865, -11.63);
  put(clothJar(0.16), wx, 1.265, -12.33);
  put(tin(0.14), wx, 1.265, -12.15);
  put(bottle(0.22), wx, 1.265, -11.98);
  put(clothJar(0.14), wx, 1.265, -11.82);
  put(crock(0.16, 0.07), wx, 1.265, -11.65);
  // under the bottom shelves, on the floor: a keg, a big crock, a basket, where the heavy things live
  put(cask(0.15, 0.4), ex, 0, -10.6, 0.3);
  put(crock(0.3, 0.13), ex, 0, -11.25);
  put(basket(0.16, 0.12, 'apples'), wx, 0, -12.25, 0.6);
  put(crock(0.28, 0.12), wx, 0, -11.8);
  // the hams hang from hooks in the vault, high enough to walk under, a string of sausages, and onions and garlic over the shelves
  [[cx + 0.8, -11.8, 0.42], [cx - 0.8, -10.9, 0.38], [cx + 0.9, -10.3, 0.36]].forEach(([x, z, len]) => {
    stock.add(cylMesh(0.006, 0.006, 0.22, IRON, x, 1.98, z, 4));
    put(hamJoint(len), x, 1.88, z);
  });
  stock.add(cylMesh(0.006, 0.006, 0.22, IRON, cx - 0.6, 1.98, -11.9, 4));
  put(sausageString(6), cx - 0.6, 1.88, -11.9);
  stock.add(cylMesh(0.006, 0.006, 0.18, IRON, cx - 1.05, 1.98, -11.5, 4));
  put(onionString(6), cx - 1.05, 1.9, -11.5);
  stock.add(cylMesh(0.006, 0.006, 0.18, IRON, cx + 1.05, 1.98, -11.1, 4));
  put(garlicString(5), cx + 1.05, 1.9, -11.1);
  // a sack in the back corner by the wine cellar door, and a cask stood on end in the front corner
  const sack = sphereMesh(0.28, mat('#d8ccb0', { roughness: 1 }), cx, 0.26, -12.55, 10);
  sack.scale.set(1, 1.1, 0.8);
  stock.add(sack, cylMesh(0.1, 0.12, 0.1, mat('#d8ccb0', { roughness: 1 }), cx, 0.56, -12.55, 8));
  const tie = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.008, 5, 12), mat('#8a6a4a'));
  tie.rotation.x = Math.PI / 2;
  tie.position.set(cx, 0.58, -12.55);
  stock.add(tie);
  put(cask(0.26, 0.7), cx + 1.3, 0, -9.95, 0.6);
  d.colliders.push(post(cx, -12.55, 0.3), post(cx + 1.3, -9.95, 0.28));
  // a second sack, slumped in the front corner beside the storage doorway, where it was set down and not taken through
  const sack2 = placed(d, flourSack(), -14.55, 0, -9.85, 0.5);
  d.colliders.push(post(-14.55, -9.85, 0.22));
  d.look(sack2, 'A sack of flour', 'Meant for the storage, carried as far as its door, and put down by someone who was called away to sing.', undefined, undefined, 2.4);
  // the ladder for the top shelf, leant on the east shelves where the last one to use it left it
  const ladd = placed(d, ladder(1.5, 0.34), -11.98, 0, -10.55);
  ladd.rotation.z = -0.37;
  d.colliders.push(post(-11.95, -10.55, 0.2));
  d.look(ladd, 'The pantry ladder', 'For the top shelf, where the things are kept that are not meant to be found. A dwarf found them anyway, without the ladder, and left it leaning here for the next one.', undefined, undefined, 2.6);
  // a basket tipped over at the end of the west shelves and the apples gone where apples go
  const spill = placed(d, spilledBasket(), -14.3, 0, -11.75, 0.1);
  d.colliders.push(post(-14.3, -11.75, 0.17));
  d.look(spill, 'A basket, tipped', 'Set down in a hurry by someone carrying three other things, and the apples went where apples go. Two were eaten off the floor. Nobody has said by whom.', undefined, undefined, 2.4);
  // hooks by the door: the lantern for the cellars, a basket for the garden, and an empty one
  const hooks = wallHooks(3);
  hooks.position.set(-11.75, 1.35, front - 0.006);
  hooks.rotation.y = Math.PI;
  s.add(hooks);
  const hung = basket(0.14, 0.1, 'empty');
  hung.position.set(-11.53, 1.07, front - 0.15);
  stock.add(hung);
  placed(d, mergeByMaterial(candleLantern()), -11.75, 1.04, front - 0.14);
  glow(d, -11.75, 1.15, front - 0.26, 0.5);
  d.look(hooks, 'The hooks by the door', 'The lantern for the cellars, the basket for the garden, and an empty hook that had a bag of walnuts on it until the party.', undefined, undefined, 2.6);
  shadowed(stock);
  unify(stock);
  s.add(mergeByMaterial(stock));
  d.fill('#ffc070', 1.6, 6, cx, 1.6, -11.0);
  d.look(big, 'The pantry', 'Seed cake, pork pie, three cheeses, apple tart, pickles, a cold chicken and two hams. Thirteen uninvited dwarves cleared it in an evening, and left the shelves looking surprised.', undefined, undefined, 3.5);
  d.look(fallen, 'A plate on the floor', 'Whole, which is more than it had any right to be, and nowhere near where it was put. The pie beside it was carried off the shelf by a dwarf whose hands were already full.', undefined, undefined, 2.4);  quiet(d, from);
};

/** The wine cellar and the cold cellar through the back of the pantry: the ale the dwarves carried up, Old Winyards, cheese and butter and hams. */
export const cellars = (d: RoomCtx): void => {
  const s = d.scene;
  const from = s.children.length;
  const stone = mat('#8a8278', { roughness: 1 });
  const front = -13 - T / 2, back = -16.6 + T / 2;
  // the wine cellar: three casks on a cradle along the west wall, their ends to the room, the
  // middle one tapped with a bowl under the drip; a rack of bottles on the east wall
  const still = new THREE.Group();
  const cradleX = -15.6 + T / 2 + 0.03;
  [0.14, 0.56].forEach((dx) => still.add(boxMesh(0.12, 0.1, 2.3, DARK_WOOD, cradleX + dx, 0.05, -14.9)));
  [-14.1, -14.9, -15.7].forEach((z, i) => {
    const c = cask(0.3, 0.7);
    c.rotation.z = -Math.PI / 2;
    c.position.set(cradleX, 0.4, z);
    still.add(c);
    [0.14, 0.56].forEach((dx) => [-1, 1].forEach((side) => still.add(boxMesh(0.1, 0.08, 0.08, DARK_WOOD, cradleX + dx, 0.14, z + side * 0.27))));
    if (i === 1) {
      // the tap, low on the end, and a bowl on the floor under it
      const spigot = cylMesh(0.014, 0.016, 0.1, BRASS, cradleX + 0.74, 0.22, z, 8);
      spigot.rotation.z = -Math.PI / 2;
      still.add(spigot, cylMesh(0.008, 0.008, 0.05, BRASS, cradleX + 0.78, 0.19, z, 6), boxMesh(0.05, 0.012, 0.016, BRASS, cradleX + 0.74, 0.26, z));
      const bowl = turned([[0.05, 0], [0.09, 0.02], [0.1, 0.07]], mat('#7a4a2a', { roughness: 0.4 }), 14);
      bowl.position.set(cradleX + 0.82, 0, z);
      still.add(bowl);
      d.look(c, 'The ale', 'Three casks of the Dragon’s best, carried up for a party of fourteen by the guests themselves, with a song for each. The tap has not been dry since.', undefined, undefined, 3);
    }
  });
  d.colliders.push(box(cradleX + 0.35, -14.9, 0.8, 2.4));
  // one more stood on its end by the door, with the jug that goes down for it
  const upright = cask(0.26, 0.7);
  upright.position.set(-13.95, 0, -16.1);
  upright.rotation.y = 0.4;
  still.add(upright);
  const jug1 = jug('#7a5a3a', 0.22);
  jug1.position.set(-13.9, 0.7, -16.05);
  still.add(jug1);
  d.colliders.push(post(-13.95, -16.1, 0.28));
  d.look(upright, 'The jug', 'Stone, chipped at the lip, and the only one allowed in the cellar. It makes the trip to the tap more often than Bilbo admits.', undefined, undefined, 2.5);
  // a stool by the tap, for the one who draws the ale and stays to make sure it is right
  const st = stool(DARK_WOOD);
  st.position.set(-14.45, 0, -15.72);
  still.add(st);
  d.colliders.push(post(-14.45, -15.72, 0.17));
  shadowed(still);
  unify(still);
  s.add(mergeByMaterial(still));
  const rack = bottleRack(4, 8);
  rack.position.set(-13 - T / 2 - 0.18, 0, -15.2);
  s.add(rack);
  d.colliders.push(box(-13.35, -15.2, 0.4, 2.1));
  d.look(rack, 'Old Winyards', 'A strong red wine from the Southfarthing, laid down by his father. He has not opened one since the party, and he has not had a reason not to.', undefined, undefined, 3);
  s.add(boxMesh(0.9, 0.04, 0.5, stone, -14.3, 0.8, back + 0.3));
  const jug2 = jug('#4a6a8a', 0.2);
  jug2.position.set(-14.5, 0.82, -16.1);
  s.add(jug2);
  // a lantern on a bracket inside each cellar door, so the way in is lit before the one in the vault is reached
  [-15.0, -10.95].forEach((x) => {
    placed(d, bracketLantern(), x, 1.35, front, Math.PI);
    glow(d, x, 1.18, front - 0.3, 0.55);
  });
  // the rat-hole at the foot of the back wall, under the stone shelf by the casks
  const hole = placed(d, ratHole(), -14.65, 0, back + 0.05, 0);
  d.look(hole, 'A rat-hole', 'Small, and in use. Whatever lives in it drinks from the bowl under the tap and has never once been seen, which Bilbo says is the mark of a good tenant.', undefined, undefined, 2.2);
  // cobwebs across the back corners of the vaults
  [[-15.26, -16.26, Math.PI / 4, 1.42], [-12.66, -16.26, Math.PI / 4, 1.45], [-10.74, -16.26, -Math.PI / 4, 1.45]].forEach(([x, z, ry, y]) => {
    const web = cobweb(0.45);
    web.position.set(x, y, z);
    web.rotation.y = ry;
    s.add(web);
  });
  // the cold cellar: stone shelves either side, inside the walls and stopping short of the doorway, with wheels of cheese, crocks
  // of butter and a pat or two, jars and jugs and eggs between; hams and a side of bacon from hooks
  const cx = -11.7;
  const cold = new THREE.Group();
  const butter = mat('#f1e3a8', { roughness: 0.7 });
  [-13 + T / 2 + 0.3, -10.4 - T / 2 - 0.3].forEach((x, side) => {
    [0.5, 0.95].forEach((y, row) => {
      cold.add(boxMesh(0.55, 0.05, 2.6, stone, x, y, -15.05));
      for (let i = 0; i < 4; i++) {
        const z = -13.95 - i * 0.75;
        const k = (row + side + i) % 3;
        if (k === 0) {
          const big = cheeseWheel(0.16, 0.1, i % 2 ? '#d8a84a' : '#c89a3a', '#f0dc8a');
          big.position.set(x, y + 0.025, z);
          big.rotation.y = i * 0.9;
          cold.add(big);
          if (i % 2 === 0) { const small = cheeseWheel(0.1, 0.07, '#e0b860', '#f4e4a0'); small.position.set(x, y + 0.125, z); small.rotation.y = 1.2; cold.add(small); }
        } else if (k === 1) {
          const c = crock(0.22, 0.1);
          c.position.set(x, y + 0.025, z);
          cold.add(c);
        } else {
          cold.add(boxMesh(0.24, 0.1, 0.17, butter, x, y + 0.075, z), boxMesh(0.2, 0.08, 0.14, butter, x + 0.02, y + 0.165, z + 0.01));
        }
      }
      // the small things between the big ones
      for (let i = 0; i < 3; i++) {
        const z = -14.325 - i * 0.75;
        const k = (i + row * 2 + side) % 4;
        const o = k === 0 ? clothJar(0.14) : k === 1 ? crock(0.14, 0.06) : k === 2 ? jug('#e8e2d0', 0.14) : eggBowl();
        o.position.set(x + (side ? -0.06 : 0.06), y + 0.025, z);
        o.rotation.y = i * 1.1;
        cold.add(o);
      }
    });
    d.colliders.push(box(x, -15.05, 0.6, 2.7));
  });
  // the hooks are over the west shelf, where a hobbit walks past them and not under them
  [-14.0, -14.6, -15.4, -16.2].forEach((z, i) => {
    cold.add(cylMesh(0.006, 0.006, 0.26, IRON, cx - 0.5, 1.85, z, 4));
    if (i === 0) {
      const sausages = sausageString(5);
      sausages.position.set(cx - 0.5, 1.75, z);
      cold.add(sausages);
    } else if (i === 2) {
      // the side of bacon: a flat slab on a string
      const side = boxMesh(0.14, 0.4, 0.06, mat('#8a4a3e', { roughness: 0.95 }), cx - 0.5, 1.55, z);
      cold.add(side, boxMesh(0.05, 0.41, 0.07, mat('#c9a888', { roughness: 1 }), cx - 0.5 + 0.05, 1.55, z));
    } else {
      const ham = hamJoint(0.4);
      ham.position.set(cx - 0.5, 1.78, z);
      cold.add(ham);
    }
  });
  // a crate at the back with the jug and mug on it, where the ale is drunk that was fetched for the kitchen
  const crateM = crate(0.5, 0.36, 0.4);
  crateM.position.set(-11.4, 0, -16.12);
  cold.add(crateM);
  const drink = jugAndMug();
  drink.position.set(-11.45, 0.36, -16.1);
  drink.rotation.y = 0.3;
  cold.add(drink);
  d.colliders.push(box(-11.4, -16.12, 0.52, 0.42));
  // and a bin of bottles beside it, the empties and two that are not
  const bin = placed(d, bottleBin(), -11.98, 0, -16.2, -0.1);
  d.colliders.push(box(-11.98, -16.2, 0.6, 0.4));
  d.look(bin, 'A bin of bottles', 'Empties, waiting to go back to the inn, and two that are not empties and are waiting for an evening worth them.', undefined, undefined, 2.4);
  shadowed(cold);
  unify(cold);
  s.add(mergeByMaterial(cold));
  d.look(cold, 'The cold cellar', 'Cheese keeps, butter keeps, and the ham keeps until a dwarf named Bombur looks at it.', undefined, undefined, 3);
  d.look(crateM, 'A crate', 'Up from the Water on a cart, with the bottles the inn sends and the straw they come in. The jug on it is kept full for whoever is sent down here, and whoever is sent down here is slow coming back.', undefined, undefined, 2.4);
  [[-14.3, -14.8], [-11.7, -14.8]].forEach(([x, z]) => {
    d.fill('#ffb860', 0.9, 5, x, 1.3, z);
    const ln = mergeByMaterial(lantern());
    ln.position.set(x, 1.55, z);
    s.add(ln);
    const fl = ln.getObjectByName('flame');
    if (fl) d.flames.push(fl);
  });  quiet(d, from);
};

/** The oak hall from the entrance to the smoking room: panelled, with a runner, a chest and a bench, pictures in the bays, and the spare room shut off it. */
export const oakhall = (d: RoomCtx): void => {
  const s = d.scene;
  const from = s.children.length;
  const still = new THREE.Group();
  const east = 0.9 - T / 2, west = -0.9 + T / 2, end = -11.2 + T / 2;
  const runner = rug(0.8, 5.6, runnerRug(), '#7a2e22');
  runner.position.set(0, 0, -8.0);
  s.add(runner);
  [-6.4, -9.6].forEach((z) => {
    const sc = mergeByMaterial(sconce());
    sc.position.set(east - 0.006, 1.4, z);
    sc.rotation.y = -Math.PI / 2;
    s.add(sc);
    d.flames.push(sc.getObjectByName('flame')!);
    glow(d, east - 0.14, 1.45, z);
  });
  // the table at the end with the apples and the post, and a candle beside them
  const pic = framedPicture(0.36, 0.28, 'hill');
  pic.position.set(0, 1.3, end + 0.006);
  s.add(pic);
  const table = hallTable(d.oak);
  table.position.set(0, 0, end + 0.3);
  table.scale.set(0.8, 1, 0.8);
  s.add(table);
  d.colliders.push(box(0, -10.85, 1.0, 0.5));
  const tc = mergeByMaterial(candlestick());
  tc.position.set(0.22, 0.8, end + 0.3);
  s.add(tc);
  d.flames.push(tc.getObjectByName('flame')!);
  glow(d, 0.22, 1.08, end + 0.46, 0.45);
  d.look(table, 'The table at the end', 'Apples for whoever comes this way, and the letters that are not answered yet. The candle is for finding the smoking room door, which is where the ones who come this way are going.', undefined, undefined, 2.6);
  // a chest against the west wall with a folded blanket on its lid, and boots beside it
  const chest = smallChest(0.6, 0.36, 0.38);
  chest.position.set(west + 0.2, 0, -6.1);
  chest.rotation.y = Math.PI / 2;
  s.add(chest);
  s.add(contactShadow(0.4, 0.6, west + 0.2, -6.1, 0.35));
  d.colliders.push(box(west + 0.2, -6.1, 0.4, 0.64));
  d.look(chest, 'A chest in the oak hall', 'Blankets for the spare room, which is made up already, and the good tablecloth, which has not been out since the party and may never be again.', undefined, undefined, 2.4);
  const blanket = boxMesh(0.3, 0.06, 0.4, M.cloth('#4a5a7a'), west + 0.2, 0.47, -6.1);
  still.add(blanket);
  placed(d, boots(), west + 0.22, 0, -6.75, Math.PI / 2 + 0.1);
  d.colliders.push(post(west + 0.22, -6.75, 0.16));
  // a bench across from the smoking room door, with a cushion, where a visitor waits to be let in
  const bench = wallBench(d.oak, 1.0);
  bench.position.set(east - 0.19, 0, -9.6);
  bench.rotation.y = Math.PI / 2;
  s.add(bench);
  d.colliders.push(box(east - 0.19, -9.6, 0.38, 1.05));
  const cush = seatCushion('#2f5a3a');
  cush.position.set(east - 0.19, 0.445, -9.4);
  cush.rotation.y = Math.PI / 2;
  still.add(cush);
  const bk = bookHeap(2);
  bk.position.set(east - 0.22, 0.445, -9.85);
  bk.rotation.y = -1.3;
  bk.scale.setScalar(0.8);
  still.add(bk);
  // a lantern from the vault before the spare room doorway, and pictures in every bay of both walls
  still.add(cylMesh(0.006, 0.006, 0.14, IRON, 0.25, 1.9, -8.0, 4));
  placed(d, mergeByMaterial(candleLantern()), 0.25, 1.58, -8.0);
  glow(d, 0.25, 1.68, -8.0, 0.6);
  const pics: [number, number, number, 'hill' | 'water' | 'tree' | 'lane', number, number, number][] = [
    [east - 0.006, 1.3, -6.85, 'lane', 0.34, 0.26, -Math.PI / 2], [east - 0.006, 1.3, -9.15, 'water', 0.36, 0.28, -Math.PI / 2], [east - 0.006, 1.3, -10.4, 'tree', 0.3, 0.24, -Math.PI / 2],
    [west + 0.006, 1.3, -5.6, 'hill', 0.34, 0.26, Math.PI / 2], [west + 0.006, 1.3, -8.4, 'tree', 0.34, 0.26, Math.PI / 2],
  ];
  pics.forEach(([x, y, z, kind, w, h, ry]) => {
    const p = framedPicture(w, h, kind);
    p.position.set(x, y, z);
    p.rotation.y = ry;
    still.add(p);
  });
  const belladonna = ovalPortrait('#e8c8a8', '#2f5a3a', '#3a2a1a');
  belladonna.position.set(west + 0.006, 1.3, -6.1);
  belladonna.rotation.y = Math.PI / 2;
  s.add(belladonna);
  d.look(belladonna, 'A portrait in the oak hall', 'Belladonna Took, who went on adventures before she was married and told nobody about them afterward, which is how everybody knows.', undefined, undefined, 2.4);
  const mapM = framedMap(0.5, 0.38, 'mountain');
  mapM.position.set(west + 0.006, 1.3, -7.3);
  mapM.rotation.y = Math.PI / 2;
  s.add(mapM);
  d.look(mapM, 'A map in the hall', 'A mountain, a river, a wood, and a long way between here and any of them. It was hung here the week after the party, and it is looked at more than it is meant to be.', undefined, undefined, 2.4);
  settle(d, still);  quiet(d, from);
};

/**
 * The smoking room, built for The Hobbit: the fire Bilbo sat beside the morning after the
 * dwarves, with a wizard at his shoulder, tea for two, and a contract on the table that is
 * a good deal longer than the table.
 */
export const smoking = (d: RoomCtx): void => {
  const s = d.scene;
  const from = s.children.length;
  const still = new THREE.Group();
  const cx = -4.45, back = -13.2;
  const front = -8.6 - T / 2, west = -8 + T / 2, east = -0.9 - T / 2;
  const fp = fireplace(d.brickMat);
  fp.position.set(cx, 0, back + T / 2 + 0.3);
  s.add(fp);
  d.smokingFire.group.position.set(cx, 0.05, back + T / 2 + 0.36);
  s.add(d.smokingFire.group);
  d.colliders.push(box(cx, back + 0.3, 2.2, 1.1));
  d.look(fp, 'The smoking-room fire', 'Lit the morning after the dwarves, for a hobbit who had decided not to go anywhere, and left burning when he went.', undefined, undefined, 3.5);
  // the mantel: the clock, a candle either side, the pipe-weed jar and a second pipe
  const mantelY = 1.645, mantelZ = back + T / 2 + 0.3 + 0.38;
  s.add(boxMesh(2.3, 0.03, 0.22, DARK_WOOD, cx, 1.63, back + T / 2 + 0.3 + 0.33));
  const clock = mantelClock();
  clock.position.set(cx, mantelY, mantelZ);
  s.add(clock);
  d.look(clock, 'The other clock', 'It says a little after ten. It is right, which is more than can be said for the one in the parlour, and nobody consults it.', undefined, undefined, 3);
  [cx - 0.7, cx + 0.7].forEach((x) => {
    const c = mergeByMaterial(candlestick());
    c.position.set(x, mantelY, mantelZ);
    s.add(c);
    d.flames.push(c.getObjectByName('flame')!);
  });
  const mantelLight = new THREE.PointLight('#ffc070', 0.8, 4, 2);
  mantelLight.position.set(cx, mantelY + 0.25, mantelZ + 0.5);
  s.add(mantelLight);
  const weed = placed(d, lidJar(0.11), cx + 0.4, mantelY, mantelZ);
  d.look(weed, 'The pipe-weed jar', 'Southfarthing leaf, which is the only kind kept in this house. It goes down faster when there are two chairs by the fire than when there is one, and nobody has worked out why.', undefined, undefined, 2.6);
  const pp2 = pipe();
  pp2.position.set(cx + 0.95, mantelY + 0.01, mantelZ + 0.02);
  pp2.rotation.y = 0.2;
  still.add(pp2);
  // the big rug, and a half-round hearth rug laid over it before the fire, its straight edge at the hearth stone's front
  const rugM = rug(2.2, 3.2, parlourRug(), '#2f5a3a');
  rugM.rotation.y = Math.PI / 2;
  rugM.position.set(cx, 0, back + 1.9);
  s.add(rugM);
  const hearth = hearthRug(0.8, braidedRug(['#3a4a5a', '#e4d6b4', '#5a3a2a', '#8a7a5a']), '#4e3a2a');
  hearth.position.set(cx, 0.012, back + 1.7);
  s.add(hearth);
  // two chairs turned in to the fire and to each other, drawn up a little forward of the hearth stone,
  // the table between them at their elbows and clear of the stone and the fender
  const chairZ = back + 2.3;
  const chairA = armchair('#5a3a2a');
  chairA.position.set(cx - 1.15, 0, chairZ);
  chairA.rotation.y = Math.PI - 0.75;
  const chairB = armchair('#3a4a5a');
  chairB.position.set(cx + 1.15, 0, chairZ);
  chairB.rotation.y = Math.PI + 0.75;
  s.add(chairA, chairB);
  d.colliders.push(box(cx - 1.15, chairZ, 0.85, 0.85), box(cx + 1.15, chairZ, 0.85, 0.85));
  s.add(contactShadow(0.9, 0.9, cx - 1.15, chairZ), contactShadow(0.9, 0.9, cx + 1.15, chairZ));
  d.look(chairA, 'Bilbo’s chair by the fire', 'He sat here the morning after, with the house empty and the washing-up done, and thought about staying. The thought lasted until the contract.', undefined, undefined, 3);
  d.look(chairB, 'A chair for a wizard', 'Too small for him. He takes it anyway, and his knees come up to his beard.', undefined, undefined, 3);
  const pillowA = mergeByMaterial(loosePillow(0.34, 0.3, '#c8a048'));
  pillowA.position.set(0, 0.47, -0.1);
  chairA.add(pillowA);
  const pillowB = mergeByMaterial(loosePillow(0.34, 0.3, '#7a2e22'));
  pillowB.position.set(0.02, 0.47, -0.1);
  pillowB.rotation.y = -0.2;
  chairB.add(pillowB);
  // a tall hat, left on the back of the wrong chair
  const hat = pointedHat('#3e4458');
  hat.position.set(0.02, 0.97, -0.3);
  hat.rotation.set(-0.9, 0.2, 0.15);
  chairA.add(hat);
  d.look(hat, 'A hat', 'Tall, grey, and not his. It was put down on the nearest chair at a quarter past ten and has not been picked up, which means its owner has not gone far, whatever he said.', undefined, undefined, 2.6);
  // a grey cloak thrown over the back of the wizard's chair: a fold over the roll, the length
  // of it down the back, and the hood bunched at one side
  const grey = M.cloth('#8a8680');
  const cloak = new THREE.Group();
  cloak.add(boxMesh(0.5, 0.08, 0.26, grey, 0, 1.01, -0.26));
  const fall = boxMesh(0.52, 0.52, 0.07, grey, 0, 0.74, -0.42);
  fall.rotation.x = -0.12;
  cloak.add(fall, boxMesh(0.56, 0.12, 0.09, grey, 0.02, 0.5, -0.46), sphereMesh(0.09, grey, 0.14, 0.98, -0.34, 10));
  shadowed(cloak);
  chairB.add(cloak);
  d.look(cloak, 'A grey cloak', 'Left over the back of the chair, which means its owner is still in the house, or wants you to think so.', undefined, undefined, 2.6);
  // a footstool before Bilbo's chair, toward the fire
  const stoolM = footstool('#6a3a2a');
  stoolM.position.set(cx - 1.15 + 0.4, 0, chairZ - 0.5);
  stoolM.rotation.y = -0.75;
  s.add(stoolM);
  s.add(contactShadow(0.5, 0.4, cx - 0.75, chairZ - 0.5, 0.3));
  d.colliders.push(box(cx - 0.75, chairZ - 0.5, 0.45, 0.4));
  d.look(stoolM, 'A footstool', 'For feet, which hobbits take seriously. It was kicked over once, the morning he changed his mind, and it stayed over until the autumn.', undefined, undefined, 2.4);
  // books and papers on the floor by Bilbo's chair, where they were put down to be picked up again
  const heap = bookHeap(4);
  heap.position.set(-6.45, 0, -11.1);
  heap.rotation.y = 0.9;
  still.add(heap);
  d.colliders.push(post(-6.45, -11.1, 0.2));
  const papers = paperPile(6, 0.21, 0.28, 0.04);
  papers.position.set(-6.4, 0, -10.55);
  papers.rotation.y = 0.3;
  still.add(papers);
  const openM = openBook('#6b2a1e');
  openM.position.set(-6.25, 0, -10.22);
  openM.rotation.y = -0.5;
  still.add(openM);
  d.look(heap, 'Books on the floor', 'Everything in the house with a map in it, taken down in one go and read on the floor because the table had a contract on it.', undefined, undefined, 2.4);
  // the hearth things: a basket of logs on the east side of the fire, the irons on the west
  const logs = placed(d, logBasket(), -3.05, 0, -12.6, 0.4);
  d.colliders.push(post(-3.05, -12.6, 0.23));
  d.look(logs, 'A basket of logs', 'Split small, for a fire that is meant to be sat beside and not fed. It was full on the morning after, and it is not full now.', undefined, undefined, 2.4);
  const irons = placed(d, fireIrons(), -5.78, 0, -12.6, 0.3);
  d.colliders.push(post(-5.78, -12.6, 0.12));
  d.look(irons, 'The fire irons', 'A poker, a shovel and tongs. The poker is bent, from an evening when a point was being made about dragons.', undefined, undefined, 2.4);
  // the tea table: the tray on one side, the contract on the other, running off the edge toward
  // the door and curling on the floor
  const tz = back + 2.35;
  const table = new THREE.Group();
  table.add(cylMesh(0.42, 0.42, 0.03, d.oak, 0, 0.52, 0, 28));
  table.add(turned([[0.06, 0], [0.11, 0.02], [0.05, 0.1], [0.07, 0.25], [0.045, 0.4], [0.06, 0.5]], d.oak, 14));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const foot = boxMesh(0.3, 0.04, 0.06, d.oak, Math.cos(a) * 0.15, 0.02, Math.sin(a) * 0.15);
    foot.rotation.y = -a;
    table.add(foot);
  }
  table.position.set(cx, 0, tz);
  shadowed(table);
  s.add(mergeByMaterial(table));
  s.add(contactShadow(0.9, 0.9, cx, tz, 0.3));
  d.colliders.push(post(cx, tz, 0.46));
  const tray = teaTray();
  tray.position.set(cx - 0.15, 0.535, tz);
  tray.rotation.y = 0.15;
  s.add(tray);
  d.look(tray, 'Tea for two', 'Two cups, one of them a good deal bigger than the other. The pot was filled at ten and has not been touched: the hobbit had a contract to read, and the wizard had a hobbit to watch.', undefined, undefined, 2.6);
  const contract = new THREE.Group();
  contract.add(contractRibbon(0.2, 0.34, 0.535, 0.3));
  contract.position.set(cx, 0.537, tz);
  contract.rotation.y = -0.42;
  // the sheet starts at the table's rim in its own frame: slide it so its bend sits on the edge
  contract.children[0].position.x = 0.42;
  s.add(contract);
  d.look(contract, 'The contract', 'Long, and longer unrolled. Terms, provisions, what is owed and what is not, and a paragraph about funeral arrangements that he read twice.', undefined, undefined, 2.6);
  const pp = pipe();
  pp.position.set(cx + 0.1, 0.54, tz - 0.3);
  pp.rotation.y = 1.9;
  s.add(pp);
  // the east wall, down from the door and clear of its open leaf: the sideboard with the decanter, two glasses, the pipes, a candle and a lantern
  const sx = east - 0.25, sz = -12.35;
  const sb = sideboard(d.oak, 1.1);
  sb.position.set(sx, 0, sz);
  sb.rotation.y = -Math.PI / 2;
  shadowed(sb);
  s.add(sb);
  s.add(contactShadow(0.5, 1.2, sx, sz, 0.4));
  d.colliders.push(box(sx, sz, 0.5, 1.2));
  const dec = decanter(0.24);
  dec.position.set(sx, 0.86, sz - 0.26);
  s.add(dec);
  const glassM = new THREE.MeshStandardMaterial({ color: '#d8e0e4', roughness: 0.15, transparent: true, opacity: 0.55 });
  [-0.08, 0.08].forEach((dz) => s.add(cylMesh(0.028, 0.022, 0.075, glassM, sx + 0.04, 0.8975, sz - 0.05 + dz, 12)));
  const pipes = pipeStand();
  pipes.position.set(sx, 0.86, sz + 0.28);
  pipes.rotation.y = -Math.PI / 2;
  s.add(pipes);
  const sbCandle = mergeByMaterial(candlestick());
  sbCandle.position.set(sx - 0.05, 0.86, sz + 0.48);
  s.add(sbCandle);
  d.flames.push(sbCandle.getObjectByName('flame')!);
  glow(d, sx - 0.17, 1.13, sz + 0.48);
  const sbLamp = placed(d, mergeByMaterial(candleLantern()), sx + 0.02, 0.86, sz - 0.47);
  d.look(sbLamp, 'A lantern on the sideboard', 'Brought in from the hall and not taken back. It is the one he carries to the door when there is a knock after dark, and there was a great deal of knocking.', undefined, undefined, 2.4);
  d.look(sb, 'The sideboard', 'A decanter of the Old Winyards, two glasses, and the pipe rack. One pipe is a great deal longer than the others and did not come from the Shire.', undefined, undefined, 2.8);
  const rugB = roundRug(0.7, braidedRug(['#3a4a5a', '#e4d6b4', '#5a3a2a', '#8a7a5a']), '#3a4a5a');
  rugB.position.set(sx - 0.75, 0, sz);
  s.add(rugB);
  const shelf = bookcase(d.oak, 1.2, 3, 1.3);
  shelf.position.set(west + 0.17, 0, back + 2.3);
  shelf.rotation.y = Math.PI / 2;
  s.add(shelf);
  d.colliders.push(box(-7.6, back + 2.3, 0.4, 1.3));
  const tap = tapestry(0.6, 0.56);
  tap.position.set(cx + 2.4, 1.28, back + T / 2 + 0.006);
  s.add(tap);
  // pictures and a map in the bays: the fire wall, the long front wall, the west wall either side of the bookcase, over the sideboard
  const pics: [number, number, number, 'hill' | 'water' | 'tree' | 'lane', number, number, number][] = [
    [cx - 2.4, 1.3, back + T / 2 + 0.006, 'water', 0.4, 0.3, 0],
    [-6.3, 1.3, front - 0.006, 'tree', 0.4, 0.3, Math.PI], [-3.15, 1.3, front - 0.006, 'lane', 0.36, 0.28, Math.PI],
    [west + 0.006, 1.3, -9.6, 'water', 0.4, 0.3, Math.PI / 2], [west + 0.006, 1.3, -12.3, 'hill', 0.36, 0.28, Math.PI / 2],
    [east - 0.006, 1.3, -12.35, 'tree', 0.4, 0.3, -Math.PI / 2],
  ];
  pics.forEach(([x, y, z, kind, w, h, ry]) => {
    const p = framedPicture(w, h, kind);
    p.position.set(x, y, z);
    p.rotation.y = ry;
    still.add(p);
  });
  const mapM = framedMap(0.72, 0.52, 'mountain');
  mapM.position.set(-4.7, 1.28, front - 0.006);
  mapM.rotation.y = Math.PI;
  s.add(mapM);
  d.look(mapM, 'A map of the Mountain', 'Copied out by hand from one that was shown him once and taken away again. The runes down the side he could not read, so he drew them very carefully.', undefined, undefined, 2.6);
  [[-7.3, 1.25, '#8a2a22'], [-7.0, 1.42, '#2f5aa0']].forEach(([x, y, rim]) => {
    const pl = wallPlate(0.09, rim as string);
    pl.position.set(x as number, y as number, front - 0.006);
    pl.rotation.y = Math.PI;
    still.add(pl);
  });
  const sc = mergeByMaterial(sconce());
  sc.position.set(cx + 2.2, 1.45, front - 0.006);
  sc.rotation.y = Math.PI;
  s.add(sc);
  d.flames.push(sc.getObjectByName('flame')!);
  d.fill('#ffc070', 1.4, 7, cx, 1.9, back + 2.2);
  settle(d, still);  quiet(d, from, true);
};

/** The west hall from the atrium past the study: a runner, a chest, a plant and a cloak by the back door, and the guest room, the back room and the back door shut off it. */
export const westhall = (d: RoomCtx): void => {
  const s = d.scene;
  const from = s.children.length;
  const still = new THREE.Group();
  const back = -7 + T / 2, front = -4.8 - T / 2;
  const runner = rug(0.8, 13.0, runnerRug(), '#7a2e22');
  runner.rotation.y = Math.PI / 2;
  runner.position.set(-24.0, 0, -5.9);
  s.add(runner);
  // the hall keeps two pools, so the sconces stand where two reach the length of it: one short of
  // the back room doorway, one short of the guest room doorway; the lantern at the end adds its little
  [-18.25, -22.3].forEach((x) => {
    const sc = mergeByMaterial(sconce());
    sc.position.set(x, 1.4, back + 0.006);
    s.add(sc);
    d.flames.push(sc.getObjectByName('flame')!);
    glow(d, x, 1.45, back + 0.14, 0.7);
  });
  // the chest on the back wall west of the guest room door, in the long bay where no door faces it
  const chest = smallChest(0.7, 0.4, 0.4);
  chest.position.set(-25.5, 0, back + 0.25);
  s.add(chest);
  d.colliders.push(box(-25.5, back + 0.25, 0.75, 0.45));
  d.look(chest, 'A chest in the hall', 'Walking sticks, a coil of rope, and the handkerchiefs he did not take.', undefined, undefined, 2.6);
  // pictures in every bay of both walls: beyond the doorways on the back wall, either side of the study door on the front
  const pics: [number, number, number, 'hill' | 'water' | 'tree' | 'lane', number, number, number][] = [
    [-25.5, 1.3, back + 0.006, 'lane', 0.34, 0.26, 0], [-17.65, 1.3, back + 0.006, 'lane', 0.34, 0.26, 0],
    [-18.3, 1.3, front - 0.006, 'hill', 0.4, 0.3, Math.PI], [-22.7, 1.3, front - 0.006, 'water', 0.36, 0.28, Math.PI],
  ];
  pics.forEach(([x, y, z, kind, w, h, ry]) => {
    const p = framedPicture(w, h, kind);
    p.position.set(x, y, z);
    p.rotation.y = ry;
    still.add(p);
  });
  [[-19.3, 1.26, front - 0.006, Math.PI, '#3f7a2a'], [-19.75, 1.42, front - 0.006, Math.PI, '#8a2a22'], [-21.6, 1.3, back + 0.006, 0, '#2f5aa0']].forEach(([x, y, z, ry, rim]) => {
    const pl = wallPlate(0.09, rim as string);
    pl.position.set(x as number, y as number, z as number);
    pl.rotation.y = ry as number;
    still.add(pl);
  });
  const aunt = ovalPortrait('#e0b8a0', '#5a2a4a', '#8a7a6a');
  aunt.position.set(-21.1, 1.3, back + 0.006);
  s.add(aunt);
  d.look(aunt, 'A portrait by the back room door', 'An aunt on the Took side, who is not spoken of and is hung in the hall where nobody sits.', undefined, undefined, 2.4);
  // by the back door: a cloak on a peg, boots on the floor, and the ivy in the corner
  const cloakM = placed(d, pegCloak('#4a5a3a'), -29.6, 1.2, front - 0.02, Math.PI);
  d.colliders.push(box(-29.6, front - 0.14, 0.48, 0.28));
  d.look(cloakM, 'A cloak on a peg', 'Green, for the lanes, with a hood that has kept the rain off one head for forty years and will not be lent.', undefined, undefined, 2.4);
  const bootsM = placed(d, boots(), -30.4, 0, -6.42, -Math.PI / 2 + 0.15);
  d.colliders.push(post(-30.4, -6.42, 0.17));
  d.look(bootsM, 'Boots by the back door', 'His own, for the garden, with the mud of the garden still on them. They are the only boots in the house that fit anyone in it.', undefined, undefined, 2.4);
  const standM = plantStand(0.8);
  standM.position.set(-30.3, 0, -5.24);
  still.add(standM);
  const ivy = placed(d, pottedPlant('ivy', 1.1), -30.3, 0.8, -5.24);
  d.colliders.push(post(-30.3, -5.24, 0.2));
  d.look(ivy, 'A plant by the back door', 'Ivy, which came in under the door one wet spring and was given a pot rather than an argument.', undefined, undefined, 2.4);
  // a lantern hung from the vault at the back door end, so the walk ends on light
  s.add(cylMesh(0.006, 0.006, 0.22, IRON, -30.2, 1.95, -5.9, 4));
  const ln = mergeByMaterial(lantern());
  ln.position.set(-30.2, 1.58, -5.9);
  s.add(ln);
  const fl = ln.getObjectByName('flame');
  if (fl) d.flames.push(fl);
  glow(d, -30.2, 1.68, -5.9, 1.0);
  settle(d, still);  quiet(d, from);
};
