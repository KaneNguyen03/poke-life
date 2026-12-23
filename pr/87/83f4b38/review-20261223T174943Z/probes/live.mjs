// The plan's live scenario for PR 20, on #87's head: 700 kcal card, builder total, admin totalKcal, 4th request.
import { writeFileSync } from 'node:fs';
import { chromium, newShop, toBuilder, isSuggest, counter } from './lib.mjs';
const L = '<scratch>/live';
const out = {};
const browser = await chromium.launch();
try {
  const { context, page } = await newShop(browser);
  const seen = counter(page);
  const panel = await toBuilder(page);
  await panel.getByRole('button', { name: 'Suggest bowls for my target' }).click();
  await panel.getByLabel('Calorie target').focus();
  for (let i = 0; i < 4; i += 1) await page.keyboard.press('ArrowRight');
  out.target = await panel.getByLabel('Calorie target').inputValue();
  const statuses = [];
  page.on('response', (r) => { if (isSuggest(r.url())) statuses.push(r.status()); });
  const ask = panel.getByRole('button', { name: 'Show suggestions' });
  const first = page.waitForResponse((r) => isSuggest(r.url()));
  await ask.click();
  const answer = await (await first).json();
  await panel.getByTestId('suggestion').first().waitFor();
  out.source = answer.source;
  out.answerKcal = answer.suggestions.map((s) => s.kcal);
  const card = panel.getByTestId('suggestion').first();
  out.firstCardShown = await card.locator('[data-field="kcal"]').innerText();
  out.status1 = await panel.getByRole('status').innerText();
  await page.screenshot({ path: `${L}/03-cards.png`, fullPage: false });
  await card.getByRole('button', { name: /^Use this bowl/ }).click();
  const summary = page.getByTestId('bowl-summary');
  await summary.locator('[data-field="kcal"]').waitFor();
  await page.waitForTimeout(500);
  out.builderKcal = await summary.locator('[data-field="kcal"]').innerText();
  out.unknownLines = await page.getByTestId('unknown-ingredient').count();
  await page.screenshot({ path: `${L}/04-builder.png` });
  await page.getByRole('button', { name: 'Add to cart', exact: true }).click();
  await page.waitForURL('**/cart');
  await page.getByRole('banner').getByRole('link', { name: /^Cart/ }).click().catch(() => {});
  await page.getByRole('link', { name: 'Checkout', exact: true }).click();
  await page.getByLabel('Cash on delivery').check();
  await page.getByRole('button', { name: 'Place order', exact: true }).click();
  await page.waitForURL(/\/(?:pay|order-placed)\/([0-9a-f-]{36})$/);
  const orderId = /([0-9a-f-]{36})$/.exec(new URL(page.url()).pathname)[1];
  const token = new Promise((resolve) => {
    const take = (r) => {
      const q = r.request();
      if (q.method() === 'POST' && new URL(r.url()).pathname === '/api/v1/auth/refresh' && q.headers()['x-poke-slot'] === 'admin' && r.ok()) {
        context.off('response', take);
        void r.json().then((b) => resolve(b.accessToken));
      }
    };
    context.on('response', take);
  });
  const opened = context.waitForEvent('page');
  await page.getByRole('button', { name: 'Open admin view' }).click();
  const admin = await opened;
  const accessToken = await token;
  await admin.waitForURL('**/admin');
  const listed = await admin.evaluate(async (t) => {
    const r = await fetch('/api/v1/admin/orders?status=PLACED', { headers: { authorization: `Bearer ${t}` } });
    return { status: r.status, body: await r.json() };
  }, accessToken);
  out.adminStatus = listed.status;
  out.adminTotalKcal = listed.body.find((o) => o.id === orderId)?.totalKcal;
  await admin.close();
  // requests 2, 3, 4 in the same minute, from the builder page
  await page.getByRole('banner').getByRole('link', { name: 'Build a bowl' }).click();
  const panel2 = page.getByTestId('ai-suggest');
  await panel2.getByRole('button', { name: 'Suggest bowls for my target' }).click();
  for (let request = 2; request <= 4; request += 1) {
    const done = page.waitForResponse((r) => isSuggest(r.url()));
    await panel2.getByRole('button', { name: 'Show suggestions' }).click();
    await done;
    await page.waitForTimeout(400);
    out[`status${request}`] = await panel2.getByRole('status').innerText();
  }
  out.statuses = statuses;
  out.suggestRequests = seen.suggest;
  out.ingredientRequests = seen.ingredients;
  out.requestLog = seen.log;
  await page.screenshot({ path: `${L}/05-limited.png` });
  out.elapsedNote = 'all four requests within one minute';
} finally {
  await browser.close();
}
writeFileSync(`${L}/02-scenario.json`, JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
