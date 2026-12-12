import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

const LANGUAGES = ['en', 'vi'];

const CELLS = [
  { width: 320, textSize: '100%' },
  { width: 360, textSize: '100%' },
  { width: 390, textSize: '200%' },
];

const NO_PROBLEMS = Object.fromEntries(
  LANGUAGES.flatMap((language) =>
    CELLS.map(({ width, textSize }) => [`${language} ${String(width)} px ${textSize}`, []]),
  ),
);

function headerProblems(page: Page) {
  return page
    .getByRole('banner')
    .locator('a, button, span')
    .evaluateAll((elements) => {
      const shown = elements
        .map((element) => ({
          element,
          name: element.textContent.trim(),
          box: element.getBoundingClientRect(),
        }))
        .filter(({ box }) => box.width > 1 && box.height > 1);
      const pastTheEdge = shown
        .filter(({ box }) => box.left < -1 || box.right > window.innerWidth + 1)
        .map(({ name }) => `${name} past the edge`);
      const badgeUnderWordmark = (x: Element, y: Element) =>
        x.matches('a[href="/"]') && getComputedStyle(y).pointerEvents === 'none';
      const overlaps = shown.flatMap((a, index) =>
        shown
          .slice(index + 1)
          .filter(
            (b) =>
              !a.element.contains(b.element) &&
              !b.element.contains(a.element) &&
              !badgeUnderWordmark(a.element, b.element) &&
              !badgeUnderWordmark(b.element, a.element) &&
              Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left) > 1 &&
              Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top) > 1,
          )
          .map((b) => `${a.name} / ${b.name}`),
      );
      return [...overlaps, ...pastTheEdge];
    });
}

async function problemsByCell(page: Page) {
  const banner = page.getByRole('banner');
  const found: Record<string, string[]> = {};
  for (const language of LANGUAGES) {
    await banner.getByRole('button', { name: language, exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', language);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    for (const { width, textSize } of CELLS) {
      await page.setViewportSize({ width, height: 800 });
      await page.evaluate((size) => {
        document.documentElement.style.fontSize = size;
      }, textSize);
      found[`${language} ${String(width)} px ${textSize}`] = await headerProblems(page);
    }
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '';
    });
  }
  await banner.getByRole('button', { name: 'en', exact: true }).click();
  return found;
}

test.describe(
  'header',
  { annotation: { type: 'allure.label.feature', description: 'Web shell and i18n' } },
  () => {
    test('no header item, the slot badge and the signed-in name included, overlaps another or passes the edge, in English and Vietnamese, at 320 and 360 px and at 390 px with 200 % text, signed out and signed in', async ({
      page,
      shop,
    }) => {
      await page.goto('/');
      await expect(page.getByRole('banner').locator('a[href="/login"]')).toBeVisible();
      const signedOut = await problemsByCell(page);
      await page.setViewportSize({ width: 1280, height: 720 });
      await shop.startDemo();
      await expect(page.getByTestId('current-user')).toBeVisible();
      const signedIn = await problemsByCell(page);
      expect({ signedOut, signedIn }).toEqual({ signedOut: NO_PROBLEMS, signedIn: NO_PROBLEMS });
    });
  },
);
