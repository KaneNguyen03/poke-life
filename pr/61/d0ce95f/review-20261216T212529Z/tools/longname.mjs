import { CAPS, chromium, save, setLang } from './lib.mjs';

const BASE = process.env.BASE;
const TAG = process.env.TAG;
const NAMES = {
  n20: 'Nguyễn Thị Minh Khai',
  n40: 'Nguyễn Thị Minh Khai Phương Thảo Hoàng An',
  n100: 'Nguyễn Thị Minh Khai Phương Thảo Hoàng An Nguyễn Thị Minh Khai Phương Thảo Hoàng An Nguyễn Thị Minh K',
};
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, baseURL: BASE, reducedMotion: 'reduce' });
const page = await context.newPage();
let current = null;
await page.route('**/api/v1/**', async (route) => {
  const response = await route.fetch();
  const type = response.headers()['content-type'] ?? '';
  if (!type.includes('json') || current === null) return route.fulfill({ response });
  const body = (await response.text()).replaceAll('"name":"Demo guest"', `"name":"${current}"`);
  return route.fulfill({ response, body });
});
await page.goto('/');
await page.getByRole('button', { name: 'Try the demo' }).click();
await page.getByTestId('current-user').waitFor();
const out = {};
for (const [key, name] of Object.entries(NAMES)) {
  current = name;
  await page.reload();
  await page.getByTestId('current-user').waitFor();
  for (const lang of ['en', 'vi']) {
    await setLang(page, lang);
    for (const width of [320, 360, 390, 768, 1024, 1199, 1200, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      for (const size of ['100%', '200%']) {
        await page.evaluate((s) => { document.documentElement.style.fontSize = s; }, size);
        await page.waitForTimeout(50);
        const m = await page.evaluate(() => {
          const u = document.querySelector('[data-testid="current-user"]');
          return { scrollWidth: document.documentElement.scrollWidth, inner: window.innerWidth, userW: Math.round(u.getBoundingClientRect().width), userRight: Math.round(u.getBoundingClientRect().right) };
        });
        out[`${key} ${lang} ${width} ${size}`] = { sideways: m.scrollWidth > m.inner, ...m };
      }
      await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
    }
  }
  await setLang(page, 'en');
  await page.setViewportSize({ width: 390, height: 800 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${CAPS}/${TAG}-longname-${key}-390-en.png` });
}
save(`30-longname-${TAG}`, out);
const failing = Object.entries(out).filter(([, v]) => v.sideways).map(([k, v]) => `${k} -> ${v.scrollWidth}`);
console.log(JSON.stringify(failing, null, 0));
await browser.close();
