// Records the demo video: drives the real app in a headed Chromium (so the gpu renders it at speed),
// grabs frames with the DevTools screencast, and cuts them together with short crossfades.
//   node scripts/demo.mjs            -> media/demo.mp4 and media/demo.webp
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const work = 'media/.demo';
rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });

const browser = await chromium.launch({ headless: false, channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required', '--hide-scrollbars'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5, colorScheme: 'dark' });
const page = await context.newPage();
await page.goto('http://localhost:5520/');
await page.waitForFunction(() => !!window.bagEnd);
// a fresh visit: no remembered settings or page
await page.evaluate(() => localStorage.clear());
await page.reload();
await page.waitForFunction(() => !!window.bagEnd);
await page.waitForTimeout(1500);

// a cursor and captions drawn into the page, in its own fonts
await page.evaluate(() => {
  const css = document.createElement('style');
  css.textContent = `
    #demo-cursor { position: fixed; left: 0; top: 0; width: 22px; height: 22px; z-index: 99; pointer-events: none; transform: translate(-2px, -2px); transition: left 0.6s ease, top 0.6s ease; }
    #demo-ripple { position: fixed; width: 44px; height: 44px; margin: -22px; border-radius: 50%; border: 3px solid #ffe6b0; z-index: 98; pointer-events: none; opacity: 0; transform: scale(0.3); }
    #demo-ripple.go { animation: ripple 0.5s ease-out; }
    @keyframes ripple { 0% { opacity: 0.9; transform: scale(0.3); } 100% { opacity: 0; transform: scale(1.4); } }
    #demo-cap { position: fixed; left: 50%; bottom: 60px; transform: translateX(-50%); z-index: 97; text-align: center; color: #f4e8cf; text-shadow: 0 2px 8px rgba(0,0,0,0.8); opacity: 0; transition: opacity 0.4s; pointer-events: none; }
    #demo-cap b { display: block; font-family: 'IM Fell English SC', serif; font-weight: normal; font-size: 54px; line-height: 1; letter-spacing: 0.04em; }
    #demo-cap i { display: block; font-family: 'IM Fell English', serif; font-size: 24px; margin-top: 8px; }
    #demo-end { position: fixed; inset: 0; z-index: 100; display: none; place-items: center; background: #2b1b12; color: #efe0c2; text-align: center; }
    #demo-end img { width: 140px; height: 140px; }
    #demo-end h1 { font-family: 'IM Fell English SC', serif; font-weight: normal; font-size: 72px; margin: 10px 0 0; letter-spacing: 0.04em; }
    #demo-end p { font-family: 'IM Fell English', serif; font-style: italic; font-size: 26px; margin: 6px 0 0; color: #c9a977; }
    .keys, .toast { display: none !important; }
  `;
  document.head.appendChild(css);
  const cursor = document.createElement('div');
  cursor.id = 'demo-cursor';
  cursor.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M4 2l16 9-7 2-4 7z" fill="#fff" stroke="#000" stroke-width="1.5" stroke-linejoin="round"/></svg>';
  document.body.appendChild(cursor);
  const ripple = document.createElement('div');
  ripple.id = 'demo-ripple';
  document.body.appendChild(ripple);
  const cap = document.createElement('div');
  cap.id = 'demo-cap';
  document.body.appendChild(cap);
  const end = document.createElement('div');
  end.id = 'demo-end';
  end.innerHTML = '<div><img src="/logo/logo.svg" alt=""><h1>Bag End</h1><p>A hobbit-hole to sit in, for the Fellowship’s twenty-fifth.</p></div>';
  document.body.appendChild(end);
  window.demo = {
    cursor(x, y) { cursor.style.left = x + 'px'; cursor.style.top = y + 'px'; },
    click(x, y) { ripple.style.left = x + 'px'; ripple.style.top = y + 'px'; ripple.classList.remove('go'); void ripple.offsetWidth; ripple.classList.add('go'); },
    caption(big, small) { cap.innerHTML = big ? `<b>${big}</b><i>${small ?? ''}</i>` : ''; cap.style.opacity = big ? '1' : '0'; },
    hideCursor() { cursor.style.display = 'none'; },
    end() { end.style.display = 'grid'; },
    // turns the view smoothly
    pan(yaw1, pitch1, ms) {
      const p = window.bagEnd.player;
      const yaw0 = p.yaw, pitch0 = p.pitch, t0 = performance.now();
      return new Promise((done) => {
        const step = () => {
          const k = Math.min(1, (performance.now() - t0) / ms);
          const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
          p.yaw = yaw0 + (yaw1 - yaw0) * e;
          p.pitch = pitch0 + (pitch1 - pitch0) * e;
          if (k < 1) requestAnimationFrame(step); else done();
        };
        step();
      });
    },
  };
});

// the screencast: every frame goes into the shot being recorded, with its time
const cdp = await context.newCDPSession(page);
let shot = null;
const shots = [];
cdp.on('Page.screencastFrame', async ({ data, sessionId, metadata }) => {
  if (shot) {
    const file = `${work}/${shot.name}-${String(shot.frames.length).padStart(5, '0')}.jpg`;
    writeFileSync(file, Buffer.from(data, 'base64'));
    shot.frames.push({ file, t: metadata.timestamp });
  }
  await cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
});
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88, everyNthFrame: 1 });

const begin = (name) => { shot = { name, frames: [] }; shots.push(shot); };
const wait = (ms) => page.waitForTimeout(ms);
const demo = (fn, ...args) => page.evaluate(({ fn, args }) => window.demo[fn](...args), { fn, args });
const hook = (fn, ...args) => page.evaluate(({ fn, args }) => window.bagEnd[fn](...args), { fn, args });
const clickAt = async (x, y) => { await demo('cursor', x, y); await wait(700); await demo('click', x, y); await wait(150); };

// 1. the title card: the cursor finds Go in
begin('title');
await demo('cursor', 900, 200);
await wait(1800);
const go = await page.locator('#go').boundingBox();
await clickAt(go.x + go.width / 2, go.y + go.height / 2);
await page.click('#go');
await demo('hideCursor');
await wait(600);

// 2. down the hall
begin('hall');
await demo('caption', 'A hobbit-hole', 'through the round door, into the hall and on into the Hill');
await page.keyboard.down('KeyW');
await wait(2300);
await page.keyboard.up('KeyW');
await wait(300);

// 3. the study: a pan from the fire to the desk
begin('study');
await hook('teleport', -3.4, -2.3, Math.PI * 0.4, -0.02);
await demo('caption', 'The parlour', 'a fire under its hood, two armchairs, the tea table between them');
await wait(800);
await demo('pan', Math.PI * 0.75, -0.06, 3200);
await wait(300);

// 4. the desk and the papers
begin('desk');
await hook('teleport', -22.5, -2.7, Math.PI, -0.5);
await demo('caption', 'The study', 'sit at the desk and read what he left there');
await wait(1200);
await page.keyboard.press('KeyE');
await wait(600);
// if the look missed, sit by the hook so the papers still open
await page.evaluate(() => { if (!window.bagEnd.seated) window.bagEnd.sit('desk'); });
await wait(1500);
await demo('caption', '');
await wait(1500);
for (let i = 0; i < 2; i++) { await page.keyboard.press('ArrowRight'); await wait(1400); }
await page.keyboard.press('Escape');
await wait(1000);

// 5. out of the door: it swings open on the garden itself, then you go through
begin('door');
await hook('teleport', 0.4, -3.2, Math.PI + 0.15, 0);
await demo('caption', 'The round green door', 'opens on the garden, and the garden on the hall');
await hook('doorAjar', true);
await wait(1400);
await demo('pan', Math.PI - 0.1, 0.02, 1400);
await page.keyboard.down('KeyW');
await wait(700);
await page.keyboard.up('KeyW');
await page.evaluate(() => { if (window.bagEnd.room === 'den') window.bagEnd.useDoor(); });
await wait(1700);
await demo('caption', '');
await wait(600);

// 6. the garden
begin('garden');
await demo('caption', 'The garden on the Hill', 'the path, the beds, the Party Field below');
await demo('pan', Math.PI * 0.7, 0.05, 2200);
await page.keyboard.down('KeyW');
await wait(2200);
await page.keyboard.up('KeyW');
await demo('pan', Math.PI * 1.25, 0.0, 1800);
await wait(300);

// 7. the bench
begin('bench');
await hook('teleport', 1.6, 9.0, -0.75, 0);
await demo('caption', 'A pipe on the bench', 'E blows a smoke ring');
await wait(600);
await hook('sit', 'bench');
await wait(1500);
for (let i = 0; i < 3; i++) { await page.keyboard.press('KeyE'); await wait(700); }
await wait(900);
await hook('stand');
// the stand-up glide must finish before the next move, or it lands you back on the bench
await wait(1200);

// 8. night
begin('night');
await hook('applyLight', 'night');
await hook('teleport', -2.5, 7.5, Math.PI + 0.2, 0.08);
await demo('caption', 'After dark', 'lanterns in the Party Tree, fireflies over the beds');
await wait(3000);

// 9. the end card
begin('end');
await demo('caption', '');
await demo('end');
await wait(2600);
shot = null;
await cdp.send('Page.stopScreencast');
await browser.close();

// cut: each shot to a clip at 30 fps from its frame times, then join with 0.3 s crossfades
const clips = [];
for (const s of shots) {
  if (s.frames.length < 2) continue;
  const list = s.frames.map((f, i) => {
    const next = s.frames[i + 1];
    const d = next ? Math.max(0.01, next.t - f.t) : 0.1;
    return `file '${f.file.replace(work + '/', '')}'\nduration ${d.toFixed(4)}`;
  }).join('\n') + `\nfile '${s.frames[s.frames.length - 1].file.replace(work + '/', '')}'\n`;
  writeFileSync(`${work}/${s.name}.txt`, list);
  const out = `${work}/${s.name}.mp4`;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', `${work}/${s.name}.txt`, '-vf', 'fps=30,scale=1920:1080', '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', out]);
  const dur = s.frames[s.frames.length - 1].t - s.frames[0].t + 0.1;
  clips.push({ out, dur });
}
const fade = 0.3;
const inputs = clips.flatMap((c) => ['-i', c.out]);
let filter = '', last = '[0:v]', offset = 0;
for (let i = 1; i < clips.length; i++) {
  offset += clips[i - 1].dur - fade;
  const tag = i === clips.length - 1 ? '[v]' : `[x${i}]`;
  filter += `${last}[${i}:v]xfade=transition=fade:duration=${fade}:offset=${offset.toFixed(3)}${tag};`;
  last = tag;
}
filter = filter.replace(/;$/, '');
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, '-filter_complex', filter, '-map', '[v]', '-c:v', 'libx264', '-crf', '30', '-preset', 'veryslow', '-tune', 'animation', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', 'media/demo.mp4']);
rmSync(`${work}/frames`, { recursive: true, force: true });
mkdirSync(`${work}/frames`);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', 'media/demo.mp4', '-vf', 'fps=10,scale=720:-1:flags=lanczos', `${work}/frames/%05d.png`]);
execFileSync('sh', ['-c', `img2webp -loop 0 -lossy -q 55 -m 6 -d 100 ${work}/frames/*.png -o media/demo.webp`]);
rmSync(work, { recursive: true, force: true });
console.log('media/demo.mp4 and media/demo.webp written');
