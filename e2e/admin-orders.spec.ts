import { expect, isSocket, test } from './fixtures';

const SAUCE_BOWL = ['rice', 'salmon', 'edamame', 'shoyu'];

test.describe(
  'the orders board',
  { annotation: { type: 'allure.label.feature', description: 'Orders' } },
  () => {
    test('an order placed in the customer tab appears in the admin tab’s Placed column without a reload, and a move by keyboard leaves focus on its card', async ({
      page,
      shop,
    }) => {
      await page.goto('/');
      await shop.startDemo();
      const { adminPage } = await shop.openAdminView();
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
      expect(navigations).toEqual([]);
    });
  },
);
