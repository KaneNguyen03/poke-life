const L = require('./lib.cjs');
const out = process.argv[2];
const { log, results, save } = L.logger(out);

async function main() {
  const browser = await L.chromium.launch();
  const context = await browser.newContext({ extraHTTPHeaders: { 'cf-connecting-ip': '2001:db8:14:3::1' }, viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await L.startDemo(page);
  const { admin } = await L.openAdmin(page, context);
  await admin.goto(`${L.WEB}/admin/orders`);
  await admin.locator('section[data-status="PLACED"]').waitFor();
  const placed = await L.placeOrder(page, 'cash');
  const card = admin.locator(`li[data-order-id="${placed.id}"]`);
  await card.waitFor();
  for (const label of ['Start preparing', 'Send out for delivery']) {
    await card.getByRole('button', { name: label, exact: true }).click();
    await admin.waitForTimeout(800);
  }
  results.dialog = [];
  for (const width of [320, 340]) {
    await admin.setViewportSize({ width, height: 800 });
    await admin.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    await card.getByRole('button', { name: 'Cancel', exact: true }).click();
    await admin.locator('dialog[open]').waitFor();
    for (const [variant, css] of [
      ['as built', ''],
      ['buttons full width', 'dialog[open] form > div:last-child > button { width: 100%; }'],
      ['buttons shrink and break anywhere', 'dialog[open] form > div:last-child > button { min-width: 0; overflow-wrap: anywhere; }'],
    ]) {
      const cell = await admin.evaluate((rule) => {
        let style = document.getElementById('probe-style');
        if (!style) { style = document.createElement('style'); style.id = 'probe-style'; document.head.append(style); }
        style.textContent = rule;
        const d = document.querySelector('dialog[open]');
        const content = d.querySelector('form').getBoundingClientRect().width;
        const confirm = [...d.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Cancel order').getBoundingClientRect().width;
        const b = [...d.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Cancel order');
        const range = document.createRange();
        range.selectNodeContents(b);
        const text = range.getBoundingClientRect();
        const box = b.getBoundingClientRect();
        return { dialogWidth: Math.round(d.getBoundingClientRect().width), content: Math.round(content), confirmWidth: Math.round(confirm), innerOver: d.scrollWidth - d.clientWidth, buttonOver: b.scrollWidth - b.clientWidth, textPastButton: Math.round(Math.max(0, text.right - box.right, box.left - text.left)), textLines: new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size };
      }, css);
      results.dialog.push({ width, variant, ...cell });
      log(width, variant, JSON.stringify(cell));
    }
    await admin.evaluate(() => { document.getElementById('probe-style').textContent = ''; });
    await admin.keyboard.press('Escape');
  }
  save();
  await browser.close();
}

main().then(() => log('done'), (e) => { save(); log('FAILED', String(e && e.stack || e)); process.exit(1); });
