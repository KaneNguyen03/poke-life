import { launch, newContext, outDir, stepLogger, setView, startDemo, capture } from './lib.mjs';

const MODE = process.env.MODE ?? 'head';
const L = outDir(`s3-${MODE}`);
const C = outDir('captures');
const step = stepLogger(L);
const browser = await launch();
const context = await newContext(browser, process.env.IP ?? `2001:db8:66:5${MODE === 'main' ? 0 : 1}::1`);
const page = await context.newPage();
try {
  await page.goto('/');
  await setView(page, { width: 390, scheme: 'light', lang: 'en' });
  await startDemo(page);
  await page.getByRole('button', { name: 'Add to cart: Miso soup' }).click();
  await page.goto('/checkout');
  await page.getByTestId('checkout-form').waitFor();
  const before = await page.evaluate(() => {
    const phone = document.querySelector('input[name=phone]');
    return (phone.getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent?.trim());
  });
  await page.getByLabel('Phone').fill('12');
  await page.getByLabel('Delivery address').fill('x'.repeat(301));
  await page.getByLabel('Note for the restaurant (optional)').fill('n'.repeat(501));
  await page.getByRole('button', { name: 'Place order', exact: true }).click();
  await page.waitForTimeout(600);
  const read = () =>
    page.evaluate(() => {
      const out = { focused: document.activeElement?.getAttribute('name') ?? document.activeElement?.tagName, fields: [] };
      for (const el of document.querySelectorAll('[data-testid=checkout-form] input:not([type=radio]), [data-testid=checkout-form] textarea')) {
        const ids = (el.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean);
        out.fields.push({
          name: el.name,
          ariaInvalid: el.getAttribute('aria-invalid'),
          border: `${getComputedStyle(el).borderTopWidth} ${getComputedStyle(el).borderTopColor}`,
          describedBy: ids.map((id) => {
            const m = document.getElementById(id);
            if (!m) return { id, missing: true };
            const cs = getComputedStyle(m);
            const icon = getComputedStyle(m, '::before');
            return { kind: id.endsWith('-error') ? 'error' : id.endsWith('-hint') ? 'hint' : id, text: m.textContent.trim().slice(0, 50), color: cs.color, size: cs.fontSize, icon: icon.content !== 'none' && icon.maskImage !== 'none' ? `${icon.width}x${icon.height} ${icon.backgroundColor}` : 'none' };
          }),
        });
      }
      return out;
    });
  const light = await read();
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.waitForTimeout(300);
  const dark = await read();
  await page.emulateMedia({ colorScheme: 'light' });
  step('s3', { phoneDescribedByBeforeSubmit: before, light, dark });
  for (const view of [{ width: 390, scheme: 'light', lang: 'en' }, { width: 390, scheme: 'dark', lang: 'vi' }, { width: 1440, scheme: 'light', lang: 'en' }]) {
    await setView(page, view);
    await capture(page, C, `${MODE}-checkout-errors-${view.width}-${view.scheme}-${view.lang}`);
  }
} catch (e) {
  step('error', { message: String(e?.stack ?? e).slice(0, 1500) });
  await capture(page, L, 'error').catch(() => {});
} finally {
  await browser.close();
}
