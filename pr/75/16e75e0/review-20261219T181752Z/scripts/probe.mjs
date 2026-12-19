import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';

const require = createRequire('<scratch>/clone/package.json');
const { chromium } = require('@playwright/test');
const WEB = process.env.WEB;
const OUT = process.env.OUT;
const PASSWORD = process.env.DEV_PASSWORD;
const report = {};
const log = (k, v) => { report[k] = v; console.log(k, JSON.stringify(v)); };

function lum(rgb) {
  const [r, g, b] = rgb.map((c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const parse = (s) => (s.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number);
const ratio = (a, b) => { const [x, y] = [lum(parse(a)), lum(parse(b))].sort((p, q) => q - p); return Math.floor(((x + 0.05) / (y + 0.05)) * 100) / 100; };

let visitor = 10;
async function signIn(context, locale = 'en') {
  await context.setExtraHTTPHeaders({ 'cf-connecting-ip': `198.51.100.${visitor++}` });
  await context.addInitScript(() => { try { if (!sessionStorage.getItem('probe-locale-set')) { localStorage.setItem('poke-locale', 'en'); } } catch {} });
  const page = await context.newPage();
  await page.goto(`${WEB}/admin/login`);
  await page.getByLabel('Email').fill('admin@dev.poke');
  await page.getByLabel('Password').fill(PASSWORD);
  await page.locator('main form button[type="submit"]').click();
  await page.waitForURL(/\/admin$/);
  if (locale !== 'en') await page.evaluate((l) => { sessionStorage.setItem('probe-locale-set', '1'); localStorage.setItem('poke-locale', l); }, locale);
  return page;
}

const solid = (page) => page.evaluate(() => {
  const brand = getComputedStyle(document.documentElement).getPropertyValue('--color-brand').trim();
  const probe = document.createElement('div'); probe.style.color = brand; document.body.append(probe);
  const brandRgb = getComputedStyle(probe).color; probe.remove();
  return [...document.querySelectorAll('a, button, [role="button"], input[type="submit"]')]
    .filter((el) => el.getAttribute('aria-pressed') === null && getComputedStyle(el).backgroundColor === brandRgb && el.getClientRects().length > 0)
    .map((el) => el.textContent.trim());
});

const browser = await chromium.launch();
try {
  for (const scheme of process.env.PART === '2' ? [] : ['light', 'dark']) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: scheme });
    const page = await signIn(context);
    // states
    await page.route('**/api/v1/admin/stats?*', async (route) => { await new Promise((r) => setTimeout(r, 3000)); await route.fallback(); });
    await page.goto(`${WEB}/admin/stats`);
    await page.getByText('Loading the statistics…').waitFor();
    log(`${scheme}:solid:loading`, await solid(page));
    await page.unroute('**/api/v1/admin/stats?*');
    await page.getByRole('heading', { name: 'Revenue per day' }).waitFor();
    log(`${scheme}:solid:data`, await solid(page));
    const colours = await page.evaluate(() => {
      const rect = document.querySelector('svg rect');
      const card = rect.closest('section');
      const bar = document.querySelector('li div[aria-hidden="true"] > div');
      const track = bar.parentElement;
      const barCard = track.closest('section');
      return { rectFill: getComputedStyle(rect).fill, card: getComputedStyle(card).backgroundColor, bar: getComputedStyle(bar).backgroundColor, track: getComputedStyle(track).backgroundColor, barCard: getComputedStyle(barCard).backgroundColor };
    });
    log(`${scheme}:colours`, { ...colours, rectOnCard: ratio(colours.rectFill, colours.card), barOnTrack: ratio(colours.bar, colours.track), barOnCard: ratio(colours.bar, colours.barCard), trackOnCard: ratio(colours.track, colours.barCard) });
    await page.screenshot({ path: `${OUT}/probe-${scheme}-1280-data.png`, fullPage: true });
    if (scheme === 'light') {
      const aria = await page.locator('main').ariaSnapshot();
      writeFileSync(`${OUT}/aria-main.yml`, aria);
      log('aria:table rows', (aria.match(/- row "/g) ?? []).length);
      log('aria:has svg/img', /\bimg\b/.test(aria));
      log('aria:first rows', aria.split('\n').filter((l) => l.includes('row "')).slice(0, 3));
    }
    await page.goto(`${WEB}/admin/stats?from=2020-01-01&to=2020-01-01`);
    await page.getByText('No orders between these dates.').waitFor();
    log(`${scheme}:solid:empty`, await solid(page));
    await page.goto(`${WEB}/admin/stats?from=2026-12-03&to=2026-12-01`);
    await page.getByRole('alert').waitFor();
    log(`${scheme}:solid:error400`, await solid(page));
    log(`${scheme}:error400 text`, await page.getByRole('alert').innerText());
    await page.route('**/api/v1/admin/stats?*', (route) => route.fulfill({ status: 500, contentType: 'application/problem+json', body: JSON.stringify({ type: 'about:blank', title: 'x', status: 500, code: 'INTERNAL', traceId: 't' }) }));
    await page.goto(`${WEB}/admin/stats?from=2026-11-01&to=2026-11-02`);
    await page.getByRole('alert').waitFor({ timeout: 30000 });
    log(`${scheme}:solid:error500`, await solid(page));
    await page.unroute('**/api/v1/admin/stats?*');
    await context.close();
  }

  // targets and focus at 390
  {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await signIn(context);
    await page.goto(`${WEB}/admin/stats`);
    await page.getByRole('heading', { name: 'Revenue per day' }).waitFor();
    const boxes = {};
    for (const [name, loc] of [
      ['nav Home', page.getByRole('navigation', { name: 'Admin' }).getByRole('link').nth(0)],
      ['nav Orders board', page.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'Orders board' })],
      ['nav Catalog', page.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'Catalog' })],
      ['nav Statistics', page.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'Statistics' })],
      ['From', page.getByLabel('From')], ['To', page.getByLabel('To')], ['Show', page.getByRole('button', { name: 'Show' })],
    ]) { const b = await loc.boundingBox(); boxes[name] = `${Math.round(b.width)}x${Math.round(b.height)}`; }
    log('390:targets', boxes);
    log('390:current nav', await page.getByRole('navigation', { name: 'Admin' }).locator('[aria-current="page"]').innerText());
    await page.getByLabel('To').focus();
    for (let i = 0; i < 8; i++) { await page.keyboard.press('Tab'); if (await page.evaluate(() => document.activeElement?.tagName === 'BUTTON')) break; }
    const focus = await page.evaluate(() => { const el = document.activeElement; const s = getComputedStyle(el); return { el: el.textContent.trim(), outline: `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor}`, offset: s.outlineOffset }; });
    log('390:focus after To+Tab', focus);
    await page.screenshot({ path: `${OUT}/probe-light-390-data.png`, fullPage: true });
    // address, reload, back
    await page.getByLabel('From').fill('2026-12-01');
    await page.getByLabel('To').fill('2026-12-07');
    await page.getByRole('button', { name: 'Show' }).click();
    await page.waitForURL(/from=2026-12-01&to=2026-12-07/);
    await page.waitForFunction(() => document.querySelectorAll('table tbody tr').length === 7);
    const rowsA = await page.getByRole('table', { name: 'Revenue per day' }).getByRole('row').count();
    await page.reload();
    await page.getByRole('heading', { name: 'Revenue per day' }).waitFor();
    const afterReload = { url: new URL(page.url()).search, from: await page.getByLabel('From').inputValue(), to: await page.getByLabel('To').inputValue(), rows: await page.getByRole('table', { name: 'Revenue per day' }).getByRole('row').count() };
    await page.goBack();
    await page.waitForFunction(() => document.querySelectorAll('table tbody tr').length === 30, null, { timeout: 15000 }).catch(() => {});
    const afterBack = { url: new URL(page.url()).search, from: await page.getByLabel('From').inputValue(), to: await page.getByLabel('To').inputValue(), rows: await page.getByRole('table', { name: 'Revenue per day' }).getByRole('row').count() };
    log('address', { rowsAfterShow: rowsA, afterReload, afterBack });
    await context.close();
  }

  // large text sweep: 5 widths x 4 root sizes x en/vi x light/dark
  const cells = [];
  for (const scheme of ['light', 'dark'])
    for (const locale of ['en', 'vi']) {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
      const page = await signIn(context, locale);
      await page.goto(`${WEB}/admin/stats?from=2025-12-21&to=2026-12-20`);
      log(`sweep ${scheme} ${locale} html lang`, await page.evaluate(() => document.documentElement.lang));
      await page.locator('svg[aria-hidden="true"] rect').first().waitFor({ state: 'attached', timeout: 30000 });
      for (const width of [320, 340, 360, 375, 390])
        for (const size of [100, 150, 175, 200]) {
          await page.setViewportSize({ width, height: 844 });
          await page.evaluate((s) => { document.documentElement.style.fontSize = `${s}%`; }, size);
          await page.waitForTimeout(50);
          const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
          cells.push({ scheme, locale, width, size, overflow: m.sw > m.cw, ...m });
          if (width === 320 && size === 200) await page.screenshot({ path: `${OUT}/probe-${scheme}-${locale}-320-200.png`, fullPage: true });
        }
      await context.close();
    }
  log('large-text cells', cells.length);
  log('large-text overflowing', cells.filter((c) => c.overflow));
} finally {
  writeFileSync(`${OUT}/probe.json`, JSON.stringify(report, null, 2));
  await browser.close();
}
