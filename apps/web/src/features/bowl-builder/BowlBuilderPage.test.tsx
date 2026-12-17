import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../shared/api/api-error.js';
import { clientFor } from '../../shared/api/browser.js';
import { I18nProvider } from '../../shared/i18n/i18n.js';
import { IngredientDrawing } from '../../shared/ui/IngredientDrawing.js';
import type { Locale } from '../../shared/i18n/messages.js';
import { menuQuery } from '../menu/MenuPage.js';
import { BowlBuilder, BowlBuilderPage, ingredientsQuery } from './BowlBuilderPage.js';
import { draftReducer, type Draft, type DraftAction } from './draft.js';
import { EDAMAME, INGREDIENTS, MISO_SOUP, PLAN_BOWL, RICE, SALMON, SHOYU } from './test-catalog.js';

const api = vi.hoisted(() => ({
  answers: [] as (() => Promise<unknown>)[],
  calls: [] as string[],
}));

vi.mock('../../shared/api/browser.js', () => ({
  clientFor: () => ({
    publicGet: async (path: string, parser: { parse(value: unknown): unknown }) => {
      api.calls.push(path);
      const answer = api.answers.shift();
      if (!answer) throw new Error('no answer queued');
      return parser.parse(await answer());
    },
  }),
}));

const add = (ingredient: typeof RICE): DraftAction => ({ type: 'add', ingredient });
const build = (...actions: DraftAction[]) => actions.reduce<Draft>(draftReducer, []);

function renderBuilder(selection: Draft, locale: Locale = 'en', ingredients = INGREDIENTS) {
  const html = renderToStaticMarkup(
    <I18nProvider initialLocale={locale}>
      <BowlBuilder
        ingredients={ingredients}
        selection={selection}
        dispatch={() => undefined}
        onAdded={() => undefined}
      />
    </I18nProvider>,
  );
  const summary = /data-testid="bowl-summary".*$/s.exec(html)?.[0] ?? '';
  const field = (name: string) =>
    new RegExp(`data-field="${name}"[^>]*>([^<]*)<`).exec(summary)?.[1] ?? null;
  const button = /<button[^>]*data-action="add-to-cart"[^>]*>/.exec(summary)?.[0] ?? '';
  const notes = (category: string) =>
    [
      ...(new RegExp(`data-category="${category}".*?<ul`, 's').exec(html)?.[0] ?? '').matchAll(
        /data-violation="[^"]+"[^>]*>([^<]*)</g,
      ),
    ].map((match) => match[1]);
  return {
    html,
    kcal: field('kcal'),
    price: field('price'),
    violations: [...summary.matchAll(/<li>([^<]*)<\/li>/g)].map((match) => match[1]),
    addToCart: button.includes('disabled=""') ? 'disabled' : 'enabled',
    names: [...html.matchAll(/data-field="name"[^>]*>([^<]*)</g)].map((match) => match[1]),
    notes,
  };
}

describe('the bowl builder', () => {
  it('3 ingredients show their kcal sum: rice 1 + salmon 1 + shoyu 1 is 465 kcal and 90,000 ₫', () => {
    const view = renderBuilder(build(add(RICE), add(SALMON), add(SHOYU)));

    expect(view).toMatchObject({
      kcal: '465 kcal',
      price: '90,000 ₫',
      violations: [],
      addToCart: 'enabled',
    });
  });

  it('puts one drawing in each ingredient row: its own slug’s, on the tinted disc', () => {
    const { html } = renderBuilder([]);
    const rows = [...html.matchAll(/<li data-slug="([^"]+)"[^>]*>(.*?)<\/li>/gs)].map(
      ([, slug = '', row = '']) => [
        slug,
        row.match(/<svg /g)?.length ?? 0,
        row.includes(renderToStaticMarkup(<IngredientDrawing slug={slug} tinted />)),
      ],
    );
    expect(rows).toEqual([
      ['rice', 1, true],
      ['salmon', 1, true],
      ['edamame', 1, true],
      ['shoyu', 1, true],
    ]);
  });

  it('shows the Vietnamese price and each nameVi in vi', () => {
    const view = renderBuilder(build(add(RICE), add(SALMON), add(SHOYU)), 'vi');

    expect([view.kcal, view.price]).toEqual(['465 kcal', '90.000 ₫']);
    expect(view.names).toEqual(['Cơm sushi', 'Cá hồi', 'Đậu nành Nhật', 'Nước tương shoyu']);
  });

  it('removing the base shows "Pick 1 base", disables Add to cart and shows no kcal or price', () => {
    const bowl = build(add(RICE), add(SALMON), add(SHOYU), {
      type: 'remove',
      ingredientId: RICE.id,
    });
    const view = renderBuilder(bowl);

    expect(view).toMatchObject({
      kcal: null,
      price: null,
      violations: ['Pick 1 base'],
      addToCart: 'disabled',
    });
    expect(view.notes('BASE')).toEqual(['Pick 1 base']);
  });

  it('adds a second base instead of swapping it, and shows too many', () => {
    const brownRice = { ...RICE, id: '00000000-0000-4000-8000-000000000005', slug: 'brown-rice' };
    const view = renderBuilder(build(add(RICE), add(brownRice), add(SALMON), add(SHOYU)), 'en', [
      ...INGREDIENTS,
      brownRice,
    ]);

    expect(view).toMatchObject({ kcal: null, addToCart: 'disabled' });
    expect(view.notes('BASE')).toEqual(['Pick at most 1 base: you have 2']);
  });

  it('disables + on an unavailable ingredient already in the bowl', () => {
    const view = renderBuilder(
      build({ type: 'load', selection: PLAN_BOWL }),
      'en',
      INGREDIENTS.map((each) => (each.id === SHOYU.id ? { ...each, isAvailable: false } : each)),
    );
    const more = (slug: string) =>
      /<button[^>]*data-action="increment"[^>]*>/.exec(
        new RegExp(`<li data-slug="${slug}".*?</li>`, 's').exec(view.html)?.[0] ?? '',
      )?.[0] ?? '';

    expect([more('shoyu').includes('disabled=""'), more('salmon').includes('disabled=""')]).toEqual(
      [true, false],
    );
  });

  it('shows "Max 3" and disables + once Cucumber reaches its maximum of 3 portions', () => {
    const cucumber = {
      ...EDAMAME,
      id: '00000000-0000-4000-8000-000000000011',
      slug: 'cucumber',
      nameEn: 'Cucumber',
      nameVi: 'Dưa leo',
      maxPortions: 3,
    };
    const rowAt = (portions: number) => {
      const more = Array.from({ length: portions - 1 }, (): DraftAction => ({
        type: 'increment',
        ingredient: cucumber,
      }));
      const { html } = renderBuilder(build(add(cucumber), ...more), 'en', [RICE, cucumber]);
      const row = /<li data-slug="cucumber".*?<\/li>/s.exec(html)?.[0] ?? '';
      const plus = /<button[^>]*data-action="increment"[^>]*>/.exec(row)?.[0] ?? '';
      return [row.includes('>Max 3<'), plus.includes('disabled=""')];
    };

    expect([rowAt(2), rowAt(3)]).toEqual([
      [false, false],
      [true, true],
    ]);
  });

  it('sets scroll-padding-bottom from the phone bar, so a focused control never hides under it', () => {
    const { html } = renderBuilder([]);
    const summary =
      /<aside [^>]*class="([^"]*)"[^>]*data-testid="bowl-summary"|<aside [^>]*data-testid="bowl-summary"[^>]*class="([^"]*)"/.exec(
        html,
      );
    const classes = (summary?.[1] ?? summary?.[2] ?? '').replaceAll('&amp;', '&').split(' ');
    expect(classes).toContain('max-lg:[html:has(&)]:scroll-pb-26');
  });

  it('rings every ingredient disc with a 1 px line, so rice and tofu keep an edge on a white card', () => {
    const { html } = renderBuilder(build(add(RICE)));
    const discs = [
      ...html.matchAll(
        /<li data-slug="([^"]+)".*?<span class="([^"]*)"><span aria-hidden="true"/gs,
      ),
    ].map(([, slug, classes = '']) => [
      slug,
      ['ring-1', 'ring-line'].every((ring) => classes.split(' ').includes(ring)),
    ]);
    expect(discs).toEqual([
      ['rice', true],
      ['salmon', true],
      ['edamame', true],
      ['shoyu', true],
    ]);
  });

  it('shows one diet tag per ingredient, the first of Vegan, Vegetarian, Seafood and Meat it has', () => {
    const tagged = [
      { ...RICE, tags: ['vegetarian', 'vegan'] },
      { ...SALMON, tags: ['seafood'] },
      { ...EDAMAME, tags: ['spicy'] },
      { ...SHOYU, tags: ['meat', 'seafood'] },
    ];
    const { html } = renderBuilder([], 'vi', tagged);
    const tags = [...html.matchAll(/<li data-slug="([^"]+)".*?<\/li>/gs)].map(([row]) =>
      ['Thuần chay', 'Chay', 'Hải sản', 'Thịt'].filter((word) => row.includes(`>${word}<`)),
    );

    expect(tags).toEqual([['Thuần chay'], ['Hải sản'], [], ['Hải sản']]);
  });

  it('keeps an unavailable ingredient listed and marked, and it cannot be added', () => {
    const view = renderBuilder([], 'en', [RICE, { ...EDAMAME, isAvailable: false }]);
    const row = /<li data-slug="edamame".*?<\/li>/s.exec(view.html)?.[0] ?? '';

    expect(row).toContain('data-available="false"');
    expect(row).toContain('Unavailable');
    expect(/<button[^>]*data-action="add"[^>]*>/.exec(row)?.[0]).toContain('disabled=""');
  });

  it('starts from a signature bowl by loading its recipe, priced as a custom bowl', () => {
    const view = renderBuilder(build({ type: 'load', selection: PLAN_BOWL }));
    expect([view.kcal, view.price]).toEqual(['705 kcal', '145,000 ₫']);
  });

  it('shows a recipe ingredient missing from the catalog as a row to remove, with no total', () => {
    const archived = '00000000-0000-4000-8000-000000000099';
    const view = renderBuilder(
      build({ type: 'load', selection: [...PLAN_BOWL, { ingredientId: archived, portions: 1 }] }),
    );
    const row = /data-testid="unknown-ingredient".*?<\/li>/s.exec(view.html)?.[0] ?? '';

    expect(row).toContain('An ingredient is no longer on the menu. Remove it.');
    expect(row).toContain('data-action="remove"');
    expect(view).toMatchObject({ kcal: null, price: null, addToCart: 'disabled' });
  });
});

describe('BowlBuilderPage', () => {
  let queryClient: QueryClient;
  const ingredients = () => ingredientsQuery(clientFor('customer'));
  const fails = () => Promise.reject(new ApiError(503, 'UNAVAILABLE'));

  const renderPage = () =>
    renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <MemoryRouter>
          <QueryClientProvider client={queryClient}>
            <BowlBuilderPage />
          </QueryClientProvider>
        </MemoryRouter>
      </I18nProvider>,
    );
  const slugs = (html: string) => [...html.matchAll(/<li data-slug="([^"]+)"/g)].map((m) => m[1]);

  beforeEach(() => {
    api.answers.length = 0;
    api.calls.length = 0;
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, retryOnMount: false, refetchOnMount: false } },
    });
  });

  it('fetches the ingredients with the public GET, which needs no session', async () => {
    api.answers.push(() => Promise.resolve(INGREDIENTS));
    await queryClient.query(ingredients());
    expect(api.calls).toEqual(['/ingredients']);
  });

  it('keeps the loaded ingredients when a background refetch fails', async () => {
    api.answers.push(() => Promise.resolve(INGREDIENTS), fails);
    await queryClient.query(ingredients());
    await queryClient.query(ingredients()).catch(() => undefined);
    expect(queryClient.getQueryState(['ingredients'])?.status).toBe('error');

    const html = renderPage();

    expect(slugs(html)).toEqual(['rice', 'salmon', 'edamame', 'shoyu']);
    expect(html).not.toContain('role="alert"');
  });

  it('makes "Add to cart" the one solid brand action, with each "Start from" bowl quiet', async () => {
    const signature = {
      ...MISO_SOUP,
      slug: 'classic-salmon',
      kind: 'SIGNATURE_BOWL' as const,
      recipe: PLAN_BOWL,
    };
    api.answers.push(
      () => Promise.resolve(INGREDIENTS),
      () => Promise.resolve([signature]),
    );
    await queryClient.query(ingredients());
    await queryClient.query(menuQuery(clientFor('customer')));

    const html = renderPage();
    const solid = [...html.matchAll(/<(?:a|button) [^>]*>/g)]
      .map(([tag]) => tag)
      .filter((tag) => /class="([^"]*)"/.exec(tag)?.[1]?.split(' ').includes('bg-brand'))
      .map((tag) => /data-action="([^"]*)"/.exec(tag)?.[1]);

    expect({ startFrom: html.includes('data-action="start-from"'), solid }).toEqual({
      startFrom: true,
      solid: ['add-to-cart'],
    });
  });

  it('shows the error only when no ingredients have loaded', async () => {
    api.answers.push(fails);
    await queryClient.query(ingredients()).catch(() => undefined);

    const html = renderPage();

    expect(slugs(html)).toEqual([]);
    expect(html).toContain('role="alert" class="text-muted">Something went wrong. Try again.<');
  });
});
