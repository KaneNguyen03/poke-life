import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(`${process.cwd()}/package.json`);
const { chromium } = require('@playwright/test');
const [origin] = process.argv.slice(2);
const password = /^DEV_ACCOUNT_PASSWORD=(.*)$/m.exec(readFileSync('.env.example', 'utf8'))?.[1]?.trim();
const WIDTHS = (process.env.WIDTHS ?? "320,340,360,375,390,412").split(",").map(Number);
const SIZES = (process.env.SIZES ?? "100,110,125,150,175,200").split(",").map(Number);

const measure = () => {
  const header = document.querySelector('header');
  const name = (e) => (e.getAttribute('aria-label') ?? e.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 16);
  const controls = [...header.querySelectorAll('a, button')].map((element) => ({ element, box: element.getBoundingClientRect() }));
  const intersecting = [];
  for (let i = 0; i < controls.length; i += 1)
    for (let j = i + 1; j < controls.length; j += 1) {
      const [a, b] = [controls[i], controls[j]];
      const w = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left);
      const h = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top);
      if (w > 0.5 && h > 0.5) intersecting.push(`${name(a.element)}/${name(b.element)}`);
    }
  const covered = [];
  for (const { element, box } of controls) {
    let hidden = 0;
    const cap = Math.min(box.height, box.width) / 2;
    for (let x = 0; x < 5; x += 1)
      for (let y = 0; y < 5; y += 1) {
        const px = box.left + cap + ((box.width - 2 * cap) * x) / 4;
        const py = box.top + 2 + ((box.height - 4) * y) / 4;
        if (px >= innerWidth || py >= innerHeight) continue;
        const hit = document.elementFromPoint(px, py);
        if (hit && !element.contains(hit) && !hit.contains(element)) hidden += 1;
      }
    if (hidden) covered.push(`${name(element)} ${hidden}/25 points under another element`);
  }
  const small = controls.filter(({ box }) => box.width < 44 || box.height < 44).map(({ element, box }) => `${name(element)} ${box.width.toFixed(1)}x${box.height.toFixed(1)}`);
  const outside = [...header.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().right > innerWidth + 0.5 && !e.querySelector('*')).map(name);
  return { intersecting, covered, small, outside, scrollWidth: document.documentElement.scrollWidth, height: Math.round(header.getBoundingClientRect().height) };
};

const browser = await chromium.launch();
let failures = 0;
for (const state of ['signed-out', 'signed-in']) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  if (state === 'signed-in') {
    await page.goto(`${origin}/login`);
    await page.getByLabel('Email').fill('customer@dev.poke');
    await page.getByLabel('Password').fill(password);
    await page.locator('main').getByRole('button', { name: 'Sign in' }).click();
    await page.getByTestId('current-user').waitFor();
  }
  await page.goto(`${origin}/`);
  await page.getByTestId('product-card').first().waitFor();
  for (const lang of ['en', 'vi']) {
    await page.getByRole('banner').locator(`button[lang="${lang}"]`).click();
    await page.evaluate(() => document.fonts.ready);
    for (const size of SIZES) {
      const line = [];
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 844 });
        await page.evaluate((pct) => { document.documentElement.style.fontSize = `${pct}%`; window.scrollTo(0, 0); }, size);
        await page.waitForTimeout(120);
        const m = await page.evaluate(measure);
        const bad = [
          ...m.intersecting.map((pair) => `boxes intersect ${pair}`),
          ...m.covered,
          ...(size === 100 && width < 640 ? m.small.map((s) => `under 44: ${s}`) : []),
          ...m.outside.map((s) => `header past the viewport: ${s}`),
        ];
        failures += bad.length;
        line.push(`${width}: ${bad.length ? bad.join('; ') : 'ok'}${m.scrollWidth > width ? ` [page scrollWidth ${m.scrollWidth}]` : ''} (header ${m.height}px)`);
      }
      console.log(`${state} ${lang} ${size}%  ${line.join(' | ')}`);
    }
    await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
  }
  await context.close();
}
await browser.close();
console.log(`header problems: ${failures}`);
process.exit(failures === 0 ? 0 : 1);
