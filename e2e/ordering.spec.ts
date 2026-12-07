import type { Page, Response } from '@playwright/test';
import { expect, test } from './fixtures';

const SAUCE_BOWL = ['rice', 'salmon', 'edamame', 'shoyu'];

interface ListedOrder {
  id: string;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  totalKcal: number;
  totalVnd: number;
  lines: { kind: string; ingredients: unknown[] }[];
}

function listed(body: unknown, id: string) {
  const order = (body as ListedOrder[]).find((each) => each.id === id);
  if (!order) throw new Error(`order ${id} is not in the admin list`);
  return {
    status: order.status,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    totalKcal: order.totalKcal,
    totalVnd: order.totalVnd,
    lines: order.lines.map((line) => [line.kind, line.ingredients.length]),
  };
}

async function showShoyuCheaper(page: Page) {
  await page.route('**/api/v1/ingredients', async (route) => {
    const response = await route.fetch();
    const ingredients = (await response.json()) as { slug: string; priceVnd: number }[];
    await route.fulfill({
      response,
      json: ingredients.map((each) =>
        each.slug === 'shoyu' ? { ...each, priceVnd: each.priceVnd - 1000 } : each,
      ),
    });
  });
}

const isOrderPost = (response: Response) =>
  response.request().method() === 'POST' && new URL(response.url()).pathname === '/api/v1/orders';

test.describe(
  'ordering',
  { annotation: { type: 'allure.label.feature', description: 'Checkout and payment' } },
  () => {
    test('the plan scenario: a card order paid, then a cash order, both PLACED in the admin list', async ({
      page,
      shop,
    }) => {
      await page.goto('/');
      await shop.startDemo();
      const summary = await shop.buildBowl(SAUCE_BOWL);
      await expect(summary.locator('[data-field="kcal"]')).toHaveText('525 kcal');
      await expect(summary.locator('[data-field="price"]')).toHaveText('100,000 ₫');
      await shop.addToCart();
      await page.getByRole('link', { name: 'Checkout', exact: true }).click();

      await expect(page.getByLabel('Name')).toHaveValue('Demo guest');
      await expect(page.getByLabel('Phone')).toHaveValue('0900 000 000');
      await expect(page.getByLabel('Delivery address')).toHaveValue(
        '1 Demo Street, District 1, Ho Chi Minh City',
      );
      await expect(page.getByTestId('checkout-total')).toHaveText('115,000 ₫');

      const cardId = await shop.checkOut('card');
      expect(new URL(page.url()).pathname).toBe(`/pay/${cardId}`);
      await expect(page.getByTestId('pay-amount')).toHaveText('115,000 ₫');
      await shop.pay();
      await expect(page.getByTestId('order-placed')).toHaveAttribute('data-order-id', cardId);
      await expect(page.locator('[data-field="total"]')).toHaveText('115,000\u00a0₫');
      await expect(page.getByTestId('cart-count')).toHaveText('0');

      const { adminGet } = await shop.openAdminView();
      const afterCard = await adminGet('/api/v1/admin/orders?status=PLACED');
      expect(afterCard.status).toBe(200);
      expect(listed(afterCard.body, cardId)).toEqual({
        status: 'PLACED',
        paymentMethod: 'SIMULATED_CARD',
        paymentStatus: 'SUCCEEDED',
        totalKcal: 525,
        totalVnd: 115000,
        lines: [['CUSTOM_BOWL', 4]],
      });

      const visited: string[] = [];
      const simulated: string[] = [];
      page.on('framenavigated', (frame) => {
        if (frame === page.mainFrame()) visited.push(new URL(frame.url()).pathname);
      });
      page.on('request', (request) => {
        if (request.url().includes('/simulate')) simulated.push(request.url());
      });
      await shop.buildBowl(SAUCE_BOWL);
      await shop.addToCart();
      const cashId = await shop.checkOut('cash');
      await expect(page.getByTestId('order-placed')).toHaveAttribute('data-order-id', cashId);
      await expect(page.getByTestId('order-placed')).toHaveAttribute('data-status', 'PLACED');
      await expect(page.locator('[data-field="total"]')).toHaveText('115,000\u00a0₫');
      await expect(page.locator('[data-field="kcal"]')).toHaveText('525\u00a0kcal');
      await expect(page.locator('[data-field="payment"]')).toHaveText('Cash on delivery');
      await expect(page.getByTestId('cart-count')).toHaveText('0');
      expect(await page.evaluate(() => localStorage.getItem('poke-cart'))).toBe(
        '{"state":{"lines":[]},"version":1}',
      );
      expect(new URL(page.url()).pathname).toBe(`/order-placed/${cashId}`);
      expect(visited.filter((path) => path.startsWith('/pay/'))).toEqual([]);
      expect(simulated).toEqual([]);

      const afterCash = await adminGet('/api/v1/admin/orders?status=PLACED');
      expect(afterCash.status).toBe(200);
      expect(listed(afterCash.body, cashId)).toEqual({
        status: 'PLACED',
        paymentMethod: 'CASH_ON_DELIVERY',
        paymentStatus: 'PENDING',
        totalKcal: 525,
        totalVnd: 115000,
        lines: [['CUSTOM_BOWL', 4]],
      });
    });

    test('checkout starts a demo and keeps the cart, and a declined card leads to a new order', async ({
      page,
      shop,
    }) => {
      await page.goto('/');
      await shop.buildBowl(SAUCE_BOWL);
      await shop.addToCart();
      await page.getByRole('link', { name: 'Checkout', exact: true }).click();
      await shop.startDemo();
      await expect(page.getByLabel('Phone')).toHaveValue('0900 000 000');
      await expect(page.getByLabel('Delivery address')).toHaveValue(
        '1 Demo Street, District 1, Ho Chi Minh City',
      );
      await expect(page.getByTestId('cart-count')).toHaveText('1');

      const keys: string[] = [];
      page.on('request', (request) => {
        if (request.method() === 'POST' && new URL(request.url()).pathname === '/api/v1/orders')
          keys.push(request.headers()['idempotency-key'] ?? 'none');
      });
      const declinedId = await shop.checkOut('card');
      await page.getByRole('button', { name: 'Decline', exact: true }).click();
      await expect(page.getByTestId('pay')).toHaveAttribute('data-state', 'declined');
      await expect(page.locator('[data-field="state"]')).toHaveText(
        'The card was declined, and the order is cancelled.',
      );
      await expect(page.getByTestId('cart-count')).toHaveText('1');

      await page.getByRole('link', { name: 'Try again' }).click();
      const paidId = await shop.checkOut('card');
      expect(paidId).not.toBe(declinedId);
      expect(keys).toHaveLength(2);
      expect(keys[1]).not.toBe(keys[0]);
      await shop.pay();
      await expect(page.getByTestId('order-placed')).toHaveAttribute('data-order-id', paidId);
      await expect(page.getByTestId('cart-count')).toHaveText('0');
    });

    test('a 5xx after the order was written keeps the key, and a lost Pay answer still empties the cart', async ({
      page,
      shop,
    }) => {
      await page.goto('/');
      await shop.startDemo();
      await shop.buildBowl(SAUCE_BOWL);
      await shop.addToCart();
      await page.getByRole('link', { name: 'Checkout', exact: true }).click();

      const reached: number[] = [];
      const keys: string[] = [];
      page.on('request', (request) => {
        if (request.method() === 'POST' && new URL(request.url()).pathname === '/api/v1/orders')
          keys.push(request.headers()['idempotency-key'] ?? 'none');
      });
      await page.route('**/api/v1/orders', async (route) => {
        if (route.request().method() !== 'POST' || reached.length > 0) {
          await route.fallback();
          return;
        }
        reached.push((await route.fetch()).status());
        await route.fulfill({
          status: 500,
          contentType: 'application/problem+json',
          json: {
            type: 'urn:poke-life:problem:internal',
            title: 'Internal error',
            status: 500,
            code: 'INTERNAL',
            detail: 'Internal error',
            traceId: 'e2e',
          },
        });
      });
      await page.getByLabel('Card (simulated)').check();
      await page.getByRole('button', { name: 'Place order', exact: true }).click();
      await expect(page.getByTestId('checkout-form').getByRole('alert')).toHaveText(
        'Something went wrong. Try again.',
      );
      await page.getByRole('button', { name: 'Place order', exact: true }).click();
      await page.waitForURL(/\/pay\/[0-9a-f-]{36}$/);

      const afterCheckout = await shop.customerGet('/api/v1/orders');
      expect(afterCheckout.status).toBe(200);
      expect((afterCheckout.body as { id: string }[]).length).toBe(1);
      expect(reached).toEqual([201]);
      expect(keys).toHaveLength(2);
      expect(keys[1]).toBe(keys[0]);

      await page.route('**/api/v1/payments/*/simulate', async (route) => {
        await route.fetch();
        await route.abort('connectionreset');
      });
      await page.getByRole('button', { name: 'Pay', exact: true }).click();
      await expect(page.getByTestId('pay')).toHaveAttribute('data-state', 'paid');
      await expect(page.getByTestId('cart-count')).toHaveText('0');
      const afterPay = await shop.customerGet('/api/v1/orders');
      expect(
        (afterPay.body as { status: string; paymentStatus: string }[]).map((order) => [
          order.status,
          order.paymentStatus,
        ]),
      ).toEqual([['PLACED', 'SUCCEEDED']]);
    });

    test("a customer who signs in on the same checkout sees none of the previous customer's confirmation", async ({
      page,
      shop,
    }) => {
      await showShoyuCheaper(page);
      await page.goto('/');
      await shop.startDemo();
      await shop.buildBowl(SAUCE_BOWL);
      await shop.addToCart();
      await page.getByRole('link', { name: 'Checkout', exact: true }).click();
      await page.getByLabel('Name').fill('Customer A');
      await page.getByLabel('Delivery address').fill('9 Other Lane, District 3, Ho Chi Minh City');
      await page.getByLabel('Cash on delivery').check();
      await page.getByRole('button', { name: 'Place order', exact: true }).click();
      await expect(page.getByTestId('cart-stale').locator('[data-field="new-total"]')).toHaveText(
        '115,000\u00a0₫',
      );

      await page.getByRole('banner').getByRole('button', { name: 'Sign out' }).click();
      await shop.startDemo();
      await expect(page.getByLabel('Name')).toHaveValue('Demo guest');
      await expect(page.getByLabel('Delivery address')).toHaveValue(
        '1 Demo Street, District 1, Ho Chi Minh City',
      );
      await expect(page.getByTestId('cart-stale')).toHaveCount(0);

      await page.getByRole('button', { name: 'Place order', exact: true }).click();
      await expect(page.getByTestId('cart-stale').locator('[data-field="new-total"]')).toHaveText(
        '115,000\u00a0₫',
      );
      const accepted = page.waitForResponse(isOrderPost);
      await page.getByRole('button', { name: 'Confirm and place order' }).click();
      const placed = await accepted;
      expect(placed.status()).toBe(201);
      const order = (await placed.json()) as { contactName: string; address: string };
      expect([order.contactName, order.address]).toEqual([
        'Demo guest',
        '1 Demo Street, District 1, Ho Chi Minh City',
      ]);
    });

    test('"Place order" stays disabled while the order is in flight, even after a side is added in another tab', async ({
      page,
      context,
      shop,
    }) => {
      await page.goto('/');
      await shop.startDemo();
      await shop.buildBowl(SAUCE_BOWL);
      await shop.addToCart();
      await page.getByRole('link', { name: 'Checkout', exact: true }).click();

      const held = Promise.withResolvers<undefined>();
      await page.route('**/api/v1/orders', async (route) => {
        if (route.request().method() === 'POST') await held.promise;
        await route.fallback();
      });
      const placeOrder = page.locator('[data-action="place-order"]');
      await page.getByLabel('Cash on delivery').check();
      await placeOrder.click();
      await expect(placeOrder).toBeDisabled();

      const otherTab = await context.newPage();
      await otherTab.goto('/');
      await otherTab.locator('[data-slug="miso-soup"] [data-action="add-to-cart"]').click();
      await expect(page.getByTestId('cart-count')).toHaveText('2');
      await expect(placeOrder).toHaveText('Placing your order…');
      await expect(placeOrder).toBeDisabled();

      held.resolve(undefined);
      await page.waitForURL('**/order-placed/*');
      const orders = await shop.customerGet('/api/v1/orders');
      expect((orders.body as unknown[]).length).toBe(1);
    });

    test('a changed price is confirmed under the same key', async ({ page, shop }) => {
      await showShoyuCheaper(page);
      await page.goto('/');
      await shop.startDemo();
      await shop.buildBowl(SAUCE_BOWL);
      await shop.addToCart();
      await page.getByRole('link', { name: 'Checkout', exact: true }).click();
      await expect(page.getByTestId('checkout-total')).toHaveText('114,000 ₫');

      await page.getByLabel('Cash on delivery').check();
      const refused = page.waitForResponse(isOrderPost);
      await page.getByRole('button', { name: 'Place order', exact: true }).click();
      const stale = await refused;
      await expect(page.getByTestId('cart-stale').locator('[data-field="new-total"]')).toHaveText(
        '115,000 ₫',
      );

      await page.unrouteAll({ behavior: 'wait' });
      const accepted = page.waitForResponse(isOrderPost);
      await page.getByRole('button', { name: 'Confirm and place order' }).click();
      const placed = await accepted;

      expect([stale.status(), placed.status()]).toEqual([409, 201]);
      const firstKey = stale.request().headers()['idempotency-key'];
      expect(firstKey).toMatch(/^[0-9a-f-]{36}$/);
      expect(placed.request().headers()['idempotency-key']).toBe(firstKey);
      expect(((await placed.json()) as { totalVnd: number }).totalVnd).toBe(115000);
      await expect(page.getByTestId('order-placed')).toHaveAttribute('data-status', 'PLACED');
    });
  },
);
