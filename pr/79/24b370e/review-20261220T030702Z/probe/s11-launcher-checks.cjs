const fs = require('node:fs');
const L = require('./lib.cjs');
const { expect, log } = L;
const F = 's11-launcher-checks.txt';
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


async function main() {
  const browser = await L.chromium.launch();
  const results = {};
  const ctx = await L.newContext(browser, { viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await L.startDemo(page);
  const launcher = page.getByRole('complementary', { name: 'Support chat' }).getByRole('button', { name: /^Chat with us/ });
  results.tabs = {};
  const all = !process.env.ONLY_NEW_REPLY;
  for (const [w, h] of all ? [[390, 844], [1440, 900]] : []) {
    await page.setViewportSize({ width: w, height: h });
    for (const p of ['/', '/build', '/cart']) {
      await page.goto(p);
      await expect(launcher).toBeVisible();
      await L.sleep(300);
      let n = 0;
      for (n = 1; n < 80; n += 1) {
        await page.keyboard.press('Tab');
        if (await launcher.evaluate((b) => b === document.activeElement)) break;
      }
      const before = [];
      results.tabs[`${w} ${p}`] = n;
    }
  }
  log(F, `Tab stops to the launcher from a fresh load: ${JSON.stringify(results.tabs)}`);

  await page.setViewportSize({ width: 390, height: 844 });
  results.large = {};
  for (const p of all ? ['/', '/build', '/cart'] : []) {
    await page.goto(p);
    await expect(launcher).toBeVisible();
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    await L.sleep(400);
    const at0 = await page.evaluate(() => {
      const b = document.querySelector('aside button').getBoundingClientRect();
      const h = document.querySelector('header').getBoundingClientRect();
      return { launcherTop: Math.round(b.top), launcherBottom: Math.round(b.bottom), headerBottom: Math.round(h.bottom), viewport: innerHeight };
    });
    await page.evaluate(() => window.scrollTo(0, 200));
    await L.sleep(300);
    const at200 = await page.evaluate(() => { const b = document.querySelector('aside button').getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom) }; });
    results.large[p] = { at0, after200pxScroll: at200 };
    if (p === '/') await page.screenshot({ path: `${L.CAPTURES}/launcher-menu-390-200-scroll0.png` });
    await page.evaluate(() => { document.documentElement.style.fontSize = ''; window.scrollTo(0, 0); });
  }
  log(F, `390 x 844 at 200 % text: ${JSON.stringify(results.large)}`);

  await page.setViewportSize({ width: 720, height: 450 });
  results.zoom = {};
  for (const p of all ? ['/', '/build', '/cart'] : []) {
    await page.goto(p);
    await expect(launcher).toBeAttached();
    await L.sleep(400);
    const sw = await SWEEP(page);
    results.zoom[p] = { ...sw, covered: sw.covered.map((c) => `${c.el}${c.clearElsewhere ? '' : ' NEVER-CLEAR'}`) };
    await page.screenshot({ path: `${L.CAPTURES}/launcher-${p === '/' ? 'menu' : p.slice(1)}-1440-zoom200.png` });
  }
  log(F, `1440 x 900 at 200 % browser zoom (720 x 450 CSS px): ${JSON.stringify(results.zoom)}`);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const { adminPage } = await L.openAdminView(ctx, page);
  await page.bringToFront();
  await launcher.click();
  const drawer = page.getByRole('dialog', { name: 'Support chat' });
  await drawer.getByLabel('Your message').fill('Where is the reply sign?');
  await drawer.getByRole('button', { name: 'Send' }).click();
  await page.keyboard.press('Escape');
  await page.goto('/build');
  await expect(page.getByTestId('bowl-summary')).toBeAttached();
  await page.mouse.wheel(0, 1500);
  await L.sleep(800);
  await adminPage.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'Support inbox' }).click();
  await adminPage.getByRole('button', { name: /^Demo guest/ }).click();
  await adminPage.getByLabel('Your message').fill('Here is the answer.');
  await adminPage.getByRole('button', { name: 'Send' }).click();
  const pill = page.getByRole('complementary', { name: 'Support chat' }).getByText('New reply');
  await expect(pill).toBeVisible({ timeout: 5_000 });
  results.newReply = await page.evaluate(() => {
    const pill = [...document.querySelectorAll('aside span')].find((s) => s.textContent === 'New reply');
    const r = pill.getBoundingClientRect();
    const bar = document.querySelector('[data-testid="bowl-summary"]').getBoundingClientRect();
    return { scrollY: Math.round(scrollY), pillTop: Math.round(r.top), inViewport: r.top >= 0 && r.bottom <= innerHeight, barTop: Math.round(bar.top) };
  });
  await page.screenshot({ path: `${L.CAPTURES}/launcher-new-reply-build-390-scrolled.png` });
  log(F, `New reply on the phone builder, scrolled: ${JSON.stringify(results.newReply)}`);
  fs.writeFileSync(`${L.LOGS}/s11-results.json`, JSON.stringify(results, null, 1));
  await browser.close();
}

main().catch((error) => {
  log(F, `FAILED ${error.stack}`);
  process.exit(1);
});
