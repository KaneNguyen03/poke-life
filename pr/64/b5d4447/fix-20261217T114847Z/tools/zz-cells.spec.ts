import { writeFileSync } from 'node:fs';
import { expect, test } from './fixtures';

test('cart cells', async ({ page, shop }) => {
  await page.goto('/');
  const banner = page.getByRole('banner');
  await expect(banner.locator('a[href="/login"]')).toBeVisible();
  const found: Record<string, unknown> = {};
  for (const state of ['signed out', 'signed in']) {
  if (state === 'signed in') {
    await banner.getByRole('button', { name: 'en', exact: true }).click();
    await page.setViewportSize({ width: 1280, height: 720 });
    await shop.startDemo();
    await expect(page.getByTestId('current-user')).toBeVisible();
  }
  for (const language of ['en', 'vi']) {
    await banner.getByRole('button', { name: language, exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', language);
    for (const [width, size] of [
      [320, '100%'],
      [360, '100%'],
      [390, '200%'],
    ] as const) {
      await page.setViewportSize({ width, height: 800 });
      await page.evaluate((textSize) => {
        document.documentElement.style.fontSize = textSize;
      }, size);
      found[`${state} ${language} ${String(width)} px ${size}`] = await banner
        .locator('a[href="/cart"]')
        .evaluate((cart) => {
          const box = cart.getBoundingClientRect();
          const nav = cart.closest('nav')?.getBoundingClientRect();
          let hits = 0;
          let inside = 0;
          for (const across of [0.1, 0.5, 0.9])
            for (const down of [0.3, 0.5, 0.7]) {
              const [x, y] = [box.left + box.width * across, box.top + box.height * down];
              if (x < 0 || x >= document.documentElement.clientWidth) continue;
              inside += 1;
              const onTop = document.elementFromPoint(x, y);
              if (onTop && cart.contains(onTop)) hits += 1;
            }
          return {
            position: getComputedStyle(cart).position,
            cart: [box.left, box.right].map(Math.round),
            nav: nav ? [nav.left, nav.right].map(Math.round) : null,
            viewport: document.documentElement.clientWidth,
            pointsInViewport: inside,
            pointsOnCart: hits,
          };
        });
    }
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '';
    });
  }
  }
  writeFileSync(process.env.CELLS_OUT ?? 'cells.json', JSON.stringify(found, null, 1));
});
