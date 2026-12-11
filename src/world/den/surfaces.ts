import * as THREE from 'three';

import { canvasTexture, normalFrom, wood } from '../textures';

// The surfaces of the hole's shell, painted on canvases at load: the warm limewash of the vaults,
// the boards between the ribs of the halls, and the floors: wide worn boards, flagstones, parquet
// in relief, and the rough flags of the cellars. Each carries a relief map made from itself, and
// every one takes the shade baked into the shell's vertices once the rooms are furnished.

const cache = new Map<string, THREE.MeshStandardMaterial>();
const make = (key: string, build: () => THREE.MeshStandardMaterial): THREE.MeshStandardMaterial => {
  let m = cache.get(key);
  if (!m) {
    m = build();
    cache.set(key, m);
  }
  return m;
};

const relief = (tex: THREE.CanvasTexture, strength: number, roughness: number, scale: number, extra: Partial<THREE.MeshStandardMaterialParameters> = {}): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ map: tex, normalMap: normalFrom(tex, strength, false), normalScale: new THREE.Vector2(scale, scale), roughness, metalness: 0, ...extra });

/** A small deterministic random of its own, so one texture's drawing does not shift the next's. */
const seeded = (seed: number): (() => number) => {
  let s = seed;
  return () => {
    s = (s * 16807 + 11) % 2147483647;
    return (s & 0x7fffffff) / 2147483647;
  };
};

const speckle = (ctx: CanvasRenderingContext2D, w: number, h: number, n: number, alpha: number, r: () => number, size = 1): void => {
  for (let i = 0; i < n; i++) {
    const v = Math.floor(r() * 255);
    ctx.fillStyle = `rgba(${v},${v},${v},${alpha})`;
    ctx.fillRect(r() * w, r() * h, size, size);
  }
};

/** Warm limewash for the vaults and walls: cream going to ochre in soft drifts, with the faint sweep of a trowel. */
export const limewash = (base = '#ead8b8'): THREE.CanvasTexture =>
  canvasTexture(512, 512, (ctx, w, h) => {
    const r = seeded(101);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    const wrapped = (x: number, y: number, rad: number, fill: string | CanvasGradient) => {
      ctx.fillStyle = fill;
      for (const [ox, oy] of [[0, 0], [-w, 0], [w, 0], [0, -h], [0, h]]) ctx.fillRect(x - rad + ox, y - rad + oy, rad * 2, rad * 2);
    };
    // broad warm drifts, a forearm across, and paler ones between
    for (let i = 0; i < 26; i++) {
      const x = r() * w, y = r() * h, rad = 70 + r() * 150;
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, r() < 0.55 ? 'rgba(170,120,60,0.07)' : 'rgba(255,250,235,0.07)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      wrapped(x, y, rad, g);
    }
    // a faint ochre bloom low in the tile, as damp walls get
    for (let i = 0; i < 8; i++) {
      const x = r() * w, y = r() * h, rad = 120 + r() * 120;
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, 'rgba(190,140,70,0.045)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      wrapped(x, y, rad, g);
    }
    ctx.lineCap = 'round';
    for (let i = 0; i < 60; i++) {
      const x = r() * w, y = r() * h, rad = 30 + r() * 80, a0 = r() * Math.PI * 2;
      ctx.strokeStyle = r() < 0.5 ? 'rgba(255,255,250,0.04)' : 'rgba(110,80,40,0.035)';
      ctx.lineWidth = 3 + r() * 6;
      ctx.beginPath();
      ctx.arc(x, y, rad, a0, a0 + 0.5 + r() * 0.9);
      ctx.stroke();
    }
    speckle(ctx, w, h, 7000, 0.03, r);
  }, 2);

/** Wide oak floorboards, worn pale down the middle of the room, with dark gaps, staggered ends and a peg at each end. Boards run along x. */
export const floorBoards = (): THREE.CanvasTexture =>
  canvasTexture(512, 512, (ctx, w, h) => {
    const r = seeded(211);
    ctx.fillStyle = '#2a190c';
    ctx.fillRect(0, 0, w, h);
    const rows = 9, bh = h / rows;
    const tones = ['#9a6b3c', '#8f6236', '#a4733f', '#86592f', '#9d6e3a', '#7f5530'];
    for (let row = 0; row < rows; row++) {
      // a board row is one or two boards, their ends staggered row to row
      const cut = r() < 0.7 ? Math.floor(w * (0.15 + r() * 0.7)) : -1;
      const pieces: [number, number][] = cut > 0 ? [[0, cut], [cut, w]] : [[0, w]];
      for (const [x0, x1] of pieces) {
        const y0 = row * bh;
        ctx.fillStyle = tones[Math.floor(r() * tones.length)];
        ctx.fillRect(x0 + 2, y0 + 2, x1 - x0 - 4, bh - 4);
        // grain, long and wavering, denser toward the edges of the board
        ctx.globalAlpha = 1;
        for (let g = 0; g < 9; g++) {
          const yy = y0 + 3 + r() * (bh - 6);
          ctx.strokeStyle = r() < 0.5 ? 'rgba(60,35,15,0.35)' : 'rgba(40,22,8,0.25)';
          ctx.lineWidth = 0.6 + r() * 1.2;
          ctx.beginPath();
          ctx.moveTo(x0, yy);
          for (let x = x0; x <= x1; x += 24) ctx.lineTo(x, yy + Math.sin(x * 0.03 + g) * 1.6 + (r() - 0.5) * 1.5);
          ctx.stroke();
        }
        if (r() < 0.45) {
          const kx = x0 + (x1 - x0) * (0.2 + r() * 0.6), ky = y0 + bh * (0.3 + r() * 0.4);
          const g = ctx.createRadialGradient(kx, ky, 1, kx, ky, 7);
          g.addColorStop(0, '#3a2110');
          g.addColorStop(0.6, 'rgba(70,40,18,0.6)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.ellipse(kx, ky, 8, 5, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        // worn pale along the middle of the board, darker and a little rounded at the edges
        const wear = ctx.createLinearGradient(0, y0, 0, y0 + bh);
        wear.addColorStop(0, 'rgba(30,15,5,0.3)');
        wear.addColorStop(0.2, 'rgba(255,230,190,0.07)');
        wear.addColorStop(0.5, 'rgba(255,235,200,0.14)');
        wear.addColorStop(0.8, 'rgba(255,230,190,0.07)');
        wear.addColorStop(1, 'rgba(30,15,5,0.3)');
        ctx.fillStyle = wear;
        ctx.fillRect(x0 + 2, y0 + 2, x1 - x0 - 4, bh - 4);
        // the ends: a darker end grain and two pegs
        ctx.fillStyle = 'rgba(30,15,5,0.35)';
        ctx.fillRect(x0 + 2, y0 + 2, 3, bh - 4);
        ctx.fillRect(x1 - 5, y0 + 2, 3, bh - 4);
        for (const px of [x0 + 11, x1 - 11]) {
          ctx.fillStyle = '#3a2410';
          ctx.beginPath();
          ctx.arc(px, y0 + bh / 2, 2.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,220,170,0.25)';
          ctx.beginPath();
          ctx.arc(px - 0.8, y0 + bh / 2 - 0.8, 1.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    // the traffic of years, paler through the middle of the tile
    const traffic = ctx.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, w * 0.7);
    traffic.addColorStop(0, 'rgba(255,240,210,0.08)');
    traffic.addColorStop(1, 'rgba(20,10,0,0.08)');
    ctx.fillStyle = traffic;
    ctx.fillRect(0, 0, w, h);
    speckle(ctx, w, h, 6000, 0.05, r);
  }, 1);

/** Flagstones: big irregular slabs, worn smooth in the middle, in dark joints. `tint` warms or cools the stone. */
export const flagstones = (tint: [number, number, number] = [8, 0, -10], joint = '#2e261e', seed = 307): THREE.CanvasTexture =>
  canvasTexture(512, 512, (ctx, w, h) => {
    const r = seeded(seed);
    ctx.fillStyle = joint;
    ctx.fillRect(0, 0, w, h);
    const n = 5, cell = w / n;
    // a few stones take two cells, so the floor is not a grid
    const taken: boolean[] = new Array(n * n).fill(false);
    const stones: { x0: number; y0: number; x1: number; y1: number }[] = [];
    for (let row = 0; row < n; row++) for (let col = 0; col < n; col++) {
      if (taken[row * n + col]) continue;
      let cols = 1, rows = 1;
      if (col < n - 1 && !taken[row * n + col + 1] && r() < 0.22) { cols = 2; taken[row * n + col + 1] = true; }
      else if (row < n - 1 && !taken[(row + 1) * n + col] && r() < 0.18) { rows = 2; taken[(row + 1) * n + col] = true; }
      taken[row * n + col] = true;
      stones.push({ x0: col * cell, y0: row * cell, x1: (col + cols) * cell, y1: (row + rows) * cell });
    }
    for (const s of stones) {
      const g = 128 + r() * 50;
      const pts: [number, number][] = [];
      const m = 6 + r() * 4;
      const corners: [number, number][] = [[s.x0 + m, s.y0 + m], [s.x1 - m, s.y0 + m], [s.x1 - m, s.y1 - m], [s.x0 + m, s.y1 - m]];
      // each side wanders a little between its corners, and the corners are knocked off
      for (let k = 0; k < 4; k++) {
        const [ax, ay] = corners[k], [bx, by] = corners[(k + 1) % 4];
        const nx = -(by - ay), ny = bx - ax;
        const len = Math.hypot(nx, ny) || 1;
        pts.push([ax + (bx - ax) * 0.08 + (r() - 0.5) * 3, ay + (by - ay) * 0.08 + (r() - 0.5) * 3]);
        for (let t = 0.3; t < 0.9; t += 0.3) {
          const bump = (r() - 0.5) * 9;
          pts.push([ax + (bx - ax) * t + (nx / len) * bump, ay + (by - ay) * t + (ny / len) * bump]);
        }
      }
      const cx = (s.x0 + s.x1) / 2, cy = (s.y0 + s.y1) / 2;
      const draw = (ox: number, oy: number) => {
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i ? ctx.lineTo(x + ox, y + oy) : ctx.moveTo(x + ox, y + oy)));
        ctx.closePath();
      };
      ctx.fillStyle = `rgb(${Math.round(g + tint[0])},${Math.round(g + tint[1])},${Math.round(g + tint[2])})`;
      draw(0, 0);
      ctx.fill();
      // a worn, paler middle and a darker rim, so the stone is a shallow dome
      const dome = ctx.createRadialGradient(cx, cy, 4, cx, cy, Math.max(s.x1 - s.x0, s.y1 - s.y0) * 0.6);
      dome.addColorStop(0, 'rgba(255,245,225,0.16)');
      dome.addColorStop(0.7, 'rgba(0,0,0,0)');
      dome.addColorStop(1, 'rgba(20,15,10,0.28)');
      ctx.fillStyle = dome;
      draw(0, 0);
      ctx.fill();
      // veins and chips
      ctx.save();
      draw(0, 0);
      ctx.clip();
      for (let v = 0; v < 5; v++) {
        ctx.strokeStyle = `rgba(${r() < 0.5 ? '60,50,40' : '200,190,170'},${0.08 + r() * 0.12})`;
        ctx.lineWidth = 0.8 + r() * 1.5;
        ctx.beginPath();
        let x = s.x0 + r() * (s.x1 - s.x0), y = s.y0 + r() * (s.y1 - s.y0);
        ctx.moveTo(x, y);
        for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 40; y += (r() - 0.5) * 40; ctx.lineTo(x, y); }
        ctx.stroke();
      }
      for (let c = 0; c < 14; c++) {
        const k = 90 + r() * 110;
        ctx.fillStyle = `rgba(${k},${k - 4},${k - 12},0.35)`;
        ctx.beginPath();
        ctx.ellipse(s.x0 + r() * (s.x1 - s.x0), s.y0 + r() * (s.y1 - s.y0), 2 + r() * 5, 1.5 + r() * 3, r() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    speckle(ctx, w, h, 9000, 0.07, r, 1);
  }, 1);

/** Basket-weave parquet, each block bevelled so the relief map lifts it from its neighbours. */
export const parquetRelief = (): THREE.CanvasTexture =>
  canvasTexture(512, 512, (ctx, w, h) => {
    const r = seeded(409);
    ctx.fillStyle = '#4a2e18';
    ctx.fillRect(0, 0, w, h);
    const bw = 64, bh = 21;
    const tones = ['#9b683a', '#8f5f33', '#a3703e', '#8a5a2f', '#a7773f', '#95643a'];
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(Math.PI / 4);
    const block = (x: number, y: number, across: boolean) => {
      ctx.fillStyle = tones[Math.floor(r() * tones.length)];
      ctx.fillRect(x + 1.5, y + 1.5, bw - 3, bh - 3);
      // grain along the block
      ctx.fillStyle = 'rgba(40,20,5,0.12)';
      for (let g = 0; g < 4; g++) ctx.fillRect(x + 4, y + 3 + g * 5 + r() * 2, bw - 8, 1);
      // a lit edge on two sides and a shaded one on the others: the bevel the relief reads
      ctx.fillStyle = 'rgba(255,235,200,0.28)';
      ctx.fillRect(x + 1.5, y + 1.5, bw - 3, 2);
      ctx.fillRect(x + 1.5, y + 1.5, 2, bh - 3);
      ctx.fillStyle = 'rgba(20,10,0,0.35)';
      ctx.fillRect(x + 1.5, y + bh - 3.5, bw - 3, 2);
      ctx.fillRect(x + bw - 3.5, y + 1.5, 2, bh - 3);
      if (across && r() < 0.3) {
        ctx.fillStyle = 'rgba(255,240,210,0.05)';
        ctx.fillRect(x + 1.5, y + 1.5, bw - 3, bh - 3);
      }
    };
    for (let row = -14; row < 14; row++) {
      for (let col = -10; col < 10; col++) {
        const x = col * bw, y = row * bh * 2 + (col % 2 ? 0 : bh);
        block(x, y, false);
        ctx.save();
        ctx.translate(x + bw / 2, y + bh * 1.5);
        ctx.rotate(Math.PI / 2);
        block(-bw / 2, -bh / 2, true);
        ctx.restore();
      }
    }
    ctx.restore();
    const traffic = ctx.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, w * 0.7);
    traffic.addColorStop(0, 'rgba(255,240,210,0.06)');
    traffic.addColorStop(1, 'rgba(20,10,0,0.06)');
    ctx.fillStyle = traffic;
    ctx.fillRect(0, 0, w, h);
    speckle(ctx, w, h, 5000, 0.04, r);
  }, 1);

/** Worn dark oak for thresholds and the beams a visitor's head meets. */
export const wornOak = (): THREE.CanvasTexture =>
  canvasTexture(256, 256, (ctx, w, h) => {
    const r = seeded(503);
    ctx.fillStyle = '#4e3119';
    ctx.fillRect(0, 0, w, h);
    for (let g = 0; g < 40; g++) {
      ctx.strokeStyle = r() < 0.5 ? 'rgba(25,12,4,0.35)' : 'rgba(140,95,50,0.2)';
      ctx.lineWidth = 0.6 + r() * 1.6;
      ctx.beginPath();
      const y = r() * h;
      ctx.moveTo(0, y);
      for (let x = 0; x <= w; x += 16) ctx.lineTo(x, y + Math.sin(x * 0.05 + g) * 1.5);
      ctx.stroke();
    }
    const wear = ctx.createLinearGradient(0, 0, 0, h);
    wear.addColorStop(0, 'rgba(0,0,0,0.2)');
    wear.addColorStop(0.5, 'rgba(255,220,170,0.12)');
    wear.addColorStop(1, 'rgba(0,0,0,0.2)');
    ctx.fillStyle = wear;
    ctx.fillRect(0, 0, w, h);
    speckle(ctx, w, h, 2500, 0.06, r);
  }, 1);

/** The materials of the shell, made once and shared so the merge collapses them. */
export const S = {
  /** the limewash of the vaults, one tile to two metres */
  vaultPlaster: () => make('vaultPlaster', () => relief(limewash(), 0.7, 1, 0.3)),
  /** the same limewash for the walls, repeated finer */
  wallPlaster: () => make('wallPlaster', () => {
    const m = relief(limewash(), 0.7, 1, 0.3, { side: THREE.DoubleSide });
    m.map!.repeat.set(1.2, 1.2);
    m.normalMap!.repeat.set(1.2, 1.2);
    return m;
  }),
  /** the boards between the ribs of the halls, dark and close-set; the planks run along v */
  hallBoards: () => make('hallBoards', () => relief(wood('#5e3b1d', '#2e1a0a', 6, 1), 2, 0.85, 0.6)),
  /** the oak planks that line the door tunnels; the planks run along v, through the wall */
  lining: () => make('lining', () => relief(wood('#7a4b24', '#3d2210', 7, 1), 1.8, 0.8, 0.55)),
  threshold: () => make('threshold', () => relief(wornOak(), 1.6, 0.9, 0.5)),
  boards: () => make('boards', () => relief(floorBoards(), 2.6, 0.72, 0.9)),
  flags: () => make('flags', () => relief(flagstones(), 2.8, 0.9, 1.0)),
  /** the cellars' flags: cooler, bluer stone in wider joints */
  cellarFlags: () => make('cellarFlags', () => relief(flagstones([-6, -4, 2], '#241f1a', 311), 3, 1, 1.0)),
  parquet: () => make('parquet', () => relief(parquetRelief(), 2.4, 0.5, 0.8)),
};

/** A copy of a shared material with its own repeat, for a floor sized to its room. */
export const sized = (m: THREE.MeshStandardMaterial, x: number, y: number): THREE.MeshStandardMaterial => {
  const c = m.clone();
  if (m.map) { c.map = m.map.clone(); c.map.repeat.set(x, y); c.map.needsUpdate = true; }
  if (m.normalMap) { c.normalMap = m.normalMap.clone(); c.normalMap.repeat.set(x, y); c.normalMap.needsUpdate = true; }
  return c;
};
