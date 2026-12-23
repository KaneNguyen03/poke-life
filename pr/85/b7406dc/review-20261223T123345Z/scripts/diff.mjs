import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { chromium, diffPng, OUT } from './lib.mjs';
const browser = await chromium.launch();
const rows = [];
for (const w of [1440, 390]) for (const scheme of ['light', 'dark']) for (const loc of ['en', 'vi']) {
  const head = readFileSync(`${OUT}/cmp/head-${w}-${scheme}-${loc}.png`);
  const old = readFileSync(`${OUT}/cmp/d0cf834-${w}-${scheme}-${loc}.png`);
  const r2 = `<home-path> === 390 ? '-launcher-hidden' : ''}.png`;
  const vsOld = await diffPng(browser, head, old);
  const vsRound2 = existsSync(r2) ? await diffPng(browser, head, readFileSync(r2)) : null;
  rows.push({ cell: `${w} ${scheme} ${loc}`, headVsD0cf834Panel: vsOld, headVsMyRound2Capture: vsRound2 });
  console.log(`${w} ${scheme} ${loc}`, JSON.stringify(vsOld), JSON.stringify(vsRound2));
}
writeFileSync(`${OUT}/pixel-diff.json`, JSON.stringify(rows, null, 2));
await browser.close();
