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

log('## C1. A taken slug on a new ingredient');
await page.getByRole('button', { name: 'New ingredient' }).click();
let d = dialog(page);
await d.getByLabel('Slug').fill('edamame');
await d.getByLabel('Name in English').fill('Second edamame');
await d.getByLabel('Name in Vietnamese').fill('Đậu nành thứ hai');
await d.getByLabel('kcal per portion').fill('60');
await d.getByLabel('Price in đồng').fill('10000');
await d.getByLabel('Grams per portion').fill('40');
await d.getByLabel('Tags').fill('vegan');
await d.getByRole('button', { name: 'Save' }).click();
await d.locator('[aria-invalid="true"]').first().waitFor();
log('state:', await state(page));
log('values kept:', await values(d));
log('slug input describedby -> text:', await d.getByLabel('Slug').evaluate((e) => (e.getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent)));
await page.screenshot({ path: `${CAPTURES}/c1-slug-taken-1440.png` });
await page.keyboard.press('Escape');

log('## C2. A server-side validation error: a bowl whose recipe holds an archived ingredient');
await fetch(`${API}/admin/ingredients/${(await stored('i', 'tempura-flakes')).id}/archive`, { method: 'POST', headers: { authorization: `Bearer ${token}` } });
await page.reload();
await page.locator('tr[data-ingredient]').first().waitFor();
await row(page, 'p', 'spicy-tuna').getByRole('button', { name: 'Edit recipe' }).click();
d = dialog(page);
log('editor labels holding a value:', await d.locator('input[type=number]').evaluateAll((els) => els.filter((e) => e.value !== '0').map((e) => `${e.labels[0]?.textContent}=${e.value}`)));
await d.getByLabel('Tuna', { exact: true }).fill('2');
const before = writes.length;
await d.getByRole('button', { name: 'Save' }).click();
await page.waitForTimeout(1500);
log('sent:', writes.slice(before).map((w) => `${w.method} ${w.path}`));
log('state:', await state(page));
log('Tuna kept:', await d.getByLabel('Tuna', { exact: true }).inputValue());
await page.screenshot({ path: `${CAPTURES}/c2-recipe-archived-ingredient-refused.png` });
await page.keyboard.press('Escape');
log('spicy-tuna on the menu and in the builder after tempura-flakes was archived:');
const cust = await newPage(1440, 900);
await cust.page.goto(`${WEB}/`);
await cust.page.locator('main li').first().waitFor();
log('  menu:', ((await cust.page.locator('main li', { hasText: 'Spicy Tuna' }).first().innerText().catch(() => 'not on the menu')) ?? '').replace(/\s+/g, ' ').slice(0, 120));
await cust.page.goto(`${WEB}/build`);
log('  /build tempura cards:', await cust.page.locator('li[data-slug="tempura-flakes"]').count());

log('## C3. A client-side validation error: an empty English name on an edit');
await row(page, 'i', 'tofu').getByRole('button', { name: 'Edit', exact: true }).click();
d = dialog(page);
await d.getByLabel('Price in đồng').fill('26000');
await d.getByLabel('Name in English').fill('');
const before3 = writes.length;
await d.getByRole('button', { name: 'Save' }).click();
await page.waitForTimeout(500);
log('sent:', writes.length - before3, 'requests');
log('state:', await state(page));
log('values kept:', await values(d));
await page.keyboard.press('Escape');

log('## C4. The API down (the write request fails at the network)');
await page.route('**/api/v1/admin/ingredients/*', (route) => (route.request().method() === 'PATCH' ? route.abort('connectionrefused') : route.continue()));
await row(page, 'i', 'tofu').getByRole('button', { name: 'Edit', exact: true }).click();
d = dialog(page);
await d.getByLabel('Name in English').fill('Silken tofu');
await d.getByRole('button', { name: 'Save' }).click();
await page.waitForTimeout(1500);
log('state:', await state(page));
log('values kept:', await values(d));
await page.screenshot({ path: `${CAPTURES}/c4-api-down-1440.png` });
await page.keyboard.press('Escape');
log('availability with the API down:');
const toggle = row(page, 'i', 'tofu').getByRole('button', { name: 'Mark unavailable' });
await toggle.click();
await page.waitForTimeout(1500);
log('  row:', (await row(page, 'i', 'tofu').innerText()).replace(/\s+/g, ' '), '| focus:', await active(page));
await page.unroute('**/api/v1/admin/ingredients/*');

log('## C5. Double click on Save (an edit of mango, price 12500)');
await page.reload();
await page.locator('tr[data-ingredient]').first().waitFor();
await row(page, 'i', 'mango').getByRole('button', { name: 'Edit', exact: true }).click();
d = dialog(page);
await d.getByLabel('Price in đồng').fill('12500');
const before5 = writes.length;
await d.getByRole('button', { name: 'Save' }).dblclick();
await page.waitForTimeout(1500);
log('requests sent:', writes.length - before5, writes.slice(before5).map((w) => `${w.method} ${w.path}`));
log('state:', await state(page));

log('## C6. Double Enter on a row\'s Archive button (keyboard, as a key repeat would)');
const archiveButton = row(page, 'i', 'cucumber').getByRole('button', { name: 'Archive' });
await archiveButton.focus();
const before6 = writes.length;
await page.keyboard.press('Enter');
await page.locator('dialog[open]').waitFor();
log('focus when the archive dialog opens:', await active(page));
await page.keyboard.press('Enter');
await page.waitForTimeout(1500);
log('requests sent:', writes.slice(before6).map((w) => `${w.method} ${w.path}`));
log('cucumber stored archivedAt:', (await stored('i', 'cucumber')).archivedAt !== null ? 'ARCHIVED' : 'not archived');

log('## C7. Archived in another tab, then saved here');
const two = await one.context.newPage();
recordWrites(two, writes);
await openCatalog(two);
await row(page, 'p', 'matcha-mochi').getByRole('button', { name: 'Edit', exact: true }).click();
d = dialog(page);
await d.getByLabel('Price in đồng').fill('36000');
await row(two, 'p', 'matcha-mochi').getByRole('button', { name: 'Archive' }).click();
await two.locator('dialog[open]').getByRole('button', { name: 'Archive' }).click();
await two.waitForFunction(() => !document.querySelector('dialog[open]'));
const before7 = writes.length;
await d.getByRole('button', { name: 'Save' }).click();
await page.waitForTimeout(1500);
log('sent:', writes.slice(before7));
log('state:', await state(page));
const mochi = await stored('p', 'matcha-mochi');
log('stored:', { priceVnd: mochi.priceVnd, archivedAt: mochi.archivedAt !== null });

log('## C8. Two tabs: tab 1 opens Edit on salmon; tab 2 changes its price and saves; tab 1 changes its name and saves');
await page.reload();
await page.locator('tr[data-ingredient]').first().waitFor();
await row(page, 'i', 'salmon').getByRole('button', { name: 'Edit', exact: true }).click();
d = dialog(page);
log('tab 1 sees price:', await d.getByLabel('Price in đồng').inputValue());
await two.reload();
await two.locator('tr[data-ingredient]').first().waitFor();
await row(two, 'i', 'salmon').getByRole('button', { name: 'Edit', exact: true }).click();
await two.locator('dialog[open]').getByLabel('Price in đồng').fill('52000');
await two.locator('dialog[open]').getByRole('button', { name: 'Save' }).click();
await two.waitForFunction(() => !document.querySelector('dialog[open]'));
log('after tab 2 saved, stored price:', (await stored('i', 'salmon')).priceVnd);
await d.getByLabel('Name in English').fill('Atlantic salmon');
const before8 = writes.length;
await d.getByRole('button', { name: 'Save' }).click();
await page.waitForFunction(() => !document.querySelector('dialog[open]'));
await page.waitForTimeout(500);
log('tab 1 sent:', writes.slice(before8).map((w) => w.body));
const salmon = await stored('i', 'salmon');
log('stored after tab 1:', { nameEn: salmon.nameEn, priceVnd: salmon.priceVnd });
log('availability toggle from a stale tab: tab 2 marks mango unavailable; tab 1 (not reloaded) clicks its "Mark unavailable" too');
await page.reload();
await page.locator('tr[data-ingredient]').first().waitFor();
await row(two, 'i', 'mango').getByRole('button', { name: 'Mark unavailable' }).click();
await row(two, 'i', 'mango').getByRole('button', { name: 'Mark available' }).waitFor();
await row(page, 'i', 'mango').getByRole('button', { name: 'Mark unavailable' }).click();
await page.waitForTimeout(1000);
log('  stored mango isAvailable:', (await stored('i', 'mango')).isAvailable, '| tab 1 row:', (await row(page, 'i', 'mango').innerText()).replace(/\s+/g, ' '));

log('## C9. Prices typed with separators, in English and in Vietnamese (edit of seaweed-salad, price 12000)');
for (const locale of ['en', 'vi']) {
  const tab = await newPage(1440, 900, locale);
  const sent = [];
  recordWrites(tab.page, sent);
  await adminSignIn(tab.page);
  if (locale === 'vi') await tab.page.getByRole('button', { name: 'VI', exact: true }).click();
  await openCatalog(tab.page);
  for (const typed of ['45,000', '45.000', '45 000', '45000.5']) {
    await row(tab.page, 'i', 'seaweed-salad').locator('button').nth(1).click();
    const dd = tab.page.locator('dialog[open]');
    const price = dd.locator('input[name="priceVnd"]');
    await price.fill('');
    await price.pressSequentially(typed);
    const shown = await price.inputValue();
    const n = sent.length;
    await dd.locator('button[type="submit"]').click();
    await tab.page.waitForTimeout(1200);
    const open = await tab.page.locator('dialog[open]').count();
    const msg = open ? await dd.locator('p.text-danger, [role=alert]').allInnerTexts() : [];
    log(`${locale} typed "${typed}" -> input value "${shown}" -> sent priceVnd:`, sent.slice(n).map((w) => (w.body && 'priceVnd' in w.body ? w.body.priceVnd : '(no priceVnd key)')), '| dialog open:', open, msg, '| stored:', (await stored('i', 'seaweed-salad')).priceVnd);
    if (open) await tab.page.keyboard.press('Escape');
  }
  await tab.context.close();
}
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

save('<scratch>/out/live-06-refusals-tabs-separators.txt');
await browser.close();
