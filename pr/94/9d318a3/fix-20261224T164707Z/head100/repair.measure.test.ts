import { appendFileSync } from "node:fs";
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  isOnTarget,
  quoteBowl,
  repairBowl,
  type IngredientCategory,
  type IngredientSnapshot,
} from './index.js';

function ingredient(
  id: string,
  category: IngredientCategory,
  kcalPerPortion: number,
  maxPortions = 3,
): IngredientSnapshot {
  return { id, category, kcalPerPortion, priceVnd: 10_000, maxPortions, isAvailable: true };
}

const catalog = [
  ingredient('rice', 'BASE', 240, 2),
  ingredient('greens', 'BASE', 25, 2),
  ingredient('salmon', 'PROTEIN', 180, 5),
  ingredient('edamame', 'TOPPING', 60),
  ingredient('shoyu', 'SAUCE', 45, 2),
];

const bowl = (rice: number, salmon: number, edamame = 1) => [
  { ingredientId: 'rice', portions: rice },
  { ingredientId: 'salmon', portions: salmon },
  { ingredientId: 'edamame', portions: edamame },
  { ingredientId: 'shoyu', portions: 1 },
];

const three = [
  ingredient('base', 'BASE', 100),
  ingredient('protein', 'PROTEIN', 90),
  ingredient('sauce', 'SAUCE', 50),
];

const threeBowl = (base: number, protein: number) => [
  { ingredientId: 'base', portions: base },
  { ingredientId: 'protein', portions: protein },
  { ingredientId: 'sauce', portions: 1 },
];

describe('repairBowl', () => {
  it('keeps a valid bowl on target as it is', () => {
    expect(repairBowl(catalog, bowl(1, 1), 525)).toEqual({
      items: bowl(1, 1),
      kcal: 525,
      priceVnd: 70_000,
      repaired: false,
    });
  });

  it('repairs an off-target bowl by the base and protein portions closest to the target', () => {
    expect(repairBowl(catalog, bowl(1, 1), 700)).toEqual({
      items: bowl(1, 2),
      kcal: 705,
      priceVnd: 80_000,
      repaired: true,
    });
  });

  it('keeps the on-target variant closest to the target, not the first or the last one tried', () => {
    expect(repairBowl(three, threeBowl(1, 1), 432)).toMatchObject({
      items: threeBowl(2, 2),
      kcal: 430,
      repaired: true,
    });
  });

  it('repairs the base and the protein up to 3 portions each', () => {
    expect(repairBowl(three, threeBowl(1, 1), 620)).toMatchObject({
      items: threeBowl(3, 3),
      kcal: 620,
      repaired: true,
    });
  });

  it('repairs a bowl of seven items', () => {
    const extras = [
      ingredient('tuna', 'PROTEIN', 100),
      ingredient('mayo', 'SAUCE', 30),
      ingredient('nori', 'TOPPING', 10),
    ];
    const seven = (rice: number, salmon: number) => [
      ...bowl(rice, salmon),
      ...extras.map(({ id }) => ({ ingredientId: id, portions: 1 })),
    ];
    expect(repairBowl([...catalog, ...extras], seven(1, 1), 1085)).toMatchObject({
      items: seven(2, 2),
      kcal: 1085,
      repaired: true,
    });
  });

  it('never goes above 3 portions of a base or protein, nor above its maxPortions', () => {
    expect(repairBowl(catalog, bowl(1, 1), 1125)).toMatchObject({ items: bowl(2, 3), kcal: 1125 });
    expect(repairBowl(catalog, bowl(1, 1), 1305)).toBeNull();
    expect(repairBowl(catalog, bowl(1, 1), 1185)).toBeNull();
  });

  it('drops a bowl that breaks a rule, even one on target', () => {
    const twoBases = [...bowl(1, 1), { ingredientId: 'greens', portions: 1 }];
    expect(repairBowl(catalog, twoBases, 550)).toBeNull();
    expect(
      repairBowl(catalog, [{ ingredientId: 'nope', portions: 1 }, ...bowl(1, 1)], 525),
    ).toBeNull();
    expect(repairBowl(catalog, bowl(1, 1, 4), 705)).toBeNull();
  });

  it('property: a bowl it returns is valid and on target, with the same ingredients and only base and protein portions changed', () => {
    const rows = (category: IngredientCategory, minLength: number, maxLength: number) =>
      fc.array(
        fc.record({
          category: fc.constant(category),
          kcalPerPortion: fc.integer({ min: 0, max: 300 }),
          maxPortions: fc.constant(5),
        }),
        { minLength, maxLength },
      );
    let repaired = 0;
    fc.assert(
      fc.property(
        fc.tuple(
          rows('BASE', 1, 1),
          rows('PROTEIN', 1, 2),
          rows('SAUCE', 1, 2),
          rows('TOPPING', 0, 2),
        ),
        fc.array(fc.integer({ min: 1, max: 5 }), { minLength: 7, maxLength: 7 }),
        fc.integer({ min: 300, max: 1200 }),
        (parts, portions, targetKcal) => {
          const candidates = parts.flat().map((r, i) => ({
            ...r,
            id: `i-${i}`,
            priceVnd: 1_000,
            isAvailable: true,
          }));
          const items = candidates.map((c, i) => ({
            ingredientId: c.id,
            portions: portions[i] ?? 1,
          }));
          const result = repairBowl(candidates, items, targetKcal);
          if (!result) return;
          if (result.repaired) repaired += 1;
          expect(quoteBowl(candidates, result.items)).toEqual({
            ok: true,
            kcal: result.kcal,
            priceVnd: result.priceVnd,
          });
          expect(isOnTarget(result.kcal, targetKcal)).toBe(true);
          result.items.forEach((item, i) => {
            expect(item.ingredientId).toBe(items[i]?.ingredientId);
            if (!['BASE', 'PROTEIN'].includes(candidates[i]?.category ?? ''))
              expect(item.portions).toBe(items[i]?.portions);
          });
        },
      ),
      { numRuns: 500, seed: 20261224 },
    );
    appendFileSync(process.env.REPAIR_COUNTS ?? "", `${repaired}\n`);
    expect(repaired).toBeGreaterThan(50);
  });
});
