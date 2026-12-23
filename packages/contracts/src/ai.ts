import { z } from 'zod';
import { localeSchema } from './auth.js';

export const DIETS = ['vegetarian', 'vegan', 'no-seafood'] as const;
export const dietSchema = z.enum(DIETS);
export type Diet = z.infer<typeof dietSchema>;

export const MIN_TARGET_KCAL = 300;
export const MAX_TARGET_KCAL = 1200;
export const MAX_SUGGESTION_TEXT = 160;

/** `POST /ai/bowl-suggestions` (design §9.1). No field carries free text, and unknown keys are refused. */
export const bowlSuggestionsRequestSchema = z.strictObject({
  targetKcal: z.int().min(MIN_TARGET_KCAL).max(MAX_TARGET_KCAL),
  exclude: z.array(z.uuid()).max(50).optional(),
  diet: z.array(dietSchema).max(DIETS.length).optional(),
  locale: localeSchema,
});
export type BowlSuggestionsRequest = z.infer<typeof bowlSuggestionsRequestSchema>;

export const bowlSuggestionSchema = z.strictObject({
  name: z.string().min(1).max(MAX_SUGGESTION_TEXT),
  reason: z.string().min(1).max(MAX_SUGGESTION_TEXT),
  items: z.array(z.strictObject({ ingredientId: z.uuid(), portions: z.int().min(1).max(5) })),
  kcal: z.int(),
  priceVnd: z.int(),
});
export type BowlSuggestion = z.infer<typeof bowlSuggestionSchema>;

/** Empty when no valid bowl of the candidates is on target. */
export const bowlSuggestionsSchema = z.strictObject({
  source: z.enum(['model', 'fallback']),
  suggestions: z.array(bowlSuggestionSchema).max(3),
});
export type BowlSuggestionsView = z.infer<typeof bowlSuggestionsSchema>;
