import * as THREE from 'three';

// The fire in the grate: logs over a bed of glowing coals (the grate itself is the fireplace's), three crossed cards
// with a flame shader that licks upward, embers rising over it, and a light that flickers with it.
// The group's origin is the hearth floor at the middle of the firebox.

const vert = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const frag = `
uniform float uTime;
uniform float uSeed;
varying vec2 vUv;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
  return v;
}

void main() {
  vec2 uv = vUv;
  float t = uTime;
  // the flame's edges wander: noise that scrolls downward so the pattern climbs
  float n = fbm(vec2(uv.x * 3.0 + uSeed, uv.y * 2.5 - t * 1.6));
  float x = (uv.x - 0.5) * 2.0 + (n - 0.5) * 1.1 * uv.y;
  // a tongue: wide at the base, closing to a point at the top
  float width = 1.0 - uv.y * uv.y;
  float d = abs(x) / max(width, 0.02);
  float body = 1.0 - smoothstep(0.3, 1.0, d);
  float n2 = fbm(vec2(uv.x * 6.0 - uSeed, uv.y * 5.0 - t * 2.8));
  body *= (0.55 + n2 * 0.9) * (1.0 - uv.y * 0.6);
  body = clamp(body, 0.0, 1.0);
  vec3 col = mix(vec3(0.9, 0.12, 0.0), vec3(1.0, 0.55, 0.08), smoothstep(0.1, 0.7, body));
  col = mix(col, vec3(1.0, 0.92, 0.6), smoothstep(0.7, 1.0, body) * (1.0 - uv.y));
  float a = smoothstep(0.05, 0.5, body) * 0.85;
  gl_FragColor = vec4(col * a * 1.15, a);
}
`;

export class Fire {
  readonly group = new THREE.Group();
  /**
   * The fire's light: one spotlight from the grate, tipped up a little so it takes in the breast
   * and the mantel above as well as the room in front, with shadows if asked, so the chairs and the
   * table throw long ones across the floor. One light rather than a point light's six faces, and
   * it stays on its own side of the wall behind the grate, which a point light would shine through.
   */
  readonly spot: THREE.SpotLight;
  private materials: THREE.ShaderMaterial[] = [];
  private embers: THREE.Points;
  private emberPos: Float32Array;
  private emberLife: Float32Array;
  private coals: THREE.MeshStandardMaterial;
  private strength: number;
  private seed = Math.random() * 100;

  /**
   * @param strength the light's candela at the grate
   * @param shadowMap the side of the spot's shadow map; 0 for a fire that throws no shadows
   */
  constructor(width = 0.55, height = 0.52, strength = 9, shadowMap = 1024) {
    this.strength = strength;
    for (let i = 0; i < 3; i++) {
      const m = new THREE.ShaderMaterial({
        vertexShader: vert, fragmentShader: frag,
        uniforms: { uTime: { value: 0 }, uSeed: { value: i * 3.3 } },
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      this.materials.push(m);
      const card = new THREE.Mesh(new THREE.PlaneGeometry(width * (i === 0 ? 1 : 0.8), height * (i === 0 ? 1 : 0.85)), m);
      card.position.set(0, height / 2 + 0.1, 0);
      card.rotation.y = (i / 3) * Math.PI;
      this.group.add(card);
    }
    const scale = width / 0.6;
    // a bed of coals under the grate, glowing from within
    this.coals = new THREE.MeshStandardMaterial({ color: '#3a1a0e', emissive: '#ff6a1a', emissiveIntensity: 1.6, roughness: 1 });
    for (let i = 0; i < 9; i++) {
      const c = new THREE.Mesh(new THREE.SphereGeometry(0.035 + (i % 3) * 0.01, 7, 6), this.coals);
      c.position.set((i - 4) * 0.045 * scale + ((i % 2) - 0.5) * 0.03, 0.04 + (i % 2) * 0.02, ((i * 7) % 5 - 2) * 0.03);
      c.scale.y = 0.7;
      this.group.add(c);
    }
    // logs on the grate, two along and one across, charred black at the heart
    const bark = new THREE.MeshStandardMaterial({ color: '#4a2e1a', roughness: 1 });
    const char = new THREE.MeshStandardMaterial({ color: '#1a120c', emissive: '#c84a10', emissiveIntensity: 0.5, roughness: 1 });
    [[-0.08, 0.14, 0.25, 0.3 * scale], [0.1, 0.15, -0.35, 0.3 * scale], [0.0, 0.23, 1.3, 0.26 * scale]].forEach(([x, y, r, len], i) => {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, len, 9), i === 1 ? char : bark);
      log.position.set(x * scale, y, 0);
      log.rotation.set(0, r, Math.PI / 2 + 0.08);
      log.castShadow = true;
      this.group.add(log);
      // the cut end
      const end = new THREE.Mesh(new THREE.CircleGeometry(0.046, 9), new THREE.MeshStandardMaterial({ color: '#c9a070', roughness: 1 }));
      end.position.set(x * scale, y, 0);
      end.rotation.y = r + Math.PI / 2;
      end.translateZ(len / 2 + 0.001);
      this.group.add(end);
    });
    // the most orange light in the house: the fire is the warmest thing in any room it is in
    this.spot = new THREE.SpotLight('#ff8c30', strength, 8, 1.25, 0.5, 2);
    this.spot.position.set(0, 0.55, 0.24);
    this.spot.target.position.set(0, 1.6, 4.5);
    this.group.add(this.spot, this.spot.target);
    if (shadowMap > 0) {
      this.spot.castShadow = true;
      this.spot.shadow.mapSize.set(shadowMap, shadowMap);
      this.spot.shadow.bias = -0.0025;
      this.spot.shadow.normalBias = 0.035;
      this.spot.shadow.camera.near = 0.15;
      this.spot.shadow.camera.far = 8;
      this.spot.shadow.needsUpdate = true;
    }

    const n = 36;
    this.emberPos = new Float32Array(n * 3);
    this.emberLife = new Float32Array(n);
    for (let i = 0; i < n; i++) this.resetEmber(i, Math.random());
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.emberPos, 3));
    this.embers = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#ffb060', size: 0.012, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.embers.raycast = () => {};
    this.group.add(this.embers);
  }

  private resetEmber(i: number, life = 0): void {
    this.emberPos[i * 3] = (Math.random() - 0.5) * 0.3;
    this.emberPos[i * 3 + 1] = 0.2 + life * 0.7;
    this.emberPos[i * 3 + 2] = (Math.random() - 0.5) * 0.2;
    this.emberLife[i] = life;
  }

  /**
   * Whether the fire is near enough for its shadows to be seen, and which frame this is: a near
   * fire redraws its shadow map every third frame (the flicker is slow enough for that), a far fire
   * keeps the map it last drew. Drawing the map is where a shadow light's cost is.
   */
  near(distance: number, frame = 0): void {
    if (!this.spot.castShadow) return;
    this.spot.shadow.autoUpdate = false;
    if (distance < 8 && frame % 3 === 0) this.spot.shadow.needsUpdate = true;
  }

  update(dt: number, time: number): void {
    this.materials.forEach((m) => (m.uniforms.uTime.value = time));
    const t = time + this.seed;
    const flicker = 0.85 + Math.sin(t * 9.1) * 0.06 + Math.sin(t * 23.7) * 0.05 + Math.sin(t * 3.3) * 0.04;
    this.spot.intensity = this.strength * (flicker + Math.sin(t * 17.3) * 0.03);
    // the flames lean and the light with them: a small wander of both lights, so the firelight moves on the wood
    const wx = Math.sin(t * 2.7) * 0.05 + Math.sin(t * 7.1) * 0.025;
    const wy = Math.sin(t * 4.3 + 1) * 0.03 + Math.sin(t * 11.7) * 0.015;
    const wz = Math.sin(t * 3.1 + 2) * 0.03;
    this.spot.position.set(wx, 0.55 + wy, 0.24 + wz);
    this.spot.target.position.set(wx * 3, 1.6 + wy * 2, 4.5);
    this.coals.emissiveIntensity = 1.3 + Math.sin(time * 2.1) * 0.25 + Math.sin(time * 7.3) * 0.15;
    for (let i = 0; i < this.emberLife.length; i++) {
      this.emberLife[i] += dt * (0.35 + (i % 5) * 0.08);
      if (this.emberLife[i] > 1) this.resetEmber(i);
      this.emberPos[i * 3 + 1] += dt * 0.35;
      this.emberPos[i * 3] += Math.sin(time * 3 + i) * dt * 0.05;
    }
    this.embers.geometry.getAttribute('position').needsUpdate = true;
  }
}
