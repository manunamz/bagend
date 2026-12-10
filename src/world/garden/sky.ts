import * as THREE from 'three';

import { Palette } from '../palette';

// The sky over the Shire: a gradient to the zenith, a low sun with its glare, slow clouds, and at
// night a moon and a field of stars. A dome that follows the camera and is never reached.

const vert = `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}
`;

const frag = `
uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform float uClouds;
uniform float uNight;
varying vec3 vDir;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
  return v;
}

void main() {
  vec3 dir = normalize(vDir);
  vec3 col = mix(uHorizon, uZenith, pow(smoothstep(-0.05, 0.6, dir.y), 0.5));
  float toSun = max(dot(dir, uSunDir), 0.0);
  col += uSunCol * (pow(toSun, 6.0) * 0.3 + pow(toSun, 48.0) * 0.6) * mix(1.0, 0.4, uNight);
  // the sun's disc by day, a smaller moon by night
  float disc = mix(0.9992, 0.99985, uNight);
  col = mix(col, mix(vec3(1.0, 0.97, 0.9), vec3(0.93, 0.95, 1.0), uNight), smoothstep(disc, disc + 0.0004, toSun));
  // stars, as bright hashes on a fine grid, only at night and only up
  if (uNight > 0.0 && dir.y > 0.0) {
    vec2 g = dir.xz / (dir.y + 0.3) * 160.0;
    vec2 cell = floor(g);
    float h = hash(cell);
    vec2 centre = cell + 0.5 + (vec2(hash(cell + 7.1), hash(cell + 3.3)) - 0.5) * 0.6;
    float d = length(g - centre);
    float star = smoothstep(0.08, 0.0, d) * step(0.965, h) * (0.6 + 0.4 * sin(uTime * 2.0 + h * 50.0));
    col += vec3(star) * uNight * smoothstep(0.0, 0.2, dir.y);
  }
  if (dir.y > 0.0 && uClouds > 0.0) {
    vec2 uv = dir.xz / (dir.y + 0.1) * 0.8 + vec2(uTime * 0.004, uTime * 0.002);
    float c = fbm(uv);
    float cover = smoothstep(0.52, 0.72, c) * uClouds * smoothstep(0.0, 0.15, dir.y);
    float lift = fbm(uv + uSunDir.xz * 0.06);
    float bright = clamp(0.7 + (c - lift) * 3.0, 0.55, 1.0);
    vec3 cloud = mix(vec3(0.75, 0.72, 0.78), vec3(1.0, 0.98, 0.95), bright) + uSunCol * pow(toSun, 4.0) * 0.25;
    cloud = mix(cloud, mix(vec3(0.1, 0.12, 0.18), vec3(0.28, 0.3, 0.4), bright), uNight);
    col = mix(col, cloud, cover);
  }
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export class Sky {
  readonly mesh: THREE.Mesh;
  private u = {
    uTime: { value: 0 }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() },
    uZenith: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uClouds: { value: 0.5 }, uNight: { value: 0 },
  };

  constructor() {
    const m = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: this.u, side: THREE.BackSide, depthWrite: false, fog: false });
    // big enough that the Water's mirror camera, under the lake, is still inside it
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1;
  }

  setPalette(p: Palette): void {
    this.u.uSunDir.value.copy(p.sunDir);
    this.u.uSunCol.value.copy(p.sun);
    this.u.uZenith.value.copy(p.zenith);
    this.u.uHorizon.value.copy(p.horizon);
    this.u.uClouds.value = p.clouds;
    this.u.uNight.value = p.night;
  }

  update(time: number, camera: THREE.Vector3): void {
    this.u.uTime.value = time;
    this.mesh.position.copy(camera);
  }
}
