import { expect, isSocket, test } from './fixtures';

const SAUCE_BOWL = ['rice', 'salmon', 'edamame', 'shoyu'];

test.describe(
  'the orders board',
  { annotation: { type: 'allure.label.feature', description: 'Orders' } },
  () => {
    test('an order placed in the customer tab appears in the admin tab’s Placed column without a reload, a move by keyboard leaves focus on its card, and a later move elsewhere leaves focus where it is', async ({
      page,
      shop,
    }) => {
      await page.goto('/');
      await shop.startDemo();
      const { adminPage, adminPost } = await shop.openAdminView();
      const joined = new Promise<void>((resolve) => {
        adminPage.on('websocket', (socket) => {
          if (!isSocket(socket)) return;
          socket.on('framereceived', (frame) => {
            if (String(frame.payload).startsWith('40/rt,')) resolve();
          });
        });
      });
      await adminPage
        .getByRole('navigation', { name: 'Admin' })
        .getByRole('link', { name: 'Orders board' })
        .click();
      await joined;
      const placed = adminPage.locator('section[data-status="PLACED"]');
      await expect(placed.getByText('No orders')).toBeVisible();
      const navigations: string[] = [];
      adminPage.on('framenavigated', (frame) => {
        if (frame === adminPage.mainFrame()) navigations.push(frame.url());
      });

      await shop.buildBowl(SAUCE_BOWL);
      await shop.addToCart();
      const id = await shop.checkOut('cash');
      const card = placed.locator(`li[data-order-id="${id}"]`);
      await expect(card).toBeVisible();
      expect(navigations).toEqual([]);

      await card.getByRole('button', { name: 'Start preparing', exact: true }).focus();
      await adminPage.keyboard.press('Enter');
      const moved = adminPage.locator(`section[data-status="PREPARING"] li[data-order-id="${id}"]`);
      await expect(moved.getByRole('heading', { level: 4 })).toBeFocused();

      const boardLink = adminPage.getByRole('link', { name: 'Orders board' });
      await boardLink.focus();
      const sent = await adminPost(`/api/v1/admin/orders/${id}/transition`, {
        to: 'OUT_FOR_DELIVERY',
      });
      expect(sent.status).toBe(200);
      await expect(
        adminPage.locator(`section[data-status="OUT_FOR_DELIVERY"] li[data-order-id="${id}"]`),
      ).toBeVisible();
      await adminPage.evaluate(
        () =>
          new Promise((resolve) => {
            requestAnimationFrame(() => requestAnimationFrame(resolve));
          }),
      );
      expect(await boardLink.evaluate((link) => link === document.activeElement)).toBe(true);
      expect(navigations).toEqual([]);
    });
  },
);
