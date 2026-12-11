// Checks that every room of the hole can be walked to, and how tight the way is: a flood fill over
// a 10 cm grid from the spawn, with the player's radius and then a more generous one.
//   node scripts/walk.mjs
import { chromium } from '@playwright/test';
const browser = await chromium.launch({ headless: false, channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:5520/');
await page.waitForFunction(() => !!window.bagEnd);
await page.waitForTimeout(3000);
await page.click('#go');
await page.waitForTimeout(2000);
const report = await page.evaluate(() => {
  const w = window.bagEnd.world;
  const rooms = {
    entrance: [-2.6, 2.6, -4.8, -0.4], parlour: [-9.2, -2.6, -4.8, -0.4], kitchen: [-14.6, -9.2, -4.8, -0.4], dining: [-20, -14.6, -4.8, -0.4],
    study: [-25, -20, -4.8, -0.4], bedroom: [-30.4, -25, -4.8, -0.4], easthall: [-9.2, -2.6, -6.8, -4.8], atrium: [-17, -9.2, -9.4, -4.8],
    pantry: [-15, -11, -13, -9.4], winecellar: [-15.6, -13, -16.6, -13], coldcellar: [-13, -10.4, -16.6, -13], oakhall: [-0.9, 0.9, -11.2, -4.8],
    smoking: [-8, -0.9, -13.2, -8.6], westhall: [-31, -17, -7, -4.8],
    spare: [0.9, 4.9, -10, -6], guest: [-25.6, -21.6, -10.6, -7], back: [-21.2, -17.4, -10, -7], storage: [-19, -15, -13, -10],
  };
  const clear = (x, z) => {
    // the distance to the nearest collider, and whether the room clamp leaves the point alone
    const p = { x, y: 0, z, copy() { return this; } };
    const q = new window.bagEnd.camera.position.constructor(x, 0, z);
    w.clamp(q);
    if (Math.abs(q.x - x) > 1e-6 || Math.abs(q.z - z) > 1e-6) return -1;
    let d = 9;
    for (const c of w.colliders) {
      if (c.kind === 'box') {
        const nx = Math.max(c.minX, Math.min(c.maxX, x)), nz = Math.max(c.minZ, Math.min(c.maxZ, z));
        const dd = Math.hypot(x - nx, z - nz);
        d = Math.min(d, (dd < 1e-6) ? 0 : dd);
      } else d = Math.min(d, Math.max(0, Math.hypot(x - c.x, z - c.z) - c.r));
    }
    return d;
  };
  const step = 0.1, x0 = -31, x1 = 5, z0 = -17, z1 = 0;
  const W = Math.round((x1 - x0) / step) + 1, H = Math.round((z1 - z0) / step) + 1;
  const clr = new Float32Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) clr[j * W + i] = clear(x0 + i * step, z0 + j * step);
  const flood = (radius) => {
    const seen = new Uint8Array(W * H);
    const si = Math.round((0 - x0) / step), sj = Math.round((-1.3 - z0) / step);
    const stack = [sj * W + si];
    seen[sj * W + si] = 1;
    while (stack.length) {
      const k = stack.pop();
      const i = k % W, j = (k - i) / W;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ni = i + di, nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= W || nj >= H) continue;
        const nk = nj * W + ni;
        if (seen[nk] || clr[nk] < radius) continue;
        seen[nk] = 1;
        stack.push(nk);
      }
    }
    return seen;
  };
  // the widest player that gets from one room to the next, per doorway
  const pairs = [['entrance', 'parlour'], ['parlour', 'kitchen'], ['atrium', 'dining'], ['westhall', 'study'], ['westhall', 'bedroom'], ['parlour', 'easthall'],
    ['easthall', 'atrium'], ['kitchen', 'atrium'], ['atrium', 'pantry'], ['pantry', 'winecellar'], ['pantry', 'coldcellar'], ['entrance', 'oakhall'],
    ['oakhall', 'smoking'], ['atrium', 'westhall'], ['oakhall', 'spare'], ['westhall', 'guest'], ['westhall', 'back'], ['pantry', 'storage']];
  const cellsOf = (name) => {
    const [rx0, rx1, rz0, rz1] = rooms[name];
    const list = [];
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const x = x0 + i * step, z = z0 + j * step;
      if (x >= rx0 && x <= rx1 && z >= rz0 && z <= rz1) list.push(j * W + i);
    }
    return list;
  };
  const connects = (a, b, radius) => {
    const seen = new Uint8Array(W * H);
    const stack = cellsOf(a).filter((k) => clr[k] >= radius);
    stack.forEach((k) => { seen[k] = 1; });
    const target = new Set(cellsOf(b));
    while (stack.length) {
      const k = stack.pop();
      if (target.has(k)) return true;
      const i = k % W, j = (k - i) / W;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ni = i + di, nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= W || nj >= H) continue;
        const nk = nj * W + ni;
        if (seen[nk] || clr[nk] < radius) continue;
        seen[nk] = 1;
        stack.push(nk);
      }
    }
    return false;
  };
  const doors = {};
  for (const [a, b] of pairs) {
    let best = 0;
    for (let r = 0.3; r <= 0.7; r += 0.02) { if (connects(a, b, r)) best = r; else break; }
    doors[a + '>' + b] = Math.round(best * 100) / 100;
  }
  const out = { doors };
  for (const radius of [0.32, 0.45]) {
    const seen = flood(radius);
    out[radius] = {};
    for (const [name, [rx0, rx1, rz0, rz1]] of Object.entries(rooms)) {
      let cells = 0, reached = 0;
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const x = x0 + i * step, z = z0 + j * step;
        if (x < rx0 || x > rx1 || z < rz0 || z > rz1) continue;
        cells++;
        if (seen[j * W + i]) reached++;
      }
      out[radius][name] = Math.round((100 * reached) / cells);
    }
  }
  return out;
});
console.log('widest player radius that passes each doorway (0.32 is the player; 0.45 is comfortable):');
console.log('  ' + Object.entries(report.doors).map(([k, v]) => `${k} ${v}`).join(', '));
for (const [r, rooms] of Object.entries(report)) {
  if (r === 'doors') continue;
  console.log(`radius ${r}: percent of each room's floor reachable from the front door`);
  console.log('  ' + Object.entries(rooms).map(([k, v]) => `${k} ${v}`).join(', '));
}
await browser.close();
