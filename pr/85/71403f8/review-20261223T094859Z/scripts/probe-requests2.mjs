import { appendFileSync } from 'node:fs';
import { chromium, WEB, SUGGEST, newContext, trackSuggest, startDemo, toBuilder, openPanel } from './lib.mjs';

const OUT = '<scratch>/out/probe-requests2.jsonl';
const out = (row) => { appendFileSync(OUT, `${JSON.stringify(row)}\n`); console.log(JSON.stringify(row)); };
const browser = await chromium.launch();
const settle = (page) => page.waitForFunction(() => document.querySelector('[data-testid="ai-suggest"] [role="status"]')?.getAttribute('data-answer') !== 'loading', null, { timeout: 20_000 });

{
  const context = await newContext(browser, '198.51.100.41');
  const page = await context.newPage();
  const sent = trackSuggest(page);
  await startDemo(page);
  await toBuilder(page);
  await openPanel(page);
  await page.route((u) => u.pathname === SUGGEST, async (route) => { await new Promise((r) => setTimeout(r, 3000)); await route.fallback(); });
  let before = sent.length;
  await page.locator('[data-action="ask"]').click();
  await page.waitForTimeout(300);
  await page.locator('[data-action="ask"]').click({ force: true });
  await page.locator('[data-action="ask"]').click({ force: true });
  await settle(page); await page.waitForTimeout(1000);
  out({ case: 'slow answer (3 s): clicked, then clicked twice more while loading (force)', requests: sent.length - before, statuses: sent.slice(before).map((e) => e.status) });
  before = sent.length;
  await page.locator('[data-action="ask"]').focus();
  await page.keyboard.press('Enter'); await page.keyboard.press('Enter'); await page.keyboard.press('Enter');
  await settle(page); await page.waitForTimeout(1000);
  out({ case: 'slow answer (3 s): Enter pressed 3 times fast', requests: sent.length - before, statuses: sent.slice(before).map((e) => e.status) });
  before = sent.length;
  await page.locator('[data-action="ask"]').focus();
  await page.keyboard.down('Enter'); await page.waitForTimeout(1500); await page.keyboard.up('Enter');
  await settle(page); await page.waitForTimeout(1000);
  out({ case: 'slow answer (3 s): Enter held 1.5 s (auto-repeat)', requests: sent.length - before, statuses: sent.slice(before).map((e) => e.status) });
  await context.close();
}
{
  const context = await newContext(browser, '198.51.100.42');
  const page = await context.newPage();
  const sent = trackSuggest(page);
  await page.goto(`${WEB}/register`);
  await page.getByLabel('Name').fill('QA probe');
  await page.getByLabel('Email').fill(`qa-probe-${Date.now()}@example.com`);
  await page.getByLabel('Password').fill('correct-horse-battery');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.waitForTimeout(2000);
  const after = { url: new URL(page.url()).pathname, alert: await page.getByRole('alert').allTextContents() };
  await toBuilder(page);
  await page.waitForLoadState('networkidle');
  out({ case: 'register a new account, then /build', after, requests: sent.length, panelHasForm: await page.locator('[data-testid="ai-suggest"] [data-action="toggle-suggest"]').count(), panelText: (await page.getByTestId('ai-suggest').innerText()).slice(0, 120), header: (await page.getByRole('banner').innerText()).replace(/\s+/g, ' ').slice(0, 160) });
  await context.close();
}
await browser.close();
