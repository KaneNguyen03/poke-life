import { launch, newContext, outDir, stepLogger, setView, startDemo, openAdminView, apiCall } from './lib.mjs';

const L = outDir('isolate');
const step = stepLogger(L);
const browser = await launch();
const context = await newContext(browser, process.env.IP ?? '2001:db8:66:a1::1', { reducedMotion: 'reduce' });
const page = await context.newPage();
try {
  await page.goto('/');
  await setView(page, { width: 390, scheme: 'light', lang: 'en' });
  await startDemo(page);
  await page.getByRole('button', { name: 'Add to cart: Miso soup' }).click();
  await page.goto('/checkout');
  await page.getByTestId('checkout-form').waitFor();
  await page.getByRole('button', { name: 'Place order', exact: true }).click();
  await page.waitForURL('**/order-placed/*');
  const id = page.url().split('/').pop();
  const admin = await openAdminView(page, context);
  await page.bringToFront();
  await page.goto(`/orders/${id}`);
  await page.getByTestId('order').waitFor();
  await page.waitForTimeout(1500);
  await apiCall(admin.adminPage, 'POST', `/api/v1/admin/orders/${id}/transition`, admin.accessToken, { to: 'PREPARING' });
  const row = page.locator('li[data-arrived]');
  await row.waitFor();
  await page.waitForTimeout(500);
  const box = await row.boundingBox();
  const png = await page.screenshot({ clip: { x: box.x + box.width - 12, y: box.y + 4, width: 4, height: 4 } });
  const pixel = await page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    const d = g.getImageData(1, 1, 1, 1).data;
    return `rgb(${d[0]}, ${d[1]}, ${d[2]})`;
  }, png.toString('base64'));
  step(`painted-${process.env.LABEL ?? 'head'}`, {
    label: process.env.LABEL ?? 'head',
    rowClassHasIsolate: (await row.getAttribute('class')).split(' ').includes('isolate'),
    layerComputed: await row.evaluate((li) => `${getComputedStyle(li, '::before').backgroundColor}@${getComputedStyle(li, '::before').opacity} z=${getComputedStyle(li, '::before').zIndex}`),
    paintedPixelInsideRow: pixel,
  });
  await page.screenshot({ path: `${L}/row-${process.env.LABEL ?? 'head'}.png`, clip: { x: 0, y: Math.max(0, box.y - 120), width: 390, height: box.height + 200 } });
} catch (e) {
  step('error', { message: String(e?.stack ?? e).slice(0, 1500) });
} finally {
  await browser.close();
}
