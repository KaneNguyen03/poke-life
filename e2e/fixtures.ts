import { createHash } from 'node:crypto';
import {
  test as base,
  expect,
  type BrowserContext,
  type Locator,
  type Page,
  type Request,
  type Response,
  type TestInfo,
  type WebSocket,
} from '@playwright/test';

export { expect };

export type PaymentMethod = 'cash' | 'card';

export interface AdminView {
  adminPage: Page;
  adminGet: ApiGet;
  adminPost: ApiPost;
}

export type ApiGet = (path: string) => Promise<{ status: number; body: unknown }>;
export type ApiPost = (path: string, body: unknown) => Promise<{ status: number; body: unknown }>;

export interface Shop {
  startDemo: () => Promise<void>;
  customerGet: ApiGet;
  buildBowl: (slugs: readonly string[]) => Promise<Locator>;
  addToCart: () => Promise<void>;
  checkOut: (method: PaymentMethod) => Promise<string>;
  pay: () => Promise<void>;
  openAdminView: () => Promise<AdminView>;
}

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash: 'Cash on delivery',
  card: 'Card (simulated)',
};

const ORDER_PAGE = /\/(?:pay|order-placed)\/([0-9a-f-]{36})$/;

export const SOCKET_PATH = '/api/v1/socket.io/';

export const isSocket = (socket: WebSocket) => new URL(socket.url()).pathname === SOCKET_PATH;

const joinedSockets = new WeakMap<Page, WebSocket[]>();

function trackJoinedSockets(page: Page) {
  const joined: WebSocket[] = [];
  joinedSockets.set(page, joined);
  page.on('websocket', (socket) => {
    if (!isSocket(socket)) return;
    socket.on('framereceived', (frame) => {
      if (String(frame.payload).startsWith('40/rt,')) joined.push(socket);
    });
  });
}

const openJoinedSocket = (page: Page) =>
  joinedSockets.get(page)?.findLast((socket) => !socket.isClosed());

export async function holdRequests(page: Page, matches: (url: URL) => boolean) {
  const gate = Promise.withResolvers<undefined>();
  let seen = 0;
  await page.route(matches, async (route) => {
    seen += 1;
    await gate.promise;
    await route.fallback();
  });
  return {
    seen: () => seen,
    release: () => {
      gate.resolve(undefined);
    },
  };
}

/**
 * Opens an order page with `open`, then waits until the page's socket has joined /rt (the chat
 * drawer may have joined it on an earlier page) and the order fetches that follow (the page's own
 * and the one on connect) have finished.
 */
export async function openLiveOrder(
  page: Page,
  orderId: string,
  open: () => Promise<unknown>,
): Promise<WebSocket> {
  const isOrder = (request: Request) =>
    request.method() === 'GET' && new URL(request.url()).pathname === `/api/v1/orders/${orderId}`;
  let started = 0;
  const pending = new Set<Request>();
  const onRequest = (request: Request) => {
    if (!isOrder(request)) return;
    started += 1;
    pending.add(request);
  };
  const onDone = (request: Request) => {
    pending.delete(request);
  };
  page.on('request', onRequest);
  page.on('requestfinished', onDone);
  page.on('requestfailed', onDone);
  await open();
  await expect.poll(() => openJoinedSocket(page) !== undefined).toBe(true);
  const socket = openJoinedSocket(page);
  if (!socket) throw new Error('the order page has no socket');
  await expect.poll(() => [started >= 2, pending.size]).toEqual([true, 0]);
  page.off('request', onRequest);
  page.off('requestfinished', onDone);
  page.off('requestfailed', onDone);
  return socket;
}

export function visitorAddress(info: Pick<TestInfo, 'testId' | 'repeatEachIndex' | 'retry'>) {
  const digest = createHash('sha256')
    .update(`${info.testId}:${String(info.repeatEachIndex)}:${String(info.retry)}`)
    .digest();
  const group = (offset: number) => digest.readUInt16BE(offset).toString(16);
  return `2001:db8:${group(0)}:${group(2)}::1`;
}

function isAdminRefresh(response: Response): boolean {
  const request = response.request();
  return (
    request.method() === 'POST' &&
    new URL(response.url()).pathname === '/api/v1/auth/refresh' &&
    request.headers()['x-poke-slot'] === 'admin' &&
    response.ok()
  );
}

const getWithToken =
  (page: Page, accessToken: string): ApiGet =>
  (path) =>
    page.evaluate(
      async ({ path, accessToken }) => {
        const response = await fetch(path, { headers: { authorization: `Bearer ${accessToken}` } });
        return { status: response.status, body: (await response.json()) as unknown };
      },
      { path, accessToken },
    );

const postWithToken =
  (page: Page, accessToken: string): ApiPost =>
  (path, body) =>
    page.evaluate(
      async ({ path, accessToken, body }) => {
        const response = await fetch(path, {
          method: 'POST',
          headers: { authorization: `Bearer ${accessToken}`, 'content-type': 'application/json' },
          body: JSON.stringify(body),
        });
        return { status: response.status, body: (await response.json()) as unknown };
      },
      { path, accessToken, body },
    );

function shopFor(page: Page, context: BrowserContext): Shop {
  const header = page.getByRole('banner');
  let customerToken: string | null = null;
  return {
    async startDemo() {
      const tryDemo = page.getByRole('button', { name: 'Try the demo' });
      const answer = page.waitForResponse(
        (response) =>
          response.request().method() === 'POST' &&
          new URL(response.url()).pathname === '/api/v1/demo/sandboxes',
      );
      await tryDemo.click();
      const started = await answer;
      expect(started.status()).toBe(201);
      customerToken = ((await started.json()) as { accessToken: string }).accessToken;
      await expect(tryDemo).toBeHidden();
    },

    customerGet(path) {
      if (customerToken === null) throw new Error('start a demo first');
      return getWithToken(page, customerToken)(path);
    },

    async buildBowl(slugs) {
      await header.getByRole('link', { name: 'Build a bowl' }).click();
      for (const slug of slugs)
        await page.locator(`li[data-slug="${slug}"]`).locator('[data-action="add"]').click();
      return page.getByTestId('bowl-summary');
    },

    async addToCart() {
      await page.getByRole('button', { name: 'Add to cart', exact: true }).click();
      await page.waitForURL('**/cart');
    },

    async checkOut(method) {
      if (new URL(page.url()).pathname !== '/checkout') {
        if (new URL(page.url()).pathname !== '/cart')
          await header.getByRole('link', { name: /^Cart/ }).click();
        await page.getByRole('link', { name: 'Checkout', exact: true }).click();
      }
      await page.getByLabel(PAYMENT_LABELS[method]).check();
      await page.getByRole('button', { name: 'Place order', exact: true }).click();
      await page.waitForURL(ORDER_PAGE);
      const id = ORDER_PAGE.exec(new URL(page.url()).pathname)?.[1];
      if (id === undefined) throw new Error(`no order id in ${page.url()}`);
      return id;
    },

    async pay() {
      await page.getByRole('button', { name: 'Pay', exact: true }).click();
      await page.waitForURL('**/order-placed/*');
      await expect(page.getByTestId('order-placed')).toHaveAttribute('data-status', 'PLACED');
    },

    async openAdminView() {
      const token = new Promise<string>((resolve) => {
        const take = (response: Response) => {
          if (!isAdminRefresh(response)) return;
          context.off('response', take);
          void response.json().then((body: unknown) => {
            resolve((body as { accessToken: string }).accessToken);
          });
        };
        context.on('response', take);
      });
      const opened = context.waitForEvent('page');
      await page.getByRole('button', { name: 'Open admin view' }).click();
      const adminPage = await opened;
      const accessToken = await token;
      await adminPage.waitForURL('**/admin');
      await expect(adminPage.getByTestId('current-user')).toContainText('Demo admin');
      return {
        adminPage,
        adminGet: getWithToken(adminPage, accessToken),
        adminPost: postWithToken(adminPage, accessToken),
      };
    },
  };
}

export const test = base.extend<{ shop: Shop }>({
  page: async ({ page }, use) => {
    trackJoinedSockets(page);
    await use(page);
  },
  extraHTTPHeaders: async ({ extraHTTPHeaders }, use, testInfo) => {
    await use({ ...extraHTTPHeaders, 'cf-connecting-ip': visitorAddress(testInfo) });
  },
  shop: async ({ page, context }, use) => {
    await use(shopFor(page, context));
  },
});
