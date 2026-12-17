import { writeFileSync } from 'node:fs';
import { test } from '@playwright/test';

test('measure the cart against its nav and the wordmark text against the badge', async ({ page }) => {
  await page.goto('/');
  const banner = page.getByRole('banner');
  await banner.locator('a[href="/login"]').waitFor();
  const rows: unknown[] = [];
  for (const language of ['en', 'vi']) {
    await banner.getByRole('button', { name: language, exact: true }).click();
    await page.waitForFunction((l) => document.documentElement.lang === l, language);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    for (const [width, size] of [[320, '100%'], [360, '100%'], [390, '200%'], [390, '100%']] as const) {
      await page.setViewportSize({ width, height: 800 });
      await page.evaluate((s) => { document.documentElement.style.fontSize = s; }, size);
      rows.push(await page.evaluate(([l, w, s]) => {
        const nav = document.querySelector('header nav')!.getBoundingClientRect();
        const cart = document.querySelector('header a[href="/cart"]')!.getBoundingClientRect();
        const link = document.querySelector('header a[href="/"]')!;
        const range = document.createRange();
        range.selectNodeContents(link);
        const text = range.getBoundingClientRect();
        const badge = [...document.querySelectorAll('header span')].find((e) => getComputedStyle(e).pointerEvents === 'none')!.getBoundingClientRect();
        return {
          cell: `${l} ${w} ${s}`,
          navRight: Math.round(nav.right), cartLeft: Math.round(cart.left), cartRight: Math.round(cart.right),
          cartCutPx: Math.max(0, Math.round(cart.right - nav.right)), innerWidth: window.innerWidth,
          textBottom: Math.round(text.bottom * 10) / 10, badgeTop: Math.round(badge.top * 10) / 10,
          gap: Math.round((badge.top - text.bottom) * 10) / 10,
          textLeftRight: [Math.round(text.left), Math.round(text.right)], badgeLeftRight: [Math.round(badge.left), Math.round(badge.right)],
        };
      }, [language, width, size] as const));
    }
    await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
  }
  writeFileSync(process.env.PROBE_OUT ?? 'probe.json', JSON.stringify(rows, null, 1));
});
