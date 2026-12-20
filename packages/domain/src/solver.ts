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

const EMPTY_BOWL = -1;
const UNREACHED = -2;

interface Pick extends Selection {
  rest: number;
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
  reached[0] = EMPTY_BOWL;
  for (const category of INGREDIENT_CATEGORIES) {
    const { min, max } = rules.categories[category];
    const byCount = [reached, ...Array.from({ length: max }, unreached)];
    for (const { id, category: of, isAvailable, kcalPerPortion, maxPortions } of candidates) {
      if (of !== category || !isAvailable) continue;
      for (let count = max - 1; count >= 0; count--) {
        const from = byCount[count] ?? reached;
        const to = byCount[count + 1] ?? reached;
        for (let kcal = 0; kcal <= top; kcal++) {
          const rest = from[kcal] ?? UNREACHED;
          if (rest === UNREACHED) continue;
          for (let portions = 1; portions <= maxPortions; portions++) {
            const next = kcal + kcalPerPortion * portions;
            if (next > top) break;
            if (to[next] !== UNREACHED) continue;
            to[next] = picks.length;
            picks.push({ ingredientId: id, portions, rest });
          }
        }
      }
    }
    reached = unreached();
    for (const layer of byCount.slice(min))
      layer.forEach((pick, kcal) => {
        if (reached[kcal] === UNREACHED) reached[kcal] = pick;
      });
  }
  let best = UNREACHED;
  let bestGap = Number.POSITIVE_INFINITY;
  reached.forEach((pick, kcal) => {
    const gap = Math.abs(kcal - targetKcal);
    if (pick !== UNREACHED && isOnTarget(kcal, targetKcal) && gap < bestGap)
      [best, bestGap] = [pick, gap];
  });
  if (best === UNREACHED) return null;
  const bowl: Selection[] = [];
  for (let pick = picks[best]; pick; pick = picks[pick.rest])
    bowl.unshift({ ingredientId: pick.ingredientId, portions: pick.portions });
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
