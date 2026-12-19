const L = require('./lib.cjs');
const out = process.argv[2];
const { log, results, save, cap } = L.logger(out);

async function main() {
  const browser = await L.chromium.launch();
  const context = await browser.newContext({ extraHTTPHeaders: { 'cf-connecting-ip': '2001:db8:14:2::1' }, viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await L.startDemo(page);
  const { admin } = await L.openAdmin(page, context);
  const joined = L.socketJoined(admin);
  await admin.goto(`${L.WEB}/admin/orders`);
  await admin.locator('section[data-status="PLACED"]').waitFor();
  await joined;
  results.cancels = [];
  for (const from of ['PLACED', 'PREPARING']) {
    const placed = await L.placeOrder(page, 'cash');
    const card = admin.locator(`li[data-order-id="${placed.id}"]`);
    await card.waitFor();
    if (from === 'PREPARING') {
      await card.getByRole('button', { name: 'Start preparing', exact: true }).click();
      await admin.locator(`section[data-status="PREPARING"] li[data-order-id="${placed.id}"]`).waitFor();
    }
    const next = from === 'PLACED' ? 'Start preparing' : 'Send out for delivery';
    const a = await card.getByRole('button', { name: next, exact: true }).boundingBox();
    const b = await card.getByRole('button', { name: 'Cancel', exact: true }).boundingBox();
    const posts = [];
    admin.on('request', (r) => { if (r.method() === 'POST' && r.url().includes('/transition')) posts.push(r.postData()); });
    await card.getByRole('button', { name: 'Cancel', exact: true }).click();
    await admin.waitForTimeout(800);
    const dialogOpen = await admin.locator('dialog[open]').count();
    if (dialogOpen) await admin.screenshot({ path: cap(`cancel-dialog-from-${from.toLowerCase()}-390-light-en`) });
    const column = await admin.evaluate((i) => document.querySelector(`li[data-order-id="${i}"]`)?.closest('section')?.dataset.status ?? null, placed.id);
    const r = { from, next: `${next} x ${Math.round(a.x)} to ${Math.round(a.x + a.width)}`, cancel: `x ${Math.round(b.x)} to ${Math.round(b.x + b.width)}`, gapPx: Math.round(b.x - (a.x + a.width)), requestsOnCancelClick: posts.slice(), dialogOpen, columnAfter: column };
    if (dialogOpen) {
      await admin.keyboard.press('Escape');
      await admin.waitForTimeout(300);
      r.afterEscape = { requests: posts.length, column: await admin.evaluate((i) => document.querySelector(`li[data-order-id="${i}"]`)?.closest('section')?.dataset.status ?? null, placed.id), focusIsCancel: await card.getByRole('button', { name: 'Cancel', exact: true }).evaluate((el) => el === document.activeElement) };
      await card.getByRole('button', { name: 'Cancel', exact: true }).click();
      await admin.locator('dialog[open]').getByRole('button', { name: 'Cancel order', exact: true }).click();
      await admin.locator(`section[data-status="CANCELLED"] li[data-order-id="${placed.id}"]`).waitFor();
      r.confirmed = { requests: posts.slice(), column: 'CANCELLED' };
    }
    admin.removeAllListeners('request');
    results.cancels.push(r);
    log('cancel from', from, JSON.stringify(r));
  }
  save();
  await browser.close();
}

main().then(() => log('done'), (e) => { save(); log('FAILED', String(e && e.stack || e)); process.exit(1); });
