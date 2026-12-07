import type { Page, Route } from '@playwright/test';
import { expect, test } from '../clone/e2e/fixtures';
import { hold, placeOrder, type OrderJson } from './helpers';

const PROBLEM_500 = {
  status: 500,
  contentType: 'application/problem+json',
  body: JSON.stringify({ type: 'about:blank', title: 'Internal', status: 500, code: 'INTERNAL' }),
};

const cancelPosts = (page: Page) => {
  const seen: { url: string; status?: number }[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/cancel')) seen.push({ url: request.url() });
  });
  page.on('response', (response) => {
    if (response.request().method() === 'POST' && response.url().endsWith('/cancel'))
      seen.push({ url: response.url(), status: response.status() });
  });
  return seen;
};

async function state(page: Page) {
  const order = page.getByTestId('order');
  return {
    status: await order.getAttribute('data-status'),
    statusText: await order.locator('[data-field="status"]').innerText(),
    buttons: await page.locator('main button').allInnerTexts(),
    links: await page.locator('main a').allInnerTexts(),
    notice: (await page.getByTestId('cancel-notice').count()) ? await page.getByTestId('cancel-notice').innerText() : null,
    paymentStatus: await order.locator('[data-field="payment-status"]').innerText(),
    timeline: await order.locator('[data-field="event-status"]').allInnerTexts(),
    errorPage: await page.getByText('Something went wrong').count(),
  };
}

test('two fast presses (real double click, and two click() in one task) send how many cancels', async ({ page, shop }) => {
  await page.goto('/');
  await shop.startDemo();
  const first = await placeOrder(page, shop, 'cash');
  const second = await placeOrder(page, shop, 'cash');
  const posts = cancelPosts(page);

  await page.goto(`/orders/${first}`);
  await page.getByRole('button', { name: 'Cancel order' }).click();
  await page.getByRole('button', { name: 'Yes, cancel it' }).dblclick();
  await expect(page.getByTestId('order')).toHaveAttribute('data-status', 'CANCELLED');
  await page.waitForTimeout(1000);
  const afterDblclick = { posts: posts.filter((p) => p.status === undefined).length, responses: posts.filter((p) => p.status !== undefined).map((p) => p.status), ...(await state(page)) };
  posts.length = 0;

  await page.goto(`/orders/${second}`);
  await page.getByRole('button', { name: 'Cancel order' }).click();
  await page.locator('[data-action="confirm-cancel"]').evaluate((button: HTMLButtonElement) => {
    button.click();
    button.click();
  });
  await expect(page.getByTestId('order')).toHaveAttribute('data-status', 'CANCELLED');
  await page.waitForTimeout(1500);
  const afterSyncClicks = { posts: posts.filter((p) => p.status === undefined).length, responses: posts.filter((p) => p.status !== undefined).map((p) => p.status), ...(await state(page)) };
  const api = ((await shop.customerGet('/api/v1/orders')).body as OrderJson[]).map((o) => [o.id === first ? 'first' : o.id === second ? 'second' : o.id, o.status, o.events.length]);
  console.log(JSON.stringify({ probe: 'double-press', afterDblclick, afterSyncClicks, api }));
  expect(afterDblclick.posts).toBe(1);
});

test('a press in two tabs: one after the other, and both at once', async ({ page, context, shop }) => {
  await page.goto('/');
  await shop.startDemo();
  const x = await placeOrder(page, shop, 'cash');
  const y = await placeOrder(page, shop, 'cash');
  const z = await placeOrder(page, shop, 'cash');
  const tab2 = await context.newPage();

  await page.goto(`/orders/${x}`);
  await tab2.goto(`/orders/${x}`);
  await expect(tab2.getByTestId('order')).toHaveAttribute('data-status', 'PLACED');
  await page.getByRole('button', { name: 'Cancel order' }).click();
  await page.getByRole('button', { name: 'Yes, cancel it' }).click();
  await expect(page.getByTestId('order')).toHaveAttribute('data-status', 'CANCELLED');
  const answer = tab2.waitForResponse((r) => r.url().endsWith(`/orders/${x}/cancel`));
  await tab2.getByRole('button', { name: 'Cancel order' }).click();
  await tab2.getByRole('button', { name: 'Yes, cancel it' }).click();
  const second = await answer;
  const secondBody = (await second.json()) as { code?: string };
  await expect(tab2.getByTestId('order')).toHaveAttribute('data-status', 'CANCELLED');
  const sequential = { tab2Answer: [second.status(), secondBody.code], tab2: await state(tab2) };

  await page.goto(`/orders/${z}`);
  await tab2.goto(`/orders/${z}`);
  await expect(tab2.getByTestId('order')).toHaveAttribute('data-status', 'PLACED');
  const gate = hold();
  let held = 0;
  const holdCancel = async (route: Route) => {
    held += 1;
    await gate.promise;
    await route.fallback();
  };
  await page.route('**/cancel', holdCancel);
  await tab2.route('**/cancel', holdCancel);
  const answers = [page, tab2].map((p) => p.waitForResponse((r) => r.url().endsWith(`/orders/${z}/cancel`)));
  for (const p of [page, tab2]) {
    await p.getByRole('button', { name: 'Cancel order' }).click();
    await p.getByRole('button', { name: 'Yes, cancel it' }).click();
  }
  await expect.poll(() => held).toBe(2);
  gate.release();
  const got = await Promise.all(answers.map(async (a) => { const r = await a; return [r.status(), ((await r.json()) as { code?: string; status?: string }).code ?? 'OK']; }));
  await page.waitForTimeout(1500);
  const together = { answers: got, tab1: await state(page), tab2: await state(tab2) };
  const api = ((await shop.customerGet('/api/v1/orders')).body as OrderJson[]).map((o) => [o.id === x ? 'x' : o.id === y ? 'y' : o.id === z ? 'z' : o.id, o.status]);
  console.log(JSON.stringify({ probe: 'two-tabs', sequential, together, api }));
  expect(api).toEqual([['z', 'CANCELLED'], ['y', 'PLACED'], ['x', 'CANCELLED']]);
});

test('the 409 path in vi: the kitchen starts the order while the page is open', async ({ page, shop }) => {
  await page.goto('/');
  await shop.startDemo();
  const id = await placeOrder(page, shop, 'cash');
  const { adminPost } = await shop.openAdminView();
  await page.goto(`/orders/${id}`);
  await page.getByRole('banner').getByRole('button', { name: 'vi' }).click();
  await expect(page.getByTestId('order').locator('[data-field="status"]')).toHaveText('Đã đặt');
  expect((await adminPost(`/api/v1/admin/orders/${id}/transition`, { to: 'PREPARING' })).status).toBe(200);
  const answer = page.waitForResponse((r) => r.url().endsWith(`/orders/${id}/cancel`));
  await page.getByRole('button', { name: 'Hủy đơn' }).click();
  await page.getByRole('button', { name: 'Có, hủy đơn' }).click();
  const refused = await answer;
  await expect(page.getByTestId('cancel-notice')).toHaveText('Đơn hàng này không thể hủy được nữa.');
  await expect(page.getByTestId('order')).toHaveAttribute('data-status', 'PREPARING');
  const shown = { answer: [refused.status(), ((await refused.json()) as { code: string }).code], ...(await state(page)) };
  console.log(JSON.stringify({ probe: '409-vi', shown }));
  expect(shown.buttons.filter((b) => b.includes('Hủy') || b.includes('hủy'))).toEqual([]);
  expect(shown.statusText).toBe('Đang chuẩn bị');
});

for (const failure of ['500', 'abort'] as const)
  test(`a lost answer (${failure}) after the API committed the cancel, then a second press`, async ({ page, shop }) => {
    await page.goto('/');
    await shop.startDemo();
    const id = await placeOrder(page, shop, 'cash');
    await page.goto(`/orders/${id}`);
    let committed = 0;
    await page.route('**/cancel', async (route) => {
      const real = await route.fetch();
      committed = real.status();
      if (failure === '500') await route.fulfill(PROBLEM_500);
      else await route.abort('connectionreset');
    });
    await page.getByRole('button', { name: 'Cancel order' }).click();
    await page.getByRole('button', { name: 'Yes, cancel it' }).click();
    await expect(page.getByTestId('cancel-notice')).toBeVisible();
    const afterLost = { committed, api: ((await shop.customerGet(`/api/v1/orders/${id}`)).body as OrderJson).status, ...(await state(page)) };
    await page.unroute('**/cancel');
    const answer = page.waitForResponse((r) => r.url().endsWith(`/orders/${id}/cancel`));
    await page.getByRole('button', { name: 'Cancel order' }).click();
    await page.getByRole('button', { name: 'Yes, cancel it' }).click();
    const again = await answer;
    await expect(page.getByTestId('order')).toHaveAttribute('data-status', 'CANCELLED');
    const afterSecond = { answer: [again.status(), ((await again.json()) as { code?: string }).code], ...(await state(page)) };
    console.log(JSON.stringify({ probe: `lost-${failure}`, afterLost, afterSecond }));
  });

test('a card order awaiting payment: Cancel shows, cancelling works, payment ends VOIDED; and a lost answer on another card order', async ({ page, shop }) => {
  await page.goto('/');
  await shop.startDemo();
  const card = await placeOrder(page, shop, 'card');
  await expect(page).toHaveURL(new RegExp(`/pay/${card}$`));
  await page.getByRole('banner').getByRole('link', { name: 'Orders' }).click();
  await page.getByTestId('orders').locator(`li[data-order-id="${card}"] [data-field="number"]`).click();
  await expect(page.getByTestId('order')).toHaveAttribute('data-status', 'AWAITING_PAYMENT');
  const before = await state(page);
  await page.getByRole('button', { name: 'Cancel order' }).click();
  await page.getByRole('button', { name: 'Yes, cancel it' }).click();
  await expect(page.getByTestId('order')).toHaveAttribute('data-status', 'CANCELLED');
  const after = await state(page);
  const api = (await shop.customerGet(`/api/v1/orders/${card}`)).body as OrderJson;

  const lost = await placeOrder(page, shop, 'card');
  await page.goto(`/orders/${lost}`);
  await page.route('**/cancel', async (route) => {
    await route.fetch();
    await route.fulfill(PROBLEM_500);
  });
  await page.getByRole('button', { name: 'Cancel order' }).click();
  await page.getByRole('button', { name: 'Yes, cancel it' }).click();
  await expect(page.getByTestId('cancel-notice')).toBeVisible();
  const afterLost = await state(page);
  await page.getByRole('link', { name: 'Pay now' }).click();
  await expect(page).toHaveURL(new RegExp(`/pay/${lost}$`));
  await page.waitForTimeout(1500);
  const payPage = await page.locator('main').innerText();
  const payButtons = await page.locator('main button').allInnerTexts();
  const lostApi = (await shop.customerGet(`/api/v1/orders/${lost}`)).body as OrderJson;
  console.log(JSON.stringify({ probe: 'card', before, after, api: [api.status, api.paymentStatus, api.events.map((e) => `${e.to}/${e.by}`)], afterLost, payPage, payButtons, lostApi: [lostApi.status, lostApi.paymentStatus] }));
  expect([api.status, api.paymentStatus]).toEqual(['CANCELLED', 'VOIDED']);
});
