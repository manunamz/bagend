import * as THREE from 'three';

import { DARK_WOOD, boxMesh, candlestick, contactShadow, cylMesh, mergeByMaterial, shadowed } from '../build';
import { M } from '../materials';
import { braidedRug } from '../textures';
import { box, post } from '../types';
import { RoomCtx } from './ctx';
import { bottle, crock, framedPicture, smallChest, wallPlate } from './decor';
import { bottleBin, bracketLantern, cobweb, crate, dustSheet, ladder, pack, pegCloak, pegRail, sideTable, washstand } from './decor2';
import { chair, chairWithHeart, turnedLeg } from './furniture';
import { basket, bed, cask, plateStack } from './furniture2';
import { bookHeap, boots, bucket, candleLantern, flourSack, kilimRug, roundRug, rug, umbrellaClosed, waterJugAndGlass } from './furniture3';
import { T } from './plan';

// The rooms of Weta's plan that were only ever shut doors until now: the spare room off the oak
// hall, the guest room and the back room off the west hall, and the storage beside the pantry.
// Each is small and simply furnished, lit by one candle or lantern, with a clear walk in from
// its door; the lumber rooms are crowded with the things a long life puts away and keeps.

/** Gives the meshes of a group one material per look, so the merge after it collapses them. */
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

/** A small candle light set just before a flame; the room's rule folds it into the room's one kept light. */
const glow = (d: RoomCtx, x: number, y: number, z: number, intensity = 0.6): void => {
  const light = new THREE.PointLight('#ffb860', intensity, 3.2, 2);
  light.position.set(x, y, z);
  d.scene.add(light);
};

/** Stops the shadow passes drawing a room's things: no light that throws shadows reaches these rooms. */
const quiet = (d: RoomCtx, from: number): void => {
  for (let i = from; i < d.scene.children.length; i++) {
    d.scene.children[i].traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m.castShadow) m.castShadow = false;
    });
  }
};

/**
 * The spare room, east of the oak hall and inside the Hill, so it has no window: a guest bed made
 * up and waiting, a washstand, a chest of blankets, and a candle on a stool by the bed.
 * x 0.9..4.9, z -10..-6; the door is in the west wall at z -8.
 */
const spare = (d: RoomCtx): void => {
  const s = d.scene;
  const from = s.children.length;
  const still = new THREE.Group();
  const east = 4.9 - T / 2, north = -10 + T / 2, south = -6 - T / 2;
  // the bed along the east wall, its head against the north wall
  const g = bed(d.oak);
  g.position.set(4.0, 0, -8.8);
  s.add(g);
  s.add(contactShadow(1.3, 1.9, 4.0, -8.8, 0.4));
  d.colliders.push(box(4.0, -8.8, 1.4, 2.0));
  d.look(g, 'The spare bed', 'Made up with the second-best quilt and aired every Thursday whether anyone is coming or not. Someone always is.', undefined, undefined, 3);
  // a stool by the bed head with the candle on it
  const stoolM = new THREE.Group();
  stoolM.add(cylMesh(0.16, 0.15, 0.04, d.oak, 0, 0.4, 0, 16));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    const leg = cylMesh(0.016, 0.02, 0.4, d.oak, Math.cos(a) * 0.1, 0.2, Math.sin(a) * 0.1, 8);
    leg.rotation.set(Math.sin(a) * 0.18, 0, -Math.cos(a) * 0.18);
    stoolM.add(leg);
  }
  const c = candlestick();
  c.position.set(0, 0.42, 0);
  stoolM.add(c);
  placed(d, mergeByMaterial(stoolM), 3.0, 0, -9.35);
  d.colliders.push(post(3.0, -9.35, 0.2));
  glow(d, 3.0, 0.75, -9.35, 0.5);
  d.look(stoolM, 'A candle by the bed', 'For reading, which guests say they will do, and for finding the door in the night, which is what they do.', undefined, undefined, 2.4);
  // the washstand against the north wall, and the chest of blankets against the south
  const wash = placed(d, washstand(d.oak), 1.9, 0, north + 0.22);
  d.colliders.push(box(1.9, north + 0.22, 0.65, 0.45));
  d.look(wash, 'The washstand', 'A jug, a basin and a towel that has been folded the same way for so long it will not fold any other.', undefined, undefined, 2.4);
  const chest = placed(d, smallChest(0.7, 0.4, 0.4), 2.0, 0, south - 0.22);
  s.add(contactShadow(0.7, 0.4, 2.0, south - 0.22, 0.35));
  d.colliders.push(box(2.0, south - 0.22, 0.75, 0.45));
  d.look(chest, 'The guests’ chest', 'Blankets for a cold night and a stone bottle for a colder one. Dwarves use neither, and complain of both.', undefined, undefined, 2.4);
  still.add(boxMesh(0.34, 0.06, 0.3, M.cloth('#5a3a3a'), 2.0, 0.51, south - 0.22));
  // a round rug between the door and the bed, a picture over the washstand and one over the bed
  const rugM = roundRug(0.7, braidedRug(['#4e6a4a', '#b8864a', '#4e3a2a', '#7a8a6a']), '#4e3a2a');
  rugM.position.set(2.5, 0, -8.2);
  s.add(rugM);
  const p1 = framedPicture(0.34, 0.26, 'water');
  p1.position.set(1.9, 1.3, north + 0.006);
  still.add(p1);
  const p2 = framedPicture(0.36, 0.28, 'hill');
  p2.position.set(east - 0.006, 1.3, -8.8);
  p2.rotation.y = -Math.PI / 2;
  still.add(p2);
  const pl = wallPlate(0.09, '#3f7a2a');
  pl.position.set(3.2, 1.3, south - 0.006);
  pl.rotation.y = Math.PI;
  still.add(pl);
  settle(d, still);
  d.fill('#ffc070', 1.5, 5.5, 2.8, 1.5, -8.4);
  quiet(d, from);
};

/**
 * The guest room at the west end, off the west hall: a narrower bed along the west wall, a chair
 * set where a tall visitor can sit, a table with a candle by the bed, and a rail of pegs with a
 * cloak that was left behind. x -25.6..-21.6, z -10.6..-7; the door is in the south wall at x -23.6.
 */
const guest = (d: RoomCtx): void => {
  const s = d.scene;
  const from = s.children.length;
  const still = new THREE.Group();
  const east = -21.6 - T / 2, west = -25.6 + T / 2, north = -10.6 + T / 2;
  const g = bed(d.oak);
  g.position.set(-24.8, 0, -9.4);
  s.add(g);
  s.add(contactShadow(1.3, 1.9, -24.8, -9.4, 0.4));
  d.colliders.push(box(-24.8, -9.4, 1.4, 2.0));
  d.look(g, 'The guest bed', 'Nearer the back door than the spare room is, for guests who come by the back door and go by it, which is the kind that come.', undefined, undefined, 3);
  // the table by the bed head, against the north wall, with the candle, a jug and a book
  const table = placed(d, sideTable(d.oak, 0.8, 0.32, 0.72), -23.4, 0, north + 0.17);
  d.colliders.push(box(-23.4, north + 0.17, 0.85, 0.38));
  const c = candlestick();
  c.position.set(-23.15, 0.72, north + 0.17);
  still.add(c);
  glow(d, -23.15, 1.0, north + 0.3, 0.5);
  const water = waterJugAndGlass();
  water.position.set(-23.6, 0.72, north + 0.14);
  still.add(water);
  const bk = bookHeap(2);
  bk.position.set(-23.5, 0.72, north + 0.2);
  bk.rotation.y = 0.4;
  bk.scale.setScalar(0.8);
  still.add(bk);
  d.look(table, 'The table by the bed', 'A candle, a jug, and a book that has been started by six different guests and finished by none of them.', undefined, undefined, 2.4);
  // the chair in the east corner, turned to the room
  const ch = chairWithHeart(d.oak);
  placed(d, ch, -22.3, 0, -9.9, Math.PI * 0.75);
  s.add(contactShadow(0.5, 0.5, -22.3, -9.9, 0.35));
  d.colliders.push(post(-22.3, -9.9, 0.3));
  d.look(ch, 'A chair for a guest', 'Set where a tall visitor can sit without his hat touching the vault, after the first time it did.', undefined, undefined, 2.4);
  // the pegs on the east wall, a cloak left on one, a pack on the floor by it
  const pegs = placed(d, pegRail(3), east - 0.02, 1.42, -8.3, -Math.PI / 2);
  const cloak = pegCloak('#5a5a66');
  cloak.position.set(east - 0.05, 1.4, -8.3);
  cloak.rotation.y = -Math.PI / 2;
  still.add(cloak);
  d.colliders.push(box(east - 0.2, -8.3, 0.4, 0.5));
  d.look(pegs, 'The pegs', 'A grey cloak that was left behind and is kept in case, and two pegs for whatever comes next.', undefined, undefined, 2.4);
  const pk = placed(d, pack('#5a4a3a'), -22.1, 0, -9.0, -0.6);
  d.colliders.push(post(-22.1, -9.0, 0.25));
  d.look(pk, 'A pack', 'Packed, which is more than can be said for his own, and left here by someone who meant to come back for it.', undefined, undefined, 2.4);
  // a rug between the bed and the chair, a picture over the bed and a small one over the table
  const rugM = rug(1.0, 1.6, kilimRug('#3a5a4a', '#e4d6b4', '#7a2e22', '#c8a048'), '#3a5a4a');
  rugM.position.set(-23.5, 0, -9.0);
  s.add(rugM);
  const p1 = framedPicture(0.36, 0.28, 'tree');
  p1.position.set(west + 0.006, 1.3, -9.3);
  p1.rotation.y = Math.PI / 2;
  still.add(p1);
  const p2 = framedPicture(0.3, 0.24, 'lane');
  p2.position.set(-23.4, 1.3, north + 0.006);
  still.add(p2);
  settle(d, still);
  d.fill('#ffc070', 1.5, 5.5, -23.6, 1.5, -9.0);
  quiet(d, from);
};

/**
 * The back room, north of the west hall: the room where things go that are too good to throw away
 * and too odd to put anywhere else. Crates with other people's names on them, a chair with three
 * legs, a ladder, and shapes under dust-sheets. x -21.2..-17.4, z -10..-7; the door is in the
 * south wall at x -19.6.
 */
const back = (d: RoomCtx): void => {
  const s = d.scene;
  const from = s.children.length;
  const still = new THREE.Group();
  const east = -17.4 - T / 2, west = -21.2 + T / 2, north = -10 + T / 2;
  // crates stacked in the west corner, a lantern lit on the low one
  const c1 = placed(d, crate(0.5, 0.36, 0.4), -20.72, 0, -9.5, 0.05);
  const c2 = crate(0.46, 0.34, 0.38);
  c2.position.set(-20.7, 0.36, -9.48);
  c2.rotation.y = -0.12;
  still.add(c2);
  const c3 = placed(d, crate(0.5, 0.36, 0.4), -20.72, 0, -8.95, -0.08);
  s.add(contactShadow(0.5, 1.0, -20.72, -9.22, 0.35));
  d.colliders.push(box(-20.72, -9.22, 0.56, 1.0));
  d.look(c1, 'The crates', 'Three crates from three removals, none of them his, each with somebody else’s name on the side and his things inside.', undefined, undefined, 2.6);
  const lamp = placed(d, candleLantern(), -20.7, 0.36, -8.95);
  glow(d, -20.7, 0.5, -8.7, 0.6);
  d.look(lamp, 'A lantern on a crate', 'Lit when he came in to find one thing, and left burning because he found three others.', undefined, undefined, 2.4);
  const plates = plateStack(4, '#8a2a22');
  plates.position.set(-20.7, 0.7, -9.5);
  still.add(plates);
  void c3;
  // an armchair under a sheet against the north wall, and something tall under another in the east corner
  const sheeted = placed(d, dustSheet(0.8, 0.95, 0.75, 0.5), -19.25, 0, -9.3, -0.4);
  d.colliders.push(box(-19.25, -9.3, 1.0, 0.95));
  d.look(sheeted, 'Something under a sheet', 'He knows what it is. He has not looked, in case it has changed its mind about being that.', undefined, undefined, 2.6);
  const tall = placed(d, dustSheet(0.5, 1.7, 0.4), -17.95, 0, -9.45, -0.1);
  d.colliders.push(box(-17.95, -9.45, 0.6, 0.5));
  d.look(tall, 'Something tall under a sheet', 'A clock that stopped the year his father died and was covered rather than mended, which is not the same thing but passes for it.', undefined, undefined, 2.6);
  // a chair on its side with a leg off, by the east wall
  const broken = chair(d.oak, null);
  broken.rotation.set(0, 0.5, -Math.PI / 2);
  broken.position.set(-18.05, 0.25, -8.25);
  still.add(broken);
  const leg = turnedLeg(0.42, 0.026, d.oak);
  leg.rotation.set(0, 0, Math.PI / 2 - 0.2);
  leg.position.set(-18.35, 0.03, -7.85);
  still.add(leg);
  d.colliders.push(box(-18.1, -8.2, 0.7, 0.7));
  s.add(contactShadow(0.7, 0.7, -18.1, -8.2, 0.3));
  d.look(broken, 'A chair with three legs', 'It gave way under a Sackville-Baggins at tea, which is the one good thing it ever did, and it is kept for that.', undefined, undefined, 2.6);
  // the ladder leant on the east wall by the door, an umbrella and boots in the west corner by the door
  const ladd = placed(d, ladder(1.6, 0.36), -18.05, 0, -7.6, Math.PI / 2);
  ladd.rotation.z = -0.3;
  d.colliders.push(post(-18.0, -7.6, 0.22));
  d.look(ladd, 'A ladder', 'For the high cupboard in the kitchen, kept here so that nobody reaches the high cupboard.', undefined, undefined, 2.6);
  const umb = umbrellaClosed('#3a2a2a', 0.18);
  umb.position.set(-20.85, 0, -7.6);
  still.add(umb);
  const bt = boots();
  bt.position.set(-20.6, 0, -7.5);
  bt.rotation.y = 1.2;
  still.add(bt);
  d.colliders.push(box(-20.75, -7.55, 0.5, 0.4));
  // a rolled rug leant across the corner behind the crates, a basket of odds on the floor between the sheets and the broken chair, cobwebs in the top corners
  const roll = cylMesh(0.1, 0.1, 1.5, M.cloth('#7a2e22'), west + 0.25, 0.72, north + 0.3, 10);
  roll.rotation.set(0.35, 0, 0.3);
  still.add(roll);
  const odds = basket(0.16, 0.12, 'empty');
  odds.position.set(-18.55, 0, -8.78);
  still.add(odds);
  [bottle(0.22), crock(0.12, 0.05)].forEach((o, i) => { o.position.set(-18.6 + i * 0.08, 0.06, -8.8 + i * 0.05); still.add(o); });
  d.colliders.push(post(-18.55, -8.78, 0.2));
  [[east - 0.1, north + 0.1, Math.PI / 4], [west + 0.1, north + 0.1, -Math.PI / 4]].forEach(([x, z, ry]) => {
    const web = cobweb(0.4);
    web.position.set(x, 1.6, z);
    web.rotation.y = ry;
    s.add(web);
  });
  settle(d, still);
  d.fill('#ffb860', 1.3, 5, -20.2, 1.3, -8.7);
  quiet(d, from);
};

/**
 * The storage beside the pantry, through its west wall: crates and sacks, casks on end, the
 * ladder, a bin of empty bottles, pictures turned to the wall, and every mathom Bilbo meant to
 * throw away. x -19..-15, z -13..-10; the door is in the east wall at z -10.8.
 */
const storage = (d: RoomCtx): void => {
  const s = d.scene;
  const from = s.children.length;
  const still = new THREE.Group();
  const east = -15 - T / 2, west = -19 + T / 2, north = -13 + T / 2, south = -10 - T / 2;
  // the lantern on its bracket inside the door
  const lamp = placed(d, bracketLantern(), east - 0.02, 1.4, -11.95, -Math.PI / 2);
  glow(d, east - 0.3, 1.2, -11.95, 0.6);
  d.look(lamp, 'The storage lantern', 'Lit for anyone going in after something, and left lit by everyone coming out without it.', undefined, undefined, 2.4);
  // casks on end in the north-east corner
  [[-15.55, -12.45, 0.6], [-16.15, -12.5, 2.1]].forEach(([x, z, ry]) => {
    const ck = cask(0.26, 0.7);
    ck.position.set(x, 0, z);
    ck.rotation.y = ry;
    still.add(ck);
    d.colliders.push(post(x, z, 0.28));
  });
  const small = placed(d, cask(0.2, 0.55), -15.5, 0, -11.75, 1.3);
  d.colliders.push(post(-15.5, -11.75, 0.22));
  d.look(small, 'The casks', 'Empty, every one, and kept because a cask is a useful thing, which is what he said about the last twelve.', undefined, undefined, 2.6);
  // crates stacked along the west wall with the mathoms on them
  const cr1 = placed(d, crate(0.6, 0.4, 0.45), west + 0.33, 0, -11.0, 0.04);
  const cr2 = crate(0.56, 0.38, 0.42);
  cr2.position.set(west + 0.34, 0.4, -11.02);
  cr2.rotation.y = -0.1;
  still.add(cr2);
  const cr3 = crate(0.5, 0.36, 0.4);
  cr3.position.set(west + 0.3, 0, -11.65);
  cr3.rotation.y = 0.1;
  still.add(cr3);
  s.add(contactShadow(0.6, 1.2, west + 0.32, -11.3, 0.35));
  d.colliders.push(box(west + 0.32, -11.3, 0.66, 1.3));
  d.look(cr1, 'Crates of mathoms', 'Things with no use and a great deal of history, given to him by people who had been given them. One day he will give them on, which is what they are for.', undefined, undefined, 2.6);
  const plates = plateStack(5, '#2f5aa0');
  plates.position.set(west + 0.3, 0.78, -11.0);
  still.add(plates);
  const bk = bookHeap(3);
  bk.position.set(west + 0.3, 0.36, -11.65);
  bk.rotation.y = 0.5;
  still.add(bk);
  const bkt = bucket();
  bkt.position.set(west + 0.3, 0, -12.2);
  still.add(bkt);
  d.colliders.push(post(west + 0.3, -12.2, 0.16));
  // a bin of empty bottles under the north wall, the ladder leant beside it
  const bin = bottleBin();
  bin.position.set(-18.1, 0, north + 0.25);
  still.add(bin);
  d.colliders.push(box(-18.1, north + 0.25, 0.6, 0.4));
  const ladd = placed(d, ladder(1.6, 0.36), -17.3, 0, north + 0.6);
  ladd.rotation.x = -0.3;
  d.colliders.push(post(-17.3, north + 0.45, 0.24));
  d.look(ladd, 'The storage ladder', 'For the top of the stack, where the things are that he has decided about. Nothing has come down it in years.', undefined, undefined, 2.6);
  // sacks along the south wall, and the pictures turned to it
  const sk1 = placed(d, flourSack(), -17.2, 0, south - 0.26, 0.3);
  const sk2 = placed(d, flourSack(), -17.68, 0, south - 0.28, -0.5);
  d.colliders.push(post(-17.2, south - 0.26, 0.22), post(-17.68, south - 0.28, 0.22));
  d.look(sk1, 'Sacks', 'Meal and dried peas against a hard winter, bought the year of a soft one and never opened, because the next winter might be the hard one.', undefined, undefined, 2.4);
  void sk2;
  const frames = new THREE.Group();
  [[0.44, 0.34, 'hill', 0], [0.4, 0.3, 'lane', 0.06], [0.36, 0.28, 'water', 0.12]].forEach(([w, h, kind, off]) => {
    const f = framedPicture(w as number, h as number, kind as 'hill' | 'lane' | 'water', DARK_WOOD);
    f.position.set(0.04 * (off as number) / 0.06, (h as number) / 2 + 0.02, -(off as number));
    f.rotation.set(0.22, Math.PI, 0);
    frames.add(f);
  });
  placed(d, frames, -18.35, 0, south - 0.14);
  d.colliders.push(box(-18.35, south - 0.2, 0.5, 0.36));
  d.look(frames, 'Pictures, face to the wall', 'Relations, mostly. They came down the day after the party and have not asked to go back up.', undefined, undefined, 2.4);
  // an umbrella and a walking-stick jammed in the corner, cobwebs where the vault meets the walls
  const umb = umbrellaClosed('#2a3a2a', 0.14);
  umb.position.set(west + 0.14, 0, -12.6);
  umb.rotation.y = 0.8;
  still.add(umb);
  const crk = crock(0.3, 0.13);
  crk.position.set(-16.6, 0, north + 0.3);
  still.add(crk);
  d.colliders.push(post(-16.6, north + 0.3, 0.15));
  [[east - 0.1, north + 0.1, -Math.PI / 4], [west + 0.1, south - 0.1, -Math.PI / 4]].forEach(([x, z, ry]) => {
    const web = cobweb(0.45);
    web.position.set(x, 1.6, z);
    web.rotation.y = ry;
    s.add(web);
  });
  settle(d, still);
  d.fill('#ffc070', 1.7, 5, -17.0, 1.5, -11.5);
  quiet(d, from);
};

/** Furnishes the four rooms of the plan beyond the main ones. */
export const extraRooms = (d: RoomCtx): void => {
  spare(d);
  guest(d);
  back(d);
  storage(d);
};
