import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const [clone, WEB, OUT] = process.argv.slice(2);
const require = createRequire(join(clone, 'package.json'));
const { chromium } = require('playwright');
const password = /^DEV_ACCOUNT_PASSWORD=(.*)$/m.exec(readFileSync(join(clone, '.env.example'), 'utf8'))?.[1]?.trim();
mkdirSync(join(OUT, 'shots-probe'), { recursive: true });
const R = {};
const say = (k, v) => { R[k] = v; console.log(k, typeof v === 'string' ? v : JSON.stringify(v)); };

const measure = () => {
  const h = document.querySelector('header');
  const vw = document.documentElement.clientWidth;
  const ctl = [...h.querySelectorAll('a, button')];
  const extra = [...h.querySelectorAll('[data-testid=current-user]')].concat([...h.querySelectorAll('span')].filter((s) => !s.children.length && /view|Giao diện/i.test(s.textContent)));
  const all = ctl.concat(extra).map((e) => { const r = e.getBoundingClientRect(); return { e, ctl: ctl.includes(e), n: (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 22), l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }).filter((x) => x.w > 1);
  const overlaps = [];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j];
    if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
    const w = Math.min(a.r, b.r) - Math.max(a.l, b.l), hh = Math.min(a.b, b.b) - Math.max(a.t, b.t);
    if (w > 1 && hh > 1) overlaps.push(`${a.n}/${b.n} ${Math.round(w)}x${Math.round(hh)}`);
  }
  const past = [...h.querySelectorAll('*')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > vw + 0.5 || r.left < -0.5); }).map((e) => `${e.tagName.toLowerCase()} "${(e.textContent || '').trim().slice(0, 16)}" ${Math.round(e.getBoundingClientRect().right)}`);
  const small = vw < 640 ? ctl.map((e) => { const r = e.getBoundingClientRect(); return { n: (e.textContent || '').trim().slice(0, 16), w: r.width, h: r.height }; }).filter((x) => x.w < 44 - 0.01 || x.h < 44 - 0.01).map((x) => `${x.n} ${x.w.toFixed(1)}x${x.h.toFixed(1)}`) : [];
  const rows = [...new Set(ctl.map((e) => Math.round(e.getBoundingClientRect().top / 8)))].length;
  const hb = h.getBoundingClientRect();
  return { overlaps, past, small, rowsOfControls: rows, headerHeight: Math.round(hb.height), scrollWidth: document.documentElement.scrollWidth, vw };
};

const browser = await chromium.launch();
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
    await p.goto(`${WEB}/orders`);
    await p.waitForLoadState('networkidle');
    if (state === 'signed-in') await p.getByTestId('current-user').waitFor();
    else await p.getByRole('banner').locator('a[href="/login"]').waitFor();
    const b = p.getByRole('banner').getByRole('button', { name: lang, exact: true });
    if ((await b.getAttribute('aria-pressed')) !== 'true') await b.click();
    await p.evaluate(() => document.fonts.ready.then(() => true));
    const rows = [];
    for (const w of [320, 340, 360, 375, 390, 412, 480, 600, 639, 640, 700, 767, 768, 800, 900, 1000, 1023, 1024, 1100, 1150, 1199, 1200, 1240, 1280, 1366, 1440, 1600]) {
      await p.setViewportSize({ width: w, height: 800 });
      const m = await p.evaluate(measure);
      const bad = m.overlaps.filter((o) => !/^Poke Life\/(Customer view|Giao diện)[^ ]* \d+x[1-4]$/.test(o));
      rows.push(`${w}: rows ${m.rowsOfControls}, header ${m.headerHeight}px${bad.length ? `, OVERLAP ${bad.join('; ')}` : ''}${m.past.length ? `, PAST VIEWPORT ${m.past.join('; ')}` : ''}${m.small.length ? `, UNDER 44 ${m.small.join('; ')}` : ''}${m.scrollWidth > m.vw ? `, scrollWidth ${m.scrollWidth}` : ''}${m.overlaps.length !== bad.length ? ' (wordmark box touches badge 1-4 px)' : ''}`);
      if ([320, 390, 700, 1024, 1100, 1199, 1200, 1440].includes(w)) await p.locator('header').screenshot({ path: join(OUT, 'shots-probe', `header-${state}-${lang}-${w}.png`) });
    }
    say(`widths ${state} ${lang} (100% text)`, `\n  ${rows.join('\n  ')}`);
  }

  for (const [w, lang] of [[320, 'vi'], [390, 'en'], [1440, 'vi']]) {
    await p.setViewportSize({ width: w, height: 800 });
    await p.goto(`${WEB}/`);
    await p.waitForLoadState('networkidle');
    const b = p.getByRole('banner').getByRole('button', { name: lang, exact: true });
    if ((await b.getAttribute('aria-pressed')) !== 'true') await b.click();
    await p.goto(`${WEB}/`);
    await p.waitForLoadState('networkidle');
    await p.evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0); });
    const seq = [];
    for (let i = 0; i < 12; i++) {
      await p.keyboard.press('Tab');
      const f = await p.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const s = getComputedStyle(e); const r = e.getBoundingClientRect(); return { inHeader: !!e.closest('header'), skip: e.getAttribute('href') === '#main', n: (e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 18), x: Math.round(r.left), y: Math.round(r.top), ring: `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor} off ${s.outlineOffset}`, fv: e.matches(':focus-visible') }; });
      if (!f || (!f.inHeader && !f.skip)) break;
      seq.push(`${f.n}@(${f.x},${f.y}) ${f.fv ? f.ring : 'NO focus-visible'}`);
    }
    say(`tab ${state} ${lang} ${w}`, `\n  ${seq.join('\n  ')}`);
  }

  await p.setViewportSize({ width: 390, height: 800 });
  const en = p.getByRole('banner').getByRole('button', { name: 'en', exact: true });
  if ((await en.getAttribute('aria-pressed')) !== 'true') await en.click();
  await p.goto(`${WEB}/`);
  await p.waitForLoadState('networkidle');
  say(`must-not-change ${state}`, await p.evaluate(() => {
    const h = document.querySelector('header');
    const cart = h.querySelector('a[href="/cart"]');
    const group = h.querySelector('[role=group]');
    return {
      banners: document.querySelectorAll('header').length + ' header, role banner: ' + (h.matches('header') ? 'implicit' : '?'),
      mains: [...document.querySelectorAll('main')].map((m) => m.id).join(','),
      links: [...h.querySelectorAll('a')].map((a) => `${a.getAttribute('href')}=${(a.textContent || '').trim()}`),
      cart: { live: cart?.getAttribute('aria-live'), atomic: cart?.getAttribute('aria-atomic'), elementChildren: cart ? [...cart.children].map((c) => `${c.tagName.toLowerCase()}[${c.getAttribute('data-testid')}]`) : null, countLastAttr: cart?.querySelector('[data-testid=cart-count]')?.getAttributeNames().pop() },
      currentUser: !!h.querySelector('[data-testid=current-user]'),
      language: { name: group?.getAttribute('aria-label'), buttons: group ? [...group.querySelectorAll('button')].map((b) => `${b.textContent}:lang=${b.getAttribute('lang')}:pressed=${b.getAttribute('aria-pressed')}`) : null },
      session: [...h.querySelectorAll('a, button')].map((e) => (e.textContent || '').trim()).filter((t) => /^Sign (in|out)$/.test(t)),
    };
  }));
  say(`aria ${state}`, await p.getByRole('banner').ariaSnapshot());
  await ctx.close();
}
writeFileSync(join(OUT, 'probe-head.json'), JSON.stringify(R, null, 1));
await browser.close();
