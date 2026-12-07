import { readFileSync } from 'node:fs';
import type { Page, Response } from '@playwright/test';
import type { Shop } from '../clone/e2e/fixtures';

export const CLONE = '/tmp/tmp.Ua3wcltSDp/clone';
export const SAUCE_BOWL = ['rice', 'salmon', 'edamame', 'shoyu'];

export const locales = {
  en: JSON.parse(readFileSync(`${CLONE}/apps/web/src/shared/i18n/locales/en.json`, 'utf8')) as Record<string, string>,
  vi: JSON.parse(readFileSync(`${CLONE}/apps/web/src/shared/i18n/locales/vi.json`, 'utf8')) as Record<string, string>,
};

export interface Contact {
  name: string;
  phone: string;
  address: string;
  note?: string;
}

export interface OrderJson {
  id: string;
  number: number;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  contactName: string;
  phone: string;
  address: string;
  note: string | null;
  subtotalVnd: number;
  deliveryFeeVnd: number;
  totalVnd: number;
  totalKcal: number;
  createdAt: string;
  lines: { nameEn: string; nameVi: string; quantity: number; unitPriceVnd: number }[];
  events: { from: string | null; to: string; by: string; reason: string | null; at: string }[];
}

export async function startDemoWithToken(page: Page, shop: Shop): Promise<string> {
  const answer = page.waitForResponse(
    (response: Response) =>
      response.request().method() === 'POST' &&
      new URL(response.url()).pathname === '/api/v1/demo/sandboxes',
  );
  await shop.startDemo();
  return ((await (await answer).json()) as { accessToken: string }).accessToken;
}

export async function placeOrder(
  page: Page,
  shop: Shop,
  method: 'cash' | 'card',
  contact?: Contact,
): Promise<string> {
  await shop.buildBowl(SAUCE_BOWL);
  await shop.addToCart();
  await page.getByRole('link', { name: 'Checkout', exact: true }).click();
  if (contact) {
    await page.locator('input[name="contactName"]').fill(contact.name);
    await page.locator('input[name="phone"]').fill(contact.phone);
    await page.locator('input[name="address"]').fill(contact.address);
    if (contact.note) await page.locator('textarea[name="note"]').fill(contact.note);
  }
  return shop.checkOut(method);
}

export async function apiCall(
  page: Page,
  token: string,
  method: string,
  path: string,
  body?: unknown,
  headers: Record<string, string> = {},
): Promise<{ status: number; body: unknown }> {
  return page.evaluate(
    async ({ token, method, path, body, headers }) => {
      const response = await fetch(path, {
        method,
        headers: {
          authorization: `Bearer ${token}`,
          ...(body === undefined ? {} : { 'content-type': 'application/json' }),
          ...headers,
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      const text = await response.text();
      return { status: response.status, body: text ? (JSON.parse(text) as unknown) : null };
    },
    { token, method, path, body, headers },
  );
}

export async function watchForLeaks(page: Page, markers: string[]): Promise<void> {
  await page.evaluate((markers) => {
    const w = window as unknown as { __leaks: unknown[]; __obs?: MutationObserver };
    w.__leaks = [];
    const check = (where: string, text: string) => {
      for (const marker of markers)
        if (text.includes(marker)) w.__leaks.push({ marker, where, path: location.pathname });
    };
    const scan = () => {
      check('page', `${document.body.innerText}\n${document.body.innerHTML}`);
    };
    scan();
    w.__obs?.disconnect();
    w.__obs = new MutationObserver((records) => {
      for (const record of records)
        for (const node of record.addedNodes)
          check('added', `${node.textContent ?? ''}\n${node instanceof Element ? node.outerHTML : ''}`);
      scan();
    });
    w.__obs.observe(document.documentElement, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
    });
  }, markers);
}

export const leaksOf = (page: Page) =>
  page.evaluate(() => (window as unknown as { __leaks: unknown[] }).__leaks);

export async function navigateInApp(page: Page, path: string): Promise<void> {
  await page.evaluate((path) => {
    history.pushState({}, '', path);
    dispatchEvent(new PopStateEvent('popstate'));
  }, path);
}

export function hold(): { promise: Promise<void>; release: () => void } {
  const gate = Promise.withResolvers<void>();
  return { promise: gate.promise, release: () => gate.resolve() };
}
