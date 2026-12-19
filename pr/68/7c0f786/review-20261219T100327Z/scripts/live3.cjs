const { execFileSync } = require('node:child_process');
const L = require('./lib.cjs');
const out = process.argv[2];
const only = process.argv.slice(3);
const { log, results, save, cap } = L.logger(out);
const C = '<scratch>/clone';
const sh = (...a) => execFileSync('<home>/qa/pr68-r3/notes/servers.sh', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 180000 }).trim();
const psql = (sql) => execFileSync('scripts/docker.sh', ['compose', '-f', 'infra/compose.dev.yml', 'exec', '-T', 'db', 'psql', '-U', 'poke', '-At', '-c', sql], { cwd: C, encoding: 'utf8' }).trim();

async function column(page, id) {
  return page.evaluate((i) => document.querySelector(`li[data-order-id="${i}"]`)?.closest('section')?.dataset.status ?? null, id);
}
async function alerts(page) {
  return page.evaluate(() => [...document.querySelectorAll('main [role=alert]')].map((a) => `${a.closest('li')?.dataset.orderId?.slice(-6) ?? 'page'}: ${a.textContent}`));
}
async function watchAlerts(page, ms) {
  const seen = new Set();
  const end = Date.now() + ms;
  while (Date.now() < end) { for (const a of await alerts(page)) seen.add(a); await page.waitForTimeout(50); }
  return [...seen];
}
async function apiOrder(page, token, body) {
  return page.evaluate(async ({ token, body }) => {
    const r = await fetch('/api/v1/orders', { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', 'idempotency-key': crypto.randomUUID() }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => null);
    return { status: r.status, id: j?.id, number: j?.number, code: j?.code };
  }, { token, body });
}
async function gate(page, match) {
  let open;
  const p = new Promise((r) => { open = r; });
  let held = 0;
  const handler = async (route) => { if (!match(new URL(route.request().url()))) return route.fallback(); held++; await p; await route.fallback(); };
  await page.route('**/api/v1/admin/orders**', handler);
  return { release: async () => { open(); await page.unroute('**/api/v1/admin/orders**', handler); }, held: () => held };
}

async function press(page, id, label, reason) {
  await page.locator(`li[data-order-id="${id}"]`).getByRole('button', { name: label, exact: true }).click();
  if (label !== 'Cancel') return { dialog: false };
  const d = page.locator('dialog[open]');
  try { await d.waitFor({ timeout: 1500 }); } catch { return { dialog: false }; }
  if (reason) await d.locator('input[name=reason]').fill(reason);
  await d.getByRole('button', { name: 'Cancel order', exact: true }).click();
  return { dialog: true };
}
async function notice(page) {
  return page.evaluate(() => [...document.querySelectorAll('main [role=alert], main [role=status]')].filter((e) => !e.closest('li')).map((e) => e.textContent));
}

async function main() {
  const browser = await L.chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { 'cf-connecting-ip': '2001:db8:68:3::1' } });
  const page = await context.newPage();
  const custToken = await L.startDemo(page);
  const { admin } = await L.openAdmin(page, context);
  let j = L.socketJoined(admin);
  await admin.goto(`${L.WEB}/admin/orders`);
  await admin.locator('section[data-status="PLACED"]').waitFor();
  await j;
  const admin2 = await context.newPage();
  j = L.socketJoined(admin2);
  await admin2.goto(`${L.WEB}/admin/orders`);
  await admin2.locator('section[data-status="PLACED"]').waitFor();
  await j;
  const first = await L.placeOrder(page, 'cash');
  const body = first.body;
  const place = async () => { const r = await apiOrder(page, custToken, body); if (r.status !== 201) throw new Error(`order ${JSON.stringify(r)}`); return r.id; };
  const posts = [];
  for (const p of [admin, admin2]) p.on('request', (r) => { if (r.method() === 'POST' && r.url().includes('/transition')) posts.push({ tab: p === admin ? 1 : 2, at: Date.now(), body: r.postData() }); });
  const responses = [];
  for (const p of [admin, admin2]) p.on('response', async (r) => { if (r.request().method() === 'POST' && r.url().includes('/transition')) responses.push({ tab: p === admin ? 1 : 2, status: r.status(), code: (await r.json().catch(() => ({}))).code }); });

  if (!only.length || only.includes('stale')) {
    results.stale = [];
    for (const [first1, stale2] of [['Start preparing', 'Start preparing'], ['Start preparing', 'Cancel'], ['Cancel', 'Start preparing']]) {
      const id = await place();
      await admin.locator(`section[data-status="PLACED"] li[data-order-id="${id}"]`).waitFor();
      await admin2.locator(`section[data-status="PLACED"] li[data-order-id="${id}"]`).waitFor();
      const g = await gate(admin2, () => true);
      posts.length = 0; responses.length = 0;
      await press(admin, id, first1);
      await admin.waitForFunction((i) => document.querySelector(`li[data-order-id="${i}"]`)?.closest('section')?.dataset.status !== 'PLACED', id);
      await admin.waitForTimeout(300);
      const before = await column(admin2, id);
      await press(admin2, id, stale2);
      await admin2.waitForTimeout(500);
      const whileHeld = { alerts: await alerts(admin2), disabled: await admin2.locator(`li[data-order-id="${id}"] button`).first().isDisabled().catch(() => 'gone') };
      await g.release();
      const seen = await watchAlerts(admin2, 3000);
      const r = { tab1: first1, tab2stale: stale2, tab2ColumnBefore: before, responses: [...responses], whileHeld, alertsAfterRelease: seen, finalColumnTab2: await column(admin2, id), finalColumnTab1: await column(admin, id), focus2: await L.focused(admin2) };
      results.stale.push(r);
      log('stale', JSON.stringify(r));
    }
    save();
  }

  if (!only.length || only.includes('custcancel')) {
    const id = await place();
    await admin.locator(`section[data-status="PLACED"] li[data-order-id="${id}"]`).waitFor();
    const cj = L.socketJoined(page);
    await page.goto(`${L.WEB}/orders/${id}`);
    await page.locator('[data-testid="order"]').waitFor();
    await cj;
    const t0 = Date.now();
    await page.getByRole('button', { name: 'Cancel order', exact: true }).click();
    await page.getByRole('button', { name: 'Yes, cancel it', exact: true }).click();
    await admin.locator(`section[data-status="CANCELLED"] li[data-order-id="${id}"]`).waitFor({ timeout: 10000 });
    results.customerCancel = { boardMs: Date.now() - t0, buttons: await admin.locator(`li[data-order-id="${id}"] button`).count() };
    log('customer cancel on board', results.customerCancel);
    save();
  }

  if (!only.length || only.includes('dbl')) {
    results.double = [];
    for (const how of ['dblclick', 'two el.click() in one task', 'triple mouse click']) {
      const id = await place();
      const card = admin.locator(`section[data-status="PLACED"] li[data-order-id="${id}"]`);
      await card.waitFor();
      posts.length = 0; responses.length = 0;
      const btn = card.getByRole('button', { name: 'Start preparing', exact: true });
      if (how === 'dblclick') await btn.dblclick();
      else if (how === 'triple mouse click') await btn.click({ clickCount: 3 });
      else await btn.evaluate((b) => { b.click(); b.click(); });
      await admin.waitForTimeout(1500);
      const r = { how, posts: posts.length, responses: [...responses], column: await column(admin, id), alerts: await alerts(admin) };
      results.double.push(r);
      log('double', JSON.stringify(r));
    }
    save();
  }

  if (!only.length || only.includes('500')) {
    const id = await place();
    const card = admin.locator(`section[data-status="PLACED"] li[data-order-id="${id}"]`);
    await card.waitFor();
    const handler = (route) => route.fulfill({ status: 500, contentType: 'application/problem+json', body: JSON.stringify({ type: 'about:blank', title: 'Internal', status: 500, code: 'INTERNAL', detail: 'planted' }) });
    await admin.route('**/api/v1/admin/orders/*/transition', handler);
    const t0 = Date.now();
    await card.getByRole('button', { name: 'Start preparing', exact: true }).click();
    const disabledNow = await card.getByRole('button', { name: 'Start preparing', exact: true }).isDisabled();
    await card.locator('[role=alert]').waitFor({ timeout: 20000 });
    results.api500 = { alertMs: Date.now() - t0, text: await card.locator('[role=alert]').textContent(), disabledWhileWaiting: disabledNow, column: await column(admin, id), enabledAfter: await card.getByRole('button', { name: 'Start preparing', exact: true }).isEnabled() };
    await card.screenshot({ path: cap('30-card-500-1440') });
    await admin.unroute('**/api/v1/admin/orders/*/transition', handler);
    await card.getByRole('button', { name: 'Start preparing', exact: true }).click();
    await admin.locator(`section[data-status="PREPARING"] li[data-order-id="${id}"]`).waitFor();
    results.api500.retryOk = true;
    log('api 500', results.api500);
    save();
  }

  if (!only.length || only.includes('down')) {
    const id = await place();
    const card = admin.locator(`section[data-status="PLACED"] li[data-order-id="${id}"]`);
    await card.waitFor();
    const other = await place();
    await admin.locator(`li[data-order-id="${other}"]`).waitFor();
    results.apiDown = { stop: sh('stop', 'api') };
    await admin.waitForTimeout(1500);
    const t0 = Date.now();
    await card.getByRole('button', { name: 'Start preparing', exact: true }).click();
    let alertMs = null;
    try { await card.locator('[role=alert]').waitFor({ timeout: 30000 }); alertMs = Date.now() - t0; } catch { alertMs = 'none in 30 s'; }
    results.apiDown.moveAlertMs = alertMs;
    results.apiDown.moveAlert = await card.locator('[role=alert]').textContent().catch(() => null);
    results.apiDown.boardNotice = await admin.evaluate(() => [...document.querySelectorAll('main [role=alert], main [role=status]')].filter((e) => !e.closest('li')).map((e) => e.textContent));
    results.apiDown.cardsStillShown = await admin.locator('li[data-order-id]').count();
    await admin.screenshot({ path: cap('31-board-api-down-1440'), fullPage: true });
    psql(`update orders set status = 'PREPARING', version = version + 1 where id = '${other}'`);
    results.apiDown.dbChangeWhileDown = `order ${other.slice(-6)} set PREPARING in the database while the API was stopped`;
    const navs = [];
    admin.on('framenavigated', (f) => { if (f === admin.mainFrame()) navs.push(f.url()); });
    const tStart = Date.now();
    results.apiDown.start = sh('start', 'api');
    try {
      await admin.locator(`section[data-status="PREPARING"] li[data-order-id="${other}"]`).waitFor({ timeout: 30000 });
      results.apiDown.caughtUpMsAfterStart = Date.now() - tStart;
    } catch { results.apiDown.caughtUpMsAfterStart = 'not within 30 s'; }
    results.apiDown.reloads = navs.length;
    results.apiDown.alertAfter = await alerts(admin);
    results.apiDown.noticeAfterCatchUp = await notice(admin);
    log('api down', results.apiDown);
    save();
  }

  if (!only.length || only.includes('socket')) {
    let blocked = false;
    const live = [];
    const adm = await context.newPage();
    await adm.routeWebSocket(/socket\.io/, (ws) => {
      if (blocked) { ws.close({ code: 1011, reason: 'blocked' }); return; }
      ws.connectToServer();
      live.push(ws);
    });
    await adm.goto(`${L.WEB}/admin/orders`);
    await adm.locator('section[data-status="PLACED"]').waitFor();
    for (let i = 0; i < 100 && live.length === 0; i++) await adm.waitForTimeout(100);
    await adm.waitForTimeout(1500);
    const connectedBefore = live.length;
    const navs = [];
    adm.on('framenavigated', (f) => { if (f === adm.mainFrame()) navs.push(f.url()); });
    blocked = true;
    for (const ws of live) await ws.close({ code: 1011, reason: 'dropped' });
    await adm.waitForTimeout(1000);
    const id = await place();
    await adm.waitForTimeout(3000);
    const missedWhileDown = (await column(adm, id)) === null;
    const noticeWhileDown = await notice(adm);
    const t0 = Date.now();
    blocked = false;
    let back = null;
    try { await adm.locator(`li[data-order-id="${id}"]`).waitFor({ timeout: 30000 }); back = Date.now() - t0; } catch { back = 'not within 30 s'; }
    await adm.waitForTimeout(1500);
    results.socket = { connectedBefore, connections: live.length, missedWhileDown, noticeWhileDown, noticeAfter: await notice(adm), shownAfterReconnectMs: back, reloads: navs.length };
    log('socket drop', results.socket);
    await adm.close();
    save();
  }

  if (!only.length || only.includes('neverup')) {
    const adm = await context.newPage();
    let tries = 0;
    await adm.routeWebSocket(/socket\.io/, (ws) => { tries++; ws.close({ code: 1011, reason: 'refused' }); });
    await adm.goto(`${L.WEB}/admin/orders`);
    await adm.locator('section[data-status="PLACED"]').waitFor();
    await adm.waitForTimeout(6000);
    const before = await notice(adm);
    const id = await place();
    await adm.waitForTimeout(5000);
    results.neverUp = { socketTries: tries, noticeAfter6s: before, newOrderShownAfter5s: (await column(adm, id)) !== null, noticeAfterOrder: await notice(adm) };
    log('socket never up', results.neverUp);
    await adm.screenshot({ path: cap('35-socket-never-up-1440'), fullPage: true });
    await adm.close();
    save();
  }

  if (only.includes('timed')) {
    results.timed = [];
    for (const mode of ['close before handshake', 'server refuses (socket.io CONNECT_ERROR)']) {
      const adm = await context.newPage();
      let tries = 0;
      let allow = false;
      await adm.routeWebSocket(/socket\.io/, (ws) => {
        tries++;
        if (allow) { ws.connectToServer(); return; }
        if (mode.startsWith('close')) { ws.close({ code: 1011, reason: 'refused' }); return; }
        ws.send('0' + JSON.stringify({ sid: 'refused' + tries, upgrades: [], pingInterval: 25000, pingTimeout: 20000, maxPayload: 1000000 }));
        ws.onMessage((m) => { if (String(m).startsWith('40/rt')) ws.send('44/rt,' + JSON.stringify({ message: 'FORBIDDEN' })); });
      });
      const t0 = Date.now();
      await adm.goto(`${L.WEB}/admin/orders`);
      await adm.locator('section[data-status="PLACED"]').waitFor();
      let lineMs = null;
      while (Date.now() - t0 < 35000) { if ((await notice(adm)).some((n) => /out of date/.test(n))) { lineMs = Date.now() - t0; break; } await adm.waitForTimeout(100); }
      const r = { mode, socketTries: tries, lineMsAfterGoto: lineMs ?? 'none within 35 s', line: await notice(adm) };
      if (mode.startsWith('close')) {
        allow = true;
        const id = await place();
        const t1 = Date.now();
        let shown = null;
        while (Date.now() - t1 < 40000) { if ((await column(adm, id)) !== null) { shown = Date.now() - t1; break; } await adm.waitForTimeout(200); }
        await adm.waitForTimeout(1000);
        r.afterAllowed = { orderShownMs: shown ?? 'not within 40 s', lineAfter: await notice(adm), tries };
      }
      results.timed.push(r);
      log('timed', JSON.stringify(r));
      await adm.screenshot({ path: cap(`36-${mode.startsWith('close') ? 'close' : 'refused'}-1440`) });
      await adm.close();
      save();
    }
  }

  if (!only.length || only.includes('race')) {
    const adm = await context.newPage();
    let open;
    const p = new Promise((r) => { open = r; });
    let placedDone;
    const placedAnswered = new Promise((r) => { placedDone = r; });
    await adm.route('**/api/v1/admin/orders**', async (route) => {
      const u = new URL(route.request().url());
      if (u.searchParams.get('status') === 'PLACED') { const resp = await route.fetch(); await route.fulfill({ response: resp }); placedDone(); return; }
      await p; await route.fallback();
    });
    const jj = L.socketJoined(adm);
    const frames = [];
    adm.on('websocket', (ws) => ws.on('framereceived', (f) => { if (String(f.payload).includes('order.updated')) frames.push(String(f.payload).slice(0, 120)); }));
    await adm.goto(`${L.WEB}/admin/orders`);
    await placedAnswered;
    await jj;
    const id = await place();
    await adm.waitForTimeout(1500);
    open();
    await adm.locator('section[data-status="PLACED"]').waitFor();
    await adm.waitForTimeout(5000);
    results.initialLoadRace = { eventReceived: frames.some((f) => f.includes(id)), shownAfter5s: (await column(adm, id)) !== null, onOtherTab: await column(admin, id) };
    log('initial-load race', results.initialLoadRace);
    await adm.screenshot({ path: cap('32-initial-load-race-1440'), fullPage: true });
    await adm.close();
    save();
  }

  if (!only.length || only.includes('card')) {
    const frames = [];
    admin.on('websocket', (ws) => ws.on('framereceived', (f) => { if (String(f.payload).includes('order.updated')) frames.push(String(f.payload)); }));
    const cardBody = { ...body, paymentMethod: 'SIMULATED_CARD' };
    const paid = await apiOrder(page, custToken, cardBody);
    const unpaid = await apiOrder(page, custToken, cardBody);
    if (paid.status !== 201 || unpaid.status !== 201) throw new Error(`card orders ${JSON.stringify([paid, unpaid])}`);
    await admin.waitForTimeout(2000);
    results.cardOrder = { awaitingShown: (await column(admin, paid.id)) ?? 'on no column', eventsForAwaiting: frames.filter((f) => f.includes(paid.id)).length };
    await page.goto(`${L.WEB}/pay/${paid.id}`);
    await page.getByRole('button', { name: 'Pay', exact: true }).click();
    await admin.locator(`section[data-status="PLACED"] li[data-order-id="${paid.id}"]`).waitFor({ timeout: 10000 });
    results.cardOrder.afterPay = await column(admin, paid.id);
    psql(`update orders set created_at = now() - interval '16 minutes' where id = '${unpaid.id}'`);
    const t0 = Date.now();
    try {
      await admin.locator(`section[data-status="CANCELLED"] li[data-order-id="${unpaid.id}"]`).waitFor({ timeout: 90000 });
      results.cardOrder.expiredShownInCancelledMs = Date.now() - t0;
    } catch { results.cardOrder.expiredShownInCancelledMs = 'not within 90 s'; }
    results.cardOrder.expiredButtons = await admin.locator(`li[data-order-id="${unpaid.id}"] button`).count();
    log('card order', results.cardOrder);
    save();
  }

  if (!only.length || only.includes('fifty')) {
    const ctx8 = await browser.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { 'cf-connecting-ip': '2001:db8:68:8::1' } });
    const c8 = await ctx8.newPage();
    const t8 = await L.startDemo(c8);
    const { admin: a8 } = await L.openAdmin(c8, ctx8);
    const jj = L.socketJoined(a8);
    await a8.goto(`${L.WEB}/admin/orders`);
    await a8.locator('section[data-status="PLACED"]').waitFor();
    await jj;
    const ids = [];
    const numbers = [];
    for (let i = 0; i < 20; i++) { const r = await apiOrder(c8, t8, body); ids.push(r.id); numbers.push(r.number); }
    await a8.waitForTimeout(2500);
    await a8.screenshot({ path: cap('33-board-20-placed-1440'), fullPage: true });
    results.twenty = await a8.evaluate(() => ({ placed: document.querySelectorAll('section[data-status="PLACED"] li[data-order-id]').length, pageHeight: document.documentElement.scrollHeight, over: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
    log('twenty', results.twenty);
    const statuses = [];
    for (let i = 20; i < 51; i++) { const r = await apiOrder(c8, t8, body); statuses.push(r.status); ids.push(r.id); numbers.push(r.number); }
    await a8.waitForTimeout(3000);
    const shown = await a8.evaluate(() => [...document.querySelectorAll('section[data-status="PLACED"] li[data-order-id]')].map((li) => li.dataset.orderId));
    results.fiftyOne = {
      placedInSandbox: ids.length, createStatuses: [...new Set(statuses)], shown: shown.length,
      oldestShown: shown.includes(ids[0]), newestShown: shown.includes(ids[50]),
      firstShownNumber: await a8.locator('section[data-status="PLACED"] li h4').first().textContent(),
      lastShownNumber: await a8.locator('section[data-status="PLACED"] li h4').last().textContent(),
      anyNoteOfMore: await a8.evaluate(() => document.querySelector('section[data-status="PLACED"]').textContent.match(/more|50|load/i)?.[0] ?? null),
      oldestNumber: numbers[0],
    };
    log('fifty-one', results.fiftyOne);
    await a8.screenshot({ path: cap('34-board-51-placed-1440') });
    await ctx8.close();
    save();
  }
  await browser.close();
}

main().then(() => { save(); log('done'); }, (e) => { save(); log('FAILED', String(e && e.stack || e)); process.exit(1); });
