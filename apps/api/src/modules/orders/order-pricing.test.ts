import type { IngredientView, OrderLineInput, ProductView } from '@poke-life/contracts';
import { describe, expect, it } from 'vitest';
import { AppError } from '../../common/app-error.js';
import { priceOrder } from './order-pricing.js';

const ingredient = (
  id: string,
  category: IngredientView['category'],
  kcalPerPortion: number,
  priceVnd: number,
  isAvailable = true,
): IngredientView => ({
  id,
  slug: id,
  nameEn: id,
  nameVi: id,
  category,
  kcalPerPortion,
  priceVnd,
  portionGrams: 100,
  maxPortions: 3,
  tags: [],
  isAvailable,
});

const RICE = '00000000-0000-4000-8000-000000000001';
const SALMON = '00000000-0000-4000-8000-000000000002';
const EDAMAME = '00000000-0000-4000-8000-000000000003';
const SHOYU = '00000000-0000-4000-8000-000000000004';
const TUNA = '00000000-0000-4000-8000-000000000005';
const MISO = '00000000-0000-4000-8000-000000000101';
const GYOZA = '00000000-0000-4000-8000-000000000102';

const CATALOG = [
  ingredient(RICE, 'BASE', 240, 10_000),
  ingredient(SALMON, 'PROTEIN', 180, 45_000),
  ingredient(EDAMAME, 'TOPPING', 60, 10_000),
  ingredient(SHOYU, 'SAUCE', 45, 5_000),
  ingredient(TUNA, 'PROTEIN', 130, 50_000, false),
];

const side = (id: string, priceVnd: number, kcal: number, isAvailable = true): ProductView => ({
  id,
  slug: id,
  kind: 'SIDE',
  nameEn: 'Miso soup',
  nameVi: 'Súp miso',
  descEn: 'Soup',
  descVi: 'Súp',
  priceVnd,
  kcal,
  imageUrl: null,
  isAvailable,
  recipe: [],
});
const PRODUCTS = new Map([
  [MISO, side(MISO, 25_000, 40)],
  [GYOZA, side(GYOZA, 45_000, 210, false)],
]);

const bowl = (selection: [string, number][], quantity = 1): OrderLineInput => ({
  kind: 'CUSTOM_BOWL',
  selection: selection.map(([ingredientId, portions]) => ({ ingredientId, portions })),
  quantity,
});
const PLAN_BOWL = bowl([
  [RICE, 1],
  [SALMON, 2],
  [EDAMAME, 1],
  [SHOYU, 1],
]);
const product = (productId: string, quantity = 1): OrderLineInput => ({
  kind: 'PRODUCT',
  productId,
  quantity,
});

function refusal(lines: OrderLineInput[], catalog = CATALOG) {
  try {
    priceOrder(lines, catalog, PRODUCTS);
  } catch (error) {
    if (error instanceof AppError) return { code: error.code, errors: error.options.errors };
    throw error;
  }
  throw new Error('priceOrder accepted the lines');
}

describe('priceOrder', () => {
  it('prices the plan’s bowl at 145,000 ₫ / 705 kcal with the bowl fee once, plus a side and the delivery fee', () => {
    const { lines, totals } = priceOrder([PLAN_BOWL, product(MISO)], CATALOG, PRODUCTS);
    expect(lines.map((line) => line.snapshot)).toEqual([
      {
        kind: 'CUSTOM_BOWL',
        productId: null,
        nameEn: 'Custom bowl',
        nameVi: 'Bát tự chọn',
        unitPriceVnd: 145_000,
        unitKcal: 705,
        quantity: 1,
      },
      {
        kind: 'PRODUCT',
        productId: MISO,
        nameEn: 'Miso soup',
        nameVi: 'Súp miso',
        unitPriceVnd: 25_000,
        unitKcal: 40,
        quantity: 1,
      },
    ]);
    expect(lines[1]?.ingredients).toEqual([]);
    expect(totals).toEqual({
      subtotalVnd: 170_000,
      deliveryFeeVnd: 15_000,
      totalVnd: 185_000,
      totalKcal: 745,
    });
  });

  it('multiplies each line by its quantity', () => {
    const doubled = { ...PLAN_BOWL, quantity: 2 };
    expect(priceOrder([doubled, product(MISO, 3)], CATALOG, PRODUCTS).totals).toEqual({
      subtotalVnd: 365_000,
      deliveryFeeVnd: 15_000,
      totalVnd: 380_000,
      totalKcal: 1_530,
    });
  });

  it('refuses invalid lines before unavailable ones, and an unavailable ingredient before a product', () => {
    expect(refusal([product(GYOZA), bowl([[RICE, 1]]), product(SALMON)])).toEqual({
      code: 'VALIDATION_FAILED',
      errors: [
        { path: 'lines.1', code: 'TOO_FEW' },
        { path: 'lines.1', code: 'TOO_FEW' },
        { path: 'lines.2.productId', code: 'UNKNOWN_PRODUCT' },
      ],
    });
    const tunaBowl = bowl([
      [RICE, 1],
      [TUNA, 1],
      [SHOYU, 1],
    ]);
    expect(refusal([product(GYOZA), tunaBowl])).toEqual({
      code: 'INGREDIENT_UNAVAILABLE',
      errors: [{ path: 'lines.1', code: 'UNAVAILABLE_INGREDIENT' }],
    });
    expect(refusal([product(MISO), product(GYOZA)])).toEqual({
      code: 'PRODUCT_UNAVAILABLE',
      errors: [{ path: 'lines.1.productId', code: 'UNAVAILABLE_PRODUCT' }],
    });
  });

  it('reports every violation of a bowl that also has an unavailable ingredient as invalid', () => {
    expect(refusal([bowl([[TUNA, 1]])]).code).toBe('VALIDATION_FAILED');
  });

  it('accepts a total of exactly 2,147,483,647 VND and refuses 1 VND more', () => {
    const sideAt = (priceVnd: number) => new Map([[MISO, side(MISO, priceVnd, 40)]]);
    const atLimit = priceOrder([product(MISO)], [], sideAt(2_147_483_647 - 15_000));
    expect(atLimit.totals.totalVnd).toBe(2_147_483_647);
    expect(() => priceOrder([product(MISO)], [], sideAt(2_147_483_647 - 14_999))).toThrow(AppError);
  });

  it('refuses a total that does not fit a Postgres integer with 400, not a database error', () => {
    const pricey = CATALOG.map((item) =>
      item.id === SALMON ? { ...item, priceVnd: 2_147_483_647 } : item,
    );
    expect(refusal([PLAN_BOWL], pricey)).toEqual({
      code: 'VALIDATION_FAILED',
      errors: [{ path: 'lines', code: 'too_big' }],
    });
  });
});
