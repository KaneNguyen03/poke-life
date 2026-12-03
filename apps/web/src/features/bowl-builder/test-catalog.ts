import { ingredientSchema, productSchema } from '@poke-life/contracts';
import type { Selection } from '@poke-life/domain';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const ingredient = (
  n: number,
  [slug, nameEn, nameVi]: [string, string, string],
  category: string,
  kcalPerPortion: number,
  priceVnd: number,
  maxPortions: number,
) =>
  ingredientSchema.parse({
    id: id(n),
    slug,
    nameEn,
    nameVi,
    category,
    kcalPerPortion,
    priceVnd,
    portionGrams: 100,
    maxPortions,
    tags: [],
    isAvailable: true,
  });

export const RICE = ingredient(1, ['rice', 'Sushi rice', 'Cơm sushi'], 'BASE', 240, 10_000, 2);
export const SALMON = ingredient(2, ['salmon', 'Salmon', 'Cá hồi'], 'PROTEIN', 180, 45_000, 3);
export const EDAMAME = ingredient(
  3,
  ['edamame', 'Edamame', 'Đậu nành Nhật'],
  'TOPPING',
  60,
  10_000,
  3,
);
export const SHOYU = ingredient(4, ['shoyu', 'Shoyu', 'Nước tương shoyu'], 'SAUCE', 45, 5_000, 2);
export const INGREDIENTS = [RICE, SALMON, EDAMAME, SHOYU];

export const PLAN_BOWL: Selection[] = [
  { ingredientId: RICE.id, portions: 1 },
  { ingredientId: SALMON.id, portions: 2 },
  { ingredientId: EDAMAME.id, portions: 1 },
  { ingredientId: SHOYU.id, portions: 1 },
];

const product = (
  n: number,
  [slug, nameEn, nameVi]: [string, string, string],
  priceVnd: number,
  kcal: number,
  isAvailable = true,
) =>
  productSchema.parse({
    id: id(100 + n),
    slug,
    kind: 'SIDE',
    nameEn,
    nameVi,
    descEn: `${nameEn}.`,
    descVi: `${nameVi}.`,
    priceVnd,
    kcal,
    imageUrl: null,
    isAvailable,
    recipe: [],
  });

export const MISO_SOUP = product(1, ['miso-soup', 'Miso soup', 'Súp miso'], 25_000, 40);
export const MATCHA_MOCHI = product(
  2,
  ['matcha-mochi', 'Matcha mochi', 'Bánh mochi trà xanh'],
  35_000,
  160,
  false,
);
