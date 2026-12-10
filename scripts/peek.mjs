// Looks at a few spots in real Chrome (gpu), at desktop and phone size.
import { chromium } from '@playwright/test';
const out = process.argv[2];
const browser = await chromium.launch({ headless: false, channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
await page.goto('http://localhost:5520/');
await page.waitForFunction(() => !!window.bagEnd);
await page.click('#go');
await page.waitForTimeout(3500);
const shot = async (name, x, z, yaw, pitch = 0) => {
  await page.evaluate(([x, z, yaw, pitch]) => bagEnd.teleport(x, z, yaw, pitch), [x, z, yaw, pitch]);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/${name}.png` });
};
const fps = async (label) => {
  const r = await page.evaluate(() => new Promise((done) => { const f0 = bagEnd.frames; setTimeout(() => done(bagEnd.frames - f0), 2000); }));
  console.log(label, 'fps', (r / 2).toFixed(0));
};
await shot('q1-parlour', -3.2, -2.5, Math.PI / 2, 0.0);
await shot('q2-fire-close', -5.7, -2.6, Math.PI, 0.05);
await shot('q3-hall', 0.6, -2.3, Math.PI / 2 + 0.3, 0.05);
await shot('q4-kitchen', -14.9, -2.5, Math.PI / 2, 0.05);
await fps('inside');
await page.evaluate(() => bagEnd.enter('garden'));
await page.waitForTimeout(4000);
await shot('q5-front', 0.5, 6.5, 0, 0.05);
await shot('q6-path', 0.6, 4.0, 0, -0.5);
await shot('q7-lane', -4, 11, Math.PI - 0.8, -0.1);
await shot('q8-lawn', -8, 6, Math.PI + 0.5, -0.3);
await shot('q9-hedge', -19, 4, -Math.PI / 2, -0.05);
await fps('garden');
await browser.close();
