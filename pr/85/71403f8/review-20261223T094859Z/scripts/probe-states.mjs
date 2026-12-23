import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium, WEB, SUGGEST, newContext, startDemo, toBuilder, openPanel, setTarget } from './lib.mjs';

const CAP = '<home-path>';
const OUT = '<scratch>/out/probe-states.json';
const REAL = '<scratch>/work/real-answers.json';
const browser = await chromium.launch();

if (!existsSync(REAL)) {
  const context = await newContext(browser, '198.51.100.70');
  const page = await context.newPage();
  await startDemo(page);
  await toBuilder(page);
  await openPanel(page);
  await setTarget(page, 700);
  const real = {};
  for (const locale of ['en', 'vi']) {
    if (locale === 'vi') await page.locator('header button[lang="vi"]').click();
    const answer = page.waitForResponse((r) => new URL(r.url()).pathname === SUGGEST);
    await page.locator('[data-action="ask"]').click();
    real[locale] = await (await answer).json();
  }
  writeFileSync(REAL, JSON.stringify(real));
  await context.close();
}
const real = JSON.parse(readFileSync(REAL, 'utf8'));

const STATES = ['closed', 'opened', 'loading', 'cards', 'cards-building', 'empty', 'limited', 'failed', 'signed-out'];
const results = [];

const measure = (page) => page.evaluate(() => {
  const parse = (c) => { const m = c.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0]; return { r: m[0], g: m[1], b: m[2], a: m[3] ?? 1 }; };
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const blend = (top, bottom) => ({ r: top.r * top.a + bottom.r * (1 - top.a), g: top.g * top.a + bottom.g * (1 - top.a), b: top.b * top.a + bottom.b * (1 - top.a), a: 1 });
  const bgOf = (el) => {
    const layers = [];
    for (let n = el; n; n = n.parentElement) { const c = parse(getComputedStyle(n).backgroundColor); if (c.a > 0) { layers.push(c); if (c.a >= 1) break; } }
    let bg = { r: 255, g: 255, b: 255, a: 1 };
    for (const l of layers.reverse()) bg = blend(l, bg);
    return bg;
  };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const root = document.querySelector('[data-testid="ai-suggest"]');
  const texts = [];
  if (root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let t = walker.nextNode(); t; t = walker.nextNode()) {
      const el = t.parentElement; const s = t.textContent.trim();
      if (!s || !el.checkVisibility()) continue;
      const cs = getComputedStyle(el);
      let op = 1; for (let n = el; n; n = n.parentElement) op *= Number(getComputedStyle(n).opacity);
      const fg = blend({ ...parse(cs.color), a: parse(cs.color).a * op }, bgOf(el));
      texts.push({ text: s.slice(0, 40), ratio: Number(ratio(fg, bgOf(el)).toFixed(2)) });
    }
  }
  const controls = root ? [...root.querySelectorAll('button, a, input')].filter((e) => e.checkVisibility()).map((e) => { const r = e.getBoundingClientRect(); return { name: (e.getAttribute('aria-label') ?? e.textContent ?? e.type).trim().slice(0, 30), w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10 }; }) : [];
  const status = root?.querySelector('[role="status"]');
  return {
    sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    minText: texts.reduce((m, t) => (t.ratio < m.ratio ? t : m), { ratio: 99 }),
    texts, controls,
    minTarget: controls.reduce((m, c) => (Math.min(c.w, c.h) < Math.min(m.w, m.h) ? c : m), { w: 999, h: 999 }),
    status: status ? { text: status.textContent, answer: status.dataset.answer } : null,
    badge: root?.querySelector('[data-field="fallback"]') ? getComputedStyle(root.querySelector('[data-field="fallback"]')).backgroundColor : null,
  };
});

async function show(page, state, locale) {
  await page.unroute((u) => u.pathname === SUGGEST).catch(() => {});
  const panel = page.getByTestId('ai-suggest');
  if (state === 'signed-out') return;
  await page.evaluate(() => { const b = document.querySelector('[data-action="toggle-suggest"]'); if (b?.getAttribute('aria-expanded') === 'true') b.click(); });
  if (state === 'closed') return;
  await openPanel(page);
  if (state === 'opened') return;
  const routes = {
    loading: (route) => new Promise(() => {}),
    cards: (route) => route.fulfill({ json: real[locale] }),
    'cards-building': (route) => route.fulfill({ json: real[locale] }),
    empty: (route) => route.fulfill({ json: { source: 'fallback', suggestions: [] } }),
    limited: (route) => route.fulfill({ status: 429, contentType: 'application/problem+json', body: JSON.stringify({ type: 'about:blank', title: 'Too many requests.', status: 429, code: 'RATE_LIMITED', detail: 'Too many requests. Try again in 60 s.', traceId: 'qa' }) }),
    failed: (route) => route.fulfill({ status: 500, contentType: 'application/problem+json', body: JSON.stringify({ type: 'about:blank', title: 'Internal error.', status: 500, code: 'INTERNAL', detail: 'x', traceId: 'qa' }) }),
  };
  await page.route((u) => u.pathname === SUGGEST, routes[state]);
  await setTarget(page, 700);
  await page.evaluate(() => document.querySelector('[data-action="ask"]').click());
  if (state.startsWith('cards')) await panel.getByTestId('suggestion').first().waitFor();
  await page.waitForTimeout(400);
}

const configs = [];
for (const width of [1440, 390]) for (const scheme of ['light', 'dark']) for (const locale of ['en', 'vi']) configs.push({ width, scheme, locale });

const signedIn = await newContext(browser, '198.51.100.71');
const sp = await signedIn.newPage();
await startDemo(sp);
await toBuilder(sp);
const signedOut = await newContext(browser, '198.51.100.72');
const op = await signedOut.newPage();
await op.goto(`${WEB}/build`);
await op.getByTestId('ai-suggest').waitFor();

for (const { width, scheme, locale } of configs) {
  for (const page of [sp, op]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
    await page.emulateMedia({ colorScheme: scheme });
    await page.locator(`header button[lang="${locale}"]`).click();
  }
  for (const state of STATES) {
    const page = state === 'signed-out' ? op : sp;
    if (state === 'cards-building') await page.evaluate(() => document.querySelector('li[data-slug="edamame"] [data-action="add"]')?.click());
    if (state === 'cards' || state === 'closed') { await page.unroute((u) => u.pathname === SUGGEST).catch(() => {}); await page.reload(); await page.getByTestId('ai-suggest').waitFor(); await page.locator('li[data-slug="edamame"]').waitFor(); }
    await show(page, state, locale);
    const name = `${state}-${width}-${scheme}-${locale}`;
    await page.getByTestId('ai-suggest').screenshot({ path: `${CAP}/state-${name}.png` });
    const m = await measure(page);
    results.push({ state, width, scheme, locale, sideways: m.sideways, minText: m.minText, minTarget: m.minTarget, status: m.status, badgeBg: m.badge, controls: width === 390 ? m.controls : undefined, texts: m.texts });
    console.log(name, m.sideways, JSON.stringify(m.minText), JSON.stringify(m.minTarget), JSON.stringify(m.status));
  }
}
writeFileSync(OUT, `${JSON.stringify(results, null, 2)}\n`);
await browser.close();
