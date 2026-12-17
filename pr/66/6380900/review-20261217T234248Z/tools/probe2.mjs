import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, newContext, outDir, stepLogger, setView, startDemo, openAdminView, apiCall, capture, CLONE } from './lib.mjs';

const L = outDir(process.env.OUT ?? 'probe2');
const step = stepLogger(L);
const envFile = readFileSync(join(CLONE, '.env.example'), 'utf8');
const devPassword = /^DEV_ACCOUNT_PASSWORD=(.*)$/m.exec(envFile)?.[1]?.trim();
const browser = await launch();
const context = await newContext(browser, process.env.IP ?? '2001:db8:66:e::1');
const page = await context.newPage();
const section = async (name, fn) => {
  try {
    await fn();
  } catch (e) {
    step(`${name}-error`, { message: String(e?.stack ?? e).slice(0, 1500) });
    await capture(page, L, `${name}-error`).catch(() => {});
  }
};

await page.goto('/');
await setView(page, { width: 390, scheme: 'light', lang: 'en' });

await section('keyboard-signin', async () => {
  for (const [path, email] of [['/login', 'customer@dev.poke'], ['/admin/login', 'admin@dev.poke']]) {
    await page.goto(path);
    await page.locator('main form').waitFor();
    await page.locator('main input').first().focus();
    await page.keyboard.type(email);
    await page.keyboard.press('Tab');
    await page.keyboard.type(devPassword ?? '');
    await page.keyboard.press('Tab');
    const onSubmit = await page.evaluate(() => document.activeElement?.textContent?.trim());
    await page.keyboard.press('Enter');
    await page.waitForURL((u) => !u.pathname.endsWith('/login'), { timeout: 10000 });
    step(`keyboard-signin${path.replace(/\//g, '-')}`, { focusedBeforeEnter: onSubmit, landedOn: new URL(page.url()).pathname });
    await page.getByRole('banner').getByRole('button', { name: 'Sign out' }).click();
    await page.waitForTimeout(500);
  }
});

await section('hidden-tab-emulation', async () => {
  await page.goto('/');
  await startDemo(page);
  await page.getByRole('button', { name: 'Add to cart: Miso soup' }).click();
  await page.goto('/checkout');
  await page.getByTestId('checkout-form').waitFor();
  await page.getByRole('button', { name: 'Place order', exact: true }).click();
  await page.waitForURL('**/order-placed/*');
  const id = page.url().split('/').pop();
  const admin = await openAdminView(page, context);
  await page.bringToFront();
  await page.goto(`/orders/${id}`);
  await page.getByTestId('order').waitFor();
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const queue = [];
    window.__realRaf = window.requestAnimationFrame;
    window.requestAnimationFrame = (cb) => {
      queue.push(cb);
      return queue.length;
    };
    window.__wake = () => {
      window.requestAnimationFrame = window.__realRaf;
      for (const cb of queue.splice(0)) window.__realRaf(cb);
    };
  });
  await apiCall(admin.adminPage, 'POST', `/api/v1/admin/orders/${id}/transition`, admin.accessToken, { to: 'PREPARING' });
  await page.locator('li[data-arrived]').waitFor();
  await page.waitForTimeout(6000);
  const bg = () => page.locator('li[data-arrived]').evaluate((li) => getComputedStyle(li).backgroundColor);
  const whileHeld = await bg();
  await page.evaluate(() => window.__wake());
  const t0 = Date.now();
  const after = [];
  for (const ms of [100, 900, 1500, 2000, 3200]) {
    await page.waitForTimeout(Math.max(0, ms - (Date.now() - t0)));
    after.push({ ms, bg: await bg() });
  }
  step('hidden-tab-emulation', { note: 'requestAnimationFrame held for 6 s after the update, as a hidden tab does, then released', whileHeld6s: whileHeld, afterRelease: after });
});

await browser.close();
