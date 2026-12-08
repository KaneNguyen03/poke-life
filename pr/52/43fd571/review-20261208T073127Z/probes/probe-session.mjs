import { readFileSync } from 'node:fs';
import { chromium, newContext, startDemoIn, adminTokenFor, cdpSockets, openOrder, log, placeOrder, http, sleep } from './browser-lib.mjs';

const devPassword = readFileSync('/tmp/tmp.pPG2WtV1Mp/clone/.env', 'utf8').match(/^DEV_ACCOUNT_PASSWORD=(.*)$/m)[1].trim();
const browser = await chromium.launch();
const which = process.argv[2] ?? 'abc';
const summary = (rec, id) => rec.rt().map((s, i) => ({ socket: i + 1, created: s.created, closed: s.closed, joined: s.received.filter((f) => f.d.startsWith('40/rt,')).map((f) => f.t), framesWithOrder: s.received.filter((f) => f.d.includes(id)).map((f) => `${f.t}:${f.d.slice(0, 40)}`) }));
const waitJoined = async (rec, n) => { for (let i = 0; i < 100 && rec.rt().filter((s) => s.received.some((f) => f.d.startsWith('40/rt,'))).length < n; i += 1) await sleep(100); };

if (which.includes('a')) {
  const context = await newContext(browser);
  const page = await context.newPage();
  const rec = await cdpSockets(page);
  const a = await startDemoIn(page);
  const id = (await placeOrder(a.token)).id;
  const admin = await adminTokenFor(a.token, context.ip);
  await openOrder(page, id);
  await waitJoined(rec, 1);
  await http('POST', `/api/v1/admin/orders/${id}/transition`, { token: admin, body: { to: 'PREPARING' } });
  await sleep(800);
  const signOut = rec.now();
  await page.getByRole('banner').getByRole('button', { name: 'Sign out' }).click();
  await page.getByRole('button', { name: 'Try the demo' }).waitFor();
  await page.getByRole('banner').getByRole('link', { name: 'Poke Life' }).click();
  const bStart = rec.now();
  await page.getByRole('button', { name: 'Try the demo' }).click();
  await page.getByRole('button', { name: 'Try the demo' }).waitFor({ state: 'hidden' });
  await page.evaluate((p) => { window.history.pushState(null, '', p); window.dispatchEvent(new PopStateEvent('popstate')); }, `/orders/${id}`);
  await page.getByTestId('order-error').waitFor();
  await waitJoined(rec, 2);
  await http('POST', `/api/v1/admin/orders/${id}/transition`, { token: admin, body: { to: 'OUT_FOR_DELIVERY' } });
  await sleep(2000);
  log('(a) sign out, then B starts a demo in the same tab: sign-out clicked at', signOut, 'ms; B started at', bStart, 'ms');
  log('(a) sockets', summary(rec, id));
  log('(a) B tab shows:', await page.getByTestId('order-error').textContent(), '| order elements:', await page.getByTestId('order').count());
  await context.close();
}

if (which.includes('b')) {
  const context = await newContext(browser);
  const page = await context.newPage();
  const rec = await cdpSockets(page);
  const a = await startDemoIn(page);
  const id = (await placeOrder(a.token)).id;
  const admin = await adminTokenFor(a.token, context.ip);
  await openOrder(page, id);
  await waitJoined(rec, 1);
  const second = await context.newPage();
  await second.goto('/login');
  await second.getByLabel('Email').fill('customer@dev.poke');
  await second.getByLabel('Password').fill(devPassword);
  const t = rec.now();
  await second.getByRole('button', { name: 'Sign in', exact: true }).last().click();
  await page.getByTestId('order-error').waitFor({ timeout: 10_000 }).catch(() => undefined);
  await waitJoined(rec, 2);
  await http('POST', `/api/v1/admin/orders/${id}/transition`, { token: admin, body: { to: 'PREPARING' } });
  await sleep(2000);
  log('(b) another account signs in on the same slot in a second tab at', t, 'ms; first tab (A’s order page):');
  log('(b) sockets', summary(rec, id));
  log('(b) first tab shows:', await page.getByTestId('current-user').textContent().catch(() => '?'), '|', await page.getByTestId('order-error').textContent().catch(() => 'no error element'), '| order elements:', await page.getByTestId('order').count());
  await context.close();
}

if (which.includes('c')) {
  const context = await newContext(browser);
  const page = await context.newPage();
  const rec = await cdpSockets(page);
  const a = await startDemoIn(page);
  const id = (await placeOrder(a.token)).id;
  const admin = await adminTokenFor(a.token, context.ip);
  await openOrder(page, id);
  await waitJoined(rec, 1);
  let refreshes = 0;
  await page.route(`**/api/v1/orders/${id}`, (route) => route.fulfill({ status: 401, contentType: 'application/problem+json', body: JSON.stringify({ type: 'about:blank', title: 'Unauthorized', status: 401, code: 'UNAUTHENTICATED', detail: 'x', traceId: 't' }) }));
  await page.route('**/api/v1/auth/refresh', (route) => { refreshes += 1; return route.fulfill({ status: 401, contentType: 'application/problem+json', body: JSON.stringify({ type: 'about:blank', title: 'Unauthorized', status: 401, code: 'REFRESH_REUSED', detail: 'x', traceId: 't' }) }); });
  const t = rec.now();
  await http('POST', `/api/v1/admin/orders/${id}/transition`, { token: admin, body: { to: 'PREPARING' } });
  await page.getByRole('button', { name: 'Try the demo' }).waitFor({ timeout: 10_000 }).catch(() => undefined);
  await http('POST', `/api/v1/admin/orders/${id}/transition`, { token: admin, body: { to: 'OUT_FOR_DELIVERY' } });
  await sleep(2000);
  log('(c) the session ends by itself (the event’s fetch answers 401, the refresh is refused): event at', t, 'ms; refresh requests', refreshes);
  log('(c) sockets', summary(rec, id));
  log('(c) tab shows "Try the demo":', await page.getByRole('button', { name: 'Try the demo' }).isVisible(), '| order elements:', await page.getByTestId('order').count());
  await context.close();
}
await browser.close();
process.exit(0);
