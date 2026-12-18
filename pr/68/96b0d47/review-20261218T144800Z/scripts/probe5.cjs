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

async function measure(page) {
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const cards = [...document.querySelectorAll('li[data-order-id]')].map((li) => {
      const c = li.getBoundingClientRect();
      const parts = [...li.querySelectorAll('[data-field="status"], button, h4, time, p')].map((el) => {
        const r = el.getBoundingClientRect();
        return { el: `${el.tagName.toLowerCase()} "${el.textContent.trim().slice(0, 22)}"`, past: Math.round(r.right - c.right), ws: getComputedStyle(el).whiteSpace, w: Math.round(r.width) };
      }).filter((p) => p.past > 0);
      return { status: li.dataset.status, cardLeft: Math.round(c.left), cardRight: Math.round(c.right), cardWidth: Math.round(c.width), overflow: getComputedStyle(li).overflow, parts };
    }).filter((c) => c.parts.length);
    const d = document.querySelector('dialog[open]');
    let dialog = null;
    if (d) {
      const dr = d.getBoundingClientRect();
      dialog = { left: Math.round(dr.left), right: Math.round(dr.right), width: Math.round(dr.width), scrollW: d.scrollWidth, clientW: d.clientWidth, overflowX: getComputedStyle(d).overflowX, parts: [...d.querySelectorAll('button, input, h2')].map((el) => { const r = el.getBoundingClientRect(); return { el: `${el.tagName.toLowerCase()} "${(el.textContent || el.name).trim().slice(0, 20)}"`, past: Math.round(r.right - dr.right), w: Math.round(r.width), ws: getComputedStyle(el).whiteSpace }; }) };
    }
    return { vw, over: document.documentElement.scrollWidth - vw, cards, dialog };
  });
}

async function main() {
  const browser = await L.chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { 'cf-connecting-ip': '2001:db8:6805:1::1' } });
  const page = await context.newPage();
  const ct = await L.startDemo(page);
  const { admin, adminToken: at } = await L.openAdmin(page, context);
  await admin.goto(`${L.WEB}/admin/orders`);
  await admin.locator('section[data-status="PLACED"]').waitFor();
  const first = await L.placeOrder(page, 'cash');
  const place = async () => (await apiPost(page, ct, '/api/v1/orders', first.body, { 'idempotency-key': await page.evaluate(() => crypto.randomUUID()) })).id;
  const move = (id, to) => apiPost(admin, at, `/api/v1/admin/orders/${id}/transition`, { to });
  const ids = { PREPARING: await place(), OUT_FOR_DELIVERY: await place(), DELIVERED: await place(), CANCELLED: await place() };
  await move(ids.PREPARING, 'PREPARING');
  await move(ids.OUT_FOR_DELIVERY, 'PREPARING'); await move(ids.OUT_FOR_DELIVERY, 'OUT_FOR_DELIVERY');
  await move(ids.DELIVERED, 'PREPARING'); await move(ids.DELIVERED, 'OUT_FOR_DELIVERY'); await move(ids.DELIVERED, 'DELIVERED');
  await move(ids.CANCELLED, 'CANCELLED');
  await admin.waitForTimeout(1500);
  results.cells = [];
  for (const locale of ['en', 'vi']) {
    await admin.evaluate((c) => localStorage.setItem('poke-locale', c), locale);
    await admin.reload();
    await admin.locator('section[data-status="PLACED"]').waitFor();
    for (const width of [320, 340, 360]) {
      await admin.setViewportSize({ width, height: 800 });
      for (const scale of [150, 175, 200]) {
        await admin.evaluate((s) => { document.documentElement.style.fontSize = `${s}%`; }, scale);
        const m = await measure(admin);
        results.cells.push({ locale, width, scale, ...m });
        if (m.cards.length) log(locale, width, scale, JSON.stringify(m.cards));
        if (locale === 'en' && width === 320 && scale === 200) {
          const li = admin.locator(`li[data-order-id="${ids.OUT_FOR_DELIVERY}"]`);
          await li.scrollIntoViewIfNeeded();
          const box = await li.boundingBox();
          await admin.screenshot({ path: cap('50-ofd-card-320-200-en'), clip: { x: 0, y: Math.max(0, box.y - 8), width: 320, height: Math.min(box.height + 16, 700) } });
        }
      }
      await admin.evaluate(() => { document.documentElement.style.fontSize = ''; });
    }
  }
  await admin.evaluate((c) => localStorage.setItem('poke-locale', c), 'en');
  await admin.reload();
  await admin.locator('section[data-status="PLACED"]').waitFor();
  results.dialogCells = [];
  for (const locale of ['en', 'vi']) {
    await admin.evaluate((c) => localStorage.setItem('poke-locale', c), locale);
    await admin.reload();
    await admin.locator('section[data-status="PLACED"]').waitFor();
    for (const width of [320, 340, 360, 375, 390]) {
      await admin.setViewportSize({ width, height: 800 });
      for (const scale of [100, 150, 175, 200]) {
        if (!(await admin.locator('dialog[open]').count())) {
          await admin.locator(`li[data-order-id="${ids.OUT_FOR_DELIVERY}"]`).getByRole('button', { name: /^(Cancel|Hủy)$/ }).click();
          await admin.locator('dialog[open]').waitFor();
        }
        await admin.evaluate((s) => { document.documentElement.style.fontSize = `${s}%`; }, scale);
        const m = await measure(admin);
        results.dialogCells.push({ locale, width, scale, dialog: m.dialog, over: m.over });
        if (m.dialog && m.dialog.scrollW > m.dialog.clientW) log('dialog', locale, width, scale, JSON.stringify(m.dialog));
        if (locale === 'en' && width === 320 && scale === 200) await admin.screenshot({ path: cap('51-dialog-320-200-en') });
      }
      await admin.evaluate(() => { document.documentElement.style.fontSize = ''; });
    }
    await admin.keyboard.press('Escape');
  }
  await admin.setViewportSize({ width: 390, height: 800 });
  await admin.goto(`${L.WEB}/admin`);
  await admin.locator('[data-testid="admin-user"]').waitFor();
  results.email = [];
  for (const scale of [100, 150, 200]) {
    results.email.push({ scale, lines: await admin.evaluate((s) => {
      document.documentElement.style.fontSize = `${s}%`;
      const p = document.querySelector('[data-testid="admin-user"]');
      const text = p.textContent;
      const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
      const rows = new Map();
      let node;
      while ((node = walker.nextNode())) {
        for (let i = 0; i < node.length; i++) {
          const r = document.createRange(); r.setStart(node, i); r.setEnd(node, i + 1);
          const rect = r.getClientRects()[0]; if (!rect) continue;
          const top = Math.round(rect.top);
          rows.set(top, (rows.get(top) ?? '') + node.data[i]);
        }
      }
      return [...rows.values()].map((row) => row.replace(/[a-z0-9]{6,}(?=[a-z0-9]*@?)/gi, (m) => `${m.slice(0, 2)}…(${m.length})`));
    }, scale) });
  }
  log('email rows', JSON.stringify(results.email));
  save();
  await browser.close();
}
main().then(() => { save(); log('done'); }, (e) => { save(); log('FAILED', String(e && e.stack || e)); process.exit(1); });
