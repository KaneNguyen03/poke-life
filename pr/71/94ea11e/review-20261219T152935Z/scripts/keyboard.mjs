import { active, adminSignIn, browser, CAPTURES, log, newPage, openCatalog, save, WEB } from './lib.mjs';

const { page } = await newPage(390, 844);
await adminSignIn(page);
await openCatalog(page);

const solid = () =>
  page.evaluate(() => {
    const scope = document.querySelector('dialog[open]') ?? document.querySelector('main');
    return [...scope.querySelectorAll('a, button')]
      .filter((e) => e.className.split(' ').includes('bg-brand'))
      .map((e) => e.textContent.trim());
  });
const targets = () =>
  page.evaluate(() => {
    const scope = document.querySelector('dialog[open]') ?? document.querySelector('main');
    const all = [...scope.querySelectorAll('a[href], button, input, select, label:has(input[type=checkbox])')].filter(
      (e) => !(e.tagName === 'INPUT' && e.type === 'checkbox'),
    );
    const small = all
      .map((e) => [e, e.getBoundingClientRect()])
      .filter(([, r]) => r.width > 0 && (r.width < 44 || r.height < 44))
      .map(([e, r]) => `${e.tagName.toLowerCase()} "${(e.textContent || e.name || '').trim().slice(0, 20)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
    return { checked: all.length, under44: small };
  });
const ring = () =>
  page.evaluate(() => {
    const e = document.activeElement;
    const s = getComputedStyle(e);
    return `${s.outlineStyle} ${s.outlineWidth} offset ${s.outlineOffset} ${s.outlineColor} focus-visible=${e.matches(':focus-visible')}`;
  });
async function tabTo(predicate, limit = 400) {
  for (let i = 0; i < limit; i += 1) {
    await page.keyboard.press('Tab');
    if (await page.evaluate(predicate)) return i + 1;
  }
  return -1;
}
async function trap(label) {
  const seen = new Map();
  for (let i = 0; i < 40; i += 1) {
    await page.keyboard.press('Tab');
    const where = await page.evaluate(() => {
      const e = document.activeElement;
      if (!e || e === document.body) return 'outside the page (browser UI) or body';
      return e.closest('dialog[open]') ? 'in the dialog' : `ON THE PAGE: ${e.tagName} ${e.textContent.trim().slice(0, 20)}`;
    });
    seen.set(where, (seen.get(where) ?? 0) + 1);
  }
  log(`  ${label}: 40 Tabs ->`, Object.fromEntries(seen));
}

log('## Page, real admin, 390 px');
log('solid brand actions:', await solid());
log('targets:', await targets());
log('nav:', await page.locator('nav[aria-label="Admin"] a').evaluateAll((as) => as.map((a) => `${a.textContent} ${a.getAttribute('href')} ${a.getAttribute('aria-current') ?? ''}`)));
log('headings:', await page.locator('main h1, main h2, main h3, main h4').evaluateAll((hs) => hs.slice(0, 8).map((h) => `${h.tagName} ${h.textContent.trim().slice(0, 30)}`)));

const dialogs = [
  ['New ingredient', () => page.evaluate(() => document.activeElement?.textContent?.trim() === 'New ingredient')],
  ['New menu item', () => page.evaluate(() => document.activeElement?.textContent?.trim() === 'New menu item')],
  ['Edit (ingredient avocado)', () => page.evaluate(() => document.activeElement?.textContent?.trim() === 'Edit' && document.activeElement.closest('tr')?.dataset.ingredient === 'avocado')],
  ['Edit (side miso-soup)', () => page.evaluate(() => document.activeElement?.textContent?.trim() === 'Edit' && document.activeElement.closest('li')?.dataset.product === 'miso-soup')],
  ['Edit recipe (classic-salmon)', () => page.evaluate(() => document.activeElement?.textContent?.trim() === 'Edit recipe' && document.activeElement.closest('li')?.dataset.product === 'classic-salmon')],
  ['Archive (ingredient pickled-ginger)', () => page.evaluate(() => document.activeElement?.textContent?.trim() === 'Archive' && document.activeElement.closest('tr')?.dataset.ingredient === 'pickled-ginger')],
];
for (const [label, at] of dialogs) {
  await page.evaluate(() => document.activeElement?.blur());
  await page.evaluate(() => window.scrollTo(0, 0));
  let found = -1;
  for (let i = 0; i < 400 && found < 0; i += 1) {
    await page.keyboard.press('Tab');
    if (await at()) found = i + 1;
  }
  log(`## ${label}: reached with ${found} Tabs; ring on the opener: ${await ring()}`);
  await page.keyboard.press('Enter');
  await page.locator('dialog[open]').waitFor();
  const name = await page.locator('dialog[open]').evaluate((d) => document.getElementById(d.getAttribute('aria-labelledby'))?.textContent);
  log('  dialog name:', name, '| focus on open:', await active(page));
  log('  solid brand actions:', await solid(), '| targets:', await targets());
  await trap(label);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  log('  Escape: dialog open?', await page.locator('dialog[open]').count(), '| focus:', await active(page));
}

log('## Save an edit by keyboard alone: avocado, price 15500, Enter in the field');
await page.locator('tr[data-ingredient="avocado"] button', { hasText: /^Edit$/ }).focus();
await page.keyboard.press('Enter');
await page.locator('dialog[open]').waitFor();
await page.locator('dialog[open] input[name="priceVnd"]').focus();
await page.keyboard.press('Control+A');
await page.keyboard.type('15500');
await page.keyboard.press('Enter');
await page.waitForFunction(() => !document.querySelector('dialog[open]'));
await page.waitForTimeout(400);
log('focus after save:', await active(page), '| ring:', await ring());
await page.screenshot({ path: `${CAPTURES}/k-focus-after-save-390.png` });

log('## Archive by keyboard: pickled-ginger, Tab to "Archive" in the dialog, Enter');
await page.locator('tr[data-ingredient="pickled-ginger"] button', { hasText: /^Archive$/ }).focus();
await page.keyboard.press('Enter');
await page.locator('dialog[open]').waitFor();
await page.keyboard.press('Shift+Tab');
await page.keyboard.press('Tab');
log('  focus before confirming:', await active(page));
await page.keyboard.press('Enter');
await page.waitForFunction(() => !document.querySelector('dialog[open]'));
await page.waitForTimeout(400);
log('focus after archive:', await active(page), '| ring:', await ring());

log('## Availability by keyboard: shoyu');
await page.locator('tr[data-ingredient="shoyu"] button', { hasText: 'Mark unavailable' }).focus();
await page.keyboard.press('Enter');
await page.locator('tr[data-ingredient="shoyu"] button', { hasText: 'Mark available' }).waitFor();
log('focus after availability:', await active(page), '| ring:', await ring());
await page.keyboard.press('Enter');
await page.locator('tr[data-ingredient="shoyu"] button', { hasText: 'Mark unavailable' }).waitFor();

log('## The accessibility tree of the new-ingredient dialog after a taken slug');
await page.locator('section > div > button[aria-haspopup="dialog"]').first().click();
const d = page.locator('dialog[open]');
await d.getByLabel('Slug').fill('tofu');
await d.getByLabel('Name in English').fill('Tofu two');
await d.getByLabel('Name in Vietnamese').fill('Đậu hũ hai');
await d.getByLabel('kcal per portion').fill('1');
await d.getByLabel('Price in đồng').fill('1');
await d.getByLabel('Grams per portion').fill('1');
await d.getByRole('button', { name: 'Save' }).click();
await d.locator('[aria-invalid="true"]').waitFor();
log((await d.ariaSnapshot()).split('\n').slice(0, 14).join('\n'));
await page.keyboard.press('Escape');

log('## The demo admin: the banner in the accessibility tree');
const demo = await newPage(390, 844);
await demo.page.goto(`${WEB}/`);
await demo.page.getByRole('button', { name: 'Try the demo' }).click();
const [tab] = await Promise.all([demo.context.waitForEvent('page'), demo.page.getByRole('button', { name: 'Open admin view' }).click()]);
await tab.waitForURL(/\/admin/);
await tab.goto(`${WEB}/admin/catalog`);
await tab.locator('tr[data-ingredient]').first().waitFor();
log((await tab.locator('main').ariaSnapshot()).split('\n').slice(0, 12).join('\n'));
log('solid brand actions on the demo admin page:', await tab.evaluate(() => [...document.querySelectorAll('main a, main button')].filter((e) => e.className.split(' ').includes('bg-brand')).map((e) => e.textContent)));
save('<scratch>/out/keyboard-01.txt');
await browser.close();
