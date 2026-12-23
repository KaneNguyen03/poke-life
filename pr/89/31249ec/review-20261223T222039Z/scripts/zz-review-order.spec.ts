import { appendFileSync } from 'node:fs';
import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures';

const OUT = process.env.REVIEW_ORDER_OUT ?? '/dev/null';
const t0 = Date.now();
const log = (what: string) => appendFileSync(OUT, `${String(Date.now() - t0).padStart(6)} ms  ${what}\n`);

const SUGGEST = '/api/v1/ai/bowl-suggestions';
const isSuggest = (url: URL) => url.pathname === SUGGEST;

interface Ingredient {
  id: string;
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

test('review probe: order of events in the early-press test', async ({ page, shop }) => {
  await page.addInitScript(() => {
    const seen: string[] = [];
    Object.assign(window, { seen });
    let last = '';
    const snap = () => {
      const status = document.querySelector('[data-testid="ai-suggest"] [role="status"]');
      const builder = [...document.querySelectorAll('main p[role="status"]')].filter(
        (p) => !p.closest('[data-testid="ai-suggest"]'),
      );
      const cards = [...document.querySelectorAll('[data-testid="suggestion"]')];
      const state = JSON.stringify({
        panelStatus: status ? status.textContent : null,
        builderLine: builder.map((p) => p.textContent).join(' | '),
        rows: document.querySelectorAll('[data-category] li[data-slug]').length,
        cards: cards.length,
        cardItems: cards.map((c) => c.querySelectorAll('li[data-slug]').length),
      });
      if (state !== last) {
        last = state;
        seen.push(`${String(Date.now())} ${state}`);
      }
    };
    new MutationObserver(snap).observe(document, {
      childList: true,
      characterData: true,
      subtree: true,
    });
  });
  await page.goto('/');
  await shop.startDemo();
  const catalog = (await (
    await page.request.get('/api/v1/ingredients')
  ).json()) as Ingredient[];
  log(`catalog has ${String(catalog.length)} ingredients`);
  page.on('request', (r) => {
    const p = new URL(r.url()).pathname;
    if (p === SUGGEST || p === '/api/v1/ingredients') log(`request sent: ${r.method()} ${p}`);
  });
  page.on('response', (r) => {
    const p = new URL(r.url()).pathname;
    if (p === SUGGEST || p === '/api/v1/ingredients') log(`response: ${String(r.status())} ${p}`);
  });
  const firstRead = Promise.withResolvers<undefined>();
  let reads = 0;
  await page.route(
    (url) => url.pathname === '/api/v1/ingredients',
    async (route) => {
      reads += 1;
      log(`read ${String(reads)} intercepted${reads === 1 ? ', held on the gate' : ''}`);
      if (reads === 1) await firstRead.promise;
      log(`read ${String(reads)} continues`);
      await route.continue();
    },
  );
  const answered = page.waitForResponse((response) => isSuggest(new URL(response.url())));
  const panel = await openPanel(page);
  await expect.poll(() => reads).toBe(1);
  log('test: poll saw reads === 1');
  const said = await recordAnnouncements(panel);
  log('test: recorder installed');
  await panel.getByRole('button', { name: 'Show suggestions' }).click();
  log('test: pressed Show suggestions');
  const answer = (await (await answered).json()) as Answer;
  log(`test: answer received, ${String(answer.suggestions.length)} suggestions`);
  await expect(page.getByText('Loading the ingredients…')).toBeVisible();
  log('test: saw "Loading the ingredients…"');
  firstRead.resolve(undefined);
  log('test: released the first read');

  const found = `Suggestions for 600\u00a0kcal: ${String(answer.suggestions.length)}`;
  await expect(panel.getByRole('status')).toHaveText(found);
  log('test: status says found');
  await expect(panel.getByTestId('suggestion')).toHaveCount(answer.suggestions.length);
  await expect(page.locator('[data-category] li[data-slug]')).toHaveCount(catalog.length);
  log('test: cards and builder rows there');
  log(`test recorder: ${JSON.stringify(await said())}`);
  const seen = await page.evaluate(() => (window as unknown as { seen: string[] }).seen);
  for (const line of seen) {
    const [at, ...rest] = line.split(' ');
    log(`page@${String(Number(at) - t0)} ms ${rest.join(' ')}`);
  }
  log(`reads at the end: ${String(reads)}`);
  expect(await said()).toEqual(['Finding bowls…', found]);
});
