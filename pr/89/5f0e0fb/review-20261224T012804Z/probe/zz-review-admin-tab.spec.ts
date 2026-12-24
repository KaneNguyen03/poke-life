import { appendFileSync } from 'node:fs';
import { loadavg } from 'node:os';
import { test } from './fixtures';

const OUT = process.env.REVIEW_ADMIN_OUT ?? '/dev/null';

test('review probe: time from the "Open admin view" click to the admin tab, five times', async ({
  page,
  context,
  shop,
}) => {
  test.setTimeout(180_000);
  await page.goto('/');
  await shop.startDemo();
  const button = page.getByRole('button', { name: 'Open admin view' });
  for (let i = 1; i <= 5; i += 1) {
    const started = Date.now();
    const opened = context.waitForEvent('page', { timeout: 60_000 });
    await button.click();
    const clicked = Date.now();
    const admin = await opened;
    const tab = Date.now();
    await admin.waitForURL('**/admin', { timeout: 60_000 });
    const loaded = Date.now();
    appendFileSync(
      OUT,
      `${process.env.REVIEW_ADMIN_LABEL ?? ''} try ${String(i)}: click returned ${String(clicked - started)} ms, tab event ${String(tab - started)} ms, /admin reached ${String(loaded - started)} ms; load ${loadavg()[0]?.toFixed(2) ?? ''}\n`,
    );
    await admin.close();
  }
});
