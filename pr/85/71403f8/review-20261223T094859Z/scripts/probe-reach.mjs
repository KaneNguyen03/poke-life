import { readFileSync, writeFileSync } from 'node:fs';
import { chromium, SUGGEST, newContext, startDemo, toBuilder, openPanel, setTarget } from './lib.mjs';

const CAP = '<home-path>';
const OUT = '<scratch>/out/probe-reach.json';
const real = JSON.parse(readFileSync('<scratch>/work/real-answers.json', 'utf8'));
const mode = process.argv[2] ?? 'head';
const browser = await chromium.launch();
const context = await newContext(browser, mode === 'head' ? '198.51.100.81' : '198.51.100.82');
const page = await context.newPage();
await startDemo(page);
await toBuilder(page);
const result = { mode };

async function withCards(locale) {
  await page.locator(`header button[lang="${locale}"]`).click();
  await page.unroute((u) => u.pathname === SUGGEST).catch(() => {});
  await page.route((u) => u.pathname === SUGGEST, (route) => route.fulfill({ json: real[locale] }));
  await openPanel(page);
  await setTarget(page, 700);
  await page.evaluate(() => document.querySelector('[data-action="ask"]').click());
  await page.getByTestId('suggestion').first().waitFor();
}

const overflowProbe = () => page.evaluate(() => {
  const sideways = document.documentElement.scrollWidth - document.documentElement.clientWidth;
  const past = [];
  for (const card of document.querySelectorAll('[data-testid="suggestion"], [data-testid="ai-suggest"] > div')) {
    const c = card.getBoundingClientRect();
    for (const el of card.querySelectorAll('*')) {
      const r = el.getBoundingClientRect();
      if (r.width && (r.right > c.right + 0.5 || r.left < c.left - 0.5)) past.push(el.tagName + '.' + (el.dataset.field ?? el.dataset.action ?? ''));
    }
  }
  const pills = [...document.querySelectorAll('[data-testid="suggestion"] [data-field="kcal"]')].map((p) => {
    const range = document.createRange(); range.selectNodeContents(p);
    return { text: p.textContent, lines: range.getClientRects().length, h: Math.round(p.getBoundingClientRect().height) };
  });
  return { sideways, past: [...new Set(past)], pills };
});

if (mode === 'head') {
  // Large text: the four corners in each language.
  result.largeText = [];
  for (const locale of ['en', 'vi']) {
    await withCards(locale);
    for (const width of [320, 390]) for (const scale of [100, 200]) {
      await page.setViewportSize({ width, height: 844 });
      await page.evaluate((s) => { document.documentElement.style.fontSize = `${s}%`; }, scale);
      await page.waitForTimeout(300);
      const m = await overflowProbe();
      result.largeText.push({ locale, width, scale, ...m });
      await page.getByTestId('suggestion').first().screenshot({ path: `${CAP}/large-${width}-${scale}-${locale}-card1.png` });
      console.log('large', locale, width, scale, JSON.stringify(m));
    }
    await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
  }

  // Focus ring on every panel control, by Tab, at 390, both schemes.
  result.focus = [];
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('li[data-slug="edamame"] [data-action="add"]').click();
  for (const scheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.locator('[data-action="toggle-suggest"]').focus();
    for (let i = 0; i < 12; i += 1) {
      const f = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el?.closest('[data-testid="ai-suggest"]')) return { outside: el?.tagName + ' ' + (el?.getAttribute('aria-label') ?? el?.textContent?.trim().slice(0, 30)) };
        const cs = getComputedStyle(el);
        const parse = (c) => c.match(/[\d.]+/g).map(Number);
        const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
        let bg; for (let n = el.parentElement; n; n = n.parentElement) { const c = parse(getComputedStyle(n).backgroundColor); if ((c[3] ?? 1) > 0) { bg = c; break; } }
        const [a, b] = [lum(parse(cs.outlineColor)), lum(bg)].sort((x, y) => y - x);
        const r = el.getBoundingClientRect();
        return { name: (el.getAttribute('aria-label') ?? el.textContent ?? el.type).trim().slice(0, 34), outline: `${cs.outlineWidth} ${cs.outlineStyle} ${cs.outlineColor}`, offset: cs.outlineOffset, ringContrast: Number(((a + 0.05) / (b + 0.05)).toFixed(2)), visible: r.top >= 0 && r.bottom <= innerHeight, focusVisible: el.matches(':focus-visible') };
      });
      result.focus.push({ scheme, ...f });
      if (f.outside) break;
      await page.keyboard.press('Tab');
    }
    await page.screenshot({ path: `${CAP}/focus-use-390-${scheme}.png` });
  }
  console.log(JSON.stringify(result.focus.filter((f) => f.outside || f.outline)));

  // "Use this bowl" by keyboard: focus afterwards.
  const use = page.getByTestId('suggestion').nth(2).locator('[data-action="use"]');
  await use.focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  result.afterUse = await page.evaluate(() => ({ focused: document.activeElement?.getAttribute('aria-label'), describedBy: document.activeElement?.getAttribute('aria-describedby') && document.getElementById(document.activeElement.getAttribute('aria-describedby'))?.textContent }));
  console.log('afterUse', JSON.stringify(result.afterUse));
  await page.unroute((u) => u.pathname === SUGGEST).catch(() => {});
}

// The chat launcher against the builder's controls at 390 px, Vietnamese, light, while scrolling.
await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
await page.setViewportSize({ width: 390, height: 844 });
await page.emulateMedia({ colorScheme: 'light' });
await page.locator('header button[lang="vi"]').click();
await page.reload();
await page.locator('li[data-slug="edamame"]').waitFor();
await page.waitForTimeout(500);
const scan = await page.evaluate(async () => {
  const launcher = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Trò chuyện với chúng tôi');
  if (!launcher) return { launcher: false };
  const controls = [...document.querySelectorAll('main button, main a, main input')].filter((e) => e !== launcher && !launcher.contains(e));
  const max = document.documentElement.scrollHeight - innerHeight;
  const hits = {};
  for (let y = 0; y <= max; y += 4) {
    window.scrollTo(0, y);
    await new Promise((r) => requestAnimationFrame(() => r()));
    const L = launcher.getBoundingClientRect();
    for (const c of controls) {
      const r = c.getBoundingClientRect();
      if (!r.width) continue;
      const w = Math.min(L.right, r.right) - Math.max(L.left, r.left);
      const h = Math.min(L.bottom, r.bottom) - Math.max(L.top, r.top);
      if (w > 0 && h > 0) {
        const key = (c.getAttribute('aria-label') ?? c.textContent ?? c.type).trim().slice(0, 40) + ` [${c.dataset.action ?? c.dataset.diet ?? c.tagName}]`;
        const e = (hits[key] ??= { from: y, to: y, maxW: 0, maxH: 0, maxArea: 0, ctrlW: Math.round(r.width), ctrlH: Math.round(r.height) });
        e.to = y; e.maxW = Math.max(e.maxW, Math.round(w)); e.maxH = Math.max(e.maxH, Math.round(h));
        e.maxArea = Math.max(e.maxArea, Math.round((w * h) / (r.width * r.height) * 100));
      }
    }
  }
  window.scrollTo(0, 0);
  await new Promise((r) => requestAnimationFrame(() => r()));
  const L = launcher.getBoundingClientRect();
  return { launcher: { x: Math.round(L.left), y: Math.round(L.top), w: Math.round(L.width), h: Math.round(L.height) }, maxScroll: max, hits };
});
result.launcher = scan;
await page.evaluate(() => window.scrollTo(0, 0));
await page.locator('header a').first().focus();
const tabHits = []; let tabbed = 0;
for (let i = 0; i < 120; i += 1) {
  await page.keyboard.press('Tab');
  await page.waitForTimeout(60);
  const hit = await page.evaluate(() => {
    const launcher = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Trò chuyện với chúng tôi');
    const el = document.activeElement;
    if (!launcher || !el || el === launcher || el.closest('footer')) return el?.closest('footer') ? 'footer' : null;
    const L = launcher.getBoundingClientRect(); const r = el.getBoundingClientRect();
    const w = Math.min(L.right, r.right) - Math.max(L.left, r.left); const h = Math.min(L.bottom, r.bottom) - Math.max(L.top, r.top);
    return w > 0 && h > 0 ? { el: (el.getAttribute('aria-label') ?? el.textContent).trim().slice(0, 40), overlap: `${Math.round(w)}x${Math.round(h)}`, of: `${Math.round(r.width)}x${Math.round(r.height)}` } : null;
  });
  tabbed += 1;
  if (hit === 'footer') break;
  if (hit) tabHits.push(hit);
}
result.tabHits = tabHits; result.tabbed = tabbed;
console.log('tabHits', tabbed, JSON.stringify(tabHits));
console.log('launcher', JSON.stringify(scan));
const scrollTo = Object.values(scan.hits ?? {})[0]?.from;
if (scrollTo !== undefined) {
  await page.evaluate((y) => window.scrollTo(0, y + 8), scrollTo);
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${CAP}/launcher-390-vi-${mode}.png` });
}
writeFileSync(OUT.replace('.json', `-${mode}.json`), `${JSON.stringify(result, null, 2)}\n`);
await browser.close();
