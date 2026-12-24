import { appendFileSync, mkdirSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { expect, test } from '../../e2e/fixtures';
import en from '../../apps/web/src/shared/i18n/locales/en.json';
import vi from '../../apps/web/src/shared/i18n/locales/vi.json';
import { collect, injectRecorder, type Recording } from './recorder';

const out = process.env.PROBE_OUT ?? `${__dirname}/out`;
const label = process.env.PROBE_LABEL ?? 'build';
mkdirSync(out, { recursive: true });

type Key = keyof typeof en;
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const L = (k: Key) => new RegExp(`^(${esc(en[k])}|${esc((vi as Record<string, string>)[k] ?? en[k])})$`);

function save(scenario: string, step: string, rec: Recording | null) {
  appendFileSync(`${out}/cold-${label}.jsonl`, `${JSON.stringify({ label, scenario, step, rec })}\n`);
}

async function cold(page: Page, scenario: string, path: string, wait = 1800, note = '') {
  await page.goto(path);
  await page.waitForTimeout(wait);
  save(scenario, `cold ${path}${note}`, await collect(page));
}

async function setStored(page: Page, value: string | null) {
  await page.evaluate((v) => {
    if (v === null) localStorage.removeItem('poke-locale');
    else localStorage.setItem('poke-locale', v);
  }, value);
}

const FULL: [string, string][] = [
  ['vi-VN', 'en'],
  ['en-US', 'vi'],
];

for (const [browserLocale, stored] of FULL)
  test.describe(() => {
    test.use({ locale: browserLocale });
    test(`full ${browserLocale} stored ${stored}`, async ({ page, context, shop }) => {
      const scenario = `${browserLocale} stored ${stored}`;
      await injectRecorder(context);
      await page.goto('/');
      await setStored(page, 'en');
      await page.reload();
      await shop.startDemo();
      await shop.buildBowl(['rice', 'salmon', 'edamame', 'shoyu']);
      await shop.addToCart();
      const orderId = await shop.checkOut('card');
      save(scenario, 'same document across demo sign-in, bowl, cart, checkout', await collect(page));
      await setStored(page, stored);
      for (const path of [
        '/',
        '/build',
        '/cart',
        '/checkout',
        '/orders',
        `/orders/${orderId}`,
        `/order-placed/${orderId}`,
        `/pay/${orderId}`,
        '/login',
        '/register',
        '/no-such-page',
        '/admin/login',
      ])
        await cold(page, scenario, path);

      await page.goto('/');
      const opened = context.waitForEvent('page');
      await page.getByRole('button', { name: L('demo.openAdmin') }).click();
      const admin = await opened;
      await admin.waitForURL('**/admin');
      await admin.waitForTimeout(3000);
      save(scenario, 'admin tab (Open admin view)', await collect(admin));
      await admin.close();

      for (const path of ['/admin', '/admin/orders', '/admin/catalog', '/admin/stats', '/admin/chat', '/admin/nope'])
        await cold(page, scenario, path);

      await page.route(/\/assets\/AdminLayout-[^/]*\.js$/, (route) => route.abort());
      await page.goto('/admin');
      await expect(page.getByRole('alert')).toBeVisible();
      save(scenario, 'route error page', await collect(page));
      await page.getByRole('alert').getByRole('link').click();
      await page.waitForURL((url) => url.pathname === '/');
      await page.waitForTimeout(1800);
      save(scenario, 'full load after "Back to home" (reloadDocument)', await collect(page));
      await page.unroute(/\/assets\/AdminLayout-[^/]*\.js$/);

      await page.goto('/');
      await page.waitForTimeout(800);
      await page.getByRole('banner').getByRole('button', { name: L('nav.signOut') }).click();
      await page.waitForTimeout(1500);
      save(scenario, 'same document across sign-out', await collect(page));
      await cold(page, scenario, '/', 1800, ' (after sign-out)');
      await cold(page, scenario, '/login', 1800, ' (after sign-out)');

    });
  });

const STATES: [string, string | null][] = [
  ['en-US', null],
  ['fr-FR', null],
  ['vi-VN', null],
  ['en-US', 'fr'],
  ['vi-VN', 'fr'],
  ['vi-VN', 'EN'],
];

for (const [browserLocale, stored] of STATES)
  test.describe(() => {
    test.use({ locale: browserLocale });
    test(`state ${browserLocale} stored ${String(stored)}`, async ({ page, context }) => {
      const scenario = `${browserLocale} stored ${String(stored)}`;
      await injectRecorder(context);
      await page.goto('/login');
      await setStored(page, stored);
      save(scenario, 'navigator.languages', {
        url: JSON.stringify(await page.evaluate(() => navigator.languages)),
        frames: [],
        events: [],
        fcp: null,
      });
      for (const path of ['/', '/build', '/login']) await cold(page, scenario, path, 1200);
    });
  });
