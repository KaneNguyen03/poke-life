import type {
  AdminIngredientView,
  AdminProductView,
  CatalogPageQuery,
  IngredientView,
  ProductView,
} from '@poke-life/contracts';
import { bowlKcal } from '@poke-life/domain';
import type { Ingredient, Prisma } from '@prisma/client';

export const ACTIVE = { archivedAt: null } as const;

export function pageOf<W extends object>(page: CatalogPageQuery, where: W) {
  return {
    where: { ...where, ...(page.cursor === undefined ? {} : { slug: { gt: page.cursor } }) },
    orderBy: { slug: 'asc' as const },
    take: page.limit,
  };
}

export function definedFields<T extends object>(body: T) {
  return Object.fromEntries(Object.entries(body).filter(([, value]) => value !== undefined)) as {
    [K in keyof T]?: Exclude<T[K], undefined>;
  };
}

export const productInclude = {
  recipe: {
    select: {
      ingredientId: true,
      portions: true,
      ingredient: { select: { id: true, kcalPerPortion: true } },
    },
    orderBy: { ingredient: { slug: 'asc' } },
  },
} as const satisfies Prisma.ProductInclude;

export type ProductRow = Prisma.ProductGetPayload<{ include: typeof productInclude }>;

export function toIngredient(row: Ingredient): IngredientView {
  return {
    id: row.id,
    slug: row.slug,
    nameEn: row.nameEn,
    nameVi: row.nameVi,
    category: row.category,
    kcalPerPortion: row.kcalPerPortion,
    priceVnd: row.priceVnd,
    portionGrams: row.portionGrams,
    maxPortions: row.maxPortions,
    tags: row.tags,
    isAvailable: row.isAvailable,
  };
}

export function toAdminIngredient(row: Ingredient): AdminIngredientView {
  return { ...toIngredient(row), archivedAt: row.archivedAt?.toISOString() ?? null };
}

export function productKcal(row: ProductRow): number {
  if (row.kind === 'SIDE') {
    if (row.kcal === null) throw new Error(`Side ${row.id} has no kcal`);
    return row.kcal;
  }
  return bowlKcal(
    row.recipe.map((item) => item.ingredient),
    row.recipe,
  );
}

export function toProduct(row: ProductRow): ProductView {
  return {
    id: row.id,
    slug: row.slug,
    kind: row.kind,
    nameEn: row.nameEn,
    nameVi: row.nameVi,
    descEn: row.descEn,
    descVi: row.descVi,
    priceVnd: row.priceVnd,
    kcal: productKcal(row),
    imageUrl: row.imageUrl,
    isAvailable: row.isAvailable,
    recipe: row.recipe.map(({ ingredientId, portions }) => ({ ingredientId, portions })),
  };
}

export function toAdminProduct(row: ProductRow): AdminProductView {
  return { ...toProduct(row), archivedAt: row.archivedAt?.toISOString() ?? null };
}
