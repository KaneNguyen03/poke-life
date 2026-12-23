const { createRequire } = require('node:module');
const { appendFileSync } = require('node:fs');
const { execFileSync } = require('node:child_process');
const { join } = require('node:path');
const { chromium } = createRequire(join(process.env.REPO, 'package.json'))('playwright');

const log = process.env.LOG;
const say = (line) => {
  console.log(line);
  appendFileSync(join(log, '05-browser.txt'), `${line}\n`);
};
const psql = (sql) =>
  execFileSync(
    join(process.env.REPO, 'scripts/docker.sh'),
    ['compose', '-f', 'infra/compose.dev.yml', 'exec', '-T', 'db', 'psql', '-U', 'poke', '-d', process.env.DB, '-c', sql],
    { cwd: process.env.REPO, encoding: 'utf8' },
  ).trim();
const isSuggest = (url) => new URL(url).pathname === '/api/v1/ai/bowl-suggestions';

async function visitor(browser, ip) {
  const context = await browser.newContext({
    baseURL: `http://localhost:${process.env.WEB}`,
    viewport: { width: 1280, height: 900 },
    extraHTTPHeaders: { 'cf-connecting-ip': ip },
  });
  const page = await context.newPage();
  const statuses = [];
  page.on('response', (response) => {
    if (isSuggest(response.url())) statuses.push(response.status());
  });
  return { context, page, statuses };
}

async function startDemo(page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Try the demo' }).click();
  await page.getByRole('button', { name: 'Try the demo' }).waitFor({ state: 'hidden' });
  await page.getByRole('banner').getByRole('link', { name: 'Build a bowl' }).click();
  const panel = page.getByTestId('ai-suggest');
  await panel.getByRole('button', { name: 'Suggest bowls for my target' }).click();
  return panel;
}

const status = (panel) => panel.getByRole('status').innerText();

(async () => {
  const browser = await chromium.launch();

  say('== A. signed-out visitor at /build');
  const a = await visitor(browser, process.env.IP_A);
  await a.page.goto('/build');
  const signedOut = a.page.getByTestId('ai-suggest');
  await signedOut.getByText('Sign in or try the demo').waitFor();
  say(`panel text: ${JSON.stringify(await signedOut.innerText())}`);
  say(`sliders in panel: ${await signedOut.getByRole('slider').count()}`);
  await a.page.screenshot({ path: join(log, 'a-signed-out.png') });

  say('== B. demo, a bowl being built (edamame), ask 700 kcal, use the first card');
  const panel = await startDemo(a.page);
  await a.page.locator('li[data-slug="edamame"] [data-action="add"]').click();
  const summaryKcal = a.page.getByTestId('bowl-summary').locator('[data-field="kcal"]');
  say(`builder before: ${JSON.stringify(await a.page.getByTestId('bowl-summary').innerText())}`);
  const slider = panel.getByLabel('Calorie target');
  await slider.focus();
  for (let i = 0; i < 4; i += 1) await a.page.keyboard.press('ArrowRight');
  say(`slider value after 4 x ArrowRight from 600: ${await slider.inputValue()}`);
  const firstAsk = Date.now();
  const answer = a.page.waitForResponse((r) => isSuggest(r.url()));
  await panel.getByRole('button', { name: 'Show suggestions' }).click();
  say(`response: ${(await answer).status()} ${JSON.stringify(await (await answer).json())}`);
  await panel.getByTestId('suggestion').first().waitFor();
  say(`status line: ${await status(panel)}`);
  say(`note: ${await panel.getByText('replaces the bowl you are building').innerText()}`);
  const cards = await panel.getByTestId('suggestion').allInnerTexts();
  cards.forEach((text, i) => say(`card ${i + 1}: ${JSON.stringify(text)}`));
  const cardKcal = await panel.getByTestId('suggestion').first().locator('[data-field="kcal"]').innerText();
  await a.page.screenshot({ path: join(log, 'b-cards.png') });
  await panel.getByTestId('suggestion').first().getByRole('button', { name: /^Use this bowl/ }).click();
  await a.page.waitForFunction(
    (want) => document.querySelector('[data-testid="bowl-summary"] [data-field="kcal"]')?.textContent === want,
    cardKcal,
    { timeout: 5000 },
  ).catch(() => undefined);
  const builderKcal = await summaryKcal.innerText();
  say(`first card kcal: ${cardKcal} | builder total after use: ${builderKcal} | equal: ${cardKcal === builderKcal}`);
  const selected = await a.page.locator('li[data-slug]:has([data-field="portions"])').evaluateAll((rows) =>
    rows.map((row) => `${row.dataset.slug} x${row.querySelector('[data-field="portions"]').textContent}`),
  );
  say(`builder rows after use: ${selected.join(', ')}`);
  await a.page.screenshot({ path: join(log, 'b-used.png') });

  say('== C. order it, then read it from the admin tab');
  await a.page.getByRole('button', { name: 'Add to cart', exact: true }).click();
  await a.page.waitForURL('**/cart');
  await a.page.getByRole('link', { name: 'Checkout', exact: true }).click();
  await a.page.getByLabel('Cash on delivery').check();
  await a.page.getByRole('button', { name: 'Place order', exact: true }).click();
  await a.page.waitForURL(/\/order-placed\/[0-9a-f-]{36}$/);
  const orderId = a.page.url().split('/').pop();
  say(`order placed: ${orderId}`);
  const token = new Promise((resolve) => {
    a.context.on('response', (response) => {
      const request = response.request();
      if (request.method() === 'POST' && new URL(response.url()).pathname === '/api/v1/auth/refresh' && request.headers()['x-poke-slot'] === 'admin' && response.ok())
        void response.json().then((body) => resolve(body.accessToken));
    });
  });
  const opened = a.context.waitForEvent('page');
  await a.page.getByRole('button', { name: 'Open admin view' }).click();
  const admin = await opened;
  const accessToken = await token;
  await admin.waitForURL('**/admin');
  const listed = await admin.evaluate(
    async ({ accessToken }) => {
      const response = await fetch('/api/v1/admin/orders?status=PLACED', { headers: { authorization: `Bearer ${accessToken}` } });
      return { status: response.status, body: await response.json() };
    },
    { accessToken },
  );
  const order = listed.body.find((each) => each.id === orderId);
  say(`admin tab GET /admin/orders?status=PLACED: ${listed.status}; order ${orderId} totalKcal=${order?.totalKcal} totalVnd=${order?.totalVnd}`);
  await admin.screenshot({ path: join(log, 'c-admin.png') });

  say('== D. no valid bowl: every base made unavailable in this checkout\'s database');
  say(psql("update ingredients set is_available = false where category = 'BASE' and is_available returning slug"));
  const b = await visitor(browser, process.env.IP_B);
  const panelB = await startDemo(b.page);
  await panelB.getByRole('button', { name: 'Show suggestions' }).click();
  await panelB.locator('[data-answer="answered"]').waitFor();
  say(`request 1 (600 kcal): ${b.statuses.join(',')} | status line: ${await status(panelB)} | cards: ${await panelB.getByTestId('suggestion').count()}`);
  await b.page.screenshot({ path: join(log, 'd-empty.png') });
  say(psql("update ingredients set is_available = true where category = 'BASE' and not is_available returning slug"));

  say('== E. requests 2 to 4 in the same minute (vegan chip on)');
  await panelB.getByRole('button', { name: 'Vegan' }).click();
  for (let n = 2; n <= 4; n += 1) {
    const next = b.page.waitForResponse((r) => isSuggest(r.url()));
    await panelB.getByRole('button', { name: 'Show suggestions' }).click();
    await next;
    await panelB.locator('[data-answer]:not([data-answer="loading"])').waitFor();
    say(`request ${n}: ${(await next).status()} | status line: ${await status(panelB)}`);
  }
  await b.page.waitForTimeout(3000);
  say(`statuses of B's requests, 3 s after the 4th: ${b.statuses.join(',')}`);
  say(`after the 429: slider ${await panelB.getByLabel('Calorie target').inputValue()}, Vegan aria-pressed=${await panelB.getByRole('button', { name: 'Vegan' }).getAttribute('aria-pressed')}`);
  await b.page.screenshot({ path: join(log, 'e-limited.png') });
  say(`seconds from A's first ask to the end: ${Math.round((Date.now() - firstAsk) / 1000)}`);
  await browser.close();
})().catch((error) => {
  say(`FAILED ${error.message}`);
  process.exit(1);
});
