// Looks at a few spots in real Chrome (gpu), at desktop and phone size.
import { chromium } from '@playwright/test';
const out = process.argv[2];
const browser = await chromium.launch({ headless: false, channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
await page.goto('http://localhost:5520/');
await page.waitForFunction(() => !!window.bagEnd);
await page.waitForTimeout(5000);
await page.screenshot({ path: `${out}/01-title.png` });
await page.click('#go');
await page.waitForTimeout(800);
const shot = async (name, x, z, yaw, pitch = 0) => {
  await page.evaluate(([x, z, yaw, pitch]) => bagEnd.teleport(x, z, yaw, pitch), [x, z, yaw, pitch]);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/${name}.png` });
};
await shot('02-bedroom', -4.7, -7.2, 0, -0.05);
await shot('03-bath', 3.9, -7.0, 0, -0.1);
await page.evaluate(() => bagEnd.enter('garden'));
await page.waitForTimeout(4000);
await shot('04-door', 0.5, 5.5, 0, 0.08);
await shot('05-front-wide', -6, 12, 0, 0.12);
await shot('06-front-west', -14, 5, 0.3, 0.1);
await shot('07-door-close', 1.2, 2.2, 0.2, 0.15);
await shot('08-beds', -2.8, 4.5, 0.15, -0.05);
await page.evaluate(() => bagEnd.applyLight('night'));
await shot('09-night', -3, 9, 0.1, 0.1);
await browser.close();
