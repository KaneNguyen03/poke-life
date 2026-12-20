const fs = require('node:fs');
const L = require('./lib.cjs');
const { expect, log } = L;
const F = 's12-old-history.txt';

async function main() {
  const browser = await L.chromium.launch();
  const results = {};
  const ctx = await L.newContext(browser, { viewport: { width: 640, height: 800 } });
  let holdAckOf = null;
  await ctx.routeWebSocket(/\/api\/v1\/socket\.io\//, (ws) => {
    const server = ws.connectToServer();
    ws.onMessage((m) => server.send(m));
    server.onMessage((m) => {
      const text = String(m);
      if (holdAckOf && text.startsWith('43/rt,') && text.includes('RATE_LIMITED')) {
        log(F, 'held the refusal ack 3 s (a slow link)');
        setTimeout(() => ws.send(m), 3000);
        return;
      }
      ws.send(m);
    });
  });
  const page = await ctx.newPage();
  await L.startDemo(page);
  const launcher = page.getByRole('button', { name: /^Chat with us/ });
  const drawer = page.getByRole('dialog', { name: 'Support chat' });
  const field = drawer.getByLabel('Your message');
  const send = async (text) => { await field.fill(text); await drawer.getByRole('button', { name: 'Send' }).click(); };
  await launcher.click();
  await send('Thanks');
  await expect(drawer.locator('li[data-state]')).toHaveCount(0);
  log(F, 'an earlier "Thanks" is stored');
  await L.sleep(11_000);

  await page.reload();
  let released = 0;
  await page.route(/\/api\/v1\/chat\/thread\/messages/, async (route) => {
    await L.sleep(1500);
    released = Date.now();
    await route.continue();
  });
  holdAckOf = 'Thanks';
  await launcher.click();
  for (let n = 1; n <= 5; n += 1) await send(`quick ${n}`);
  await send('Thanks');
  const sentAt = Date.now();
  log(F, 'five quick messages, then a new "Thanks" (the 6th in 10 s), while the history is still loading');
  await L.sleep(6000);
  results.historyReleasedAfterSendMs = released - sentAt;
  results.failedMarks = await drawer.locator('li[data-state="failed"]').count();
  results.alerts = await drawer.getByRole('alert').allInnerTexts();
  results.thanksShown = await drawer.locator('ol[aria-label="Messages"] > li').filter({ hasText: 'Thanks' }).count();
  results.thanksStored = Number(L.psql(`SELECT count(*) FROM chat_messages WHERE body = 'Thanks'`));
  await page.screenshot({ path: `${L.CAPTURES}/old-history-swallows-refusal.png` });
  log(F, `result: ${JSON.stringify(results)}`);
  fs.writeFileSync(`${L.LOGS}/s12-results.json`, JSON.stringify(results, null, 1));
  await browser.close();
}

main().catch((error) => {
  log(F, `FAILED ${error.stack}`);
  process.exit(1);
});
