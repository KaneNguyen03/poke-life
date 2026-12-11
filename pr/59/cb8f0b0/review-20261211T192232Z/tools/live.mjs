import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const [clone, base, outDir, capsDir, ...phases] = process.argv.slice(2);
const require = createRequire(join(clone, 'package.json'));
const { chromium } = require('playwright');
mkdirSync(outDir, { recursive: true });
mkdirSync(capsDir, { recursive: true });
const out = (name, data) => writeFileSync(join(outDir, name), typeof data === 'string' ? data : JSON.stringify(data, null, 1));
const want = (p) => phases.length === 0 || phases.includes(p);
const RATIOS = { 'classic-salmon': 0.73, 'spicy-tuna': 0.66, 'tropical-shrimp': 0.68, 'garden-tofu': 0.68, 'teriyaki-chicken': 0.59, 'salmon-tuna-duo': 0.58, 'miso-soup': 0.5, 'salted-edamame': 0.7, gyoza: 0.64, 'matcha-mochi': 0.55 };
const WIDTHS = [192, 384, 768, 1024];

const browser = await chromium.launch();

async function setLang(page, lang) {
  const btn = page.locator(`[role=group] button[lang="${lang}"]`).first();
  if ((await btn.getAttribute('aria-pressed')) !== 'true') await btn.click();
  await page.waitForFunction((l) => document.documentElement.lang === l, lang);
}
async function scrollThrough(page) {
  await page.evaluate(async () => {
    const step = Math.max(200, Math.floor(innerHeight / 2));
    for (let y = 0; y <= document.documentElement.scrollHeight; y += step) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); }
    scrollTo(0, document.documentElement.scrollHeight);
    await new Promise((r) => setTimeout(r, 300));
  });
  await page.waitForLoadState('networkidle');
  await page.evaluate(async () => { await Promise.all([...document.images].map((i) => (i.complete ? null : new Promise((r) => { i.onload = i.onerror = r; })))); });
}

if (want('network')) {
  const rows = [];
  const lines = [];
  for (const width of [390, 1440]) {
    for (const dpr of [1, 2, 3]) {
      const ctx = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 900 }, deviceScaleFactor: dpr, colorScheme: 'light' });
      const page = await ctx.newPage();
      const reqs = [];
      page.on('response', async (r) => {
        const u = new URL(r.url());
        if (/\.(webp|png|jpe?g|avif|gif)$/i.test(u.pathname)) {
          let bytes = Number(r.headers()['content-length'] ?? NaN);
          try { bytes = (await r.body()).length; } catch {}
          reqs.push({ path: u.pathname, status: r.status(), bytes, phase: page.__phase ?? 'load' });
        }
      });
      page.__phase = 'first-screen';
      await page.goto(base + '/', { waitUntil: 'load' });
      await page.waitForSelector('[data-testid=product-card] img');
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(500);
      const firstScreen = reqs.map((r) => r.path);
      const initial = await page.$$eval('[data-testid=product-card]', (cards) => cards.map((c) => { const img = c.querySelector('img'); const r = c.getBoundingClientRect(); return { slug: c.dataset.slug, inFirstViewport: r.top < innerHeight && r.bottom > 0, loading: img?.getAttribute('loading'), fetchpriority: img?.getAttribute('fetchpriority'), decoding: img?.getAttribute('decoding'), w: img?.getAttribute('width'), h: img?.getAttribute('height') }; }));
      page.__phase = 'after-scroll';
      await scrollThrough(page);
      const imgs = await page.$$eval('[data-testid=product-card] img', (els) => els.map((i) => ({ slug: i.closest('[data-testid=product-card]').dataset.slug, currentSrc: new URL(i.currentSrc).pathname, sizes: i.getAttribute('sizes'), renderedW: i.getBoundingClientRect().width, circle: i.parentElement.getBoundingClientRect().width, natural: i.naturalWidth })));
      const isWide = width >= 1024;
      for (const i of imgs) {
        const m = /\(min-width: 64rem\) (\d+)px, (\d+)px/.exec(i.sizes ?? '');
        const sizesPx = m ? Number(isWide ? m[1] : m[2]) : NaN;
        const need = sizesPx * dpr;
        const expected = WIDTHS.find((w) => w >= need) ?? 1024;
        const got = Number(/-(\d+)\.webp$/.exec(i.currentSrc)?.[1]);
        const fetched = reqs.filter((r) => r.path.startsWith(`/images/products/${i.slug}-`)).map((r) => `${r.path.split('/').pop()}:${r.bytes}`);
        const ini = initial.find((x) => x.slug === i.slug);
        rows.push({ width, dpr, ...i, sizesPx, need, expected, got, ok: got === expected, fetched, ...ini });
      }
      const photoBytes = reqs.filter((r) => r.path.startsWith('/images/products/')).reduce((a, r) => a + r.bytes, 0);
      const firstBytes = reqs.filter((r) => r.phase === 'first-screen' && r.path.startsWith('/images/products/')).reduce((a, r) => a + r.bytes, 0);
      const nonWebp = reqs.filter((r) => !r.path.endsWith('.webp')).map((r) => r.path);
      const perPhoto = Object.keys(RATIOS).map((s) => reqs.filter((r) => r.path.startsWith(`/images/products/${s}-`)).length);
      lines.push(`width ${width} dpr ${dpr}: photo requests ${reqs.length} (first screen ${firstScreen.length}), non-webp ${nonWebp.length} ${nonWebp.join(' ')}, requests per photo ${perPhoto.join(',')}, total photo bytes ${photoBytes} (first screen ${firstBytes}), currentSrc == smallest width >= sizes x dpr: ${rows.filter((r) => r.width === width && r.dpr === dpr && r.ok).length}/${imgs.length}`);
      await ctx.close();
    }
  }
  out('network.json', rows);
  const table = rows.map((r) => `${r.width}\t${r.dpr}\t${r.slug}\tsizes ${r.sizesPx}\tneed ${r.need}\texpected ${r.expected}\tgot ${r.got}\t${r.ok ? 'ok' : 'MISMATCH'}\tfetched ${r.fetched.join(' ')}\tcircle ${r.circle}\timg ${r.renderedW.toFixed(1)}\tloading ${r.loading}\tfirstViewport ${r.inFirstViewport}`).join('\n');
  out('network.txt', lines.join('\n') + '\n\n' + table + '\n');
  console.log(lines.join('\n'));
}

if (want('cls')) {
  const res = [];
  for (const width of [390, 1440]) {
    const heights = {};
    for (const mode of ['blocked', 'loaded']) {
      const ctx = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 900 }, deviceScaleFactor: 1 });
      await ctx.addInitScript(() => { window.__cls = 0; window.__shifts = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) { if (!e.hadRecentInput) { window.__cls += e.value; window.__shifts.push({ v: e.value, nodes: (e.sources ?? []).map((s) => s.node?.nodeName + '.' + (s.node?.className?.baseVal ?? s.node?.className ?? '')).slice(0, 3) }); } } }).observe({ type: 'layout-shift', buffered: true }); });
      const page = await ctx.newPage();
      if (mode === 'blocked') await page.route('**/images/products/**', (r) => r.abort());
      await page.goto(base + '/', { waitUntil: 'load' });
      await page.waitForSelector('[data-testid=product-card] img');
      if (mode === 'loaded') await scrollThrough(page); else await page.waitForTimeout(800);
      await page.evaluate(() => scrollTo(0, 0));
      heights[mode] = await page.$$eval('[data-testid=product-card]', (cs) => cs.map((c) => ({ slug: c.dataset.slug, h: c.getBoundingClientRect().height, photo: c.querySelector('span.rounded-full')?.getBoundingClientRect().height })));
      const cls = await page.evaluate(() => ({ cls: window.__cls, shifts: window.__shifts }));
      res.push({ width, mode, cls });
      await ctx.close();
    }
    const diffs = heights.blocked.map((b, i) => ({ slug: b.slug, blocked: b.h, loaded: heights.loaded[i].h, photoBlocked: b.photo, photoLoaded: heights.loaded[i].photo })).filter((d) => d.blocked !== d.loaded || d.photoBlocked !== d.photoLoaded);
    res.push({ width, cardsCompared: heights.blocked.length, heightDiffs: diffs, sample: heights.loaded.slice(0, 2) });
  }
  out('cls.json', res);
  console.log(JSON.stringify(res, null, 1).slice(0, 3000));
}

if (want('a11y')) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(base + '/');
  await page.waitForSelector('[data-testid=product-card] img');
  let text = '';
  for (const lang of ['en', 'vi']) {
    await setLang(page, lang);
    await page.waitForTimeout(300);
    const snap = await page.locator('body').ariaSnapshot();
    text += `=== / ${lang}\n${snap}\n`;
    const landmarks = await page.evaluate(() => [...document.querySelectorAll('header,main,footer,[role=banner],[role=main],[role=contentinfo]')].map((e) => `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}`));
    const footer = await page.evaluate(() => { const f = document.querySelector('footer'); const cs = getComputedStyle(f); let bgEl = f; while (bgEl && getComputedStyle(bgEl).backgroundColor === 'rgba(0, 0, 0, 0)') bgEl = bgEl.parentElement; return { text: f.textContent, prevIsMain: f.previousElementSibling?.tagName === 'MAIN', insideMain: !!f.closest('main'), mains: document.querySelectorAll('main').length, footers: document.querySelectorAll('footer').length, fontSize: cs.fontSize, lineHeight: cs.lineHeight, color: cs.color, fontFamily: cs.fontFamily, borderTop: cs.borderTopWidth + ' ' + cs.borderTopStyle, bg: getComputedStyle(bgEl).backgroundColor, bgFrom: bgEl.tagName + '.' + bgEl.className.split(' ').slice(0, 4).join('.') }; });
    const tokens = await page.evaluate(() => { const s = getComputedStyle(document.documentElement); return { muted: s.getPropertyValue('--color-muted'), canvas: s.getPropertyValue('--color-canvas'), xs: s.getPropertyValue('--text-xs') }; });
    text += `landmarks ${JSON.stringify(landmarks)}\nfooter ${JSON.stringify(footer)}\ntokens ${JSON.stringify(tokens)}\n`;
  }
  for (const scheme of ['dark']) {
    await page.emulateMedia({ colorScheme: scheme });
    await setLang(page, 'en');
    const footer = await page.evaluate(() => { const f = document.querySelector('footer'); const cs = getComputedStyle(f); return { color: cs.color, fontSize: cs.fontSize }; });
    text += `footer dark ${JSON.stringify(footer)}\n`;
  }
  out('a11y.txt', text);
  const names = [...text.matchAll(/- img "([^"]*)"/g)].map((m) => m[1]);
  console.log(names.join('\n'));
  await ctx.close();
}

if (want('captures')) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const rec = [];
  for (const path of ['/', '/build']) {
    await page.goto(base + path);
    await page.waitForLoadState('networkidle');
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      for (const scheme of ['light', 'dark']) {
        await page.emulateMedia({ colorScheme: scheme });
        for (const lang of ['en', 'vi']) {
          await setLang(page, lang);
          await scrollThrough(page);
          await page.evaluate(() => scrollTo(0, 0));
          await page.waitForTimeout(200);
          const name = `${path === '/' ? 'menu' : 'build'}-${width}-${scheme}-${lang}.png`;
          await page.screenshot({ path: join(capsDir, name), fullPage: true });
          const m = await page.evaluate(() => ({ scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth, h: document.documentElement.scrollHeight }));
          rec.push({ name, ...m });
        }
      }
    }
  }
  await page.emulateMedia({ colorScheme: 'light' });
  await setLang(page, 'en');
  out('captures.json', rec);
  console.log(rec.map((r) => `${r.name} ${r.clientW}x${r.h} overflow ${r.scrollW - r.clientW}`).join('\n'));
  await ctx.close();
}

if (want('overflow')) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const rows = [];
  for (const path of ['/', '/build']) {
    await page.goto(base + path);
    await page.waitForLoadState('networkidle');
    for (const lang of ['en', 'vi']) {
      await setLang(page, lang);
      for (const width of [320, 340, 360, 375, 390]) {
        await page.setViewportSize({ width, height: 844 });
        for (const scale of [100, 125, 150, 175, 200]) {
          await page.evaluate((s) => { document.documentElement.style.fontSize = s === 100 ? '' : `${s}%`; }, scale);
          await page.waitForTimeout(150);
          const m = await page.evaluate(() => ({ scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth }));
          rows.push({ path, lang, width, scale, over: m.scrollW - m.clientW });
        }
        await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
      }
    }
  }
  out('overflow.json', rows);
  console.log(rows.filter((r) => r.over > 0).map((r) => `${r.path} ${r.lang} ${r.width}px ${r.scale}% overflow ${r.over}`).join('\n') || 'no overflow anywhere');
  console.log('at 100%:', rows.filter((r) => r.scale === 100).every((r) => r.over === 0) ? 'no overflow at 320/340/360/375/390' : 'OVERFLOW at 100%');
  await ctx.close();
}

if (want('dom')) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const res = {};
  for (const path of ['/', '/build']) {
    await page.goto(base + path);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(500);
    res[path] = await page.evaluate(() => {
      const attrs = (sel, a) => [...document.querySelectorAll(sel)].map((e) => e.getAttribute(a));
      const count = (arr) => arr.reduce((m, x) => ((m[x] = (m[x] ?? 0) + 1), m), {});
      const name = (e) => (e.getAttribute('aria-label') ?? e.textContent).replace(/\s+/g, ' ').trim();
      const cards = [...document.querySelectorAll('[data-testid=product-card]')].map((c) => ({ slug: c.dataset.slug, available: c.dataset.available, fields: [...c.querySelectorAll('[data-field]')].map((f) => f.dataset.field), add: [...c.querySelectorAll('[data-action=add-to-cart]')].map(name), attrOrder: [...c.attributes].map((a) => a.name).join(' ') }));
      return { testids: count(attrs('[data-testid]', 'data-testid')), fields: count(attrs('[data-field]', 'data-field')), actions: count(attrs('[data-action]', 'data-action')), categories: attrs('[data-category]', 'data-category'), buttons: [...document.querySelectorAll('main button, main a')].map(name).slice(0, 200), labels: [...document.querySelectorAll('main [aria-label]')].map((e) => e.getAttribute('aria-label')).slice(0, 200), cards, mains: document.querySelectorAll('main').length, footerAfterMain: document.querySelector('main')?.nextElementSibling?.tagName ?? null };
    });
  }
  const snap = await page.locator('body').ariaSnapshot();
  out('dom.json', res);
  out('dom-build-aria.txt', snap);
  console.log(JSON.stringify(res['/'].cards.slice(0, 3)), JSON.stringify(res['/'].testids), JSON.stringify(res['/build'].testids), JSON.stringify(res['/build'].actions), JSON.stringify(res['/build'].fields));
  await ctx.close();
}

await browser.close();
