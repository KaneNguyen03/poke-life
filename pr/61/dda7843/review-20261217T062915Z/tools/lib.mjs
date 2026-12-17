import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';

const clone = process.env.CLONE ?? '<scratch>/clone';
const require = createRequire(`${clone}/package.json`);
export const { chromium } = require('@playwright/test');

export const OUT = process.env.OUT ?? '<scratch>/logs/live';
export const CAPS = process.env.CAPS ?? '~/qa-reviews/poke-life-pr61-dda7843/captures';
mkdirSync(OUT, { recursive: true });
mkdirSync(CAPS, { recursive: true });

export function save(name, data) {
  writeFileSync(`${OUT}/${name}.json`, JSON.stringify(data, null, 2));
  console.log(`saved ${name}`);
}

export async function step(name, fn) {
  try {
    const result = await fn();
    save(name, { ok: true, result });
    return result;
  } catch (error) {
    save(name, { ok: false, error: String(error?.stack ?? error) });
    console.log(`FAILED ${name}: ${error}`);
    return null;
  }
}

export async function setLang(page, lang) {
  const now = await page.locator('html').getAttribute('lang');
  if (now === lang) return;
  await page.getByRole('banner').getByRole('button', { name: lang, exact: true }).click();
  await page.waitForFunction((l) => document.documentElement.lang === l, lang);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

export async function setState(page, { width, scheme, lang, height }) {
  await page.setViewportSize({ width, height: height ?? (width < 1024 ? 844 : 900) });
  if (scheme) await page.emulateMedia({ colorScheme: scheme });
  if (lang) await setLang(page, lang);
  await page.waitForTimeout(150);
}

export async function loadImages(page) {
  await page.evaluate(async () => {
    const h = document.documentElement.scrollHeight;
    for (let y = 0; y < h; y += 400) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 30));
    }
    window.scrollTo(0, 0);
  });
  await page
    .waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 15000 })
    .catch(() => undefined);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

export async function capture(page, name, fullPage = true) {
  await loadImages(page);
  await page.screenshot({ path: `${CAPS}/${name}.png`, fullPage });
}

export const pageMetrics = (page) =>
  page.evaluate(() => {
    const hex = (rgb) => rgb;
    const root = getComputedStyle(document.documentElement);
    const brand = root.getPropertyValue('--color-brand').trim();
    const toRgb = (value) => {
      const probe = document.createElement('span');
      probe.style.color = value;
      document.body.append(probe);
      const c = getComputedStyle(probe).color;
      probe.remove();
      return c;
    };
    const brandRgb = toRgb(brand);
    const visible = (el) => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none';
    };
    const label = (el) =>
      (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 60);
    const controls = [...document.querySelectorAll('a[href], button, input, select, textarea')].filter(visible);
    const small = controls
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.width < 44 - 0.01 || r.height < 44 - 0.01)
      .map(({ el, r }) => ({
        name: label(el),
        tag: el.tagName,
        w: Math.round(r.width * 10) / 10,
        h: Math.round(r.height * 10) / 10,
        inSentence: el.tagName === 'A' && getComputedStyle(el).display === 'inline',
      }));
    const solid = controls
      .filter((el) => getComputedStyle(el).backgroundColor === brandRgb)
      .map((el) => ({ name: label(el), pressed: el.getAttribute('aria-pressed') }));
    return {
      brand,
      brandRgb: hex(brandRgb),
      controls: controls.length,
      small,
      solid,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    };
  });
