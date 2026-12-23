// B1 at the head: the builder's first GET /ingredients held <hold> ms, "Show suggestions" pressed <press> ms
// after the builder link is clicked. Usage: node b1.mjs <label> <hold>:<press> ...
import { writeFileSync } from 'node:fs';
import { chromium, newShop, record } from './lib.mjs';
const [label, ...cases] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch();
const out = {};
try {
  for (const c of cases) {
    const [hold, press] = c.split(':').map(Number);
    const { context, page } = await newShop(browser);
    const catalog = await (await page.request.get('/api/v1/ingredients')).json();
    let reads = 0;
    const t0 = Date.now();
    const log = [];
    await page.route((u) => u.pathname === '/api/v1/ingredients', async (route) => {
      reads += 1;
      const n = reads;
      log.push(`${Date.now() - t0} ms GET ingredients #${n}`);
      if (n === 1) await sleep(hold);
      await route.fulfill({ json: catalog }).catch(() => undefined);
      log.push(`${Date.now() - t0} ms ingredients #${n} answered`);
    });
    page.on('response', (r) => { if (new URL(r.url()).pathname === '/api/v1/ai/bowl-suggestions') log.push(`${Date.now() - t0} ms suggestions ${r.status()}`); });
    await page.getByRole('banner').getByRole('link', { name: 'Build a bowl' }).click();
    const panel = page.getByTestId('ai-suggest');
    await panel.locator('[data-action="toggle-suggest"]').click();
    const said = await record(panel);
    await sleep(Math.max(0, press - (Date.now() - t0)));
    const pressedAt = Date.now() - t0;
    const builderLoadingAtPress = await page.getByText('Loading the ingredients…').count();
    await panel.getByRole('button', { name: 'Show suggestions' }).click();
    await page.waitForFunction(() => /Suggestions|No bowl|wrong/.test(document.querySelector('[data-testid="ai-suggest"] [role="status"]')?.textContent ?? ''), null, { timeout: 30_000 });
    const shownAt = Date.now() - t0;
    await sleep(Math.max(0, hold + 3000 - (Date.now() - t0)));
    const cards = await panel.getByTestId('suggestion').evaluateAll((cs) => cs.map((c) => ({ name: c.querySelector('h3')?.textContent, rows: c.querySelectorAll('li[data-slug]').length })));
    out[c] = {
      pressedAt, builderLoadingAtPress, shownAt,
      status: await panel.getByRole('status').innerText(),
      said: await said(),
      cards,
      builderRows: await page.locator('[data-category] li[data-slug]').count(),
      builderLoadingAtEnd: await page.getByText('Loading the ingredients…').count(),
      reads, log,
    };
    console.log(c, JSON.stringify(out[c]));
    await context.close();
  }
} finally {
  await browser.close();
}
writeFileSync(`<scratch>/live/20-b1-${label}.json`, JSON.stringify(out, null, 1));
