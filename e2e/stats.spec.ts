import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';
import { expect, test } from './fixtures';

const DEV_PASSWORD = parseEnv(
  readFileSync(resolve(__dirname, '..', '.env'), 'utf8'),
).DEV_ACCOUNT_PASSWORD;

interface Stats {
  revenueByDay: { day: string; revenueVnd: number }[];
  ordersByStatus: Record<string, number>;
}

test.describe(
  'the statistics dashboard',
  { annotation: { type: 'allure.label.feature', description: 'Admin statistics' } },
  () => {
    test('the real admin opens it from the admin navigation and sees the API’s revenue and delivered count for the last 30 days', async ({
      page,
    }) => {
      await page.goto('/admin/login');
      await page.getByLabel('Email').fill('admin@dev.poke');
      await page.getByLabel('Password').fill(DEV_PASSWORD ?? '');
      const login = page.waitForResponse(
        (response) => new URL(response.url()).pathname === '/api/v1/auth/login',
      );
      await page.locator('main form button[type="submit"]').click();
      const { accessToken } = (await (await login).json()) as { accessToken: string };
      await page.waitForURL(/\/admin$/);
      await page
        .getByRole('navigation', { name: 'Admin' })
        .getByRole('link', { name: 'Statistics' })
        .click();
      await expect(page.getByRole('heading', { name: 'Revenue per day' })).toBeVisible();

      const from = await page.getByLabel('From').inputValue();
      const to = await page.getByLabel('To').inputValue();
      const answer = await page.evaluate(
        async ({ path, accessToken }) => {
          const response = await fetch(path, {
            headers: { authorization: `Bearer ${accessToken}` },
          });
          return { status: response.status, body: (await response.json()) as unknown };
        },
        { path: `/api/v1/admin/stats?from=${from}&to=${to}`, accessToken },
      );
      expect(answer.status).toBe(200);
      const stats = answer.body as Stats;
      expect(stats.revenueByDay).toHaveLength(30);
      const revenue = stats.revenueByDay.reduce((sum, day) => sum + day.revenueVnd, 0);
      expect(revenue).toBeGreaterThan(0);

      await expect(page.locator('dt', { hasText: /^Revenue$/ }).locator('+ dd')).toHaveText(
        `${new Intl.NumberFormat('en').format(revenue)}\u00a0₫`,
      );
      const delivered = page.locator('li', { hasText: /^Delivered/ });
      await expect(delivered).toContainText(String(stats.ordersByStatus.DELIVERED));
      await expect(
        page.getByRole('table', { name: 'Revenue per day' }).getByRole('row'),
      ).toHaveCount(31);
    });
  },
);
