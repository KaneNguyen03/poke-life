const L = require('./lib.cjs');
const out = process.argv[2];
const { log, results, save, cap } = L.logger(out);
const PASSWORD = process.env.DEV_PW;

function watch(page, label, seen) {
  seen[label] = { gets: 0, idsInResponses: new Set(), frames: [], idsInFrames: new Set() };
  const s = seen[label];
  page.on('response', async (r) => {
    const u = new URL(r.url());
    if (r.request().method() !== 'GET' || u.pathname !== '/api/v1/admin/orders') return;
    s.gets += 1;
    try { for (const o of await r.json()) s.idsInResponses.add(o.id); } catch { s.badBody = true; }
  });
  page.on('websocket', (ws) => ws.on('framereceived', (f) => {
    const p = String(f.payload);
    if (!p.includes('order.updated')) return;
    s.frames.push(p.slice(0, 160));
    const m = /"id":"([0-9a-f-]{36})"/.exec(p);
    if (m) s.idsInFrames.add(m[1]);
  }));
}

async function board(page) {
  return page.evaluate(() => Object.fromEntries([...document.querySelectorAll('section[data-status]')].map((s) => [s.dataset.status, [...s.querySelectorAll('li[data-order-id]')].map((li) => li.dataset.orderId)])));
}

async function post(page, token, path, body) {
  return page.evaluate(async ({ path, token, body }) => {
    const r = await fetch(path, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    return { status: r.status, body: await r.json().catch(() => null) };
  }, { path, token, body });
}

async function main() {
  const browser = await L.chromium.launch();
  const seen = {};
  const mk = (ip) => browser.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { 'cf-connecting-ip': ip } });
  const ctxA = await mk('2001:db8:68:a::1');
  const ctxB = await mk('2001:db8:68:b::1');
  const ctxC = await mk('2001:db8:68:c::1');
  const custA = await ctxA.newPage();
  const custB = await ctxB.newPage();
  await L.startDemo(custA);
  await L.startDemo(custB);
  const { admin: adminA, adminToken: tokA } = await L.openAdmin(custA, ctxA);
  const { admin: adminB, adminToken: tokB } = await L.openAdmin(custB, ctxB);
  const adminC = await ctxC.newPage();
  await adminC.goto(`${L.WEB}/admin/login`);
  await adminC.getByLabel('Email').fill('admin@dev.poke');
  await adminC.getByLabel('Password').fill(PASSWORD);
  const tokCp = adminC.waitForResponse((r) => r.url().includes('/api/v1/auth/login') && r.ok());
  await adminC.getByRole('button', { name: 'Sign in', exact: true }).click();
  const tokC = (await (await tokCp).json()).accessToken;
  await adminC.waitForURL('**/admin');
  for (const [label, p] of [['A', adminA], ['B', adminB], ['C', adminC]]) {
    watch(p, label, seen);
    const joined = L.socketJoined(p);
    await p.goto(`${L.WEB}/admin/orders`);
    await p.locator('section[data-status="PLACED"]').waitFor();
    await joined;
  }
  await adminA.waitForTimeout(1000);
  results.before = { A: await board(adminA), B: await board(adminB), C: await board(adminC) };
  log('before', results.before);
  const getsBefore = { A: seen.A.gets, B: seen.B.gets, C: seen.C.gets };

  const x = await L.placeOrder(custA, 'cash');
  await adminA.locator(`li[data-order-id="${x.id}"]`).waitFor({ timeout: 10000 });
  await adminC.locator(`li[data-order-id="${x.id}"]`).waitFor({ timeout: 10000 });
  await adminB.waitForTimeout(3000);
  const y = await L.placeOrder(custB, 'cash');
  await adminB.locator(`li[data-order-id="${y.id}"]`).waitFor({ timeout: 10000 });
  await adminC.locator(`li[data-order-id="${y.id}"]`).waitFor({ timeout: 10000 });
  await adminA.waitForTimeout(3000);
  results.after = { A: await board(adminA), B: await board(adminB), C: await board(adminC) };
  results.ids = { x: x.id, y: y.id };
  results.getsDuring = { A: seen.A.gets - getsBefore.A, B: seen.B.gets - getsBefore.B, C: seen.C.gets - getsBefore.C };
  results.leak = {
    xEverInBResponses: seen.B.idsInResponses.has(x.id), xEverInBFrames: seen.B.idsInFrames.has(x.id),
    yEverInAResponses: seen.A.idsInResponses.has(y.id), yEverInAFrames: seen.A.idsInFrames.has(y.id),
    framesA: seen.A.frames, framesB: seen.B.frames, framesC: seen.C.frames.length,
  };
  log('after', results.after, 'gets', results.getsDuring, 'leak', results.leak);
  await adminB.screenshot({ path: cap('20-demoB-board-1440'), fullPage: true });
  await adminC.screenshot({ path: cap('21-real-admin-board-1440'), fullPage: true });

  results.crossMoves = {
    bMovesX: await post(adminB, tokB, `/api/v1/admin/orders/${x.id}/transition`, { to: 'PREPARING' }),
    aMovesY: await post(adminA, tokA, `/api/v1/admin/orders/${y.id}/transition`, { to: 'CANCELLED' }),
  };
  log('cross moves', results.crossMoves);
  const t0 = Date.now();
  await adminC.locator(`li[data-order-id="${x.id}"]`).getByRole('button', { name: 'Start preparing', exact: true }).click();
  await adminA.locator(`section[data-status="PREPARING"] li[data-order-id="${x.id}"]`).waitFor({ timeout: 10000 });
  results.realAdminMove = { ms: Date.now() - t0, bStillWithoutX: !(await adminB.locator(`li[data-order-id="${x.id}"]`).count()) };
  log('real admin move reached A', results.realAdminMove);
  results.final = { A: await board(adminA), B: await board(adminB) };
  results.leakFinal = { xEverInB: seen.B.idsInResponses.has(x.id) || seen.B.idsInFrames.has(x.id), yEverInA: seen.A.idsInResponses.has(y.id) || seen.A.idsInFrames.has(y.id) };
  log('final', results.final, results.leakFinal);
  save();
  await browser.close();
}

main().then(() => { save(); log('done'); }, (e) => { save(); log('FAILED', String(e && e.stack || e)); process.exit(1); });
