import { chromium, save, setLang } from './lib.mjs';

const BASE = process.env.BASE;
const TAG = process.env.TAG;
const NAMES = {
  short: 'Demo guest',
  n20: 'Nguyễn Thị Minh Khai',
  n40: 'Nguyễn Thị Minh Khai Phương Thảo Hoàng An',
  n100: 'Nguyễn Thị Minh Khai Phương Thảo Hoàng An Nguyễn Thị Minh Khai Phương Thảo Hoàng An Nguyễn Thị Minh K',
};
const WIDTHS = [320, 360, 390, 768, 1024, 1199, 1200, 1440];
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

const measure = () =>
  page.evaluate(() => {
    const banner = document.querySelector('header');
    const controls = [...banner.querySelectorAll('a, button, [data-testid="current-user"]')]
      .map((e) => e.getBoundingClientRect())
      .filter((r) => r.width > 1 && r.height > 1);
    const centres = controls.map((r) => Math.round((r.top + r.bottom) / 2)).sort((a, b) => a - b);
    const rows = [];
    for (const c of centres) if (!rows.length || c - rows.at(-1) > 12) rows.push(c);
    const u = document.querySelector('[data-testid="current-user"]');
    return {
      scrollWidth: document.documentElement.scrollWidth,
      inner: window.innerWidth,
      rows: rows.length,
      header: Math.round(banner.getBoundingClientRect().height),
      user: u ? { w: Math.round(u.getBoundingClientRect().width), cut: u.scrollWidth > u.clientWidth, overflow: getComputedStyle(u).textOverflow, ws: getComputedStyle(u).whiteSpace } : null,
    };
  });

async function sweep(key) {
  const out = {};
  for (const lang of ['en', 'vi']) {
    await setLang(page, lang);
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      for (const size of ['100%', '200%']) {
        await page.evaluate((s) => { document.documentElement.style.fontSize = s; }, size);
        await page.waitForTimeout(40);
        const m = await measure();
        out[`${key} ${lang} ${width} ${size}`] = { sideways: m.scrollWidth > m.inner, ...m };
      }
      await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
    }
  }
  await setLang(page, 'en');
  return out;
}

await page.goto('/');
await page.getByRole('banner').locator('a[href="/login"]').waitFor();
const result = { signedOut: await sweep('out') };
await page.setViewportSize({ width: 1280, height: 800 });
await page.getByRole('button', { name: 'Try the demo' }).click();
await page.getByTestId('current-user').waitFor();
for (const [key, name] of Object.entries(NAMES)) {
  current = key === 'short' ? null : name;
  await page.reload();
  await page.getByTestId('current-user').waitFor();
  result[key] = await sweep(key);
}
save(`10-longname-${TAG}`, result);
const all = Object.values(result).flatMap((r) => Object.entries(r));
const sideways = all.filter(([, v]) => v.sideways).map(([k, v]) => `${k} -> ${v.scrollWidth}`);
const notOneRow = all.filter(([k, v]) => /\b(1200|1440)\b/.test(k) && k.endsWith('100%') && v.rows !== 1).map(([k, v]) => `${k} rows ${v.rows}`);
const notCut = all.filter(([k, v]) => /n(20|40|100)/.test(k) && v.user && !v.user.cut && (/\b(320|360|390)\b/.test(k) || /\b(1200|1440)\b/.test(k))).map(([k, v]) => `${k} w${v.user.w}`);
console.log(JSON.stringify({ cells: all.length, sideways, notOneRow, notCut }, null, 0));
await browser.close();
