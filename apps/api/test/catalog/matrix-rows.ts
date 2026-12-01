import type { PrismaClient } from '@prisma/client';
import type { MatrixRow } from '../authz/matrix.js';

const ingredient = (suffix: string) => ({
  id: `00000000-0000-4000-8000-000000000${suffix}`,
  slug: `matrix-ingredient-${suffix}`,
  nameEn: 'Matrix ingredient',
  nameVi: 'Nguyên liệu',
  category: 'BASE' as const,
  kcalPerPortion: 100,
  priceVnd: 10_000,
  portionGrams: 100,
  tags: [],
});
const product = (suffix: string) => ({
  id: `00000000-0000-4000-8000-000000000${suffix}`,
  slug: `matrix-product-${suffix}`,
  kind: 'SIGNATURE_BOWL' as const,
  nameEn: 'Matrix bowl',
  nameVi: 'Bát',
  descEn: 'A matrix bowl',
  descVi: 'Bát thử',
  priceVnd: 100_000,
});
const readIngredient = ingredient('601');
const patchIngredient = ingredient('602');
const archiveIngredient = ingredient('603');
const readProduct = product('701');
const patchProduct = product('702');
const recipeProduct = product('703');
const archiveProduct = product('704');

export async function seedMatrixCatalog(prisma: PrismaClient): Promise<void> {
  await prisma.ingredient.createMany({
    data: [readIngredient, patchIngredient, archiveIngredient],
  });
  for (const row of [readProduct, patchProduct, recipeProduct, archiveProduct])
    await prisma.product.create({
      data: { ...row, recipe: { create: { ingredientId: readIngredient.id, portions: 1 } } },
    });
}

const publicStatus = {
  anon: 200,
  customerA: 200,
  customerB: 200,
  realAdmin: 200,
  sandbox1Admin: 200,
  sandbox2Admin: 200,
  sandbox1Customer: 200,
  sandbox2Customer: 200,
};
const readStatus = {
  ...publicStatus,
  anon: 401,
  customerA: 403,
  customerB: 403,
  sandbox1Customer: 403,
  sandbox2Customer: 403,
};
const write = (status = 200) => ({
  expect: { ...readStatus, realAdmin: status, sandbox1Admin: 403, sandbox2Admin: 403 },
  codes: {
    anon: 'UNAUTHENTICATED',
    customerA: 'FORBIDDEN',
    customerB: 'FORBIDDEN',
    sandbox1Customer: 'FORBIDDEN',
    sandbox2Customer: 'FORBIDDEN',
    sandbox1Admin: 'DEMO_READ_ONLY',
    sandbox2Admin: 'DEMO_READ_ONLY',
  },
});

export const CATALOG_ROWS: MatrixRow[] = [
  { route: 'GET /api/docs', unprefixed: true, expect: publicStatus },
  { route: 'GET /ingredients', expect: publicStatus },
  { route: 'GET /products', expect: publicStatus },
  { route: 'GET /products/:slug', path: `/products/${readProduct.slug}`, expect: publicStatus },
  { route: 'POST /bowls/quote', body: { selection: [] }, expect: publicStatus },
  { route: 'GET /admin/ingredients', expect: readStatus },
  { route: 'GET /admin/products', expect: readStatus },
  {
    route: 'POST /admin/ingredients',
    body: {
      slug: 'matrix-created-ingredient',
      nameEn: 'Created ingredient',
      nameVi: 'Nguyên liệu mới',
      category: 'TOPPING',
      kcalPerPortion: 50,
      priceVnd: 5_000,
      portionGrams: 50,
    },
    ...write(201),
  },
  {
    route: 'PATCH /admin/ingredients/:id',
    path: `/admin/ingredients/${patchIngredient.id}`,
    body: { kcalPerPortion: 120 },
    ...write(),
  },
  {
    route: 'POST /admin/ingredients/:id/archive',
    path: `/admin/ingredients/${archiveIngredient.id}/archive`,
    ...write(),
  },
  {
    route: 'POST /admin/products',
    body: {
      slug: 'matrix-created-product',
      kind: 'SIGNATURE_BOWL',
      nameEn: 'Created bowl',
      nameVi: 'Bát mới',
      descEn: 'A created bowl',
      descVi: 'Bát thử mới',
      priceVnd: 100_000,
      recipe: [{ ingredientId: readIngredient.id, portions: 1 }],
    },
    ...write(201),
  },
  {
    route: 'PATCH /admin/products/:id',
    path: `/admin/products/${patchProduct.id}`,
    body: { priceVnd: 120_000 },
    ...write(),
  },
  {
    route: 'PATCH /admin/products/:id/recipe',
    path: `/admin/products/${recipeProduct.id}/recipe`,
    body: { recipe: [{ ingredientId: readIngredient.id, portions: 2 }] },
    ...write(),
  },
  {
    route: 'POST /admin/products/:id/archive',
    path: `/admin/products/${archiveProduct.id}/archive`,
    ...write(),
  },
];
