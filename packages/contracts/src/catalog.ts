import { z } from 'zod';
import { MAX_PAGE_SIZE } from './common.js';

export const INT4_MAX = 2_147_483_647;
export const MAX_RECIPE_ITEMS = 20;
export const MAX_QUOTE_ITEMS = 20;

const INGREDIENT_CATEGORIES = ['BASE', 'PROTEIN', 'TOPPING', 'SAUCE', 'CRUNCH'] as const;
export const ingredientCategorySchema = z.enum(INGREDIENT_CATEGORIES);

const PRODUCT_KINDS = ['SIGNATURE_BOWL', 'SIDE'] as const;
export const productKindSchema = z.enum(PRODUCT_KINDS);

export const slugSchema = z
  .string()
  .max(100)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

const nonNegativeInt = z.int().min(0).max(INT4_MAX);
const positiveInt = z.int().min(1).max(INT4_MAX);
const portions = z.int().min(1).max(5);
const name = z.string().trim().min(1).max(100);
const description = z.string().trim().min(1).max(500);
const imageUrl = z.url({ protocol: /^https?$/ }).max(2048);

export const slugParamsSchema = z.strictObject({ slug: slugSchema });
export type SlugParams = z.infer<typeof slugParamsSchema>;

export const catalogPageQuerySchema = z.strictObject({
  cursor: z.string().min(1).max(200).optional(),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(MAX_PAGE_SIZE),
});
export type CatalogPageQuery = z.infer<typeof catalogPageQuerySchema>;

export const ingredientSchema = z.strictObject({
  id: z.uuid(),
  slug: z.string(),
  nameEn: z.string(),
  nameVi: z.string(),
  category: ingredientCategorySchema,
  kcalPerPortion: z.int(),
  priceVnd: z.int(),
  portionGrams: z.int(),
  maxPortions: z.int(),
  tags: z.array(z.string()),
  isAvailable: z.boolean(),
});
export type IngredientView = z.infer<typeof ingredientSchema>;

export const adminIngredientSchema = ingredientSchema.extend({
  archivedAt: z.iso.datetime().nullable(),
});
export type AdminIngredientView = z.infer<typeof adminIngredientSchema>;

const normalizedId = z.uuid().transform((id) => id.toLowerCase());

export const recipeItemSchema = z.strictObject({ ingredientId: normalizedId, portions });
export type RecipeItem = z.infer<typeof recipeItemSchema>;

export const productSchema = z.strictObject({
  id: z.uuid(),
  slug: z.string(),
  kind: productKindSchema,
  nameEn: z.string(),
  nameVi: z.string(),
  descEn: z.string(),
  descVi: z.string(),
  priceVnd: z.int(),
  kcal: z.int(),
  imageUrl: z.string().nullable(),
  isAvailable: z.boolean(),
  recipe: z.array(recipeItemSchema),
});
export type ProductView = z.infer<typeof productSchema>;

export const adminProductSchema = productSchema.extend({
  archivedAt: z.iso.datetime().nullable(),
});
export type AdminProductView = z.infer<typeof adminProductSchema>;

export const recipeSchema = z
  .array(recipeItemSchema)
  .min(1)
  .max(MAX_RECIPE_ITEMS)
  .superRefine((items, context) => {
    const seen = new Set<string>();
    for (const [index, item] of items.entries()) {
      if (seen.has(item.ingredientId))
        context.addIssue({
          code: 'custom',
          path: [index, 'ingredientId'],
          message: 'An ingredient appears twice in the recipe.',
        });
      seen.add(item.ingredientId);
    }
  });

export const createIngredientBodySchema = z.strictObject({
  slug: slugSchema,
  nameEn: name,
  nameVi: name,
  category: ingredientCategorySchema,
  kcalPerPortion: nonNegativeInt,
  priceVnd: nonNegativeInt,
  portionGrams: positiveInt,
  maxPortions: portions.default(3),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  isAvailable: z.boolean().default(true),
});
export type CreateIngredientBody = z.infer<typeof createIngredientBodySchema>;

export const patchIngredientBodySchema = z.strictObject({
  slug: slugSchema.optional(),
  nameEn: name.optional(),
  nameVi: name.optional(),
  category: ingredientCategorySchema.optional(),
  kcalPerPortion: nonNegativeInt.optional(),
  priceVnd: nonNegativeInt.optional(),
  portionGrams: positiveInt.optional(),
  maxPortions: portions.optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
  isAvailable: z.boolean().optional(),
});
export type PatchIngredientBody = z.infer<typeof patchIngredientBodySchema>;

const productFields = {
  slug: slugSchema,
  nameEn: name,
  nameVi: name,
  descEn: description,
  descVi: description,
  priceVnd: nonNegativeInt,
  imageUrl: imageUrl.nullable().default(null),
  isAvailable: z.boolean().default(true),
};

export const createProductBodySchema = z
  .strictObject({
    kind: productKindSchema,
    ...productFields,
    kcal: nonNegativeInt.optional(),
    recipe: recipeSchema.optional(),
  })
  .superRefine((body, context) => {
    const side = body.kind === 'SIDE';
    const reject = (key: 'kcal' | 'recipe', message: string) => {
      context.addIssue({ code: 'custom', path: [key], message });
    };
    if (side && body.kcal === undefined) reject('kcal', 'A side needs its kcal.');
    if (side && body.recipe !== undefined) reject('recipe', 'A side has no recipe.');
    if (!side && body.recipe === undefined) reject('recipe', 'A signature bowl needs its recipe.');
    if (!side && body.kcal !== undefined)
      reject('kcal', 'A signature bowl’s kcal comes from its recipe.');
  });
export type CreateProductBody = z.infer<typeof createProductBodySchema>;

export const patchProductBodySchema = z.strictObject({
  slug: slugSchema.optional(),
  nameEn: name.optional(),
  nameVi: name.optional(),
  descEn: description.optional(),
  descVi: description.optional(),
  priceVnd: nonNegativeInt.optional(),
  kcal: nonNegativeInt.optional(),
  imageUrl: imageUrl.nullable().optional(),
  isAvailable: z.boolean().optional(),
});
export type PatchProductBody = z.infer<typeof patchProductBodySchema>;

export const replaceRecipeBodySchema = z.strictObject({ recipe: recipeSchema });
export type ReplaceRecipeBody = z.infer<typeof replaceRecipeBodySchema>;

export const quoteBodySchema = z.strictObject({
  selection: z
    .array(z.strictObject({ ingredientId: normalizedId, portions: z.int() }))
    .max(MAX_QUOTE_ITEMS),
});
export type QuoteBody = z.infer<typeof quoteBodySchema>;

export const violationSchema = z.discriminatedUnion('code', [
  z.strictObject({ code: z.literal('UNKNOWN_INGREDIENT'), ingredientId: z.string() }),
  z.strictObject({ code: z.literal('UNAVAILABLE_INGREDIENT'), ingredientId: z.string() }),
  z.strictObject({ code: z.literal('DUPLICATE_INGREDIENT'), ingredientId: z.string() }),
  z.strictObject({
    code: z.literal('INVALID_PORTIONS'),
    ingredientId: z.string(),
    portions: z.number(),
    maxPortions: z.int(),
  }),
  z.strictObject({
    code: z.literal('TOO_FEW'),
    category: ingredientCategorySchema,
    count: z.int(),
    min: z.int(),
  }),
  z.strictObject({
    code: z.literal('TOO_MANY'),
    category: ingredientCategorySchema,
    count: z.int(),
    max: z.int(),
  }),
]);

export const bowlQuoteSchema = z.discriminatedUnion('ok', [
  z.strictObject({ ok: z.literal(true), kcal: z.int(), priceVnd: z.int() }),
  z.strictObject({ ok: z.literal(false), violations: z.array(violationSchema) }),
]);
export type BowlQuoteView = z.infer<typeof bowlQuoteSchema>;
