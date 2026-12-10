// Flicker test in real Chrome: with time frozen, two consecutive frames of a still view must be
// the same picture. Where they differ, two surfaces are fighting for the same depth.
import { execFileSync } from 'node:child_process';
import { chromium } from '@playwright/test';
const out = process.argv[2];
const browser = await chromium.launch({ headless: false, channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:5520/');
await page.waitForFunction(() => !!window.bagEnd);
await page.waitForTimeout(3500);
const check = async (name) => {
  await page.evaluate(() => { bagEnd.freeze = true; });
  await page.waitForTimeout(250);
  const a = `${out}/${name}-a.png`, b = `${out}/${name}-b.png`;
  await page.screenshot({ path: a });
  // a nudge of a millimetre: real surfaces barely move, fighting surfaces flip
  await page.evaluate(() => { const p = bagEnd.player; p.position.x += 0.001; p.position.z += 0.0007; p.yaw += 0.00015; });
  await page.waitForTimeout(80);
  await page.screenshot({ path: b });
  const psnr = execFileSync('ffmpeg', ['-i', a, '-i', b, '-lavfi', 'psnr', '-f', 'null', '-'], { stdio: ['ignore', 'pipe', 'pipe'] }).toString();
  const line = execFileSync('sh', ['-c', `ffmpeg -i ${a} -i ${b} -lavfi psnr -f null - 2>&1 | grep -o 'average:[^ ]*'`]).toString().trim();
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', a, '-i', b, '-filter_complex', 'blend=all_mode=difference,eq=brightness=0.3:contrast=6', `${out}/${name}-diff.png`]);
  console.log(name, line || 'identical');
  await page.evaluate(() => { bagEnd.freeze = false; });
};
await page.click('#go');
await page.waitForTimeout(800);
await page.evaluate(() => bagEnd.teleport(1.4, -5.6, Math.PI - 0.6, 0.05));
await page.waitForTimeout(300);
await check('hall-map');
await page.evaluate(() => bagEnd.teleport(1.4, -2.0, Math.PI, 0));
await page.waitForTimeout(300);
await check('study');
await page.evaluate(() => bagEnd.enter('garden'));
// let the toasts go by
await page.waitForTimeout(5000);
await page.evaluate(() => bagEnd.teleport(0.5, 8.5, 0, 0.08));
await page.waitForTimeout(300);
await check('garden-front');
await page.evaluate(() => bagEnd.teleport(-6, 8, Math.PI - 0.6, 0.0));
await page.waitForTimeout(300);
await check('garden-field');
await browser.close();
