import { writeFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { expect, test } from '../../e2e/fixtures';

const OUT = process.env.PROBE_OUT ?? '';
const WIDTHS = [320, 340, 360, 375, 390];
const TEXT = [100, 150, 175, 200];
const PAGES = ['/', '/build', '/cart'] as const;
const name = (path: string) => (path === '/' ? 'menu' : path.slice(1));

async function frame(page: Page) {
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      }),
  );
}

async function go(page: Page, path: string) {
  await page.evaluate((to) => {
    window.history.pushState(null, '', to);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, path);
  await page.waitForURL(`**${path}`);
  await frame(page);
}

function measure(page: Page) {
  return page.evaluate(() => {
    const html = document.documentElement;
    const launcher = document
      .querySelector('aside[aria-label] button[aria-haspopup="dialog"]')
      ?.getBoundingClientRect();
    const bar = document.querySelector('[data-testid="bowl-summary"]')?.getBoundingClientRect();
    const dialog = document.querySelector('dialog[open]');
    return {
      page: html.scrollWidth - html.clientWidth,
      dialog: dialog ? dialog.scrollWidth - dialog.clientWidth : 0,
      launcherInView: launcher
        ? launcher.left >= 0 && launcher.right <= html.clientWidth && launcher.bottom <= innerHeight
        : null,
      launcherWidth: launcher ? Math.round(launcher.width) : null,
      boxes: launcher
        ? [launcher.top, launcher.bottom, bar?.top ?? -1, bar?.bottom ?? -1, innerHeight, scrollY].map(Math.round)
        : null,
      overBar:
        launcher && bar
          ? Math.round(
              Math.max(0, Math.min(launcher.right, bar.right) - Math.max(launcher.left, bar.left)) *
                Math.max(0, Math.min(launcher.bottom, bar.bottom) - Math.max(launcher.top, bar.top)),
            )
          : null,
      gapToBar: launcher && bar ? Math.round(bar.top - launcher.bottom) : null,
      belowHeader: launcher
        ? Math.round(launcher.top - (document.querySelector('header')?.getBoundingClientRect().bottom ?? 0))
        : null,
      barRem: bar ? Number((bar.height / parseFloat(getComputedStyle(html).fontSize)).toFixed(2)) : null,
    };
  });
}

async function setText(page: Page, size: number) {
  await page.evaluate((value) => {
    document.documentElement.style.fontSize = `${String(value)}%`;
  }, size);
  await frame(page);
}

async function tabStops(page: Page) {
  return page.evaluate(() => {
    const focusable = [
      ...document.querySelectorAll<HTMLElement>('a[href], button, input, textarea, select'),
    ].filter((element) => element.offsetParent !== null || element.closest('aside'));
    return (
      focusable.findIndex((element) => element.closest('aside[aria-label]') !== null) + 1
    );
  });
}

async function obscured(page: Page) {
  const hidden: string[] = [];
  await page.evaluate(() => {
    window.scrollTo(0, 0);
    (document.activeElement as HTMLElement | null)?.blur();
  });
  for (let step = 0; step < 150; step += 1) {
    await page.keyboard.press('Tab');
    const hit = await page.evaluate(() => {
      const focused = document.activeElement;
      if (!focused || focused === document.body || focused.closest('aside[aria-label]')) return null;
      const box = focused.getBoundingClientRect();
      const cover = document
        .querySelector('aside[aria-label] button[aria-haspopup="dialog"]')
        ?.getBoundingClientRect();
      if (!cover) return null;
      const x = Math.max(0, Math.min(box.right, cover.right) - Math.max(box.left, cover.left));
      const y = Math.max(0, Math.min(box.bottom, cover.bottom) - Math.max(box.top, cover.top));
      return x * y > 0 ? `${focused.tagName} ${focused.textContent?.trim().slice(0, 30) ?? ''} ${String(Math.round((100 * x * y) / (box.width * box.height)))}%` : null;
    });
    if (hit) hidden.push(hit);
  }
  return hidden;
}

test('launcher captures and large-text sweep', async ({ page, shop }) => {
  test.setTimeout(900_000);
  await page.goto('/');
  await shop.startDemo();
  const { adminPage } = await shop.openAdminView();
  await adminPage.goto('/admin/chat');
  await shop.buildBowl(['rice', 'salmon', 'edamame', 'shoyu']);
  await shop.addToCart();
  const results: Record<string, unknown>[] = [];

  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    for (const [width, height] of [
      [390, 844],
      [1440, 900],
    ] as const) {
      await page.setViewportSize({ width, height });
      for (const path of PAGES) {
        await go(page, path);
        await page.screenshot({
          path: `${OUT}/launcher-${name(path)}-${String(width)}-${scheme}.png`,
        });
        results.push({ capture: `${name(path)} ${String(width)} ${scheme}`, ...(await measure(page)) });
      }
    }
  }
  await page.emulateMedia({ colorScheme: 'light' });

  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of PAGES) {
    await go(page, path);
    results.push({
      tab: name(path),
      launcherTabStop: await tabStops(page),
      focusedUnderLauncher: await obscured(page),
    });
  }

  await go(page, '/');
  await page.getByRole('button', { name: 'Chat with us' }).click();
  const drawer = page.locator('dialog[open]');
  for (let n = 1; n <= 6; n += 1) {
    await drawer.getByRole('textbox').fill(`Large text ${String(n)}`);
    await drawer.getByRole('button', { name: 'Send' }).click();
  }
  await expect(drawer.locator('li[data-state="failed"]')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await adminPage.locator('[data-thread-id]').first().click();

  for (const locale of ['en', 'vi'] as const) {
    for (const each of [page, adminPage]) {
      await each.locator(`button[lang="${locale}"]`).first().click();
      await expect(each.locator('html')).toHaveAttribute('lang', locale);
    }
    for (const width of WIDTHS)
      for (const text of TEXT) {
        await page.setViewportSize({ width, height: 800 });
        await adminPage.setViewportSize({ width, height: 800 });
        await setText(page, text);
        await setText(adminPage, text);
        const cell: Record<string, unknown> = { locale, width, text };
        for (const path of PAGES) {
          await go(page, path);
          cell[name(path)] = await measure(page);
        }
        await go(page, '/');
        await page.getByRole('button', { name: /^(Chat with us|Trò chuyện)/ }).click();
        await frame(page);
        cell.drawerRefused = await measure(page);
        await page.keyboard.press('Escape');
        cell.inbox = await measure(adminPage);
        results.push(cell);
      }
  }
  writeFileSync(`${OUT}/probe.json`, JSON.stringify(results, null, 1));
});
