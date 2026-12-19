import {
  adminIngredientSchema,
  adminProductSchema,
  createIngredientBodySchema,
  createProductBodySchema,
  MAX_PAGE_SIZE,
  patchIngredientBodySchema,
  patchProductBodySchema,
  replaceRecipeBodySchema,
  type AdminIngredientView,
  type AdminProductView,
  type ErrorCode,
  type RecipeItem,
} from '@poke-life/contracts';
import { bowlKcal } from '@poke-life/domain';
import { queryOptions } from '@tanstack/react-query';
import { ApiError } from '../../../shared/api/api-error.js';
import type { ApiClient, Parser } from '../../../shared/api/client.js';
import type { MessageKey } from '../../../shared/i18n/messages.js';
import { formText } from '../../auth/AuthForm.js';
import { errorMessageKey } from '../../auth/error-message.js';
import { retryOnlyServerErrors } from '../../orders/OrderPlacedPage.js';

type Client = Pick<ApiClient, 'request'>;

const INGREDIENTS = '/admin/ingredients';
const PRODUCTS = '/admin/products';
export const PORTIONS = 'portions.';
export const MAX_RECIPE_PORTIONS = 5;

async function allPages<T extends { slug: string }>(
  client: Client,
  path: string,
  parser: Parser<T[]>,
  cursor?: string,
): Promise<T[]> {
  const after = cursor === undefined ? '' : `&cursor=${encodeURIComponent(cursor)}`;
  const page = await client.request(`${path}?limit=${String(MAX_PAGE_SIZE)}${after}`, parser);
  const last = page.at(-1);
  if (page.length < MAX_PAGE_SIZE || !last) return page;
  return [...page, ...(await allPages(client, path, parser, last.slug))];
}

export interface Catalog {
  ingredients: AdminIngredientView[];
  products: AdminProductView[];
}

export const catalogQuery = (client: Client, viewer: string) =>
  queryOptions({
    queryKey: ['admin-catalog', viewer],
    queryFn: async (): Promise<Catalog> => {
      const [ingredients, products] = await Promise.all([
        allPages(client, INGREDIENTS, adminIngredientSchema.array()),
        allPages(client, PRODUCTS, adminProductSchema.array()),
      ]);
      return { ingredients, products };
    },
    retry: retryOnlyServerErrors,
  });

export const FIELD_KINDS = {
  kind: 'kind',
  slug: 'text',
  nameEn: 'text',
  nameVi: 'text',
  descEn: 'text',
  descVi: 'text',
  category: 'category',
  kcalPerPortion: 'number',
  kcal: 'number',
  priceVnd: 'number',
  portionGrams: 'number',
  maxPortions: 'number',
  tags: 'tags',
  isAvailable: 'check',
} as const;

export type FieldName = keyof typeof FIELD_KINDS;

export const INGREDIENT_FIELDS = [
  'slug',
  'nameEn',
  'nameVi',
  'category',
  'kcalPerPortion',
  'priceVnd',
  'portionGrams',
  'maxPortions',
  'tags',
  'isAvailable',
] as const satisfies readonly FieldName[];

const PRODUCT_FIELDS = [
  'slug',
  'nameEn',
  'nameVi',
  'descEn',
  'descVi',
  'priceVnd',
  'isAvailable',
] as const satisfies readonly FieldName[];

export function productFields(kind: string): readonly FieldName[] {
  return kind === 'SIDE' ? [...PRODUCT_FIELDS, 'kcal'] : PRODUCT_FIELDS;
}

const INVALID: Record<FieldName | 'recipe', MessageKey> = {
  kind: 'errors.VALIDATION_FAILED',
  slug: 'admin.catalog.invalid.slug',
  nameEn: 'admin.catalog.invalid.name',
  nameVi: 'admin.catalog.invalid.name',
  descEn: 'admin.catalog.invalid.description',
  descVi: 'admin.catalog.invalid.description',
  category: 'errors.VALIDATION_FAILED',
  kcalPerPortion: 'admin.catalog.invalid.amount',
  kcal: 'admin.catalog.invalid.amount',
  priceVnd: 'admin.catalog.invalid.amount',
  portionGrams: 'admin.catalog.invalid.grams',
  maxPortions: 'admin.catalog.invalid.maxPortions',
  tags: 'admin.catalog.invalid.tags',
  isAvailable: 'errors.VALIDATION_FAILED',
  recipe: 'admin.catalog.invalid.recipe',
};

function fieldValue(form: FormData, name: FieldName): unknown {
  const text = formText(form, name).trim();
  switch (FIELD_KINDS[name]) {
    case 'check':
      return form.has(name);
    case 'number': {
      const digits = text.replace(/\s/g, '');
      if (digits === '') return undefined;
      return /^\d+$/.test(digits) ? Number(digits) : digits;
    }
    case 'tags':
      return text
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean);
    default:
      return text;
  }
}

export function recipeFrom(form: FormData): RecipeItem[] {
  return [...form.entries()].flatMap(([name, value]) => {
    const text = typeof value === 'string' ? value.trim() : '';
    const portions = text === '' ? 0 : Number(text);
    return name.startsWith(PORTIONS) && portions !== 0
      ? [{ ingredientId: name.slice(PORTIONS.length), portions }]
      : [];
  });
}

export function recipeKcal(
  ingredients: readonly AdminIngredientView[],
  recipe: readonly RecipeItem[],
): number {
  const known = new Set(ingredients.map((ingredient) => ingredient.id));
  const counted = recipe.filter(
    ({ ingredientId, portions }) =>
      known.has(ingredientId) &&
      Number.isInteger(portions) &&
      portions >= 1 &&
      portions <= MAX_RECIPE_PORTIONS,
  );
  return bowlKcal(ingredients, counted);
}

export interface CatalogRequest {
  path: string;
  method: 'POST' | 'PATCH';
  body?: unknown;
  parser: Parser<{ id: string }>;
  recipe?: readonly RecipeItem[];
}

export type FieldErrors = Readonly<Partial<Record<string, MessageKey>>>;

export type Built = { request: CatalogRequest; errors?: undefined } | { errors: FieldErrors };

interface Schema<T> {
  safeParse(
    value: unknown,
  ): { success: true; data: T } | { success: false; error: { issues: { path: PropertyKey[] }[] } };
}

function built<T>(
  schema: Schema<T>,
  values: Readonly<Record<string, unknown>>,
  request: (body: T) => CatalogRequest,
  recipe: readonly RecipeItem[] = [],
): Built {
  const parsed = schema.safeParse(values);
  if (parsed.success) return { request: { ...request(parsed.data), recipe } };
  const errors: Record<string, MessageKey> = {};
  for (const { path } of parsed.error.issues) {
    const [field, index] = path;
    const item = field === 'recipe' && typeof index === 'number' ? recipe[index] : null;
    if (item) errors[`${PORTIONS}${item.ingredientId}`] = 'admin.catalog.invalid.portions';
    else if (typeof field === 'string' && field in INVALID)
      errors[field] ??= INVALID[field as keyof typeof INVALID];
  }
  return { errors };
}

function valuesOf(form: FormData, fields: readonly FieldName[]) {
  return Object.fromEntries(fields.map((name) => [name, fieldValue(form, name)]));
}

const at = (base: string, id: string, action = '') => `${base}/${encodeURIComponent(id)}${action}`;

export function ingredientRequest(item: AdminIngredientView | null, form: FormData): Built {
  const values = valuesOf(form, INGREDIENT_FIELDS);
  const parser = adminIngredientSchema;
  return item
    ? built(patchIngredientBodySchema, values, (body) => ({
        path: at(INGREDIENTS, item.id),
        method: 'PATCH',
        body,
        parser,
      }))
    : built(createIngredientBodySchema, values, (body) => ({
        path: INGREDIENTS,
        method: 'POST',
        body,
        parser,
      }));
}

const withoutPhoto = (body: object) =>
  Object.fromEntries(Object.entries(body).filter(([key]) => key !== 'imageUrl'));

export function productRequest(item: AdminProductView | null, form: FormData): Built {
  const kind = item?.kind ?? formText(form, 'kind');
  const values = valuesOf(form, productFields(kind));
  const parser = adminProductSchema;
  if (item)
    return built(patchProductBodySchema, values, (body) => ({
      path: at(PRODUCTS, item.id),
      method: 'PATCH',
      body,
      parser,
    }));
  const recipe = recipeFrom(form);
  const bowl = kind === 'SIDE' ? {} : { recipe };
  return built(
    createProductBodySchema,
    { kind, ...values, ...bowl },
    (body) => ({ path: PRODUCTS, method: 'POST', body: withoutPhoto(body), parser }),
    recipe,
  );
}

export function recipeRequest(item: AdminProductView, form: FormData): Built {
  const recipe = recipeFrom(form);
  return built(
    replaceRecipeBodySchema,
    { recipe },
    (body) => ({
      path: at(PRODUCTS, item.id, '/recipe'),
      method: 'PATCH',
      body,
      parser: adminProductSchema,
    }),
    recipe,
  );
}

export const availabilityRequest = (item: AdminIngredientView): CatalogRequest => ({
  path: at(INGREDIENTS, item.id),
  method: 'PATCH',
  body: { isAvailable: !item.isAvailable },
  parser: adminIngredientSchema,
});

export const archiveRequest = (item: AdminIngredientView | AdminProductView): CatalogRequest =>
  'kind' in item
    ? { path: at(PRODUCTS, item.id, '/archive'), method: 'POST', parser: adminProductSchema }
    : { path: at(INGREDIENTS, item.id, '/archive'), method: 'POST', parser: adminIngredientSchema };

export function write(client: Client, { path, method, body, parser }: CatalogRequest) {
  const sent = body === undefined ? {} : { body: JSON.stringify(body) };
  return client.request(path, parser, { method, ...sent });
}

const WRITE_FAILURES: Partial<Record<ErrorCode, MessageKey>> = {
  SLUG_TAKEN: 'admin.catalog.failure.SLUG_TAKEN',
  DEMO_READ_ONLY: 'admin.catalog.failure.DEMO_READ_ONLY',
  NOT_FOUND: 'admin.catalog.failure.NOT_FOUND',
};

export type Outcome =
  { id: string; errors?: undefined } | { failure: MessageKey; errors?: FieldErrors };

const RECIPE_INGREDIENT = /^recipe\.(\d+)\.ingredientId$/;

function recipeErrors(error: ApiError, recipe: readonly RecipeItem[] = []): FieldErrors {
  return Object.fromEntries(
    (error.errors ?? []).flatMap(({ path }) => {
      const index = RECIPE_INGREDIENT.exec(path)?.[1];
      const item = index === undefined ? undefined : recipe[Number(index)];
      return item ? [[`${PORTIONS}${item.ingredientId}`, 'admin.catalog.invalid.archived']] : [];
    }),
  );
}

export async function attempt(client: Client, request: CatalogRequest): Promise<Outcome> {
  try {
    return { id: (await write(client, request)).id };
  } catch (error) {
    if (!(error instanceof ApiError)) return { failure: errorMessageKey(error) };
    const failure = WRITE_FAILURES[error.code] ?? errorMessageKey(error);
    if (error.code === 'SLUG_TAKEN') return { failure, errors: { slug: failure } };
    const recipe = recipeErrors(error, request.recipe);
    return Object.keys(recipe).length > 0 ? { failure, errors: recipe } : { failure };
  }
}
