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

async function badges(page) {
  return page.evaluate(() => [...document.querySelectorAll('[data-field="status"]')].map((b) => {
    const walker = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
    const tops = [];
    let node;
    while ((node = walker.nextNode())) for (let i = 0; i < node.length; i++) {
      const r = document.createRange(); r.setStart(node, i); r.setEnd(node, i + 1);
      const rect = r.getClientRects()[0];
      tops.push([node.data[i], rect ? Math.round(rect.top) : null]);
    }
    let midWord = false;
    for (let i = 1; i < tops.length; i++) {
      if (tops[i][1] !== tops[i - 1][1] && /\S/.test(tops[i][0]) && /\S/.test(tops[i - 1][0])) midWord = true;
    }
    const holder = b.parentElement.getBoundingClientRect();
    const r = b.getBoundingClientRect();
    return { text: b.textContent, lines: new Set(tops.map((t) => t[1])).size, midWord, past: Math.round(r.right - holder.right), w: Math.round(r.width) };
  }));
}

async function main() {
  const browser = await L.chromium.launch();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, extraHTTPHeaders: { 'cf-connecting-ip': '2001:db8:6808:1::1' } });
  const page = await context.newPage();
  const ct = await L.startDemo(page);
  const { admin, adminToken: at } = await L.openAdmin(page, context);
  const first = await L.placeOrder(page, 'cash');
  const place = async (body) => (await apiPost(page, ct, '/api/v1/orders', body, { 'idempotency-key': await page.evaluate(() => crypto.randomUUID()) })).id;
  const mv = (id, to) => apiPost(admin, at, `/api/v1/admin/orders/${id}/transition`, { to });
  const ofd = await place(first.body); await mv(ofd, 'PREPARING'); await mv(ofd, 'OUT_FOR_DELIVERY');
  const prep = await place(first.body); await mv(prep, 'PREPARING');
  const del = await place(first.body); await mv(del, 'PREPARING'); await mv(del, 'OUT_FOR_DELIVERY'); await mv(del, 'DELIVERED');
  const can = await place(first.body); await mv(can, 'CANCELLED');
  await place({ ...first.body, paymentMethod: 'SIMULATED_CARD' });
  results.cells = [];
  for (const [name, path] of [['orders', '/orders'], ['order-ofd', `/orders/${ofd}`], ['order-prep', `/orders/${prep}`]]) {
    for (const locale of ['en', 'vi']) {
      await page.evaluate((c) => localStorage.setItem('poke-locale', c), locale);
      await page.goto(`${L.WEB}${path}`);
      await page.locator('[data-field="status"]').first().waitFor();
      for (const width of [320, 340, 360, 375, 390, 768]) {
        await page.setViewportSize({ width, height: 844 });
        for (const scale of [100, 150, 175, 200]) {
          await page.evaluate((s) => { document.documentElement.style.fontSize = `${s}%`; }, scale);
          const bs = await badges(page);
          const over = await L.overflow(page);
          const odd = bs.filter((b) => b.midWord || b.past > 0);
          results.cells.push({ name, locale, width, scale, over, odd });
          if (odd.length) log(name, locale, width, scale, JSON.stringify(odd));
          if (name === 'orders' && width === 320 && scale === 200) await page.screenshot({ path: cap(`70-orders-320-200-${locale}`), fullPage: true });
        }
        await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
      }
    }
  }
  log('cells with a mid-word break or a badge past its parent:', results.cells.filter((c) => c.odd.length).length, 'of', results.cells.length, '; pages over:', results.cells.filter((c) => c.over > 0).length);
  save();
  await browser.close();
}
main().then(() => { save(); log('done'); }, (e) => { save(); log('FAILED', String(e && e.stack || e)); process.exit(1); });
