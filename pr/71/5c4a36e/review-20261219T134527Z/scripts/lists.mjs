import { adminSignIn, browser, CAPTURES, log, newPage, save, WEB } from './lib.mjs';

const [target] = process.argv.slice(2);
for (const width of [1440, 390]) {
  const { page } = await newPage(width, width === 390 ? 844 : 900);
  await adminSignIn(page);
  const gets = [];
  page.on('request', (r) => {
    const url = new URL(r.url());
    if (r.method() === 'GET' && url.pathname.startsWith('/api/v1/admin/')) gets.push(`${url.pathname.replace('/api/v1', '')}${url.search}`);
  });
  const start = Date.now();
  await page.goto(`${WEB}/admin/catalog`);
  await page.locator('tr[data-ingredient]').first().waitFor({ timeout: 30000 });
  const ms = Date.now() - start;
  const counts = await page.evaluate(() => ({
    rows: document.querySelectorAll('tr[data-ingredient]').length,
    items: document.querySelectorAll('li[data-product]').length,
    lastRow: document.querySelector('tr[data-ingredient]:last-of-type')?.getAttribute('data-ingredient'),
    lastItem: [...document.querySelectorAll('li[data-product]')].at(-1)?.getAttribute('data-product'),
    height: document.documentElement.scrollHeight,
    sideways: document.documentElement.scrollWidth - window.innerWidth,
    nodes: document.getElementsByTagName('*').length,
  }));
  log(`## ${target} each, ${width} px: shown after ${ms} ms`, counts);
  log('GET requests:', gets);
  await page.screenshot({ path: `${CAPTURES}/n-lists-${target}-${width}.png` });
  await page.context().close();
}
save(`<scratch>/out/lists-${target}.txt`);
await browser.close();
