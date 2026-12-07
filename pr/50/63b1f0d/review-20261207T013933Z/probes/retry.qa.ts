import { expect, test } from '../clone/e2e/fixtures';
import { apiCall, startDemoWithToken, type OrderJson } from './helpers';

test('N5 live: a failing Load more, by kind of failure: requests sent and time to the alert', async ({ page, shop }) => {
  await page.goto('/');
  const token = await startDemoWithToken(page, shop);
  const products = (await apiCall(page, token, 'GET', '/api/v1/products')).body as { id: string; slug: string; priceVnd: number }[];
  const product = products.find((p) => p.slug === 'miso-soup') ?? products[0];
  if (!product) throw new Error('no product');
  for (let i = 1; i <= 21; i += 1) {
    const r = await apiCall(page, token, 'POST', '/api/v1/orders', {
      paymentMethod: 'CASH_ON_DELIVERY',
      contactName: `Retry ${String(i)}`,
      phone: '0912345678',
      address: '1 Retry Street',
      lines: [{ kind: 'PRODUCT', productId: product.id, quantity: 1 }],
      expectedTotalVnd: product.priceVnd + 15000,
    }, { 'idempotency-key': crypto.randomUUID() });
    if (r.status !== 201) throw new Error(`place ${String(i)}: ${String(r.status)}`);
    void (r.body as OrderJson);
  }
  await page.getByRole('banner').getByRole('link', { name: 'Orders' }).click();
  const rows = page.getByTestId('orders').locator('li');
  const more = page.locator('[data-action="load-more"]');
  const results: unknown[] = [];
  for (const kind of ['500', '429', '404', 'reset'] as const) {
    await page.reload();
    await expect(rows).toHaveCount(20);
    let requests = 0;
    await page.route('**/api/v1/orders?*cursor=*', async (route) => {
      requests += 1;
      if (kind === 'reset') return route.abort('connectionreset');
      const status = Number(kind);
      const code = kind === '500' ? 'INTERNAL' : kind === '429' ? 'RATE_LIMITED' : 'NOT_FOUND';
      await route.fulfill({ status, contentType: 'application/problem+json', body: JSON.stringify({ type: 'about:blank', title: code, status, code, detail: code, traceId: 'qa' }) });
    });
    const started = Date.now();
    await more.click();
    await expect(page.getByRole('alert')).toBeVisible({ timeout: 30_000 });
    const ms = Date.now() - started;
    results.push({ kind, requests, msToAlert: ms, alert: await page.getByRole('alert').innerText(), rows: await rows.count(), moreEnabled: await more.isEnabled() });
    await page.unroute('**/api/v1/orders?*cursor=*');
  }
  console.log(JSON.stringify({ probe: 'N5-retry', results }));
});
