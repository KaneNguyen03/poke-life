import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  INGREDIENT_CATEGORIES,
  bowlKcal,
  isOnTarget,
  kcalTolerance,
  quoteBowl,
  solveBowls,
  type IngredientCategory,
  type IngredientSnapshot,
  type Selection,
} from './index.js';

function ingredient(
  id: string,
  category: IngredientCategory,
  kcalPerPortion: number,
  maxPortions = 3,
): IngredientSnapshot {
  return { id, category, kcalPerPortion, priceVnd: 10_000, maxPortions, isAvailable: true };
}

const seedNoSeafood = [
  ingredient('brown-rice', 'BASE', 220, 2),
  ingredient('mixed-greens', 'BASE', 25, 2),
  ingredient('rice', 'BASE', 240, 2),
  ingredient('teriyaki-chicken', 'PROTEIN', 190),
  ingredient('tofu', 'PROTEIN', 120),
  ingredient('avocado', 'TOPPING', 80),
  ingredient('cucumber', 'TOPPING', 8),
  ingredient('edamame', 'TOPPING', 60),
  ingredient('shoyu', 'SAUCE', 45, 2),
  ingredient('spicy-mayo', 'SAUCE', 110, 2),
  ingredient('crispy-onion', 'CRUNCH', 70, 2),
  ingredient('sesame', 'CRUNCH', 50, 2),
];

function expectValidOnTarget(
  catalog: readonly IngredientSnapshot[],
  bowls: Selection[][],
  targetKcal: number,
): void {
  expect(bowls.length).toBeLessThanOrEqual(3);
  const proteinsSeen = new Set<string>();
  for (const bowl of bowls) {
    const quote = quoteBowl(catalog, bowl);
    expect(quote).toMatchObject({ ok: true });
    if (!quote.ok) return;
    expect(isOnTarget(quote.kcal, targetKcal)).toBe(true);
    for (const { ingredientId } of bowl) {
      if (catalog.find((c) => c.id === ingredientId)?.category !== 'PROTEIN') continue;
      expect(proteinsSeen.has(ingredientId)).toBe(false);
      proteinsSeen.add(ingredientId);
    }
  }
}

describe('kcalTolerance and isOnTarget', () => {
  it('accepts ±max(40, 5 % of the target) kcal and nothing further', () => {
    expect([kcalTolerance(600), kcalTolerance(800), kcalTolerance(1200)]).toEqual([40, 40, 60]);
    expect([isOnTarget(560, 600), isOnTarget(640, 600)]).toEqual([true, true]);
    expect([isOnTarget(559, 600), isOnTarget(641, 600)]).toEqual([false, false]);
    expect([isOnTarget(1140, 1200), isOnTarget(1139, 1200)]).toEqual([true, false]);
  });
});

describe('solveBowls', () => {
  it('builds valid bowls of 560 to 640 kcal for 600 kcal, each with proteins no earlier bowl used', () => {
    const bowls = solveBowls(seedNoSeafood, 600);
    expect(bowls.length).toBe(2);
    expectValidOnTarget(seedNoSeafood, bowls, 600);
  });

  it('gives the bowl closest to the target first, and the same bowls for the same input', () => {
    const [first] = solveBowls(seedNoSeafood, 600);
    expect(bowlKcal(seedNoSeafood, first ?? [])).toBe(600);
    expect(solveBowls(seedNoSeafood, 600)).toEqual(solveBowls([...seedNoSeafood], 600));
  });

  it('returns no bowl when no valid bowl is on target or a required category has no candidate', () => {
    expect(solveBowls(seedNoSeafood, 3000)).toEqual([]);
    expect(
      solveBowls(
        seedNoSeafood.filter((c) => c.category !== 'SAUCE'),
        600,
      ),
    ).toEqual([]);
    const noBase = seedNoSeafood.map((c) =>
      c.category === 'BASE' ? { ...c, isAvailable: false } : c,
    );
    expect(solveBowls(noBase, 600)).toEqual([]);
  });

  it('stops at the limit it is given', () => {
    expect(solveBowls(seedNoSeafood, 600, 1)).toHaveLength(1);
  });
});

const ingredientOf = (category: IngredientCategory) =>
  fc.record({
    category: fc.constant(category),
    kcalPerPortion: fc.integer({ min: 0, max: 200 }),
    maxPortions: fc.integer({ min: 1, max: 3 }),
  });

const plantedPart = (category: IngredientCategory, minLength: number, maxLength: number) =>
  fc.array(
    ingredientOf(category).chain((ing) =>
      fc.record({ ing: fc.constant(ing), portions: fc.integer({ min: 1, max: ing.maxPortions }) }),
    ),
    { minLength, maxLength },
  );

const extraRows = fc.array(
  fc.record({
    ing: fc.constantFrom(...INGREDIENT_CATEGORIES).chain(ingredientOf),
    isAvailable: fc.boolean(),
  }),
  { maxLength: 8 },
);

const plantedCase = fc
  .record({
    parts: fc.tuple(
      plantedPart('BASE', 1, 1),
      plantedPart('PROTEIN', 1, 2),
      plantedPart('TOPPING', 0, 3),
      plantedPart('SAUCE', 1, 2),
      plantedPart('CRUNCH', 0, 2),
    ),
    extra: extraRows,
  })
  .chain(({ parts, extra }) => {
    const bowlParts = parts.flat();
    const bowlRows = bowlParts.map(({ ing }, i) => ({
      ...ing,
      id: `bowl-${i}`,
      priceVnd: 1_000,
      isAvailable: true,
    }));
    const others = extra.map(({ ing, isAvailable }, i) => ({
      ...ing,
      id: `extra-${i}`,
      priceVnd: 1_000,
      isAvailable,
    }));
    const plantedKcal = bowlKcal(
      bowlRows,
      bowlParts.map(({ portions }, i) => ({ ingredientId: `bowl-${i}`, portions })),
    );
    const rows = [...bowlRows, ...others];
    return fc.record({
      catalog: fc.shuffledSubarray(rows, { minLength: rows.length }),
      plantedKcal: fc.constant(plantedKcal),
      targetKcal: fc.integer({ min: Math.max(1, plantedKcal - 40), max: plantedKcal + 40 }),
    });
  });

describe('solveBowls over random catalogs', () => {
  it('property, 1,000 cases: when a valid bowl is on target it returns 1 to 3 valid bowls on target, the first at least as close as that bowl', () => {
    fc.assert(
      fc.property(plantedCase, ({ catalog, plantedKcal, targetKcal }) => {
        const bowls = solveBowls(catalog, targetKcal);
        expect(bowls.length).toBeGreaterThanOrEqual(1);
        expectValidOnTarget(catalog, bowls, targetKcal);
        expect(Math.abs(bowlKcal(catalog, bowls[0] ?? []) - targetKcal)).toBeLessThanOrEqual(
          Math.abs(plantedKcal - targetKcal),
        );
      }),
      { numRuns: 1_000 },
    );
  }, 60_000);

  it('property: for any catalog and a target of 300 to 1200 kcal, every bowl it returns is valid and on target', () => {
    fc.assert(
      fc.property(extraRows, fc.integer({ min: 300, max: 1200 }), (rows, targetKcal) => {
        const catalog = rows.map(({ ing, isAvailable }, i) => ({
          ...ing,
          id: `i-${i}`,
          priceVnd: 1_000,
          isAvailable,
        }));
        expectValidOnTarget(catalog, solveBowls(catalog, targetKcal), targetKcal);
      }),
      { numRuns: 300 },
    );
  });
});
