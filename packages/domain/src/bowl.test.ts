import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  BOWL_RULES,
  INGREDIENT_CATEGORIES,
  quoteBowl,
  type IngredientCategory,
  type IngredientSnapshot,
  type Selection,
} from './index.js';

function ingredient(
  id: string,
  category: IngredientCategory,
  kcalPerPortion: number,
  priceVnd = 10_000,
  extra: Partial<IngredientSnapshot> = {},
): IngredientSnapshot {
  return { id, category, kcalPerPortion, priceVnd, maxPortions: 3, isAvailable: true, ...extra };
}

// The seed figures from the plan.
const catalog = [
  ingredient('rice', 'BASE', 240, 0),
  ingredient('salmon', 'PROTEIN', 180, 35_000),
  ingredient('tuna', 'PROTEIN', 170, 40_000),
  ingredient('tofu', 'PROTEIN', 90, 15_000),
  ingredient('edamame', 'TOPPING', 60, 8_000),
  ingredient('shoyu', 'SAUCE', 45, 0),
  ingredient('onion', 'CRUNCH', 30, 5_000),
  ingredient('mango', 'TOPPING', 50, 10_000, { isAvailable: false }),
];

const plan: Selection[] = [
  { ingredientId: 'rice', portions: 1 },
  { ingredientId: 'salmon', portions: 2 },
  { ingredientId: 'edamame', portions: 1 },
  { ingredientId: 'shoyu', portions: 1 },
];

describe('quoteBowl', () => {
  it('prices the plan bowl: 705 kcal, fee + Σ price × portions', () => {
    expect(quoteBowl(catalog, plan)).toEqual({
      ok: true,
      kcal: 705,
      priceVnd: 30_000 + 70_000 + 8_000,
    });
  });

  it('uses the rules passed in', () => {
    const result = quoteBowl(catalog, plan, { ...BOWL_RULES, bowlFeeVnd: 0 });
    expect(result).toMatchObject({ ok: true, priceVnd: 78_000 });
  });

  it('reports every missing required category for an empty bowl', () => {
    expect(quoteBowl(catalog, [])).toEqual({
      ok: false,
      violations: [
        { code: 'TOO_FEW', category: 'BASE', count: 0, min: 1 },
        { code: 'TOO_FEW', category: 'PROTEIN', count: 0, min: 1 },
        { code: 'TOO_FEW', category: 'SAUCE', count: 0, min: 1 },
      ],
    });
  });

  it('rejects three proteins', () => {
    const result = quoteBowl(catalog, [
      ...plan,
      { ingredientId: 'tuna', portions: 1 },
      { ingredientId: 'tofu', portions: 1 },
    ]);
    expect(result).toEqual({
      ok: false,
      violations: [{ code: 'TOO_MANY', category: 'PROTEIN', count: 3, max: 2 }],
    });
  });

  it('rejects unknown, unavailable and duplicated ingredients', () => {
    const result = quoteBowl(catalog, [
      ...plan,
      { ingredientId: 'ghost', portions: 1 },
      { ingredientId: 'mango', portions: 1 },
      { ingredientId: 'rice', portions: 1 },
    ]);
    expect(result).toEqual({
      ok: false,
      violations: [
        { code: 'UNKNOWN_INGREDIENT', ingredientId: 'ghost' },
        { code: 'UNAVAILABLE_INGREDIENT', ingredientId: 'mango' },
        { code: 'DUPLICATE_INGREDIENT', ingredientId: 'rice' },
      ],
    });
  });

  it.each([0, -1, 4, 1.5, Number.NaN])('rejects %d portions', (portions) => {
    const result = quoteBowl(catalog, [{ ingredientId: 'rice', portions }, ...plan.slice(1)]);
    expect(result).toEqual({
      ok: false,
      violations: [{ code: 'INVALID_PORTIONS', ingredientId: 'rice', portions, maxPortions: 3 }],
    });
  });
});

// A random catalog with at least BOWL_RULES' maximum of each category, and a valid selection from it.
const row = fc.record({
  kcalPerPortion: fc.integer({ min: 0, max: 1_000 }),
  priceVnd: fc.integer({ min: 0, max: 200_000 }),
  maxPortions: fc.integer({ min: 1, max: 5 }),
  pick: fc.boolean(),
  portionsSeed: fc.nat(),
});

const validBowl = fc
  .tuple(
    ...INGREDIENT_CATEGORIES.map((category) =>
      fc.array(row, { minLength: BOWL_RULES.categories[category].max, maxLength: 8 }),
    ),
  )
  .map((rowsByCategory) => {
    const catalog: IngredientSnapshot[] = [];
    const selection: Selection[] = [];
    INGREDIENT_CATEGORIES.forEach((category, c) => {
      const { min, max } = BOWL_RULES.categories[category];
      let picked = 0;
      (rowsByCategory[c] ?? []).forEach(({ pick, portionsSeed, ...fields }, index) => {
        const id = `${category}-${index}`;
        catalog.push({ id, category, ...fields, isAvailable: true });
        // Take the first `min`, then any flagged ones up to `max`.
        if (picked < min || (pick && picked < max)) {
          picked += 1;
          selection.push({ ingredientId: id, portions: 1 + (portionsSeed % fields.maxPortions) });
        }
      });
    });
    return { catalog, selection };
  });

describe('quoteBowl properties', () => {
  it('a valid selection has no violations, and kcal = Σ kcalPerPortion × portions', () => {
    fc.assert(
      fc.property(validBowl, ({ catalog, selection }) => {
        const byId = new Map(catalog.map((i) => [i.id, i]));
        let kcal = 0;
        let priceVnd = BOWL_RULES.bowlFeeVnd;
        for (const { ingredientId, portions } of selection) {
          const item = byId.get(ingredientId);
          if (!item) throw new Error(`missing ${ingredientId}`);
          kcal += item.kcalPerPortion * portions;
          priceVnd += item.priceVnd * portions;
        }
        expect(quoteBowl(catalog, selection)).toEqual({ ok: true, kcal, priceVnd });
      }),
      { numRuns: 500 },
    );
  });

  it('does not depend on the order of the selection', () => {
    fc.assert(
      fc.property(validBowl, ({ catalog, selection }) => {
        expect(quoteBowl(catalog, [...selection].reverse())).toEqual(quoteBowl(catalog, selection));
      }),
    );
  });
});
