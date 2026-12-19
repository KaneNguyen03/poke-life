import {
  active,
  adminCatalog,
  adminSignIn,
  API,
  apiToken,
  browser,
  CAPTURES,
  log,
  newPage,
  openCatalog,
  recordWrites,
  save,
} from './lib.mjs';

const TAG = process.env.TAG ?? 'new';
const token = await apiToken();
const auth = { authorization: `Bearer ${token}`, 'content-type': 'application/json' };
const stored = async (kind, slug) =>
  (await adminCatalog(token))[kind === 'i' ? 'ingredients' : 'products'].find((x) => x.slug === slug);
const row = (p, kind, slug) => p.locator(kind === 'i' ? `tr[data-ingredient="${slug}"]` : `li[data-product="${slug}"]`);
const state = async (p) => {
  const d = p.locator('dialog[open]');
  if (!(await d.count())) return { open: false, focus: await active(p) };
  return {
    open: true,
    focus: await active(p),
    invalid: await d.locator('[aria-invalid="true"]').evaluateAll((els) => els.map((e) => e.name.replace(/^portions\..*/, (n) => `portions(${e.labels[0]?.textContent})`))),
    alerts: await d.locator('[role="alert"]').allInnerTexts(),
    fieldErrors: await d.locator('p.text-danger').allInnerTexts(),
  };
};
log(`# ${TAG}: S1 to S4, the review's cases and the re-review's`);

log('## S1. Prices and kcal typed with separators, on an edit of seaweed-salad (12000 ₫, 45 kcal)');
for (const [locale, ui] of [['en', 'en'], ['vi', 'vi']]) {
  const tab = await newPage(1440, 900, locale);
  const sent = [];
  recordWrites(tab.page, sent);
  await adminSignIn(tab.page);
  if (ui === 'vi') await tab.page.locator('button[lang="vi"]').first().click();
  await openCatalog(tab.page);
  const cases = [
    ['priceVnd', '45.000'], ['priceVnd', '45 000'], ['priceVnd', '45,000'], ['priceVnd', '045000'],
    ['priceVnd', '-5'], ['priceVnd', ''], ['kcalPerPortion', '1.000'], ['priceVnd', '12000'],
  ];
  for (const [field, typed] of cases) {
    await row(tab.page, 'i', 'seaweed-salad').locator('button').nth(1).click();
    const d = tab.page.locator('dialog[open]');
    const input = d.locator(`input[name="${field}"]`);
    const type = await input.getAttribute('type');
    const mode = await input.getAttribute('inputmode');
    await input.fill('');
    if (typed) await input.pressSequentially(typed);
    const shown = await input.inputValue();
    const n = sent.length;
    await d.locator('button[type="submit"]').click();
    await tab.page.waitForTimeout(1000);
    const st = await state(tab.page);
    const got = sent.slice(n).map((w) => (w.body && field in w.body ? w.body[field] : `(no ${field} key)`));
    const now = await stored('i', 'seaweed-salad');
    log(`${ui} page: ${field} typed "${typed}" [type=${type} inputmode=${mode}] -> value "${shown}" -> sent ${JSON.stringify(got)} | ${JSON.stringify(st)} | stored price ${now.priceVnd}, kcal ${now.kcalPerPortion}`);
    if (st.open) {
      if (typed === '45.000') await tab.page.screenshot({ path: `${CAPTURES}/${TAG}-s1-45.000-${ui}.png` });
      await tab.page.keyboard.press('Escape');
    }
  }
  await tab.context.close();
}
log('a new side typed "45.000" (create):');
{
  const tab = await newPage(1440, 900);
  const sent = [];
  recordWrites(tab.page, sent);
  await adminSignIn(tab.page);
  await openCatalog(tab.page);
  await tab.page.locator('section > div > button[aria-haspopup="dialog"]').nth(1).click();
  const d = tab.page.locator('dialog[open]');
  await d.locator('select[name="kind"]').selectOption('SIDE');
  for (const [n, v] of Object.entries({ slug: 'qa-side', nameEn: 'QA side', nameVi: 'Món QA', descEn: 'A side.', descVi: 'Một món.', priceVnd: '45.000', kcal: '90' }))
    await d.locator(`input[name="${n}"]`).fill(v);
  await d.locator('button[type="submit"]').click();
  await tab.page.waitForTimeout(1000);
  log('  sent:', sent.length, '|', await state(tab.page));
  await tab.context.close();
}

const { page } = await newPage(390, 844);
const writes = [];
recordWrites(page, writes);
await adminSignIn(page);
await openCatalog(page);

log('## S2. Enter on cucumber\'s Archive, then Enter');
await row(page, 'i', 'cucumber').getByRole('button', { name: 'Archive' }).focus();
let before = writes.length;
await page.keyboard.press('Enter');
await page.locator('dialog[open]').waitFor();
log('focus when the archive dialog opens:', await active(page));
await page.screenshot({ path: `${CAPTURES}/${TAG}-s2-archive-dialog-390.png` });
await page.keyboard.press('Enter');
await page.waitForTimeout(1200);
log('requests sent:', writes.slice(before).map((w) => `${w.method} ${w.path.replace(/[0-9a-f-]{36}/, ':id')}`), '| dialog open:', await page.locator('dialog[open]').count(), '| focus:', await active(page));
log('cucumber archived:', (await stored('i', 'cucumber')).archivedAt !== null);
log('Escape and Tab order in the archive dialog of avocado:');
await row(page, 'i', 'avocado').getByRole('button', { name: 'Archive' }).click();
await page.locator('dialog[open]').waitFor();
log('  on open:', await active(page));
await page.keyboard.press('Shift+Tab');
log('  Shift+Tab:', await active(page));
await page.keyboard.press('Escape');
await page.waitForTimeout(200);
log('  Escape: open', await page.locator('dialog[open]').count(), '| focus:', await active(page));

log('## S3. The archive sentence, en and vi: an ingredient no bowl holds, one bowl, several; a product');
const yuzu = await fetch(`${API}/admin/ingredients`, { method: 'POST', headers: auth, body: JSON.stringify({ slug: 'qa-yuzu', nameEn: 'Yuzu', nameVi: 'Yuzu', category: 'TOPPING', kcalPerPortion: 10, priceVnd: 5000, portionGrams: 10 }) });
log('created qa-yuzu (held by no bowl):', yuzu.status);
await page.reload();
await page.locator('tr[data-ingredient]').first().waitFor();
for (const ui of ['en', 'vi']) {
  if (ui === 'vi') {
    await page.locator('button[lang="vi"]').first().click();
    await page.waitForTimeout(200);
  }
  for (const [kind, slug, what] of [['i', 'qa-yuzu', 'no bowl'], ['i', 'tempura-flakes', 'one bowl'], ['i', 'tuna', 'two bowls'], ['i', 'edamame', 'three bowls'], ['p', 'gyoza', 'a product']]) {
    const buttons = row(page, kind, slug).locator('button');
    await buttons.nth((await buttons.count()) - 1).click();
    const d = page.locator('dialog[open]');
    await d.waitFor();
    log(`${ui} ${what} (${slug}): ${(await d.locator('p').first().innerText()).replace(/\s+/g, ' ')}`);
    if (slug === 'edamame') await page.screenshot({ path: `${CAPTURES}/${TAG}-s3-edamame-${ui}-390.png` });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
  }
}
await page.locator('button[lang="en"]').first().click();
log('an archived bowl and an unavailable one: archive garden-tofu, mark teriyaki-chicken unavailable (API), then edamame\'s sentence');
const gt = await stored('p', 'garden-tofu');
const tc = await stored('p', 'teriyaki-chicken');
await fetch(`${API}/admin/products/${gt.id}/archive`, { method: 'POST', headers: auth });
await fetch(`${API}/admin/products/${tc.id}`, { method: 'PATCH', headers: auth, body: JSON.stringify({ isAvailable: false }) });
await page.reload();
await page.locator('tr[data-ingredient]').first().waitFor();
{
  const buttons = row(page, 'i', 'edamame').locator('button');
  await buttons.nth((await buttons.count()) - 1).click();
  log('  en edamame:', (await page.locator('dialog[open] p').first().innerText()).replace(/\s+/g, ' '));
  await page.keyboard.press('Escape');
}

log('## S4. A recipe saved after two of its ingredients were archived (tempura-flakes, seaweed-salad in spicy-tuna)');
for (const slug of ['tempura-flakes', 'seaweed-salad']) {
  const item = await stored('i', slug);
  log(`  archive ${slug}:`, (await fetch(`${API}/admin/ingredients/${item.id}/archive`, { method: 'POST', headers: auth })).status);
}
await page.reload();
await page.locator('tr[data-ingredient]').first().waitFor();
await row(page, 'p', 'spicy-tuna').getByRole('button', { name: 'Edit recipe' }).click();
let d = page.locator('dialog[open]');
await d.getByLabel('Tuna', { exact: true }).fill('1');
before = writes.length;
await d.getByRole('button', { name: 'Save' }).click();
await page.waitForTimeout(1500);
log('sent:', writes.slice(before).map((w) => `${w.method} ${w.path.replace(/[0-9a-f-]{36}/, ':id')}`));
log('state:', await state(page));
log('Tuna kept:', await d.getByLabel('Tuna', { exact: true }).inputValue());
await page.screenshot({ path: `${CAPTURES}/${TAG}-s4-two-archived-390.png`, fullPage: false });
const marked = await d.locator('[aria-invalid="true"]').count();
if (marked) {
  log('the error is tied to its field:', await d.locator('[aria-invalid="true"]').first().evaluate((e) => (e.getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent)));
  for (const label of ['Tempura flakes (Archived)', 'Seaweed salad (Archived)']) await d.getByLabel(label, { exact: true }).fill('0');
  before = writes.length;
  await d.getByRole('button', { name: 'Save' }).click();
  await page.waitForTimeout(1500);
  log('after setting both to 0 and saving: sent', writes.slice(before).length, '| state:', await state(page), '| stored recipe items:', (await stored('p', 'spicy-tuna')).recipe.length, '| kcal', (await stored('p', 'spicy-tuna')).kcal);
} else await page.keyboard.press('Escape');

save(`<scratch>/out/s-cases-${TAG}.txt`);
await browser.close();
