const fs = require('node:fs');
const L = require('./lib.cjs');
const { expect, log } = L;
const F = 's10-launcher.txt';
const SAUCE_BOWL = ['rice', 'salmon', 'edamame', 'shoyu'];

const SWEEP = async (page) =>
  page.evaluate(async () => {
    const launcher = [...document.querySelectorAll('aside button')].find((b) => b.textContent?.startsWith('Chat with us') || b.textContent?.startsWith('Trò chuyện'));
    if (!launcher) return { error: 'no launcher' };
    const sel = 'a[href], button, input, textarea, select, summary, [role="button"], [tabindex]:not([tabindex="-1"])';
    const controls = [...document.querySelectorAll(sel)].filter((el) => !launcher.contains(el) && !el.closest('dialog') && !el.closest('.sr-only') && el.getClientRects().length > 0);
    const name = (el) => `${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') || el.textContent || el.getAttribute('name') || '').trim().replace(/\s+/g, ' ').slice(0, 40)}"`;
    const overlap = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
    const max = document.documentElement.scrollHeight - innerHeight;
    const steps = [];
    for (let y = 0; y <= max; y += Math.max(40, Math.floor(innerHeight / 6))) steps.push(y);
    if (steps.at(-1) !== max) steps.push(max);
    const seenClear = new Map();
    const coveredAt = new Map();
    const inView = [];
    let headerHits = 0;
    const bar = document.querySelector('[data-testid="bowl-summary"]');
    let barHits = 0;
    for (const y of steps) {
      window.scrollTo(0, y);
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const lr = launcher.getBoundingClientRect();
      inView.push(lr.top >= 0 && lr.bottom <= innerHeight);
      const header = document.querySelector('header');
      if (header && overlap(lr, header.getBoundingClientRect()) > 0) headerHits += 1;
      if (bar && overlap(lr, bar.getBoundingClientRect()) > 0) barHits += 1;
      for (const el of controls) {
        const r = el.getBoundingClientRect();
        const visible = r.top >= 0 && r.bottom <= innerHeight && r.width > 0;
        if (!visible) continue;
        if (overlap(lr, r) > 0) coveredAt.set(el, [...(coveredAt.get(el) || []), y]);
        else seenClear.set(el, true);
      }
    }
    window.scrollTo(0, 0);
    const covered = [...coveredAt.keys()].map((el) => ({ el: name(el), at: coveredAt.get(el), clearElsewhere: !!seenClear.get(el) }));
    return { docHeight: document.documentElement.scrollHeight, viewport: innerHeight, steps: steps.length, inViewAll: inView.every(Boolean), inViewCount: inView.filter(Boolean).length, headerHits, barHits, covered };
  });

async function tabsTo(page) {
  await page.evaluate(() => { window.scrollTo(0, 0); document.activeElement?.blur(); });
  await page.keyboard.press('Tab');
  for (let n = 1; n < 120; n += 1) {
    const hit = await page.evaluate(() => !!document.activeElement?.closest('aside') && document.activeElement.tagName === 'BUTTON');
    if (hit) return n;
    await page.keyboard.press('Tab');
  }
  return null;
}

async function main() {
  const browser = await L.chromium.launch();
  const results = [];
  for (const scheme of ['light', 'dark']) {
    const ctx = await L.newContext(browser, { viewport: { width: 390, height: 844 }, colorScheme: scheme });
    const page = await ctx.newPage();
    await L.startDemo(page);
    const header = page.getByRole('banner');
    await header.getByRole('link', { name: 'Build a bowl' }).click();
    for (const slug of SAUCE_BOWL) await page.locator(`li[data-slug="${slug}"]`).locator('[data-action="add"]').click();
    await page.getByRole('button', { name: 'Add to cart', exact: true }).click();
    await page.waitForURL('**/cart');
    for (const [w, h] of [[390, 844], [1440, 900]]) {
      for (const pct of [100, 200]) {
        if (scheme === 'dark' && pct === 200) continue;
        await page.setViewportSize({ width: w, height: h });
        for (const path of ['/', '/build', '/cart']) {
          await page.goto(path);
          await expect(page.getByRole('complementary', { name: 'Support chat' })).toBeAttached();
          if (path === '/build') for (const slug of ['rice', 'salmon']) { const add = page.locator(`li[data-slug="${slug}"]`).locator('[data-action="add"]'); if (await add.count()) await add.click(); }
          await page.evaluate((p) => { document.documentElement.style.fontSize = `${p}%`; }, pct);
          await L.sleep(400);
          const sweep = await SWEEP(page);
          const tabs = pct === 100 ? await tabsTo(page) : null;
          const landmark = await page.getByRole('complementary', { name: 'Support chat' }).getByRole('button', { name: /^Chat with us/ }).count();
          const row = { scheme, w, pct, path, landmark, tabs, ...sweep };
          results.push(row);
          log(F, JSON.stringify({ ...row, covered: row.covered.map((c) => `${c.el}${c.clearElsewhere ? '' : ' NEVER-CLEAR'}@${c.at.length}`) }));
          if (pct === 100 || (w === 390 && pct === 200)) {
            await page.evaluate(() => window.scrollTo(0, 0));
            await L.sleep(200);
            await page.screenshot({ path: `${L.CAPTURES}/launcher-${path === '/' ? 'menu' : path.slice(1)}-${w}-${scheme}${pct === 200 ? '-200' : ''}.png` });
          }
        }
      }
    }
    await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
    await ctx.close();
  }

  const ctx = await L.newContext(browser, { viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await L.startDemo(page);
  const { adminPage } = await L.openAdminView(ctx, page);
  await page.getByRole('button', { name: /^Chat with us/ }).click();
  const drawer = page.getByRole('dialog', { name: 'Support chat' });
  await drawer.getByLabel('Your message').fill('Where is the reply sign?');
  await drawer.getByRole('button', { name: 'Send' }).click();
  await page.keyboard.press('Escape');
  await page.getByRole('banner').getByRole('link', { name: 'Build a bowl' }).click();
  await page.evaluate(() => window.scrollTo(0, 900));
  await adminPage.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'Support inbox' }).click();
  await adminPage.getByRole('button', { name: /^Demo guest/ }).click();
  await adminPage.getByLabel('Your message').fill('Here is the answer.');
  await adminPage.getByRole('button', { name: 'Send' }).click();
  const pill = page.getByRole('complementary', { name: 'Support chat' }).getByText('New reply');
  await expect(pill).toBeVisible({ timeout: 5_000 });
  const newReply = { inViewport: await pill.evaluate((el) => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), scrollY: await page.evaluate(() => scrollY) };
  await page.screenshot({ path: `${L.CAPTURES}/launcher-new-reply-build-390-scrolled.png` });
  log(F, `New reply while scrolled 900 px down the builder at 390: ${JSON.stringify(newReply)}`);
  fs.writeFileSync(`${L.LOGS}/s10-results.json`, JSON.stringify({ results, newReply }, null, 1));
  await browser.close();
}

main().catch((error) => {
  log(F, `FAILED ${error.stack}`);
  process.exit(1);
});
