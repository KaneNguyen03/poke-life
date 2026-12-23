import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import type { Diet } from '@poke-life/contracts';
import {
  BOWL_RULES,
  INGREDIENT_CATEGORIES,
  kcalTolerance,
  type IngredientSnapshot,
  type Selection,
} from '@poke-life/domain';
import { z } from 'zod';
import type { AiRequest, AiResponse } from './ai-client.js';
import { SUGGESTION_MODEL } from './ai-pricing.js';

export interface Candidate extends IngredientSnapshot {
  nameEn: string;
  nameVi: string;
  tags: string[];
}

export type Locale = 'en' | 'vi';

export interface ModelSuggestion {
  name: string;
  reason: string;
  items: Selection[];
}

const CONFLICTS: Readonly<Record<Diet, (tags: readonly string[]) => boolean>> = {
  vegetarian: (tags) => !tags.includes('vegetarian'),
  vegan: (tags) => !tags.includes('vegan'),
  'no-seafood': (tags) => tags.includes('seafood'),
};

/** Design §9.2 step 1: available ingredients, minus `exclude`, minus any whose tags conflict with `diet`. */
export function candidatesFor(
  ingredients: readonly Candidate[],
  exclude: readonly string[] = [],
  diet: readonly Diet[] = [],
): Candidate[] {
  const excluded = new Set(exclude.map((id) => id.toLowerCase()));
  return ingredients.filter(
    (ingredient) =>
      ingredient.isAvailable &&
      !excluded.has(ingredient.id.toLowerCase()) &&
      !diet.some((name) => CONFLICTS[name](ingredient.tags)),
  );
}

function outputSchema(ids: readonly string[]) {
  return z.strictObject({
    suggestions: z.array(
      z.strictObject({
        name: z.string(),
        reason: z.string(),
        items: z.array(
          z.strictObject({
            ingredientId: z.enum(ids as [string, ...string[]]),
            portions: z.int().min(1).max(5),
          }),
        ),
      }),
    ),
  });
}

const LANGUAGES: Readonly<Record<Locale, string>> = { en: 'English', vi: 'Vietnamese' };

const RULES = INGREDIENT_CATEGORIES.map((category) => {
  const { min, max } = BOWL_RULES.categories[category];
  return `${category}: ${min} to ${max} different ingredients`;
}).join('; ');

const SYSTEM = [
  'You suggest poke bowls for the bowl builder of a poke restaurant.',
  'Build every bowl only from the candidate ingredients you are given, named by their id.',
  `Bowl rules: ${RULES}. Each ingredient appears at most once in a bowl, with 1 to its maxPortions portions.`,
  'A bowl has kcal equal to the sum of kcalPerPortion times portions over its ingredients. Aim every bowl at targetKcal, within toleranceKcal.',
  'Suggest 1 to 3 bowls that differ in their proteins. Give each a short name and a one-sentence reason, each at most 160 characters, in the language you are given.',
].join('\n');

/** The whole model request (design §9.2, §9.3): only catalog data and enums, never user text. */
export function suggestionRequest(
  candidates: readonly Candidate[],
  targetKcal: number,
  locale: Locale,
): AiRequest {
  const { schema } = betaZodOutputFormat(outputSchema(candidates.map(({ id }) => id)));
  return {
    model: SUGGESTION_MODEL,
    max_tokens: 3_000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    inference_geo: 'global',
    output_config: { effort: 'low', format: { type: 'json_schema', schema } },
    system: SYSTEM,
    messages: [
      {
        role: 'user',
        content: JSON.stringify({
          targetKcal,
          toleranceKcal: kcalTolerance(targetKcal),
          language: LANGUAGES[locale],
          candidates: candidates.map((c) => ({
            id: c.id,
            name: locale === 'vi' ? c.nameVi : c.nameEn,
            category: c.category,
            kcalPerPortion: c.kcalPerPortion,
            maxPortions: c.maxPortions,
          })),
        }),
      },
    ],
  };
}

/** The model's suggestions, or `null` for a refusal, a truncation or output off the schema. */
export function modelSuggestions(
  response: AiResponse,
  candidates: readonly Candidate[],
): ModelSuggestion[] | null {
  if (response.stop_reason !== 'end_turn') return null;
  const text = response.content.findLast((block) => block.type === 'text')?.text;
  if (text === undefined) return null;
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return null;
  }
  const parsed = outputSchema(candidates.map(({ id }) => id)).safeParse(json);
  return parsed.success ? parsed.data.suggestions : null;
}
