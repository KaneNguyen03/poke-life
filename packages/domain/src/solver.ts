import {
  BOWL_RULES,
  INGREDIENT_CATEGORIES,
  type BowlRules,
  type IngredientSnapshot,
  type Selection,
} from './bowl.js';

export const MAX_SUGGESTIONS = 3;

/** Design §9.2: a suggestion is on target within ±max(40, 5 % of the target) kcal. */
export function kcalTolerance(targetKcal: number): number {
  return Math.max(40, targetKcal * 0.05);
}

export function isOnTarget(kcal: number, targetKcal: number): boolean {
  return Math.abs(kcal - targetKcal) <= kcalTolerance(targetKcal);
}

const ROOT = -1;
const UNREACHED = -2;

interface Pick {
  index: number;
  portions: number;
  prev: number;
}

function closestBowl(
  candidates: readonly IngredientSnapshot[],
  targetKcal: number,
  rules: Readonly<BowlRules>,
): Selection[] | null {
  const top = Math.floor(targetKcal + kcalTolerance(targetKcal));
  const picks: Pick[] = [];
  const unreached = () => new Int32Array(top + 1).fill(UNREACHED);
  let reached = unreached();
  reached[0] = ROOT;
  for (const category of INGREDIENT_CATEGORIES) {
    const { min, max } = rules.categories[category];
    const layers = [reached, ...Array.from({ length: max }, unreached)];
    candidates.forEach((ingredient, index) => {
      if (ingredient.category !== category || !ingredient.isAvailable) return;
      for (let count = max - 1; count >= 0; count--) {
        const from = layers[count]!;
        const to = layers[count + 1]!;
        for (let kcal = 0; kcal <= top; kcal++) {
          const prev = from[kcal]!;
          if (prev === UNREACHED) continue;
          for (let portions = 1; portions <= ingredient.maxPortions; portions++) {
            const next = kcal + ingredient.kcalPerPortion * portions;
            if (next > top) break;
            if (to[next] !== UNREACHED) continue;
            to[next] = picks.length;
            picks.push({ index, portions, prev });
          }
        }
      }
    });
    reached = unreached();
    for (let count = min; count <= max; count++)
      layers[count]!.forEach((node, kcal) => {
        if (node !== UNREACHED && reached[kcal] === UNREACHED) reached[kcal] = node;
      });
  }
  let best = -1;
  for (let kcal = 0; kcal <= top; kcal++)
    if (
      reached[kcal] !== UNREACHED &&
      isOnTarget(kcal, targetKcal) &&
      (best < 0 || Math.abs(kcal - targetKcal) < Math.abs(best - targetKcal))
    )
      best = kcal;
  if (best < 0) return null;
  const bowl: Selection[] = [];
  for (let node = reached[best]!; node !== ROOT; node = picks[node]!.prev) {
    const { index, portions } = picks[node]!;
    bowl.unshift({ ingredientId: candidates[index]!.id, portions });
  }
  return bowl;
}

/**
 * Up to `limit` valid bowls on target, built only from `candidates` (design §9.2 step 4). The first
 * is the bowl whose kcal is closest to the target, and one is found whenever any valid bowl is on
 * target; each next bowl uses none of the proteins of the bowls before it.
 */
export function solveBowls(
  candidates: readonly IngredientSnapshot[],
  targetKcal: number,
  limit: number = MAX_SUGGESTIONS,
  rules: Readonly<BowlRules> = BOWL_RULES,
): Selection[][] {
  const proteins = new Set(candidates.filter((c) => c.category === 'PROTEIN').map((c) => c.id));
  const used = new Set<string>();
  const bowls: Selection[][] = [];
  while (bowls.length < limit) {
    const bowl = closestBowl(
      candidates.filter((c) => !used.has(c.id)),
      targetKcal,
      rules,
    );
    if (!bowl) break;
    bowls.push(bowl);
    for (const { ingredientId } of bowl) if (proteins.has(ingredientId)) used.add(ingredientId);
  }
  return bowls;
}
