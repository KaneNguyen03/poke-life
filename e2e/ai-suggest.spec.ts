import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures';

const SUGGEST = '/api/v1/ai/bowl-suggestions';
const isSuggest = (url: URL) => url.pathname === SUGGEST;

interface ListedOrder {
  id: string;
  totalKcal: number;
}

async function openPanel(page: Page) {
  await page.getByRole('banner').getByRole('link', { name: 'Build a bowl' }).click();
  const panel = page.getByTestId('ai-suggest');
  await panel.getByRole('button', { name: 'Suggest bowls for my target' }).click();
  return panel;
}

async function recordAnnouncements(panel: Locator) {
  await panel.getByRole('status').evaluate((region) => {
    const said: string[] = [];
    Object.assign(window, { said });
    new MutationObserver(() => said.push(region.textContent)).observe(region, {
      childList: true,
      characterData: true,
      subtree: true,
    });
  });
  return () => panel.page().evaluate(() => (window as unknown as { said: string[] }).said);
}

test.describe(
  'AI bowl suggestions in the builder',
  { annotation: { type: 'allure.label.feature', description: 'AI suggestions' } },
  () => {
    test('by keyboard alone, 700 kcal gives fallback bowls of 660-740 kcal; the first replaces the bowl being built at the card’s kcal, and its order shows that totalKcal in the admin tab', async ({
      page,
      shop,
    }) => {
      await page.goto('/');
      await shop.startDemo();
      const summary = await shop.buildBowl(['edamame']);
      const toggle = page.getByRole('button', { name: 'Suggest bowls for my target' });
      await toggle.focus();
      await page.keyboard.press('Enter');
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      const panel = page.getByTestId('ai-suggest');
      const said = await recordAnnouncements(panel);
      await page.keyboard.press('Tab');
      const slider = panel.getByLabel('Calorie target');
      await expect(slider).toBeFocused();
      await expect(slider).toHaveCSS('outline-width', '3px');
      await expect(slider).toHaveCSS('outline-style', 'solid');
      for (let step = 0; step < 4; step += 1) await page.keyboard.press('ArrowRight');
      await expect(slider).toHaveValue('700');
      await expect(slider).toHaveAttribute('aria-valuetext', '700\u00a0kcal');
      for (let step = 0; step < 4; step += 1) await page.keyboard.press('Tab');
      await expect(panel.getByRole('button', { name: 'Show suggestions' })).toBeFocused();
      await page.keyboard.press('Enter');

      const cards = panel.getByTestId('suggestion');
      await expect(panel.getByRole('status')).toHaveText(/^Suggestions for 700\u00a0kcal: [123]$/);
      expect(await said()).toEqual(['Finding bowls…', await panel.getByRole('status').innerText()]);
      await expect(cards.locator('[data-field="fallback"]')).toHaveText(
        Array(await cards.count()).fill('Chosen by our kitchen’s rules'),
      );
      await expect(
        panel.getByText('“Use this bowl” replaces the bowl you are building.'),
      ).toBeVisible();
      const first = cards.first();
      const kcalText = await first.locator('[data-field="kcal"]').innerText();
      const kcal = Number(kcalText.replace(/\D/g, ''));
      expect(kcal).toBeGreaterThanOrEqual(660);
      expect(kcal).toBeLessThanOrEqual(740);

      await page.keyboard.press('Tab');
      await expect(first.getByRole('button', { name: /^Use this bowl: / })).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(summary.locator('[data-field="kcal"]')).toHaveText(kcalText);
      await toggle.click();
      await toggle.click();
      expect(await said()).toHaveLength(2);

      await shop.addToCart();
      const orderId = await shop.checkOut('cash');
      const { adminGet } = await shop.openAdminView();
      const placed = await adminGet('/api/v1/admin/orders?status=PLACED');
      expect((placed.body as ListedOrder[]).find((order) => order.id === orderId)?.totalKcal).toBe(
        kcal,
      );
    });

    test('the 4th request in a minute shows the rate-limit message once, keeps the target and diet, and is not retried', async ({
      page,
      shop,
    }) => {
      await page.goto('/');
      await shop.startDemo();
      const panel = await openPanel(page);
      await panel.getByLabel('Calorie target').focus();
      for (let step = 0; step < 8; step += 1) await page.keyboard.press('ArrowRight');
      await panel.getByRole('button', { name: 'Vegan' }).click();
      const statuses: number[] = [];
      page.on('response', (response) => {
        if (isSuggest(new URL(response.url()))) statuses.push(response.status());
      });
      const ask = panel.getByRole('button', { name: 'Show suggestions' });
      for (let request = 1; request <= 3; request += 1) {
        await ask.click();
        await expect.poll(() => statuses.length).toBe(request);
        await expect(panel.getByRole('status')).toHaveText(/^Suggestions for 800\u00a0kcal: /);
      }
      const said = await recordAnnouncements(panel);
      await ask.click();

      const limit =
        'You have asked for suggestions too often. Wait a minute, then ask again; there is a daily limit too. Your choices are kept.';
      await expect(panel.getByRole('status')).toHaveText(limit);
      await page.waitForTimeout(2_000);
      expect(statuses).toEqual([200, 200, 200, 429]);
      expect(await said()).toEqual(['Finding bowls…', limit]);
      await expect(panel.getByLabel('Calorie target')).toHaveValue('800');
      await expect(panel.getByRole('button', { name: 'Vegan' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    });

    test('an empty answer says that no bowl fits, a model answer has no fallback badge, and a signed-out visitor is asked to sign in', async ({
      page,
      shop,
    }) => {
      await page.goto('/build');
      const signedOut = page.getByTestId('ai-suggest');
      await expect(signedOut).toContainText(
        'Sign in or try the demo to get bowls suggested for your calorie target.',
      );
      await expect(signedOut.getByRole('link', { name: 'Sign in' })).toHaveAttribute(
        'href',
        '/login',
      );
      await expect(signedOut.getByRole('slider')).toHaveCount(0);

      await page.goto('/');
      await shop.startDemo();
      const panel = await openPanel(page);
      const answers = [
        { source: 'fallback', suggestions: [] },
        {
          source: 'model',
          suggestions: [
            {
              name: 'Sunny tofu',
              reason: 'Light and green.',
              items: [],
              kcal: 612,
              priceVnd: 99_000,
            },
          ],
        },
      ];
      await page.route(isSuggest, (route) => route.fulfill({ json: answers.shift() }));
      const said = await recordAnnouncements(panel);
      const ask = panel.getByRole('button', { name: 'Show suggestions' });

      await ask.click();
      const empty =
        'No bowl on the menu fits 600\u00a0kcal with this diet right now. Try another target or diet.';
      await expect(panel.getByRole('status')).toHaveText(empty);
      await expect(panel.getByTestId('suggestion')).toHaveCount(0);
      await ask.click();
      await expect(panel.getByTestId('suggestion')).toHaveCount(1);
      await expect(panel.locator('[data-field="kcal"]')).toHaveText('612\u00a0kcal');
      await expect(panel.locator('[data-field="price"]')).toHaveText('99,000\u00a0₫');
      await expect(panel.locator('[data-field="fallback"]')).toHaveCount(0);
      expect(await said()).toEqual([
        'Finding bowls…',
        empty,
        'Finding bowls…',
        'Suggestions for 600\u00a0kcal: 1',
      ]);
    });
  },
);
