import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

const DEV_PASSWORD = parseEnv(
  readFileSync(resolve(__dirname, '..', '.env'), 'utf8'),
).DEV_ACCOUNT_PASSWORD;

async function openCatalog(page: Page) {
  const writes: string[] = [];
  page.on('request', (request) => {
    const { pathname } = new URL(request.url());
    if (request.method() !== 'GET' && pathname.startsWith('/api/v1/admin/'))
      writes.push(`${request.method()} ${pathname}`);
  });
  await page.goto('/admin/login');
  await page.getByLabel('Email').fill('admin@dev.poke');
  await page.getByLabel('Password').fill(DEV_PASSWORD ?? '');
  await page.locator('main form button[type="submit"]').click();
  await page.waitForURL(/\/admin$/);
  await page
    .getByRole('navigation', { name: 'Admin' })
    .getByRole('link', { name: 'Catalog' })
    .click();
  await expect(page.locator('tr[data-ingredient]').first()).toBeVisible();
  return writes;
}

async function fillIngredient(page: Page, slug: string) {
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Slug').fill(slug);
  await dialog.getByLabel('Name in English').fill('Yuzu pearls');
  await dialog.getByLabel('Name in Vietnamese').fill('Trân châu yuzu');
  await dialog.getByLabel('kcal per portion').fill('30');
  await dialog.getByLabel('Price in đồng').fill('8000');
  await dialog.getByLabel('Grams per portion').fill('20');
  return dialog;
}

test.describe('the admin catalog', () => {
  test('a taken slug keeps the dialog open, every typed value, and focus on the slug field', async ({
    page,
  }) => {
    const writes = await openCatalog(page);
    await page.getByRole('button', { name: 'New ingredient' }).click();
    const dialog = await fillIngredient(page, 'edamame');
    await dialog.getByRole('button', { name: 'Save' }).click();
    const slug = dialog.getByLabel('Slug');
    await expect(slug).toHaveAttribute('aria-invalid', 'true');
    await expect(slug).toBeFocused();
    await expect(dialog).toContainText('This slug is in use. Choose another.');
    expect([
      await slug.inputValue(),
      await dialog.getByLabel('Name in English').inputValue(),
      await dialog.getByLabel('Price in đồng').inputValue(),
    ]).toEqual(['edamame', 'Yuzu pearls', '8000']);
    expect(writes).toEqual(['POST /api/v1/admin/ingredients']);
  });

  test("a save puts focus on the row's name, a double click writes once, and an archive asks on Keep it", async ({
    page,
  }, testInfo) => {
    const writes = await openCatalog(page);
    const slug = `e2e-pearls-${String(testInfo.repeatEachIndex)}-${Date.now().toString(36)}`;
    await page.getByRole('button', { name: 'New ingredient' }).click();
    await (await fillIngredient(page, slug)).getByRole('button', { name: 'Save' }).click();
    const row = page.locator(`tr[data-ingredient="${slug}"]`);
    await expect(row.getByRole('rowheader')).toBeFocused();

    await row.getByRole('button', { name: 'Edit' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Price in đồng').fill('9000');
    await dialog.getByRole('button', { name: 'Save' }).dblclick();
    await expect(row).toContainText('9,000');
    await expect(row.getByRole('rowheader')).toBeFocused();

    await row.getByRole('button', { name: 'Archive' }).click();
    await expect(dialog.getByRole('button', { name: 'Keep it' })).toBeFocused();
    await dialog.getByRole('button', { name: 'Archive' }).click();
    await expect(row).toContainText('Archived');
    await expect(row.getByRole('rowheader')).toBeFocused();
    expect(writes.map((write) => write.replace(/\/[0-9a-f-]{36}/, '/:id'))).toEqual([
      'POST /api/v1/admin/ingredients',
      'PATCH /api/v1/admin/ingredients/:id',
      'POST /api/v1/admin/ingredients/:id/archive',
    ]);
  });

  test("the recipe editor's kcal follows the portions as they are typed", async ({ page }) => {
    const writes = await openCatalog(page);
    await page
      .locator('li[data-product="classic-salmon"]')
      .getByRole('button', { name: 'Edit recipe' })
      .click();
    const dialog = page.getByRole('dialog');
    const kcal = dialog.locator('output');
    await expect(kcal).toHaveText(/^843\skcal$/);
    await dialog.getByLabel('Salmon', { exact: true }).fill('1');
    await expect(kcal).toHaveText(/^663\skcal$/);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    expect(writes).toEqual([]);
  });
});
