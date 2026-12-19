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

const writes = [];
const lastWrite = () => writes.at(-1);
const admin = await newPage(1440, 900);
const page = admin.page;
recordWrites(page, writes);
await adminSignIn(page);
await openCatalog(page);
const token = await apiToken();
const row = (kind, slug) => page.locator(kind === 'i' ? `tr[data-ingredient="${slug}"]` : `li[data-product="${slug}"]`);
const saveDialog = async () => {
  const before = writes.length;
  await dialog(page).getByRole('button', { name: 'Save' }).click();
  await page.waitForFunction(() => !document.querySelector('dialog[open]'), null, { timeout: 10000 }).catch(() => undefined);
  await page.waitForTimeout(400);
  return writes.slice(before);
};
const customer = await newPage(1440, 900);
const menuCard = async (name) => {
  await customer.page.goto(`${WEB}/`);
  await customer.page.locator('main li').first().waitFor();
  const item = customer.page.locator('main li', { hasText: name });
  return (await item.count()) ? (await item.first().innerText()).replace(/\s+/g, ' ') : '(not on the menu)';
};
const quote = async (selection) =>
  (await fetch(`${API}/bowls/quote`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ selection }) })).json();
const stored = async (slug) => (await adminCatalog(token)).products.find((p) => p.slug === slug);

const FROM = Number(process.env.FROM ?? 1);
let d;
if (FROM <= 1) {
log('## B1. New ingredient');
await page.getByRole('button', { name: 'New ingredient' }).click();
d = dialog(page);
log('dialog name:', await d.getAttribute('aria-labelledby').then((id) => page.locator(`[id="${id}"]`).innerText()));
await d.getByLabel('Slug').fill('yuzu-pearls');
await d.getByLabel('Name in English').fill('Yuzu pearls');
await d.getByLabel('Name in Vietnamese').fill('Trân châu yuzu');
await d.getByLabel('Category').selectOption('TOPPING');
await d.getByLabel('kcal per portion').fill('35');
await d.getByLabel('Price in đồng').fill('9000');
await d.getByLabel('Grams per portion').fill('30');
await d.getByLabel('Most portions in one bowl').fill('2');
await d.getByLabel('Tags').fill('vegan, vegetarian');
log('sent:', await saveDialog());
log('focus after save:', await active(page));
await customer.page.goto(`${WEB}/build`);
const yuzu = customer.page.locator('li[data-slug="yuzu-pearls"]');
await yuzu.waitFor({ timeout: 10000 }).catch(() => undefined);
log('/build yuzu card:', (await yuzu.count()) ? (await yuzu.innerText()).replace(/\s+/g, ' ') : 'missing');

log('## B2. Edit an ingredient (salmon), changing only its price to 46000');
await row('i', 'salmon').getByRole('button', { name: 'Edit', exact: true }).click();
d = dialog(page);
await d.getByLabel('Price in đồng').fill('46000');
log('sent:', await saveDialog());
log('focus after save:', await active(page));

log('## B3. New side, kcal 90');
await page.getByRole('button', { name: 'New menu item' }).click();
d = dialog(page);
await d.getByLabel('Kind').selectOption('SIDE');
await d.getByLabel('Slug').fill('seaweed-crackers');
await d.getByLabel('Name in English').fill('Seaweed crackers');
await d.getByLabel('Name in Vietnamese').fill('Bánh rong biển');
await d.getByLabel('Description in English').fill('Crisp nori crackers.');
await d.getByLabel('Description in Vietnamese').fill('Bánh rong biển giòn.');
await d.getByLabel('Price in đồng').fill('28000');
await d.getByLabel('kcal', { exact: true }).fill('90');
log('sent:', await saveDialog());
log('focus after save:', await active(page));
log('menu card:', await menuCard('Seaweed crackers'));

log('## B4. Edit a side (miso-soup): kcal 40 -> 45');
await row('p', 'miso-soup').getByRole('button', { name: 'Edit', exact: true }).click();
d = dialog(page);
log('fields:', await d.locator('input,select').evaluateAll((els) => els.map((e) => e.name)));
await d.getByLabel('kcal', { exact: true }).fill('45');
log('sent:', await saveDialog());
log('menu card:', await menuCard('Miso soup'));

}
log('## B5. Edit a bowl (classic-salmon) that has a photo: rename to "Classic Salmon Deluxe"');
await row('p', 'classic-salmon').getByRole('button', { name: 'Edit', exact: true }).click();
d = dialog(page);
log('fields:', await d.locator('input,select').evaluateAll((els) => els.map((e) => e.name)));
await d.getByLabel('Name in English').fill('Classic Salmon Deluxe');
log('sent:', await saveDialog());
log('focus after save:', await active(page));
log('stored imageUrl:', (await stored('classic-salmon')).imageUrl);
await customer.page.goto(`${WEB}/`);
await customer.page.locator('main li').first().waitFor();
const imgs = await customer.page.locator('main img').evaluateAll((els) => els.map((e) => [e.getAttribute('alt'), e.getAttribute('src')]));
log('menu hero alt/src:', imgs[0]);
log('menu card alts:', imgs.slice(1).map(([alt]) => alt));
await customer.page.screenshot({ path: `${CAPTURES}/b5-menu-after-rename.png` });

log('## B6. New bowl with its recipe: rice 1, salmon 2, shoyu 1');
await page.getByRole('button', { name: 'New menu item' }).click();
d = dialog(page);
await d.getByLabel('Slug').fill('qa-bowl');
await d.getByLabel('Name in English').fill('QA bowl');
await d.getByLabel('Name in Vietnamese').fill('Bát QA');
await d.getByLabel('Description in English').fill('A bowl.');
await d.getByLabel('Description in Vietnamese').fill('Một bát.');
await d.getByLabel('Price in đồng').fill('120000');
await d.getByLabel('Sushi rice', { exact: true }).fill('1');
await d.getByLabel('Salmon', { exact: true }).fill('2');
await d.getByLabel('Shoyu', { exact: true }).fill('1');
log('editor kcal before save:', await d.locator('output').innerText());
log('sent:', await saveDialog());
log('stored kcal:', (await stored('qa-bowl')).kcal);

const ids = Object.fromEntries((await adminCatalog(token)).ingredients.map((i) => [i.slug, i.id]));
const names = Object.fromEntries((await adminCatalog(token)).ingredients.map((i) => [i.slug, i.nameEn]));
async function recipe(slug, portions, tag) {
  await row('p', slug).getByRole('button', { name: 'Edit recipe' }).click();
  const editor = dialog(page);
  for (const input of await editor.locator('input[type="number"]').all()) await input.fill('0');
  for (const [ingredient, count] of Object.entries(portions))
    await editor.getByLabel(names[ingredient], { exact: true }).fill(String(count));
  const shown = await editor.locator('output').innerText();
  await page.screenshot({ path: `${CAPTURES}/${tag}-recipe-editor.png` });
  const sent = await saveDialog();
  const open = await page.locator('dialog[open]').count();
  const message = open ? await page.locator('dialog[open] [role="alert"], dialog[open] .text-danger').allInnerTexts() : [];
  if (open) await page.keyboard.press('Escape');
  const product = await stored(slug);
  const listed = (await row('p', slug).innerText()).replace(/\s+/g, ' ');
  const selection = Object.entries(portions).map(([ingredient, count]) => ({ ingredientId: ids[ingredient], portions: count }));
  const q = await quote(selection);
  log(`${tag} ${slug}`, JSON.stringify(portions));
  log('  editor:', shown, '| sent:', JSON.stringify(sent), '| dialog still open:', open, message);
  log('  API stores kcal:', product.kcal, '| list row:', listed.slice(0, 160));
  log('  POST /bowls/quote:', JSON.stringify(q));
  log('  menu card:', await menuCard(product.nameEn));
}

log('## B7. Recipes: the editor against quoteBowl, POST /bowls/quote, the list and the menu');
await recipe('spicy-tuna', { cucumber: 1, rice: 1, 'seaweed-salad': 1, 'spicy-mayo': 1, 'tempura-flakes': 1, tuna: 1 }, 'b7a');
await recipe('garden-tofu', { rice: 2, salmon: 3, tuna: 3, avocado: 3, mango: 3, cucumber: 3, 'seaweed-salad': 3, 'pickled-ginger': 3, shoyu: 2, 'spicy-mayo': 2, sesame: 2, 'crispy-onion': 2 }, 'b7b');
const everything = Object.fromEntries(Object.keys(names).filter((s) => s !== 'yuzu-pearls').map((s) => [s, 5]));
await recipe('teriyaki-chicken', everything, 'b7c');

log('## B8. Archive gyoza');
await row('p', 'gyoza').getByRole('button', { name: 'Archive' }).click();
d = dialog(page);
log('dialog name:', await d.getAttribute('aria-labelledby').then((id) => page.locator(`[id="${id}"]`).innerText()));
log('dialog text:', (await d.innerText()).replace(/\s+/g, ' '));
log('buttons:', await d.locator('button').evaluateAll((els) => els.map((e) => `${e.textContent} [${e.className.split(' ').filter((c) => /^(bg-|text-|border-|i-|icon)/.test(c) || c.includes('mask')).join(' ')}]`)));
log('focus on open:', await active(page));
await page.screenshot({ path: `${CAPTURES}/b8-archive-dialog-1440.png` });
const before = writes.length;
await d.getByRole('button', { name: 'Archive' }).click();
await page.waitForFunction(() => !document.querySelector('dialog[open]'));
await page.waitForTimeout(400);
log('sent:', writes.slice(before));
log('focus after archive:', await active(page));
log('gyoza row:', (await row('p', 'gyoza').innerText()).replace(/\s+/g, ' '));
log('menu card:', await menuCard('Vegetable gyoza'));

log('## B9. Every write this run sent: an imageUrl key in any?');
log(writes.map((w) => `${w.method} ${w.path} ${w.body && 'imageUrl' in w.body ? 'HAS imageUrl' : 'no imageUrl'}`).join('\n'));
save(`<scratch>/out/live-05-additions-from-${FROM}.txt`);
await browser.close();
