import * as THREE from 'three';

import { BRASS, DARK_WOOD, IRON, boxMesh, candlestick, contactShadow, cylMesh, mat, mergeByMaterial, pipe, shadowed, slab, sphereMesh } from '../build';
import { M, repeated } from '../materials';
import { braidedRug, mountainMap, parchment, parlourRug, runnerRug, shireMap } from '../textures';
import { box, post } from '../types';
import { RoomCtx } from './ctx';
import { barometer, bottle, carvedPost, clothJar, copperPan, crock, framedPicture, herbBunch, mantelClock, onionString, ovalPortrait, sconce, smallChest, tapestry, tin, wallMirror, wallPlate } from './decor';
import { armchair, bookStackDetailed, bookcase, chairWithHeart, coatPegs, dresser, fireplace, hallTable, ironChandelier, redBook, turned, turnedLeg, writingDesk } from './furniture';
import { basket, bed, cheeseWheel, cushion, kettle, pipeStand, plateStack, sideboard, teaTray } from './furniture2';
import { bellows, bench, bookHeap, boots, broom, bucket, candelabra, candleLantern, cheeseUnderCloth, clothesOnChair, coatOnChair, dishcloth, dressingGown, flourSack, framedMap, fruitBowl, garlicString, hearthRug, inkwellSet, kilimRug, letters, loosePillow, oilLamp, openBook, openChest, plantStand, plateRack, pottedPlant, ragRunner, refectoryTable, roundRug, rug, scrollJar, slippers, spectacles, stool, throwOnArm, umbrellaClosed, vegBasket, walkingStick, waterJugAndGlass } from './furniture3';
import { DESK_WINDOW, T } from './plan';

// The front rooms of Bag End, the ones with windows on the garden: the entrance hall, the parlour
// with Bilbo's desk, the kitchen, the dining room, the study and the bedroom. Each is furnished
// the way the film's rooms are: a life's worth of things in every bay, rugs on rugs, books in
// piles, and a clear walk of a yard's width through it from door to door.

/** Puts a room's still clutter in the scene as a few merged draws, every flame in it registered first. */
const settle = (d: RoomCtx, still: THREE.Group): void => {
  still.traverse((o) => { if (o.name === 'flame') d.flames.push(o); });
  shadowed(still);
  d.scene.add(mergeByMaterial(still));
};

/** Puts a thing in the scene on its own, so it can be looked at. */
const placed = (d: RoomCtx, o: THREE.Object3D, x: number, y: number, z: number, ry = 0): THREE.Object3D => {
  o.position.set(x, y, z);
  o.rotation.y = ry;
  o.traverse((c) => { if (c.name === 'flame') d.flames.push(c); });
  d.scene.add(o);
  return o;
};

export const entrance = (d: RoomCtx): void => {
  const s = d.scene;
  const still = new THREE.Group();
  const chandelier = ironChandelier(8);
  chandelier.position.set(0, 1.75, -2.6);
  s.add(chandelier);
  chandelier.traverse((o) => { if (o.name === 'flame') d.flames.push(o); });
  d.fill('#ffc070', 3.5, 8, 0, 1.85, -2.6);
  d.look(chandelier, 'The chandelier', 'An iron ring of candles, hung a little low for anyone over four foot. A wizard’s hat has been knocked off by it more than once, and the wizard has said things.', undefined, undefined, 3.2);
  // a patterned rug across the hall before the door, as the film has, and the runner on from it toward the oak hall
  const cross = rug(1.0, 2.2, kilimRug('#2f5a3a', '#e4d6b4', '#8a2a22', '#d9b24a'), '#2f5a3a');
  cross.position.set(0, 0, -1.75);
  cross.rotation.y = Math.PI / 2;
  s.add(cross);
  const runner = rug(0.9, 2.0, runnerRug(), '#7a2e22');
  runner.position.set(0, 0, -3.4);
  s.add(runner);
  // the carved post of the film's hall, at the corner by the table, a sconce on the east wall and one in the west corner by the door
  const postM = carvedPost(1.75);
  postM.position.set(2.6 - T / 2 - 0.3, 0, -0.4 - T / 2 - 0.3);
  s.add(postM);
  d.colliders.push(post(2.6 - T / 2 - 0.3, -0.4 - T / 2 - 0.3, 0.2));
  d.look(postM, 'The carved post', 'Oak, carved with a vine that climbs it and never reaches the top. Bungo had it done by a dwarf, which was unusual, and paid him in cake, which was not.', undefined, undefined, 2.5);
  [[-2.3, -0.4 - T / 2 - 0.006, Math.PI, 0, -0.35], [2.6 - T / 2 - 0.006, -1.0, -Math.PI / 2, -0.35, 0]].forEach(([x, z, ry, lx, lz]) => {
    const sc = sconce();
    sc.position.set(x, 1.38, z);
    sc.rotation.y = ry;
    s.add(sc);
    d.flames.push(sc.getObjectByName('flame')!);
    const l = new THREE.PointLight('#ffc070', 1.4, 4, 2);
    l.position.set(x + lx, 1.45, z + lz);
    s.add(l);
  });
  // the hall table stands along the east wall, halfway down it, under the barometer: against a
  // wall and out of the line of every door
  const table = hallTable(d.oak);
  table.position.set(2.17, 0, -2.5);
  table.rotation.y = -Math.PI / 2;
  s.add(table);
  s.add(contactShadow(0.5, 0.9, 2.17, -2.5, 0.35));
  d.colliders.push(box(2.17, -2.5, 0.5, 0.95));
  d.look(table, 'The hall table', 'Apples in a bowl, a candle, and the morning’s letters. Three of them are from the Sackville-Bagginses, and all three are about the spoons.', undefined, undefined, 2.6);
  const c = candlestick();
  c.position.set(2.04, 0.8, -2.12);
  s.add(c);
  d.flames.push(c.getObjectByName('flame')!);
  const post2 = letters(4);
  post2.position.set(2.3, 0.8, -2.4);
  post2.rotation.y = -0.4;
  still.add(post2);
  // the hall chair beside the table, its back to the east wall, with a coat thrown over it by someone who meant to hang it up
  const chair = chairWithHeart(d.oak);
  chair.position.set(2.05, 0, -3.55);
  chair.rotation.y = -Math.PI / 2 + 0.2;
  chair.add(coatOnChair('#4a5a3a'));
  s.add(chair);
  d.colliders.push(post(2.05, -3.55, 0.26));
  d.look(chair, 'The hall chair', 'For taking boots off, and for the long wait while a wizard decides whether he is coming in. The coat over it is Bilbo’s second-best, which has been going to be hung up since Tuesday.', undefined, undefined, 2.5);
  // the coat pegs on the west wall between the door and the parlour, clear of the little window
  const pegs = coatPegs(d.oak);
  pegs.position.set(-2.6 + T / 2 + 0.08, 0, -1.2);
  pegs.rotation.y = Math.PI / 2;
  s.add(pegs);
  d.look(pegs, 'The coat pegs', 'A hooded travelling cloak, a tall blue hat left behind by someone who went out without it, and a walking stick, kept by the door for leaving in a hurry without a pocket-handkerchief.', undefined, undefined, 2.6);
  const stand = cylMesh(0.1, 0.09, 0.4, mat('#5a4a3a', { roughness: 0.9 }), 2.15, 0.2, -1.25, 12);
  s.add(stand);
  [0.1, -0.08, 0.02].forEach((o, i) => {
    const u = cylMesh(0.012, 0.012, 0.8, [mat('#2a2a3a'), mat('#5a2a2a'), BRASS][i], 2.15 + o, 0.55, -1.25 + o * 0.5, 6);
    u.rotation.z = o * 1.5;
    s.add(u);
  });
  d.colliders.push(post(2.15, -1.25, 0.14));
  d.look(stand, 'The umbrella stand', 'Three umbrellas, two of them not Bilbo’s, and a walking-cane with a sword in it left by a visiting dwarf who has not yet come back for it.', undefined, undefined, 2.5);
  // boots by the door, and a stick and an umbrella leant where the hand finds them going out, on the
  // west side, since the door swings in along the east wall
  const bootsM = placed(d, boots(), -0.95, 0, -0.8, -0.3);
  d.colliders.push(post(-0.95, -0.8, 0.17));
  d.look(bootsM, 'A pair of boots', 'Dwarf boots, iron at the toe, left by the door the morning they all went and never sent for. Bilbo keeps meaning to. They are far too heavy to post.', undefined, undefined, 2.4);
  const stick = walkingStick(0);
  stick.position.set(-1.12, 0, -0.74);
  stick.rotation.set(0.16, 0, -0.06);
  still.add(stick);
  const umb = umbrellaClosed('#3a4a2a', 0);
  umb.position.set(-1.27, 0, -0.75);
  umb.rotation.set(0.15, 0, 0.08);
  still.add(umb);
  d.colliders.push(post(-1.2, -0.72, 0.12));
  // the little windows either side of the door, as the film has them: a candlestick on the east sill, and under the west one a small shelf with the apples on it and a geranium on its sill
  const sillCandle = candlestick();
  sillCandle.position.set(1.7, 0.98, -0.72);
  s.add(sillCandle);
  d.flames.push(sillCandle.getObjectByName('flame')!);
  const shelf = new THREE.Group();
  shelf.add(boxMesh(0.6, 0.035, 0.28, d.oak, 0, 0.6, 0));
  [-0.22, 0.22].forEach((x) => shelf.add(boxMesh(0.05, 0.56, 0.24, d.oak, x, 0.3, -0.02)));
  shelf.add(boxMesh(0.5, 0.04, 0.2, DARK_WOOD, 0, 0.06, -0.02));
  shelf.position.set(-1.7, 0, -0.4 - T / 2 - 0.23);
  still.add(shelf);
  d.colliders.push(box(-1.7, -0.82, 0.62, 0.36));
  const bask = placed(d, basket(0.17, 0.12, 'apples'), -1.7, 0.618, -0.82, 0.4);
  d.look(bask, 'A basket of apples', 'From the tree by the gate, which gives more than one hobbit can eat and exactly as many as one hobbit and thirteen guests can. Taken one at a time, going out.', undefined, undefined, 2.4);
  // the map of the Shire hangs flat on the west wall above the cap rail, in its frame, on a cord to a nail
  const mapM = framedMap(0.9, 0.68, 'shire');
  mapM.position.set(-2.6 + T / 2 + 0.004, 1.47, -3.95);
  mapM.rotation.y = Math.PI / 2;
  s.add(mapM);
  d.look(mapM, 'A map of the Shire', 'Hobbiton, Bywater, the Water and the Hill, drawn in Bilbo’s hand. Beyond the edge of it he has written: here be dragons, probably.', undefined, undefined, 3);
  const baro = barometer();
  baro.position.set(2.6 - T / 2 - 0.006, 1.3, -2.5);
  baro.rotation.y = -Math.PI / 2;
  s.add(baro);
  // a small travelling chest under the map, a stool beside it with the lantern for the path, and a picture of the Hill over the hall chair
  const chest = smallChest();
  chest.position.set(-2.6 + T / 2 + 0.31, 0, -3.8);
  chest.rotation.y = Math.PI / 2;
  s.add(chest);
  s.add(contactShadow(0.6, 0.4, -2.6 + T / 2 + 0.31, -3.8, 0.35));
  d.colliders.push(box(-2.6 + T / 2 + 0.31, -3.8, 0.5, 0.65));
  d.look(chest, 'A travelling chest', 'Packed, unpacked, and packed again. The handkerchiefs are in it this time; it is the rest that he will forget.', undefined, undefined, 2.4);
  const stoolM = stool(d.oak);
  stoolM.position.set(-2.15, 0, -4.42);
  still.add(stoolM);
  d.colliders.push(post(-2.15, -4.42, 0.2));
  const lamp = placed(d, candleLantern(), -2.15, 0.42, -4.42);
  d.look(lamp, 'The lantern', 'For the path down to the gate on dark nights, and for finding the gate at all on the way back. It has been lit for one wizard and thirteen dwarves, and it has not been the same lantern since.', undefined, undefined, 2.4);
  const pic = framedPicture(0.5, 0.38, 'hill');
  pic.position.set(2.6 - T / 2 - 0.006, 1.35, -3.6);
  pic.rotation.y = -Math.PI / 2;
  s.add(pic);
  d.look(pic, 'A picture of the Hill', 'Bag End from the lane, painted the summer the oak was planted, when the door was blue. It did not stay blue.', undefined, undefined, 2.6);
  d.look(baro, 'The barometer', 'It says Change. It has said Change since Bilbo bought it, which he took as a sign, eventually.', undefined, undefined, 2.5);
  // the empty bays either side of the way in: a picture each, and plates on the east wall either side of the barometer
  [[-1.7, 'lane'], [1.7, 'tree']].forEach(([x, kind]) => {
    const p = framedPicture(0.42, 0.32, kind as 'lane' | 'tree');
    p.position.set(x as number, 1.3, -4.8 + T / 2 + 0.006);
    still.add(p);
  });
  [[-1.85, 1.45, '#2f5aa0'], [-3.05, 1.5, '#8a2a22']].forEach(([z, y, rim]) => {
    const pl = wallPlate(0.095, rim as string);
    pl.position.set(2.6 - T / 2 - 0.006, y as number, z as number);
    pl.rotation.y = -Math.PI / 2;
    still.add(pl);
  });
  const plant = pottedPlant('geranium', 0.8);
  plant.position.set(-1.72, 0.98, -0.72);
  still.add(plant);
  settle(d, still);
};

export const parlour = (d: RoomCtx): void => {
  const s = d.scene;
  const still = new THREE.Group();
  const cx = -5.9;
  // the fireplace on the inner wall, as in the film, a little west of the window's axis so the way
  // through to the east hall beside it stays open
  const fx = -6.1;
  const fp = fireplace(d.brickMat);
  fp.position.set(fx, 0, -4.8 + T / 2 + 0.3);
  s.add(fp);
  // the fire sits in the builder's grate basket
  d.fire.group.position.set(fx, 0.05, -4.8 + T / 2 + 0.36);
  s.add(d.fire.group);
  d.colliders.push(box(fx, -4.5, 2.2, 1.1), post(fx - 1.35, -4.0, 0.3));
  d.look(fp, 'The fire', 'Laid every morning and lit every evening, whether anyone is home or not. The kettle on the crane has been just about to boil for sixty years.', undefined, undefined, 3.5);
  // the chimney breast comes out as far as the shelf, so the mantel things stand on a board in front of it
  const mantelY = 1.645, mantelZ = -4.8 + T / 2 + 0.3 + 0.38;
  s.add(boxMesh(2.3, 0.03, 0.22, DARK_WOOD, fx, 1.63, -4.8 + T / 2 + 0.3 + 0.33));
  const clock = mantelClock();
  clock.position.set(fx, mantelY, mantelZ);
  s.add(clock);
  d.look(clock, 'The clock', 'It says eleven. It has said eleven since the morning of the party, and nobody has had the heart to wind it.', undefined, undefined, 3);
  [fx - 0.7, fx + 0.7].forEach((x) => {
    const c = candlestick();
    c.position.set(x, mantelY, mantelZ);
    s.add(c);
    d.flames.push(c.getObjectByName('flame')!);
  });
  const mantelLight = new THREE.PointLight('#ffc070', 0.9, 4, 2);
  mantelLight.position.set(fx, mantelY + 0.25, mantelZ + 0.5);
  s.add(mantelLight);
  const envelope = boxMesh(0.14, 0.09, 0.006, mat('#e9dcbb', { roughness: 0.9 }), fx + 0.35, mantelY + 0.045, mantelZ + 0.03);
  envelope.rotation.y = 0.2;
  envelope.rotation.x = -0.15;
  s.add(envelope);
  const seal = new THREE.Mesh(new THREE.CircleGeometry(0.012, 10), mat('#8a1a1a', { roughness: 0.5 }));
  seal.position.set(0, -0.01, 0.004);
  envelope.add(seal);
  const glint = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.003, 6, 16), mat('#ffd36a', { metalness: 0.4, roughness: 0.4, emissive: '#ffb020', emissiveIntensity: 0.5 }));
  glint.position.set(0.03, 0.015, 0.0);
  glint.rotation.x = 0.3;
  envelope.add(glint);
  d.envelopeGlint = glint;
  d.look(envelope, 'An envelope', 'Sealed, and addressed in a shaky hand: Frodo. It weighs more than a letter should, and it has been left on the mantelpiece on purpose, after some argument.', undefined, undefined, 2.5);
  // the pipe rack on the mantel, by the left-hand candle
  const rack = placed(d, pipeStand(), fx - 0.4, mantelY, mantelZ + 0.02);
  d.look(rack, 'The pipe rack', 'Three pipes and the jar of Old Toby. One pipe is for the mornings, one for the evenings, and one for when a visitor has brought his own and the matter becomes competitive.', undefined, undefined, 2.6);
  // plates on the breast either side of the mantel, as the film's parlour has, the portraits, a picture of the Water, and a map pinned up by the door
  [[-0.85, '#2f5aa0'], [0.85, '#8a2a22']].forEach(([dx, rim]) => {
    const pl = wallPlate(0.11, rim as string);
    pl.position.set(fx + (dx as number), 1.93, -4.8 + T / 2 + 0.3 + 0.31);
    s.add(pl);
  });
  const water = framedPicture(0.46, 0.34, 'water');
  water.position.set(-9.2 + T / 2 + 0.006, 1.5, -3.9);
  water.rotation.y = Math.PI / 2;
  s.add(water);
  d.look(water, 'A picture of the Water', 'The mill and the bridge at Bywater, in the flat light of an afternoon with nothing to do. His mother painted it, and signed it, which she did not often do.', undefined, undefined, 2.6);
  const bungo = ovalPortrait('#d8b090', '#4a3a2a', '#6a4a2a');
  bungo.position.set(fx - 2.3, 1.45, -4.8 + T / 2 + 0.03);
  s.add(bungo);
  d.look(bungo, 'Bungo Baggins', 'Bilbo’s father, who built this hole for his wife, and was never seen to hurry in his life.', undefined, undefined, 3);
  const bella = ovalPortrait('#e8c8a8', '#2f5a3a', '#3a2a1a');
  bella.position.set(-2.6 + T / 2 + 0.03, 1.45, -1.15);
  bella.rotation.y = -Math.PI / 2;
  s.add(bella);
  d.look(bella, 'Belladonna Took', 'Bilbo’s mother, one of the Old Took’s remarkable daughters, who did not have adventures after she married, as far as anyone knows.', undefined, undefined, 3);
  const pinned = new THREE.Group();
  pinned.add(new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.74), mat('#ffffff', { map: mountainMap(), roughness: 0.95 })));
  [[-0.26, 0.35], [0.26, 0.35], [-0.26, -0.35], [0.25, -0.34]].forEach(([x, y]) => pinned.add(sphereMesh(0.007, BRASS, x, y, 0.004, 6)));
  pinned.position.set(-2.6 + T / 2 + 0.03, 1.4, -4.05);
  pinned.rotation.y = -Math.PI / 2;
  s.add(pinned);
  d.look(pinned, 'A map, pinned up', 'The Wild, from the Edge of it to the Mountain, copied out large so he could follow the road with a finger from his chair. There is a thumb-mark where the forest is.', undefined, undefined, 2.6);
  // the big rug, and a small kilim thrown across it at an angle, as the film has, and a braided one before the hearth
  const big = rug(2.0, 3.0, parlourRug(), '#2f5a3a');
  big.position.set(cx, 0, -2.8);
  big.rotation.y = Math.PI / 2;
  s.add(big);
  const kilim = rug(0.9, 1.4, kilimRug(), '#7a2e22');
  kilim.position.set(-5.25, 0.012, -2.3);
  kilim.rotation.y = 0.35;
  s.add(kilim);
  d.look(kilim, 'A small rug', 'Woven a long way east of here and carried most of the way home on a pony. It is laid across the big one at an angle because that is the angle it was dropped at, and it has stayed.', undefined, undefined, 2.4);
  const hearth = hearthRug(0.8, braidedRug(['#7a2e22', '#b8864a', '#4e3a2a', '#9a4030']), '#4e3a2a');
  hearth.position.set(fx, 0.0, -3.4);
  s.add(hearth);
  // the two chairs are drawn up to the fire, a little forward of the hearth stone and turned in
  // toward each other, with the tea table between them at their elbows; the way from the hall
  // door to the kitchen door passes on the window side of them, a good yard wide
  const chairZ = -2.85;
  const chairA = armchair('#6a3a2a');
  chairA.position.set(fx - 1.05, 0, chairZ);
  chairA.rotation.y = Math.PI - 0.65;
  chairA.add(loosePillow(0.34, 0.3, '#c8a048'));
  chairA.children[chairA.children.length - 1].position.set(0, 0.47, -0.1);
  s.add(chairA);
  const chairB = armchair('#3a5a3a');
  chairB.position.set(fx + 1.05, 0, chairZ);
  chairB.rotation.y = Math.PI + 0.65;
  const pillowB = loosePillow(0.34, 0.3, '#7a2e22');
  pillowB.position.set(0.02, 0.47, -0.1);
  pillowB.rotation.y = 0.2;
  chairB.add(pillowB);
  const throwM = throwOnArm('#8a6a3a');
  chairB.add(throwM);
  s.add(chairB);
  d.colliders.push(box(fx - 1.05, chairZ, 0.85, 0.85), box(fx + 1.05, chairZ, 0.85, 0.85));
  s.add(contactShadow(0.9, 0.9, fx - 1.05, chairZ), contactShadow(0.9, 0.9, fx + 1.05, chairZ));
  d.look(chairA, 'An armchair', 'Bilbo’s, by the dent in it. The other is for a wizard, who fills it and the room.', undefined, undefined, 3);
  d.look(chairB, 'The other armchair', 'Nobody sits in it but Gandalf, and nobody else would fit. A faint smell of pipe-smoke and fireworks.', undefined, undefined, 3);
  d.look(throwM, 'A woollen throw', 'Knitted by a Brandybuck aunt for a nephew twice the size. It goes over the knees of whoever has the fire, and over the wizard it reaches the knees and no further.', undefined, undefined, 2.4);
  // the bellows on the hearth stone by the fender, and a bottle and glass on the floor at the wizard's chair, on its far side from the table
  const bell = placed(d, bellows(), fx + 0.5, 0.04, -3.55, -0.4);
  d.look(bell, 'The bellows', 'Leather gone soft as a glove. They wheeze. Gandalf says the fire should answer to a word, and then uses the bellows like anybody else.', undefined, undefined, 2.4);
  const wine = bottle(0.26);
  wine.position.set(fx + 1.6, 0, chairZ - 0.2);
  still.add(wine);
  const glass = cylMesh(0.028, 0.022, 0.09, new THREE.MeshStandardMaterial({ color: '#e8f0e4', roughness: 0.1, transparent: true, opacity: 0.3, depthWrite: false }), fx + 1.62, 0.045, chairZ + 0.02, 10);
  still.add(glass);
  // the tea table between the chairs, its edge a hand's breadth clear of the hearth stone and a
  // foot clear of the fender
  const tx = fx, tz = -2.72, ty = 0.0;
  const table = new THREE.Group();
  table.add(cylMesh(0.3, 0.3, 0.03, d.oak, 0, 0.52, 0, 24));
  table.add(turned([[0.05, 0], [0.09, 0.02], [0.04, 0.1], [0.06, 0.25], [0.035, 0.4], [0.05, 0.5]], d.oak, 14));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const foot = boxMesh(0.22, 0.035, 0.05, d.oak, Math.cos(a) * 0.12, 0.02, Math.sin(a) * 0.12);
    foot.rotation.y = -a;
    table.add(foot);
  }
  table.position.set(tx, ty, tz);
  s.add(mergeByMaterial(table));
  s.add(contactShadow(0.7, 0.7, tx, tz, 0.3, 0.045));
  d.colliders.push(post(tx, tz, 0.3));
  const top = ty + 0.535;
  const china = mat('#f2ead8', { roughness: 0.4 });
  const pot = turned([[0.03, 0], [0.08, 0.03], [0.085, 0.09], [0.05, 0.13], [0.03, 0.14]], china, 16);
  pot.position.set(tx - 0.08, top, tz);
  s.add(pot);
  s.add(cylMesh(0.012, 0.018, 0.1, china, tx + 0.02, top + 0.09, tz, 8).rotateZ(-1.1));
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.008, 6, 14, Math.PI), china);
  handle.position.set(tx - 0.16, top + 0.07, tz);
  handle.rotation.z = Math.PI / 2;
  s.add(handle);
  s.add(cylMesh(0.03, 0.02, 0.03, china, tx - 0.08, top + 0.15, tz, 10));
  [[0.14, 0.12], [0.12, -0.14]].forEach(([dx, dz]) => {
    s.add(cylMesh(0.035, 0.028, 0.04, china, tx + dx, top + 0.02, tz + dz, 14));
    s.add(cylMesh(0.05, 0.05, 0.005, china, tx + dx, top + 0.002, tz + dz, 14));
  });
  const cakeM = mat('#c9933f', { roughness: 0.9 });
  s.add(cylMesh(0.07, 0.075, 0.04, cakeM, tx - 0.1, top + 0.02, tz + 0.18, 16));
  const cake2 = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.075, 0.04, 16, 1, false, 0, Math.PI * 1.6), cakeM);
  cake2.position.set(tx + 0.04, top + 0.02, tz - 0.02);
  s.add(cake2);
  d.look(pot, 'Tea', 'A pot gone cold, two cups and two seed cakes baked for a quiet supper. One already has a bite out of it, which is as far as the quiet supper got.', undefined, undefined, 2.6);
  const teaBook = bookStackDetailed(2);
  teaBook.position.set(tx - 0.2, top, tz - 0.2);
  teaBook.rotation.y = 0.5;
  still.add(teaBook);
  // the bookshelves on the west wall, clear of the kitchen door, an oil lamp lit on top of them
  const shelves = bookcase(d.oak, 1.2, 4, 1.65);
  shelves.position.set(-9.2 + T / 2 + 0.27, 0, -1.22);
  shelves.rotation.y = Math.PI / 2;
  s.add(shelves);
  d.colliders.push(box(-9.2 + T / 2 + 0.27, -1.22, 0.5, 1.3));
  d.look(shelves, 'The bookshelves', 'Elvish grammars, a history of the Shire in six volumes, maps that do not agree with each other, and three copies of a book about dwarves that Bilbo keeps meaning to return.', undefined, undefined, 3);
  const lamp = placed(d, oilLamp(), -8.79, 1.65, -1.0);
  d.look(lamp, 'The oil lamp', 'Lit at dusk and trimmed at ten, which is when the reading stops and the thinking starts. The thinking is done in the dark, to save oil.', undefined, undefined, 2.6);
  const lampLight = new THREE.PointLight('#ffc070', 0.7, 3, 2);
  lampLight.position.set(-8.6, 1.95, -1.0);
  s.add(lampLight);
  // books on the floor: a stack by the plant, a heap by Bilbo's chair, a heap kicked under the desk
  const stack = bookStackDetailed(5);
  stack.position.set(-3.35, 0, -1.45);
  s.add(stack);
  d.colliders.push(post(-3.35, -1.45, 0.16));
  const heapA = bookHeap(4);
  heapA.position.set(-6.45, 0, -1.2);
  heapA.rotation.y = 0.9;
  still.add(heapA);
  d.colliders.push(post(-6.45, -1.2, 0.18));
  const heapB = bookHeap(3);
  heapB.position.set(-5.45, 0, -1.05);
  heapB.rotation.y = -0.6;
  still.add(heapB);
  // a fern on a stand in the corner by the window
  const standM = plantStand(0.8);
  standM.position.set(-3.7, 0, -0.95);
  still.add(standM);
  const fern = placed(d, pottedPlant('fern', 1.1), -3.7, 0.8, -0.95);
  d.colliders.push(post(-3.7, -0.95, 0.22));
  d.look(fern, 'A fern', 'From the bank of the Water, in a pot that was a cake tin. It is watered when it is remembered and thrives on it, like most things in this hole.', undefined, undefined, 2.4);
  windowTable(d, cx, -1.2);
  settle(d, still);
};

/**
 * The table under the parlour window: a side table with the post, a book or two and a candle on
 * it, and no chair. The writing is done in the study, east of the hall.
 */
const windowTable = (d: RoomCtx, x: number, z: number): void => {
  const s = d.scene;
  const g = new THREE.Group();
  g.add(boxMesh(1.1, 0.05, 0.5, d.oak, 0, 0.74, 0));
  [[-0.48, -0.18], [0.48, -0.18], [-0.48, 0.18], [0.48, 0.18]].forEach(([lx, lz]) => { const l = turnedLeg(0.72, 0.03, d.oak); l.position.set(lx, 0, lz); g.add(l); });
  g.add(boxMesh(1.0, 0.04, 0.4, d.oak, 0, 0.22, 0));
  const top = 0.765;
  const sheet = (sx: number, sz: number, ry: number, lines: number, lift = 0) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.28), mat('#ffffff', { map: parchment(lines), roughness: 0.95, side: THREE.DoubleSide }));
    p.rotation.set(-Math.PI / 2, 0, ry);
    p.position.set(sx, top + 0.002 + lift, sz);
    g.add(p);
  };
  sheet(-0.1, 0.05, 0.3, 9);
  sheet(-0.02, -0.06, -0.25, 7, 0.002);
  const books = bookStackDetailed(3);
  books.position.set(0.32, top, -0.02);
  books.rotation.y = 0.2;
  g.add(books);
  const c = candlestick();
  c.position.set(-0.4, top, -0.1);
  g.add(c);
  g.position.set(x, 0, z);
  g.traverse((o) => { if (o.name === 'flame') d.flames.push(o); });
  shadowed(g);
  s.add(mergeByMaterial(g));
  s.add(contactShadow(1.1, 0.5, x, z, 0.4));
  d.colliders.push(box(x, z, 1.2, 0.55));
  d.look(g, 'The window table', 'The post, a seed list for the spring, and three pages carried in from the study to be read in the better light and not carried back. Nothing is written here; it is only read.', undefined, undefined, 2.6);
};

/** The desk under the study window, piled with papers, as the film has it. */
export const desk = (d: RoomCtx, dx: number, dz: number): void => {
  const s = d.scene;
  const desk = writingDesk(d.oak);
  desk.position.set(dx, 0, dz);
  desk.rotation.y = Math.PI;
  s.add(desk);
  s.add(contactShadow(1.5, 0.8, dx, dz, 0.45));
  d.colliders.push(box(dx, dz, 1.6, 0.9));
  const chair = chairWithHeart(d.oak);
  chair.position.set(dx, 0, dz - 0.7);
  s.add(chair);
  d.colliders.push(post(dx, dz - 0.7, 0.26));
  s.add(contactShadow(0.5, 0.5, dx, dz - 0.85, 0.3));
  d.look(chair, 'Bilbo’s chair', 'Worn to the shape of one particular hobbit. The papers on the desk are not private, exactly; he left them face up.', 'sit down', () => d.hooks.sit(), 2.4);
  const top = 0.765;
  const book = redBook();
  book.position.set(dx - 0.05, top, dz - 0.02);
  book.rotation.y = 0.06;
  s.add(book);
  d.look(book, 'The red book', 'Thick, bound in red leather, most of its pages still empty. The title has been crossed out and rewritten at least five times. Sit down to read what he has so far.', 'sit down', () => d.hooks.sit(), 2.4);
  const sheet = (x: number, z: number, ry: number, lines: number, title = '', lift = 0) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.28), mat('#ffffff', { map: parchment(lines, title), roughness: 0.95, side: THREE.DoubleSide }));
    p.rotation.set(-Math.PI / 2, 0, ry);
    p.position.set(x, top + 0.002 + lift, z);
    s.add(p);
    return p;
  };
  sheet(dx + 0.45, dz + 0.05, 0.3, 10);
  sheet(dx + 0.5, dz - 0.08, -0.2, 8, '', 0.002);
  sheet(dx - 0.52, dz - 0.1, 0.5, 11, 'Concerning Hobbits', 0.001);
  sheet(dx - 0.3, dz + 0.22, -0.7, 9, '', 0.003);
  const mapMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.32), mat('#ffffff', { map: mountainMap(), roughness: 0.95, side: THREE.DoubleSide }));
  mapMesh.rotation.set(-Math.PI / 2, 0, -0.35);
  mapMesh.position.set(dx + 0.42, top + 0.006, dz - 0.16);
  s.add(mapMesh);
  const roll = cylMesh(0.02, 0.02, 0.24, mat('#d9c8a0', { roughness: 0.9 }), dx + 0.5, top + 0.02, dz - 0.3, 10);
  roll.rotation.z = Math.PI / 2;
  roll.rotation.y = -0.35;
  s.add(roll);
  d.look(mapMesh, 'A map', 'A lonely mountain with a dragon drawn over it in red, and a hand pointing at a door that is not there. Held up to the moon, there might be more to read.', undefined, undefined, 2.2);
  s.add(cylMesh(0.03, 0.035, 0.05, new THREE.MeshStandardMaterial({ color: '#1a1a2a', roughness: 0.3 }), dx + 0.2, top + 0.025, dz - 0.25, 12));
  const quill = new THREE.Group();
  quill.add(cylMesh(0.002, 0.004, 0.22, mat('#f0e8d8'), 0, 0.11, 0, 6));
  const feather = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.14), mat('#f0e8d8', { side: THREE.DoubleSide }));
  feather.position.set(0.012, 0.17, 0);
  quill.add(feather);
  quill.position.set(dx + 0.2, top + 0.04, dz - 0.25);
  quill.rotation.set(0.5, 0, 0.6);
  s.add(quill);
  const deskCandle = candlestick();
  deskCandle.position.set(dx - 0.6, top, dz - 0.22);
  s.add(deskCandle);
  d.flames.push(deskCandle.getObjectByName('flame')!);
  const deskLight = new THREE.PointLight('#ffc070', 1.8, 4, 2);
  deskLight.position.set(dx - 0.6, top + 0.35, dz - 0.22);
  s.add(deskLight);
  const specs = spectacles();
  specs.position.set(dx - 0.3, top + 0.004, dz + 0.2);
  specs.rotation.y = 0.4;
  s.add(specs);
  const pipeM = pipe();
  pipeM.position.set(dx + 0.1, top + 0.01, dz + 0.25);
  pipeM.rotation.y = 0.25;
  s.add(pipeM);
  d.look(pipeM, 'A clay pipe', 'Long-stemmed, and a pouch of Old Toby beside it, the finest pipe-weed in the Southfarthing. The smoke rings go out of the window on a good evening.', undefined, undefined, 2);
  const mug = turned([[0.035, 0], [0.04, 0.03], [0.038, 0.09]], mat('#5a6a4a', { roughness: 0.6 }), 14);
  mug.position.set(dx - 0.35, top, dz - 0.26);
  s.add(mug);
  const mugHandle = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.006, 6, 12, Math.PI), mat('#5a6a4a', { roughness: 0.6 }));
  mugHandle.position.set(dx - 0.31, top + 0.045, dz - 0.26);
  mugHandle.rotation.z = -Math.PI / 2;
  s.add(mugHandle);
  const contract = cylMesh(0.02, 0.02, 0.3, mat('#e3d2a8', { roughness: 0.9 }), dx + 0.76, 0.6, dz + 0.3, 10);
  contract.rotation.z = Math.PI / 2;
  contract.rotation.y = 0.3;
  s.add(contract);
  d.look(contract, 'A contract', 'Terms of engagement for one burglar: cash on delivery, up to but not exceeding one fourteenth of total profits, funeral expenses to be borne by the company if occasion arises and the matter is not otherwise arranged for.', undefined, undefined, 2.2);
};

export const kitchen = (d: RoomCtx): void => {
  const s = d.scene;
  const still = new THREE.Group();
  const cx = -11.9;
  const range = new THREE.Group();
  // the brick body, with the firebox cut right through it so the fire is seen: a dark back,
  // an iron frame round the mouth and two bars across it
  const body = new THREE.Shape();
  body.moveTo(-1, 0); body.lineTo(1, 0); body.lineTo(1, 1); body.lineTo(-1, 1); body.closePath();
  const mouth = new THREE.Path();
  mouth.moveTo(-0.7, 0.22); mouth.lineTo(-0.1, 0.22); mouth.lineTo(-0.1, 0.57); mouth.lineTo(-0.7, 0.57); mouth.closePath();
  body.holes.push(mouth);
  const bodyGeo = new THREE.ExtrudeGeometry(body, { depth: 0.7, bevelEnabled: false });
  bodyGeo.translate(0, 0, -0.35);
  const bodyMesh = new THREE.Mesh(bodyGeo, repeated(d.brickMat, 0.5, 0.5));
  bodyMesh.castShadow = bodyMesh.receiveShadow = true;
  range.add(bodyMesh);
  const soot = mat('#15100c', { roughness: 1 });
  range.add(slab(0.6, 0.35, 0.04, soot, -0.4, 0.395, 0.03));
  range.add(boxMesh(0.68, 0.03, 0.03, IRON, -0.4, 0.585, 0.36), boxMesh(0.68, 0.03, 0.03, IRON, -0.4, 0.205, 0.36), boxMesh(0.03, 0.41, 0.03, IRON, -0.715, 0.395, 0.36), boxMesh(0.03, 0.41, 0.03, IRON, -0.085, 0.395, 0.36));
  [0.3, 0.4].forEach((y) => range.add(cylMesh(0.008, 0.008, 0.6, IRON, -0.4, y, 0.34, 6).rotateZ(Math.PI / 2)));
  range.add(slab(2.1, 0.06, 0.8, mat('#4a4a4a', { roughness: 0.8 }), 0, 1.03, 0));
  range.add(boxMesh(0.5, 0.4, 0.04, IRON, 0.5, 0.5, 0.37), sphereMesh(0.02, BRASS, 0.7, 0.5, 0.4, 8));
  // a plastered hood over the range, a heavy beam along its front edge, and copper pans hung under it
  const hoodMat = M.limePlaster('#ead9b8');
  range.add(slab(2.2, 0.8, 0.7, hoodMat, 0, 1.98, -0.05));
  range.add(slab(2.3, 0.16, 0.18, M.darkOak(), 0, 1.5, 0.32));
  [-0.7, -0.25, 0.3, 0.75].forEach((x, i) => {
    const pan = copperPan(i % 2 ? 0.09 : 0.11);
    pan.position.set(x, 1.42, 0.3);
    pan.rotation.y = (i % 2 ? 0.3 : -0.2);
    range.add(pan);
  });
  for (let i = 0; i < 4; i++) {
    if (i === 1) continue;
    const pot = turned([[0.05 + i * 0.01, 0], [0.08 + i * 0.01, 0.05], [0.07 + i * 0.01, 0.12]], i % 2 ? IRON : mat('#b87333', { roughness: 0.5, metalness: 0.4 }), 12);
    pot.position.set(-0.8 + i * 0.5, 1.06, 0.1);
    range.add(pot);
  }
  const kt = kettle();
  kt.position.set(-0.3, 1.06, 0.14);
  kt.rotation.y = 0.6;
  range.add(kt);
  // the range stands against the inner wall, west of the way through to the atrium
  range.position.set(-13.5, 0, -4.8 + T / 2 + 0.42);
  s.add(mergeByMaterial(range));
  // the fire sits in the firebox, its light at the mouth
  d.rangeFire.group.position.set(-13.9, 0.23, -4.8 + T / 2 + 0.42 + 0.17);
  d.rangeFire.group.scale.set(0.6, 0.7, 0.6);
  s.add(d.rangeFire.group);
  d.colliders.push(box(-13.5, -4.4, 2.1, 0.8));
  d.look(range, 'The kitchen range', 'A fire under the hob, an oven for the seed cakes, and four pots on the go. The kettle is never off it, which is the first rule of a hobbit kitchen.', undefined, undefined, 3.5);
  // the dresser on the inner wall east of the way through to the atrium, the cheese on its counter under a cloth
  const dr = dresser(d.oak);
  dr.position.set(-10.25, 0, -4.8 + T / 2 + 0.33);
  s.add(dr);
  s.add(contactShadow(1.6, 0.5, -10.25, -4.45, 0.4));
  d.colliders.push(box(-10.25, -4.5, 1.65, 0.6));
  d.look(dr, 'The kitchen dresser', 'The everyday plates, the jugs that pour and the jug that does not, and the drawer with the string in it. The second drawer is where the string goes when it has been used once and might be wanted again.', undefined, undefined, 3);
  const cheese = placed(d, cheeseUnderCloth(), -10.4, 0.958, -4.17);
  d.look(cheese, 'A cheese under a cloth', 'A wheel of Bywater cheese, kept under a cloth against the flies and against a wizard, who has been seen to take a wedge in passing and call it a tax.', undefined, undefined, 2.6);
  [[0.3, 0.14, 'bottle'], [0.42, -0.08, 'jar']].forEach(([x, z, kind]) => {
    const thing = kind === 'bottle' ? bottle(0.24) : clothJar(0.14);
    thing.position.set(-10.25 + (x as number), 0.958, -4.29 + (z as number));
    still.add(thing);
  });
  const garlic = garlicString(5);
  garlic.position.set(-9.45, 1.95, -4.3);
  still.add(garlic);
  const sc = sconce();
  sc.position.set(-11.2, 1.45, -4.8 + T / 2 + 0.006);
  s.add(sc);
  d.flames.push(sc.getObjectByName('flame')!);
  // the table in the middle, pulled toward the window so the way from the parlour door to the
  // atrium runs along the range, and set a little west so the corner under the window can be
  // got at round its end
  const work = new THREE.Group();
  work.add(boxMesh(1.5, 0.06, 0.75, d.oak, 0, 0.82, 0));
  [[-0.65, -0.28], [0.65, -0.28], [-0.65, 0.28], [0.65, 0.28]].forEach(([x, z]) => { const l = turnedLeg(0.8, 0.03, d.oak); l.position.set(x, 0, z); work.add(l); });
  work.add(boxMesh(1.3, 0.05, 0.56, d.oak, 0, 0.25, 0));
  work.add(cylMesh(0.15, 0.17, 0.04, mat('#d8c8a0', { roughness: 1 }), -0.4, 0.87, 0, 16));
  [0, 1, 2, 3].forEach((i) => { const p = sphereMesh(0.045, mat(i % 2 ? '#8a6a48' : '#9a7a54', { roughness: 1 }), -0.4 + Math.cos(i * 1.6) * 0.08, 0.9, Math.sin(i * 1.6) * 0.08, 10); p.scale.set(1.2, 0.8, 0.95); p.rotation.y = i; work.add(p); });
  work.add(boxMesh(0.18, 0.004, 0.03, IRON, -0.05, 0.86, -0.28), boxMesh(0.08, 0.02, 0.025, DARK_WOOD, 0.08, 0.86, -0.28));
  // tea for whoever has knocked: the tray by the cabbage
  const tray = teaTray();
  tray.position.set(0.02, 0.85, 0.17);
  tray.rotation.y = -0.2;
  work.add(tray);
  work.add(sphereMesh(0.13, mat('#9bc47a', { roughness: 1 }), 0.45, 0.95, -0.12, 12));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const l = sphereMesh(0.11, mat('#6fa052', { roughness: 1 }), 0.45 + Math.cos(a) * 0.12, 0.9, -0.12 + Math.sin(a) * 0.12, 8);
    l.scale.set(1, 0.4, 0.7);
    work.add(l);
  }
  const wx = cx - 0.2;
  work.position.set(wx, 0, -1.95);
  shadowed(work);
  s.add(mergeByMaterial(work));
  s.add(contactShadow(1.5, 0.75, wx, -1.95, 0.4));
  d.colliders.push(box(wx, -1.95, 1.6, 0.85));
  d.look(work, 'The kitchen table', 'Potatoes, a cabbage, the good knife, and a tray of tea for the visitor at the door, who was not expected and did not say no.', undefined, undefined, 3);
  // a chair pushed in at the table's east end, and a stool under the end of the shelves for reaching the top one
  const kchair = chairWithHeart(d.oak);
  kchair.position.set(wx + 0.95, 0, -1.95);
  kchair.rotation.y = -Math.PI / 2;
  s.add(kchair);
  d.colliders.push(post(wx + 0.95, -1.95, 0.26));
  const kstool = stool(d.oak);
  kstool.position.set(-13.85, 0, -3.05);
  still.add(kstool);
  d.colliders.push(post(-13.85, -3.05, 0.2));
  // a beam over the table hung with herbs, garlic, onions and a pan or two, all of it over the table and none of it over the way through
  const beam = boxMesh(2.2, 0.1, 0.1, DARK_WOOD, wx, 1.72, -1.95);
  s.add(beam);
  const hangers: ((i: number) => THREE.Object3D)[] = [
    () => herbBunch('#6f8a4a'), () => onionString(5), (i) => copperPan(i % 4 ? 0.08 : 0.1), () => garlicString(4), () => herbBunch('#5f7a3a'), () => onionString(4),
  ];
  for (let i = 0; i < 6; i++) {
    const x = wx - 0.9 + i * 0.36;
    const h = hangers[i](i);
    h.position.set(x, 1.67, -1.95);
    h.rotation.y = i * 0.7;
    s.add(h);
  }
  // shelves on the west wall, which is solid now that the front run stops here: crocks, bottles,
  // a jar of plums, the tea tin, a few of each, big enough to read from the door
  const shelfX = -14.6 + T / 2 + 0.23;
  const shelfThings: ((y: number, z: number) => THREE.Object3D)[][] = [
    [() => crock(0.24, 0.09), () => bottle(0.26), () => clothJar(0.16)],
    [() => tin(0.14), () => crock(0.16, 0.07), () => bottle(0.22)],
    [() => clothJar(0.14), () => crock(0.2, 0.08), () => tin(0.12)],
  ];
  [0.55, 1.0, 1.4].forEach((y, row) => {
    s.add(boxMesh(0.3, 0.03, 1.4, d.oak, shelfX, y, -3.9));
    [-4.4, -3.95, -3.45].forEach((z, i) => {
      const thing = shelfThings[row][i](y, z);
      thing.position.set(shelfX + (i % 2) * 0.03, y + 0.015, z + (i === 1 ? 0.05 : 0));
      s.add(thing);
    });
  });
  d.colliders.push(box(shelfX, -3.9, 0.45, 1.5));
  // the sink under the front wall east of the window, a cloth over its rim, the plate rack over it
  const sink = new THREE.Group();
  sink.add(boxMesh(1.0, 0.8, 0.5, d.oak, 0, 0.4, 0));
  const basin = turned([[0.2, 0], [0.3, 0.02], [0.32, 0.18]], mat('#e8e2d0', { roughness: 0.4 }), 18);
  basin.position.set(0, 0.8, 0);
  sink.add(basin);
  const pail = turned([[0.1, 0], [0.13, 0.25]], IRON, 12);
  pail.position.set(0.65, 0, 0);
  sink.add(pail);
  const cloth = dishcloth();
  cloth.position.set(0.3, 0.98, 0.02);
  cloth.rotation.y = Math.PI / 2;
  sink.add(cloth);
  sink.position.set(-10.5, 0, -0.4 - T / 2 - 0.33);
  s.add(mergeByMaterial(sink));
  d.colliders.push(box(-10.5, -0.9, 1.1, 0.6));
  const rackM = placed(d, plateRack(0.8), -10.5, 1.6, -0.4 - T / 2 - 0.006, Math.PI);
  d.look(rackM, 'The plate rack', 'Where the plates dry, and where they were put back the night the dwarves washed up, every one in its place and none of them in the right one.', undefined, undefined, 2.6);
  d.fill('#ffc070', 3, 7, cx, 1.6, -2.2);
  // plates and the onions on the front wall either side of the window
  [[-13.3, 1.25, '#2f5aa0'], [-13.75, 1.45, '#8a2a22']].forEach(([x, y, rim]) => {
    const pl = wallPlate(0.1, rim as string);
    pl.position.set(x as number, y as number, -0.4 - T / 2 - 0.006);
    pl.rotation.y = Math.PI;
    s.add(pl);
  });
  const onions = onionString(6);
  onions.position.set(-9.6, 1.6, -0.4 - T / 2 - 0.12);
  s.add(onions);
  // the corner by the window, kept tight so the end of the table can be got round: the flour sack,
  // the bucket and the broom, and a basket of vegetables by the dresser
  const sack = placed(d, flourSack(), -13.8, 0, -0.85, 0.4);
  d.look(sack, 'The flour sack', 'From the mill at Bywater, a hundredweight at a time, and it goes. Seed cake takes a great deal of flour, and so do dwarves.', undefined, undefined, 2.4);
  const pailM = bucket();
  pailM.position.set(-14.15, 0, -1.1);
  still.add(pailM);
  const broomM = broom(0);
  broomM.position.set(-14.28, 0, -0.7);
  broomM.rotation.set(0.1, 0, 0.14);
  still.add(broomM);
  d.colliders.push(box(-14.05, -0.9, 0.8, 0.65));
  const veg = placed(d, vegBasket(), -9.5, 0, -4.0, 0.6);
  d.colliders.push(post(-9.5, -4.0, 0.24));
  d.look(veg, 'A basket of vegetables', 'Carrots, two turnips, a leek and the onions that did not go on the string. Dug this morning, and on the table by supper, if supper is allowed to happen.', undefined, undefined, 2.4);
  // a rag runner along the way through, from the parlour door past the range to the atrium arch
  const run = rug(0.85, 3.8, ragRunner(), '#5a3a2a');
  run.position.set(-11.95, 0, -3.15);
  run.rotation.y = Math.PI / 2;
  s.add(run);
  settle(d, still);
};

export const dining = (d: RoomCtx): void => {
  const s = d.scene;
  const still = new THREE.Group();
  // the room is entered from the atrium by the round doorway in its north-east corner, so the
  // table stands in the middle of the room with a bench either side, a clear yard round all of it:
  // along the inner wall from the door, down the east end, along the window and up the west end
  // past the dresser, which stands on the west wall
  const cx = -17.0, cz = -2.85;
  const table = refectoryTable(d.oak, 2.4);
  table.position.set(cx, 0, cz);
  s.add(table);
  s.add(contactShadow(2.4, 1.0, cx, cz, 0.4));
  d.colliders.push(box(cx, cz, 2.5, 0.9));
  // the inner bench, where it was sat on, with cushions; the window one pushed back crooked by thirteen getting up at once
  const benchA = bench(d.oak, 2.0);
  benchA.position.set(cx, 0, cz - 0.65);
  s.add(benchA);
  d.colliders.push(box(cx, cz - 0.65, 2.1, 0.36));
  [[-0.7, 0.1], [0.05, -0.15], [0.75, 0.2]].forEach(([dx, ry], i) => {
    const c = cushion(0.36, 0.05, 0.26, M.cloth(['#8a2a22', '#3a5a3a', '#c8a048'][i]), mat('#4a1810', { roughness: 1 }), 0.3);
    c.position.set(cx + dx, 0.445, cz - 0.65);
    c.rotation.y = ry;
    still.add(c);
  });
  const benchB = bench(d.oak, 2.0);
  benchB.position.set(cx - 0.1, 0, cz + 0.68);
  benchB.rotation.y = 0.07;
  s.add(benchB);
  d.colliders.push(box(cx - 0.1, cz + 0.68, 2.15, 0.45));
  d.look(benchB, 'A bench, pushed back', 'Shoved back crooked by thirteen dwarves getting up at once to sing, and left there. It has not been straightened, on the grounds that they might come back.', undefined, undefined, 2.8);
  // supper is over: the plates washed and stacked at the west end, the mugs gathered, one of
  // them on its side, and the crumbs not yet swept
  const top = 0.77;
  const cleared = new THREE.Group();
  const stackA = plateStack(7, '#2f5aa0');
  stackA.position.set(cx - 0.95, top, cz - 0.2);
  const stackB = plateStack(4, '#8a2a22');
  stackB.position.set(cx - 0.95, top, cz + 0.15);
  stackB.rotation.y = 0.5;
  cleared.add(stackA, stackB);
  d.look(stackA, 'The washing-up', 'Done, every plate of it, by thirteen dwarves throwing them from hand to hand across the kitchen while they sang. Not one was so much as chipped, which annoyed him more than a breakage would have.', undefined, undefined, 2.8);
  const mugM = (i: number) => mat(i % 2 ? '#5a6a4a' : '#8a6a3a', { roughness: 0.6 });
  [[-0.6, 0.3], [-0.45, 0.42], [-0.7, 0.5], [1.05, -0.35]].forEach(([dx, dz], i) => {
    const mug = turned([[0.03, 0], [0.034, 0.03], [0.032, 0.08]], mugM(i), 12);
    mug.position.set(cx + dx, top, cz + dz);
    cleared.add(mug);
  });
  const tipped = turned([[0.03, 0], [0.034, 0.03], [0.032, 0.08]], mugM(1), 12);
  tipped.position.set(cx + 0.8, top + 0.032, cz + 0.3);
  tipped.rotation.set(0, 0.3, Math.PI / 2 - 0.1);
  cleared.add(tipped);
  const crumb = mat('#b27a3a', { roughness: 1 });
  [[0.2, 0.3], [0.32, 0.36], [0.5, -0.3], [-0.2, -0.35], [0.9, 0.42], [-0.4, 0.33], [0.05, -0.28]].forEach(([dx, dz]) => cleared.add(cylMesh(0.01, 0.012, 0.005, crumb, cx + dx, top + 0.003, cz + dz, 6)));
  shadowed(cleared);
  s.add(mergeByMaterial(cleared));
  // the map of the mountain spread flat in the middle of the board, a candle on one corner and a
  // mug holding down the other, the way it was read that night
  const map = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.65), mat('#ffffff', { map: mountainMap(), roughness: 0.95, side: THREE.DoubleSide }));
  map.rotation.set(-Math.PI / 2, 0, Math.PI / 2 + 0.12);
  map.position.set(cx + 0.25, top + 0.004, cz);
  map.receiveShadow = true;
  s.add(map);
  d.look(map, 'The map of the Mountain', 'A mountain with a dragon drawn over it in red, runes along the top, and a hand in the margin pointing at nothing. It was laid out on this table by a dwarf who meant business, and it has been left here since, because nobody wanted to be the one to fold it.', undefined, undefined, 2.6);
  const holdMug = turned([[0.03, 0], [0.034, 0.03], [0.032, 0.08]], mugM(0), 12);
  holdMug.position.set(cx + 0.55, top + 0.005, cz + 0.2);
  s.add(holdMug);
  [-1.05, -0.03].forEach((dx, i) => {
    const c = candlestick();
    c.position.set(cx + dx, top + (i ? 0.005 : 0), cz + (i ? -0.26 : 0.32));
    s.add(c);
    d.flames.push(c.getObjectByName('flame')!);
  });
  d.fill('#ffc070', 2.8, 7, cx, 1.3, cz);
  // the candelabra at the east end, lit for thirteen and left lit for one
  const cand = placed(d, candelabra(), cx + 0.8, top, cz - 0.15, 0.3);
  d.look(cand, 'The candelabra', 'Three candles for company, lit the evening the company came, and lit every evening since in case it does again. The wax has run into the grain and he has stopped scraping it.', undefined, undefined, 2.6);
  const candLight = new THREE.PointLight('#ffc070', 1.0, 4, 2);
  candLight.position.set(cx + 0.8, 1.25, cz - 0.15);
  s.add(candLight);
  const loaf = sphereMesh(0.11, mat('#b27a3a', { roughness: 1 }), cx - 0.45, 0.83, cz + 0.33, 12);
  loaf.scale.set(1.4, 0.6, 0.8);
  s.add(loaf);
  const heel = cheeseWheel(0.09, 0.07);
  heel.position.set(cx - 0.25, top, cz - 0.36);
  heel.rotation.y = 2.4;
  s.add(heel);
  const jug = turned([[0.04, 0], [0.07, 0.04], [0.075, 0.14], [0.05, 0.2], [0.055, 0.22]], mat('#4a6a8a', { roughness: 0.5 }), 14);
  jug.position.set(cx + 1.0, top, cz + 0.12);
  s.add(jug);
  const bowl = fruitBowl();
  bowl.position.set(cx - 0.6, top, cz - 0.22);
  still.add(bowl);
  d.look(table, 'The dining table', 'Cleared, which it was not an hour ago. Thirteen dwarves sat at it, and the fourteenth stood on it to make a point, and the pantry was never the same.', undefined, undefined, 3.5);
  // the dresser flat against the west wall, its front to the table, with the way up the table's west end before it
  const dr = dresser(d.oak);
  dr.position.set(-20 + T / 2 + 0.3, 0, -2.6);
  dr.rotation.y = Math.PI / 2;
  s.add(dr);
  s.add(contactShadow(0.5, 1.6, -20 + T / 2 + 0.3, -2.6, 0.4));
  d.colliders.push(box(-20 + T / 2 + 0.3, -2.6, 0.6, 1.7));
  d.look(dr, 'The dresser', 'The good plates, the better plates, and the plates for dwarves. One row short since a certain evening, and nobody will say which.', undefined, undefined, 3);
  // the inner wall west of the doorway: a sconce by the door ring, then pictures and a plate along to the corner
  const scD = sconce();
  scD.position.set(-17.0, 1.45, -4.8 + T / 2 + 0.006);
  s.add(scD);
  d.flames.push(scD.getObjectByName('flame')!);
  [[-17.75, 'tree'], [-19.15, 'water']].forEach(([x, kind]) => {
    const p = framedPicture(0.4, 0.3, kind as 'tree' | 'water');
    p.position.set(x as number, 1.5, -4.8 + T / 2 + 0.006);
    still.add(p);
  });
  const plateN = wallPlate(0.1, '#2f5aa0');
  plateN.position.set(-18.45, 1.45, -4.8 + T / 2 + 0.006);
  still.add(plateN);
  // the west wall over the dresser's end and the corner by the sideboard: plates and a picture of the lane
  const lane = framedPicture(0.44, 0.34, 'lane');
  lane.position.set(-20 + T / 2 + 0.006, 1.55, -1.2);
  lane.rotation.y = Math.PI / 2;
  s.add(lane);
  [[-4.0, 1.4, '#8a2a22'], [-4.35, 1.5, '#e6dcc2']].forEach(([z, y, rim]) => {
    const pl = wallPlate(0.09, rim as string);
    pl.position.set(-20 + T / 2 + 0.006, y as number, z as number);
    pl.rotation.y = Math.PI / 2;
    still.add(pl);
  });
  // the east wall, solid now the kitchen arch is gone: a picture of the Hill, plates, and a sconce to light the way in
  const eastPic = framedPicture(0.42, 0.32, 'hill');
  eastPic.position.set(-14.6 - T / 2 - 0.006, 1.45, -2.6);
  eastPic.rotation.y = -Math.PI / 2;
  still.add(eastPic);
  [[-1.0, 1.35, '#2f5aa0'], [-1.4, 1.42, '#b8862a']].forEach(([z, y, rim]) => {
    const pl = wallPlate(0.09, rim as string);
    pl.position.set(-14.6 - T / 2 - 0.006, y as number, z as number);
    pl.rotation.y = -Math.PI / 2;
    still.add(pl);
  });
  const scE = sconce();
  scE.position.set(-14.6 - T / 2 - 0.006, 1.45, -3.7);
  scE.rotation.y = -Math.PI / 2;
  s.add(scE);
  d.flames.push(scE.getObjectByName('flame')!);
  // a flat-woven rug under the table and both benches, its fringe at the ends
  const rugM = rug(2.3, 3.6, kilimRug('#2f5a3a', '#e4d6b4', '#8a2a22', '#d9b24a'), '#2f5a3a');
  rugM.position.set(cx, 0, cz);
  rugM.rotation.y = Math.PI / 2;
  s.add(rugM);
  // the sideboard in the corner under the front wall west of the window, the cakes on it
  const sx = -19.2;
  const side = sideboard(d.oak, 1.1);
  side.position.set(sx, 0, -0.4 - T / 2 - 0.31);
  side.rotation.y = Math.PI;
  s.add(side);
  s.add(contactShadow(1.2, 0.5, sx, -0.9, 0.35));
  d.colliders.push(box(sx, -0.9, 1.2, 0.5));
  [0, 1, 2].forEach((i) => {
    const cake = cylMesh(0.08, 0.085, 0.05, mat(['#c9933f', '#b27a3a', '#d8a85a'][i], { roughness: 0.9 }), sx - 0.36 + i * 0.36, 0.885, -0.9, 16);
    s.add(cake);
    if (i === 1) s.add(sphereMesh(0.03, mat('#c23a3a'), sx, 0.935, -0.9, 8));
  });
  const jugB = placed(d, waterJugAndGlass(), sx + 0.05, 0.86, -0.77);
  jugB.scale.setScalar(1.4);
  d.look(side, 'The sideboard', 'Seed cake, a plum cake and an apple tart, under cloths that are not fooling anybody.', undefined, undefined, 2.6);
  settle(d, still);
};

/**
 * Bilbo's study, the far room of the front run, reached from the west hall: the writing desk under
 * the window with his chair at it, a fire on the inner wall beside the door, books on two walls and
 * the floor, the map table against the west wall, the chest with the sword, and an armchair in the
 * corner by the window with a lantern beside it.
 */
export const study = (d: RoomCtx): void => {
  const s = d.scene;
  const still = new THREE.Group();
  const cx = DESK_WINDOW;
  desk(d, cx, -1.15);
  // the fireplace on the inner wall, west of the door from the hall, built as the parlour's is but
  // mirrored so its log basket stands on the door side and not in the west wall
  const fx = -23.4;
  const fp = fireplace(d.brickMat);
  fp.position.set(fx, 0, -4.8 + T / 2 + 0.3);
  fp.scale.x = -1;
  s.add(fp);
  d.studyFire.group.position.set(fx, 0.05, -4.8 + T / 2 + 0.36);
  s.add(d.studyFire.group);
  d.colliders.push(box(fx, -4.5, 2.2, 1.1), post(fx + 1.35, -4.0, 0.28));
  d.look(fp, 'The study fire', 'Lit when the writing goes badly, which is most evenings, and stared at until it goes better. A good deal of the book has been written by looking at this fire and none of it in it, yet.', undefined, undefined, 3.5);
  const mantelY = 1.645, mantelZ = -4.8 + T / 2 + 0.3 + 0.38;
  s.add(boxMesh(2.3, 0.03, 0.22, DARK_WOOD, fx, 1.63, -4.8 + T / 2 + 0.3 + 0.33));
  const mantelCandle = candlestick();
  mantelCandle.position.set(fx - 0.6, mantelY, mantelZ);
  s.add(mantelCandle);
  d.flames.push(mantelCandle.getObjectByName('flame')!);
  placed(d, candleLantern(), fx + 0.65, mantelY, mantelZ);
  const mantelBooks = bookStackDetailed(3);
  mantelBooks.position.set(fx + 0.1, mantelY, mantelZ - 0.02);
  mantelBooks.rotation.y = 0.2;
  still.add(mantelBooks);
  const mantelLight = new THREE.PointLight('#ffc070', 0.9, 4, 2);
  mantelLight.position.set(fx, mantelY + 0.25, mantelZ + 0.5);
  s.add(mantelLight);
  const hearth = hearthRug(0.75, braidedRug(['#2a3a5e', '#b8864a', '#4e3a2a', '#8a7a9a']), '#4e3a2a');
  hearth.position.set(fx, 0.012, -3.25);
  s.add(hearth);
  // the shelves: a tall case on the east wall between the chest and the armchair, a shorter one
  // on the west wall by the window, neither near the door
  const shelvesA = bookcase(d.oak, 1.5, 4, 1.65);
  shelvesA.position.set(-20 - T / 2 - 0.24, 0, -2.3);
  shelvesA.rotation.y = -Math.PI / 2;
  s.add(shelvesA);
  d.colliders.push(box(-20 - T / 2 - 0.24, -2.3, 0.5, 1.6));
  const shelvesB = bookcase(d.oak, 1.1, 4, 1.65);
  shelvesB.position.set(-25 + T / 2 + 0.24, 0, -1.25);
  shelvesB.rotation.y = Math.PI / 2;
  s.add(shelvesB);
  d.colliders.push(box(-25 + T / 2 + 0.24, -1.25, 0.5, 1.2));
  d.look(shelvesA, 'The study shelves', 'The books he reads at the desk and the books he means to: grammars, a bestiary with the dragons torn out and put back, and his own diary in twelve volumes, the twelfth not yet begun.', undefined, undefined, 3);
  d.look(shelvesB, 'More books', 'Histories of the Shire, almanacs of the weather, a treatise on pipe-weed, and the family tree of the Tooks, which takes up two volumes and is not finished.', undefined, undefined, 3);
  // the map table against the west wall, the big map under its glass, the writing things on its corner
  const mapTable = new THREE.Group();
  mapTable.add(boxMesh(1.4, 0.05, 0.9, d.oak, 0, 0.8, 0));
  [[-0.6, -0.35], [0.6, -0.35], [-0.6, 0.35], [0.6, 0.35]].forEach(([x, z]) => { const l = turnedLeg(0.78, 0.03, d.oak); l.position.set(x, 0, z); mapTable.add(l); });
  mapTable.add(boxMesh(1.2, 0.04, 0.7, d.oak, 0, 0.3, 0));
  const bigMap = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.75), mat('#ffffff', { map: shireMap(), roughness: 0.95 }));
  bigMap.rotation.x = -Math.PI / 2;
  bigMap.position.y = 0.828;
  mapTable.add(bigMap);
  const glassRing = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 8, 24), BRASS);
  glassRing.rotation.x = Math.PI / 2;
  glassRing.position.set(0.3, 0.84, 0.15);
  mapTable.add(glassRing, cylMesh(0.008, 0.01, 0.12, DARK_WOOD, 0.4, 0.84, 0.15, 8).rotateZ(Math.PI / 2));
  mapTable.add(cylMesh(0.05, 0.05, 0.02, BRASS, -0.4, 0.84, -0.2, 16), boxMesh(0.003, 0.004, 0.06, IRON, -0.4, 0.855, -0.2));
  const specs = spectacles();
  specs.position.set(0.05, 0.83, 0.3);
  specs.rotation.y = -0.5;
  mapTable.add(specs);
  const tableBooks = bookStackDetailed(2);
  tableBooks.position.set(0.55, 0.825, -0.3);
  mapTable.add(tableBooks);
  const mtx = -25 + T / 2 + 0.47, mtz = -2.55;
  mapTable.position.set(mtx, 0, mtz);
  mapTable.rotation.y = Math.PI / 2;
  shadowed(mapTable);
  s.add(mergeByMaterial(mapTable));
  s.add(contactShadow(0.9, 1.4, mtx, mtz, 0.4));
  d.colliders.push(box(mtx, mtz, 1.0, 1.5));
  d.look(mapTable, 'The map table', 'The Shire, the Wild, and the Lonely Mountain, under a glass. Bilbo has drawn the road he took in red, and the road home in a different red.', undefined, undefined, 3);
  // the writing set stands on the table's corner on its own, so it can be looked at once the table is merged
  const ink = placed(d, inkwellSet(), mtx + 0.25, 0.825, mtz + 0.5, Math.PI / 2 + 0.05);
  d.look(ink, 'The writing things', 'Two inks, the black for the book and the red for the roads, and a pounce pot for drying what should not have been written. The red is nearly gone.', undefined, undefined, 2.2);
  d.fill('#ffc070', 2.6, 7, cx, 1.5, -2.5);
  // the armchair in the corner by the window, turned to the fire and the room, a footstool before it, the lantern on a pile of books at its arm
  const chair = armchair('#4a3a5a');
  chair.position.set(-20.8, 0, -1.12);
  chair.rotation.y = Math.PI + 0.4;
  const pillow = loosePillow(0.34, 0.3, '#c8a048');
  pillow.position.set(0, 0.47, -0.1);
  chair.add(pillow);
  s.add(chair);
  s.add(contactShadow(0.9, 0.9, -20.8, -1.12));
  d.colliders.push(box(-20.8, -1.12, 0.8, 0.8));
  d.look(chair, 'The reading chair', 'For reading what was written at the desk, at a distance from it, and deciding whether to keep it. A good deal of the fire has been fed this way.', undefined, undefined, 3);
  const stoolM = placed(d, cushionStool(), -21.05, 0, -1.68, Math.PI + 0.4);
  d.colliders.push(box(-21.05, -1.68, 0.45, 0.4));
  d.look(stoolM, 'A footstool', 'For the feet, which have done a great deal of walking and are owed it. It is also where the cat would sit, if there were a cat, which there is not, on the whole.', undefined, undefined, 2.4);
  const lampBooks = bookStackDetailed(3);
  lampBooks.position.set(-21.45, 0, -0.8);
  still.add(lampBooks);
  const lamp = placed(d, candleLantern(), -21.45, 0.13, -0.8);
  d.colliders.push(post(-21.45, -0.8, 0.16));
  d.look(lamp, 'A candle lantern', 'For reading by, on a pile of books that are for sitting the lantern on. The books underneath are the ones he has decided about.', undefined, undefined, 2.4);
  const lampLight = new THREE.PointLight('#ffc070', 0.8, 3, 2);
  lampLight.position.set(-21.4, 0.5, -0.85);
  s.add(lampLight);
  // the chest with the sword against the east wall in the corner by the door, the shirt of rings on a blanket beside it
  const chest = new THREE.Group();
  chest.add(boxMesh(0.7, 0.4, 0.42, DARK_WOOD, 0, 0.2, 0));
  // the lid, hinged at the back and propped open a hand's width on the sword, whose hilt
  // stands out of the gap
  const hinge = new THREE.Group();
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.7, 16, 1, false, 0, Math.PI), DARK_WOOD);
  lid.rotation.z = Math.PI / 2;
  lid.position.z = 0.21;
  hinge.add(lid);
  [-0.25, 0.25].forEach((x) => hinge.add(boxMesh(0.05, 0.03, 0.44, IRON, x, 0.01, 0.21)));
  hinge.position.set(0, 0.4, -0.21);
  hinge.rotation.x = -0.42;
  chest.add(hinge);
  [-0.25, 0.25].forEach((x) => chest.add(boxMesh(0.05, 0.4, 0.44, IRON, x, 0.2, 0)));
  chest.add(boxMesh(0.08, 0.1, 0.02, BRASS, 0, 0.36, 0.22));
  const sword = new THREE.Group();
  sword.add(boxMesh(0.03, 0.006, 0.22, mat('#d8dde2', { roughness: 0.35, metalness: 0.3 }), 0, 0, -0.1));
  sword.add(boxMesh(0.16, 0.025, 0.03, BRASS, 0, 0, 0.02));
  sword.add(cylMesh(0.014, 0.016, 0.12, mat('#2a1e16', { roughness: 0.9 }), 0, 0, 0.095, 10).rotateX(Math.PI / 2));
  sword.add(sphereMesh(0.022, BRASS, 0, 0, 0.165, 10));
  sword.position.set(0.1, 0.43, 0.2);
  sword.rotation.set(0.5, 0.15, 0);
  chest.add(sword);
  d.look(sword, 'A small sword', 'Elvish work, found in a troll-hoard and worn once in anger. It glows at the edges when there are goblins about, which in the Shire is never, so far.', undefined, undefined, 2.4);
  const chx = -20 - T / 2 - 0.29, chz = -4.0;
  chest.position.set(chx, 0, chz);
  chest.rotation.y = -Math.PI / 2;
  shadowed(chest);
  s.add(chest);
  d.colliders.push(box(chx, chz, 0.46, 0.8));
  const blanket = boxMesh(0.5, 0.012, 0.42, M.cloth('#4a3a2e'), chx - 0.05, 0.006, -3.38);
  blanket.rotation.y = Math.PI / 2 + 0.2;
  s.add(blanket);
  const shirt = boxMesh(0.3, 0.05, 0.24, mat('#c8d0d8', { roughness: 0.45, metalness: 0.3 }), chx - 0.05, 0.037, -3.38);
  shirt.rotation.y = Math.PI / 2 + 0.35;
  s.add(shirt, boxMesh(0.26, 0.02, 0.1, mat('#c8d0d8', { roughness: 0.45, metalness: 0.3 }), chx - 0.03, 0.07, -3.4).rotateY(Math.PI / 2 + 0.35));
  s.add(contactShadow(0.5, 0.6, chx - 0.05, -3.38, 0.3));
  d.look(shirt, 'A shirt of silver rings', 'Light as linen and folded as small. A dwarf gave it to him for a parting gift, and the dwarf, as it turned out, had been more generous than he knew.', undefined, undefined, 2.4);
  d.look(chest, 'An old chest', 'Opened this morning for the first time in years, and the travelling blanket taken out and laid on the floor. He is not sure he should still have either of the things that were under it.', undefined, undefined, 3);
  // the jar of maps and a stack of books on the floor in the corner by the west shelves, west of the desk
  const jar = placed(d, scrollJar(), -24.0, 0, -0.82);
  d.colliders.push(post(-24.0, -0.82, 0.12));
  d.look(jar, 'A jar of maps', 'Rolled maps, and letters rolled up with them to look like maps. The one at the back is of a place that is not on any of the others, in a hand that is not his.', undefined, undefined, 2.4);
  const corner = bookStackDetailed(6);
  corner.position.set(-23.65, 0, -0.85);
  still.add(corner);
  d.colliders.push(post(-23.65, -0.85, 0.15));
  // a kilim down the middle between the hearth and the desk, and pictures in the bays: the Shire framed over the chest, the Party Tree tapestry over the map table, a tree over the reading chair, the Hill by the fire, two small ones by the window
  const kilim = rug(1.4, 2.0, kilimRug('#2a3a5e', '#e4d6b4', '#8a2a22', '#d9b24a'), '#2a3a5e');
  kilim.position.set(cx, 0, -2.7);
  kilim.rotation.y = Math.PI / 2;
  s.add(kilim);
  const shireFramed = framedMap(0.7, 0.5, 'shire');
  shireFramed.position.set(-20 - T / 2 - 0.006, 1.5, -4.0);
  shireFramed.rotation.y = -Math.PI / 2;
  still.add(shireFramed);
  const tap = tapestry(0.5, 0.62);
  tap.position.set(-25 + T / 2 + 0.03, 1.58, -2.55);
  tap.rotation.y = Math.PI / 2;
  s.add(tap);
  d.look(tap, 'A tapestry', 'The Party Tree in wool, with every bird in the Shire in it and one that is not. A gift from the Brandybucks, who had it made the year he came back.', undefined, undefined, 2.6);
  const hill = framedPicture(0.4, 0.3, 'hill');
  hill.position.set(-25 + T / 2 + 0.006, 1.5, -3.75);
  hill.rotation.y = Math.PI / 2;
  still.add(hill);
  const tree = framedPicture(0.34, 0.26, 'tree');
  tree.position.set(-20 - T / 2 - 0.006, 1.5, -1.0);
  tree.rotation.y = -Math.PI / 2;
  still.add(tree);
  [[-23.9, 'lane'], [-21.35, 'water']].forEach(([x, kind]) => {
    const p = framedPicture(0.38, 0.28, kind as 'lane' | 'water');
    p.position.set(x as number, 1.5, -0.4 - T / 2 - 0.006);
    p.rotation.y = Math.PI;
    still.add(p);
  });
  // a sconce on the east wall over the blanket, between the chest and the shelves, to light the way in
  const scS = sconce();
  scS.position.set(-20 - T / 2 - 0.006, 1.45, -3.4);
  scS.rotation.y = -Math.PI / 2;
  s.add(scS);
  d.flames.push(scS.getObjectByName('flame')!);
  const rack = new THREE.Group();
  rack.add(boxMesh(0.4, 0.06, 0.08, d.oak, 0, 0, 0));
  for (let i = 0; i < 4; i++) {
    const p = pipe();
    p.position.set(-0.15 + i * 0.1, 0.04, 0);
    p.rotation.z = Math.PI / 2 - 0.3;
    rack.add(p);
  }
  rack.position.set(-21.55, 1.0, -0.4 - T / 2 - 0.08);
  s.add(rack);
  d.look(rack, 'The pipe rack', 'Four pipes, one of them a dwarf’s, one of them a wizard’s, and one that is never spoken of.', undefined, undefined, 2.5);
  settle(d, still);
};

/** A padded footstool of the study's colour; the smoking room's builder makes the tufted one, this is a plainer cousin. */
const cushionStool = (): THREE.Group => {
  const g = new THREE.Group();
  g.add(boxMesh(0.42, 0.05, 0.32, DARK_WOOD, 0, 0.145, 0));
  [[-0.17, -0.12], [0.17, -0.12], [-0.17, 0.12], [0.17, 0.12]].forEach(([x, z]) => {
    const foot = turned([[0.016, 0], [0.024, 0.015], [0.026, 0.04], [0.017, 0.06], [0.024, 0.085], [0.024, 0.12]], DARK_WOOD, 10);
    foot.position.set(x, 0, z);
    g.add(foot);
  });
  const c = cushion(0.42, 0.12, 0.32, M.cloth('#4a3a5a'), mat('#a8884a', { roughness: 0.9 }), 0.3);
  c.position.y = 0.17;
  g.add(c);
  shadowed(g);
  return mergeByMaterial(g);
};

/** Bilbo's bedroom at the west end, with the back door shut in its far wall. */
export const bedroom = (d: RoomCtx): void => {
  const s = d.scene;
  const still = new THREE.Group();
  const cx = -27.7;
  const g = bed(d.oak);
  // the bed stands in the east corner with its head to the inner wall, east of the door from the west hall; the
  // bedside table is at its west side, as near the pillow as the door's ring allows
  g.position.set(-25.9, 0, -3.6);
  shadowed(g);
  s.add(g);
  s.add(contactShadow(1.3, 1.9, -25.9, -3.6, 0.4));
  d.colliders.push(box(-25.9, -3.6, 1.4, 2.0));
  d.look(g, 'Bilbo’s bed', 'A good bed, with the quilt his mother made and three pillows, because one is for reading. The slippers are where he can find them in the dark.', undefined, undefined, 3);
  // the dressing gown dropped on the foot of the bed, a book open on the quilt where the reading stopped
  const gown = placed(d, dressingGown('#5a2a4a'), -25.66, 0.74, -2.9, -Math.PI / 2);
  d.look(gown, 'A dressing gown', 'Plum-coloured, quilted, and worn to the shape of a particular hobbit, the same shape as the chair. It is on the bed because the morning started before he did.', undefined, undefined, 2.6);
  const bookM = placed(d, openBook('#2e4a2a'), -26.0, 0.735, -3.95, 0.35 - Math.PI / 2);
  d.look(bookM, 'A book, open', 'Face up on the quilt, at the page where he fell asleep. He has fallen asleep at this page four nights running, and is beginning to think it is the page.', undefined, undefined, 2.4);
  const nightstand = new THREE.Group();
  nightstand.add(boxMesh(0.4, 0.5, 0.4, d.oak, 0, 0.25, 0), boxMesh(0.44, 0.03, 0.44, DARK_WOOD, 0, 0.515, 0), sphereMesh(0.012, BRASS, 0, 0.3, 0.21, 8));
  const c = candlestick();
  c.position.set(0.08, 0.53, 0.05);
  nightstand.add(c);
  d.flames.push(c.getObjectByName('flame')!);
  const nb = bookStackDetailed(2);
  nb.position.set(-0.1, 0.53, -0.05);
  nightstand.add(nb);
  const water = waterJugAndGlass();
  water.position.set(-0.1, 0.53, 0.14);
  nightstand.add(water);
  nightstand.position.set(-26.9, 0, -3.75);
  s.add(mergeByMaterial(nightstand));
  d.colliders.push(box(-26.9, -3.75, 0.45, 0.45));
  d.fill('#ffc070', 2.2, 6, cx - 1.2, 1.0, -3.0);
  d.look(nightstand, 'The bedside table', 'A candle, two books and a jug of water, which is everything a night needs, and a drawer with the things a night sometimes needs as well.', undefined, undefined, 2.4);
  const slip = slippers('#7a2e22');
  slip.position.set(-26.85, 0.012, -3.15);
  slip.rotation.y = 0.15;
  still.add(slip);
  // the linen chest at the bed's foot with its lid up, and the lantern on the floor at its end
  const chestB = placed(d, openChest(1.0, 0.45, 0.45), -25.9, 0, -1.95);
  d.colliders.push(box(-25.9, -1.95, 1.05, 0.5));
  d.look(chestB, 'The linen chest', 'Sheets, pillowslips and the good tablecloth, folded by someone who folds things properly, which was not Bilbo. The lid is up because he was looking for a handkerchief, and found the tablecloth.', undefined, undefined, 2.6);
  const lamp = placed(d, candleLantern(), -26.55, 0, -1.85);
  d.colliders.push(post(-26.55, -1.85, 0.1));
  d.look(lamp, 'A candle lantern', 'Carried in last night and set down by the bed, because the last thing anyone does at night is find a hook.', undefined, undefined, 2.4);
  const lampLight = new THREE.PointLight('#ffc070', 0.8, 3, 2);
  lampLight.position.set(-26.55, 0.4, -1.85);
  s.add(lampLight);
  // a chair in the corner by the window with yesterday's clothes on it
  const chair = chairWithHeart(d.oak);
  chair.position.set(-29.7, 0, -1.05);
  chair.rotation.y = Math.PI * 0.75;
  chair.add(clothesOnChair());
  s.add(chair);
  d.colliders.push(post(-29.7, -1.05, 0.3));
  d.look(chair, 'A chair with clothes on it', 'The waistcoat with the brass buttons, a shirt, and the breeches he will wear again because they are the ones he can find. The wardrobe is through the door, and the door is further than the chair.', undefined, undefined, 2.4);
  // the rugs: a fringed one by the bed to step out on, a rag runner along the window, and the old braided one before the wardrobe door
  const bedside = rug(1.0, 1.9, kilimRug('#5a4a7a', '#e4d6b4', '#3a3a5a', '#c8a048'), '#5a4a7a');
  bedside.position.set(-27.5, 0, -3.4);
  s.add(bedside);
  const braided = roundRug(0.6, braidedRug(['#5a4a7a', '#e4d6b4', '#3a3a5a', '#8a7a9a']), '#3a3a5a');
  braided.position.set(-29.45, 0, -2.6);
  s.add(braided);
  const run = rug(0.75, 2.4, ragRunner(), '#5a3a2a');
  run.position.set(-27.3, 0.012, -1.45);
  run.rotation.y = Math.PI / 2;
  s.add(run);
  const mirror = wallMirror(0.25);
  mirror.position.set(-25 - T / 2 - 0.04, 1.35, -1.0);
  mirror.rotation.y = -Math.PI / 2;
  s.add(mirror);
  // a small picture of a tree over the bed's head, the glass over the washstand with a sconce near it, and a picture in every other bay
  const treePic = framedPicture(0.36, 0.28, 'tree');
  treePic.position.set(-25.9, 1.75, -4.8 + T / 2 + 0.006);
  s.add(treePic);
  const chestPic = framedPicture(0.4, 0.3, 'lane');
  chestPic.position.set(-29.5, 1.7, -4.8 + T / 2 + 0.006);
  still.add(chestPic);
  [[-3.9, 1.45, 'hill', 0.42, 0.32], [-1.45, 1.5, 'water', 0.34, 0.26]].forEach(([z, y, kind, w, h]) => {
    const p = framedPicture(w as number, h as number, kind as 'hill' | 'water');
    p.position.set(-30.4 + T / 2 + 0.006, y as number, z as number);
    p.rotation.y = Math.PI / 2;
    still.add(p);
  });
  const eastPic = framedPicture(0.32, 0.26, 'tree');
  eastPic.position.set(-25 - T / 2 - 0.006, 1.45, -4.05);
  eastPic.rotation.y = -Math.PI / 2;
  still.add(eastPic);
  [[-29.3, 'lane'], [-26.0, 'hill']].forEach(([x, kind]) => {
    const p = framedPicture(0.36, 0.28, kind as 'lane' | 'hill');
    p.position.set(x as number, 1.55, -0.4 - T / 2 - 0.006);
    p.rotation.y = Math.PI;
    still.add(p);
  });
  const scB = sconce();
  scB.position.set(-25 - T / 2 - 0.006, 1.45, -3.2);
  scB.rotation.y = -Math.PI / 2;
  s.add(scB);
  d.flames.push(scB.getObjectByName('flame')!);
  d.look(mirror, 'A looking-glass', 'Round, like everything here. A hobbit looks into it in the morning and sees mostly breakfast.', undefined, undefined, 2.5);
  const wash = new THREE.Group();
  wash.add(boxMesh(0.6, 0.8, 0.4, d.oak, 0, 0.4, 0));
  const basin = turned([[0.1, 0], [0.19, 0.03], [0.2, 0.1]], mat('#e8e2d0', { roughness: 0.4 }), 16);
  basin.position.set(0, 0.8, 0);
  wash.add(basin);
  const jug = turned([[0.05, 0], [0.08, 0.05], [0.07, 0.18], [0.06, 0.22]], mat('#e8e2d0', { roughness: 0.4 }), 14);
  jug.position.set(0, 0.82, 0);
  wash.add(jug);
  const towel = dishcloth('#f2ead8');
  towel.position.set(0.0, 0.8, 0.2);
  wash.add(towel);
  wash.position.set(-25 - T / 2 - 0.4, 0, -1.0);
  s.add(mergeByMaterial(wash));
  d.colliders.push(box(-25 - T / 2 - 0.4, -1.0, 0.65, 0.45));
  // the sill: a geranium and a book
  const plant = pottedPlant('geranium', 0.8);
  plant.position.set(-27.35, 0.86, -0.72);
  still.add(plant);
  const sillBook = bookStackDetailed(1);
  sillBook.position.set(-28.0, 0.86, -0.72);
  still.add(sillBook);
  settle(d, still);
};
