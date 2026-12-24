import { appendFileSync, mkdirSync } from 'node:fs';
import { test } from '../../e2e/fixtures';

const out = process.env.PROBE_OUT ?? `${__dirname}/out`;
const label = process.env.PROBE_LABEL ?? 'build';
const loads = Number(process.env.PROBE_LOADS ?? 10);
mkdirSync(out, { recursive: true });

function firstText() {
  const w = window as unknown as { __t?: { text: number | null; lang: string | null; fcp: number | null } };
  w.__t = { text: null, lang: null, fcp: null };
  const tick = () => {
    if ((document.querySelector('h1')?.textContent ?? '') !== '') {
      w.__t!.text = performance.now();
      w.__t!.lang = document.documentElement.lang;
      return;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) if (e.name === 'first-contentful-paint') w.__t!.fcp = e.startTime;
  }).observe({ type: 'paint', buffered: true });
}

for (const [browserLocale, stored] of [
  ['en-US', 'vi'],
  ['vi-VN', 'en'],
] as const)
  test.describe(() => {
    test.use({ locale: browserLocale });
    test(`timing ${stored} stored in ${browserLocale}`, async ({ page }) => {
      await page.goto('/login');
      await page.evaluate((v) => localStorage.setItem('poke-locale', v), stored);
      await page.addInitScript(firstText);
      for (let i = 0; i <= loads; i += 1) {
        await page.goto('/build');
        await page.waitForFunction(() => (window as unknown as { __t: { text: number | null; fcp: number | null } }).__t.text !== null);
        await page.waitForTimeout(300);
        const t = await page.evaluate(() => (window as unknown as { __t: unknown }).__t);
        const load = (await import('node:os')).loadavg()[0];
        if (i > 0) appendFileSync(`${out}/timing-${label}.jsonl`, `${JSON.stringify({ label, stored, browserLocale, i, load, ...(t as object) })}\n`);
      }
    });
  });
