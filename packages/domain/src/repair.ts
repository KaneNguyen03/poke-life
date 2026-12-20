import {
  BOWL_RULES,
  quoteBowl,
  type BowlRules,
  type IngredientCategory,
  type IngredientSnapshot,
  type Selection,
} from './bowl.js';
import { isOnTarget } from './solver.js';

export interface RepairedBowl {
  items: Selection[];
  kcal: number;
  priceVnd: number;
  repaired: boolean;
}

const ADJUSTABLE: readonly IngredientCategory[] = ['BASE', 'PROTEIN'];
const MAX_REPAIR_PORTIONS = 3;

/**
 * Design §9.2 step 3: a bowl that breaks a rule is dropped (`null`); one on target is kept as is;
 * otherwise the portions of its base and proteins, each from 1 to 3 within the ingredient's
 * `maxPortions`, are searched for the total closest to the target, and the bowl is dropped if none
 * is on target. Prices and kcal always come from `quoteBowl`.
 */
export function repairBowl(
  candidates: readonly IngredientSnapshot[],
  items: readonly Selection[],
  targetKcal: number,
  rules: Readonly<BowlRules> = BOWL_RULES,
): RepairedBowl | null {
  const quote = quoteBowl(candidates, items, rules);
  if (!quote.ok) return null;
  if (isOnTarget(quote.kcal, targetKcal))
    return { items: [...items], kcal: quote.kcal, priceVnd: quote.priceVnd, repaired: false };
  const byId = new Map(candidates.map((ingredient) => [ingredient.id, ingredient]));
  const choices = items.map(({ ingredientId, portions }) => {
    const ingredient = byId.get(ingredientId);
    if (!ingredient || !ADJUSTABLE.includes(ingredient.category)) return [portions];
    const most = Math.min(MAX_REPAIR_PORTIONS, ingredient.maxPortions);
    return Array.from({ length: most }, (_, i) => i + 1);
  });
  const variants = choices.reduce<number[][]>(
    (prefixes, options) => prefixes.flatMap((prefix) => options.map((p) => [...prefix, p])),
    [[]],
  );
  let best: RepairedBowl | null = null;
  for (const portions of variants) {
    const variant = items.map((item, i) => ({ ...item, portions: portions[i] ?? item.portions }));
    const repaired = quoteBowl(candidates, variant, rules);
    if (!repaired.ok || !isOnTarget(repaired.kcal, targetKcal)) continue;
    if (best && Math.abs(repaired.kcal - targetKcal) >= Math.abs(best.kcal - targetKcal)) continue;
    best = { items: variant, kcal: repaired.kcal, priceVnd: repaired.priceVnd, repaired: true };
  }
  return best;
}
