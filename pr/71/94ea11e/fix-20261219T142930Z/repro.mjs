import { chromium } from '<repo>/node_modules/playwright/index.mjs';

const [base] = process.argv.slice(2);
const browser = await chromium.launch();
const log = (...parts) => console.log(...parts);

async function admin(locale = 'en') {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  const writes = [];
  page.on('request', (request) => {
    if (request.method() !== 'GET' && request.url().includes('/api/v1/admin/'))
      writes.push(`${request.method()} ${new URL(request.url()).pathname.replace(/[0-9a-f-]{36}/g, ':id')} ${request.postData() ?? ''}`);
  });
  await page.goto(`${base}/admin/login`);
  await page.getByLabel('Email').fill('admin@dev.poke');
  await page.locator('input[type="password"]').fill('poke-dev-password');
  await page.locator('form button[type="submit"]').click();
  await page.waitForURL(/\/admin$/);
  if (locale === 'vi') await page.getByRole('group').getByRole('button', { name: 'VI' }).click();
  await page.goto(`${base}/admin/catalog`);
  await page.locator('tr[data-ingredient]').first().waitFor();
  return { page, writes };
}
const active = (page) =>
  page.evaluate(() => {
    const element = document.activeElement;
    return element ? `${element.tagName.toLowerCase()} "${(element.textContent ?? '').trim().slice(0, 30)}"${element.getAttribute('name') ? ` name=${element.getAttribute('name')}` : ''}` : 'none';
  });
const state = async (page) => {
  const dialog = page.locator('dialog[open]');
  if (!(await dialog.count())) return { open: false, focus: await active(page) };
  return {
    open: true,
    focus: await active(page),
    invalid: await dialog.locator('[aria-invalid="true"]').evaluateAll((els) => els.map((e) => e.getAttribute('name'))),
    fieldMessages: await dialog.locator('p.text-danger:not([role])').allInnerTexts(),
    alerts: await dialog.locator('[role="alert"]').allInnerTexts(),
  };
};

log('## S1. A price typed "45.000" (edit of seaweed salad, stored 12000)');
for (const locale of ['en', 'vi']) {
  const { page, writes } = await admin(locale);
  const row = page.locator('tr[data-ingredient="seaweed-salad"]');
  await row.locator('button').nth(1).click();
  const price = page.locator('dialog[open] input[name="priceVnd"]');
  await price.fill('');
  await price.pressSequentially('45.000');
  const before = writes.length;
  await page.locator('dialog[open] button[type="submit"]').click();
  await page.waitForTimeout(1500);
  log(`${locale}: input "${await price.inputValue().catch(() => '(closed)')}", sent:`, JSON.stringify(writes.slice(before)), '| state:', JSON.stringify(await state(page)));
  log(`${locale}: row now:`, (await row.innerText()).replace(/\s+/g, ' '));
  await page.context().close();
}

const { page, writes } = await admin();
log('## S2 (C6). Enter on cucumber\'s Archive, then Enter again');
await page.locator('tr[data-ingredient="cucumber"]').getByRole('button', { name: 'Archive' }).focus();
await page.keyboard.press('Enter');
await page.locator('dialog[open]').waitFor();
log('focus when the archive dialog opens:', await active(page));
let before = writes.length;
await page.keyboard.press('Enter');
await page.waitForTimeout(1500);
log('requests after the second Enter:', JSON.stringify(writes.slice(before)));
log('cucumber row:', (await page.locator('tr[data-ingredient="cucumber"]').innerText()).replace(/\s+/g, ' '));
if (await page.locator('dialog[open]').count()) await page.keyboard.press('Escape');

log('## S3. The archive dialog of tempura flakes, which Spicy Tuna holds');
await page.locator('tr[data-ingredient="tempura-flakes"]').getByRole('button', { name: 'Archive' }).click();
log('dialog:', (await page.locator('dialog[open]').innerText()).replace(/\s+/g, ' '));
await page.locator('dialog[open]').getByRole('button', { name: 'Archive' }).click();
await page.locator('dialog[open]').waitFor({ state: 'detached' });

log('## S4 (C2). Spicy Tuna\'s recipe saved after tempura flakes was archived (tuna set to 2)');
await page.locator('li[data-product="spicy-tuna"]').getByRole('button', { name: 'Edit recipe' }).click();
const dialog = page.locator('dialog[open]');
await dialog.getByLabel('Tuna', { exact: true }).fill('2');
before = writes.length;
await dialog.getByRole('button', { name: 'Save' }).click();
await page.waitForTimeout(1500);
log('sent:', JSON.stringify(writes.slice(before).map((w) => w.split(' ').slice(0, 2).join(' '))));
log('state:', JSON.stringify(await state(page)));
log('tuna kept:', await dialog.getByLabel('Tuna', { exact: true }).inputValue());
await browser.close();
