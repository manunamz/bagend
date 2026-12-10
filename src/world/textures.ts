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

/** Field stone, for the garden walls. */
export const stone = (repeat = 2): THREE.CanvasTexture =>
  canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#7d7566';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      const g = 110 + rnd() * 60;
      ctx.fillStyle = `rgb(${g + 10},${g},${g - 15})`;
      ctx.beginPath();
      ctx.ellipse(rnd() * w, rnd() * h, 14 + rnd() * 22, 9 + rnd() * 14, rnd() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    grain(ctx, w, h, 3000, 0.1);
  }, repeat);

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

/** What you see through the study window: sky, the far hills and the Party Tree. */
export const windowView = (sky: string, hill: string, far: string): THREE.CanvasTexture =>
  canvasTexture(256, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, sky);
    g.addColorStop(0.6, far);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = hill;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.62);
    ctx.bezierCurveTo(w * 0.3, h * 0.5, w * 0.6, h * 0.7, w, h * 0.58);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.arc(w * 0.62, h * 0.55, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(w * 0.615, h * 0.55, 3, 20);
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

/** Fitted field stone laid in courses, as on the front of Bag End. */
export const fittedStone = (repeat = 2): THREE.CanvasTexture =>
  canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#8a8070';
    ctx.fillRect(0, 0, w, h);
    const rows = 5;
    for (let r = 0; r < rows; r++) {
      let x = r % 2 ? -20 : 0;
      const y = (r / rows) * h;
      while (x < w) {
        const sw = 34 + rnd() * 40, sh = h / rows - 5;
        const g = 125 + rnd() * 55;
        ctx.fillStyle = `rgb(${g + 6},${g},${g - 10})`;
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

/** Herringbone parquet, as in the parlour at Bag End: short blocks laid in zigzag courses. */
export const parquet = (repeat = 2): THREE.CanvasTexture =>
  canvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#6a4424';
    ctx.fillRect(0, 0, w, h);
    const bw = 64, bh = 20;
    const tones = ['#9c6a3a', '#8a5c30', '#a87642', '#7e5229', '#b08048'];
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(Math.PI / 4);
    for (let row = -14; row < 14; row++) {
      for (let col = -10; col < 10; col++) {
        const x = col * bw, y = row * bh * 2 + (col % 2 ? 0 : bh);
        ctx.fillStyle = tones[Math.floor(rnd() * tones.length)];
        ctx.fillRect(x + 1, y + 1, bw - 2, bh - 2);
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        for (let g = 0; g < 3; g++) ctx.fillRect(x + 4, y + 4 + g * 6 + rnd() * 2, bw - 8, 1);
        // the next course runs the other way
        ctx.save();
        ctx.translate(x + bw / 2, y + bh * 1.5);
        ctx.rotate(Math.PI / 2);
        ctx.fillStyle = tones[Math.floor(rnd() * tones.length)];
        ctx.fillRect(-bw / 2 + 1, -bh / 2 + 1, bw - 2, bh - 2);
        ctx.restore();
      }
    }
    ctx.restore();
    grain(ctx, w, h, 5000, 0.05);
  }, repeat);

/** Terracotta tiles for the entrance hall and the kitchen. */
export const tiles = (repeat = 2): THREE.CanvasTexture =>
  canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#5a4a3a';
    ctx.fillRect(0, 0, w, h);
    const n = 4, t = w / n;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const g = 0.9 + rnd() * 0.2;
      ctx.fillStyle = `rgb(${Math.round(160 * g)},${Math.round(92 * g)},${Math.round(58 * g)})`;
      ctx.fillRect(c * t + 3, r * t + 3, t - 6, t - 6);
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(c * t + 3, r * t + 3, t - 6, 4);
    }
    grain(ctx, w, h, 3000, 0.08, 2);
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
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(w / 2, 4);
    ctx.lineTo(w / 2, h - 4);
    for (let i = 1; i < 5; i++) {
      ctx.moveTo(w / 2, 8 + i * 10);
      ctx.lineTo(w / 2 + 12, 4 + i * 10);
      ctx.moveTo(w / 2, 8 + i * 10);
      ctx.lineTo(w / 2 - 12, 4 + i * 10);
    }
    ctx.stroke();
  }, 1);
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
};
