import type { Page, Route } from '@playwright/test';
import { expect, test } from '../clone/e2e/fixtures';
import { hold, placeOrder, type OrderJson } from './helpers';

const problem = (status: number, code: string) => ({
  status,
  contentType: 'application/problem+json',
  body: JSON.stringify({ type: 'about:blank', title: code, status, code, detail: code, traceId: 'qa-probe' }),
});

async function state(page: Page) {
  const order = page.getByTestId('order');
  return {
    status: await order.getAttribute('data-status'),
    statusText: await order.locator('[data-field="status"]').innerText(),
    buttons: await page.locator('main button').evaluateAll((bs) =>
      bs.map((b) => `${(b as HTMLButtonElement).innerText}${(b as HTMLButtonElement).disabled ? ' (disabled)' : ''}`),
    ),
    notice: (await page.getByTestId('cancel-notice').count()) ? await page.getByTestId('cancel-notice').innerText() : null,
  };
}

const press = async (page: Page, cancel = 'Cancel order', yes = 'Yes, cancel it') => {
  await page.getByRole('button', { name: cancel }).click();
  await page.getByRole('button', { name: yes }).click();
};

test('C1 two tabs press Cancel at the same moment (real race), in en and vi', async ({ page, context, shop }) => {
  await page.goto('/');
  await shop.startDemo();
  const results: unknown[] = [];
  for (const locale of ['en', 'vi'] as const) {
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      const id = await placeOrder(page, shop, 'cash');
      const tab2 = await context.newPage();
      await page.goto(`/orders/${id}`);
      if (locale === 'vi' && attempt === 1) await page.getByRole('banner').getByRole('button', { name: 'vi', exact: true }).click();
      await tab2.goto(`/orders/${id}`);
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
      const answers = [page, tab2].map((p) => p.waitForResponse((r) => r.url().endsWith(`/orders/${id}/cancel`)));
      const [cancel, yes] = locale === 'vi' ? ['Hủy đơn', 'Có, hủy đơn'] : ['Cancel order', 'Yes, cancel it'];
      for (const p of [page, tab2]) await press(p, cancel, yes);
      await expect.poll(() => held).toBe(2);
      gate.release();
      const got = await Promise.all(answers.map(async (a) => { const r = await a; return [r.status(), ((await r.json()) as { code?: string }).code ?? 'OK']; }));
      await expect(tab2.getByTestId('order')).toHaveAttribute('data-status', 'CANCELLED');
      await expect(page.getByTestId('order')).toHaveAttribute('data-status', 'CANCELLED');
      await page.waitForTimeout(800);
      results.push({ locale, attempt, answers: got, tab1: await state(page), tab2: await state(tab2) });
      await page.unroute('**/cancel');
      await tab2.close();
      if (got.some(([, code]) => code === 'ORDER_CONFLICT')) break;
    }
  }
  await page.getByRole('banner').getByRole('button', { name: 'en', exact: true }).click();
  console.log(JSON.stringify({ probe: 'C1-real-race', results }));
});

test('C2 the 7b6935d race: Cancel pressed again while the order fetched after a conflict is still on its way', async ({ page, context, shop }) => {
  await page.goto('/');
  await shop.startDemo();
  const id = await placeOrder(page, shop, 'cash');
  const tab2 = await context.newPage();
  await page.goto(`/orders/${id}`);
  await tab2.goto(`/orders/${id}`);
  await expect(tab2.getByTestId('order')).toHaveAttribute('data-status', 'PLACED');
  await press(page);
  await expect(page.getByTestId('order')).toHaveAttribute('data-status', 'CANCELLED');

  const getGate = hold();
  let gets = 0;
  await tab2.route(`**/api/v1/orders/${id}`, async (route) => {
    gets += 1;
    if (gets === 1) await getGate.promise;
    await route.fallback();
  });
  let posts = 0;
  const postGate = hold();
  await tab2.route('**/cancel', async (route) => {
    posts += 1;
    if (posts === 1) return route.fulfill(problem(409, 'ORDER_CONFLICT'));
    await postGate.promise;
    await route.fallback();
  });
  await press(tab2);
  await expect.poll(() => gets).toBe(1);
  const whileRefetchHeld = await state(tab2);
  await press(tab2);
  await expect.poll(() => posts).toBe(2);
  const secondInFlight = await state(tab2);
  getGate.release();
  await tab2.waitForTimeout(1000);
  const afterRefetchLanded = await state(tab2);
  const answer = tab2.waitForResponse((r) => r.url().endsWith(`/orders/${id}/cancel`));
  postGate.release();
  await answer;
  await expect(tab2.getByTestId('order')).toHaveAttribute('data-status', 'CANCELLED');
  await tab2.waitForTimeout(800);
  const final = await state(tab2);
  console.log(JSON.stringify({ probe: 'C2-race', whileRefetchHeld, secondInFlight, afterRefetchLanded, final, gets, posts }));
  expect(afterRefetchLanded.buttons.filter((b) => !b.endsWith('(disabled)'))).toEqual([]);
  expect(final.notice).toBe('This order was cancelled.');
});

test('C2b the same race when the order fetched after the conflict is still cancellable (card order paid meanwhile)', async ({ page, context, shop }) => {
  await page.goto('/');
  await shop.startDemo();
  const id = await placeOrder(page, shop, 'card');
  const tab2 = await context.newPage();
  await tab2.goto(`/orders/${id}`);
  await expect(tab2.getByTestId('order')).toHaveAttribute('data-status', 'AWAITING_PAYMENT');
  await page.goto(`/pay/${id}`);
  await shop.pay();

  const getGate = hold();
  let gets = 0;
  await tab2.route(`**/api/v1/orders/${id}`, async (route) => {
    gets += 1;
    if (gets === 1) await getGate.promise;
    await route.fallback();
  });
  let posts = 0;
  const postGate = hold();
  await tab2.route('**/cancel', async (route) => {
    posts += 1;
    if (posts === 1) return route.fulfill(problem(409, 'ORDER_CONFLICT'));
    await postGate.promise;
    await route.fallback();
  });
  await press(tab2);
  await expect.poll(() => gets).toBe(1);
  const whileRefetchHeld = await state(tab2);
  await press(tab2);
  await expect.poll(() => posts).toBe(2);
  const secondInFlight = await state(tab2);
  getGate.release();
  await expect(tab2.getByTestId('order')).toHaveAttribute('data-status', 'PLACED');
  await tab2.waitForTimeout(1000);
  const afterRefetchLanded = await state(tab2);
  const answer = tab2.waitForResponse((r) => r.url().endsWith(`/orders/${id}/cancel`));
  postGate.release();
  const second = await answer;
  await expect(tab2.getByTestId('order')).toHaveAttribute('data-status', 'CANCELLED');
  await tab2.waitForTimeout(800);
  const final = await state(tab2);
  const api = (await shop.customerGet(`/api/v1/orders/${id}`)).body as OrderJson;
  console.log(JSON.stringify({ probe: 'C2b-race-still-cancellable', whileRefetchHeld, secondInFlight, afterRefetchLanded, secondAnswer: second.status(), final, api: [api.status, api.paymentStatus], gets, posts }));
  expect(afterRefetchLanded.buttons).toEqual(['Cancelling… (disabled)', 'Keep it (disabled)']);
});

test('C3 a late answer to the first refetch, with a stale PLACED body, after a newer refetch showed CANCELLED', async ({ page, context, shop }) => {
  await page.goto('/');
  await shop.startDemo();
  const id = await placeOrder(page, shop, 'cash');
  const stale = (await shop.customerGet(`/api/v1/orders/${id}`)).body as OrderJson;
  const tab2 = await context.newPage();
  await page.goto(`/orders/${id}`);
  await tab2.goto(`/orders/${id}`);
  await expect(tab2.getByTestId('order')).toHaveAttribute('data-status', 'PLACED');
  await press(page);
  await expect(page.getByTestId('order')).toHaveAttribute('data-status', 'CANCELLED');

  const lateGate = hold();
  let gets = 0;
  await tab2.route(`**/api/v1/orders/${id}`, async (route) => {
    gets += 1;
    if (gets !== 1) return route.fallback();
    await lateGate.promise;
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(stale) });
  });
  let posts = 0;
  await tab2.route('**/cancel', async (route) => {
    posts += 1;
    if (posts === 1) return route.fulfill(problem(409, 'ORDER_CONFLICT'));
    await route.fallback();
  });
  await press(tab2);
  await expect.poll(() => gets).toBe(1);
  await press(tab2);
  await expect(tab2.getByTestId('cancel-notice')).toHaveText('This order was cancelled.');
  await expect(tab2.getByTestId('order')).toHaveAttribute('data-status', 'CANCELLED');
  const beforeLate = await state(tab2);
  lateGate.release();
  await tab2.waitForTimeout(1500);
  const afterLate = await state(tab2);
  console.log(JSON.stringify({ probe: 'C3-late-stale', gets, posts, beforeLate, afterLate }));
  expect(afterLate.status).toBe('CANCELLED');
});
