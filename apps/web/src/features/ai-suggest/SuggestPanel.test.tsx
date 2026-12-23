import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LOCALES, type BowlSuggestion } from '@poke-life/contracts';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { ApiError } from '../../shared/api/api-error.js';
import { I18nProvider } from '../../shared/i18n/i18n.js';
import type { Locale } from '../../shared/i18n/messages.js';
import { BowlBuilder } from '../bowl-builder/BowlBuilderPage.js';
import { draftReducer } from '../bowl-builder/draft.js';
import { EDAMAME, INGREDIENTS, RICE, SALMON, SHOYU } from '../bowl-builder/test-catalog.js';
import {
  ask,
  SignedOutPanel,
  SuggestPanelView,
  type Answer,
  type PanelView,
} from './SuggestPanel.js';

const RICE_SALMON_SHOYU = [RICE, SALMON, SHOYU].map(({ id }) => ({
  ingredientId: id,
  portions: 1,
}));

const card = (
  name: string,
  kcal: number,
  priceVnd: number,
  items: BowlSuggestion['items'] = RICE_SALMON_SHOYU,
): BowlSuggestion => ({
  name,
  reason: `${String(kcal)} kcal, for a 700 kcal target.`,
  items,
  kcal,
  priceVnd,
});

const answered = (
  source: 'model' | 'fallback',
  suggestions: BowlSuggestion[],
  locale: Locale = 'en',
): Answer => ({
  kind: 'answered',
  asked: { targetKcal: 700, diet: [], locale },
  source,
  suggestions,
});

const THREE = [
  card('Salmon bowl', 465, 90_000),
  card('Tuna bowl', 700, 180_000, [
    { ingredientId: SALMON.id, portions: 1 },
    { ingredientId: RICE.id, portions: 2 },
    { ingredientId: EDAMAME.id, portions: 1 },
  ]),
  card('Tofu bowl', 690, 120_000, [
    { ingredientId: EDAMAME.id, portions: 3 },
    { ingredientId: SHOYU.id, portions: 1 },
  ]),
];

const STATES: Record<string, Partial<PanelView>> = {
  closed: { open: false },
  loading: { answer: { kind: 'loading' } },
  'with cards': { answer: answered('fallback', THREE) },
  'the empty answer': { answer: answered('fallback', []) },
  'the rate limit': { answer: { kind: 'limited' } },
  'an error': { answer: { kind: 'failed' } },
};

const noop = () => undefined;

function panel(state: Partial<PanelView> = {}, locale: Locale = 'en') {
  return renderToStaticMarkup(
    <I18nProvider initialLocale={locale}>
      <SuggestPanelView
        open
        targetKcal={700}
        diet={[]}
        answer={{ kind: 'none' }}
        building={false}
        ingredients={INGREDIENTS}
        onToggle={noop}
        onTarget={noop}
        onDiet={noop}
        onAsk={noop}
        onUse={noop}
        {...state}
      />
    </I18nProvider>,
  );
}

const fields = (html: string, name: string) =>
  [...html.matchAll(new RegExp(`data-field="${name}"[^>]*>([^<]*)<`, 'g'))].map(([, text]) => text);
const statusOf = (html: string) =>
  [...html.matchAll(/<p role="status"[^>]*>([^<]*)<\/p>/g)].map(([, text]) => text);
const solidActions = (html: string) =>
  [...html.matchAll(/<(?:a|button) [^>]*>/g)]
    .map(([tag]) => tag)
    .filter((tag) => /class="([^"]*)"/.exec(tag)?.[1]?.split(' ').includes('bg-brand'))
    .map((tag) => /data-action="([^"]*)"/.exec(tag)?.[1]);
const rowsOf = (html: string) =>
  html
    .split('data-testid="suggestion"')
    .slice(1)
    .map((one) =>
      [
        ...one.matchAll(
          /<li data-slug="([^"]+)"[^>]*><span aria-hidden="true"[^>]*>.*?<svg.*?<\/svg><\/span>(.*?)<\/li>/gs,
        ),
      ].map(([, slug, text]) => [slug, text?.replaceAll('<!-- -->', '')]),
    );
const insideHidden = (html: string, marker: string) => {
  const open: boolean[] = [];
  for (const [, closing, attributes, selfClosing] of html
    .slice(0, html.indexOf(marker))
    .matchAll(/<(\/?)[a-z][^\s/>]*([^>]*?)(\/?)>/g)) {
    if (closing) open.pop();
    else if (!selfClosing) open.push(/\shidden=""/.test(attributes ?? ''));
  }
  return open.includes(true);
};
const localImports = (file: string) =>
  [...readFileSync(file, 'utf8').matchAll(/from '(\.{1,2}\/[^']+)\.js'/g)].flatMap(([, path]) =>
    ['.ts', '.tsx']
      .map((extension) => resolve(dirname(file), `${path ?? ''}${extension}`))
      .filter((candidate) => existsSync(candidate)),
  );
const NAME_IN = { en: 'nameEn', vi: 'nameVi' } as const;
const rowsFromCatalog = (suggestions: readonly BowlSuggestion[], page: Locale) =>
  suggestions.map(({ items }) =>
    items.map(({ ingredientId, portions }) => {
      const ingredient = INGREDIENTS.find(({ id }) => id === ingredientId);
      return [
        ingredient?.slug,
        `${ingredient?.[NAME_IN[page]] ?? ''}${portions > 1 ? ` ×${String(portions)}` : ''}`,
      ];
    }),
  );

describe('the suggestions panel', () => {
  it('imports no module that imports it back', () => {
    const panelFile = fileURLToPath(new URL('./SuggestPanel.tsx', import.meta.url));
    const reached = new Set<string>();
    const queue = localImports(panelFile);
    for (let file = queue.pop(); file !== undefined; file = queue.pop()) {
      if (reached.has(file)) continue;
      reached.add(file);
      queue.push(...localImports(file));
    }

    expect(reached.size).toBeGreaterThan(10);
    expect(reached.has(panelFile)).toBe(false);
  });

  it('shows a card’s kcal and price from the response, not from its items or the target', () => {
    const html = panel({ answer: answered('fallback', [card('Salmon bowl', 999, 123_000)]) });

    expect({ kcal: fields(html, 'kcal'), price: fields(html, 'price') }).toEqual({
      kcal: ['999\u00a0kcal'],
      price: ['123,000\u00a0₫'],
    });
  });

  it('loads a card into the builder, replacing the bowl there, and the builder’s total equals the card’s kcal: rice + salmon + shoyu, 465 kcal', () => {
    const shown = fields(panel({ answer: answered('fallback', THREE) }), 'kcal')[0];
    const building = draftReducer([], { type: 'add', ingredient: EDAMAME });
    const loaded = draftReducer(building, { type: 'load', selection: RICE_SALMON_SHOYU });
    const builder = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <BowlBuilder ingredients={INGREDIENTS} selection={loaded} dispatch={noop} onAdded={noop} />
      </I18nProvider>,
    );

    expect(loaded).toEqual(RICE_SALMON_SHOYU);
    expect(fields(builder, 'kcal')).toEqual([shown]);
    expect(shown).toBe('465\u00a0kcal');
  });

  it('badges every card of a fallback answer with the kitchen’s rules, as a neutral badge, and a model answer with none', () => {
    const fallback = panel({ answer: answered('fallback', THREE) });
    const badges = [...fallback.matchAll(/<span data-field="fallback" class="([^"]*)">([^<]*)</g)];

    expect(badges.map(([, , text]) => text)).toEqual(
      Array(3).fill('Chosen by our kitchen’s rules'),
    );
    expect(badges.every(([, look]) => !look?.includes('danger'))).toBe(true);
    expect(fields(panel({ answer: answered('fallback', THREE) }, 'vi'), 'fallback')).toEqual(
      Array(3).fill('Chọn theo quy tắc của bếp'),
    );
    expect(fields(panel({ answer: answered('model', THREE) }), 'fallback')).toEqual([]);
  });

  it('says plainly that no bowl fits when the answer is empty: no list, no error', () => {
    const html = panel({ answer: answered('fallback', []) });

    expect(statusOf(html)).toEqual([
      'No bowl on the menu fits 700\u00a0kcal with this diet right now. Try another target or diet.',
    ]);
    expect(html).not.toContain('<ul');
    expect(html).not.toContain('text-danger');
  });

  it('turns a 429 into the rate-limit message after one request, and keeps the target and diet chosen', async () => {
    const sent: { path: string; init: RequestInit | undefined }[] = [];
    const limited = await ask(
      {
        request: (path, _parser, init) => {
          sent.push({ path, init });
          return Promise.reject(new ApiError(429, 'RATE_LIMITED'));
        },
      },
      { targetKcal: 700, diet: ['vegan'], locale: 'vi' },
    );
    const html = panel({ answer: limited, targetKcal: 700, diet: ['vegan'] });

    expect(limited).toEqual({ kind: 'limited' });
    expect(sent).toEqual([
      {
        path: '/ai/bowl-suggestions',
        init: { method: 'POST', body: '{"targetKcal":700,"diet":["vegan"],"locale":"vi"}' },
      },
    ]);
    expect(statusOf(html)).toEqual([
      'You have asked for suggestions too often. Wait a minute, then ask again; there is a daily limit too. Your choices are kept.',
    ]);
    expect(html).toMatch(/type="range"[^>]*value="700"/);
    expect(html).toMatch(/aria-pressed="true" data-diet="vegan"/);
  });

  it('shows the generic error for any other failure', async () => {
    const failed = await ask(
      { request: () => Promise.reject(new ApiError(500, 'INTERNAL')) },
      { targetKcal: 700, diet: [], locale: 'en' },
    );

    expect(failed).toEqual({ kind: 'failed' });
    expect(statusOf(panel({ answer: failed }))).toEqual(['Something went wrong. Try again.']);
  });

  it('moves the kcal slider in steps of 25 from 300 to 1,200 and names its value in kcal', () => {
    const slider = /<input[^>]*type="range"[^>]*>/.exec(panel())?.[0] ?? '';

    expect(slider).toMatch(/min="300" max="1200" step="25" aria-valuetext="700\u00a0kcal"/);
    expect(slider).toContain('value="700"');
  });

  it.each(Object.entries(STATES))(
    'leaves "Add to cart" the builder’s one solid action when the panel shows %s',
    (_state, state) => {
      const html = renderToStaticMarkup(
        <I18nProvider initialLocale="en">
          <SuggestPanelView
            open
            targetKcal={700}
            diet={[]}
            answer={{ kind: 'none' }}
            building
            ingredients={INGREDIENTS}
            onToggle={noop}
            onTarget={noop}
            onDiet={noop}
            onAsk={noop}
            onUse={noop}
            {...state}
          />
          <BowlBuilder
            ingredients={INGREDIENTS}
            selection={RICE_SALMON_SHOYU}
            dispatch={noop}
            onAdded={noop}
          />
        </I18nProvider>,
      );

      expect(solidActions(html)).toEqual(['add-to-cart']);
    },
  );

  it('says each answer in one status region, and keeps that region outside every hidden element when the panel closes, so an answer that arrives then is said', () => {
    const cards = panel({ answer: answered('fallback', THREE) });
    const closed = panel({ open: false, answer: answered('fallback', THREE) });

    expect(statusOf(cards)).toEqual(['Suggestions for 700\u00a0kcal: 3']);
    expect(statusOf(panel({ answer: { kind: 'loading' } }))).toEqual(['Finding bowls…']);
    expect(statusOf(closed)).toEqual(['Suggestions for 700\u00a0kcal: 3']);
    expect(insideHidden(closed, '<p role="status"')).toBe(false);
    expect(closed).toMatch(/aria-expanded="false"[^>]*>Suggest bowls for my target</);
    expect(closed).toMatch(/<form hidden=""/);
    expect(closed).not.toContain('data-testid="suggestion"');
  });

  it('shows nothing of its body in a closed panel: the body adds no box, and the status region is visually hidden before and after an answer', () => {
    for (const answer of [
      { kind: 'none' },
      { kind: 'loading' },
      answered('fallback', THREE),
    ] as const) {
      const closed = panel({ open: false, answer });

      expect(closed).toMatch(/aria-controls="([^"]+)".*<div id="\1" class="contents">/s);
      expect(closed).toMatch(/<p role="status" data-answer="\w+" class="sr-only">/);
    }
  });

  it('takes the cards away, says so, and asks nothing when the target or a diet no longer matches what they were asked for', () => {
    const changed =
      'You changed the target or the diet. Press “Show suggestions” for bowls that fit.';

    for (const choices of [{ targetKcal: 450 }, { diet: ['vegan' as const] }]) {
      const html = panel({ answer: answered('fallback', THREE), ...choices });
      expect(statusOf(html)).toEqual([changed]);
      expect(html).not.toContain('data-testid="suggestion"');
      expect(html).not.toContain('data-action="use"');
    }
    expect(statusOf(panel({ answer: answered('fallback', []), targetKcal: 725 }))).toEqual([
      changed,
    ]);
    expect(fields(panel({ answer: answered('fallback', THREE) }), 'kcal')).toHaveLength(3);
  });

  it('offers no card that names an ingredient the page does not know, and counts only the cards it offers', () => {
    const mystery = card('Mystery bowl', 700, 150_000, [
      ...RICE_SALMON_SHOYU,
      { ingredientId: '00000000-0000-4000-8000-000000000999', portions: 1 },
    ]);
    const html = panel({ answer: answered('model', [mystery, ...THREE]) });

    expect(statusOf(html)).toEqual(['Suggestions for 700\u00a0kcal: 3']);
    expect([...html.matchAll(/<h3 [^>]*>([^<]*)</g)].map(([, name]) => name)).toEqual([
      'Salmon bowl',
      'Tuna bowl',
      'Tofu bowl',
    ]);
    expect(statusOf(panel({ answer: answered('model', [mystery]) }))).toEqual([
      'No bowl on the menu fits 700\u00a0kcal with this diet right now. Try another target or diet.',
    ]);
  });

  it('marks the cards’ text with the language it was asked in, and says so in the page’s language after a switch', () => {
    const switched = panel({ answer: answered('model', THREE) }, 'vi');
    const line = 'Các gợi ý này bằng tiếng Anh. Bấm “Xem gợi ý” để hỏi lại bằng tiếng Việt.';

    expect(
      [...switched.matchAll(/<h3 [^>]*lang="(\w+)"[^>]*>Salmon bowl</g)].map(([, lang]) => lang),
    ).toEqual(['en']);
    expect(switched).toMatch(/<p [^>]*lang="en"[^>]*>465 kcal, for a 700 kcal target.</);
    expect(switched).toContain(`>${line}</p>`);
    expect(panel({ answer: answered('model', THREE) }, 'en')).not.toContain(
      'These suggestions are in',
    );
  });

  it.each(LOCALES.flatMap((page) => LOCALES.map((asked) => [page, asked] as const)))(
    'on a page in %s, draws each card’s own items in the answer’s order, named in the page’s language with “×n” for n portions, for cards asked in %s',
    (page, asked) => {
      expect(rowsOf(panel({ answer: answered('fallback', THREE, asked) }, page))).toEqual(
        rowsFromCatalog(THREE, page),
      );
    },
  );

  it('sets the bowl’s name in the display font, and drops a fallback reason that repeats the kcal', () => {
    const html = panel({ answer: answered('fallback', THREE) });
    const first = html.split('data-testid="suggestion"')[1] ?? '';

    expect(first).toMatch(/<h3 [^>]*class="[^"]*font-display[^"]*font-semibold/);
    expect(html).not.toContain('kcal, for a 700 kcal target.');
    expect(panel({ answer: answered('model', THREE) })).toContain(
      '465 kcal, for a 700 kcal target.',
    );
  });

  it('sets "Show suggestions" apart from the chips as the panel’s brand-quiet action with an arrow, and colours the slider’s track from the theme', () => {
    const html = panel();
    const submit = /<button type="submit"[^>]*>/.exec(html)?.[0] ?? '';
    const slider = /<input[^>]*type="range"[^>]*>/.exec(html)?.[0] ?? '';

    expect(submit).toMatch(/class="[^"]*border-brand[^"]*icon-arrow/);
    expect(slider).toContain('appearance-none');
    expect(slider).toContain('var(--color-line-strong)');
    expect(slider).toMatch(/style="--filled:44\.4\d*%"/);
  });

  it('warns that “Use this bowl” replaces a bowl being built, and names the bowl on each button', () => {
    const building = panel({ answer: answered('fallback', THREE), building: true });
    const noteId = /<p id="([^"]+)"[^>]*>“Use this bowl” replaces the bowl you are building.</.exec(
      building,
    )?.[1];
    const buttons = [...building.matchAll(/<button [^>]*data-action="use"[^>]*>/g)].map(
      ([tag]) => tag,
    );

    expect(noteId).toBeDefined();
    expect(buttons.map((tag) => /aria-label="([^"]*)"/.exec(tag)?.[1])).toEqual([
      'Use this bowl: Salmon bowl',
      'Use this bowl: Tuna bowl',
      'Use this bowl: Tofu bowl',
    ]);
    expect(buttons.every((tag) => tag.includes(`aria-describedby="${String(noteId)}"`))).toBe(true);
    expect(panel({ answer: answered('fallback', THREE) })).not.toContain('replaces the bowl');
  });

  it('asks a signed-out visitor to sign in or try the demo, with no solid action', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <I18nProvider initialLocale="en">
          <SignedOutPanel />
        </I18nProvider>
      </MemoryRouter>,
    );

    expect(html).toContain(
      'Sign in or try the demo to get bowls suggested for your calorie target.',
    );
    expect(
      [...html.matchAll(/<a [^>]*href="([^"]*)"[^>]*>([^<]*)</g)].map(([, to, text]) => [to, text]),
    ).toEqual([
      ['/login', 'Sign in'],
      ['/', 'Try the demo on the menu'],
    ]);
    expect(solidActions(html)).toEqual([]);
    expect(html).not.toContain('type="range"');
  });
});
