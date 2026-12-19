import {
  adminIngredientSchema,
  adminProductSchema,
  type AdminIngredientView,
  type AdminProductView,
} from '@poke-life/contracts';
import type { ApiClient } from '../../../shared/api/client.js';

export const uuid = (suffix: string) => `00000000-0000-4000-8000-${suffix.padStart(12, '0')}`;

export const ingredient = (
  slug: string,
  id: string,
  fields: Partial<AdminIngredientView> = {},
): AdminIngredientView =>
  adminIngredientSchema.parse({
    id: uuid(id),
    slug,
    nameEn: slug,
    nameVi: slug,
    category: 'TOPPING',
    kcalPerPortion: 0,
    priceVnd: 0,
    portionGrams: 50,
    maxPortions: 3,
    tags: [],
    isAvailable: true,
    archivedAt: null,
    ...fields,
  });

export const RICE = ingredient('rice', 'c01', {
  nameEn: 'Sushi rice',
  nameVi: 'Cơm sushi',
  category: 'BASE',
  kcalPerPortion: 240,
  priceVnd: 10000,
});
export const SALMON = ingredient('salmon', 'c02', {
  nameEn: 'Salmon',
  nameVi: 'Cá hồi',
  category: 'PROTEIN',
  kcalPerPortion: 180,
  priceVnd: 45000,
});
export const EDAMAME = ingredient('edamame', 'c03', {
  nameEn: 'Edamame',
  nameVi: 'Đậu nành Nhật',
  kcalPerPortion: 60,
  priceVnd: 10000,
  tags: ['vegan', 'vegetarian'],
});
export const SHOYU = ingredient('shoyu', 'c04', {
  nameEn: 'Shoyu',
  nameVi: 'Nước tương',
  category: 'SAUCE',
  kcalPerPortion: 45,
  priceVnd: 5000,
});
export const GONE = ingredient('tempura', 'c05', {
  nameEn: 'Tempura flakes',
  archivedAt: '2026-12-18T00:00:00.000Z',
});

export const BOWL: AdminProductView = adminProductSchema.parse({
  id: uuid('b01'),
  slug: 'classic-salmon',
  kind: 'SIGNATURE_BOWL',
  nameEn: 'Classic Salmon',
  nameVi: 'Cá hồi truyền thống',
  descEn: 'Salmon on sushi rice.',
  descVi: 'Cá hồi trên cơm sushi.',
  priceVnd: 159000,
  kcal: 525,
  imageUrl: '/images/products/classic-salmon-1024.webp',
  isAvailable: true,
  recipe: [RICE, SALMON, EDAMAME, SHOYU].map(({ id }) => ({ ingredientId: id, portions: 1 })),
  archivedAt: null,
});
export const SIDE: AdminProductView = adminProductSchema.parse({
  ...BOWL,
  id: uuid('b02'),
  slug: 'miso-soup',
  kind: 'SIDE',
  nameEn: 'Miso soup',
  nameVi: 'Súp miso',
  priceVnd: 25000,
  kcal: 80,
  imageUrl: '/images/products/miso-soup-1024.webp',
  recipe: [],
});
export const OLD_SIDE: AdminProductView = {
  ...SIDE,
  id: uuid('b03'),
  slug: 'old-soup',
  archivedAt: GONE.archivedAt,
};

export const CATALOG = {
  ingredients: [EDAMAME, RICE, SALMON, SHOYU, GONE],
  products: [BOWL, SIDE, OLD_SIDE],
};

const written = (path: string) => (path.startsWith('/admin/products') ? BOWL : EDAMAME);

export function recordingClient(answer: (path: string) => unknown = written) {
  const sent: { path: string; method: string | undefined; body: unknown }[] = [];
  const client = {
    request: (path: string, parser: { parse: (value: unknown) => unknown }, init?: RequestInit) => {
      sent.push({
        path,
        method: init?.method,
        body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
      });
      return Promise.resolve().then(() => parser.parse(answer(path)));
    },
  } as Pick<ApiClient, 'request'>;
  return { client, sent };
}
