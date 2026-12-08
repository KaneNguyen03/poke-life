import { chromium, newContext, startDemoIn, adminTokenFor, cdpSockets, openOrder, log, placeOrder, http, sleep, claimsOf } from './browser-lib.mjs';
import { connect, handshake, record, startDemo, adminOf } from './lib.mjs';

const T0 = Date.now();
const at = () => `${((Date.now() - T0) / 1000).toFixed(1)}s`;
const say = (...a) => log(at(), ...a);
const done = {};

// ---------- Node: accepted 1 s before expiry, closed at expiry, refused after ----------
async function nodePart() {
  const ip = '198.51.100.240';
  const demo = await startDemo(ip);
  const admin = await adminOf(demo, ip);
  const order = (await placeOrder(demo.token)).id;
  const exp = claimsOf(demo.token).exp * 1000;
  const early = connect(demo.token);
  say('N: socket opened at once:', await handshake(early));
  const earlySeen = record(early);
  let earlyClosed = null;
  early.on('disconnect', (r) => { earlyClosed = { r, msAfterExp: Date.now() - exp }; });
  await sleep(exp - 1000 - Date.now());
  const late = connect(demo.token);
  const lateResult = await handshake(late);
  say('N: handshake', Math.round(exp - Date.now()), 'ms before exp:', lateResult);
  const lateSeen = record(late);
  const lateClosed = await new Promise((res) => late.once('disconnect', (r) => res({ r, msAfterExp: Date.now() - exp })));
  await sleep(300);
  say('N: late socket closed', lateClosed, '| early socket closed', earlyClosed);
  const moved = await http('POST', `/api/v1/admin/orders/${order}/transition`, { token: admin.token, body: { to: 'PREPARING' } });
  await sleep(1500);
  say('N: transition after expiry', moved.status, '| events received after close: early', earlySeen.length, 'late', lateSeen.length);
  const after = connect(demo.token);
  say('N: handshake 1.5 s after exp:', await handshake(after));
  after.disconnect();
  done.node = true;
}

// ---------- Browser ----------
const browser = await chromium.launch();

function watchSockets(page, name) {
  const s = { serverDisconnects: [], joins: [], created: 0 };
  page.on('websocket', (ws) => {
    if (!ws.url().includes('/api/v1/socket.io/')) return;
    s.created += 1;
    ws.on('framereceived', (f) => {
      const d = String(f.payload);
      if (d.startsWith('41/rt')) { s.serverDisconnects.push(Date.now()); say(`${name}: server closed the socket (41/rt)`); }
      if (d.startsWith('40/rt,')) { s.joins.push(Date.now()); if (s.joins.length > 1) say(`${name}: socket joined /rt again`); }
    });
  });
  return s;
}

async function setup(name) {
  const context = await newContext(browser);
  const page = await context.newPage();
  const sockets = watchSockets(page, name);
  const demo = await startDemoIn(page);
  const order = (await placeOrder(demo.token)).id;
  const session = await adminOf({ token: demo.token }, context.ip);
  let adminCookie = session.cookie;
  const freshAdmin = async () => {
    const r = await http('POST', '/api/v1/auth/refresh', { cookie: adminCookie, headers: { 'x-poke-slot': 'admin', 'cf-connecting-ip': context.ip } });
    adminCookie = r.setCookie.map((c) => c.split(';')[0]).join('; ');
    return r.body.accessToken;
  };
  const adminToken = { toString: () => { throw new Error('use freshAdmin'); } };
  const refreshes = [];
  context.on('request', (r) => { if (r.method() === 'POST' && new URL(r.url()).pathname === '/api/v1/auth/refresh') refreshes.push({ t: Date.now(), page: r.frame()?.page() === page ? 1 : 2 }); });
  await openOrder(page, order);
  return { context, page, sockets, order, adminToken, freshAdmin, refreshes };
}

// L1: two tabs of one slot
async function twoTabs() {
  const a = await setup('L1 tab1');
  const page2 = await a.context.newPage();
  const sockets2 = watchSockets(page2, 'L1 tab2');
  await openOrder(page2, a.order);
  await sleep(2000);
  const base = a.refreshes.length;
  say('L1: both tabs open; refreshes so far', base);
  const t = Date.now();
  while ((a.sockets.serverDisconnects.length < 1 || sockets2.serverDisconnects.length < 1 || a.sockets.joins.length < 2 || sockets2.joins.length < 2) && Date.now() - t < 17 * 60_000) await sleep(1000);
  await sleep(5000);
  say('L1: tab1 server disconnects', a.sockets.serverDisconnects.length, 'joins', a.sockets.joins.length, '| tab2 server disconnects', sockets2.serverDisconnects.length, 'joins', sockets2.joins.length);
  const near = (x) => a.refreshes.slice(base).filter((r) => Math.abs(r.t - x) < 10_000).length;
  say('L1: refresh requests after both tabs loaded:', a.refreshes.length - base, '| near tab1 expiry', near(a.sockets.serverDisconnects[0]), '| near tab2 expiry', near(sockets2.serverDisconnects[0]), '| gap between the two expiries (s)', Math.round(Math.abs(a.sockets.serverDisconnects[0] - sockets2.serverDisconnects[0]) / 1000));
  const t1 = Date.now();
  const mv = await http('POST', `/api/v1/admin/orders/${a.order}/transition`, { token: await a.freshAdmin(), body: { to: 'PREPARING' } });
  say('L1: transition', mv.status);
  const shownIn = await Promise.all([a.page, page2].map((p) => p.getByTestId('order').locator('[data-field="status"]').filter({ hasText: 'Preparing' }).waitFor({ timeout: 5000 }).then(() => Date.now() - t1, () => 'timeout')));
  say('L1: after the expiry, Preparing shown in tab1/tab2 after (ms)', shownIn);
  done.l1 = true;
}

// L2: network error while getting a token after the expiry disconnect
async function networkError() {
  const a = await setup('L2');
  let aborted = null;
  await a.context.route('**/api/v1/auth/refresh', async (route) => {
    if (aborted === null && a.sockets.serverDisconnects.length > 0) {
      aborted = Date.now();
      say('L2: aborting the refresh the socket asked for (network error)');
      return route.abort('internetdisconnected');
    }
    return route.fallback();
  });
  const t = Date.now();
  while (aborted === null && Date.now() - t < 17 * 60_000) await sleep(500);
  if (aborted === null) { say('L2: no expiry seen'); return; }
  const disc = a.sockets.serverDisconnects[0];
  await sleep(5000);
  const moved = Date.now();
  const mv = await http('POST', `/api/v1/admin/orders/${a.order}/transition`, { token: await a.freshAdmin(), body: { to: 'PREPARING' } });
  say('L2: transition', mv.status);
  say('L2: order moved to PREPARING 5 s after the socket was closed; page shows', await a.page.getByTestId('order').getAttribute('data-status'));
  const t2 = Date.now();
  let notice = null;
  while (a.sockets.joins.length < 2 && Date.now() - t2 < 120_000) {
    if (notice === null) notice = await a.page.locator('[role="status"], [role="alert"]').allTextContents();
    await sleep(250);
  }
  const rejoined = a.sockets.joins[1];
  await a.page.getByTestId('order').locator('[data-field="status"]').filter({ hasText: 'Preparing' }).waitFor({ timeout: 10_000 }).catch(() => undefined);
  const shown = Date.now();
  say('L2: socket rejoined', rejoined ? Math.round((rejoined - disc) / 1000) : 'never', 's after the server closed it; page showed the stale status for', Math.round((shown - moved) / 1000), 's after the change; status/alert texts meanwhile:', notice);
  done.l2 = true;
}

// L3: the socket's refresh completes after sign-out
async function signOutRace() {
  const a = await setup('L3');
  const held = Promise.withResolvers();
  const release = Promise.withResolvers();
  let taken = false;
  await a.context.route('**/api/v1/auth/refresh', async (route) => {
    if (!taken && a.sockets.serverDisconnects.length > 0) {
      taken = true;
      const response = await route.fetch();
      say('L3: the socket’s refresh reached the server:', response.status(), '- holding its answer');
      held.resolve();
      await release.promise;
      return route.fulfill({ response });
    }
    return route.fallback();
  });
  const t = Date.now();
  await Promise.race([held.promise, sleep(17 * 60_000)]);
  if (!taken) { say('L3: no expiry seen'); return; }
  const logout = a.page.waitForResponse((r) => new URL(r.url()).pathname === '/api/v1/auth/logout');
  await a.page.getByRole('banner').getByRole('button', { name: 'Sign out' }).click();
  say('L3: Sign out clicked; logout answered', (await logout).status());
  await a.page.getByRole('button', { name: 'Try the demo' }).waitFor({ timeout: 5000 }).catch(() => undefined);
  say('L3: after logout: "Try the demo" visible', await a.page.getByRole('button', { name: 'Try the demo' }).isVisible(), '| order shown', await a.page.getByTestId('order').count());
  release.resolve();
  await sleep(3000);
  say('L3: 3 s after the held refresh answered: "Sign out" visible', await a.page.getByRole('banner').getByRole('button', { name: 'Sign out' }).isVisible(), '| order shown', await a.page.getByTestId('order').count(), '| /rt sockets opened so far', a.sockets.created);
  done.l3 = true;
}

await Promise.all([twoTabs().catch((e) => say('L1 error', e.message)), networkError().catch((e) => say('L2 error', e.message))]);
say('done', done);
await browser.close();
process.exit(0);
