/** Ingredient categories, as in the `IngredientCategory` enum of the schema. */
export const INGREDIENT_CATEGORIES = ['BASE', 'PROTEIN', 'TOPPING', 'SAUCE', 'CRUNCH'] as const;
export type IngredientCategory = (typeof INGREDIENT_CATEGORIES)[number];

/** The catalog fields `quoteBowl` reads. Money is integer VND, energy is integer kcal. */
export interface IngredientSnapshot {
  id: string;
  category: IngredientCategory;
  kcalPerPortion: number;
  priceVnd: number;
  maxPortions: number;
  isAvailable: boolean;
}

/** One ingredient of a custom bowl, as the client sends it. */
export interface Selection {
  ingredientId: string;
  portions: number;
}

export interface CategoryLimit {
  /** Fewest distinct ingredients of the category in one bowl. */
  min: number;
  /** Most distinct ingredients of the category in one bowl. */
  max: number;
}

export interface BowlRules {
  bowlFeeVnd: number;
  categories: Readonly<Record<IngredientCategory, CategoryLimit>>;
}

/**
 * Design §5.3: 1 base, 1–2 proteins, up to 5 toppings, 1–2 sauces and up to 2 crunch,
 * plus a fixed bowl fee. Limits count distinct ingredients; portions are bounded per ingredient.
 */
export const BOWL_RULES: Readonly<BowlRules> = Object.freeze({
  bowlFeeVnd: 30_000,
  categories: Object.freeze({
    BASE: { min: 1, max: 1 },
    PROTEIN: { min: 1, max: 2 },
    TOPPING: { min: 0, max: 5 },
    SAUCE: { min: 1, max: 2 },
    CRUNCH: { min: 0, max: 2 },
  }),
});

export type Violation =
  | { code: 'UNKNOWN_INGREDIENT'; ingredientId: string }
  | { code: 'UNAVAILABLE_INGREDIENT'; ingredientId: string }
  | { code: 'DUPLICATE_INGREDIENT'; ingredientId: string }
  | { code: 'INVALID_PORTIONS'; ingredientId: string; portions: number; maxPortions: number }
  | { code: 'TOO_FEW'; category: IngredientCategory; count: number; min: number }
  | { code: 'TOO_MANY'; category: IngredientCategory; count: number; max: number };

export type BowlQuote =
  { ok: true; kcal: number; priceVnd: number } | { ok: false; violations: Violation[] };

/**
 * Total kcal of a list of ingredients: Σ kcalPerPortion × portions. It applies no bowl rules, so it
 * also works for a signature bowl's recipe whose ingredient is unavailable or above its maxPortions
 * (design §5.3: kcal computed from the recipe on read). `quoteBowl` uses it for its kcal.
 * Throws on an id missing from `catalog`, which for a recipe means the caller passed too few rows.
 */
export function bowlKcal(
  catalog: readonly Pick<IngredientSnapshot, 'id' | 'kcalPerPortion'>[],
  items: readonly Selection[],
): number {
  const kcalById = new Map(catalog.map((ingredient) => [ingredient.id, ingredient.kcalPerPortion]));
  let kcal = 0;
  for (const { ingredientId, portions } of items) {
    const kcalPerPortion = kcalById.get(ingredientId);
    if (kcalPerPortion === undefined) throw new Error(`Unknown ingredient: ${ingredientId}`);
    kcal += kcalPerPortion * portions;
  }
  return kcal;
}

/**
 * Checks a custom bowl against the rules and prices it. The web uses it for the live total and the
 * API for the stored total, so both always agree. Every violation is reported, not just the first.
 */
export function quoteBowl(
  catalog: readonly IngredientSnapshot[],
  selection: readonly Selection[],
  rules: Readonly<BowlRules> = BOWL_RULES,
): BowlQuote {
  const byId = new Map(catalog.map((ingredient) => [ingredient.id, ingredient]));
  const seen = new Set<string>();
  const counts = Object.fromEntries(INGREDIENT_CATEGORIES.map((c) => [c, 0])) as Record<
    IngredientCategory,
    number
  >;
  const violations: Violation[] = [];
  let priceVnd = rules.bowlFeeVnd;

  for (const { ingredientId, portions } of selection) {
    if (seen.has(ingredientId)) {
      violations.push({ code: 'DUPLICATE_INGREDIENT', ingredientId });
      continue;
    }
    seen.add(ingredientId);

    const ingredient = byId.get(ingredientId);
    if (!ingredient) {
      violations.push({ code: 'UNKNOWN_INGREDIENT', ingredientId });
      continue;
    }
    counts[ingredient.category] += 1;
    if (!ingredient.isAvailable) {
      violations.push({ code: 'UNAVAILABLE_INGREDIENT', ingredientId });
    }
    if (!Number.isInteger(portions) || portions < 1 || portions > ingredient.maxPortions) {
      violations.push({
        code: 'INVALID_PORTIONS',
        ingredientId,
        portions,
        maxPortions: ingredient.maxPortions,
      });
    }
    priceVnd += ingredient.priceVnd * portions;
  }

  for (const category of INGREDIENT_CATEGORIES) {
    const count = counts[category];
    const { min, max } = rules.categories[category];
    if (count < min) violations.push({ code: 'TOO_FEW', category, count, min });
    if (count > max) violations.push({ code: 'TOO_MANY', category, count, max });
  }

  return violations.length > 0
    ? { ok: false, violations }
    : { ok: true, kcal: bowlKcal(catalog, selection), priceVnd };
}
