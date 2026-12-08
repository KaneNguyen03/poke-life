import { chromium, newContext, startDemoIn, adminTokenFor, cdpSockets, openOrder, log, placeOrder, http, sleep } from './browser-lib.mjs';

const browser = await chromium.launch();
const context = await newContext(browser);
const page = await context.newPage();
const rec = await cdpSockets(page);
const a = await startDemoIn(page);
const id = (await placeOrder(a.token)).id;
const admin = await adminTokenFor(a.token, context.ip);
await openOrder(page, id);
await sleep(1500);
const t = Date.now();
const moved = await http('POST', `/api/v1/admin/orders/${id}/transition`, { token: admin, body: { to: 'PREPARING' } });
await page.getByTestId('order').locator('[data-field="status"]').filter({ hasText: 'Preparing' }).waitFor({ timeout: 2000 }).catch(() => undefined);
log('npm run dev: transition', moved.status, '| page shows', await page.getByTestId('order').getAttribute('data-status'), 'after', Date.now() - t, 'ms');
const all = [...rec.all.values()].map((s) => ({ path: new URL(s.url).pathname, query: new URL(s.url).searchParams.has('token') ? 'token=<redacted>' : new URL(s.url).search, joinedOrConnected: s.received.some((f) => f.d.startsWith('40/rt,') || f.d.includes('"type":"connected"')), closed: s.closed !== null, firstFrame: (s.received[0]?.d ?? '').slice(0, 40) }));
log('WebSockets of the page (CDP):', all);
await browser.close();
process.exit(0);
