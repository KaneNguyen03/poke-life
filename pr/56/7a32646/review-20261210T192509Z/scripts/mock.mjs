import { createRequire } from 'node:module';
import { join } from 'node:path';
const [clone, OUT] = process.argv.slice(2);
const require = createRequire(join(clone, 'package.json'));
const { chromium } = require('playwright');
const M = process.env.MOCKUP_DIR; 
const browser = await chromium.launch();
const ctx = await browser.newContext();
const blocked = [];
await ctx.route('**/*', (r) => (r.request().url().startsWith('file://') ? r.continue() : (blocked.push(r.request().url()), r.abort())));
const p = await ctx.newPage();
const fn = () => {
  const h = document.querySelector('header');
  const bs = [...h.querySelectorAll('a, button')].map((e) => { const r = e.getBoundingClientRect(); return { n: (e.textContent || '').trim().slice(0, 14), l: r.left, t: r.top, r: r.right, b: r.bottom }; });
  const hits = [];
  for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) { const a = bs[i], b = bs[j]; const w = Math.min(a.r, b.r) - Math.max(a.l, b.l), hh = Math.min(a.b, b.b) - Math.max(a.t, b.t); if (w > 2 && hh > 2) hits.push(`${a.n}/${b.n}`); }
  return hits.join(', ') || 'none';
};
for (const file of ['menu.html', 'menu.vi.html']) {
  for (const [w, pct] of [[390, 100], [360, 100], [320, 100], [390, 125], [390, 200]]) {
    await p.setViewportSize({ width: w, height: 800 });
    await p.goto(`file://${M}/${file}`);
    await p.evaluate((x) => { document.documentElement.style.fontSize = `${x}%`; }, pct);
    await p.evaluate(() => document.fonts.ready.then(() => true));
    console.log(`mockup ${file} ${w}px ${pct}%: ${await p.evaluate(fn)}`);
    if (pct === 200 || (w === 360 && file === 'menu.vi.html')) await p.screenshot({ path: join(OUT, `mock-${file}-${w}-${pct}.png`), clip: { x: 0, y: 0, width: w, height: 260 } });
  }
}
console.log('blocked non-file requests:', blocked.length);
await browser.close();
