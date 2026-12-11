import * as THREE from 'three';

import { Palette } from '../palette';
import { TERRAIN_GLSL } from './terrain';

// Grass as in Touch Grass: one blade drawn many times, in a square that follows the camera and
// wraps round it, so each blade keeps its place in the world. Soft normals bent toward the sky
// make a tuft rather than a card, and a mask painted over the garden keeps it off the path.

const vert = `
uniform float uTime;
uniform vec3 uCam;
uniform vec2 uWind;
uniform float uSize;
uniform float uInner;
uniform float uOuter;
uniform float uFade;
uniform float uHeight;
uniform float uWidth;
uniform sampler2D uMask;
uniform vec2 uMaskMin;
uniform vec2 uMaskSize;
attribute vec2 offset;
attribute vec4 rnd;
varying float vT;
varying float vTint;
varying float vLush;
varying vec3 vNormal;
varying vec3 vWorld;
${TERRAIN_GLSL}

// Where the grass grows long: the terrace in front of the house is the lushest ground on the
// Hill, and at the foot of the house wall, the fence and the hedges the mower never reaches.
float tufts(vec2 p) {
  float inX = smoothstep(-32.0, -30.0, p.x) * (1.0 - smoothstep(3.0, 5.0, p.x));
  float wall = inX * (1.0 - smoothstep(0.2, 1.1, p.y)) * smoothstep(-0.6, 0.0, p.y) * smoothstep(1.1, 1.9, abs(p.x));
  float fence = (1.0 - smoothstep(0.15, 0.6, abs(p.y - 9.0))) * smoothstep(-34.0, -33.0, p.x) * (1.0 - smoothstep(6.5, 7.5, p.x));
  float inZ = smoothstep(0.0, 0.6, p.y) * (1.0 - smoothstep(8.5, 9.1, p.y));
  float hedge = inZ * max(1.0 - smoothstep(0.45, 0.95, abs(p.x + 33.5)), 1.0 - smoothstep(0.45, 0.95, abs(p.x - 6.2)));
  // and along the top of the retaining walls at the edge of the terrace, where it hangs over
  float walls = smoothstep(-4.6, -4.2, p.x) * (1.0 - smoothstep(-1.3, -0.9, p.x)) + smoothstep(1.4, 1.8, p.x) * (1.0 - smoothstep(3.9, 4.2, p.x));
  float terrace = walls * (1.0 - smoothstep(0.1, 0.35, abs(p.y - 3.6)));
  return max(max(wall, fence), max(hedge, terrace));
}
float lushness(vec2 p) {
  float inX = smoothstep(-32.0, -30.0, p.x) * (1.0 - smoothstep(3.0, 5.0, p.x));
  // the paved landing outside the door is trodden too often to grow long: short grass in its joints
  float landing = (1.0 - smoothstep(1.0, 1.6, abs(p.x - 0.1))) * (1.0 - smoothstep(3.4, 3.9, p.y));
  return inX * (1.0 - smoothstep(1.0, 7.5, p.y)) * smoothstep(-0.6, 0.2, p.y) * (1.0 - landing);
}

void main() {
  vec2 c = uCam.xz;
  vec2 lo = c - uSize * 0.5;
  vec2 xz = lo + mod(offset - lo, uSize);
  float d = distance(xz, c);
  float fade = smoothstep(uInner - uFade, uInner, d) * (1.0 - smoothstep(uOuter - uFade, uOuter, d));
  float grow = smoothstep(0.0, 0.1, fade - fract(rnd.x * 7.13 + rnd.w * 3.71));
  vec2 muv = (xz - uMaskMin) / uMaskSize;
  float mask = 1.0;
  if (muv.x > 0.0 && muv.x < 1.0 && muv.y > 0.0 && muv.y < 1.0) mask = texture2D(uMask, muv).r;
  grow *= step(1.0 - mask, fract(rnd.z * 13.1));

  float clump = sin(xz.x * 0.21 + sin(xz.y * 0.13) * 2.0) * sin(xz.y * 0.17 + 1.7) * 0.5 + 0.5;
  float patchy = sin(xz.x * 0.07 + 1.0) * sin(xz.y * 0.09 + 2.0) * 0.5 + 0.5;
  float lush = lushness(xz);
  float tuft = tufts(xz);
  float trod = (1.0 - smoothstep(1.0, 1.6, abs(xz.x - 0.1))) * (1.0 - smoothstep(3.4, 3.9, xz.y)) * smoothstep(-0.2, 0.3, xz.y);
  float h = uHeight * (0.55 + rnd.x * 0.7 + clump * 0.45) * (0.8 + patchy * 0.35) * (1.0 + lush * 0.35 + tuft * 1.1) * (1.0 - trod * 0.5) * grow;
  float facing = rnd.y * 6.2831853;
  vec2 across = vec2(cos(facing), sin(facing));
  float leanAngle = rnd.w * 6.2831853;
  vec2 lean = vec2(cos(leanAngle), sin(leanAngle)) * (0.12 + rnd.z * 0.3);
  float gust = sin(uTime * 1.1 + dot(xz, uWind) * 0.18) * 0.5 + 0.5;
  float flutter = sin(uTime * 2.7 + xz.x * 0.9 - xz.y * 0.7 + rnd.x * 6.0) * 0.12;
  vec2 bend = (lean + uWind * (gust * 0.45 + flutter)) * (1.0 + tuft * 0.5);
  float total = min(length(bend), 1.4);
  vec2 bendDir = normalize(bend + vec2(1e-5, 0.0));
  float t = position.y;
  float a = total * t;
  vec3 tangent = vec3(bendDir.x * sin(a), cos(a), bendDir.y * sin(a));
  float w = uWidth * (0.7 + rnd.z * 0.6) * (1.0 - pow(t, 1.4)) * grow;
  vec3 p = vec3(xz.x, terrainH(xz), xz.y) + tangent * h * t;
  vec3 side = vec3(across.x, 0.0, across.y);
  p += side * position.x * w;
  vec3 n = normalize(cross(side, tangent));
  n = normalize(mix(n, vec3(0.0, 1.0, 0.0), 0.55) + side * position.x * 0.5);
  vT = t;
  vTint = rnd.x * 0.5 + clump * 0.5;
  vLush = lush * 0.6 + tuft * 0.5;
  vNormal = n;
  vWorld = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

const frag = `
uniform vec3 uBase;
uniform vec3 uTip;
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform vec3 uSkyCol;
uniform vec3 uFogCol;
uniform vec3 uCam;
uniform float uFogNear;
uniform float uFogFar;
varying float vT;
varying float vTint;
varying float vLush;
varying vec3 vNormal;
varying vec3 vWorld;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}

void main() {
  // the field is not one green: patches run yellower and darker across it
  float tone = noise(vWorld.xz * 0.12) * 0.6 + noise(vWorld.xz * 0.5) * 0.4;
  vec3 col = mix(uBase, uTip, pow(vT, 1.3)) * (0.85 + vTint * 0.3);
  col = mix(col, col * vec3(1.08, 1.0, 0.75), (tone - 0.5) * 0.7 * (1.0 - vLush));
  col *= 0.85 + tone * 0.3;
  // the long grass is a deeper, bluer green
  col = mix(col, col * vec3(0.72, 0.95, 0.8), vLush * 0.8);
  float sun = dot(normalize(vNormal), uSunDir) * 0.5 + 0.5;
  vec3 lit = col * (uSkyCol * 0.55 + uSunCol * sun * sun * 1.25);
  vec3 toCam = normalize(uCam - vWorld);
  float back = pow(max(dot(-toCam, uSunDir), 0.0), 4.0);
  lit += uTip * uSunCol * back * 0.35 * vT;
  float f = smoothstep(uFogNear, uFogFar, distance(vWorld, uCam));
  gl_FragColor = vec4(mix(lit, uFogCol, f), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export type GrassLayer = { size: number; across: number; segments: number; height: number; width: number; inner: number; outer: number; fade: number };

export class Grass {
  readonly group = new THREE.Group();
  private materials: THREE.ShaderMaterial[] = [];
  private cam = new THREE.Vector3();
  private shared = {
    uTime: { value: 0 }, uCam: { value: this.cam }, uWind: { value: new THREE.Vector2(0.8, 0.6).normalize() },
    uBase: { value: new THREE.Color() }, uTip: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3() },
    uSunCol: { value: new THREE.Color() }, uSkyCol: { value: new THREE.Color() }, uFogCol: { value: new THREE.Color() },
    uFogNear: { value: 30 }, uFogFar: { value: 200 },
  };

  constructor(mask: THREE.Texture, maskMin: THREE.Vector2, maskSize: THREE.Vector2, quality = 1) {
    // three squares about the camera: a thick sward underfoot, a coarser one out to where the
    // blades stop reading one by one, and a sparse wide-bladed one that only colours the distance.
    // Each thins out only past where the gaps between its blades would show from eye height.
    const layers: GrassLayer[] = [
      { size: 22, across: Math.round(330 * Math.sqrt(quality)), segments: 3, height: 0.26, width: 0.05, inner: 0, outer: 10, fade: 2.5 },
      { size: 56, across: Math.round(390 * Math.sqrt(quality)), segments: 2, height: 0.3, width: 0.15, inner: 8.5, outer: 27, fade: 5 },
      { size: 120, across: Math.round(320 * Math.sqrt(quality)), segments: 1, height: 0.32, width: 0.26, inner: 24, outer: 60, fade: 10 },
    ];
    for (const layer of layers) {
      const geo = this.blade(layer);
      const m = new THREE.ShaderMaterial({
        vertexShader: vert, fragmentShader: frag,
        uniforms: {
          ...this.shared,
          uSize: { value: layer.size }, uInner: { value: layer.inner }, uOuter: { value: layer.outer }, uFade: { value: layer.fade },
          uHeight: { value: layer.height }, uWidth: { value: layer.width },
          uMask: { value: mask }, uMaskMin: { value: maskMin }, uMaskSize: { value: maskSize },
        },
        side: THREE.DoubleSide,
      });
      this.materials.push(m);
      const mesh = new THREE.Mesh(geo, m);
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
  }

  private blade(layer: GrassLayer): THREE.InstancedBufferGeometry {
    const seg = layer.segments;
    const pos: number[] = [], idx: number[] = [];
    for (let i = 0; i <= seg; i++) {
      const t = i / seg;
      pos.push(-0.5, t, 0, 0.5, t, 0);
    }
    for (let i = 0; i < seg; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    // the tip
    pos.push(0, 1.0, 0);
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    const n = layer.across * layer.across;
    const offset = new Float32Array(n * 2);
    const rnd = new Float32Array(n * 4);
    const step = layer.size / layer.across;
    for (let i = 0; i < n; i++) {
      const gx = i % layer.across, gz = Math.floor(i / layer.across);
      offset[i * 2] = (gx + Math.random()) * step - layer.size / 2;
      offset[i * 2 + 1] = (gz + Math.random()) * step - layer.size / 2;
      for (let k = 0; k < 4; k++) rnd[i * 4 + k] = Math.random();
    }
    geo.setAttribute('offset', new THREE.InstancedBufferAttribute(offset, 2));
    geo.setAttribute('rnd', new THREE.InstancedBufferAttribute(rnd, 4));
    geo.instanceCount = n;
    return geo;
  }

  setPalette(p: Palette, base: string, tip: string): void {
    this.shared.uBase.value.set(base);
    this.shared.uTip.value.set(tip);
    this.shared.uSunDir.value.copy(p.sunDir);
    this.shared.uSunCol.value.copy(p.sun).multiplyScalar(Math.min(1, p.sunIntensity / 3.2));
    this.shared.uSkyCol.value.copy(p.sky);
    this.shared.uFogCol.value.copy(p.fog);
    this.shared.uFogNear.value = p.fogNear;
    this.shared.uFogFar.value = p.fogFar;
  }

  update(time: number, camera: THREE.Vector3): void {
    this.shared.uTime.value = time;
    this.cam.copy(camera);
  }
}
