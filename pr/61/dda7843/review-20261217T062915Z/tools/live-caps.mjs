import { capture, chromium, setState, step } from './lib.mjs';

const BASE = process.env.BASE;
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, baseURL: BASE, reducedMotion: 'reduce' });
const page = await context.newPage();
const measureMax = (sel) =>
  page.locator(sel).first().evaluate((e) => ({ maxWidth: getComputedStyle(e).maxWidth, width: Math.round(e.getBoundingClientRect().width) }));

await page.goto('/');
await page.getByTestId('product-card').first().waitFor();
await step('05-menu-S3-and-captures', async () => {
  await setState(page, { width: 1440, scheme: 'light', lang: 'en' });
  const heroBody = await measureMax('main section p.text-muted');
  const panel = await measureMax('main section div.bg-surface-muted');
  await setState(page, { width: 390, scheme: 'light', lang: 'vi' });
  await capture(page, 'menu-390-light-vi');
  await setState(page, { width: 1440, scheme: 'dark', lang: 'en' });
  await capture(page, 'menu-1440-dark-en');
  await setState(page, { width: 390, scheme: 'light', lang: 'en' });
  await page.goto('/cart');
  await page.getByRole('link', { name: 'Build a bowl' }).last().waitFor();
  await setState(page, { width: 1440, scheme: 'light', lang: 'en' });
  const emptyPanel = await measureMax('main section div.bg-surface-muted');
  return { heroBody, panel, emptyPanel };
});
await browser.close();
