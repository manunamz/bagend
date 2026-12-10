import * as THREE from 'three';

// The fire in the grate: a few crossed cards with a flame shader that licks upward, embers rising
// over it, and a light that flickers with it.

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

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.1 + 3.7; a *= 0.5; }
  return v;
}

void main() {
  vec2 uv = vUv;
  // the flame rises: sample noise scrolling down so the pattern moves up
  float n = fbm(vec2(uv.x * 3.0 + uSeed, uv.y * 4.0 - uTime * 2.2));
  float n2 = fbm(vec2(uv.x * 7.0 - uSeed, uv.y * 9.0 - uTime * 3.5));
  // a tongue shape: wide at the base, thin at the tip, edges eaten by noise
  float cx = abs(uv.x - 0.5) * 2.0;
  float shape = 1.0 - smoothstep(0.0, 1.0, cx / max(0.05, 1.0 - uv.y * 0.9 + (n - 0.5) * 0.6));
  float body = shape * (1.0 - uv.y) * (0.6 + n2 * 0.9);
  body = smoothstep(0.08, 0.5, body);
  vec3 col = mix(vec3(1.0, 0.25, 0.02), vec3(1.0, 0.75, 0.2), smoothstep(0.1, 0.8, body));
  col = mix(col, vec3(1.0, 0.95, 0.75), smoothstep(0.7, 1.0, body) * (1.0 - uv.y));
  gl_FragColor = vec4(col * body * 1.6, body);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export class Fire {
  readonly group = new THREE.Group();
  readonly light: THREE.PointLight;
  private materials: THREE.ShaderMaterial[] = [];
  private embers: THREE.Points;
  private emberPos: Float32Array;
  private emberLife: Float32Array;

  constructor(width = 0.5, height = 0.45) {
    for (let i = 0; i < 3; i++) {
      const m = new THREE.ShaderMaterial({
        vertexShader: vert, fragmentShader: frag,
        uniforms: { uTime: { value: 0 }, uSeed: { value: i * 3.3 } },
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      this.materials.push(m);
      const card = new THREE.Mesh(new THREE.PlaneGeometry(width, height), m);
      card.position.y = height / 2;
      card.rotation.y = (i / 3) * Math.PI;
      this.group.add(card);
    }
    // logs
    const bark = new THREE.MeshStandardMaterial({ color: '#3a2214', roughness: 1 });
    const glow = new THREE.MeshStandardMaterial({ color: '#2a1a10', emissive: '#ff5a1a', emissiveIntensity: 0.9, roughness: 1 });
    [[-0.12, 0.04, 0.3], [0.1, 0.05, -0.4], [0, 0.11, 1.2]].forEach(([x, y, r]) => {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.42, 8), bark);
      log.position.set(x, y, 0);
      log.rotation.set(0, r, Math.PI / 2 + 0.1);
      this.group.add(log);
      const ember = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), glow);
      ember.position.set(x * 0.5, y, 0.05);
      this.group.add(ember);
    });
    this.light = new THREE.PointLight('#ff9a3c', 11, 9, 2);
    this.light.position.set(0, 0.35, 0.25);
    this.group.add(this.light);

    const n = 40;
    this.emberPos = new Float32Array(n * 3);
    this.emberLife = new Float32Array(n);
    for (let i = 0; i < n; i++) this.resetEmber(i, Math.random());
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.emberPos, 3));
    this.embers = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#ffb060', size: 0.02, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.embers.raycast = () => {};
    this.group.add(this.embers);
  }

  private resetEmber(i: number, life = 0): void {
    this.emberPos[i * 3] = (Math.random() - 0.5) * 0.3;
    this.emberPos[i * 3 + 1] = 0.1 + life * 0.6;
    this.emberPos[i * 3 + 2] = (Math.random() - 0.5) * 0.2;
    this.emberLife[i] = life;
  }

  update(dt: number, time: number): void {
    this.materials.forEach((m) => (m.uniforms.uTime.value = time));
    const flicker = 0.85 + Math.sin(time * 9.1) * 0.06 + Math.sin(time * 23.7) * 0.05 + Math.sin(time * 3.3) * 0.04;
    this.light.intensity = 11 * flicker;
    for (let i = 0; i < this.emberLife.length; i++) {
      this.emberLife[i] += dt * (0.35 + (i % 5) * 0.08);
      if (this.emberLife[i] > 1) this.resetEmber(i);
      this.emberPos[i * 3 + 1] += dt * 0.35;
      this.emberPos[i * 3] += Math.sin(time * 3 + i) * dt * 0.05;
    }
    (this.embers.material as THREE.PointsMaterial).opacity = 0.9;
    this.embers.geometry.getAttribute('position').needsUpdate = true;
  }
}
