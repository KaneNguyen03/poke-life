import {
  active,
  adminCatalog,
  adminSignIn,
  API,
  apiToken,
  browser,
  CAPTURES,
  dialog,
  log,
  newPage,
  openCatalog,
  recordWrites,
  save,
  WEB,
} from './lib.mjs';

const token = await apiToken();
const writes = [];
const one = await newPage(1440, 900);
const page = one.page;
recordWrites(page, writes);
await adminSignIn(page);
await openCatalog(page);
const row = (p, kind, slug) => p.locator(kind === 'i' ? `tr[data-ingredient="${slug}"]` : `li[data-product="${slug}"]`);
const values = (d) => d.locator('input:not([type=checkbox]),select').evaluateAll((els) => els.map((e) => `${e.name}=${e.value}`));
const state = async (p) => {
  const d = p.locator('dialog[open]');
  if (!(await d.count())) return { open: false, focus: await active(p) };
  return {
    open: true,
    focus: await active(p),
    invalid: await d.locator('[aria-invalid="true"]').evaluateAll((els) => els.map((e) => e.name)),
    alerts: await d.locator('[role="alert"]').allInnerTexts(),
    fieldErrors: await d.locator('p.text-danger').allInnerTexts(),
  };
};
const stored = async (kind, slug) => (await adminCatalog(token))[kind === 'i' ? 'ingredients' : 'products'].find((x) => x.slug === slug);

let d;
log('a cleared price on an edit:');
await row(page, 'i', 'seaweed-salad').getByRole('button', { name: 'Edit', exact: true }).click();
d = dialog(page);
await d.getByLabel('Price in đồng').fill('');
const before9 = writes.length;
await d.getByRole('button', { name: 'Save' }).click();
await page.waitForTimeout(1200);
log('  sent:', writes.slice(before9).map((w) => w.body), '| dialog open:', await page.locator('dialog[open]').count());

log('## C10. A new side without kcal, with another field also wrong');
await page.getByRole('button', { name: 'New menu item' }).click();
d = dialog(page);
await d.getByLabel('Kind').selectOption('SIDE');
await d.getByLabel('Slug').fill('Bad Slug');
await d.getByLabel('Name in English').fill('Rice crackers');
await d.getByLabel('Name in Vietnamese').fill('Bánh gạo');
await d.getByLabel('Description in English').fill('Crisp.');
await d.getByLabel('Description in Vietnamese').fill('Giòn.');
await d.getByLabel('Price in đồng').fill('20000');
await d.getByRole('button', { name: 'Save' }).click();
await page.waitForTimeout(500);
log('first Save:', await state(page));
await d.getByLabel('Slug').fill('rice-crackers');
await d.getByRole('button', { name: 'Save' }).click();
await page.waitForTimeout(500);
log('second Save:', await state(page));
await page.keyboard.press('Escape');

save('<scratch>/out/live-06c-cleared-price-side-kcal.txt');
await browser.close();
