import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures';

const SUGGEST = '/api/v1/ai/bowl-suggestions';
const isSuggest = (url: URL) => url.pathname === SUGGEST;

interface ListedOrder {
  id: string;
  totalKcal: number;
}

interface Ingredient {
  id: string;
  slug: string;
  nameEn: string;
  nameVi: string;
}

interface Answer {
  suggestions: { items: { ingredientId: string; portions: number }[]; kcal: number }[];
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

interface PanelState {
  said: string;
  cards: number[];
}

async function recordStates(panel: Locator) {
  await panel.evaluate((section) => {
    const region = section.querySelector('[role="status"]');
    const states: PanelState[] = [];
    Object.assign(window, { states });
    const now = (): PanelState => ({
      said: region?.textContent ?? '',
      cards: [...section.querySelectorAll('[data-testid="suggestion"]')].map(
        (card) => card.querySelectorAll('li[data-slug]').length,
      ),
    });
    let last = JSON.stringify(now());
    new MutationObserver((records) => {
      const state = now();
      const seen = JSON.stringify(state);
      if (seen === last && !records.some(({ target }) => region?.contains(target))) return;
      last = seen;
      states.push(state);
    }).observe(section, { childList: true, characterData: true, subtree: true });
  });
  return () => panel.page().evaluate(() => (window as unknown as { states: PanelState[] }).states);
}

function brokenLayout(section: HTMLElement) {
  const split: string[] = [];
  const walker = document.createTreeWalker(section, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent ?? '';
    for (const word of text.matchAll(/[^ \n]+/g)) {
      const range = document.createRange();
      range.setStart(node, word.index);
      range.setEnd(node, word.index + word[0].length);
      const lines = new Set([...range.getClientRects()].map((rect) => Math.round(rect.bottom)));
      if (lines.size > 1) split.push(word[0]);
    }
  }
  const outside = [...section.querySelectorAll<HTMLElement>('*')]
    .filter((element) => {
      const box = (element.parentElement?.closest('li') ?? section).getBoundingClientRect();
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && (rect.right > box.right + 0.5 || rect.left < box.left - 0.5);
    })
    .map((element) => `${element.tagName} ${element.textContent.slice(0, 30)}`);
  const page = document.documentElement;
  return { split, outside, sideways: page.scrollWidth - page.clientWidth };
}

test.describe(
  'AI bowl suggestions in the builder',
  { annotation: { type: 'allure.label.feature', description: 'AI suggestions' } },
  () => {
    test('by keyboard alone, 700 kcal gives fallback bowls of 660-740 kcal; the second card draws its own items and its button loads them, replacing the bowl being built, at its kcal, and its order shows that totalKcal in the admin tab', async ({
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
      const answered = page.waitForResponse((response) => isSuggest(new URL(response.url())));
      await page.keyboard.press('Enter');
      const answer = (await (await answered).json()) as Answer;

      const cards = panel.getByTestId('suggestion');
      await expect(panel.getByRole('status')).toHaveText(/^Suggestions for 700\u00a0kcal: [123]$/);
      expect(await said()).toEqual(['Finding bowls…', await panel.getByRole('status').innerText()]);
      await expect(cards.locator('[data-field="fallback"]')).toHaveText(
        Array(await cards.count()).fill('Chosen by our kitchen’s rules'),
      );
      await expect(
        panel.getByText('“Use this bowl” replaces the bowl you are building.'),
      ).toBeVisible();
      const kcalOf = async (card: Locator) =>
        Number((await card.locator('[data-field="kcal"]').innerText()).replace(/\D/g, ''));
      const first = await kcalOf(cards.first());
      expect(first).toBeGreaterThanOrEqual(660);
      expect(first).toBeLessThanOrEqual(740);
      expect(await cards.count()).toBeGreaterThan(1);
      const second = cards.nth(1);
      const kcal = await kcalOf(second);
      const chosen = answer.suggestions[1];
      expect(kcal).toBe(chosen?.kcal);

      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
      await expect(second.getByRole('button', { name: /^Use this bowl: / })).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(summary.locator('[data-field="kcal"]')).toHaveText(
        await second.locator('[data-field="kcal"]').innerText(),
      );
      const catalog = (await (
        await page.request.get('/api/v1/ingredients')
      ).json()) as Ingredient[];
      const slugs = new Map(catalog.map(({ id, slug }) => [id, slug]));
      const items = second.locator('li[data-slug]');
      for (const [language, name] of [
        ['vi', 'nameVi'],
        ['en', 'nameEn'],
      ] as const) {
        await page
          .getByRole('group', { name: /Language|Ngôn ngữ/ })
          .getByRole('button', { name: language })
          .click();
        await expect(items).toHaveText(
          chosen?.items.map(
            ({ ingredientId, portions }) =>
              `${catalog.find(({ id }) => id === ingredientId)?.[name] ?? ''}${portions > 1 ? ` ×${String(portions)}` : ''}`,
          ) ?? [],
        );
      }
      expect(
        await items.evaluateAll((rows) => rows.map((row) => (row as HTMLElement).dataset.slug)),
      ).toEqual(chosen?.items.map(({ ingredientId }) => slugs.get(ingredientId)));
      const loaded = await page
        .locator('li[data-slug]:has([data-field="portions"])')
        .evaluateAll((rows) =>
          rows.map((row) => [
            (row as HTMLElement).dataset.slug,
            Number(row.querySelector('[data-field="portions"]')?.textContent),
          ]),
        );
      expect(loaded.sort()).toEqual(
        chosen?.items
          .map(({ ingredientId, portions }) => [slugs.get(ingredientId), portions])
          .sort(),
      );
      const before = await said();
      await toggle.click();
      await toggle.click();
      expect(await said()).toEqual(before);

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

    test('an answer whose ingredients the page knows reads nothing more; one that names an ingredient added after the page loaded reads the ingredients once, during which a press sends nothing, offers that card whole and loads what it shows, and offers no card that is still unknown; a reload of the builder reads the ingredients once', async ({
      page,
      shop,
    }) => {
      await page.goto('/');
      await shop.startDemo();
      const catalog = (await (
        await page.request.get('/api/v1/ingredients')
      ).json()) as Ingredient[];
      const [first, second, added] = catalog;
      let served = catalog.filter((ingredient) => ingredient !== added);
      let reads = 0;
      let held: Promise<unknown> = Promise.resolve();
      await page.route(
        (url) => url.pathname === '/api/v1/ingredients',
        async (route) => {
          reads += 1;
          await held;
          await route.fulfill({ json: served });
        },
      );
      const panel = await openPanel(page);
      await expect(page.locator('[data-category] li[data-slug]')).toHaveCount(served.length);
      served = catalog;
      reads = 0;
      const bowl = (name: string, ids: (string | undefined)[]) => ({
        name,
        reason: 'Fresh today.',
        items: ids.map((ingredientId) => ({ ingredientId, portions: 1 })),
        kcal: 640,
        priceVnd: 120_000,
      });
      const answers = [
        { source: 'model', suggestions: [bowl('Known bowl', [first?.id, second?.id])] },
        {
          source: 'model',
          suggestions: [
            bowl('Gone bowl', [first?.id, '00000000-0000-4000-8000-000000000999']),
            bowl('New bowl', [first?.id, added?.id]),
          ],
        },
      ];
      let asked = 0;
      await page.route(isSuggest, (route) => {
        asked += 1;
        return route.fulfill({ json: answers.shift() });
      });
      const said = await recordAnnouncements(panel);
      const ask = panel.getByRole('button', { name: 'Show suggestions' });
      const found = 'Suggestions for 600\u00a0kcal: 1';

      await ask.click();
      await expect(panel.getByRole('heading', { name: 'Known bowl' })).toBeVisible();
      expect(reads).toBe(0);
      const reread = Promise.withResolvers<undefined>();
      held = reread.promise;
      await ask.click();
      await expect.poll(() => reads).toBe(1);
      await ask.evaluate((button) => {
        (button as HTMLButtonElement).click();
        (button as HTMLButtonElement).click();
      });
      reread.resolve(undefined);
      await expect(panel.getByRole('heading', { name: 'New bowl' })).toBeVisible();
      await expect(panel.getByTestId('suggestion')).toHaveCount(1);
      await expect(panel.getByTestId('suggestion').locator('li[data-slug]')).toHaveText([
        first?.nameEn ?? '',
        added?.nameEn ?? '',
      ]);
      expect(reads).toBe(1);
      expect(asked).toBe(2);
      expect(await said()).toEqual(['Finding bowls…', found, 'Finding bowls…', found]);
      await panel.getByRole('button', { name: 'Use this bowl: New bowl' }).click();
      await expect(
        page.locator(`li[data-slug="${added?.slug ?? ''}"] [data-field="portions"]`),
      ).toHaveText('1');
      await expect(page.getByTestId('unknown-ingredient')).toHaveCount(0);

      const catalogRead = page.waitForResponse(
        (response) => new URL(response.url()).pathname === '/api/v1/ingredients',
      );
      await page.route(
        (url) => url.pathname === '/api/v1/auth/refresh',
        async (route) => {
          await catalogRead;
          await route.continue();
        },
      );
      reads = 0;
      await page.reload();
      await expect(page.getByRole('button', { name: 'Suggest bowls for my target' })).toBeVisible();
      await page.waitForTimeout(1_000);
      expect(reads).toBe(1);
    });

    test('a press while the builder still waits for its first read of the ingredients: the panel says it is finding bowls with no card, then how many it found with every card whole, each once, and the builder shows every row', async ({
      page,
      shop,
    }) => {
      await page.goto('/');
      await shop.startDemo();
      const catalog = (await (
        await page.request.get('/api/v1/ingredients')
      ).json()) as Ingredient[];
      const firstRead = Promise.withResolvers<undefined>();
      let reads = 0;
      await page.route(
        (url) => url.pathname === '/api/v1/ingredients',
        async (route) => {
          reads += 1;
          if (reads === 1) await firstRead.promise;
          await route.continue();
        },
      );
      const answered = page.waitForResponse((response) => isSuggest(new URL(response.url())));
      const panel = await openPanel(page);
      await expect.poll(() => reads).toBe(1);
      const states = await recordStates(panel);
      await panel.getByRole('button', { name: 'Show suggestions' }).click();
      const answer = (await (await answered).json()) as Answer;
      await expect(page.getByText('Loading the ingredients…')).toBeVisible();
      firstRead.resolve(undefined);

      expect(answer.suggestions.length).toBeGreaterThan(0);
      const found = `Suggestions for 600\u00a0kcal: ${String(answer.suggestions.length)}`;
      await expect(panel.getByRole('status')).toHaveText(found);
      await expect(panel.getByTestId('suggestion')).toHaveCount(answer.suggestions.length);
      await expect(page.locator('[data-category] li[data-slug]')).toHaveCount(catalog.length);
      expect(await states()).toEqual([
        { said: 'Finding bowls…', cards: [] },
        { said: found, cards: answer.suggestions.map(({ items }) => items.length) },
      ]);
    });

    test('a request carries the chosen target, diet and locale; a double press sends one; a changed choice hides the cards and a language switch keeps them, sending none; a network failure is not retried', async ({
      page,
      shop,
    }) => {
      await page.goto('/');
      await shop.startDemo();
      const panel = await openPanel(page);
      const sent: unknown[] = [];
      const card = {
        name: 'Sunny tofu',
        reason: 'Light and green.',
        items: [],
        kcal: 612,
        priceVnd: 99_000,
      };
      await page.route(isSuggest, (route) => {
        sent.push(route.request().postDataJSON());
        return sent.length === 3
          ? route.abort('connectionreset')
          : route.fulfill({ json: { source: 'model', suggestions: [card] } });
      });
      await panel.getByRole('button', { name: 'Vegan' }).click();

      await panel.getByRole('button', { name: 'Show suggestions' }).evaluate((button) => {
        (button as HTMLButtonElement).click();
        (button as HTMLButtonElement).click();
      });
      await expect(panel.getByTestId('suggestion')).toHaveCount(1);
      const said = await recordAnnouncements(panel);
      const noSeafood = panel.getByRole('button', { name: 'No seafood' });
      await noSeafood.click();
      await expect(panel.getByTestId('suggestion')).toHaveCount(0);
      await panel.getByLabel('Calorie target').press('ArrowRight');
      await panel.getByLabel('Calorie target').press('ArrowLeft');
      await noSeafood.click();
      await expect(panel.getByTestId('suggestion')).toHaveCount(1);
      expect(await said()).toEqual([
        'You changed the target or the diet. Press “Show suggestions” for bowls that fit.',
        'Suggestions for 600\u00a0kcal: 1',
      ]);
      await page
        .getByRole('group', { name: 'Language' })
        .getByRole('button', { name: 'vi' })
        .click();
      await expect(panel.getByRole('button', { name: 'Xem gợi ý' })).toBeVisible();
      const otherLanguage = panel.getByText(
        'Các gợi ý này bằng tiếng Anh. Bấm “Xem gợi ý” để hỏi lại bằng tiếng Việt.',
      );
      await expect(otherLanguage).toBeVisible();
      await expect(panel.getByRole('heading', { name: 'Sunny tofu' })).toHaveAttribute(
        'lang',
        'en',
      );
      await page.waitForTimeout(1_000);
      expect(sent).toEqual([{ targetKcal: 600, diet: ['vegan'], locale: 'en' }]);

      await panel.getByRole('button', { name: 'Xem gợi ý' }).click();
      await expect.poll(() => sent.length).toBe(2);
      await expect(panel.getByRole('status')).toHaveText('Gợi ý cho 600\u00a0kcal: 1');
      await expect(otherLanguage).toHaveCount(0);
      await panel.getByRole('button', { name: 'Xem gợi ý' }).click();
      await expect(panel.getByRole('status')).toHaveText('Đã có lỗi xảy ra. Vui lòng thử lại.');
      await page.waitForTimeout(2_000);
      expect(sent).toEqual([
        { targetKcal: 600, diet: ['vegan'], locale: 'en' },
        { targetKcal: 600, diet: ['vegan'], locale: 'vi' },
        { targetKcal: 600, diet: ['vegan'], locale: 'vi' },
      ]);
    });

    test('an answer that arrives while the panel is closed is said when it arrives, and not again when the panel opens; the closed panel ends at its toggle, before and after the answer', async ({
      page,
      shop,
    }) => {
      await page.goto('/');
      await shop.startDemo();
      const panel = await openPanel(page);
      const held = Promise.withResolvers<undefined>();
      await page.route(isSuggest, async (route) => {
        await held.promise;
        await route.fulfill({
          json: {
            source: 'model',
            suggestions: [
              { name: 'Sunny tofu', reason: 'Light.', items: [], kcal: 612, priceVnd: 99_000 },
            ],
          },
        });
      });
      const said = await recordAnnouncements(panel);
      const toggle = panel.getByRole('button', { name: 'Suggest bowls for my target' });
      const found = 'Suggestions for 600\u00a0kcal: 1';
      const spaceUnderToggle = () =>
        toggle.evaluate((button) => {
          const box = button.parentElement ?? button;
          const { paddingBottom, borderBottomWidth } = getComputedStyle(box);
          return Math.round(
            box.getBoundingClientRect().bottom -
              parseFloat(paddingBottom) -
              parseFloat(borderBottomWidth) -
              button.getBoundingClientRect().bottom,
          );
        });

      await panel.getByRole('button', { name: 'Show suggestions' }).click();
      await expect(panel.getByRole('status')).toHaveText('Finding bowls…');
      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      expect(await spaceUnderToggle()).toBe(0);
      held.resolve(undefined);
      await expect(panel.getByRole('status')).toHaveText(found);
      expect(await spaceUnderToggle()).toBe(0);
      await expect(panel.getByTestId('suggestion')).toHaveCount(0);
      expect(await said()).toEqual(['Finding bowls…', found]);
      await toggle.click();
      await expect(panel.getByTestId('suggestion')).toHaveCount(1);
      await expect(panel.getByRole('status')).toHaveText(found);
      expect(await said()).toEqual(['Finding bowls…', found]);
    });

    test('at 320 px and 200 % text, in English and Vietnamese, with every ingredient of the catalog on the cards and a ×2 on each, no word in the panel or its cards splits, nothing sticks out, and the page does not scroll sideways', async ({
      page,
      shop,
    }) => {
      await page.goto('/');
      await shop.startDemo();
      const panel = await openPanel(page);
      const catalog = (await (
        await page.request.get('/api/v1/ingredients')
      ).json()) as Ingredient[];
      const bowl = (name: string, part: number) => ({
        name,
        reason: '700 kcal, for a 700 kcal target.',
        items: catalog
          .filter((_, index) => index % 3 === part)
          .map(({ id }, index) => ({ ingredientId: id, portions: index === 0 ? 2 : 1 })),
        kcal: 700,
        priceVnd: 182_000,
      });
      await page.route(isSuggest, (route) =>
        route.fulfill({
          json: {
            source: 'fallback',
            suggestions: [
              bowl('Salmon bowl', 0),
              bowl('Shrimp & Tofu bowl', 1),
              bowl('Tuna bowl', 2),
            ],
          },
        }),
      );
      await page.setViewportSize({ width: 320, height: 844 });
      await panel.getByRole('button', { name: 'Vegan' }).click();
      const seen: Record<string, unknown> = {};
      for (const language of ['en', 'vi']) {
        await page.evaluate(() => {
          document.documentElement.style.fontSize = '';
        });
        await page
          .getByRole('group', { name: /Language|Ngôn ngữ/ })
          .getByRole('button', { name: language })
          .click();
        await panel.locator('[data-action="ask"]').click();
        await expect(panel.getByTestId('suggestion')).toHaveCount(3);
        await page.evaluate(() => {
          document.documentElement.style.fontSize = '200%';
        });
        seen[language] = await panel.evaluate(brokenLayout);
      }
      expect(seen).toEqual({
        en: { split: [], outside: [], sideways: 0 },
        vi: { split: [], outside: [], sideways: 0 },
      });
    });
  },
);
