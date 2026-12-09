import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';

const [clone, out, tokens, fontDir] = process.argv.slice(2);
const { chromium } = createRequire(`${clone}/package.json`)('@playwright/test');
const faces = readFileSync(tokens, 'utf8').split(':root')[0].replaceAll("url('fonts/", `url('file://${fontDir}/`);
const strings = ['Cá hồi truyền thống', 'Đậu hũ vườn xanh', 'Gỏi rong biển', '159.000 ₫', 'Ảnh món ăn được tạo bằng AI.', 'Bát Cá hồi truyền thống, nhìn từ trên xuống', 'Tối đa 3 · Thuần chay · Hải sản · Thịt', 'from Placed → Preparing'];
let html = `<!doctype html><meta charset="utf-8"><style>${faces}</style><body>`;
let i = 0;
for (const [fam, weights] of [['Fraunces', [600, 650]], ['Be Vietnam Pro', [400, 500, 600, 700]]])
  for (const w of weights) for (const s of strings) html += `<p id="p${i++}" data-f="${fam}" data-w="${w}" style="font-family:'${fam}', monospace;font-weight:${w}">${s}</p>`;
writeFileSync(`${out}/fonts.html`, html);
const browser = await chromium.launch();
const page = await browser.newPage();
const cdp = await page.context().newCDPSession(page);
await page.goto(`file://${out}/fonts.html`);
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(500);
await cdp.send('DOM.enable');
await cdp.send('CSS.enable');
const { root } = await cdp.send('DOM.getDocument', { depth: -1 });
let bad = 0;
for (let k = 0; k < i; k++) {
  const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: `#p${k}` });
  const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
  const meta = await page.$eval(`#p${k}`, (e) => [e.dataset.f, e.dataset.w, e.textContent]);
  const used = fonts.map((f) => `${f.familyName}${f.isCustomFont ? '' : ' (system)'}:${f.glyphCount}`).join(', ');
  const foreign = fonts.filter((f) => !f.isCustomFont);
  if (foreign.length) bad++;
  console.log(`${foreign.length ? 'FALLBACK' : 'ok      '} ${meta[0]} ${meta[1]} "${meta[2]}" -> ${used}`);
}
const loaded = await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family} ${f.weight} ${f.unicodeRange.slice(0, 14)}`));
console.log(`faces loaded: ${loaded.length}\n  ${loaded.join('\n  ')}`);
console.log(`nodes with a fallback font: ${bad}`);
await browser.close();
