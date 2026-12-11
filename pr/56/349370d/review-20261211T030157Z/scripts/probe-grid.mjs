import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const [clone, WEB, TAG = 'head'] = process.argv.slice(2);
const require = createRequire(join(clone, 'package.json'));
const { chromium } = require('playwright');
const password = /^DEV_ACCOUNT_PASSWORD=(.*)$/m.exec(readFileSync(join(clone, '.env.example'), 'utf8'))?.[1]?.trim();

const measure = () => {
  const h = document.querySelector('header');
  const vw = document.documentElement.clientWidth;
  const ctl = [...h.querySelectorAll('a, button')];
  const extra = [...h.querySelectorAll('[data-testid=current-user]')].concat([...h.querySelectorAll('span')].filter((s) => !s.children.length && /view|Giao diện/i.test(s.textContent)));
  const all = ctl.concat(extra).map((e) => { const r = e.getBoundingClientRect(); return { e, n: (e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 16), l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width }; }).filter((x) => x.w > 1);
  const out = [];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j];
    if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
    const w = Math.min(a.r, b.r) - Math.max(a.l, b.l), hh = Math.min(a.b, b.b) - Math.max(a.t, b.t);
    if (w > 1 && hh > 1 && !(/^Poke Life$/.test(a.n) && /view|Giao diện/i.test(b.n) && hh <= 4.5)) out.push(`${a.n}/${b.n}`);
  }
  const past = [...h.querySelectorAll('a, button, span')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > vw + 0.5; }).length;
  return { out, past, page: document.documentElement.scrollWidth > vw ? document.documentElement.scrollWidth : 0 };
};

const browser = await chromium.launch();
let bad = 0;
const lines = [];
for (const state of ['signed-out', 'signed-in']) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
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
    if (state === 'signed-in') await p.getByTestId('current-user').waitFor();
    else await p.getByRole('banner').locator('a[href="/login"]').waitFor();
    const b = p.getByRole('banner').getByRole('button', { name: lang, exact: true });
    if ((await b.getAttribute('aria-pressed')) !== 'true') await b.click();
    await p.evaluate(() => document.fonts.ready.then(() => true));
    const grid = [];
    for (const w of [320, 340, 360, 375, 390, 412]) for (const pct of [100, 110, 125, 150, 175, 200]) grid.push([w, pct]);
    for (const w of [640, 768, 1024, 1100, 1199, 1200, 1280, 1440]) grid.push([w, 100]);
    const hits = [];
    const pages = [];
    for (const [w, pct] of grid) {
      await p.setViewportSize({ width: w, height: 800 });
      await p.evaluate((x) => { document.documentElement.style.fontSize = `${x}%`; }, pct);
      await p.waitForTimeout(60);
      const m = await p.evaluate(measure);
      if (m.out.length || m.past) { hits.push(`${w}px ${pct}%: ${m.out.join(', ')}${m.past ? ` (${m.past} header items past the viewport)` : ''}`); bad++; }
      if (m.page) pages.push(`${w}/${pct}%=${m.page}`);
    }
    await p.evaluate(() => { document.documentElement.style.fontSize = ''; });
    lines.push(`${TAG} ${state} ${lang}: ${grid.length} cells, ${hits.length ? hits.length + ' with an overlap:\n    ' + hits.join('\n    ') : 'no overlap, nothing past the viewport'}${pages.length ? `\n    page wider than the viewport on /: ${pages.join(' ')}` : ''}`);
  }
  await ctx.close();
}
console.log(lines.join('\n'));
console.log(`${TAG}: cells with a header overlap: ${bad}`);
await browser.close();
