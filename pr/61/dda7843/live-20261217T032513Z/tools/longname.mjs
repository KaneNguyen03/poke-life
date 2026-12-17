import { createRequire } from 'node:module';

const require = createRequire(`${process.env.REPO}/package.json`);
const { chromium } = require('playwright');

const base = process.env.WEB;
const sized = (length) => 'Nguyễn Thị Minh Khai '.repeat(6).slice(0, length).replace(/ $/, 'X');
const NAMES = { n20: sized(20), n40: sized(40), n100: sized(100) };
const WIDTHS = [320, 360, 390, 768, 1024, 1199, 1200, 1440];
const SIZES = ['100%', '200%'];
const LANGS = ['en', 'vi'];
const PAGE = process.env.PAGE ?? '/';

let current = NAMES.n20;
const rewrite = async (route) => {
  const response = await route.fetch();
  const json = await response.json();
  if (json?.user?.name) json.user.name = current;
  await route.fulfill({ response, json });
};

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await context.newPage();
await page.route('**/api/v1/demo/sandboxes', rewrite);
await page.route('**/api/v1/auth/refresh', rewrite);
await page.goto(base + '/');
await page.getByRole('button', { name: 'Try the demo' }).click();
await page.getByTestId('current-user').waitFor();

const rows = [];
for (const [key, name] of Object.entries(NAMES)) {
  current = name;
  await page.goto(base + PAGE);
  await page.waitForFunction((n) => document.querySelector('[data-testid="current-user"]')?.textContent.includes(n), name);
  for (const lang of LANGS) {
    if ((await page.locator('html').getAttribute('lang')) !== lang)
      await page.getByRole('banner').getByRole('button', { name: lang, exact: true }).click();
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      for (const size of SIZES) {
        await page.evaluate((s) => { document.documentElement.style.fontSize = s; }, size);
        const m = await page.evaluate(() => {
          const user = document.querySelector('[data-testid="current-user"]');
          return {
            scrollWidth: document.documentElement.scrollWidth,
            innerWidth: window.innerWidth,
            nameRight: Math.round(user.getBoundingClientRect().right),
            cut: user.scrollWidth > user.clientWidth,
          };
        });
        rows.push({ name: key, chars: name.length, lang, width, size, ...m, sideways: m.scrollWidth > m.innerWidth });
        if (process.env.SHOT && key === 'n100' && lang === 'en' && width === 390 && size === '100%') {
          await page.setViewportSize({ width: 390, height: 844 });
          await page.evaluate(() => window.scrollTo(0, 0));
          await page.screenshot({ path: process.env.SHOT });
        }
      }
      await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
    }
  }
}
await browser.close();
for (const row of rows) console.log(JSON.stringify(row));
