import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';

const [repo, base, out] = process.argv.slice(2);
const { chromium } = createRequire(`${repo}/package.json`)('playwright');
const WIDTHS = [320, 340, 360, 375, 390];
const SCALES = [100, 150, 175, 200];
const browser = await chromium.launch();
const report = { largeText: [], targets: [], focus: null, aria: null, contrast: [] };

const context = await browser.newContext({ viewport: { width: 1440, height: 800 } });
await context.addInitScript(() => {
  if (!localStorage.getItem('poke-locale')) localStorage.setItem('poke-locale', 'en');
});
const shop = await context.newPage();
await shop.goto(`${base}/`);
await shop.getByRole('button', { name: 'Try the demo' }).click();
const [admin] = await Promise.all([
  context.waitForEvent('page'),
  shop.getByRole('button', { name: 'Open admin view' }).click(),
]);
await admin.waitForURL(/\/admin/);
async function view({ locale, scheme = 'light', width = 390 }) {
  await admin.evaluate((value) => localStorage.setItem('poke-locale', value), locale);
  await admin.emulateMedia({ colorScheme: scheme });
  await admin.setViewportSize({ width, height: 800 });
  return admin;
}

async function openStats(page) {
  await page.goto(`${base}/admin/stats`);
  await page.locator('h3').first().waitFor();
}

for (const locale of ['en', 'vi']) {
  const page = await view({ locale });
  await openStats(page);
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    for (const scale of SCALES) {
      await page.evaluate((s) => {
        document.documentElement.style.fontSize = `${String(s)}%`;
      }, scale);
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const cell = await page.evaluate(() => {
        const sideways = document.documentElement.scrollWidth - window.innerWidth;
        const offenders = [...document.querySelectorAll('main *')]
          .filter((el) => !el.closest('.sr-only'))
          .filter((el) => el.getBoundingClientRect().right > window.innerWidth + 0.5)
          .slice(0, 3)
          .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 40)} "${(el.textContent ?? '').trim().slice(0, 30)}"`);
        return { sideways, offenders };
      });
      report.largeText.push({ locale, width, scale, ...cell });
    }
  }
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '';
  });
}

{
  const page = await view({ locale: 'en' });
  await openStats(page);
  report.targets = await page.evaluate(() =>
    [...document.querySelectorAll('main a, main button, main input, [aria-label="Admin"] a')].map((el) => {
      const r = el.getBoundingClientRect();
      return `${el.tagName.toLowerCase()} "${(el.textContent || el.getAttribute('name') || '').trim()}" ${Math.round(r.width)}x${Math.round(r.height)}`;
    }),
  );
  await page.locator('input[name=to]').focus();
  for (let i = 0; i < 6; i += 1) {
    await page.keyboard.press('Tab');
    if (await page.evaluate(() => document.activeElement?.tagName === 'BUTTON')) break;
  }
  report.focus = await page.evaluate(() => {
    const el = document.activeElement;
    const s = getComputedStyle(el);
    return `${el.tagName.toLowerCase()} "${el.textContent}" outline ${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor} offset ${s.outlineOffset}`;
  });
  report.aria = {
    revenueTable: await page.getByRole('table', { name: 'Revenue per day' }).ariaSnapshot(),
    chartInTree: await page.locator('main svg').evaluate((svg) => svg.getAttribute('aria-hidden')),
    statusSection: await page.locator('section', { has: page.getByRole('heading', { name: 'Orders by status' }) }).last().ariaSnapshot(),
  };
}

const luminance = (rgb) => {
  const [r, g, b] = rgb.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return Math.floor(((x + 0.05) / (y + 0.05)) * 100) / 100;
};
for (const scheme of ['light', 'dark']) {
  const page = await view({ locale: 'en', scheme, width: 1440 });
  await openStats(page);
  const colors = await page.evaluate(() => {
    const rect = document.querySelector('main svg rect');
    const card = rect.closest('section');
    const bar = document.querySelector('main li [aria-hidden="true"] > div');
    const track = bar.parentElement;
    return {
      rect: getComputedStyle(rect).fill,
      card: getComputedStyle(card).backgroundColor,
      bar: getComputedStyle(bar).backgroundColor,
      track: getComputedStyle(track).backgroundColor,
      page: getComputedStyle(document.body).backgroundColor,
    };
  });
  report.contrast.push({
    scheme,
    ...colors,
    revenueBarOnCard: ratio(colors.rect, colors.card),
    barOnCard: ratio(colors.bar, colors.card),
    barOnTrack: ratio(colors.bar, colors.track),
  });
}
await browser.close();
writeFileSync(out, JSON.stringify(report, null, 1));
const bad = report.largeText.filter((c) => c.sideways > 0);
console.log(`large text: ${report.largeText.length} cells, ${bad.length} scroll sideways`);
for (const c of bad) console.log(JSON.stringify(c));
console.log('focus:', report.focus);
console.log('small targets:', report.targets.filter((t) => { const [w, h] = t.split(' ').at(-1).split('x').map(Number); return w < 44 || h < 44; }));
console.log('contrast:', JSON.stringify(report.contrast.map(({ scheme, revenueBarOnCard, barOnCard, barOnTrack }) => ({ scheme, revenueBarOnCard, barOnCard, barOnTrack }))));
console.log('chart aria-hidden:', report.aria.chartInTree);
