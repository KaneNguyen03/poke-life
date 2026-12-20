const fs = require('node:fs');
const { spawn } = require('node:child_process');
const L = require('./lib.cjs');
const { expect, log } = L;
const F = 's7-coderabbit.txt';
const PIDFILE = '<scratch>/api.pid';

function startApi() {
  const out = fs.openSync('<scratch>/logs/api-restarted.log', 'a');
  const child = spawn(process.execPath, ['--env-file-if-exists=../../.env', 'dist/main.js'], {
    cwd: `${L.CLONE}/apps/api`,
    env: { ...process.env, TRUSTED_PROXY_IPS: '127.0.0.1,::1' },
    detached: true,
    stdio: ['ignore', out, out],
  });
  child.unref();
  fs.writeFileSync(PIDFILE, String(child.pid));
  return child.pid;
}

async function waitApi() {
  for (let i = 0; i < 60; i += 1) {
    try {
      if ((await fetch(`${L.API}/api/v1/readyz`)).ok) return;
    } catch {}
    await L.sleep(500);
  }
  throw new Error('API not ready');
}

async function realAdmin(browser) {
  const ctx = await L.newContext(browser, { viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  await page.goto('/admin/login');
  await page.getByLabel('Email').fill('admin@dev.poke');
  await page.getByLabel('Password').fill('poke-dev-password');
  await page.locator('main form button[type="submit"]').click();
  await page.waitForURL(/\/admin$/);
  return { ctx, page };
}

async function main() {
  const browser = await L.chromium.launch();
  const results = {};

  // CR3: a draft typed for one customer, then another thread opened
  const { page } = await realAdmin(browser);
  await page.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'Support inbox' }).click();
  const rows = page.locator('button[data-thread-id]');
  await expect(rows.nth(1)).toBeVisible();
  const first = await rows.nth(0).getAttribute('data-thread-id');
  const second = await rows.nth(1).getAttribute('data-thread-id');
  await rows.nth(0).click();
  await page.getByLabel('Your message').fill('DRAFT typed for the first customer');
  await rows.nth(1).click();
  await expect(page.locator(`button[data-thread-id="${second}"]`)).toHaveAttribute('aria-current', 'true');
  results.draft = { fieldAfterSwitch: await page.getByLabel('Your message').inputValue() };
  await page.screenshot({ path: `${L.CAPTURES}/04-b1-real-admin-switch.png` });
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.locator('li[data-state]')).toHaveCount(0, { timeout: 10_000 });
  results.draft.storedIn = L.psql(`SELECT thread_id FROM chat_messages WHERE body = 'DRAFT typed for the first customer'`).split('\n');
  results.draft.wentToSecond = results.draft.storedIn.includes(second);
  results.draft.wentToFirst = results.draft.storedIn.includes(first);
  log(F, `CR3 draft: ${JSON.stringify({ ...results.draft, storedIn: undefined })}`);

  // CR2: socket drop with no conversation open
  await page.reload();
  await expect(rows.first()).toBeVisible();
  const pid = Number(fs.readFileSync(PIDFILE, 'utf8'));
  process.kill(pid, 'SIGTERM');
  await L.sleep(4000);
  results.staleNoThread = { staleShown: await page.getByText('This chat may be out of date').count(), rows: await rows.count() };
  await page.screenshot({ path: `${L.CAPTURES}/06-inbox-dropped-no-thread-open.png` });
  const newPid = startApi();
  await waitApi();
  log(F, `CR2 socket dropped with no thread open (API pid ${pid} stopped, ${newPid} started): ${JSON.stringify(results.staleNoThread)}`);
  await L.sleep(6000);

  // CR1: the first thread-list request fails
  const { page: p2 } = await realAdmin(browser);
  await p2.route(/\/api\/v1\/admin\/chat\/threads(\?|$)/, (route) => route.fulfill({ status: 500, contentType: 'application/problem+json', body: '{"title":"boom","status":500}' }));
  await p2.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'Support inbox' }).click();
  await L.sleep(4000);
  results.listFailed = {
    loadingShown: await p2.getByText('Loading the conversations…').count(),
    errorShown: await p2.getByRole('alert').count(),
  };
  results.listFailed.tryAgain = await p2.getByRole('button', { name: 'Try again' }).count();
  await p2.screenshot({ path: `${L.CAPTURES}/05-inbox-list-failed.png` });
  await p2.unrouteAll();
  await p2.getByRole('button', { name: 'Try again' }).click();
  await expect(p2.locator('button[data-thread-id]').first()).toBeVisible({ timeout: 5_000 });
  results.listFailed.afterRetry = { rows: await p2.locator('button[data-thread-id]').count(), errorLeft: await p2.getByRole('alert').count() };
  log(F, `CR1 first list request 500: ${JSON.stringify(results.listFailed)}`);

  fs.writeFileSync(`${L.LOGS}/s7-results.json`, JSON.stringify(results, null, 1));
  await browser.close();
}

main().catch((error) => {
  log(F, `FAILED ${error.stack}`);
  process.exit(1);
});
