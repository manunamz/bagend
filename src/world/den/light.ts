import * as THREE from 'three';

import { Palette } from '../palette';
import { ROOMS, Room, T, roomAt } from './plan';

// The light of the hole, as the film has it: pools of warm light round the candles and the fires
// with real falloff and soft shade between them, the sun coming through the round windows as a
// visible shaft, and the halls lit by their sconces alone. The rooms hang their own candles and
// fills; once they are built, `tuneLights` turns every one of them into a pool by the rules of the
// room it is in, so the files that furnish the rooms need know nothing about it.

/**
 * How a room's lights are tuned: multipliers on the candle and fill lights the room hung, caps on
 * how far each reaches, and how many point lights the room may keep. Every point light is paid for
 * in every fragment of every material, so the rooms keep few: the fill and the strongest candle in
 * the big rooms, one in the small ones, a sconce light about every three metres in the halls.
 */
export type Rule = { candle: number; candleReach: number; fill: number; fillReach: number; keep: number };

const HALL: Rule = { candle: 1.7, candleReach: 3.2, fill: 1.2, fillReach: 3.5, keep: 2 };
const ROOM: Rule = { candle: 1.5, candleReach: 3.2, fill: 0.85, fillReach: 5, keep: 1 };
const CELLAR: Rule = { candle: 1.5, candleReach: 3.0, fill: 1.2, fillReach: 4, keep: 1 };

/** The rule for each room; a light outside any room belongs to the nearest. */
export const RULES: Record<string, Rule> = {
  entrance: { candle: 1.4, candleReach: 3.2, fill: 0.75, fillReach: 5.5, keep: 1 },
  parlour: { candle: 1.5, candleReach: 3.2, fill: 0.8, fillReach: 5, keep: 2 },
  kitchen: { candle: 1.5, candleReach: 3.2, fill: 0.8, fillReach: 5, keep: 1 },
  dining: ROOM,
  study: ROOM,
  bedroom: { candle: 1.5, candleReach: 3.0, fill: 0.9, fillReach: 4.5, keep: 2 },
  easthall: HALL,
  oakhall: HALL,
  westhall: HALL,
  atrium: { candle: 1.5, candleReach: 3.2, fill: 1.0, fillReach: 7, keep: 1 },
  pantry: { candle: 1.5, candleReach: 3.0, fill: 1.0, fillReach: 4.5, keep: 1 },
  winecellar: CELLAR,
  coldcellar: CELLAR,
  smoking: { candle: 1.4, candleReach: 3.2, fill: 0.9, fillReach: 5, keep: 1 },
};

const pos = new THREE.Vector3();

/** The room a point is in, or the nearest one to a point in a doorway or a reveal. */
const roomNear = (x: number, z: number): Room => {
  const inside = roomAt(x, z);
  if (inside) return inside;
  let best = ROOMS[0], bestD = Infinity;
  for (const r of ROOMS) {
    const d = Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1));
    if (d < bestD) { best = r; bestD = d; }
  }
  return best;
};

type Hung = { l: THREE.PointLight; fill: boolean; p: THREE.Vector3; base: number };

/**
 * Turns the point lights the rooms hung into pools, and culls them to what the frame can pay for.
 * The fills (the ones `fill()` made) and the candle lights (every other point light not in `skip`)
 * are scaled and capped by the rule of their room, matched by position; then each room keeps its
 * fill and its strongest candle lights, no more than the rule allows and never two within arm's
 * reach of each other, and the rest are taken out of the scene (their flames stay: a flame is
 * emissive and reads without a light) with a share of their strength given to the nearest kept
 * light. Each kept light remembers its base so the night can change it. Returns the kept candle lights.
 */
export const tuneLights = (scene: THREE.Scene, fills: Set<THREE.Light>, skip: Set<THREE.Light>, lite = false): THREE.PointLight[] => {
  const byRoom = new Map<string, Hung[]>();
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    const l = o as THREE.PointLight;
    if (!l.isPointLight || skip.has(l)) return;
    l.getWorldPosition(pos);
    const room = roomNear(pos.x, pos.z).name;
    const rule = RULES[room] ?? ROOM;
    const fill = fills.has(l);
    l.decay = 2;
    l.intensity *= fill ? rule.fill : rule.candle;
    const reach = fill ? rule.fillReach : rule.candleReach;
    l.distance = Math.min(l.distance || reach, reach);
    const list = byRoom.get(room) ?? [];
    list.push({ l, fill, p: pos.clone(), base: l.intensity });
    byRoom.set(room, list);
  });
  const candles: THREE.PointLight[] = [];
  for (const [room, list] of byRoom) {
    const rule = RULES[room] ?? ROOM;
    list.sort((a, b) => Number(b.fill) - Number(a.fill) || b.l.intensity - a.l.intensity);
    const kept: Hung[] = [], dropped: Hung[] = [];
    for (const h of list) {
      if (kept.length < (lite ? 1 : rule.keep) && kept.every((k) => k.p.distanceTo(h.p) > 1.8)) kept.push(h);
      else dropped.push(h);
    }
    for (const h of dropped) {
      h.l.removeFromParent();
      let near = kept[0], nearD = Infinity;
      for (const k of kept) {
        const d = k.p.distanceTo(h.p);
        if (d < nearD) { near = k; nearD = d; }
      }
      if (near) near.l.intensity += h.l.intensity * 0.35;
    }
    for (const k of kept) {
      k.l.intensity = Math.min(k.l.intensity, k.base * 1.8);
      k.l.userData.base = k.l.intensity;
      if (!k.fill) candles.push(k.l);
    }
  }
  return candles;
};

/**
 * Lets the pieces near a fire throw its light into shadows: every solid mesh within `radius` of a
 * point casts, bar the flat things (floors, rugs, pictures) and anything see-through, which would
 * only cost the shadow pass and give nothing back.
 */
export const castNear = (scene: THREE.Scene, centres: THREE.Vector3[], radius: number): void => {
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || m.castShadow) return;
    const geo = m.geometry;
    if (geo.type === 'PlaneGeometry' || geo.type === 'CircleGeometry') return;
    // the small clutter (cups, quills, pegs) would be a draw call each in every shadow pass for a shadow nobody sees
    if (!geo.boundingSphere) geo.computeBoundingSphere();
    if ((geo.boundingSphere?.radius ?? 0) * Math.max(m.scale.x, m.scale.y, m.scale.z) < 0.12) return;
    const mat = m.material as THREE.Material;
    if (!mat || Array.isArray(mat) || mat.transparent || (mat as THREE.MeshStandardMaterial).isMeshStandardMaterial !== true) return;
    m.getWorldPosition(pos);
    if (centres.some((c) => c.distanceTo(pos) < radius)) {
      m.castShadow = true;
      m.userData.fireCaster = true;
    }
  });
};

// ---------------------------------------------------------------- the sun through the windows

const shaftVert = `
varying vec2 vUv;
varying vec3 vN;
varying vec3 vV;
void main() {
  vUv = uv;
  vN = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vV = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

const shaftFrag = `
uniform vec3 uColor;
uniform float uStrength;
uniform float uTime;
uniform float uLen;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vV;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

void main() {
  // the beam is densest through its middle, where the eye looks along the most of it, and thins
  // to nothing at its edges; it is brightest at the glass and fades as it crosses the room
  float through = abs(dot(normalize(vN), normalize(vV)));
  float body = pow(through, 1.7);
  // metres from the glass down the beam: the light is in the dust nearest the window and all but gone across the room
  float d = (1.0 - vUv.y) * uLen;
  float along = vUv.y;
  float len = exp(-d * 1.25) * smoothstep(0.0, 0.08, 1.0 - along);
  // slow streaks down the beam, the dust and the air in it
  float n = noise(vec2(vUv.x * 7.0 + uTime * 0.01, along * 4.0 - uTime * 0.03));
  n = 0.7 + 0.6 * noise(vec2(vUv.x * 13.0 - uTime * 0.02, along * 2.0 + n));
  float a = body * len * n * uStrength;
  gl_FragColor = vec4(uColor, a);
}
`;

/** How far down into the room the sun goes from a window: the beam's direction, into the room and down. */
export const SUN_DIR = new THREE.Vector3(0.03, -0.5, -1).normalize();
/** The window sits in the front wall at this height; the beam starts at its glass. */
export const SUN_Y = 1.3;
export const SUN_Z = -0.4 - T / 2 + 0.02;

export type WindowSun = { spot: THREE.SpotLight; shaft: THREE.Mesh; mat: THREE.ShaderMaterial };

/**
 * The sun through one round window: a spotlight outside aimed through the glass along SUN_DIR,
 * with shadows if asked (so the wall round the window cuts it to a disc), and a soft additive cone
 * inside along the same line, the shaft of light seen in the dusty air. Both scale with the hour.
 */
export const windowSun = (scene: THREE.Scene, x: number, r: number, shadow: boolean, lite = false): WindowSun => {
  const glass = new THREE.Vector3(x, SUN_Y, SUN_Z);
  const spot = new THREE.SpotLight('#ffd08a', 1, 12, shadow ? 0.21 : 0.16, 0.55, 1.2);
  spot.position.copy(glass).addScaledVector(SUN_DIR, -2.6);
  spot.target.position.copy(glass).addScaledVector(SUN_DIR, 3.2);
  if (shadow) {
    spot.castShadow = true;
    spot.shadow.mapSize.set(1024, 1024);
    spot.shadow.bias = -0.002;
    spot.shadow.normalBias = 0.03;
    spot.shadow.camera.near = 1;
    spot.shadow.camera.far = 9;
    // the sun does not move: its shadows are drawn once and kept, refreshed now and then from update
    spot.shadow.autoUpdate = false;
    spot.shadow.needsUpdate = true;
  }
  // the lite hole keeps the visible shaft but not the spotlight behind it
  if (!lite) scene.add(spot, spot.target);
  const len = 3.6;
  // the sun is far off, so the beam hardly widens: a little, for the spread of the glass and the dust
  const geo = new THREE.CylinderGeometry(r * 0.9, r + len * 0.11, len, 28, 1, true);
  const mat = new THREE.ShaderMaterial({
    vertexShader: shaftVert, fragmentShader: shaftFrag,
    uniforms: { uColor: { value: new THREE.Color('#ffd08a') }, uStrength: { value: 0.3 }, uTime: { value: 0 }, uLen: { value: len } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide, fog: false,
  });
  const shaft = new THREE.Mesh(geo, mat);
  // the cylinder's top is its narrow end: turned so the top sits at the glass and the beam runs down SUN_DIR
  shaft.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), SUN_DIR.clone().negate());
  shaft.position.copy(glass).addScaledVector(SUN_DIR, len / 2);
  shaft.raycast = () => {};
  shaft.renderOrder = 5;
  scene.add(shaft);
  return { spot, shaft, mat };
};

/** Sets the sun of one window to the hour: colour and strength of the light, and of the shaft, which is gone at night. */
export const setWindowSun = (w: WindowSun, pal: Palette): void => {
  w.spot.color.copy(pal.windowLight);
  w.spot.intensity = pal.windowIntensity * (w.spot.castShadow ? 16 : 12);
  // the shaft is the sun in dust: the hour's window light pushed toward gold, never grey
  (w.mat.uniforms.uColor.value as THREE.Color).copy(pal.windowLight).multiply(new THREE.Color(1.0, 0.8, 0.5));
  w.mat.uniforms.uStrength.value = pal.windowIntensity * 0.045 * (1 - pal.night);
  w.shaft.visible = pal.night < 0.5;
};
