import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

const NARROW_WIDTHS = [320, 360];

function intersectingHeaderControls(page: Page) {
  return page
    .getByRole('banner')
    .locator('a, button')
    .evaluateAll((controls) => {
      const boxes = controls.map((control) => ({
        name: control.textContent.trim(),
        box: control.getBoundingClientRect(),
      }));
      return boxes.flatMap((a, index) =>
        boxes
          .slice(index + 1)
          .filter(
            (b) =>
              Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left) > 1 &&
              Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top) > 1,
          )
          .map((b) => `${a.name} / ${b.name}`),
      );
    });
}

async function intersectionsInVietnameseByWidth(page: Page) {
  const banner = page.getByRole('banner');
  await banner.getByRole('button', { name: 'vi', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const byWidth: Record<number, string[]> = {};
  for (const width of NARROW_WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    byWidth[width] = await intersectingHeaderControls(page);
  }
  await banner.getByRole('button', { name: 'en', exact: true }).click();
  return byWidth;
}

test.describe(
  'header',
  { annotation: { type: 'allure.label.feature', description: 'Web shell and i18n' } },
  () => {
    test('no two header controls intersect in Vietnamese at 320 and 360 px, signed out and signed in', async ({
      page,
      shop,
    }) => {
      await page.goto('/');
      await expect(page.getByRole('banner').locator('a[href="/login"]')).toBeVisible();
      const signedOut = await intersectionsInVietnameseByWidth(page);
      await page.setViewportSize({ width: 1280, height: 720 });
      await shop.startDemo();
      await expect(page.getByTestId('current-user')).toBeVisible();
      const signedIn = await intersectionsInVietnameseByWidth(page);
      expect({ signedOut, signedIn }).toEqual({
        signedOut: { 320: [], 360: [] },
        signedIn: { 320: [], 360: [] },
      });
    });
  },
);
