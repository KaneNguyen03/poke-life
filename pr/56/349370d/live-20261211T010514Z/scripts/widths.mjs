import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
const [clone, WEB] = process.argv.slice(2);
const require = createRequire(join(clone, 'package.json'));
const { chromium } = require('playwright');
const password = /^DEV_ACCOUNT_PASSWORD=(.*)$/m.exec(readFileSync(join(clone, '.env.example'), 'utf8'))?.[1]?.trim();
const browser = await chromium.launch();
const fn = () => {
  const h = document.querySelector('header');
  const els = [...h.querySelectorAll('a, button')];
  const bs = els.map((e) => { const r = e.getBoundingClientRect(); return { e, n: (e.textContent || '').trim().slice(0, 14), l: r.left, t: r.top, r: r.right, b: r.bottom }; });
  const hits = [];
  for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
    const a = bs[i], b = bs[j];
    const w = Math.min(a.r, b.r) - Math.max(a.l, b.l), hh = Math.min(a.b, b.b) - Math.max(a.t, b.t);
    if (w > 2 && hh > 2) hits.push(`${a.n}/${b.n}`);
  }
  return { hits, sw: document.documentElement.scrollWidth };
};
for (const state of ['signed-out', 'signed-in']) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  if (state === 'signed-in') {
    await p.goto(`${WEB}/login`);
    await p.getByLabel('Email').fill('customer@dev.poke');
    await p.getByLabel('Password').fill(password);
    await p.locator('main').getByRole('button', { name: 'Sign in' }).click();
    await p.getByTestId('current-user').waitFor();
  }
  for (const lang of ['en', 'vi']) {
    await p.goto(`${WEB}/`);
    await p.waitForLoadState('networkidle');
    const b = p.getByRole('banner').getByRole('button', { name: lang, exact: true });
    if ((await b.getAttribute('aria-pressed')) !== 'true') await b.click();
    await p.evaluate(() => document.fonts.ready.then(() => true));
    const row = [];
    for (const vw of [320, 340, 360, 375, 390, 412]) { const pct = 100; await p.setViewportSize({ width: vw, height: 800 });
      await p.evaluate((x) => { document.documentElement.style.fontSize = `${x}%`; }, pct);
      await p.waitForTimeout(150);
      const r = await p.evaluate(fn);
      row.push(`${vw}px: ${r.hits.length ? r.hits.join(', ') : 'none'}${r.sw > vw ? ` (scrollWidth ${r.sw})` : ''}`);
    }
    console.log(`${state} ${lang} at 100% text, overlapping header controls by viewport width:\n  ${row.join('\n  ')}`);
  }
  await ctx.close();
}
await browser.close();
