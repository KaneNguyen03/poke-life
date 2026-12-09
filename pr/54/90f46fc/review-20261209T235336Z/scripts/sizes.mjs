import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';

const [clone, out] = process.argv.slice(2);
const { chromium } = createRequire(`${clone}/package.json`)('@playwright/test');
const bowls = [['classic-salmon', 0.73], ['spicy-tuna', 0.66], ['tropical-shrimp', 0.68], ['garden-tofu', 0.68], ['teriyaki-chicken', 0.71], ['salmon-tuna-duo', 0.58]];
const sides = [['miso-soup', 0.5], ['salted-edamame', 0.7], ['gyoza', 0.64], ['matcha-mochi', 0.55]];
const W = [192, 384, 768, 1024];
const img = (p, b, phone, desk, lazy, extra = '') => {
  const s = (d) => Math.round((d * 1.03) / b);
  const srcset = W.map((w) => `srv/images/products/${p}-${w}.webp ${w}w`).join(', ');
  return `<div class="c" style="--d:${phone}px;--dd:${desk}px"><img src="srv/images/products/${p}-1024.webp" srcset="${srcset}" sizes="(min-width: 1024px) ${s(desk)}px, ${s(phone)}px" width="1024" height="1024" decoding="async" ${lazy ? 'loading="lazy"' : ''} ${extra} alt="" style="transform:scale(calc(1.03 / ${b}))"></div>`;
};
let html = `<!doctype html><meta name="viewport" content="width=device-width"><style>.c{width:var(--d);height:var(--d);border-radius:50%;overflow:hidden;margin:40px auto}.c img{width:100%;height:100%;object-fit:cover}@media (min-width:1024px){.c{width:var(--dd);height:var(--dd)}}</style><body>`;
html += img('classic-salmon', 0.73, 264, 500, false, 'fetchpriority="high"');
for (const [p, b] of bowls) html += img(p, b, 232, 240, true);
for (const [p, b] of sides) html += img(p, b, 104, 132, true);
writeFileSync(`${out}/sizes.html`, html);

const browser = await chromium.launch();
for (const [w, h, dpr] of [[1440, 900, 1], [390, 844, 3]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
  const page = await ctx.newPage();
  const got = [];
  page.on('request', (r) => { if (r.url().includes('/products/')) got.push(r.url().split('/products/')[1]); });
  await page.goto(`file://${out}/sizes.html`);
  await page.waitForTimeout(500);
  const first = [...got];
  for (let y = 0; y < 6000; y += 400) { await page.mouse.wheel(0, 400); await page.waitForTimeout(80); }
  await page.waitForTimeout(800);
  const cur = await page.$$eval('img', (els) => els.map((e) => e.currentSrc.split('/products/')[1]));
  console.log(`== ${w}x${h} DPR ${dpr}`);
  console.log(`  before scroll: ${first.join(' ')}`);
  console.log(`  after scroll : ${got.join(' ')}`);
  console.log(`  currentSrc   : ${cur.join(' ')}`);
  const per = {};
  for (const u of got) { const p = u.replace(/-\d+\.webp$/, ''); (per[p] ??= new Set()).add(u.match(/-(\d+)\.webp$/)[1]); }
  console.log(`  photos with >1 width: ${Object.entries(per).filter(([, s]) => s.size > 1).map(([p, s]) => `${p} [${[...s].join(',')}]`).join('; ') || 'none'}`);
  await ctx.close();
}
await browser.close();
