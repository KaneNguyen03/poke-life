const fs = require('node:fs');
const L = require('./lib.cjs');
const { expect, log } = L;
const F = 's3a-double.txt';

const WATCH = `
  window.__double = {};
  const count = (marker) => {
    const list = document.querySelector('ol[aria-label="Messages"]');
    return list ? [...list.querySelectorAll(':scope > li')].filter((li) => li.textContent.includes(marker)).length : 0;
  };
  const tick = () => {
    for (const marker of window.__markers || []) {
      const rec = (window.__double[marker] ||= { framesWithTwo: 0, frames: 0, firstTwo: null, lastTwo: null });
      const n = count(marker);
      if (n > 0) rec.frames += 1;
      if (n >= 2) {
        rec.framesWithTwo += 1;
        rec.firstTwo ??= performance.now();
        rec.lastTwo = performance.now();
      }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  new MutationObserver(() => {
    for (const marker of window.__markers || []) {
      const rec = (window.__double[marker] ||= { framesWithTwo: 0, frames: 0, firstTwo: null, lastTwo: null });
      const n = count(marker);
      if (n >= 2) rec.domTwoAt ??= performance.now();
      if (n === 1 && rec.domTwoAt && !rec.domOneAt) rec.domOneAt = performance.now();
    }
  }).observe(document, { subtree: true, childList: true, characterData: true, attributes: true });
`;

async function main() {
  const browser = await L.chromium.launch();
  const ctx = await L.newContext(browser, { viewport: { width: 640, height: 800 } });
  await ctx.addInitScript(WATCH);
  const page = await ctx.newPage();
  await L.startDemo(page);
  const { adminPage } = await L.openAdminView(ctx, page);
  await adminPage.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'Support inbox' }).click();
  await page.getByRole('button', { name: 'Chat with us' }).click();
  const drawer = page.getByRole('dialog', { name: 'Support chat' });
  const markers = Array.from({ length: 10 }, (_, n) => `DOUBLE-${n}`);
  await page.evaluate((m) => { window.__markers = m; }, markers);
  for (const marker of markers) {
    await drawer.getByLabel('Your message').fill(marker);
    await drawer.getByRole('button', { name: 'Send' }).click();
    await expect(drawer.locator('li[data-state]')).toHaveCount(0, { timeout: 10_000 });
    await L.sleep(2200);
  }
  const customer = await page.evaluate((m) => m.map((k) => {
    const r = window.__double[k] || {};
    return { k, domTwoMs: r.domTwoAt && r.domOneAt ? +(r.domOneAt - r.domTwoAt).toFixed(1) : null, rafFramesWithTwo: r.framesWithTwo };
  }), markers);
  log(F, `customer drawer, 10 sends: ${JSON.stringify(customer)}`);

  await adminPage.getByRole('button', { name: /^Demo guest/ }).click();
  const adminMarkers = Array.from({ length: 5 }, (_, n) => `ADOUBLE-${n}`);
  await adminPage.evaluate((m) => { window.__markers = m; }, adminMarkers);
  for (const marker of adminMarkers) {
    await adminPage.getByLabel('Your message').fill(marker);
    await adminPage.getByRole('button', { name: 'Send' }).click();
    await expect(adminPage.locator('li[data-state]')).toHaveCount(0, { timeout: 10_000 });
    await L.sleep(2200);
  }
  const admin = await adminPage.evaluate((m) => m.map((k) => {
    const r = window.__double[k] || {};
    return { k, domTwoMs: r.domTwoAt && r.domOneAt ? +(r.domOneAt - r.domTwoAt).toFixed(1) : null, rafFramesWithTwo: r.framesWithTwo };
  }), adminMarkers);
  log(F, `admin inbox, 5 sends: ${JSON.stringify(admin)}`);
  fs.writeFileSync(`${L.LOGS}/s3a-results.json`, JSON.stringify({ customer, admin }, null, 1));
  await browser.close();
}

main().catch((error) => {
  log(F, `FAILED ${error.stack}`);
  process.exit(1);
});
