import * as THREE from 'three';

// Every texture is painted on a canvas when the page loads: wood, plaster, brick, parchment and
// the maps. Nothing is downloaded, and nothing is anyone else's.

type Paint = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

let seed = 7;
/** A small deterministic random, so the textures come out the same every load. */
export const rnd = (): number => {
  seed = (seed * 16807 + 11) % 2147483647;
  return (seed & 0x7fffffff) / 2147483647;
};

export const canvasTexture = (w: number, h: number, paint: Paint, repeat = 1, srgb = true): THREE.CanvasTexture => {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  paint(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 4;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
};

/** Speckles a surface with fine noise. */
const grain = (ctx: CanvasRenderingContext2D, w: number, h: number, n: number, alpha: number, size = 1): void => {
  for (let i = 0; i < n; i++) {
    const v = Math.floor(rnd() * 255);
    ctx.fillStyle = `rgba(${v},${v},${v},${alpha})`;
    ctx.fillRect(rnd() * w, rnd() * h, size, size);
  }
};

/** Wooden planks running along y, with grain and the odd knot. */
export const wood = (base = '#8a5a2e', dark = '#5e3a1a', planks = 6, repeat = 2): THREE.CanvasTexture =>
  canvasTexture(512, 512, (ctx, w, h) => {
    const pw = w / planks;
    for (let i = 0; i < planks; i++) {
      const shade = 0.85 + rnd() * 0.3;
      ctx.fillStyle = base;
      ctx.fillRect(i * pw, 0, pw, h);
      ctx.fillStyle = `rgba(0,0,0,${0.35 - shade * 0.25})`;
      ctx.fillRect(i * pw, 0, pw, h);
      // grain lines, wavering down the plank
      for (let g = 0; g < 14; g++) {
        const x0 = i * pw + rnd() * pw;
        ctx.strokeStyle = dark;
        ctx.globalAlpha = 0.12 + rnd() * 0.2;
        ctx.lineWidth = 0.6 + rnd() * 1.4;
        ctx.beginPath();
        ctx.moveTo(x0, 0);
        for (let y = 0; y <= h; y += 32) ctx.lineTo(x0 + Math.sin(y * 0.02 + g) * 3 + (rnd() - 0.5) * 2, y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      if (rnd() < 0.5) {
        const kx = i * pw + pw * (0.3 + rnd() * 0.4), ky = rnd() * h;
        const grd = ctx.createRadialGradient(kx, ky, 1, kx, ky, 9);
        grd.addColorStop(0, dark);
        grd.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grd;
        ctx.beginPath();
        ctx.ellipse(kx, ky, 7, 11, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // the gap between planks
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(i * pw, 0, 2, h);
    }
    grain(ctx, w, h, 3000, 0.05);
  }, repeat);

/** Warm plaster with a little tooth to it. */
export const plaster = (base = '#e3d2ad'): THREE.CanvasTexture =>
  canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    grain(ctx, w, h, 6000, 0.06, 2);
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = `rgba(120,90,50,${0.03 + rnd() * 0.04})`;
      ctx.beginPath();
      ctx.ellipse(rnd() * w, rnd() * h, 10 + rnd() * 30, 6 + rnd() * 20, rnd() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 2);

/** Old red brick in running bond. */
export const brick = (repeat = 2, mortar = '#b7a98f', tones = ['#8d4a33', '#9c553a', '#7a3f2c', '#a2604a']): THREE.CanvasTexture =>
  canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = mortar;
    ctx.fillRect(0, 0, w, h);
    const bh = 32, bw = 64;
    for (let row = 0; row < h / bh; row++) {
      const off = row % 2 ? bw / 2 : 0;
      for (let col = -1; col < w / bw + 1; col++) {
        ctx.fillStyle = tones[Math.floor(rnd() * tones.length)];
        ctx.fillRect(col * bw + off + 2, row * bh + 2, bw - 4, bh - 4);
      }
    }
    grain(ctx, w, h, 3000, 0.08);
  }, repeat);

/** Field stone, warm grey, in small rounded lumps: the well, the bed edging, the odd rock. */
export const stone = (repeat = 2): THREE.CanvasTexture =>
  canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#6f6657';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const g = 125 + rnd() * 55;
      ctx.fillStyle = `rgb(${g + 8},${g},${g - 14})`;
      ctx.beginPath();
      ctx.ellipse(rnd() * w, rnd() * h, 7 + rnd() * 10, 5 + rnd() * 7, rnd() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    // lichen, in pale yellow-green patches
    for (let i = 0; i < 24; i++) {
      ctx.fillStyle = `rgba(190,185,110,${0.12 + rnd() * 0.18})`;
      ctx.beginPath();
      ctx.ellipse(rnd() * w, rnd() * h, 6 + rnd() * 10, 5 + rnd() * 8, rnd() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    grain(ctx, w, h, 3000, 0.1);
  }, repeat);

/** The face of one stone in a dry-stone wall: warm grey grit, a little lichen, no shapes of its own. */
export const stoneGrit = (): THREE.CanvasTexture =>
  canvasTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#b4aa9a';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 30; i++) {
      const g = 130 + rnd() * 40;
      ctx.fillStyle = `rgba(${g + 6},${g},${g - 12},${0.3 + rnd() * 0.3})`;
      ctx.beginPath();
      ctx.ellipse(rnd() * w, rnd() * h, 8 + rnd() * 20, 6 + rnd() * 14, rnd() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = `rgba(200,195,120,${0.1 + rnd() * 0.15})`;
      ctx.beginPath();
      ctx.ellipse(rnd() * w, rnd() * h, 5 + rnd() * 8, 4 + rnd() * 6, rnd() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    grain(ctx, w, h, 2500, 0.12);
  }, 1);

/** Parchment: cream, foxed at the edges, with a few lines of ink if asked. */
export const parchment = (lines = 0, title = ''): THREE.CanvasTexture =>
  canvasTexture(256, 320, (ctx, w, h) => {
    ctx.fillStyle = '#e9dcbb';
    ctx.fillRect(0, 0, w, h);
    const edge = ctx.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, w * 0.8);
    edge.addColorStop(0, 'rgba(120,80,30,0)');
    edge.addColorStop(1, 'rgba(120,80,30,0.35)');
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, w, h);
    grain(ctx, w, h, 1500, 0.05, 2);
    ctx.strokeStyle = '#3a2a1a';
    ctx.lineWidth = 1.5;
    if (title) {
      ctx.fillStyle = '#3a2a1a';
      ctx.font = 'italic 18px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(title, w / 2, 40);
    }
    for (let i = 0; i < lines; i++) {
      const y = 70 + i * 16;
      ctx.beginPath();
      let x = 28 + rnd() * 10;
      ctx.moveTo(x, y);
      const end = w - 28 - rnd() * 40;
      while (x < end) {
        x += 4 + rnd() * 6;
        ctx.lineTo(x, y + (rnd() - 0.5) * 4);
      }
      ctx.globalAlpha = 0.6;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }, 1);

/** A round rug, rings of warm colour. */
export const rug = (colors = ['#7a2e22', '#b8864a', '#4e3a2a', '#9a4030']): THREE.CanvasTexture =>
  canvasTexture(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    for (let r = 0; r < 8; r++) {
      ctx.fillStyle = colors[r % colors.length];
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, (w / 2) * (1 - r / 8), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-atop';
    grain(ctx, w, h, 4000, 0.1, 2);
  }, 1);

const hexToRgb = (hex: string): [number, number, number] => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const rgbToHex = (r: number, g: number, b: number): string => '#' + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
/** The colour t of the way from a to b. */
const mix = (a: string, b: string, t: number): string => {
  const [ar, ag, ab] = hexToRgb(a), [br, bg, bb] = hexToRgb(b);
  return rgbToHex(ar + (br - ar) * t, ag + (bg - ag) * t, ab + (bb - ab) * t);
};
/** A colour made lighter (k above 1) or darker (k below 1). */
const shade = (hex: string, k: number): string => {
  const [r, g, b] = hexToRgb(hex);
  return rgbToHex(r * k, g * k, b * k);
};

/**
 * A braided rag rug: thirty-odd narrow rings of plaited cloth, each ring two tones of one colour
 * laid in short slanting dashes as a plait is, the colours worn toward brick, moss and cream, and
 * the outer edge going a little in and out as a rug sewn by hand does.
 */
export const braidedRug = (colors = ['#7a2e22', '#b8864a', '#4e3a2a', '#9a4030']): THREE.CanvasTexture =>
  canvasTexture(512, 512, (ctx, w, h) => {
    const r = localRnd(colors.join('').length * 7 + 19);
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2, R = w / 2 - 8, rw = 8;
    // the hand-sewn outline, wobbling a few pixels round the circle, is the clip for all the rings
    const edge = (a: number) => R + Math.sin(a * 3 + 0.7) * 2.5 + Math.sin(a * 7 + 2.1) * 1.5 + Math.sin(a * 11) * 1;
    ctx.beginPath();
    for (let i = 0; i <= 120; i++) {
      const a = (i / 120) * Math.PI * 2, e = edge(a);
      if (i === 0) ctx.moveTo(cx + Math.cos(a) * e, cy + Math.sin(a) * e); else ctx.lineTo(cx + Math.cos(a) * e, cy + Math.sin(a) * e);
    }
    ctx.closePath();
    ctx.save();
    ctx.clip();
    const worn = (c: string) => mix(c, '#8c7a62', 0.28);
    const rings = Math.ceil((R + 4) / rw);
    ctx.lineCap = 'butt';
    for (let k = 0; k < rings; k++) {
      // the plait wobbles a touch so the rings do not sit as drawn with compasses
      const rad = (k + 0.5) * rw + (r() - 0.5) * 1.2;
      const base = shade(worn(colors[k % colors.length]), 0.94 + r() * 0.12);
      const dark = shade(base, 0.72), light = shade(base, 1.14);
      ctx.setLineDash([]);
      ctx.strokeStyle = dark;
      ctx.lineWidth = rw + 0.6;
      ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.stroke();
      // the strands: round-ended dashes of the colour over the dark, staggered ring to ring,
      // so each ring reads as a run of plaited loops rather than a row of bricks
      const dash = rw * 1.1, gap = rw * 0.75;
      ctx.lineCap = 'round';
      ctx.setLineDash([dash, gap]);
      ctx.lineDashOffset = k * (dash + gap) * 0.37 + r() * 4;
      ctx.strokeStyle = base;
      ctx.lineWidth = rw * 0.74;
      ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.stroke();
      // a catch of light on the top of each loop
      ctx.strokeStyle = light;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = rw * 0.26;
      ctx.beginPath(); ctx.arc(cx, cy, rad - rw * 0.16, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.lineCap = 'butt';
    }
    ctx.setLineDash([]);
    // the centre, where the plait starts as a tight coil
    ctx.fillStyle = shade(worn(colors[0]), 0.8);
    ctx.beginPath(); ctx.arc(cx, cy, rw * 0.6, 0, Math.PI * 2); ctx.fill();
    // a soft fall of light across the whole, the wear of feet in the middle, and the cloth's nap
    const wear = ctx.createRadialGradient(cx, cy, R * 0.1, cx, cy, R);
    wear.addColorStop(0, 'rgba(255,240,210,0.10)');
    wear.addColorStop(0.7, 'rgba(0,0,0,0)');
    wear.addColorStop(1, 'rgba(40,20,10,0.16)');
    ctx.fillStyle = wear;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
    ctx.globalCompositeOperation = 'source-atop';
    grain(ctx, w, h, 9000, 0.07, 2);
    grain(ctx, w, h, 3000, 0.05, 1);
    ctx.globalCompositeOperation = 'source-over';
  }, 1);

/** The spines of a row of books, with a gilt line or two. */
export const bookRow = (): THREE.CanvasTexture =>
  canvasTexture(512, 128, (ctx, w, h) => {
    const colors = ['#6b2a1e', '#2e4a2a', '#2a3a5e', '#7b5a2a', '#4a2a4a', '#8a3a2a', '#3a5a4a', '#5a4a3a', '#8c6a3c', '#2f2f4f'];
    let x = 0;
    while (x < w) {
      const bw = 14 + rnd() * 18;
      const top = rnd() * 14;
      ctx.fillStyle = colors[Math.floor(rnd() * colors.length)];
      ctx.fillRect(x, top, bw - 2, h - top);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(x, top, 2, h - top);
      ctx.fillStyle = '#d7b35a';
      ctx.globalAlpha = 0.7;
      ctx.fillRect(x + 3, top + 10, bw - 8, 2);
      ctx.fillRect(x + 3, h - 14, bw - 8, 2);
      if (rnd() < 0.5) ctx.fillRect(x + 3, top + 26 + rnd() * 30, bw - 8, 1);
      ctx.globalAlpha = 1;
      x += bw;
    }
  }, 1);

/** Thror's map, as Bilbo copied it: a lonely mountain, a dragon, runes and a hand pointing. */
export const mountainMap = (): THREE.CanvasTexture =>
  canvasTexture(384, 512, (ctx, w, h) => {
    ctx.fillStyle = '#e4d3a8';
    ctx.fillRect(0, 0, w, h);
    const edge = ctx.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, w * 0.85);
    edge.addColorStop(0, 'rgba(110,70,20,0)');
    edge.addColorStop(1, 'rgba(110,70,20,0.45)');
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#3b2a16';
    ctx.fillStyle = '#3b2a16';
    ctx.lineWidth = 2;
    // the mountain: one great peak with ridges
    ctx.beginPath();
    ctx.moveTo(w * 0.2, h * 0.55);
    ctx.lineTo(w * 0.42, h * 0.3);
    ctx.lineTo(w * 0.5, h * 0.2);
    ctx.lineTo(w * 0.58, h * 0.3);
    ctx.lineTo(w * 0.8, h * 0.55);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(w * 0.5, h * 0.2);
      ctx.lineTo(w * (0.3 + i * 0.08), h * (0.5 + rnd() * 0.06));
      ctx.globalAlpha = 0.5;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // the dragon, a long curl over the peak
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w * 0.25, h * 0.22);
    ctx.bezierCurveTo(w * 0.35, h * 0.05, w * 0.6, h * 0.05, w * 0.7, h * 0.15);
    ctx.bezierCurveTo(w * 0.8, h * 0.25, w * 0.6, h * 0.22, w * 0.55, h * 0.12);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w * 0.26, h * 0.22, 5, 0, Math.PI * 2);
    ctx.fill();
    // a hand, pointing at the hidden door
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w * 0.1, h * 0.46);
    ctx.lineTo(w * 0.2, h * 0.46);
    ctx.lineTo(w * 0.17, h * 0.43);
    ctx.moveTo(w * 0.2, h * 0.46);
    ctx.lineTo(w * 0.17, h * 0.49);
    ctx.stroke();
    // runes along the margin, and the moon-letters that only show by moonlight
    const runes = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ';
    ctx.font = '18px serif';
    ctx.textAlign = 'left';
    for (let i = 0; i < 16; i++) ctx.fillText(runes[Math.floor(rnd() * runes.length)], w * 0.08 + i * 20, h * 0.9);
    ctx.font = 'italic 14px Georgia, serif';
    ctx.fillText('the Lonely Mountain', w * 0.33, h * 0.62);
    ctx.fillText('Here of old was the dragon', w * 0.28, h * 0.72);
    ctx.font = '13px Georgia, serif';
    ctx.fillText('Esgaroth', w * 0.6, h * 0.8);
    ctx.fillText('the Desolation', w * 0.14, h * 0.66);
    // the compass rose, which the dwarves draw with east at the top
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r = i % 2 ? 14 : 28;
      ctx.lineTo(w * 0.84 + Math.cos(a) * r, h * 0.85 + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = 'rgba(70,90,160,0.35)';
    ctx.font = '16px serif';
    for (let i = 0; i < 12; i++) ctx.fillText(runes[Math.floor(rnd() * runes.length)], w * 0.2 + i * 20, h * 0.42);
  }, 1);

/** A map of the Shire, Hobbiton and the Water, to hang in the hall. */
export const shireMap = (): THREE.CanvasTexture =>
  canvasTexture(512, 384, (ctx, w, h) => {
    ctx.fillStyle = '#e4d3a8';
    ctx.fillRect(0, 0, w, h);
    const edge = ctx.createRadialGradient(w / 2, h / 2, w * 0.25, w / 2, h / 2, w * 0.75);
    edge.addColorStop(0, 'rgba(110,70,20,0)');
    edge.addColorStop(1, 'rgba(110,70,20,0.4)');
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, w, h);
    // the Water, winding east
    ctx.strokeStyle = '#5a7a9a';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.62);
    ctx.bezierCurveTo(w * 0.25, h * 0.5, w * 0.45, h * 0.75, w * 0.7, h * 0.6);
    ctx.bezierCurveTo(w * 0.85, h * 0.52, w * 0.95, h * 0.6, w, h * 0.55);
    ctx.stroke();
    // the pool at Bywater
    ctx.fillStyle = '#5a7a9a';
    ctx.beginPath();
    ctx.ellipse(w * 0.72, h * 0.62, 24, 12, 0.2, 0, Math.PI * 2);
    ctx.fill();
    // the hill, in hatched rings
    ctx.strokeStyle = '#4a3a22';
    ctx.lineWidth = 1.2;
    for (let r = 0; r < 4; r++) {
      ctx.beginPath();
      ctx.ellipse(w * 0.4, h * 0.36, 70 - r * 16, 36 - r * 8, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // roads
    ctx.strokeStyle = '#8a6a3a';
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.78);
    ctx.lineTo(w * 0.35, h * 0.7);
    ctx.lineTo(w * 0.7, h * 0.72);
    ctx.lineTo(w, h * 0.68);
    ctx.moveTo(w * 0.35, h * 0.7);
    ctx.lineTo(w * 0.4, h * 0.46);
    ctx.stroke();
    ctx.setLineDash([]);
    // trees, as little clouds on sticks
    ctx.fillStyle = '#4a3a22';
    for (let i = 0; i < 30; i++) {
      const x = rnd() * w, y = rnd() * h;
      if (Math.hypot(x - w * 0.4, y - h * 0.36) < 80) continue;
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(x - 0.5, y + 3, 1, 5);
    }
    ctx.fillStyle = '#2f2214';
    ctx.font = 'italic 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('The Hill', w * 0.4, h * 0.3);
    ctx.font = '13px Georgia, serif';
    ctx.fillText('Bag End', w * 0.4, h * 0.44);
    ctx.fillText('Hobbiton', w * 0.3, h * 0.6);
    ctx.fillText('Bywater', w * 0.74, h * 0.7);
    ctx.fillText('Overhill', w * 0.45, h * 0.12);
    ctx.fillText('the Water', w * 0.15, h * 0.55);
    ctx.fillText('to Bree', w * 0.93, h * 0.64);
    ctx.font = 'italic 20px Georgia, serif';
    ctx.fillText('A Part of the Shire', w * 0.5, h * 0.93);
  }, 1);

/** Text on a board: the sign on the gate, a book's spine. */
export const signboard = (text: string, bg = '#e9dcbb', ink = '#3a2a1a', font = 'bold 36px Georgia, serif'): THREE.CanvasTexture =>
  canvasTexture(512, 256, (ctx, w, h) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    grain(ctx, w, h, 1500, 0.06, 2);
    ctx.fillStyle = ink;
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lines = text.split('\n');
    lines.forEach((l, i) => ctx.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * 48));
  }, 1);

/**
 * What you see through the front windows, painted as a parlour watercolour: the lawn falling
 * away under the sill, the flagstone steps down to the gate in the hedge, the lane, the Party
 * Field with its tree, the Water, and the far hills going pale under the sky. The three colours
 * are the sky, the near grass and the horizon; everything else is mixed from them, so the view
 * dims and cools with the hour.
 */
export const windowView = (sky: string, hill: string, far: string): THREE.CanvasTexture =>
  canvasTexture(384, 384, (ctx, w, h) => {
    const r = localRnd(41);
    const lum = (c: string) => { const [a, b, d] = hexToRgb(c); return (a * 0.3 + b * 0.59 + d * 0.11) / 255; };
    // how much daylight there is: the night palette hands over a near-black grass
    const k = Math.min(1, lum(hill) / lum('#5d8a3a'));
    const night = 1 - k;
    // a daytime colour as it looks in this light: darker and bluer as the day goes
    const lit = (c: string) => mix(shade(c, 0.3 + 0.7 * k), far, night * 0.4);
    const X = (f: number) => f * w, Y = (f: number) => f * h;
    const blob = (x: number, y: number, rx: number, ry: number, c: string, a = 1) => {
      ctx.globalAlpha = a;
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    };
    // the sky, going warm toward the horizon, with a few soft clouds
    const skyG = ctx.createLinearGradient(0, 0, 0, Y(0.46));
    skyG.addColorStop(0, sky);
    skyG.addColorStop(0.55, mix(sky, far, 0.45));
    skyG.addColorStop(1, far);
    ctx.fillStyle = skyG;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 5; i++) {
      const x = X(0.1 + r() * 0.8), y = Y(0.08 + r() * 0.24), rx = X(0.1 + r() * 0.12);
      const cg = ctx.createRadialGradient(x, y, 0, x, y, rx);
      cg.addColorStop(0, `rgba(255,250,240,${0.18 * k + 0.03})`);
      cg.addColorStop(1, 'rgba(255,250,240,0)');
      ctx.fillStyle = cg;
      ctx.fillRect(x - rx, y - rx, rx * 2, rx * 2);
    }
    if (night > 0.5) {
      // the moon, and its halo
      const mg = ctx.createRadialGradient(X(0.68), Y(0.16), 0, X(0.68), Y(0.16), X(0.09));
      mg.addColorStop(0, 'rgba(230,230,210,0.5)');
      mg.addColorStop(1, 'rgba(230,230,210,0)');
      ctx.fillStyle = mg;
      ctx.fillRect(X(0.5), Y(0.02), X(0.4), Y(0.3));
      blob(X(0.68), Y(0.16), X(0.022), X(0.022), '#e6e4cc', 0.9);
    }
    // the far hills, two ridges fading into the haze
    const ridge = (y0: number, amp: number, c: string, phase: number) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(0, Y(y0));
      for (let x = 0; x <= w; x += 12) ctx.lineTo(x, Y(y0) + Math.sin(x * 0.02 + phase) * amp + Math.sin(x * 0.045 + phase * 2) * amp * 0.4);
      ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath();
      ctx.fill();
    };
    ridge(0.405, Y(0.02), mix(lit('#8c9c84'), far, 0.6), 1.3);
    ridge(0.44, Y(0.014), mix(lit('#7a9460'), far, 0.38), 3.1);
    // the Water, a pale band catching the sky, with a few flat strokes of light on it
    const water = mix(mix(sky, far, 0.5), '#ffffff', 0.12 * k);
    ctx.fillStyle = water;
    ctx.fillRect(0, Y(0.468), w, Y(0.04));
    ctx.strokeStyle = `rgba(255,255,255,${0.25 * k + 0.05})`;
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 7; i++) {
      const y = Y(0.472 + r() * 0.032), x = X(r() * 0.9);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + X(0.05 + r() * 0.1), y); ctx.stroke();
    }
    // the Party Field between the Water and the lane, and the orchard rows beyond the tree
    const field = ctx.createLinearGradient(0, Y(0.5), 0, Y(0.58));
    field.addColorStop(0, mix(lit('#7aa050'), far, 0.25));
    field.addColorStop(1, lit('#6a9444'));
    ctx.fillStyle = field;
    ctx.beginPath();
    ctx.moveTo(0, Y(0.5));
    for (let x = 0; x <= w; x += 16) ctx.lineTo(x, Y(0.5) + Math.sin(x * 0.03) * Y(0.006));
    ctx.lineTo(w, Y(0.6)); ctx.lineTo(0, Y(0.6)); ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 6; i++) blob(X(0.62 + i * 0.07), Y(0.515 + (i % 2) * 0.01), X(0.022), Y(0.016), lit('#4e7c36'), 0.8);
    // the Party Tree: a broad crown of blobs over a short trunk, lit from the side
    ctx.fillStyle = lit('#5a3f28');
    ctx.fillRect(X(0.33) - 3, Y(0.445), 7, Y(0.09));
    const crown = lit('#3f6b2a'), crownLight = lit('#5c8c3c');
    for (let i = 0; i < 14; i++) {
      const a = r() * Math.PI * 2, d = r() * X(0.075);
      const x = X(0.33) + Math.cos(a) * d, y = Y(0.41) + Math.sin(a) * d * 0.7;
      blob(x, y, X(0.045 + r() * 0.03), X(0.035 + r() * 0.02), r() < 0.35 ? crownLight : crown, 0.92);
    }
    // the lane, a pale curve below the field, and the hedge along it with the gate in the middle
    ctx.fillStyle = lit('#c4ac80');
    ctx.beginPath();
    ctx.moveTo(0, Y(0.575));
    ctx.quadraticCurveTo(X(0.5), Y(0.56), w, Y(0.578));
    ctx.lineTo(w, Y(0.605)); ctx.quadraticCurveTo(X(0.5), Y(0.59), 0, Y(0.603)); ctx.closePath();
    ctx.fill();
    const hedge = lit('#3a6a2c'), hedgeLight = lit('#558a3a');
    for (let x = -10; x < w + 10; x += 14) {
      if (x > X(0.5) && x < X(0.62)) continue;
      blob(x, Y(0.615) + r() * 4, 13, Y(0.03) + r() * 3, r() < 0.4 ? hedgeLight : hedge, 0.95);
    }
    ctx.fillStyle = lit('#2e5424');
    ctx.fillRect(0, Y(0.63), w, Y(0.012));
    // the gate: two posts and five pickets, pale timber
    const gatePost = lit('#8a7452'), picket = lit('#b09a70');
    ctx.fillStyle = gatePost;
    ctx.fillRect(X(0.5) - 2, Y(0.585), 4, Y(0.058));
    ctx.fillRect(X(0.62) - 2, Y(0.585), 4, Y(0.058));
    ctx.fillStyle = picket;
    for (let i = 0; i < 5; i++) ctx.fillRect(X(0.515 + i * 0.022), Y(0.596), 2.5, Y(0.045));
    ctx.fillRect(X(0.505), Y(0.604), X(0.11), 1.5);
    ctx.fillRect(X(0.505), Y(0.625), X(0.11), 1.5);
    // the lawn falling away from the sill: lighter where it is nearest and the sun catches it
    const lawn = ctx.createLinearGradient(0, Y(0.64), 0, h);
    lawn.addColorStop(0, shade(hill, 0.84));
    lawn.addColorStop(0.5, hill);
    lawn.addColorStop(1, shade(hill, 1.1));
    ctx.fillStyle = lawn;
    ctx.fillRect(0, Y(0.64), w, Y(0.36));
    // the slope's soft sweeps, as a brush would leave them
    for (let i = 0; i < 12; i++) {
      const y = Y(0.66 + r() * 0.33), x = X(r() * 0.8);
      ctx.strokeStyle = r() < 0.5 ? 'rgba(255,255,200,0.04)' : 'rgba(0,30,0,0.045)';
      ctx.lineWidth = 10 + r() * 14;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + X(0.15), y - 4, x + X(0.3), y + 3); ctx.stroke();
    }
    // the flagstone steps from under the window down to the gate
    const stone = lit('#9c9684'), moss = lit('#6f8a4a');
    for (let i = 0; i < 8; i++) {
      const t = i / 7;
      const y = Y(1.0 - 0.05 - t * 0.33), x = X(0.5 + t * 0.06) + (r() - 0.5) * 6;
      const rx = X(0.1 - t * 0.065), ry = Y(0.022 - t * 0.013);
      blob(x, y + ry * 0.6, rx * 1.05, ry * 1.1, moss, 0.6);
      blob(x, y, rx, ry, shade(stone, 0.92 + r() * 0.14));
      blob(x - rx * 0.2, y - ry * 0.25, rx * 0.5, ry * 0.35, '#ffffff', 0.12 * k);
    }
    // the beds either side of the steps: hydrangeas and a few bright heads, as the front has
    const bed = (x: number, y: number, c: string, n: number) => {
      for (let i = 0; i < n; i++) blob(x + (r() - 0.5) * X(0.12), y + (r() - 0.5) * Y(0.06), X(0.025 + r() * 0.02), Y(0.02 + r() * 0.015), r() < 0.6 ? lit('#4a7a34') : c, 0.9);
    };
    bed(X(0.18), Y(0.8), lit('#8aa0d8'), 10);
    bed(X(0.82), Y(0.78), lit('#d88aa0'), 10);
    bed(X(0.3), Y(0.92), lit('#c8c060'), 6);
    bed(X(0.72), Y(0.95), lit('#d8a0b0'), 6);
    // the haze over the distance, and the tooth of the paper
    const haze = ctx.createLinearGradient(0, Y(0.38), 0, Y(0.56));
    haze.addColorStop(0, mix(far, sky, 0.3) + '55');
    haze.addColorStop(1, far + '00');
    ctx.fillStyle = haze;
    ctx.fillRect(0, Y(0.36), w, Y(0.22));
    for (let i = 0; i < 4000; i++) {
      const v = Math.floor(r() * 255);
      ctx.fillStyle = `rgba(${v},${v},${v},0.035)`;
      ctx.fillRect(r() * w, r() * h, 2, 2);
    }
  }, 1);

/**
 * The contract on the smoking-room table: a long sheet of close script in an unreadable hand,
 * a few paragraphs, a red wax seal and a signature line near the foot. The writing is scribble,
 * not words, so it says nothing to anyone who leans in.
 */
export const contractSheet = (): THREE.CanvasTexture =>
  canvasTexture(256, 704, (ctx, w, h) => {
    const r = localRnd(97);
    ctx.fillStyle = '#e7d9b4';
    ctx.fillRect(0, 0, w, h);
    const edge = ctx.createRadialGradient(w / 2, h / 2, w * 0.4, w / 2, h / 2, h * 0.62);
    edge.addColorStop(0, 'rgba(120,80,30,0)');
    edge.addColorStop(1, 'rgba(120,80,30,0.3)');
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = `rgba(140,100,50,${0.05 + r() * 0.08})`;
      ctx.beginPath(); ctx.ellipse(r() * w, r() * h, 4 + r() * 10, 3 + r() * 6, r() * 3, 0, Math.PI * 2); ctx.fill();
    }
    // a scribbled line of script: small loops and strokes along a baseline, as a hand running on
    const scribble = (x0: number, x1: number, y: number, size: number, alpha: number, width: number) => {
      ctx.strokeStyle = `rgba(50,34,22,${alpha})`;
      ctx.lineWidth = width;
      ctx.beginPath();
      let x = x0;
      ctx.moveTo(x, y);
      while (x < x1) {
        const step = 2 + r() * 3;
        const rise = r() < 0.18 ? size * (1.2 + r()) : size * r();
        ctx.quadraticCurveTo(x + step * 0.5, y - rise, x + step, y + (r() - 0.6) * size * 0.4);
        x += step;
        if (r() < 0.12) { x += 3 + r() * 3; ctx.moveTo(x, y); }
      }
      ctx.stroke();
    };
    // the heading, larger and centred, with a rule under it
    scribble(w * 0.3, w * 0.7, 40, 6, 0.75, 1.6);
    ctx.strokeStyle = 'rgba(50,34,22,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(w * 0.25, 48); ctx.lineTo(w * 0.75, 48); ctx.stroke();
    // the body: close lines in paragraphs, the first line of each set in, the last cut short
    let y = 68, lineInPara = 0, paraLen = 6 + Math.floor(r() * 6);
    while (y < h - 110) {
      const first = lineInPara === 0, last = lineInPara === paraLen - 1;
      const x0 = 24 + (first ? 14 : 0) + r() * 2;
      const x1 = last ? w * (0.4 + r() * 0.45) : w - 24 - r() * 6;
      scribble(x0, x1, y, 3.2, 0.5 + r() * 0.15, 1.1);
      y += 9;
      lineInPara++;
      if (lineInPara >= paraLen) { lineInPara = 0; paraLen = 5 + Math.floor(r() * 7); y += 7; }
    }
    // the terms close with a line for the burglar's name, and a flourish over it
    const sy = h - 62;
    ctx.strokeStyle = 'rgba(50,34,22,0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(30, sy); ctx.lineTo(w * 0.58, sy); ctx.stroke();
    scribble(34, w * 0.5, sy - 4, 9, 0.7, 1.5);
    scribble(30, w * 0.4, sy + 14, 2.5, 0.45, 0.9);
    // the wax seal: a red disc with a rim, an impression, and a crack of light on it
    const sx = w * 0.78, sealY = h - 58, sr = 22;
    ctx.fillStyle = 'rgba(60,20,10,0.25)';
    ctx.beginPath(); ctx.arc(sx + 2, sealY + 3, sr, 0, Math.PI * 2); ctx.fill();
    const wax = ctx.createRadialGradient(sx - 6, sealY - 6, 2, sx, sealY, sr);
    wax.addColorStop(0, '#b03a2c');
    wax.addColorStop(0.7, '#8a2418');
    wax.addColorStop(1, '#5e180e');
    ctx.fillStyle = wax;
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2, e = sr + Math.sin(a * 5) * 1.2 + Math.sin(a * 9 + 1) * 0.8;
      if (i === 0) ctx.moveTo(sx + Math.cos(a) * e, sealY + Math.sin(a) * e); else ctx.lineTo(sx + Math.cos(a) * e, sealY + Math.sin(a) * e);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,10,5,0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(sx, sealY, sr * 0.72, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 1;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(sx, sealY); ctx.lineTo(sx + Math.cos(a) * sr * 0.55, sealY + Math.sin(a) * sr * 0.55); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,200,180,0.35)';
    ctx.beginPath(); ctx.arc(sx, sealY, sr * 0.86, Math.PI * 1.1, Math.PI * 1.6); ctx.stroke();
    grain(ctx, w, h, 3000, 0.05, 2);
  }, 1);

/** Flagstones: big irregular grey slabs with moss in the joints, for the path to the door. */
export const flagstones = (repeat = 1): THREE.CanvasTexture =>
  canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#4f5a3a';
    ctx.fillRect(0, 0, w, h);
    const cells = 4;
    for (let r = 0; r < cells; r++) {
      for (let c = 0; c < cells; c++) {
        const g = 120 + rnd() * 50;
        ctx.fillStyle = `rgb(${g + 4},${g},${g - 8})`;
        const x = (c / cells) * w + 3 + rnd() * 4, y = (r / cells) * h + 3 + rnd() * 4;
        const cw = w / cells - 8 - rnd() * 6, ch = h / cells - 8 - rnd() * 6;
        ctx.beginPath();
        ctx.moveTo(x + rnd() * 6, y);
        ctx.lineTo(x + cw, y + rnd() * 6);
        ctx.lineTo(x + cw - rnd() * 6, y + ch);
        ctx.lineTo(x, y + ch - rnd() * 6);
        ctx.closePath();
        ctx.fill();
      }
    }
    grain(ctx, w, h, 4000, 0.1);
  }, repeat);

/** Fitted field stone laid in courses, for the mill, the bridge and the inn. */
export const fittedStone = (repeat = 2): THREE.CanvasTexture =>
  canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#6a6052';
    ctx.fillRect(0, 0, w, h);
    const rows = 7;
    for (let r = 0; r < rows; r++) {
      let x = r % 2 ? -20 : 0;
      const y = (r / rows) * h;
      while (x < w) {
        const sw = 34 + rnd() * 40, sh = h / rows - 5;
        const g = 128 + rnd() * 50;
        ctx.fillStyle = `rgb(${g + 10},${g + 2},${g - 12})`;
        ctx.beginPath();
        ctx.moveTo(x + 2, y + 2 + rnd() * 3);
        ctx.lineTo(x + sw - 2, y + 2);
        ctx.lineTo(x + sw - 2 - rnd() * 4, y + sh);
        ctx.lineTo(x + 2 + rnd() * 3, y + sh - rnd() * 3);
        ctx.closePath();
        ctx.fill();
        x += sw;
      }
    }
    grain(ctx, w, h, 4000, 0.1);
  }, repeat);

/** A normal map of small crossing ripples, for the lake. */
export const waterNormals = (): THREE.CanvasTexture => {
  const tex = canvasTexture(256, 256, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    const height = (x: number, y: number) => {
      const u = (x / w) * Math.PI * 2, v = (y / h) * Math.PI * 2;
      return Math.sin(u * 3 + v * 1.5) * 0.5 + Math.sin(u * 1.2 - v * 4) * 0.35 + Math.sin(u * 6 + v * 5.5) * 0.2 + Math.sin(u * 9 - v * 2.2) * 0.12;
    };
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = height(x + 1, y) - height(x - 1, y);
        const dy = height(x, y + 1) - height(x, y - 1);
        const n = new THREE.Vector3(-dx * 2.2, -dy * 2.2, 1).normalize();
        const i = (y * w + x) * 4;
        img.data[i] = (n.x * 0.5 + 0.5) * 255;
        img.data[i + 1] = (n.y * 0.5 + 0.5) * 255;
        img.data[i + 2] = (n.z * 0.5 + 0.5) * 255;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }, 1, false);
  return tex;
};

/** A chessboard, for the hobbit who plays outside. */
export const chessboard = (): THREE.CanvasTexture =>
  canvasTexture(128, 128, (ctx, w, h) => {
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#3a2a1a' : '#e3d2a8';
      ctx.fillRect((c / 8) * w, (r / 8) * h, w / 8, h / 8);
    }
  }, 1);

/** Basket-weave parquet, as in the parlour at Bag End: short oak blocks in two directions, close in tone. */
export const parquet = (repeat = 2): THREE.CanvasTexture =>
  canvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#7a5231';
    ctx.fillRect(0, 0, w, h);
    const bw = 64, bh = 20;
    const tones = ['#96663a', '#8e5f34', '#9c6c3e', '#8a5b31', '#a07040'];
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(Math.PI / 4);
    const block = (x: number, y: number) => {
      ctx.fillStyle = tones[Math.floor(rnd() * tones.length)];
      ctx.fillRect(x + 1, y + 1, bw - 2, bh - 2);
      ctx.fillStyle = 'rgba(0,0,0,0.07)';
      for (let g = 0; g < 3; g++) ctx.fillRect(x + 4, y + 4 + g * 6 + rnd() * 2, bw - 8, 1);
    };
    for (let row = -14; row < 14; row++) {
      for (let col = -10; col < 10; col++) {
        const x = col * bw, y = row * bh * 2 + (col % 2 ? 0 : bh);
        block(x, y);
        // the next course runs the other way
        ctx.save();
        ctx.translate(x + bw / 2, y + bh * 1.5);
        ctx.rotate(Math.PI / 2);
        block(-bw / 2, -bh / 2);
        ctx.restore();
      }
    }
    ctx.restore();
    grain(ctx, w, h, 5000, 0.04);
  }, repeat);

/** Small terracotta tiles for the hall, kitchen and pantry: each a little different in tone, thin grout, worn edges. */
export const tiles = (repeat = 2): THREE.CanvasTexture =>
  canvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#5c4a3c';
    ctx.fillRect(0, 0, w, h);
    const n = 8, t = w / n, g = 3;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const k = 0.9 + rnd() * 0.2;
      const warm = rnd() * 0.08;
      ctx.fillStyle = `rgb(${Math.round(181 * k)},${Math.round(99 * k * (1 - warm))},${Math.round(58 * k * (1 - warm * 2))})`;
      ctx.fillRect(c * t + g, r * t + g, t - 2 * g, t - 2 * g);
      // a soft worn centre and a lighter top edge, as fired clay has
      const grd = ctx.createRadialGradient(c * t + t / 2, r * t + t / 2, 4, c * t + t / 2, r * t + t / 2, t * 0.7);
      grd.addColorStop(0, 'rgba(255,230,200,0.08)');
      grd.addColorStop(1, 'rgba(60,30,20,0.12)');
      ctx.fillStyle = grd;
      ctx.fillRect(c * t + g, r * t + g, t - 2 * g, t - 2 * g);
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      ctx.fillRect(c * t + g, r * t + g, t - 2 * g, 2);
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(c * t + g, r * t + t - g - 2, t - 2 * g, 2);
    }
    grain(ctx, w, h, 6000, 0.06, 2);
  }, repeat);

/** The parlour rug: a green field of small flowers inside a cream border with a running vine. */
export const parlourRug = (): THREE.CanvasTexture =>
  canvasTexture(512, 768, (ctx, w, h) => {
    ctx.fillStyle = '#e4d6b4';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#2f5a3a';
    ctx.fillRect(48, 48, w - 96, h - 96);
    ctx.strokeStyle = '#8a2a22';
    ctx.lineWidth = 3;
    ctx.strokeRect(36, 36, w - 72, h - 72);
    ctx.strokeRect(58, 58, w - 116, h - 116);
    // the vine in the border
    ctx.strokeStyle = '#8a2a22';
    ctx.lineWidth = 2;
    const vine = (x0: number, y0: number, x1: number, y1: number) => {
      const n = 24;
      ctx.beginPath();
      for (let i = 0; i <= n; i++) {
        const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
        const nx = (y1 - y0) / Math.hypot(x1 - x0, y1 - y0), ny = -(x1 - x0) / Math.hypot(x1 - x0, y1 - y0);
        const s = Math.sin(t * Math.PI * 8) * 6;
        if (i === 0) ctx.moveTo(x + nx * s, y + ny * s); else ctx.lineTo(x + nx * s, y + ny * s);
      }
      ctx.stroke();
    };
    vine(48, 24, w - 48, 24); vine(48, h - 24, w - 48, h - 24); vine(24, 48, 24, h - 48); vine(w - 24, 48, w - 24, h - 48);
    // small flowers in rows across the field
    for (let r = 0; r < 12; r++) for (let c = 0; c < 8; c++) {
      const x = 80 + c * 50 + (r % 2) * 25, y = 84 + r * 55;
      ctx.fillStyle = r % 3 === 0 ? '#d9b24a' : c % 2 ? '#c8403a' : '#e9dcbb';
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * 5, y + Math.sin(a) * 5, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#f2e6c8';
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#7fa060';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y + 6);
      ctx.lineTo(x + 4, y + 18);
      ctx.stroke();
    }
    grain(ctx, w, h, 6000, 0.08, 2);
  }, 1);

/** A plate with a painted rim, for the dresser and the wall. */
export const plateFace = (rim = '#2f5aa0'): THREE.CanvasTexture =>
  canvasTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#f2ead8';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rim;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w / 2 - 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w / 2 - 18, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(w / 2 + Math.cos(a) * 30, h / 2 + Math.sin(a) * 30, 4, 0, Math.PI * 2);
      ctx.fillStyle = rim;
      ctx.fill();
    }
  }, 1);

/** Ochre lime plaster, as on the front of Bag End. */
export const ochre = (): THREE.CanvasTexture =>
  canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#d9b254';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = `rgba(${120 + rnd() * 60},${80 + rnd() * 40},${20 + rnd() * 20},${0.04 + rnd() * 0.06})`;
      ctx.beginPath();
      ctx.ellipse(rnd() * w, rnd() * h, 10 + rnd() * 40, 6 + rnd() * 24, rnd() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    // trowel sweeps: soft arcs of lighter and darker render, the way lime plaster is laid on
    for (let i = 0; i < 70; i++) {
      const light = rnd() < 0.5;
      ctx.strokeStyle = light ? `rgba(245,225,150,${0.08 + rnd() * 0.1})` : `rgba(140,100,40,${0.06 + rnd() * 0.08})`;
      ctx.lineWidth = 3 + rnd() * 7;
      ctx.beginPath();
      const a = rnd() * Math.PI * 2;
      ctx.arc(rnd() * w, rnd() * h, 14 + rnd() * 30, a, a + 0.8 + rnd() * 1.6);
      ctx.stroke();
    }
    grain(ctx, w, h, 8000, 0.07, 2);
  }, 2);

/** A leaf, for the bushes and the ivy: a pointed oval with a midrib, on a clear ground. */
export const leafCard = (color = '#3f7a2a', vein = '#8fc060'): THREE.CanvasTexture => {
  const tex = canvasTexture(64, 64, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(w / 2, 2);
    ctx.bezierCurveTo(w - 4, h * 0.3, w - 4, h * 0.7, w / 2, h - 2);
    ctx.bezierCurveTo(4, h * 0.7, 4, h * 0.3, w / 2, 2);
    ctx.fill();
    ctx.strokeStyle = vein;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(w / 2, 4);
    ctx.lineTo(w / 2, h - 4);
    for (let i = 1; i < 5; i++) {
      ctx.moveTo(w / 2, 8 + i * 10);
      ctx.lineTo(w / 2 + 12, 2 + i * 10);
      ctx.moveTo(w / 2, 8 + i * 10);
      ctx.lineTo(w / 2 - 12, 2 + i * 10);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }, 1);
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
};

/** A card texture: painted once on a clear ground, clamped so nothing wraps round its edge. */
const card = (w: number, h: number, paint: Paint): THREE.CanvasTexture => {
  const tex = canvasTexture(w, h, (ctx, cw, ch) => {
    ctx.clearRect(0, 0, cw, ch);
    paint(ctx, cw, ch);
  }, 1);
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
};

/** A midrib from the stem to the tip and side veins leaning toward the tip, faint. */
const veins = (ctx: CanvasRenderingContext2D, x: number, yStem: number, yTip: number, color: string, pairs: number, spread: number, alpha = 0.5): void => {
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x, yStem);
  ctx.lineTo(x, yTip);
  for (let i = 1; i <= pairs; i++) {
    const t = i / (pairs + 1);
    const y = yStem + (yTip - yStem) * t;
    const len = spread * (1 - t * 0.6);
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y - len * 0.6);
    ctx.moveTo(x, y);
    ctx.lineTo(x - len, y - len * 0.6);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
};

/**
 * A round, shallowly lobed leaf with a crinkled edge and veins fanning from the stem, the
 * hollyhock's and the geranium's. The stem is at the bottom of the card.
 */
export const roundLeaf = (color = '#4a8a34', vein = '#a8d070'): THREE.CanvasTexture =>
  card(64, 64, (ctx, w, h) => {
    const cx = w / 2, cy = h * 0.46, r = w * 0.46;
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i <= 84; i++) {
      const a = (i / 84) * Math.PI * 2;
      const lobe = 1 + 0.07 * Math.cos(a * 7) + 0.03 * Math.cos(a * 19);
      const rr = r * lobe;
      const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr * 0.98;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    // the stem's notch at the bottom
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.moveTo(cx - 5, h);
    ctx.lineTo(cx, h * 0.72);
    ctx.lineTo(cx + 5, h);
    ctx.closePath();
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = vein;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI / 2 + (i - 3) * 0.42;
      ctx.moveTo(cx, h * 0.74);
      ctx.lineTo(cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92 + (h * 0.74 - cy) * 0.2);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  });

/** A heart-shaped leaf with pinnate veins, the hydrangea's and the sunflower's; the stem sits in the notch at the bottom. */
export const heartLeaf = (color = '#3f7e2c', vein = '#9ccc66'): THREE.CanvasTexture =>
  card(64, 64, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(w / 2, 2);
    ctx.bezierCurveTo(w * 0.95, h * 0.2, w * 0.98, h * 0.6, w / 2, h - 2);
    ctx.bezierCurveTo(w * 0.02, h * 0.6, w * 0.05, h * 0.2, w / 2, 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.moveTo(w / 2 - 7, h);
    ctx.lineTo(w / 2, h * 0.82);
    ctx.lineTo(w / 2 + 7, h);
    ctx.closePath();
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    veins(ctx, w / 2, h * 0.84, 4, vein, 5, 18);
  });

/** A cabbage leaf: broad, blue-green, with wide pale veins and a frilled edge. */
export const cabbageLeaf = (color = '#7fae6a', vein = '#dcecc4'): THREE.CanvasTexture =>
  card(64, 64, (ctx, w, h) => {
    const cx = w / 2, cy = h * 0.48, r = w * 0.47;
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i <= 96; i++) {
      const a = (i / 96) * Math.PI * 2;
      const rr = r * (1 + 0.05 * Math.sin(a * 11) + 0.03 * Math.sin(a * 23 + 1));
      const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr * 1.04;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    // a paler bloom toward the heart
    const g = ctx.createRadialGradient(cx, h * 0.8, 2, cx, h * 0.8, r * 1.2);
    g.addColorStop(0, 'rgba(230,240,200,0.3)');
    g.addColorStop(1, 'rgba(230,240,200,0)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = vein;
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(cx, h - 2);
    ctx.lineTo(cx, 6);
    for (let i = 0; i < 4; i++) {
      const y = h * 0.78 - i * h * 0.16;
      ctx.moveTo(cx, y);
      ctx.quadraticCurveTo(cx + 12, y - 8, cx + 24 - i * 3, y - 16);
      ctx.moveTo(cx, y);
      ctx.quadraticCurveTo(cx - 12, y - 8, cx - 24 + i * 3, y - 16);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  });

/** An ivy leaf: three lobes and a point, dark with pale veins; stem at the bottom. */
export const ivyLeaf = (color = '#2f6a22', vein = '#9ccc66'): THREE.CanvasTexture =>
  card(64, 64, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(w / 2, 2);
    ctx.quadraticCurveTo(w * 0.62, h * 0.3, w * 0.7, h * 0.3);
    ctx.quadraticCurveTo(w * 0.98, h * 0.2, w * 0.95, h * 0.5);
    ctx.quadraticCurveTo(w * 0.9, h * 0.8, w * 0.62, h * 0.84);
    ctx.lineTo(w / 2, h - 2);
    ctx.lineTo(w * 0.38, h * 0.84);
    ctx.quadraticCurveTo(w * 0.1, h * 0.8, w * 0.05, h * 0.5);
    ctx.quadraticCurveTo(w * 0.02, h * 0.2, w * 0.3, h * 0.3);
    ctx.quadraticCurveTo(w * 0.38, h * 0.3, w / 2, 2);
    ctx.fill();
    ctx.strokeStyle = vein;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(w / 2, h - 4);
    ctx.lineTo(w / 2, 6);
    ctx.moveTo(w / 2, h * 0.7);
    ctx.lineTo(w * 0.88, h * 0.42);
    ctx.moveTo(w / 2, h * 0.7);
    ctx.lineTo(w * 0.12, h * 0.42);
    ctx.stroke();
    ctx.globalAlpha = 1;
  });

/** A potato leaf: a stalk with pairs of leaflets and one at the tip; stem at the bottom. */
export const pinnateLeaf = (color = '#2f6a22', vein = '#86b85a'): THREE.CanvasTexture =>
  card(64, 64, (ctx, w, h) => {
    ctx.strokeStyle = vein;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w / 2, h - 2);
    ctx.lineTo(w / 2, 10);
    ctx.stroke();
    ctx.fillStyle = color;
    const leaflet = (x: number, y: number, a: number, s: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.9, s * 0.62, s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    for (let i = 0; i < 3; i++) {
      const y = h * 0.82 - i * h * 0.24, s = 11 - i;
      leaflet(w / 2, y, -0.95, s);
      leaflet(w / 2, y, 0.95, s);
    }
    leaflet(w / 2, 22, 0, 12);
  });

/**
 * A fern frond: a midrib with pairs of leaflets up it, each a tapered oval leaning toward the
 * tip, short at the stem, longest a third of the way up and dwindling to a point. Stem at the bottom.
 */
export const fernFrond = (color = '#3f7a2a', rib = '#8fc060'): THREE.CanvasTexture =>
  card(32, 96, (ctx, w, h) => {
    ctx.strokeStyle = rib;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(w / 2, h - 1);
    ctx.lineTo(w / 2, 5);
    ctx.stroke();
    ctx.fillStyle = color;
    const pairs = 15;
    for (let i = 0; i < pairs; i++) {
      const t = i / pairs;
      const y = h - 9 - t * (h - 16);
      const len = (w / 2 - 1.5) * Math.min(1, 0.45 + t * 2.6) * (1 - t * 0.82);
      [-1, 1].forEach((side) => {
        ctx.beginPath();
        ctx.ellipse(w / 2 + (side * len) / 2, y - len * 0.28, len / 2, 2.1 - t * 0.6, -side * 0.5, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    ctx.beginPath();
    ctx.ellipse(w / 2, 6, 1.6, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  });

/** A patch of moss for a wall: a soft-edged irregular blob, darker at its heart, speckled with a fuzz of paler growth; clear round it. */
export const mossPatch = (color = '#2e4a1c', edge = '#4b6f2a'): THREE.CanvasTexture =>
  card(64, 64, (ctx, w, h) => {
    const cx = w / 2, cy = h / 2;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      for (let i = 0; i <= 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        const r = (w * 0.44 - k * 7) * (1 + 0.14 * Math.sin(a * 3 + k) + 0.08 * Math.sin(a * 7 + k * 2));
        const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = k === 0 ? edge : color;
      ctx.globalAlpha = k === 0 ? 0.5 : k === 1 ? 0.8 : 1;
      ctx.fill();
    }
    for (let i = 0; i < 140; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * w * 0.46;
      ctx.fillStyle = Math.random() < 0.5 ? edge : '#7a9a3a';
      ctx.globalAlpha = 0.45;
      ctx.fillRect(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1.5, 1.5);
    }
    ctx.globalAlpha = 1;
  });

/** One petal, white, lit at the edge and deeper at its base, for the material to tint: the stem end is at the bottom. */
export const petalCard = (): THREE.CanvasTexture =>
  card(32, 48, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, h, 0, 0);
    g.addColorStop(0, '#c89090');
    g.addColorStop(0.35, '#f4e6e6');
    g.addColorStop(1, '#ffffff');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(w / 2, h - 1);
    ctx.bezierCurveTo(w * 1.05, h * 0.7, w * 1.02, h * 0.1, w * 0.62, 3);
    ctx.quadraticCurveTo(w / 2, 7, w * 0.38, 3);
    ctx.bezierCurveTo(-w * 0.02, h * 0.1, -w * 0.05, h * 0.7, w / 2, h - 1);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = -1; i <= 1; i++) {
      ctx.moveTo(w / 2, h - 4);
      ctx.lineTo(w / 2 + i * 7, 10);
    }
    ctx.stroke();
  });

/** A single hydrangea floret: four round petals and an eye, white, for the material to tint. */
export const floretCard = (): THREE.CanvasTexture =>
  card(32, 32, (ctx, w, h) => {
    ctx.fillStyle = '#f0f0f0';
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      ctx.beginPath();
      ctx.ellipse(w / 2 + Math.cos(a) * 8, h / 2 + Math.sin(a) * 8, 7.5, 6, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c8c8d8';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 1.5, 0, Math.PI * 2);
    ctx.fill();
  });

/** The inside of a foxglove bell: white, with dark-ringed spots toward the mouth (the top of the card). */
export const bellSpots = (): THREE.CanvasTexture => {
  const tex = canvasTexture(64, 64, (ctx, w, h) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    const g = ctx.createLinearGradient(0, h, 0, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(255,245,240,0.6)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      const x = rnd() * w, y = h * 0.52 - rnd() * h * 0.5, r = 1.6 + rnd() * 1.6;
      ctx.fillStyle = '#5a1030';
      ctx.beginPath();
      ctx.arc(x, y, r + 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f8f0f4';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 1);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
};

/**
 * The skin of a foxglove bell in its own colour, two halves side by side: the left half is the
 * outside, plain and a shade deeper toward the base; the right half is the inside, where the
 * throat pales toward the mouth (the top of the card) and carries a dozen soft maroon freckles
 * that thin out toward the lip. The bell's shader picks the half by which face it is drawing.
 */
export const bellThroat = (color: string): THREE.CanvasTexture => {
  const base = new THREE.Color(color);
  const deep = base.clone().multiplyScalar(0.78).getStyle();
  const lip = base.clone().lerp(new THREE.Color('#ffffff'), 0.18).getStyle();
  const throat = base.clone().lerp(new THREE.Color('#fbf2ea'), 0.82).getStyle();
  const tex = canvasTexture(128, 64, (ctx, w, h) => {
    const half = w / 2;
    // the outside: a gradient from the deeper base to a paler lip
    const out = ctx.createLinearGradient(0, h, 0, 0);
    out.addColorStop(0, deep);
    out.addColorStop(0.45, base.getStyle());
    out.addColorStop(1, lip);
    ctx.fillStyle = out;
    ctx.fillRect(0, 0, half, h);
    // the inside: the colour deep in the tube, pale from halfway to the mouth, the rim coloured again
    const inn = ctx.createLinearGradient(0, h, 0, 0);
    inn.addColorStop(0, deep);
    inn.addColorStop(0.38, base.getStyle());
    inn.addColorStop(0.58, throat);
    inn.addColorStop(0.93, throat);
    inn.addColorStop(1, lip);
    ctx.fillStyle = inn;
    ctx.fillRect(half, 0, half, h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(half, 0, half, h);
    ctx.clip();
    for (let i = 0; i < 13; i++) {
      const v = 0.56 + rnd() * 0.36;
      const x = half + rnd() * half, y = h * (1 - v), r = 1.7 + rnd() * 1.0;
      // fewer and fainter toward the lip; each freckle is a soft dot on a faint pale halo
      const fade = 1 - (v - 0.56) / 0.36;
      const a = 0.45 + fade * 0.5;
      // drawn thrice so the pattern wraps round the bell without a seam
      for (const dx of [-half, 0, half]) {
        const halo = ctx.createRadialGradient(x + dx, y, 0, x + dx, y, r + 1.6);
        halo.addColorStop(0, 'rgba(255,255,255,' + (0.3 * a).toFixed(2) + ')');
        halo.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = halo;
        ctx.fillRect(x + dx - r - 2, y - r - 2, r * 2 + 4, r * 2 + 4);
        const dot = ctx.createRadialGradient(x + dx, y, 0, x + dx, y, r);
        dot.addColorStop(0, 'rgba(96,20,52,' + a.toFixed(2) + ')');
        dot.addColorStop(0.6, 'rgba(96,20,52,' + (a * 0.8).toFixed(2) + ')');
        dot.addColorStop(1, 'rgba(96,20,52,0)');
        ctx.fillStyle = dot;
        ctx.fillRect(x + dx - r, y - r, r * 2, r * 2);
      }
    }
    ctx.restore();
  }, 1);
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
};

/** A lavender spike: small purple florets stacked up a grey-green stalk, tapering; stalk at the bottom. */
export const spikeCard = (): THREE.CanvasTexture =>
  card(16, 64, (ctx, w, h) => {
    ctx.strokeStyle = '#8aa082';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(w / 2, h);
    ctx.lineTo(w / 2, 14);
    ctx.stroke();
    for (let i = 0; i < 9; i++) {
      const y = h * 0.68 - i * 4.4, s = 3.4 - i * 0.22;
      ctx.fillStyle = i % 2 ? '#8a68c0' : '#7a56b0';
      ctx.beginPath();
      ctx.ellipse(w / 2 - s * 0.9, y, s * 0.9, s * 0.65, 0.4, 0, Math.PI * 2);
      ctx.ellipse(w / 2 + s * 0.9, y + 1.5, s * 0.9, s * 0.65, -0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#9a80cc';
    ctx.beginPath();
    ctx.ellipse(w / 2, 10, 2.2, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  });

/** A clump of reed for the shore: tall blades fanning from the base and one bulrush head. */
export const reedCard = (): THREE.CanvasTexture =>
  card(64, 256, (ctx, w, h) => {
    const blade = (x0: number, x1: number, top: number, width: number, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x0 - width, h);
      ctx.quadraticCurveTo(x0 + (x1 - x0) * 0.3 - width * 0.5, h * 0.55, x1, top);
      ctx.quadraticCurveTo(x0 + (x1 - x0) * 0.3 + width * 0.5, h * 0.55, x0 + width, h);
      ctx.fill();
    };
    blade(w * 0.5, w * 0.1, h * 0.22, 3.2, '#5f8a3a');
    blade(w * 0.52, w * 0.9, h * 0.3, 3.0, '#6f9a44');
    blade(w * 0.48, w * 0.3, h * 0.05, 2.6, '#7aa850');
    blade(w * 0.5, w * 0.68, h * 0.12, 2.4, '#88b058');
    // the bulrush: a straight stem and a brown velvet head
    ctx.strokeStyle = '#8a9a50';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h);
    ctx.lineTo(w * 0.58, h * 0.1);
    ctx.stroke();
    ctx.fillStyle = '#5a3a1e';
    ctx.beginPath();
    ctx.roundRect(w * 0.58 - 2.5, h * 0.1, 5, h * 0.1, 2.5);
    ctx.fill();
    ctx.strokeStyle = '#8a9a50';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(w * 0.58, h * 0.1);
    ctx.lineTo(w * 0.6, h * 0.04);
    ctx.stroke();
  });

/**
 * Relief for a painted texture: a normal map made from its brightness, so bricks stand out of
 * their mortar, grain runs along a plank and plaster has a tooth, all of it catching the light.
 * `invert` makes dark parts the high ones; `strength` is how deep the relief reads.
 */
export const normalFrom = (tex: THREE.CanvasTexture, strength = 2, invert = false, blur = 1): THREE.CanvasTexture => {
  const src = tex.image as HTMLCanvasElement;
  const w = src.width, h = src.height;
  const sctx = src.getContext('2d')!;
  const data = sctx.getImageData(0, 0, w, h).data;
  const height = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const l = (data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11) / 255;
    height[i] = invert ? 1 - l : l;
  }
  // a little blur so the relief is soft, as plaster and stone are
  const at = (x: number, y: number) => height[((y + h) % h) * w + ((x + w) % w)];
  const soft = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let sum = 0, n = 0;
    for (let dy = -blur; dy <= blur; dy++) for (let dx = -blur; dx <= blur; dx++) { sum += at(x + dx, y + dy); n++; }
    soft[y * w + x] = sum / n;
  }
  const sat = (x: number, y: number) => soft[((y + h) % h) * w + ((x + w) % w)];
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const octx = out.getContext('2d')!;
  const img = octx.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (sat(x + 1, y) - sat(x - 1, y)) * strength;
    const dy = (sat(x, y + 1) - sat(x, y - 1)) * strength;
    const len = Math.hypot(dx, dy, 1);
    const i = (y * w + x) * 4;
    img.data[i] = ((-dx / len) * 0.5 + 0.5) * 255;
    img.data[i + 1] = ((dy / len) * 0.5 + 0.5) * 255;
    img.data[i + 2] = ((1 / len) * 0.5 + 0.5) * 255;
    img.data[i + 3] = 255;
  }
  octx.putImageData(img, 0, 0);
  const n = new THREE.CanvasTexture(out);
  n.wrapS = n.wrapT = THREE.RepeatWrapping;
  n.repeat.copy(tex.repeat);
  n.anisotropy = 4;
  return n;
};

/** A woven cloth for cushions and chairs: a fine twill with a little colour noise. */
export const weave = (color: string): THREE.CanvasTexture =>
  canvasTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) {
      for (let x = 0; x < w; x += 2) {
        const k = ((x + y) / 2) % 2 ? 0.08 : -0.06;
        ctx.fillStyle = `rgba(${k > 0 ? 255 : 0},${k > 0 ? 255 : 0},${k > 0 ? 255 : 0},${Math.abs(k)})`;
        ctx.fillRect(x, y, 2, 2);
      }
    }
    grain(ctx, w, h, 1500, 0.08);
  }, 6);

/** Rough-sawn wood for fences and posts: grey, split, mossy at the foot. */
export const roughWood = (): THREE.CanvasTexture =>
  canvasTexture(128, 256, (ctx, w, h) => {
    ctx.fillStyle = '#8a8468';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 24; i++) {
      ctx.strokeStyle = `rgba(40,35,25,${0.1 + rnd() * 0.25})`;
      ctx.lineWidth = 1 + rnd() * 2;
      ctx.beginPath();
      const x = rnd() * w;
      ctx.moveTo(x, 0);
      ctx.lineTo(x + (rnd() - 0.5) * 8, h);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(70,110,50,0.35)';
    for (let i = 0; i < 30; i++) ctx.fillRect(rnd() * w, h * 0.75 + rnd() * h * 0.25, 2 + rnd() * 4, 1 + rnd() * 3);
    grain(ctx, w, h, 2500, 0.1);
  }, 1);

/** A small flower for the lawn: a bloom on a clear ground, drawn as a card; petals and heart to taste. */
export const lawnFlower = (color: string, petals = 6, heart = '#f2d060', petalLength = 6): THREE.CanvasTexture => {
  const tex = canvasTexture(32, 32, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = color;
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(w / 2 + Math.cos(a) * 8, h / 2 + Math.sin(a) * 8, petalLength, Math.min(4, 11 / petals + 2), a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = heart;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
  }, 1);
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
};

/** The dirt of the ground where grass thins: brown with pebbles and roots, for a detail layer. */
export const groundDetail = (): THREE.CanvasTexture =>
  canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#7a8a4a';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = `rgba(${90 + rnd() * 60},${110 + rnd() * 60},${40 + rnd() * 30},${0.2 + rnd() * 0.3})`;
      ctx.beginPath();
      ctx.ellipse(rnd() * w, rnd() * h, 8 + rnd() * 30, 6 + rnd() * 20, rnd() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    grain(ctx, w, h, 5000, 0.08, 2);
  }, 1);

/** A small random of its own, so a texture added later does not reshuffle the ones made after it. */
const localRnd = (seed: number): (() => number) => {
  let v = seed;
  return () => {
    v = (v * 16807 + 11) % 2147483647;
    return (v & 0x7fffffff) / 2147483647;
  };
};

/** Smooth lime plaster for the inside of the hole: cream, with a soft warm drift and faint trowel sweeps. */
export const limePlaster = (base = '#e9dcc2'): THREE.CanvasTexture =>
  canvasTexture(512, 512, (ctx, w, h) => {
    const r = localRnd(31);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    // broad soft drifts of warmth, a hand span and larger, wrapped so the tile has no seam
    for (let i = 0; i < 18; i++) {
      const x = r() * w, y = r() * h, rad = 60 + r() * 140;
      const grd = ctx.createRadialGradient(x, y, 0, x, y, rad);
      grd.addColorStop(0, r() < 0.5 ? 'rgba(150,110,60,0.05)' : 'rgba(255,255,245,0.05)');
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grd;
      [[0, 0], [-w, 0], [w, 0], [0, -h], [0, h]].forEach(([ox, oy]) => ctx.fillRect(x - rad + ox, y - rad + oy, rad * 2, rad * 2));
    }
    // trowel sweeps: faint arcs, as a plasterer leaves them
    ctx.lineCap = 'round';
    for (let i = 0; i < 70; i++) {
      const x = r() * w, y = r() * h, rad = 30 + r() * 70, a0 = r() * Math.PI * 2;
      ctx.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(90,60,30,0.035)';
      ctx.lineWidth = 2 + r() * 5;
      ctx.beginPath();
      ctx.arc(x, y, rad, a0, a0 + 0.6 + r() * 0.9);
      ctx.stroke();
    }
    for (let i = 0; i < 9000; i++) {
      const v = Math.floor(r() * 255);
      ctx.fillStyle = `rgba(${v},${v},${v},0.03)`;
      ctx.fillRect(r() * w, r() * h, 1, 1);
    }
  }, 2);

/** Small old brick for the hearth and the range: muted, close-set, with dark mortar. */
export const brickIndoor = (repeat = 2): THREE.CanvasTexture =>
  canvasTexture(256, 256, (ctx, w, h) => {
    const r = localRnd(57);
    ctx.fillStyle = '#4a3a32';
    ctx.fillRect(0, 0, w, h);
    const bh = 16, bw = 40;
    const tones = ['#7a3a2e', '#84443a', '#6e3328', '#8a4a3c', '#74392d'];
    for (let row = 0; row < h / bh; row++) {
      const off = row % 2 ? bw / 2 : 0;
      for (let col = -1; col < w / bw + 1; col++) {
        ctx.fillStyle = tones[Math.floor(r() * tones.length)];
        ctx.fillRect(col * bw + off + 1.5, row * bh + 1.5, bw - 3, bh - 3);
        ctx.fillStyle = 'rgba(0,0,0,0.15)';
        ctx.fillRect(col * bw + off + 1.5, row * bh + bh - 3.5, bw - 3, 2);
      }
    }
    for (let i = 0; i < 2500; i++) {
      const v = Math.floor(r() * 255);
      ctx.fillStyle = `rgba(${v},${v},${v},0.07)`;
      ctx.fillRect(r() * w, r() * h, 1, 1);
    }
  }, repeat);

/** A long runner for the halls: a brick-red field with a cream border and a ladder of diamonds down it. */
export const runnerRug = (): THREE.CanvasTexture =>
  canvasTexture(256, 1024, (ctx, w, h) => {
    const r = localRnd(83);
    ctx.fillStyle = '#e4d6b4';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#7a2e22';
    ctx.fillRect(22, 22, w - 44, h - 44);
    ctx.strokeStyle = '#2f5a3a';
    ctx.lineWidth = 4;
    ctx.strokeRect(34, 34, w - 68, h - 68);
    for (let i = 0; i < 9; i++) {
      const y = 90 + i * 106, cx = w / 2;
      ctx.fillStyle = '#e4d6b4';
      ctx.beginPath();
      ctx.moveTo(cx, y - 40); ctx.lineTo(cx + 44, y); ctx.lineTo(cx, y + 40); ctx.lineTo(cx - 44, y); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#2f5a3a';
      ctx.beginPath();
      ctx.moveTo(cx, y - 22); ctx.lineTo(cx + 24, y); ctx.lineTo(cx, y + 22); ctx.lineTo(cx - 24, y); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#d9b24a';
      ctx.beginPath();
      ctx.arc(cx, y, 6, 0, Math.PI * 2);
      ctx.fill();
      [-1, 1].forEach((s) => {
        ctx.beginPath();
        ctx.moveTo(cx + s * 78, y - 12); ctx.lineTo(cx + s * 90, y); ctx.lineTo(cx + s * 78, y + 12); ctx.lineTo(cx + s * 66, y); ctx.closePath();
        ctx.fill();
      });
    }
    // the fringe at both ends
    ctx.strokeStyle = '#d8ccb0';
    ctx.lineWidth = 2;
    for (let x = 26; x < w - 24; x += 6) {
      ctx.beginPath(); ctx.moveTo(x, 2); ctx.lineTo(x + 1, 20); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, h - 20); ctx.lineTo(x + 1, h - 2); ctx.stroke();
    }
    for (let i = 0; i < 6000; i++) {
      const v = Math.floor(r() * 255);
      ctx.fillStyle = `rgba(${v},${v},${v},0.08)`;
      ctx.fillRect(r() * w, r() * h, 2, 2);
    }
  }, 1);

/** A small painting to hang: a view of the Shire in the manner of a parlour watercolour. */
export const painting = (kind: 'hill' | 'water' | 'tree' | 'lane'): THREE.CanvasTexture =>
  canvasTexture(192, 144, (ctx, w, h) => {
    const r = localRnd(kind.length * 11 + kind.charCodeAt(0));
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.6);
    sky.addColorStop(0, '#9fb4cf');
    sky.addColorStop(1, '#e8d6b0');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    // far hills, two ranges, then the near field
    ctx.fillStyle = '#8fa07a';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.5);
    for (let x = 0; x <= w; x += 16) ctx.lineTo(x, h * 0.45 + Math.sin(x * 0.05 + 1) * 8 + r() * 3);
    ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#6f9a4a';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.62);
    for (let x = 0; x <= w; x += 16) ctx.lineTo(x, h * 0.6 + Math.cos(x * 0.04) * 10);
    ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5c8a3c';
    ctx.fillRect(0, h * 0.78, w, h * 0.22);
    if (kind === 'water') {
      ctx.fillStyle = '#7f9fb8';
      ctx.beginPath();
      ctx.ellipse(w * 0.55, h * 0.8, w * 0.4, h * 0.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6a5a42';
      ctx.fillRect(w * 0.7, h * 0.56, 22, 26);
      ctx.fillStyle = '#4a3a2a';
      ctx.beginPath(); ctx.moveTo(w * 0.7 - 4, h * 0.56); ctx.lineTo(w * 0.7 + 11, h * 0.46); ctx.lineTo(w * 0.7 + 26, h * 0.56); ctx.closePath(); ctx.fill();
    }
    if (kind === 'hill') {
      ctx.fillStyle = '#4f7a35';
      ctx.beginPath(); ctx.ellipse(w * 0.5, h * 0.72, w * 0.32, h * 0.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3f6b2a';
      ctx.beginPath(); ctx.arc(w * 0.5, h * 0.78, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e3c070';
      ctx.beginPath(); ctx.arc(w * 0.5, h * 0.78, 1.5, 0, Math.PI * 2); ctx.fill();
    }
    if (kind === 'tree' || kind === 'hill') {
      const tx = kind === 'tree' ? w * 0.45 : w * 0.5, ty = kind === 'tree' ? h * 0.7 : h * 0.55;
      ctx.fillStyle = '#5a3f28';
      ctx.fillRect(tx - 3, ty, 6, kind === 'tree' ? 30 : 14);
      ctx.fillStyle = '#3f6b2a';
      for (let i = 0; i < 7; i++) {
        ctx.beginPath();
        ctx.arc(tx + (r() - 0.5) * 36, ty - 8 - r() * 22, 10 + r() * 8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (kind === 'lane') {
      ctx.fillStyle = '#c9b48a';
      ctx.beginPath();
      ctx.moveTo(w * 0.3, h); ctx.lineTo(w * 0.52, h * 0.62); ctx.lineTo(w * 0.56, h * 0.62); ctx.lineTo(w * 0.78, h); ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#7a6a4a';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(w * 0.2, h * 0.82); ctx.lineTo(w * 0.48, h * 0.66); ctx.stroke();
    }
    // darker corners, and the tooth of the paper
    const vig = ctx.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, w * 0.75);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(60,40,20,0.25)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 1500; i++) {
      const v = Math.floor(r() * 255);
      ctx.fillStyle = `rgba(${v},${v},${v},0.05)`;
      ctx.fillRect(r() * w, r() * h, 1, 1);
    }
  }, 1);

/** A painted portrait: a hobbit bust on a dark ground, in the way of a parlour miniature. */
export const portrait = (skin: string, coat: string, hair: string, collar = '#f0e8d8'): THREE.CanvasTexture =>
  canvasTexture(96, 128, (ctx, w, h) => {
    const bg = ctx.createRadialGradient(w / 2, h * 0.4, 10, w / 2, h * 0.5, w * 0.8);
    bg.addColorStop(0, '#6a5a44');
    bg.addColorStop(1, '#2e2418');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    // shoulders and coat, a collar
    ctx.fillStyle = coat;
    ctx.beginPath();
    ctx.moveTo(6, h); ctx.quadraticCurveTo(w * 0.2, h * 0.68, w * 0.5, h * 0.66); ctx.quadraticCurveTo(w * 0.8, h * 0.68, w - 6, h); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = collar;
    ctx.beginPath();
    ctx.moveTo(w * 0.36, h * 0.66); ctx.lineTo(w * 0.5, h * 0.82); ctx.lineTo(w * 0.64, h * 0.66); ctx.closePath();
    ctx.fill();
    // neck and head
    ctx.fillStyle = skin;
    ctx.fillRect(w * 0.42, h * 0.52, w * 0.16, h * 0.16);
    ctx.beginPath();
    ctx.ellipse(w / 2, h * 0.42, w * 0.2, h * 0.17, 0, 0, Math.PI * 2);
    ctx.fill();
    // curly hair over the brow and round the ears
    ctx.fillStyle = hair;
    for (let i = 0; i < 9; i++) {
      const a = Math.PI + (i / 8) * Math.PI;
      ctx.beginPath();
      ctx.arc(w / 2 + Math.cos(a) * w * 0.19, h * 0.4 + Math.sin(a) * h * 0.15, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    // eyes, a nose, a pleased mouth, and the cheeks of a hobbit who eats well
    ctx.fillStyle = '#2a1a10';
    ctx.beginPath(); ctx.arc(w * 0.44, h * 0.42, 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(w * 0.56, h * 0.42, 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(80,40,20,0.6)';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(w * 0.5, h * 0.43); ctx.lineTo(w * 0.52, h * 0.48); ctx.stroke();
    ctx.beginPath(); ctx.arc(w * 0.5, h * 0.5, 5, 0.2, Math.PI - 0.2); ctx.stroke();
    ctx.fillStyle = 'rgba(220,120,110,0.25)';
    ctx.beginPath(); ctx.arc(w * 0.4, h * 0.48, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(w * 0.6, h * 0.48, 4, 0, Math.PI * 2); ctx.fill();
    // the craquelure of age
    ctx.strokeStyle = 'rgba(0,0,0,0.08)';
    ctx.lineWidth = 0.6;
    const r = localRnd(5);
    for (let i = 0; i < 30; i++) {
      const x = r() * w, y = r() * h;
      ctx.beginPath();
      ctx.moveTo(x, y); ctx.lineTo(x + (r() - 0.5) * 20, y + (r() - 0.5) * 20);
      ctx.stroke();
    }
  }, 1);

/** The face of a barometer: a cream dial marked from Stormy round to Dry, the needle on Change. */
export const dialFace = (): THREE.CanvasTexture =>
  canvasTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#efe6cf';
    ctx.beginPath(); ctx.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#3a2a1a';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(w / 2, h / 2, w / 2 - 6, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 40; i++) {
      const a = Math.PI * 0.75 + (i / 39) * Math.PI * 1.5;
      const r0 = i % 5 ? w / 2 - 10 : w / 2 - 14;
      ctx.beginPath();
      ctx.moveTo(w / 2 + Math.cos(a) * r0, h / 2 + Math.sin(a) * r0);
      ctx.lineTo(w / 2 + Math.cos(a) * (w / 2 - 7), h / 2 + Math.sin(a) * (w / 2 - 7));
      ctx.stroke();
    }
    ctx.fillStyle = '#3a2a1a';
    ctx.font = 'italic 9px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Stormy', 26, 92);
    ctx.fillText('Rain', 30, 50);
    ctx.fillText('Change', 64, 30);
    ctx.fillText('Fair', 98, 50);
    ctx.fillText('Dry', 102, 92);
    ctx.font = '7px Georgia, serif';
    ctx.fillText('Hobbiton', 64, 80);
    // the needle, and the brass pin it turns on
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(w / 2, h / 2 + 10); ctx.lineTo(w / 2 + 2, h / 2 - 44); ctx.stroke();
    ctx.fillStyle = '#c9a03a';
    ctx.beginPath(); ctx.arc(w / 2, h / 2, 4, 0, Math.PI * 2); ctx.fill();
  }, 1);
