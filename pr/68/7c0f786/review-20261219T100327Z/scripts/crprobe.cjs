const L = require('./lib.cjs');
const out = process.argv[2];
const { log, results, save, cap } = L.logger(out);

async function apiPost(page, token, path, body, extra = {}) {
  return page.evaluate(async ({ path, token, body, extra }) => {
    const r = await fetch(path, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', ...extra }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => null);
    return { status: r.status, id: j?.id };
  }, { path, token, body, extra });
}
const notice = (p) => p.evaluate(() => [...document.querySelectorAll('main [role=alert]')].filter((e) => !e.closest('li')).map((e) => e.textContent));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const browser = await L.chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { 'cf-connecting-ip': '2001:db8:6809:1::1' } });
  const page = await context.newPage();
  const ct = await L.startDemo(page);
  const { admin } = await L.openAdmin(page, context);
  const first = await L.placeOrder(page, 'cash');
  const place = async () => (await apiPost(page, ct, '/api/v1/orders', first.body, { 'idempotency-key': await page.evaluate(() => crypto.randomUUID()) })).id;

  // A: the move's own event arrives while the move's refetch is in flight
  results.A = [];
  for (const [getDelay, eventDelay] of [[0, 0], [600, 300]]) {
    const adm = await context.newPage();
    let gd = 0;
    await adm.route('**/api/v1/admin/orders?status=*', async (route) => { if (gd) await sleep(gd); await route.fallback(); });
    await adm.routeWebSocket(/socket\.io/, (ws) => {
      const server = ws.connectToServer();
      server.onMessage((m) => { const s = String(m); if (eventDelay && s.includes('order.updated')) setTimeout(() => ws.send(m), eventDelay); else ws.send(m); });
    });
    await adm.goto(`${L.WEB}/admin/orders`);
    await adm.locator('section[data-status="PLACED"]').waitFor();
    await adm.waitForTimeout(1500);
    const id = await place();
    await adm.locator(`section[data-status="PLACED"] li[data-order-id="${id}"]`).waitFor({ timeout: 15000 });
    await adm.waitForTimeout(1500);
    gd = getDelay;
    await adm.locator(`li[data-order-id="${id}"]`).getByRole('button', { name: 'Start preparing', exact: true }).focus();
    await adm.keyboard.press('Enter');
    await adm.locator(`section[data-status="PREPARING"] li[data-order-id="${id}"]`).waitFor({ timeout: 15000 });
    await adm.waitForTimeout(2500);
    const r = { getDelayMs: getDelay, eventDelayMs: eventDelay, focus: await L.focused(adm) };
    results.A.push(r);
    log('A', JSON.stringify(r));
    await adm.close();
    save();
  }

  // B: the socket drops again while the reconnection's catch-up fetch is in flight
  const adm = await context.newPage();
  let mode = 'pass';
  let gd = 0;
  const sockets = [];
  await adm.route('**/api/v1/admin/orders?status=*', async (route) => { if (gd) await sleep(gd); await route.fallback(); });
  await adm.routeWebSocket(/socket\.io/, (ws) => {
    if (mode === 'refuse') { ws.close({ code: 1011, reason: 'refused' }); return; }
    const server = ws.connectToServer();
    sockets.push(ws);
    server.onMessage((m) => {
      ws.send(m);
      if (mode === 'flap' && String(m).startsWith('40/rt')) {
        setTimeout(() => { mode = 'refuse'; ws.close({ code: 1011, reason: 'flap' }); }, 200);
      }
    });
  });
  await adm.goto(`${L.WEB}/admin/orders`);
  await adm.locator('section[data-status="PLACED"]').waitFor();
  await adm.waitForTimeout(2000);
  gd = 900;
  mode = 'flap';
  for (const ws of sockets) await ws.close({ code: 1011, reason: 'drop' });
  const t0 = Date.now();
  const seen = [];
  while (Date.now() - t0 < 30000) {
    const n = await notice(adm);
    const shown = n.some((x) => /out of date/.test(x));
    if (!seen.length || seen[seen.length - 1].shown !== shown) seen.push({ ms: Date.now() - t0, shown, mode });
    await adm.waitForTimeout(100);
  }
  results.B = { transitions: seen };
  log('B', JSON.stringify(results.B));
  save();
  await browser.close();
}
main().then(() => { save(); log('done'); }, (e) => { save(); log('FAILED', String(e && e.stack || e)); process.exit(1); });
