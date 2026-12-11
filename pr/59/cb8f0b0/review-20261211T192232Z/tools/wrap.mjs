import { createRequire } from 'node:module';
import { join } from 'node:path';
const [clone, base, capsDir] = process.argv.slice(2);
const { chromium } = createRequire(join(clone, 'package.json'))('playwright');
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
await p.goto(base + '/build'); await p.waitForSelector('li[data-slug]');
const drawings = await p.$$eval('li[data-slug]', (ls) => ls.map((l) => ({ slug: l.dataset.slug, svgs: l.querySelectorAll('svg').length, hidden: !!l.querySelector('span[aria-hidden="true"] svg') })));
console.log(`rows ${drawings.length}, one hidden drawing each: ${drawings.filter((d) => d.svgs === 1 && d.hidden).length}`);
for (const lang of ['en', 'vi']) {
  const btn = p.locator(`[role=group] button[lang="${lang}"]`).first(); if ((await btn.getAttribute('aria-pressed')) !== 'true') await btn.click();
  for (const width of [320, 360, 390]) {
    await p.setViewportSize({ width, height: 844 }); await p.waitForTimeout(200);
    const wrapped = await p.$$eval('li[data-slug]', (ls) => ls.filter((l) => { const s = l.querySelector('span.flex-wrap'); const [d, t] = s.children; return t.getBoundingClientRect().top >= d.getBoundingClientRect().bottom - 1; }).map((l) => l.dataset.slug));
    const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    console.log(`${lang} ${width}px 100%: rows with name under the drawing ${wrapped.length}/20 ${wrapped.join(',')}; overflow ${over}`);
    if (lang === 'en') await p.screenshot({ path: join(capsDir, `build-${width}-100-en.png`), fullPage: true });
  }
}
await b.close();
