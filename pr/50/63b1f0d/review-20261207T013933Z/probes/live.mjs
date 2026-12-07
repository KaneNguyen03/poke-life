import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const [locale, base, log] = process.argv.slice(2);
const t = JSON.parse(readFileSync(`/tmp/tmp.Ua3wcltSDp/clone/apps/web/src/shared/i18n/locales/${locale}.json`, 'utf8'));
const browserLocale = locale === 'vi' ? 'vi-VN' : 'en-US';
const out = { locale, steps: [] };
const note = (step, data) => {
  out.steps.push({ step, ...data });
  console.log(JSON.stringify({ step, ...data }));
};
const shot = (page, name) => page.screenshot({ path: `${log}/${locale}-${name}.png`, fullPage: true });

const browser = await chromium.launch();
try {
  const contextA = await browser.newContext({ locale: browserLocale, baseURL: base });
  const page = await contextA.newPage();
  await page.goto('/');
  note('lang', { htmlLang: await page.locator('html').getAttribute('lang') });
  const started = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/demo/sandboxes');
  await page.getByRole('button', { name: t['demo.try'] }).click();
  const demo = await started;
  const token = (await demo.json()).accessToken;
  note('demo A', { status: demo.status() });
  await page.getByTestId('current-user').waitFor();
  const api = (path, method = 'GET') =>
    page.evaluate(async ({ path, token, method }) => {
      const r = await fetch(path, { method, headers: { authorization: `Bearer ${token}` } });
      return { status: r.status, body: await r.json() };
    }, { path, token, method });
  const before = await api('/api/v1/orders');
  note('orders before (API)', { status: before.status, count: before.body.length });

  const header = page.getByRole('banner');
  const ids = [];
  for (const n of [1, 2]) {
    await header.getByRole('link', { name: t['nav.build'] }).click();
    for (const slug of ['rice', 'salmon', 'edamame', 'shoyu'])
      await page.locator(`li[data-slug="${slug}"] [data-action="add"]`).click();
    const summary = (await page.getByTestId('bowl-summary').innerText()).replace(/\s+/g, ' ');
    await page.locator('[data-action="add-to-cart"]').click();
    await page.waitForURL('**/cart');
    await page.getByRole('link', { name: t['cart.checkout'], exact: true }).click();
    await page.getByLabel(t['payment.CASH_ON_DELIVERY']).check();
    await page.getByRole('button', { name: t['checkout.place'], exact: true }).click();
    await page.waitForURL(/\/order-placed\/[0-9a-f-]{36}$/);
    const id = new URL(page.url()).pathname.split('/').at(-1);
    ids.push(id);
    const placed = page.getByTestId('order-placed');
    note(`order ${n} placed`, {
      id,
      bowlSummary: summary,
      status: await placed.getAttribute('data-status'),
      total: await placed.locator('[data-field="total"]').innerText(),
      kcal: await placed.locator('[data-field="kcal"]').innerText(),
    });
  }
  const [firstId, secondId] = ids;

  await header.getByRole('link', { name: t['nav.orders'] }).click();
  const rows = page.getByTestId('orders').locator('li');
  await rows.nth(1).waitFor();
  await rows.locator(`[data-order-id="${firstId}"]`).count();
  await page.locator(`li[data-order-id="${firstId}"] [data-field="number"]`).click();
  const order = page.getByTestId('order');
  await order.waitFor();
  note('first order before cancel', { status: await order.getAttribute('data-status'), total: await order.locator('[data-field="total"]').innerText(), kcal: await order.locator('[data-field="kcal"]').innerText() });
  await page.getByRole('button', { name: t['order.cancel'] }).click();
  await shot(page, '1-cancel-asked');
  await page.getByRole('button', { name: t['order.cancelYes'] }).click();
  await page.locator('[data-testid="order"][data-status="CANCELLED"]').waitFor();
  await shot(page, '2-first-order-cancelled');
  const timeline = await order.locator('[data-field="event-status"]').allInnerTexts();
  note('first order timeline', { timeline, last: timeline.at(-1), expectedLast: t['order.status.CANCELLED'], cancelButtons: await page.locator('[data-action="cancel"]').count() });

  await header.getByRole('link', { name: t['nav.orders'] }).click();
  await page.locator(`li[data-order-id="${firstId}"][data-status="CANCELLED"]`).waitFor();
  const history = await rows.evaluateAll((lis) => lis.map((li) => [li.getAttribute('data-order-id'), li.querySelector('[data-field="status"]')?.textContent]));
  await shot(page, '3-history');
  note('history', {
    rows: history.map(([id, status]) => [id === firstId ? 'first' : id === secondId ? 'second' : id, status]),
    cancelled: history.filter(([, s]) => s === t['order.status.CANCELLED']).length,
    placed: history.filter(([, s]) => s === t['order.status.PLACED']).length,
  });
  const after = await api('/api/v1/orders');
  note('orders after (API)', { status: after.status, count: after.body.length, statuses: after.body.map((o) => [o.id === firstId ? 'first' : 'second', o.status, o.paymentStatus]) });

  const firstUrl = new URL(`/orders/${firstId}`, base).href;
  const contextB = await browser.newContext({ locale: browserLocale, baseURL: base });
  const other = await contextB.newPage();
  await other.goto(firstUrl);
  await shot(other, '4-second-sandbox-signed-out');
  const startedB = other.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/demo/sandboxes');
  const detailB = other.waitForResponse((r) => new URL(r.url()).pathname === `/api/v1/orders/${firstId}`);
  await other.getByRole('button', { name: t['demo.try'] }).click();
  const demoB = await startedB;
  const tokenB = (await demoB.json()).accessToken;
  const answerB = await detailB;
  await other.getByTestId('order-error').waitFor();
  await shot(other, '5-second-sandbox-not-found');
  const direct = await other.evaluate(async ({ path, token }) => (await fetch(path, { headers: { authorization: `Bearer ${token}` } })).status, { path: `/api/v1/orders/${firstId}`, token: tokenB });
  note('second sandbox at first order URL', {
    demoStatus: demoB.status(),
    pageApiStatus: answerB.status(),
    directApiStatus: direct,
    message: await other.getByTestId('order-error').innerText(),
    expected: t['order.notFound'],
    urlUnchanged: other.url() === firstUrl,
    orderFields: await other.locator('[data-field]').count(),
    orderSection: await other.getByTestId('order').count(),
    mainText: (await other.locator('main').innerText()).replace(/\s+/g, ' '),
  });
  await contextB.close();
  await contextA.close();
} finally {
  await browser.close();
  writeFileSync(`${log}/${locale}-result.json`, JSON.stringify(out, null, 1));
}
