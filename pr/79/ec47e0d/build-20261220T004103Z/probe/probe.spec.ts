import { writeFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { expect, test } from '../../e2e/fixtures';

const OUT = process.env.PROBE_OUT ?? '';
const WIDTHS = [320, 340, 360, 375, 390];
const TEXT = [100, 150, 175, 200];

test.use({ colorScheme: 'light' });

async function setLocale(page: Page, locale: 'en' | 'vi') {
  await page.locator(`button[lang="${locale}"]`).first().click();
  await expect(page.locator('html')).toHaveAttribute('lang', locale);
}

async function frame(page: Page) {
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      }),
  );
}

async function overflow(page: Page) {
  return page.evaluate(() => {
    const html = document.documentElement;
    const dialog = document.querySelector('dialog[open]');
    return {
      page: html.scrollWidth - html.clientWidth,
      dialog: dialog ? dialog.scrollWidth - dialog.clientWidth : 0,
    };
  });
}

async function smallTargets(page: Page, scope: string) {
  return page.evaluate((selector) => {
    const root = document.querySelector(selector);
    if (!root) return ['no scope'];
    return [...root.querySelectorAll('button, a, textarea')]
      .map((element) => ({ element, box: element.getBoundingClientRect() }))
      .filter(({ box }) => box.width > 0 && (box.width < 44 || box.height < 44))
      .map(({ element, box }) => `${element.textContent?.trim() ?? ''} ${String(box.width)}x${String(box.height)}`);
  }, scope);
}

test('captures and large-text sweep', async ({ page, shop }) => {
  test.setTimeout(600_000);
  await page.goto('/');
  await shop.startDemo();
  const { adminPage } = await shop.openAdminView();
  await adminPage.goto('/admin/chat');
  const launcher = page.locator('button[aria-haspopup="dialog"]').last();
  await launcher.click();
  const drawer = page.locator('dialog[open]');
  await drawer.getByRole('textbox').fill('Is the salmon fresh today?');
  await drawer.getByRole('button', { name: 'Send' }).click();
  const thread = adminPage.locator('[data-thread-id]').first();
  await expect(thread).toBeVisible();
  await thread.click();
  await adminPage.getByRole('textbox').fill('Yes, caught this morning. Would you like it in a bowl?');
  await adminPage.getByRole('button', { name: 'Send' }).click();
  await expect(drawer.getByRole('list')).toContainText('Yes, caught this morning.');

  const results: Record<string, unknown>[] = [];
  for (const locale of ['en', 'vi'] as const) {
    await page.keyboard.press('Escape');
    await setLocale(page, locale);
    await setLocale(adminPage, locale);
    await launcher.click();
    await expect(page.locator('dialog[open]')).toBeVisible();
    for (const [width, height] of [
      [1440, 900],
      [390, 844],
    ] as const) {
      await page.setViewportSize({ width, height });
      await adminPage.setViewportSize({ width, height });
      await frame(page);
      await frame(adminPage);
      for (const scheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme: scheme });
        await adminPage.emulateMedia({ colorScheme: scheme });
        await frame(page);
        await frame(adminPage);
        await page.screenshot({ path: `${OUT}/drawer-${locale}-${String(width)}-${scheme}.png` });
        await adminPage.screenshot({
          path: `${OUT}/inbox-${locale}-${String(width)}-${scheme}.png`,
          fullPage: true,
        });
      }
      await page.emulateMedia({ colorScheme: 'light' });
      await adminPage.emulateMedia({ colorScheme: 'light' });
    }
    for (const width of WIDTHS)
      for (const text of TEXT) {
        for (const each of [page, adminPage]) {
          await each.setViewportSize({ width, height: 800 });
          await each.evaluate((size) => {
            document.documentElement.style.fontSize = `${String(size)}%`;
          }, text);
          await frame(each);
        }
        const drawerOpen = await overflow(page);
        await page.keyboard.press('Escape');
        await frame(page);
        const drawerClosed = await overflow(page);
        await launcher.click();
        await frame(page);
        const inbox = await overflow(adminPage);
        results.push({ locale, width, text, drawerOpen, drawerClosed, inbox });
      }
    for (const each of [page, adminPage])
      await each.evaluate(() => {
        document.documentElement.style.fontSize = '';
      });
    await page.setViewportSize({ width: 390, height: 844 });
    await adminPage.setViewportSize({ width: 390, height: 844 });
    await frame(page);
    results.push({
      locale,
      small390: {
        drawer: await smallTargets(page, 'dialog[open]'),
        launcherRow: await smallTargets(page, 'body > div > div:last-child'),
        inbox: await smallTargets(adminPage, 'main section'),
      },
    });
  }
  await page.keyboard.press('Escape');
  await page.keyboard.press('Tab');
  await launcher.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  results.push({
    focusRing: await page.evaluate(() => {
      const focused = document.activeElement;
      if (!focused) return null;
      const style = getComputedStyle(focused);
      return {
        element: `${focused.tagName} ${focused.textContent?.trim() ?? ''}`,
        matches: focused.matches(':focus-visible'),
        outline: `${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor}`,
        offset: style.outlineOffset,
      };
    }),
  });
  writeFileSync(`${OUT}/probe.json`, JSON.stringify(results, null, 1));
});
