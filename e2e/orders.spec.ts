import { expect, test, visitorAddress } from './fixtures';

const SAUCE_BOWL = ['rice', 'salmon', 'edamame', 'shoyu'];

test.describe(
  'orders',
  { annotation: { type: 'allure.label.feature', description: 'Order history and cancel' } },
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

    test('an order the kitchen started meanwhile can no longer be cancelled', async ({
      page,
      shop,
    }) => {
      await page.goto('/');
      await shop.startDemo();
      await shop.buildBowl(SAUCE_BOWL);
      await shop.addToCart();
      const id = await shop.checkOut('cash');
      const { adminPost } = await shop.openAdminView();
      await page.getByRole('link', { name: 'See this order' }).click();
      const order = page.getByTestId('order');
      await expect(order).toHaveAttribute('data-status', 'PLACED');

      const moved = await adminPost(`/api/v1/admin/orders/${id}/transition`, { to: 'PREPARING' });
      expect(moved.status).toBe(200);

      await page.getByRole('button', { name: 'Cancel order' }).click();
      const refused = page.waitForResponse((response) =>
        response.url().endsWith(`/api/v1/orders/${id}/cancel`),
      );
      await page.getByRole('button', { name: 'Yes, cancel it' }).click();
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
