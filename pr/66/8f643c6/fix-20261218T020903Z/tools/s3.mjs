import { launch, newContext, outDir, stepLogger, setView, startDemo, capture } from './lib.mjs';

const L = outDir(process.env.OUT ?? 's3');
const step = stepLogger(L);
const browser = await launch();
const context = await newContext(browser, process.env.IP ?? '2001:db8:66:60::1');
const page = await context.newPage();
await page.goto('/');
await setView(page, { width: 390, scheme: 'light', lang: 'en' });
await startDemo(page);
await page.getByRole('button', { name: 'Add to cart: Miso soup' }).click();
await page.goto('/checkout');
await page.getByTestId('checkout-form').waitFor();
await page.getByLabel('Phone').fill('123');
await page.getByLabel('Delivery address').fill(' ');
await page.getByRole('button', { name: 'Place order', exact: true }).click();
await page.locator('input[name="phone"][aria-invalid="true"]').waitFor();
const fields = await page.evaluate(() =>
  ['phone', 'address', 'contactName'].map((name) => {
    const input = document.querySelector(`[name="${name}"]`);
    const described = (input.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean);
    return {
      name,
      ariaInvalid: input.getAttribute('aria-invalid'),
      border: `${getComputedStyle(input).borderTopWidth} ${getComputedStyle(input).borderTopColor}`,
      describedBy: described.map((id) => {
        const el = document.getElementById(id);
        const style = getComputedStyle(el);
        const icon = getComputedStyle(el, '::before');
        return { text: el.textContent, color: style.color, fontSize: style.fontSize, icon: icon.content === 'none' ? 'none' : icon.maskImage.slice(0, 30) };
      }),
    };
  }),
);
await capture(page, L, 'checkout-errors-390-light-en');
step('checkout-errors', { fields });
await browser.close();
