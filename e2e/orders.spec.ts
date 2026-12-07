import type { Page } from '@playwright/test';
import { expect, holdRequests, openLiveOrder, test, visitorAddress } from './fixtures';

const SAUCE_BOWL = ['rice', 'salmon', 'edamame', 'shoyu'];

const ALICE = {
  name: 'Alice Example',
  phone: '0912345678',
  address: '11 Alpha Lane, District 3',
  note: 'alpha-note',
};

async function expectNothingOfAlice(page: Page, order: { id: string; number: number }) {
  const main = page.getByRole('main');
  for (const text of [`#${String(order.number)}`, ...Object.values(ALICE)])
    await expect(main).not.toContainText(text);
  expect(await main.innerHTML()).not.toContain(order.id);
}

test.describe(
  'orders',
  { annotation: { type: 'allure.label.feature', description: 'Orders' } },
  () => {
    test('the plan scenario: two cash orders, the first cancelled, and a second sandbox gets "not found" for it', async ({
      page,
      shop,
      browser,
    }, testInfo) => {
      await page.goto('/');
      await shop.startDemo();
      const placeCashOrder = async () => {
        await shop.buildBowl(SAUCE_BOWL);
        await shop.addToCart();
        return shop.checkOut('cash');
      };
      const firstId = await placeCashOrder();
      const secondId = await placeCashOrder();

      const orders = page.getByRole('banner').getByRole('link', { name: 'Orders' });
      const rows = page.getByTestId('orders').locator('li');
      await orders.click();
      await expect(rows).toHaveCount(2);
      await expect(rows.nth(0)).toHaveAttribute('data-order-id', secondId);
      await expect(rows.nth(1)).toHaveAttribute('data-order-id', firstId);
      await rows.nth(1).locator('[data-field="number"]').click();

      const order = page.getByTestId('order');
      await expect(order).toHaveAttribute('data-order-id', firstId);
      await expect(order).toHaveAttribute('data-status', 'PLACED');
      await expect(order.locator('[data-field="total"]')).toHaveText('115,000 ₫');
      await expect(order.locator('[data-field="kcal"]')).toHaveText('525 kcal');

      const held = Promise.withResolvers<undefined>();
      await page.route('**/api/v1/orders/*/cancel', async (route) => {
        await held.promise;
        await route.fallback();
      });
      await page.getByRole('button', { name: 'Cancel order' }).click();
      await page.getByRole('button', { name: 'Yes, cancel it' }).click();
      const confirm = page.locator('[data-action="confirm-cancel"]');
      await expect(confirm).toHaveText('Cancelling…');
      await expect(confirm).toBeDisabled();
      held.resolve(undefined);

      await expect(order).toHaveAttribute('data-status', 'CANCELLED');
      await expect(order.locator('[data-field="event-status"]')).toHaveText([
        'Placed',
        'Cancelled',
      ]);
      await expect(page.locator('[data-action="cancel"]')).toHaveCount(0);

      await orders.click();
      await expect(rows.locator('[data-field="status"]')).toHaveText(['Placed', 'Cancelled']);
      const listed = await shop.customerGet('/api/v1/orders');
      expect(
        (listed.body as { id: string; status: string }[]).map((each) => [each.id, each.status]),
      ).toEqual([
        [secondId, 'PLACED'],
        [firstId, 'CANCELLED'],
      ]);

      const firstUrl = new URL(`/orders/${firstId}`, page.url()).href;
      const privateWindow = await browser.newContext({
        extraHTTPHeaders: { 'cf-connecting-ip': visitorAddress(testInfo) },
      });
      const other = await privateWindow.newPage();
      await other.goto(firstUrl);
      await other.getByRole('button', { name: 'Try the demo' }).click();
      await expect(other.getByTestId('order-error')).toHaveText('We cannot find this order.');
      expect(other.url()).toBe(firstUrl);
      await expect(other.getByTestId('order')).toHaveCount(0);
      await expect(other.locator('main')).not.toContainText('115,000');
      await privateWindow.close();
    });

    test("the next visitor on the same tab sees nothing of the previous visitor's orders while their own load", async ({
      page,
      shop,
    }) => {
      await page.goto('/');
      await shop.startDemo();
      await shop.buildBowl(SAUCE_BOWL);
      await shop.addToCart();
      await page.getByRole('link', { name: 'Checkout', exact: true }).click();
      await page.getByLabel('Name').fill(ALICE.name);
      await page.getByLabel('Phone').fill(ALICE.phone);
      await page.getByLabel('Delivery address').fill(ALICE.address);
      await page.getByLabel('Note for the restaurant (optional)').fill(ALICE.note);
      const id = await shop.checkOut('cash');
      const listed = (await shop.customerGet('/api/v1/orders')).body as { number: number }[];
      const alice = { id, number: listed[0]?.number ?? 0 };

      const banner = page.getByRole('banner');
      await banner.getByRole('link', { name: 'Orders' }).click();
      await page.getByTestId('orders').locator('[data-field="number"]').click();
      await expect(page.locator('[data-field="note"]')).toHaveText(ALICE.note);
      await banner.getByRole('button', { name: 'Sign out' }).click();
      await expect(page.getByRole('button', { name: 'Try the demo' })).toBeVisible();
      await banner.getByRole('link', { name: 'Poke Life' }).click();
      await shop.startDemo();

      const heldHistory = await holdRequests(page, (url) => url.pathname === '/api/v1/orders');
      await banner.getByRole('link', { name: 'Orders' }).click();
      await expect.poll(heldHistory.seen).toBe(1);
      await expect(page.getByRole('main').getByRole('status')).toHaveText('Loading your orders…');
      await expectNothingOfAlice(page, alice);
      heldHistory.release();
      await expect(page.getByTestId('orders-empty')).toHaveText('You have no orders yet.');

      const heldOrder = await holdRequests(page, (url) => url.pathname === `/api/v1/orders/${id}`);
      await page.evaluate((path) => {
        window.history.pushState(null, '', path);
        window.dispatchEvent(new PopStateEvent('popstate'));
      }, `/orders/${id}`);
      await expect.poll(heldOrder.seen).toBeGreaterThanOrEqual(1);
      await expect(page.getByRole('main').getByRole('status')).toHaveText('Loading your order…');
      await expectNothingOfAlice(page, alice);
      heldOrder.release();
      await expect(page.getByTestId('order-error')).toHaveText('We cannot find this order.');
      await expectNothingOfAlice(page, alice);
    });

    test('an order the kitchen starts while its cancel is on the way can no longer be cancelled', async ({
      page,
      shop,
    }) => {
      await page.goto('/');
      await shop.startDemo();
      await shop.buildBowl(SAUCE_BOWL);
      await shop.addToCart();
      const id = await shop.checkOut('cash');
      const { adminPost } = await shop.openAdminView();
      await openLiveOrder(page, id, () =>
        page.getByRole('link', { name: 'See this order' }).click(),
      );
      const order = page.getByTestId('order');
      await expect(order).toHaveAttribute('data-status', 'PLACED');

      const heldCancel = await holdRequests(
        page,
        (url) => url.pathname === `/api/v1/orders/${id}/cancel`,
      );
      await page.getByRole('button', { name: 'Cancel order' }).click();
      await page.getByRole('button', { name: 'Yes, cancel it' }).click();
      await expect.poll(heldCancel.seen).toBe(1);

      const moved = await adminPost(`/api/v1/admin/orders/${id}/transition`, { to: 'PREPARING' });
      expect(moved.status).toBe(200);
      await expect(order).toHaveAttribute('data-status', 'PREPARING');

      const refused = page.waitForResponse((response) =>
        response.url().endsWith(`/api/v1/orders/${id}/cancel`),
      );
      heldCancel.release();
      expect((await refused).status()).toBe(409);
      await expect(page.getByTestId('cancel-notice')).toHaveText(
        'This order can no longer be cancelled.',
      );
      await expect(order).toHaveAttribute('data-status', 'PREPARING');
      await expect(order.locator('[data-field="status"]')).toHaveText('Preparing');
      await expect(
        page.locator('[data-action="cancel"], [data-action="confirm-cancel"]'),
      ).toHaveCount(0);
    });
  },
);
