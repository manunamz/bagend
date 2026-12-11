import * as THREE from 'three';

import { brick, brickIndoor, fittedStone, limePlaster, normalFrom, ochre, parquet, plaster, roughWood, stone, stoneGrit, tiles, weave, wood } from './textures';

// The materials of the hole and the garden, made once and shared: every painted texture carries
// a relief map made from itself, so bricks stand proud of their mortar, planks show their grain
// and plaster has a tooth, and all of it catches the candlelight and the sun.

const cache = new Map<string, THREE.MeshStandardMaterial>();

const make = (key: string, build: () => THREE.MeshStandardMaterial): THREE.MeshStandardMaterial => {
  let m = cache.get(key);
  if (!m) {
    m = build();
    cache.set(key, m);
  }
  return m;
};

const relief = (tex: THREE.CanvasTexture, strength: number, invert: boolean, roughness: number, extra: Partial<THREE.MeshStandardMaterialParameters> = {}, scale = 1): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ map: tex, normalMap: normalFrom(tex, strength, invert), normalScale: new THREE.Vector2(scale, scale), roughness, metalness: 0, ...extra });

export const M = {
  plaster: (tint = '#e9dcc2') => make('plaster' + tint, () => relief(plaster(tint), 1.2, false, 1, { side: THREE.DoubleSide }, 0.5)),
  brick: (repeat = 1.5) => make('brick' + repeat, () => relief(brick(repeat), 3, false, 0.95, {}, 1.0)),
  /** the small muted brick of the hearth and the range */
  brickIndoor: (repeat = 2) => make('brickIndoor' + repeat, () => relief(brickIndoor(repeat), 2.5, false, 0.95, {}, 0.8)),
  /** the smooth cream plaster of the inside walls and vaults */
  limePlaster: (tint = '#e9dcc2') => make('limePlaster' + tint, () => relief(limePlaster(tint), 0.8, false, 1, { side: THREE.DoubleSide }, 0.35)),
  /** the cellars' plaster: greyer and cooler than the rooms', rough as a limewash over stone, with the grit of the stone showing through */
  cellarPlaster: (tint = '#d2cbb8') => make('cellarPlaster' + tint, () => {
    const m = relief(limePlaster(tint), 0.8, false, 1, { side: THREE.DoubleSide }, 0.35);
    const grit = normalFrom(stoneGrit(), 1.6, false);
    grit.repeat.set(3, 3);
    m.normalMap = grit;
    m.normalScale.set(0.7, 0.7);
    return m;
  }),
  stone: (repeat = 2) => make('stone' + repeat, () => relief(stone(repeat), 3, false, 1, {}, 1.0)),
  /** the face of a wall stone: a grit, tinted per stone by the wall builder */
  wallStone: () => make('wallStone', () => relief(stoneGrit(), 1.2, false, 1, {}, 0.5)),
  /** fitted stone in courses, for buildings seen from a distance */
  fittedStone: (repeat = 2) => make('fittedStone' + repeat, () => relief(fittedStone(repeat), 3, false, 1, {}, 1.0)),
  ochre: () => make('ochre', () => relief(ochre(), 2.2, false, 1, {}, 0.9)),
  oak: () => make('oak', () => relief(wood('#8a5a2e', '#4e2e14', 3, 1), 1.5, false, 0.72, {}, 0.5)),
  paleOak: () => make('paleOak', () => relief(wood('#b08a52', '#7a5a30', 2, 1), 1.5, false, 0.75, {}, 0.5)),
  darkOak: () => make('darkOak', () => relief(wood('#4a2c16', '#2a160a', 2, 1), 1.5, false, 0.85, {}, 0.5)),
  parquet: () => make('parquet', () => relief(parquet(1), 2, false, 0.55, {}, 0.6)),
  tiles: () => make('tiles', () => relief(tiles(1), 3, false, 0.75, {}, 0.8)),
  roughWood: () => make('roughWood', () => relief(roughWood(), 2, false, 1, {}, 0.7)),
  cloth: (color: string) => make('cloth' + color, () => relief(weave(color), 1, false, 1, {}, 0.35)),
};

/** A copy of a shared material with its own texture repeat, for floors and long walls. */
export const repeated = (m: THREE.MeshStandardMaterial, x: number, y: number): THREE.MeshStandardMaterial => {
  const c = m.clone();
  if (m.map) { c.map = m.map.clone(); c.map.repeat.set(x, y); c.map.needsUpdate = true; }
  if (m.normalMap) { c.normalMap = m.normalMap.clone(); c.normalMap.repeat.set(x, y); c.normalMap.needsUpdate = true; }
  return c;
};
