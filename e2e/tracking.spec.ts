import type { Page } from '@playwright/test';
import { expect, holdRequests, isSocket, openLiveOrder, test, type Shop } from './fixtures';

const SAUCE_BOWL = ['rice', 'salmon', 'edamame', 'shoyu'];
const LIVE_WITHIN_MS = 2_000;

const CONFLICT = {
  type: 'urn:poke-life:problem:order-conflict',
  title: 'Conflict',
  status: 409,
  code: 'ORDER_CONFLICT',
  detail: 'The order changed meanwhile; reload it.',
  traceId: 'fake-trace',
};

async function placeCashOrder(page: Page, shop: Shop): Promise<string> {
  await page.goto('/');
  await shop.startDemo();
  await shop.buildBowl(SAUCE_BOWL);
  await shop.addToCart();
  return shop.checkOut('cash');
}

const seeThisOrder = (page: Page) => () =>
  page.getByRole('link', { name: 'See this order' }).click();

function recordSockets(page: Page) {
  const sockets: { closed: boolean; frames: string[] }[] = [];
  page.on('websocket', (socket) => {
    if (!isSocket(socket)) return;
    const record = { closed: false, frames: [] as string[] };
    sockets.push(record);
    socket.on('framereceived', (frame) => record.frames.push(String(frame.payload)));
    socket.on('close', () => {
      record.closed = true;
    });
  });
  return sockets;
}

test.describe(
  'live order tracking',
  { annotation: { type: 'allure.label.feature', description: 'Orders' } },
  () => {
    test('the order page shows Preparing within 2 s of the admin tab moving the order, with no reload or navigation, and Cancel goes away', async ({
      page,
      shop,
    }) => {
      const id = await placeCashOrder(page, shop);
      const { adminPost } = await shop.openAdminView();
      await openLiveOrder(page, id, seeThisOrder(page));
      const order = page.getByTestId('order');
      await expect(order.locator('[data-field="status"]')).toHaveText('Placed');
      await expect(page.getByRole('button', { name: 'Cancel order' })).toBeVisible();
      const url = page.url();
      const navigations: string[] = [];
      page.on('framenavigated', (frame) => {
        if (frame === page.mainFrame()) navigations.push(frame.url());
      });
      await page.evaluate(() => {
        document.documentElement.dataset.sameDocument = 'yes';
      });

      const started = Date.now();
      const moved = await adminPost(`/api/v1/admin/orders/${id}/transition`, { to: 'PREPARING' });
      expect(moved.status).toBe(200);
      await expect(order.locator('[data-field="status"]')).toHaveText('Preparing', {
        timeout: LIVE_WITHIN_MS - (Date.now() - started),
      });
      test.info().annotations.push({
        type: 'preparing-shown-after-ms',
        description: String(Date.now() - started),
      });

      await expect(page.locator('[data-action="cancel"]')).toHaveCount(0);
      await expect(order.locator('[data-field="event-status"]')).toHaveText([
        'Placed',
        'Preparing',
      ]);
      expect(navigations).toEqual([]);
      expect(page.url()).toBe(url);
      expect(await page.evaluate(() => document.documentElement.dataset.sameDocument)).toBe('yes');
    });

    test("the next visitor on the same tab never receives an event of the previous visitor's order", async ({
      page,
      shop,
    }) => {
      const sockets = recordSockets(page);
      const id = await placeCashOrder(page, shop);
      const { adminPost } = await shop.openAdminView();
      await openLiveOrder(page, id, seeThisOrder(page));
      const transition = async (to: string) => {
        expect((await adminPost(`/api/v1/admin/orders/${id}/transition`, { to })).status).toBe(200);
      };
      const ofOrder = (socket?: { frames: string[] }) =>
        socket?.frames.filter((frame) => frame.includes(id)).length;
      await transition('PREPARING');
      await expect
        .poll(
          () =>
            sockets[0]?.frames.filter((frame) => frame.includes(id) && frame.includes('PREPARING'))
              .length,
        )
        .toBe(1);
      const firstVisitorFrames = ofOrder(sockets[0]);

      const banner = page.getByRole('banner');
      await banner.getByRole('button', { name: 'Sign out' }).click();
      await expect.poll(() => sockets.map((socket) => socket.closed)).toEqual([true]);
      await expect(page.getByRole('button', { name: 'Try the demo' })).toBeVisible();
      await banner.getByRole('link', { name: 'Poke Life' }).click();
      await shop.startDemo();
      await openLiveOrder(page, id, () =>
        page.evaluate((path) => {
          window.history.pushState(null, '', path);
          window.dispatchEvent(new PopStateEvent('popstate'));
        }, `/orders/${id}`),
      );
      await expect(page.getByTestId('order-error')).toHaveText('We cannot find this order.');
      expect(sockets.map((socket) => socket.closed)).toEqual([true, false]);

      await transition('OUT_FOR_DELIVERY');
      await new Promise((resolve) => setTimeout(resolve, LIVE_WITHIN_MS));
      expect(sockets.map((socket) => ofOrder(socket))).toEqual([firstVisitorFrames, 0]);
      await expect(page.getByTestId('order')).toHaveCount(0);
    });

    test('after 409 ORDER_CONFLICT the page fetches the order again, and a Cancel pressed while that fetch is held is not undone by it', async ({
      page,
      shop,
    }) => {
      const id = await placeCashOrder(page, shop);
      await openLiveOrder(page, id, seeThisOrder(page));
      const order = page.getByTestId('order');
      await expect(order).toHaveAttribute('data-status', 'PLACED');

      let cancels = 0;
      const secondCancel = Promise.withResolvers<undefined>();
      await page.route(`**/api/v1/orders/${id}/cancel`, async (route) => {
        cancels += 1;
        if (cancels === 1) {
          await route.fulfill({
            status: 409,
            contentType: 'application/problem+json',
            body: JSON.stringify(CONFLICT),
          });
          return;
        }
        await secondCancel.promise;
        await route.fallback();
      });
      const heldFetch = await holdRequests(page, (url) => url.pathname === `/api/v1/orders/${id}`);

      await page.getByRole('button', { name: 'Cancel order' }).click();
      await page.getByRole('button', { name: 'Yes, cancel it' }).click();
      await expect(page.getByTestId('cancel-notice')).toHaveText(
        'We could not confirm that the order was cancelled. Try again.',
      );
      await expect.poll(heldFetch.seen).toBe(1);

      await page.getByRole('button', { name: 'Cancel order' }).click();
      await page.getByRole('button', { name: 'Yes, cancel it' }).click();
      const confirm = page.locator('[data-action="confirm-cancel"]');
      await expect(confirm).toHaveText('Cancelling…');
      await expect.poll(() => cancels).toBe(2);
      await page.evaluate(() => {
        const main = document.querySelector('main');
        if (!main) throw new Error('no main element');
        const undone = () =>
          main.querySelector('[data-testid="cancel-notice"], [data-action="cancel"]') !== null;
        new MutationObserver(() => {
          if (undone()) main.dataset.cancelUndone = 'yes';
        }).observe(main, { subtree: true, childList: true, characterData: true });
      });

      const refetched = page.waitForResponse(
        (response) =>
          response.request().method() === 'GET' &&
          new URL(response.url()).pathname === `/api/v1/orders/${id}`,
      );
      heldFetch.release();
      expect((await refetched).status()).toBe(200);
      await expect(confirm).toHaveText('Cancelling…');
      secondCancel.resolve(undefined);

      await expect(order).toHaveAttribute('data-status', 'CANCELLED');
      await expect(
        page.locator('[data-action="cancel"], [data-testid="cancel-notice"]'),
      ).toHaveCount(0);
      expect(await page.locator('main').getAttribute('data-cancel-undone')).toBeNull();
    });
  },
);
