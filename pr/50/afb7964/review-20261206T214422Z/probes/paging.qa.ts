import { expect, test } from '../clone/e2e/fixtures';
import { orderPageQuerySchema } from '../clone/packages/contracts/src/orders';
import { apiCall, startDemoWithToken, type OrderJson } from './helpers';

test('45 orders paged with Load more; a new order between pages; a failing Load more', async ({ page, shop }) => {
  await page.goto('/');
  const token = await startDemoWithToken(page, shop);
  const products = (await apiCall(page, token, 'GET', '/api/v1/products')).body as { id: string; slug: string; priceVnd: number }[];
  const product = products.find((p) => p.slug === 'miso-soup') ?? products[0];
  if (!product) throw new Error('no product');
  const place = async (i: number) => {
    const body = {
      paymentMethod: 'CASH_ON_DELIVERY',
      contactName: `Pager ${String(i)}`,
      phone: '0912345678',
      address: '1 Page Street',
      lines: [{ kind: 'PRODUCT', productId: product.id, quantity: 1 }],
      expectedTotalVnd: product.priceVnd + 15000,
    };
    const r = await apiCall(page, token, 'POST', '/api/v1/orders', body, { 'idempotency-key': crypto.randomUUID() });
    if (r.status !== 201) throw new Error(`place ${String(i)}: ${String(r.status)} ${JSON.stringify(r.body)}`);
    return (r.body as OrderJson).id;
  };
  const before = ((await apiCall(page, token, 'GET', '/api/v1/orders?limit=50')).body as OrderJson[]).length;
  for (let i = 1; i <= 45; i += 1) await place(i);
  const all45 = (await apiCall(page, token, 'GET', '/api/v1/orders?limit=50')).body as OrderJson[];

  const asked: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (request.method() === 'GET' && url.pathname === '/api/v1/orders') asked.push(url.search);
  });
  await page.getByRole('banner').getByRole('link', { name: 'Orders' }).click();
  const rows = page.getByTestId('orders').locator('li');
  const more = page.locator('[data-action="load-more"]');
  await expect(rows).toHaveCount(20);
  await more.click();
  await expect(rows).toHaveCount(40);
  const newcomer = await place(46);
  await more.click();
  await expect(rows).toHaveCount(45);
  await page.waitForTimeout(800);
  const moreAfter = await more.count();
  const shownIds = await rows.evaluateAll((lis) => lis.map((li) => li.getAttribute('data-order-id')));
  const shownNumbers = await rows.locator('[data-field="number"]').allInnerTexts();
  const nums = shownNumbers.map((n) => Number(n.slice(1)));
  const queries = asked.map((search) => {
    const params = Object.fromEntries(new URLSearchParams(search));
    const parsed = orderPageQuerySchema.safeParse(params);
    return { search, valid: parsed.success };
  });
  const pageLast = [19, 39].map((i) => nums[i]);

  await page.reload();
  await expect(rows).toHaveCount(20);
  const firstAfterReload = await rows.first().getAttribute('data-order-id');
  let failed = 0;
  await page.route('**/api/v1/orders?*cursor=*', async (route) => {
    failed += 1;
    await route.fulfill({ status: 500, contentType: 'application/problem+json', body: JSON.stringify({ type: 'about:blank', title: 'Internal', status: 500, code: 'INTERNAL' }) });
  });
  await more.click();
  await expect(page.getByRole('alert')).toBeVisible();
  const onFailure = { alert: await page.getByRole('alert').innerText(), rows: await rows.count(), moreEnabled: await more.isEnabled(), failed };
  await page.unroute('**/api/v1/orders?*cursor=*');
  await more.click();
  await expect(rows).toHaveCount(40);
  const onRetry = { rows: await rows.count(), alerts: await page.getByRole('alert').count() };

  const result = {
    probe: 'paging',
    before,
    apiCount: all45.length,
    shown: shownIds.length,
    unique: new Set(shownIds).size,
    sameAsApiInOrder: JSON.stringify(shownIds) === JSON.stringify(all45.map((o) => o.id)),
    newcomerShownBeforeReload: shownIds.includes(newcomer),
    strictlyDescending: nums.every((n, i) => i === 0 || n < (nums[i - 1] ?? Infinity)),
    queries,
    pageLast,
    moreAfterLastPage: moreAfter,
    firstAfterReloadIsNewcomer: firstAfterReload === newcomer,
    onFailure,
    onRetry,
  };
  console.log(JSON.stringify(result));
  expect([result.shown, result.unique, result.sameAsApiInOrder, result.strictlyDescending, result.moreAfterLastPage]).toEqual([45, 45, true, true, 0]);
});
