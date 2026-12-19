import { chromium } from '<repo>/node_modules/playwright/index.mjs';

const [base, suffix = 'a'] = process.argv.slice(2);
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
const page = await context.newPage();
const log = (...parts) => console.log(...parts);
const active = () =>
  page.evaluate(() => {
    const element = document.activeElement;
    if (!element || element === document.body) return 'body';
    const dialog = element.closest('dialog') ? 'in-dialog ' : '';
    const row = element.closest('[data-ingredient],[data-product]');
    const where = row ? ` @${row.getAttribute('data-ingredient') ?? row.getAttribute('data-product')}` : '';
    return `${dialog}${element.tagName.toLowerCase()} "${(element.textContent ?? '').trim().slice(0, 30)}"${element.getAttribute('name') ? ` name=${element.getAttribute('name')}` : ''}${where}`;
  });
const tabTo = async (name) => {
  for (let index = 0; index < 120; index += 1) {
    await page.keyboard.press('Tab');
    const label = await page.evaluate(() => document.activeElement?.textContent?.trim() ?? '');
    if (label === name) return true;
  }
  return false;
};

await page.goto(`${base}/admin/login`);
await page.getByLabel('Email').fill('admin@dev.poke');
await page.getByLabel('Password').fill('poke-dev-password');
await page.getByRole('button', { name: 'Sign in' }).last().click();
await page.waitForURL(/\/admin$/);
await page.goto(`${base}/admin/catalog`);
await page.locator('tr[data-ingredient]').first().waitFor();

log('## 1. New ingredient dialog by keyboard alone');
log('reached by Tab:', await tabTo('New ingredient'));
await page.keyboard.press('Enter');
await page.locator('dialog[open]').waitFor();
log('after Enter, focus:', await active());
const seen = new Set();
for (let index = 0; index < 30; index += 1) {
  await page.keyboard.press('Tab');
  seen.add((await active()).startsWith('in-dialog') ? 'inside' : await active());
}
log('30 Tabs, focus was:', [...seen].join(' | '));
for (let index = 0; index < 30; index += 1) {
  await page.keyboard.press('Shift+Tab');
  seen.add((await active()).startsWith('in-dialog') ? 'inside' : await active());
}
log('then 30 Shift+Tabs, focus was:', [...seen].join(' | '));
await page.keyboard.press('Escape');
log('Escape: dialog open?', await page.locator('dialog[open]').count(), 'focus:', await active());

log('## 2. A refused write keeps its message and the input');
await page.keyboard.press('Enter');
const dialog = page.locator('dialog[open]');
await dialog.getByLabel('Slug').fill('edamame');
await dialog.getByLabel('Name in English').fill('Second edamame');
await dialog.getByLabel('Name in Vietnamese').fill('Đậu nành thứ hai');
await dialog.getByLabel('kcal per portion').fill('60');
await dialog.getByLabel('Price in đồng').fill('10000');
await dialog.getByLabel('Grams per portion').fill('40');
await dialog.getByRole('button', { name: 'Save' }).click();
await dialog.locator('[aria-invalid="true"]').first().waitFor();
log('dialog still open:', await page.locator('dialog[open]').count());
log('focus:', await active());
log('slug invalid:', await dialog.getByLabel('Slug').getAttribute('aria-invalid'), 'message:', await dialog.locator('p.text-danger').allTextContents());
log('inputs kept:', await dialog.getByLabel('Name in English').inputValue(), '/', await dialog.getByLabel('Name in Vietnamese').inputValue(), '/', await dialog.getByLabel('Slug').inputValue());
log('## 3. Fix the slug: create, then focus');
await dialog.getByLabel('Slug').fill(`yuzu-pearls-${suffix}`);
await dialog.getByLabel('Name in English').fill('Yuzu pearls');
await dialog.getByLabel('Name in Vietnamese').fill('Trân châu yuzu');
await dialog.getByRole('button', { name: 'Save' }).click();
await page.locator(`tr[data-ingredient="yuzu-pearls-${suffix}"]`).waitFor();
await page.waitForTimeout(300);
log('dialog open:', await page.locator('dialog[open]').count(), 'focus:', await active());

log('## 4. Availability toggle keeps focus');
const toggle = page.locator('tr[data-ingredient="edamame"] button').first();
await toggle.focus();
await page.keyboard.press('Enter');
await page.waitForFunction(() => document.querySelector('tr[data-ingredient="edamame"] button')?.textContent === 'Mark available');
log('after toggle, focus:', await active());
await page.keyboard.press('Enter');
await page.waitForFunction(() => document.querySelector('tr[data-ingredient="edamame"] button')?.textContent === 'Mark unavailable');
log('toggled back, focus:', await active());

log('## 5. Edit a row, save, focus');
await page.locator('tr[data-ingredient="edamame"]').getByRole('button', { name: 'Edit' }).focus();
await page.keyboard.press('Enter');
await page.locator('dialog[open]').getByLabel('kcal per portion').fill('61');
await page.keyboard.press('Enter');
await page.waitForFunction(() => document.querySelector('tr[data-ingredient="edamame"]')?.textContent?.match(/61\skcal/));
await page.waitForTimeout(300);
log('dialog open:', await page.locator('dialog[open]').count(), 'focus:', await active());
const ring = await page.evaluate(() => {
  const style = getComputedStyle(document.activeElement);
  return `${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor} offset ${style.outlineOffset}`;
});
log('its focus ring:', ring);
await page.locator('tr[data-ingredient="edamame"]').getByRole('button', { name: 'Edit' }).click();
await page.locator('dialog[open]').getByLabel('kcal per portion').fill('60');
await page.locator('dialog[open]').getByRole('button', { name: 'Save' }).click();
await page.waitForFunction(() => document.querySelector('tr[data-ingredient="edamame"]')?.textContent?.match(/60\skcal/));

log('## 6. Recipe editor kcal and archive focus');
await page.locator('li[data-product="classic-salmon"]').getByRole('button', { name: 'Edit recipe' }).click();
const recipe = page.locator('dialog[open]');
log('kcal shown on open:', await recipe.locator('output').textContent());
await recipe.getByLabel('Salmon', { exact: true }).fill('3');
log('salmon set to 3, kcal shown:', await recipe.locator('output').textContent());
await page.keyboard.press('Escape');
log('Escape: focus:', await active());
await page.locator('li[data-product="gyoza"]').getByRole('button', { name: 'Archive' }).click();
log('archive dialog solid buttons:', await page.locator('dialog[open] button.bg-brand').count());
await page.locator('dialog[open]').getByRole('button', { name: 'Keep it' }).click();
log('Keep it: focus:', await active());

log('## 7. Targets at 390 and focus rings');
const measure = async (scope) =>
  page.evaluate((selector) => {
    const root = document.querySelector(selector);
    const small = [];
    let count = 0;
    for (const element of root.querySelectorAll('button, input:not([type=checkbox]), select, label:has(input[type=checkbox])')) {
      const box = element.getBoundingClientRect();
      if (box.width === 0) continue;
      count += 1;
      if (box.width < 44 || box.height < 44) small.push(`${element.tagName} "${element.textContent?.trim()}" ${Math.round(box.width)}x${Math.round(box.height)}`);
    }
    return { count, small };
  }, scope);
log('catalog page:', JSON.stringify(await measure('main')));
for (const [label, open] of [
  ['new ingredient', () => page.getByRole('button', { name: 'New ingredient' }).click()],
  ['new menu item', () => page.getByRole('button', { name: 'New menu item' }).click()],
  ['recipe', () => page.locator('li[data-product="classic-salmon"]').getByRole('button', { name: 'Edit recipe' }).click()],
  ['archive', () => page.locator('li[data-product="gyoza"]').getByRole('button', { name: 'Archive' }).click()],
]) {
  await open();
  await page.locator('dialog[open]').waitFor();
  log(`${label} dialog:`, JSON.stringify(await measure('dialog[open]')));
  const rings = await page.evaluate(async () => {
    const dialog = document.querySelector('dialog[open]');
    const out = new Set();
    for (const element of dialog.querySelectorAll('button, input, select')) {
      element.focus({ focusVisible: true });
      const style = getComputedStyle(element);
      out.add(`${element.tagName}:${style.outlineStyle} ${style.outlineWidth}`);
    }
    return [...out];
  });
  log(`${label} rings:`, rings.join(', '));
  await page.keyboard.press('Escape');
}
await page.locator('tr[data-ingredient="edamame"] button').first().focus();
log('row button ring after keyboard focus:', await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle + ' ' + getComputedStyle(document.activeElement).outlineWidth));
await browser.close();
