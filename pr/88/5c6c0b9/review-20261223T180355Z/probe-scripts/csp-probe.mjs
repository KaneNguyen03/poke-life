import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';

const [clone, base, out] = process.argv.slice(2);
const { chromium } = createRequire(`${clone}/package.json`)('playwright-core');
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
await context.addInitScript(() => {
  window.__csp = [];
  document.addEventListener('securitypolicyviolation', (e) =>
    window.__csp.push(`${e.effectiveDirective} ${e.blockedURI}`),
  );
});
const consoleCsp = [];
const failedImages = [];
context.on('console', (m) => {
  if (/Content Security Policy|Refused to load/i.test(m.text())) consoleCsp.push(m.text().slice(0, 200));
});
context.on('requestfailed', (r) => {
  if (r.resourceType() === 'image') failedImages.push(`${r.url().slice(0, 120)} ${r.failure()?.errorText}`);
});
const rows = [];
async function look(page, name) {
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(800);
  const info = await page.evaluate(() => {
    const imgs = [...document.images];
    const masks = [...document.querySelectorAll('*')].filter((el) => {
      const m = getComputedStyle(el).maskImage || getComputedStyle(el).webkitMaskImage;
      return m && m !== 'none';
    });
    const cart = document.querySelector('a[href="/cart"]');
    const cartMask = cart
      ? [cart, ...cart.querySelectorAll('*')]
          .map((el) => getComputedStyle(el).maskImage || getComputedStyle(el).webkitMaskImage)
          .find((m) => m && m !== 'none')
      : undefined;
    return {
      images: imgs.length,
      loaded: imgs.filter((i) => i.complete && i.naturalWidth > 0).length,
      lazyNotLoaded: imgs.filter((i) => i.loading === 'lazy' && !(i.complete && i.naturalWidth > 0)).length,
      offOrigin: imgs.filter((i) => i.currentSrc && !i.currentSrc.startsWith(location.origin) && !i.currentSrc.startsWith('data:')).length,
      dataMasks: masks.filter((el) => /url\("?data:/.test(getComputedStyle(el).maskImage || getComputedStyle(el).webkitMaskImage)).length,
      cartMask: cartMask ? cartMask.slice(0, 30) : 'none',
      violations: window.__csp.slice(),
      title: document.title,
      h1: document.querySelector('h1')?.textContent?.trim().slice(0, 60) ?? '',
    };
  });
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: false });
  rows.push({ page: name, url: new URL(page.url()).pathname, ...info });
}
const page = await context.newPage();
await page.goto(`${base}/`);
await look(page, 'menu');
await page.goto(`${base}/build`);
await look(page, 'builder');
await page.goto(`${base}/orders`);
await look(page, 'orders-spa-fallback');
await page.goto(`${base}/`);
await page.getByRole('button', { name: 'Try the demo' }).first().click();
await page.getByRole('button', { name: 'Open admin view' }).waitFor({ timeout: 15000 });
await look(page, 'menu-demo-customer');
const opened = context.waitForEvent('page');
await page.getByRole('button', { name: 'Open admin view' }).click();
const admin = await opened;
await admin.waitForURL('**/admin', { timeout: 15000 });
await look(admin, 'admin');
for (const p of ['orders', 'catalog', 'stats', 'chat']) {
  await admin.goto(`${base}/admin/${p}`);
  await look(admin, `admin-${p}`);
}
await browser.close();
const total = rows.reduce((n, r) => n + r.violations.length, 0);
const report = { rows, consoleCsp, failedImages, totalViolations: total };
writeFileSync(`${out}/csp-report.json`, JSON.stringify(report, null, 2));
for (const r of rows)
  console.log(
    `${r.page} (${r.url}): images ${r.loaded}/${r.images} loaded (lazy not yet loaded ${r.lazyNotLoaded}, off-origin ${r.offOrigin}), data: masks ${r.dataMasks}, cart-link mask ${r.cartMask}, CSP violations ${r.violations.length}${r.violations.length ? ' ' + r.violations.join('; ') : ''} | h1 "${r.h1}"`,
  );
console.log(`console CSP messages: ${consoleCsp.length}; failed image requests: ${failedImages.length}; total violations: ${total}`);
