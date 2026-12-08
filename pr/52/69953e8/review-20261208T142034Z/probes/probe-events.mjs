import { chromium, newContext, startDemoIn, adminTokenFor, openOrder, log, placeOrder, http, sleep } from './browser-lib.mjs';

const browser = await chromium.launch();
const which = process.argv[2] ?? 'ABCDE';
const isRt = (url) => new URL(url).pathname === '/api/v1/socket.io/';

async function routed(context, { mock } = {}) {
  const live = { page: null, server: null, hold: null, created: 0 };
  await context.routeWebSocket(isRt, (ws) => {
    live.created += 1;
    live.page = ws;
    if (mock) return mock(ws);
    const server = ws.connectToServer();
    live.server = server;
    ws.onMessage((m) => server.send(m));
    server.onMessage((m) => { if (live.hold && live.hold(m)) return; ws.send(m); });
  });
  return live;
}

async function scene(name, opts) {
  const context = await newContext(browser);
  const live = await routed(context, opts);
  const page = await context.newPage();
  const a = await startDemoIn(page);
  const id = (await placeOrder(a.token)).id;
  const admin = await adminTokenFor(a.token, context.ip);
  const gets = [];
  page.on('request', (r) => { if (r.method() === 'GET' && new URL(r.url()).pathname === `/api/v1/orders/${id}`) gets.push(Date.now()); });
  if (!opts?.mock) await openOrder(page, id);
  await sleep(800);
  await page.evaluate(() => {
    const main = document.querySelector('main');
    window.__bad = [];
    new MutationObserver(() => {
      if (main.querySelector('[data-testid="order-error"]')) window.__bad.push('order-error');
      if (!main.querySelector('[data-testid="order"]')) window.__bad.push('no order shown');
      if (/Loading your order/.test(main.textContent)) window.__bad.push('loading');
    }).observe(main, { subtree: true, childList: true, characterData: true, attributes: true });
  }).catch(() => undefined);
  return { context, page, live, id, admin, gets, name };
}
const frame = (payload, event = 'order.updated') => `42/rt,${JSON.stringify([event, payload])}`;
const status = (s) => s.page.getByTestId('order').getAttribute('data-status');

if (which.includes('A')) {
  const s = await scene('A');
  const before = s.gets.length;
  const t = await http('POST', `/api/v1/admin/orders/${s.id}/transition`, { token: s.admin, body: { to: 'PREPARING' } });
  for (let i = 0; i < 10; i += 1) { s.live.page.send(frame({ id: s.id, status: 'PREPARING', at: new Date().toISOString() })); await sleep(10); }
  await sleep(3000);
  log('(A) ten order.updated in ~100 ms (plus the real one) after a real transition', t.status, ': GET /orders/:id requests', s.gets.length - before, '| final status', await status(s), '| error/empty/loading states seen', await s.page.evaluate(() => [...new Set(window.__bad)]));
  await s.context.close();
}

if (which.includes('B')) {
  const s = await scene('B');
  const before = s.gets.length;
  const ok = { id: s.id, status: 'PREPARING', at: new Date().toISOString() };
  const bad = [frame({ ...ok, totalVnd: 1 }), frame({ ...ok, status: 'BOGUS' }), frame({ ...ok, id: 'not-a-uuid' }), frame({ ...ok, at: 'yesterday' }), frame({ id: s.id }), frame(ok, 'order.update'), frame(ok, 'chat.message'), `42/rt,["order.updated"]`, `42/rt,["order.updated","x"]`, `42/rt,["order.updated",null]`, frame({ ...ok, id: '00000000-0000-4000-8000-000000000000' })];
  for (const f of bad) { s.live.page.send(f); await sleep(30); }
  await sleep(2000);
  log('(B) 11 events that do not parse or name another order: GET /orders/:id requests', s.gets.length - before, '| status', await status(s), '| bad states', await s.page.evaluate(() => [...new Set(window.__bad)]), '| page errors none above');
  await s.context.close();
}

if (which.includes('C')) {
  const s = await scene('C');
  const held = [];
  s.live.hold = (m) => { if (String(m).includes('order.updated')) { held.push(m); return true; } return false; };
  const before = s.gets.length;
  const p1 = http('POST', `/api/v1/admin/orders/${s.id}/transition`, { token: s.admin, body: { to: 'PREPARING' } });
  const r1 = await p1;
  await sleep(10);
  const r2 = await http('POST', `/api/v1/admin/orders/${s.id}/transition`, { token: s.admin, body: { to: 'OUT_FOR_DELIVERY' } });
  await sleep(500);
  s.live.hold = null;
  for (const m of held.reverse()) s.live.page.send(m);
  await sleep(2500);
  log('(C) two transitions 10 ms apart', r1.status, r2.status, '; events delivered newest first:', held.map((m) => JSON.parse(String(m).slice(6))[1].status), '| GET requests', s.gets.length - before, '| final status', await status(s));
  await s.context.close();
}

if (which.includes('D')) {
  const context = await newContext(browser);
  let refreshes = 0;
  context.on('request', (r) => { if (r.method() === 'POST' && new URL(r.url()).pathname === '/api/v1/auth/refresh') refreshes += 1; });
  const live = await routed(context, {
    mock: (ws) => {
      ws.send('0{"sid":"mock","upgrades":[],"pingInterval":25000,"pingTimeout":20000,"maxPayload":1000000}');
      ws.onMessage((m) => { if (String(m).startsWith('40/rt,')) ws.send('44/rt,{"message":"UNAUTHENTICATED"}'); });
    },
  });
  const page = await context.newPage();
  const a = await startDemoIn(page);
  const id = (await placeOrder(a.token)).id;
  await page.goto(`/orders/${id}`);
  await page.getByTestId('order').waitFor();
  const base = refreshes;
  const sockets = live.created;
  await sleep(60_000);
  log('(D) server answers UNAUTHENTICATED to every handshake: over 60 s after the page loaded, refresh requests', refreshes - base, '(plus', base, 'at page load) | sockets opened', live.created, '(', sockets, 'at load)');
  await context.close();
}

if (which.includes('E')) {
  const s = await scene('E');
  const heldEvents = [];
  s.live.hold = (m) => { if (String(m).includes('order.updated')) { heldEvents.push(m); return true; } return false; };
  let cancels = 0;
  await s.page.route(`**/api/v1/orders/${s.id}/cancel`, async (route) => {
    cancels += 1;
    const moved = await http('POST', `/api/v1/admin/orders/${s.id}/transition`, { token: s.admin, body: { to: 'PREPARING' } });
    log('(E) admin moved the order while the cancel was on its way:', moved.status, '; answering the cancel 409 ORDER_CONFLICT');
    return route.fulfill({ status: 409, contentType: 'application/problem+json', body: JSON.stringify({ type: 'urn:poke-life:problem:order-conflict', title: 'Conflict', status: 409, code: 'ORDER_CONFLICT', detail: 'x', traceId: 't' }) });
  });
  const gate = Promise.withResolvers();
  let refetchSeen = 0;
  await s.page.route(`**/api/v1/orders/${s.id}`, async (route) => { refetchSeen += 1; if (refetchSeen === 1) await gate.promise; return route.fallback(); });
  await s.page.getByRole('button', { name: 'Cancel order' }).click();
  await s.page.getByRole('button', { name: 'Yes, cancel it' }).click();
  for (let i = 0; i < 50 && refetchSeen < 1; i += 1) await sleep(100);
  log('(E) page fetches again after the 409 (held):', refetchSeen === 1, '; now the event arrives');
  s.live.hold = null;
  for (const m of heldEvents) s.live.page.send(m);
  await sleep(1000);
  gate.resolve();
  await sleep(2500);
  log('(E) final: status', await status(s), '| cancel notice', await s.page.getByTestId('cancel-notice').textContent().catch(() => '(none)'), '| Cancel button', await s.page.locator('[data-action="cancel"]').count(), '| GETs after the 409', refetchSeen, '| bad states', await s.page.evaluate(() => [...new Set(window.__bad)]));
  await s.context.close();

  const s2 = await scene('E2');
  await s2.page.route(`**/api/v1/orders/${s2.id}/cancel`, async (route) => {
    await http('POST', `/api/v1/admin/orders/${s2.id}/transition`, { token: s2.admin, body: { to: 'PREPARING' } });
    return route.fulfill({ status: 409, contentType: 'application/problem+json', body: JSON.stringify({ type: 'urn:poke-life:problem:order-conflict', title: 'Conflict', status: 409, code: 'ORDER_CONFLICT', detail: 'x', traceId: 't' }) });
  });
  s2.live.hold = (m) => String(m).includes('order.updated');
  await s2.page.getByRole('button', { name: 'Cancel order' }).click();
  await s2.page.getByRole('button', { name: 'Yes, cancel it' }).click();
  await sleep(2500);
  log('(E2) same, with no event delivered (the page’s own fetch after the 409 only): status', await status(s2), '| cancel notice', await s2.page.getByTestId('cancel-notice').textContent().catch(() => '(none)'));
  await s2.context.close();
}
await browser.close();
process.exit(0);
