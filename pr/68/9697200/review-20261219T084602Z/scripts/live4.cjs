const L = require('./lib.cjs');
const out = process.argv[2];
const only = process.argv.slice(3);
const { log, results, save, cap } = L.logger(out);
const WIDTHS = [320, 340, 360, 375, 390];
const SCALES = [100, 150, 175, 200];

async function apiPost(page, token, path, body, extra = {}) {
  return page.evaluate(async ({ path, token, body, extra }) => {
    const r = await fetch(path, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', ...extra }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => null);
    return { status: r.status, id: j?.id, code: j?.code };
  }, { path, token, body, extra });
}

async function setLocale(page, code) {
  await page.evaluate((c) => localStorage.setItem('poke-locale', c), code);
}

async function sweep(page, label, openDialog) {
  const cells = [];
  for (const locale of ['en', 'vi']) {
    await setLocale(page, locale);
    await page.reload();
    await page.locator('section[data-status="PLACED"]').waitFor();
    await page.waitForFunction((c) => document.documentElement.lang === c, locale);
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      if (openDialog) {
        if (!(await page.locator('dialog[open]').count())) await openDialog();
      }
      for (const scale of SCALES) {
        const cell = await page.evaluate((s) => {
          document.documentElement.style.fontSize = `${s}%`;
          const root = document.documentElement;
          const over = root.scrollWidth - root.clientWidth;
          const vw = root.clientWidth;
          const offenders = over > 0 ? [...document.querySelectorAll('body *')].filter((el) => el.getBoundingClientRect().right > vw + 0.5).slice(0, 3).map((el) => `${el.tagName.toLowerCase()}[${el.dataset.testid ?? el.dataset.field ?? ''}] "${el.textContent.trim().slice(0, 25)}"`) : [];
          const d = document.querySelector('dialog[open]');
          const dialog = d ? { right: Math.round(d.getBoundingClientRect().right), vw, innerOver: d.scrollWidth - d.clientWidth, offenders: [...d.querySelectorAll('*')].filter((el) => el.getBoundingClientRect().right > d.getBoundingClientRect().right + 0.5).slice(0, 2).map((el) => `${el.tagName.toLowerCase()} "${el.textContent.trim().slice(0, 20)}"`) } : null;
          const badges = [...document.querySelectorAll('li[data-order-id] [data-field="status"]')].filter((b) => { const c = b.closest('li').getBoundingClientRect(); const r = b.getBoundingClientRect(); return r.right > c.right + 0.5; }).length;
          const buttons = [...document.querySelectorAll('li[data-order-id] button')].filter((b) => { const c = b.closest('li').getBoundingClientRect(); const r = b.getBoundingClientRect(); return r.right > c.right + 0.5; }).length;
          return { over, offenders, dialog, badgesOutsideCard: badges, buttonsOutsideCard: buttons };
        }, scale);
        cells.push({ locale, width, scale, ...cell });
        if (width === 320 && scale === 200) await page.screenshot({ path: cap(`40-${label}-320-200-${locale}`), fullPage: !openDialog });
      }
      await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
    }
  }
  const bad = cells.filter((c) => c.over > 0 || c.badgesOutsideCard || c.buttonsOutsideCard || (c.dialog && (c.dialog.innerOver > 0 || c.dialog.right > c.dialog.vw)));
  log(`sweep ${label}: ${bad.length} of ${cells.length} cells fail`, JSON.stringify(bad.slice(0, 6)));
  return { cells: cells.length, failing: bad };
}

async function shifts(page) {
  await page.evaluate(() => {
    window.__shifts = [];
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) window.__shifts.push({ value: e.value, recent: e.hadRecentInput, t: e.startTime, sources: (e.sources || []).map((s) => `${s.node?.nodeName ?? '?'}${s.node?.dataset?.orderId ? '#' + s.node.dataset.orderId.slice(-4) : ''}${s.node?.dataset?.status ? '[' + s.node.dataset.status + ']' : ''}`).slice(0, 4) });
    }).observe({ type: 'layout-shift' });
  });
}
async function takeShifts(page) {
  return page.evaluate(() => { const s = window.__shifts; window.__shifts = []; return { total: +s.reduce((a, e) => a + e.value, 0).toFixed(4), counted: +s.filter((e) => !e.recent).reduce((a, e) => a + e.value, 0).toFixed(4), entries: s.map((e) => ({ v: +e.value.toFixed(4), recent: e.recent, src: e.sources })) }; });
}

async function main() {
  const browser = await L.chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { 'cf-connecting-ip': '2001:db8:68:4::1' } });
  const page = await context.newPage();
  const ct = await L.startDemo(page);
  const { admin, adminToken: at } = await L.openAdmin(page, context);
  const j = L.socketJoined(admin);
  await admin.goto(`${L.WEB}/admin/orders`);
  await admin.locator('section[data-status="PLACED"]').waitFor();
  await j;
  const first = await L.placeOrder(page, 'cash');
  const body = first.body;
  const place = async () => (await apiPost(page, ct, '/api/v1/orders', body, { 'idempotency-key': await page.evaluate(() => crypto.randomUUID()) })).id;
  const move = (id, to, reason) => apiPost(admin, at, `/api/v1/admin/orders/${id}/transition`, reason ? { to, reason } : { to });

  if (!only.length || only.includes('sweep')) {
    await move(first.id, 'CANCELLED');
    const ctxE = await browser.newContext({ viewport: { width: 390, height: 800 }, extraHTTPHeaders: { 'cf-connecting-ip': '2001:db8:68:4::2' } });
    const pe = await ctxE.newPage();
    await L.startDemo(pe);
    const { admin: ae } = await L.openAdmin(pe, ctxE);
    await ae.goto(`${L.WEB}/admin/orders`);
    await ae.locator('section[data-status="PLACED"]').waitFor();
    results.sweepEmpty = await sweep(ae, 'empty');
    await ae.setViewportSize({ width: 390, height: 800 });
    await setLocale(ae, 'en');
    await ae.goto(`${L.WEB}/admin`);
    await ae.locator('[data-testid="admin-user"]').waitFor();
    results.emailLine = {};
    for (const scale of [100, 150, 200]) {
      results.emailLine[scale] = await ae.evaluate((s) => {
        document.documentElement.style.fontSize = `${s}%`;
        const p = document.querySelector('[data-testid="admin-user"]');
        const range = document.createRange();
        range.selectNodeContents(p);
        const lines = new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
        const txt = p.lastChild.textContent.trim();
        return { lines, email: txt.replace(/^[^@]*/, (m) => `${m.length} chars before @`), over: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      }, scale);
      await ae.screenshot({ path: cap(`41-admin-home-390-${scale}`), clip: { x: 0, y: 0, width: 390, height: 520 } });
    }
    await ae.evaluate(() => { document.documentElement.style.fontSize = ''; });
    log('email line', results.emailLine);
    await ctxE.close();

    const ids = { PLACED: await place(), PREPARING: await place(), OUT_FOR_DELIVERY: await place(), DELIVERED: await place(), CANCELLED: await place() };
    await move(ids.PREPARING, 'PREPARING');
    await move(ids.OUT_FOR_DELIVERY, 'PREPARING'); await move(ids.OUT_FOR_DELIVERY, 'OUT_FOR_DELIVERY');
    await move(ids.DELIVERED, 'PREPARING'); await move(ids.DELIVERED, 'OUT_FOR_DELIVERY'); await move(ids.DELIVERED, 'DELIVERED');
    await move(ids.CANCELLED, 'CANCELLED');
    await admin.waitForTimeout(1500);
    results.sweepFull = await sweep(admin, 'every-column');
    const openDialog = async () => {
      await admin.locator(`li[data-order-id="${ids.OUT_FOR_DELIVERY}"]`).getByRole('button', { name: /^(Cancel|Hủy)$/ }).click();
      await admin.locator('dialog[open]').waitFor();
    };
    results.sweepDialog = await sweep(admin, 'dialog', openDialog);
    await admin.keyboard.press('Escape');
    await admin.evaluate(() => { document.documentElement.style.fontSize = ''; });
    await setLocale(admin, 'en');
    await admin.reload();
    save();
  }

  if (!only.length || only.includes('cls')) {
    results.cls = [];
    for (const width of [390, 1440]) {
      await admin.setViewportSize({ width, height: 844 });
      await admin.reload();
      await admin.locator('section[data-status="PLACED"]').waitFor();
      await admin.waitForTimeout(1500);
      await shifts(admin);
      const id = await place();
      await admin.locator(`li[data-order-id="${id}"]`).waitFor();
      await admin.waitForTimeout(1000);
      const arrival = await takeShifts(admin);
      await admin.locator(`li[data-order-id="${id}"]`).getByRole('button', { name: 'Start preparing', exact: true }).click();
      await admin.locator(`section[data-status="PREPARING"] li[data-order-id="${id}"]`).waitFor();
      await admin.waitForTimeout(1000);
      const moveShift = await takeShifts(admin);
      results.cls.push({ width, arrival, move: moveShift });
      log('layout shift', width, JSON.stringify({ arrival, move: moveShift }));
    }
    save();
  }

  if (!only.length || only.includes('keys')) {
    await admin.setViewportSize({ width: 1440, height: 900 });
    const three = [await place(), await place(), await place()];
    await admin.reload();
    for (const id of three) await admin.locator(`section[data-status="PLACED"] li[data-order-id="${id}"]`).waitFor();
    const label = { PREPARING: 'Start preparing', OUT_FOR_DELIVERY: 'Send out for delivery', DELIVERED: 'Mark delivered' };
    const log2 = [];
    let total = 0;
    await admin.evaluate(() => { document.activeElement?.blur?.(); });
    for (const id of three) {
      for (const to of ['PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED']) {
        const target = admin.locator(`li[data-order-id="${id}"]`).getByRole('button', { name: label[to], exact: true });
        let tabs = 0;
        while (tabs < 200) {
          await admin.keyboard.press('Tab');
          tabs++;
          if (await target.evaluate((b) => b === document.activeElement)) break;
        }
        const startedFrom = log2.length ? log2[log2.length - 1].focusAfter : 'page start';
        await admin.keyboard.press('Enter');
        await admin.locator(`section[data-status="${to}"] li[data-order-id="${id}"]`).waitFor();
        await admin.waitForTimeout(300);
        const focusAfter = await L.focused(admin);
        total += tabs;
        log2.push({ order: id.slice(-4), to, tabs, startedFrom, focusAfter });
      }
    }
    results.keyboardMoves = { total, moves: log2 };
    log('keyboard moves', JSON.stringify(results.keyboardMoves));
    save();
  }
  await browser.close();
}

main().then(() => { save(); log('done'); }, (e) => { save(); log('FAILED', String(e && e.stack || e)); process.exit(1); });
