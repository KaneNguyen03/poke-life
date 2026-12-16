import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from './lib.mjs';

const REF = '<scratch>/clone/docs/design/market-table/screenshots';
const CAPS = '~/qa-reviews/poke-life-pr61-d0ce95f/captures';
const AUTH = '<author-captures>/captures';
const OUT = '~/qa-reviews/poke-life-pr61-d0ce95f/compare';
mkdirSync(OUT, { recursive: true });

const pairs = [
  ['menu-1440', `${REF}/menu-1440.png`, `${CAPS}/menu-1440-light-en.png`, 640, 1],
  ['menu-390', `${REF}/menu-390.png`, `${CAPS}/menu-390-light-en.png`, 390, 3],
  ['menu-390-dark-first', `${REF}/menu-390-dark-first-screen.png`, `${CAPS}/menu-390-dark-en-first-screen.png`, 390, 1],
  ['menu-390-vi-first', `${REF}/menu-390-vi-first-screen.png`, `${CAPS}/menu-390-light-vi-first-screen.png`, 390, 1],
  ['builder-1440', `${REF}/builder-1440.png`, `${CAPS}/build-1440-light-en.png`, 640, 1],
  ['builder-390', `${REF}/builder-390.png`, `${CAPS}/build-390-light-en.png`, 390, 3],
  ['builder-390-first', `${REF}/builder-390-first-screen.png`, `${CAPS}/build-390-light-en-first-screen.png`, 390, 1],
  ['author-builder-1440', `${AUTH}/build-1440-light-en.png`, `${CAPS}/build-1440-light-en.png`, 640, 1],
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, a, b, w, parts] of pairs) {
  const html = `<!doctype html><body style="margin:0;background:#888;display:flex;gap:8px;align-items:flex-start">
    <img src="file://${a}" style="width:${w}px"><img src="file://${b}" style="width:${w}px"></body>`;
  await page.setViewportSize({ width: w * 2 + 8, height: 800 });
  writeFileSync(`${OUT}/sheet.html`, html);
  await page.goto(`file://${OUT}/sheet.html`);
  await page.waitForFunction(() => [...document.images].every((i) => i.complete));
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  const seg = Math.ceil(h / parts);
  for (let i = 0; i < parts; i++) {
    await page.screenshot({ path: `${OUT}/${name}-${i + 1}.png`, fullPage: true, clip: { x: 0, y: i * seg, width: w * 2 + 8, height: Math.min(seg, h - i * seg) } });
  }
  console.log(name, h);
}
await browser.close();
