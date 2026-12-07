import { readFileSync } from 'node:fs';
import { expect, test } from '../clone/e2e/fixtures';
import {
  CLONE,
  hold,
  leaksOf,
  navigateInApp,
  placeOrder,
  watchForLeaks,
  type OrderJson,
} from './helpers';

const A = {
  name: 'Alice Probe',
  phone: '0912345678',
  address: '11 Alpha Lane QA',
  note: 'alpha-note-QA',
};

async function aWithOneOrder(page: import('@playwright/test').Page, shop: import('../clone/e2e/fixtures').Shop) {
  await page.goto('/');
  await shop.startDemo();
  const a1 = await placeOrder(page, shop, 'cash', A);
  const listed = (await shop.customerGet('/api/v1/orders')).body as OrderJson[];
  const number = listed.find((order) => order.id === a1)?.number;
  if (number === undefined) throw new Error('no number');
  return { a1, markers: [A.name, A.phone, A.address, A.note, a1, `#${String(number)}<`, `#${String(number)}\n`] };
}

const signOut = async (page: import('@playwright/test').Page) => {
  await page.getByRole('banner').getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('button', { name: 'Try the demo' })).toBeVisible();
};

const signedOutOffer = async (page: import('@playwright/test').Page, path: string) => {
  await expect(page.getByRole('button', { name: 'Try the demo' })).toBeVisible();
  await expect(page.locator('input[name="email"]')).toBeVisible();
  await expect(page.locator('input[name="password"]')).toBeVisible();
  await expect(page.getByRole('banner').getByRole('link', { name: 'Orders' })).toHaveCount(0);
  expect(new URL(page.url()).pathname).toBe(path);
};

test('A signs out on /orders/:id; B starts a demo on the same page, then opens /orders and A\'s URL in-app', async ({
  page,
  shop,
}) => {
  const { a1, markers } = await aWithOneOrder(page, shop);
  await page.getByRole('banner').getByRole('link', { name: 'Orders' }).click();
  await expect(page.getByTestId('orders').locator('li')).toHaveCount(1);
  await page.getByTestId('orders').locator('[data-field="number"]').click();
  await expect(page.getByTestId('order')).toHaveAttribute('data-status', 'PLACED');
  await expect(page.locator('[data-field="contact-name"]')).toHaveText(A.name);
  await expect(page.locator('[data-field="note"]')).toHaveText(A.note);

  await signOut(page);
  await watchForLeaks(page, markers);
  await signedOutOffer(page, `/orders/${a1}`);

  const detail = hold();
  let detailRequests = 0;
  await page.route(`**/api/v1/orders/${a1}`, async (route) => {
    detailRequests += 1;
    await detail.promise;
    await route.fallback();
  });
  await shop.startDemo();
  await expect.poll(() => detailRequests).toBe(1);
  await expect(page.getByText('Loading your order…')).toBeVisible();
  await page.waitForTimeout(700);
  const duringHold = await page.locator('main').innerText();
  detail.release();
  await expect(page.getByTestId('order-error')).toHaveText('We cannot find this order.');
  await expect(page.getByTestId('order')).toHaveCount(0);

  const history = hold();
  let historyRequests = 0;
  await page.route('**/api/v1/orders?*', async (route) => {
    historyRequests += 1;
    await history.promise;
    await route.fallback();
  });
  await page.getByRole('banner').getByRole('link', { name: 'Orders' }).click();
  await expect.poll(() => historyRequests).toBe(1);
  await expect(page.getByText('Loading your orders…')).toBeVisible();
  await page.waitForTimeout(700);
  const historyDuringHold = await page.locator('main').innerText();
  history.release();
  await expect(page.getByTestId('orders-empty')).toBeVisible();

  await navigateInApp(page, `/orders/${a1}`);
  await expect(page.getByTestId('order-error')).toHaveText('We cannot find this order.');
  const leaks = await leaksOf(page);
  console.log(JSON.stringify({ probe: 'same-page', a1, detailRequests, historyRequests, duringHold, historyDuringHold, leaks }));
  expect(leaks).toEqual([]);
});

test('A signs out on /orders; B starts a demo on the menu, then navigates to /orders and to A\'s URL in-app', async ({
  page,
  shop,
}) => {
  const { a1, markers } = await aWithOneOrder(page, shop);
  await page.getByRole('banner').getByRole('link', { name: 'Orders' }).click();
  await expect(page.getByTestId('orders').locator('li')).toHaveCount(1);
  await signOut(page);
  await watchForLeaks(page, markers);
  await signedOutOffer(page, '/orders');
  await expect(page.getByTestId('orders')).toHaveCount(0);

  await page.getByRole('banner').getByRole('link').first().click();
  await expect(page).toHaveURL(/\/$/);
  await shop.startDemo();

  const history = hold();
  let historyRequests = 0;
  await page.route('**/api/v1/orders?*', async (route) => {
    historyRequests += 1;
    await history.promise;
    await route.fallback();
  });
  await page.getByRole('banner').getByRole('link', { name: 'Orders' }).click();
  await expect.poll(() => historyRequests).toBe(1);
  await page.waitForTimeout(700);
  const historyDuringHold = await page.locator('main').innerText();
  history.release();
  await expect(page.getByTestId('orders-empty')).toBeVisible();

  const detail = hold();
  await page.route(`**/api/v1/orders/${a1}`, async (route) => {
    await detail.promise;
    await route.fallback();
  });
  await navigateInApp(page, `/orders/${a1}`);
  await page.waitForTimeout(700);
  const detailDuringHold = await page.locator('main').innerText();
  detail.release();
  await expect(page.getByTestId('order-error')).toHaveText('We cannot find this order.');
  const leaks = await leaksOf(page);
  console.log(JSON.stringify({ probe: 'navigated', a1, historyRequests, historyDuringHold, detailDuringHold, leaks }));
  expect(leaks).toEqual([]);
});

test('CodeRabbit point: a response fetched with a replacement session is cached under the previous viewer (dev account)', async ({
  page,
  shop,
}) => {
  const password = /^DEV_ACCOUNT_PASSWORD=(.*)$/m.exec(readFileSync(`${CLONE}/.env.example`, 'utf8'))?.[1]?.trim();
  if (!password) throw new Error('no dev password');
  const signInAsDevCustomer = async () => {
    await page.locator('input[name="email"]').fill('customer@dev.poke');
    await page.locator('input[name="password"]').fill(password);
    await page.locator('form').getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByTestId('current-user')).toContainText('customer@dev.poke');
  };
  await page.goto('/orders');
  await signInAsDevCustomer();
  await expect(page.getByTestId('orders').or(page.getByTestId('orders-empty'))).toBeVisible();
  const aRows = await page.getByTestId('orders').locator('li').evaluateAll((rows) => rows.map((row) => row.getAttribute('data-order-id')));

  const held = hold();
  let intercepted = 0;
  await page.route('**/api/v1/orders?*', async (route) => {
    intercepted += 1;
    if (intercepted > 1) return route.fallback();
    await held.promise;
    await route.fulfill({
      status: 401,
      contentType: 'application/problem+json',
      body: JSON.stringify({ type: 'about:blank', title: 'Unauthorized', status: 401, code: 'UNAUTHENTICATED' }),
    });
  });
  await page.getByRole('banner').getByRole('link', { name: 'Build a bowl' }).click();
  await page.getByRole('banner').getByRole('link', { name: 'Orders' }).click();
  await expect.poll(() => intercepted).toBe(1);
  await page.getByRole('banner').getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('button', { name: 'Try the demo' })).toBeVisible();
  await shop.startDemo();
  const b1 = await placeOrder(page, shop, 'cash');
  held.release();
  await page.waitForTimeout(1500);
  await page.unroute('**/api/v1/orders?*');
  console.log(JSON.stringify({ probe: 'misattribution-requests', intercepted }));
  await page.getByRole('banner').getByRole('button', { name: 'Sign out' }).click();
  await page.getByRole('banner').getByRole('link').first().click();
  await navigateInApp(page, '/orders');
  const second = hold();
  await page.route('**/api/v1/orders?*', async (route) => {
    await second.promise;
    await route.fallback();
  });
  await signInAsDevCustomer();
  await page.waitForTimeout(700);
  const shownToA = await page.getByTestId('orders').locator('li').evaluateAll((rows) => rows.map((row) => row.getAttribute('data-order-id')));
  second.release();
  await page.waitForTimeout(1500);
  const afterRefetch = await page.getByTestId('orders').locator('li').evaluateAll((rows) => rows.map((row) => row.getAttribute('data-order-id')));
  console.log(JSON.stringify({ probe: 'misattribution', aRowsBefore: aRows.length, b1, shownToABeforeRefetch: shownToA, bOrderShownToA: shownToA.includes(b1), afterRefetchHasB1: afterRefetch.includes(b1), afterRefetchCount: afterRefetch.length }));
});
