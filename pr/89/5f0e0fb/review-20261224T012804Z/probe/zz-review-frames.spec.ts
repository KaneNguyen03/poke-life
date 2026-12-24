import { appendFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

const OUT = process.env.REVIEW_FRAMES_OUT ?? '/dev/null';
const log = (what: string) => appendFileSync(OUT, `${what}\n`);

const isSuggest = (url: URL) => url.pathname === '/api/v1/ai/bowl-suggestions';

interface Answer {
  suggestions: { items: unknown[] }[];
}

async function openPanel(page: Page) {
  await page.getByRole('banner').getByRole('link', { name: 'Build a bowl' }).click();
  const panel = page.getByTestId('ai-suggest');
  await panel.getByRole('button', { name: 'Suggest bowls for my target' }).click();
  return panel;
}

test('review probe: every painted frame and every observer batch of the panel in the early-press test', async ({
  page,
  shop,
}) => {
  await page.addInitScript(() => {
    const painted: string[] = [];
    const batches: string[] = [];
    Object.assign(window, { painted, batches });
    const state = () => {
      const section = document.querySelector('[data-testid="ai-suggest"]');
      if (!section) return null;
      const region = section.querySelector('[role="status"]');
      return JSON.stringify({
        said: region ? region.textContent : null,
        cards: [...section.querySelectorAll('[data-testid="suggestion"]')].map(
          (card) => card.querySelectorAll('li[data-slug]').length,
        ),
      });
    };
    let lastFrame = '';
    const sample = () => {
      const s = state();
      if (s && s !== lastFrame) {
        lastFrame = s;
        painted.push(s);
      }
      requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
    let lastBatch = '';
    new MutationObserver(() => {
      const s = state();
      if (s && s !== lastBatch) {
        lastBatch = s;
        batches.push(s);
      }
    }).observe(document, { childList: true, characterData: true, subtree: true });
  });
  await page.goto('/');
  await shop.startDemo();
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
  await panel.getByRole('button', { name: 'Show suggestions' }).click();
  const answer = (await (await answered).json()) as Answer;
  await expect(page.getByText('Loading the ingredients…')).toBeVisible();
  firstRead.resolve(undefined);
  const found = `Suggestions for 600\u00a0kcal: ${String(answer.suggestions.length)}`;
  await expect(panel.getByRole('status')).toHaveText(found);
  await page.waitForTimeout(500);
  const seen = await page.evaluate(() => ({
    frames: (window as unknown as { painted: string[] }).painted,
    batches: (window as unknown as { batches: string[] }).batches,
  }));
  log(`observer batches (any change in the document):\n  ${seen.batches.join('\n  ')}`);
  log(`painted frames:\n  ${seen.frames.join('\n  ')}`);
});
