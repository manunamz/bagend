// Renders logo/logo.svg to favicon.ico (32 px) and apple-touch-icon.png (180 px).
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const svg = readFileSync('logo/logo.svg', 'utf8');
const browser = await chromium.launch({ channel: 'chrome' });
const png = async (size, bg) => {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  await page.setContent(`<body style="margin:0;background:${bg}"><div style="width:${size}px;height:${size}px;display:grid;place-items:center">${svg.replace('<svg ', `<svg width="${Math.round(size * 0.86)}" height="${Math.round(size * 0.86)}" `)}</div></body>`);
  const buf = await page.screenshot({ omitBackground: bg === 'transparent' });
  await page.close();
  return buf;
};
writeFileSync('apple-touch-icon.png', await png(180, '#2b1b12'));
const small = await png(32, 'transparent');
// an .ico that carries one png entry
const header = Buffer.alloc(6 + 16);
header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(1, 4);
header.writeUInt8(32, 6); header.writeUInt8(32, 7); header.writeUInt8(0, 8); header.writeUInt8(0, 9);
header.writeUInt16LE(1, 10); header.writeUInt16LE(32, 12); header.writeUInt32LE(small.length, 14); header.writeUInt32LE(22, 18);
writeFileSync('favicon.ico', Buffer.concat([header, small]));
await browser.close();
console.log('icons written');
