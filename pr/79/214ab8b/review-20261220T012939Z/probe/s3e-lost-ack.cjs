const fs = require('node:fs');
const L = require('./lib.cjs');
const { expect, log } = L;
const F = 's3e-lost-ack.txt';

function dbCount(body) {
  return Number(L.psql(`SELECT count(*) FROM chat_messages WHERE body = '${body}'`));
}

async function main() {
  const browser = await L.chromium.launch();
  const results = {};
  const ctx = await L.newContext(browser, { viewport: { width: 640, height: 800 } });
  const rule = { dropAckOf: null, dropMessageOf: null, closeAfterMessageOf: null };
  const routes = [];
  await ctx.routeWebSocket(/\/api\/v1\/socket\.io\//, (ws) => {
    const server = ws.connectToServer();
    routes.push({ ws, server });
    ws.onMessage((m) => server.send(m));
    server.onMessage((m) => {
      const text = String(m);
      if (rule.dropAckOf && text.startsWith('43/rt,') && text.includes(rule.dropAckOf)) {
        log(F, `dropped the ack of ${rule.dropAckOf}`);
        return;
      }
      if (rule.dropMessageOf && text.startsWith('42/rt,["chat.message"') && text.includes(rule.dropMessageOf)) {
        log(F, `dropped the chat.message of ${rule.dropMessageOf}`);
        return;
      }
      ws.send(m);
      if (rule.closeAfterMessageOf && text.startsWith('42/rt,["chat.message"') && text.includes(rule.closeAfterMessageOf)) {
        log(F, `closed the socket right after the chat.message of ${rule.closeAfterMessageOf}`);
        rule.closeAfterMessageOf = null;
        ws.close();
        server.close();
      }
    });
  });
  const page = await ctx.newPage();
  await L.startDemo(page);
  await page.getByRole('button', { name: 'Chat with us' }).click();
  const drawer = page.getByRole('dialog', { name: 'Support chat' });
  const send = async (text) => {
    await drawer.getByLabel('Your message').fill(text);
    await drawer.getByRole('button', { name: 'Send' }).click();
  };
  const shown = (text) => drawer.locator('ol[aria-label="Messages"] > li').filter({ hasText: text });
  const failed = drawer.locator('li[data-state="failed"]');

  // e1: the ack is lost, the broadcast arrives, the connection stays up
  rule.dropAckOf = 'LIFE-lost-ack';
  let at = Date.now();
  await send('LIFE-lost-ack');
  await expect(failed).toHaveCount(1, { timeout: 15_000 });
  results.e1 = {
    notSentAfterMs: Date.now() - at,
    alert: await failed.getByRole('alert').innerText(),
    copiesShown: await shown('LIFE-lost-ack').count(),
    storedBeforeRetry: dbCount('LIFE-lost-ack'),
  };
  await page.screenshot({ path: `${L.CAPTURES}/10-life-ack-lost-sent-and-not-sent.png` });
  rule.dropAckOf = null;
  await failed.getByRole('button', { name: 'Try again' }).click();
  await expect(failed).toHaveCount(0, { timeout: 10_000 });
  await L.sleep(800);
  results.e1.storedAfterRetry = dbCount('LIFE-lost-ack');
  results.e1.copiesAfterRetry = await shown('LIFE-lost-ack').count();
  log(F, `e1 ack lost, broadcast received: ${JSON.stringify(results.e1)}`);
  await page.screenshot({ path: `${L.CAPTURES}/11-life-ack-lost-retried-twice.png` });

  // e2: ack and broadcast both lost, connection up: the disclosed double store
  await L.sleep(11_000);
  rule.dropAckOf = 'LIFE-lost-both';
  rule.dropMessageOf = 'LIFE-lost-both';
  at = Date.now();
  await send('LIFE-lost-both');
  await expect(failed).toHaveCount(1, { timeout: 15_000 });
  results.e2 = { notSentAfterMs: Date.now() - at, storedBeforeRetry: dbCount('LIFE-lost-both'), copiesShown: await shown('LIFE-lost-both').count() };
  rule.dropAckOf = null;
  rule.dropMessageOf = null;
  await failed.getByRole('button', { name: 'Try again' }).click();
  await expect(failed).toHaveCount(0, { timeout: 10_000 });
  results.e2.storedAfterRetry = dbCount('LIFE-lost-both');
  await page.keyboard.press('Escape');
  await page.reload();
  await page.getByRole('button', { name: 'Chat with us' }).click();
  await expect(drawer.getByRole('list', { name: 'Messages' })).toContainText('LIFE-lost-both');
  results.e2.copiesAfterReload = await shown('LIFE-lost-both').count();
  log(F, `e2 ack and broadcast lost, Try again: ${JSON.stringify(results.e2)}`);

  // e3: the connection drops after the server stored the message, before any frame: reconnect catches up
  await L.sleep(11_000);
  rule.dropAckOf = 'LIFE-dropped-link';
  rule.dropMessageOf = 'LIFE-dropped-link';
  at = Date.now();
  await send('LIFE-dropped-link');
  await L.sleep(300);
  for (const r of routes.splice(0)) { r.ws.close(); r.server.close(); }
  rule.dropAckOf = null;
  rule.dropMessageOf = null;
  await expect(shown('LIFE-dropped-link').first()).toBeVisible();
  const states = [];
  for (let i = 0; i < 40; i += 1) {
    states.push(await failed.count());
    await L.sleep(250);
  }
  results.e3 = { failedMarkSeen: states.some((n) => n > 0), failedAtEnd: await failed.count(), stored: dbCount('LIFE-dropped-link'), copiesShown: await shown('LIFE-dropped-link').count(), ms: Date.now() - at };
  log(F, `e3 link dropped after the store, reconnect: ${JSON.stringify(results.e3)}`);

  // e4: the link drops between the broadcast and the ack
  await L.sleep(11_000);
  rule.dropAckOf = 'LIFE-between';
  rule.closeAfterMessageOf = 'LIFE-between';
  await send('LIFE-between');
  await L.sleep(8000);
  rule.dropAckOf = null;
  results.e4 = { failed: await failed.count(), alert: (await failed.count()) ? await failed.getByRole('alert').innerText() : null, copiesShown: await shown('LIFE-between').count(), stored: dbCount('LIFE-between') };
  log(F, `e4 link drops between the broadcast and the ack, after reconnect: ${JSON.stringify(results.e4)}`);
  await page.screenshot({ path: `${L.CAPTURES}/12-life-between-frames.png` });

  fs.writeFileSync(`${L.LOGS}/s3e-results.json`, JSON.stringify(results, null, 1));
  await browser.close();
}

main().catch((error) => {
  log(F, `FAILED ${error.stack}`);
  process.exit(1);
});
