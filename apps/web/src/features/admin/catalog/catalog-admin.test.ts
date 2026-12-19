import { quoteBowl } from '@poke-life/domain';
import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import { ApiError } from '../../../shared/api/api-error.js';
import { translate } from '../../../shared/i18n/messages.js';
import {
  attempt,
  availabilityRequest,
  catalogQuery,
  ingredientRequest,
  productRequest,
  recipeKcal,
  recipeRequest,
} from './catalog-admin.js';
import { BOWL, EDAMAME, ingredient, recordingClient, RICE, SALMON, SHOYU } from './test-catalog.js';

const formOf = (entries: Record<string, string>) => {
  const form = new FormData();
  for (const [name, value] of Object.entries(entries)) form.append(name, value);
  return form;
};

const refusing = (status: number, code: ApiError['code']) =>
  recordingClient(() => {
    throw new ApiError(status, code);
  }).client;

describe('the admin catalog', () => {
  it('loads every page of ingredients and products, 50 at a time, from the last slug on', async () => {
    const many = Array.from({ length: 51 }, (_, index) =>
      ingredient(`i-${String(index).padStart(2, '0')}`, `d${String(index)}`),
    );
    const { client, sent } = recordingClient((path) => {
      if (path.startsWith('/admin/products')) return [BOWL];
      return path.includes('cursor=') ? many.slice(50) : many.slice(0, 50);
    });
    const catalog = await new QueryClient().query(catalogQuery(client, 'viewer'));
    expect(sent.map(({ path }) => path).sort()).toEqual([
      '/admin/ingredients?limit=50',
      '/admin/ingredients?limit=50&cursor=i-49',
      '/admin/products?limit=50',
    ]);
    expect([catalog.ingredients.length, catalog.products.length]).toEqual([51, 1]);
  });

  it("computes the recipe editor's kcal as quoteBowl does: 525 for rice, salmon, edamame and shoyu", () => {
    const recipe = [RICE, SALMON, EDAMAME, SHOYU].map(({ id }) => ({
      ingredientId: id,
      portions: 1,
    }));
    const quote = quoteBowl([RICE, SALMON, EDAMAME, SHOYU], recipe);
    expect(quote.ok && quote.kcal).toBe(525);
    expect(recipeKcal([RICE, SALMON, EDAMAME, SHOYU], recipe)).toBe(525);
    const doubled = [
      { ingredientId: RICE.id, portions: 1 },
      { ingredientId: SALMON.id, portions: 2 },
      { ingredientId: SHOYU.id, portions: 1 },
    ];
    const quoteDoubled = quoteBowl([RICE, SALMON, SHOYU], doubled);
    expect([
      quoteDoubled.ok && quoteDoubled.kcal,
      recipeKcal([RICE, SALMON, SHOYU], doubled),
    ]).toEqual([645, 645]);
  });

  it('puts a refused field back on its own input, a recipe portion included, and sends nothing', () => {
    const ingredientErrors = ingredientRequest(
      null,
      formOf({
        slug: 'Not A Slug',
        nameEn: '',
        nameVi: 'Bơ',
        kcalPerPortion: '-1',
        priceVnd: '1.5',
      }),
    ).errors;
    expect(ingredientErrors).toEqual({
      slug: 'admin.catalog.invalid.slug',
      nameEn: 'admin.catalog.invalid.name',
      category: 'errors.VALIDATION_FAILED',
      kcalPerPortion: 'admin.catalog.invalid.amount',
      priceVnd: 'admin.catalog.invalid.amount',
      portionGrams: 'admin.catalog.invalid.grams',
    });
    expect(recipeRequest(BOWL, formOf({ [`portions.${RICE.id}`]: '7' })).errors).toEqual({
      [`portions.${RICE.id}`]: 'admin.catalog.invalid.portions',
    });
    expect(recipeRequest(BOWL, formOf({ [`portions.${RICE.id}`]: '0' })).errors).toEqual({
      recipe: 'admin.catalog.invalid.recipe',
    });
    const side = {
      kind: 'SIDE',
      slug: 'gyoza',
      nameEn: 'Gyoza',
      nameVi: 'Há cảo',
      priceVnd: '35000',
    };
    expect(
      productRequest(null, formOf({ ...side, descEn: 'Fried.', descVi: 'Chiên.' })).errors,
    ).toEqual({ kcal: 'admin.catalog.invalid.amount' });
  });

  it('keeps a refused write as a message: a taken slug on the slug field, the others for the whole form', async () => {
    const request = availabilityRequest(EDAMAME);
    const outcomes = await Promise.all([
      attempt(refusing(409, 'SLUG_TAKEN'), request),
      attempt(refusing(403, 'DEMO_READ_ONLY'), request),
      attempt(refusing(404, 'NOT_FOUND'), request),
      attempt(refusing(400, 'VALIDATION_FAILED'), request),
      attempt(refusing(500, 'INTERNAL'), request),
      attempt(recordingClient().client, request),
    ]);
    expect(outcomes).toEqual([
      { failure: 'admin.catalog.failure.SLUG_TAKEN', field: 'slug' },
      { failure: 'admin.catalog.failure.DEMO_READ_ONLY' },
      { failure: 'admin.catalog.failure.NOT_FOUND' },
      { failure: 'errors.VALIDATION_FAILED' },
      { failure: 'errors.generic' },
      { id: EDAMAME.id },
    ]);
    expect(
      [
        'admin.catalog.failure.SLUG_TAKEN',
        'admin.catalog.failure.DEMO_READ_ONLY',
        'admin.catalog.failure.NOT_FOUND',
      ].map((key) => translate('en', key as Parameters<typeof translate>[1])),
    ).toEqual([
      'This slug is in use. Choose another.',
      'The demo admin cannot change the catalog.',
      'This item no longer exists. Reload the page.',
    ]);
  });
});
