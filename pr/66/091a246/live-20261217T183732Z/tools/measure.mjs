import { writeFileSync } from 'node:fs';
import { chromium, openContext, setLocale, signedInSetup, WEB } from './lib.mjs';

const mode = process.argv[2] ?? 'signed-in';
const visitor = process.argv[3] ?? '198.51.100.40';
const OUTDIR = process.env.MEASURE_OUT ?? '<scratch>/live';
const WIDTHS = [320, 340, 360, 375, 390];
const SIZES = [100, 150, 175, 200];
const LOCALES = ['en', 'vi'];

const browser = await chromium.launch();
const context = await openContext(browser, visitor);
const page = await context.newPage();

let pages;
let ids = {};
if (mode === 'signed-in') {
  ids = await signedInSetup(page, visitor);
  pages = [
    ['/checkout', '/checkout'],
    ['/pay/:orderId', `/pay/${ids.cardId}`],
    ['/order-placed/:orderId', `/order-placed/${ids.cashId}`],
    ['/orders', '/orders'],
    ['/orders/:id', `/orders/${ids.cashId}`],
  ];
} else {
  await page.goto(`${WEB}/`);
  await page.locator('[data-slug="classic-salmon"] [data-action="add-to-cart"]').click();
  pages = [
    ['/checkout', '/checkout'],
    ['/orders', '/orders'],
    ['/orders/:id', '/orders/01a284b1-08db-776d-9fb0-6d24bd86aa20'],
    ['/login', '/login'],
    ['/register', '/register'],
  ];
}

async function settle() {
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))));
}

const overflowCells = [];
const sweep = [];
for (const [name, path] of pages) {
  for (const locale of LOCALES) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${WEB}${path}`);
    await setLocale(page, locale);
    await settle();
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 844 });
      for (const size of SIZES) {
        await page.evaluate((pct) => {
          document.documentElement.style.fontSize = `${pct}%`;
        }, size);
        await settle();
        const cell = await page.evaluate(() => {
          const root = document.documentElement;
          const over = root.scrollWidth - window.innerWidth;
          const culprits =
            over > 0
              ? [...document.querySelectorAll('body *')]
                  .filter((el) => el.getBoundingClientRect().right > window.innerWidth + 0.5)
                  .slice(-3)
                  .map((el) => `${el.tagName.toLowerCase()}${el.dataset.testid ? `[${el.dataset.testid}]` : ''}:${(el.textContent ?? '').trim().slice(0, 30)}`)
              : [];
          return { scrollWidth: root.scrollWidth, innerWidth: window.innerWidth, over, culprits };
        });
        const row = { page: name, locale, width, size, ...cell };
        sweep.push(row);
        if (cell.over > 0) overflowCells.push(row);
      }
    }
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '';
    });
  }
}

const targets = [];
const focus = [];
await page.setViewportSize({ width: 390, height: 844 });
for (const [name, path] of pages) {
  await page.goto(`${WEB}${path}`);
  await setLocale(page, 'en');
  await settle();
  const small = await page.evaluate(() => {
    const controls = [...document.querySelectorAll('main a, main button, main input, main textarea, main select, footer a')];
    return controls
      .map((el) => {
        const inSentence = el.tagName === 'A' && el.parentElement?.tagName === 'P' && el.parentElement.textContent.trim() !== el.textContent.trim();
        const box = (el.type === 'radio' ? el.closest('label') : el).getBoundingClientRect();
        return { el: `${el.tagName.toLowerCase()}${el.type ? `[${el.type}]` : ''}:${(el.textContent || el.name || '').trim().slice(0, 30)}`, w: Math.round(box.width * 10) / 10, h: Math.round(box.height * 10) / 10, inSentence, visible: box.width > 0 && box.height > 0 };
      })
      .filter((c) => c.visible);
  });
  targets.push({ page: name, controls: small.length, under: small.filter((c) => !c.inSentence && (c.w < 44 || c.h < 44)), inSentence: small.filter((c) => c.inSentence).map((c) => c.el) });

  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Tab');
  const stops = [];
  for (let i = 0; i < 60; i += 1) {
    const info = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body || el.dataset.tabSeen) return null;
      el.dataset.tabSeen = '1';
      const style = getComputedStyle(el);
      return {
        el: `${el.tagName.toLowerCase()}:${(el.textContent || el.getAttribute('aria-label') || el.name || '').trim().slice(0, 24)}`,
        key: el.outerHTML.slice(0, 120),
        ring: `${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor} offset ${style.outlineOffset}`,
        focusVisible: el.matches(':focus-visible'),
      };
    });
    if (!info) break;
    stops.push(info);
    await page.keyboard.press('Tab');
  }
  const rings = [...new Set(stops.map((s) => s.ring))];
  focus.push({ page: name, stops: stops.length, rings, missing: stops.filter((s) => !s.focusVisible || !s.ring.startsWith('solid 3px')).map((s) => s.el) });
}

const cls = [];
const shadow = {};
if (mode === 'signed-in') {
  for (const [name, path] of [['/orders', '/orders'], ['/orders/:id', `/orders/${ids.cashId}`]]) {
    for (const width of [390, 1440]) {
      const probe = await context.newPage();
      await probe.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      await probe.addInitScript(() => {
        window.__shifts = [];
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.__shifts.push({ value: entry.value, sources: entry.sources.map((s) => s.node?.nodeName ?? '?') });
        }).observe({ type: 'layout-shift', buffered: true });
      });
      await probe.goto(`${WEB}${path}`);
      await probe.waitForLoadState('networkidle');
      await probe.waitForTimeout(2000);
      const shifts = await probe.evaluate(() => window.__shifts);
      cls.push({ page: name, width, cls: Math.round(shifts.reduce((sum, s) => sum + s.value, 0) * 10000) / 10000, shifts });
      await probe.close();
    }
  }
  await page.goto(`${WEB}/orders/${ids.cashId}`);
  await settle();
  for (const scheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: scheme });
    await settle();
    shadow[scheme] = await page.evaluate(() => {
      const card = document.querySelector('[data-testid="timeline"]').closest('section');
      const s = getComputedStyle(card);
      return { boxShadow: s.boxShadow, background: s.backgroundColor };
    });
  }
  await page.emulateMedia({ colorScheme: 'light' });
}

const result = { mode, ids, cells: sweep.length, overflow: overflowCells, targets, focus, cls, shadow };
writeFileSync(`${OUTDIR}/measure-${mode}.json`, JSON.stringify({ ...result, sweep }, null, 1));
console.log(JSON.stringify(result, null, 1).slice(0, 6000));
await browser.close();
