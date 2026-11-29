import type { IngredientCategory } from '@prisma/client';

// The seed catalog, shared by both profiles. Plan scenarios rely on rice 240 kcal per portion,
// salmon 180, edamame 60 and shoyu 45. Prices are whole VND.

export interface SeedIngredient {
  slug: string;
  nameEn: string;
  nameVi: string;
  category: IngredientCategory;
  kcalPerPortion: number;
  priceVnd: number;
  portionGrams: number;
  tags: string[];
  maxPortions: number;
}

export interface SeedProduct {
  slug: string;
  nameEn: string;
  nameVi: string;
  descEn: string;
  descVi: string;
  priceVnd: number;
}

export interface SeedBowl extends SeedProduct {
  recipe: Record<string, number>; // ingredient slug -> portions
}

export interface SeedSide extends SeedProduct {
  kcal: number;
}

const VEGAN = ['vegan', 'vegetarian'];

function ingredient(
  slug: string,
  nameEn: string,
  nameVi: string,
  category: IngredientCategory,
  kcalPerPortion: number,
  priceVnd: number,
  portionGrams: number,
  tags: string[],
  maxPortions = 3,
): SeedIngredient {
  return {
    slug,
    nameEn,
    nameVi,
    category,
    kcalPerPortion,
    priceVnd,
    portionGrams,
    tags,
    maxPortions,
  };
}

export const INGREDIENTS: readonly SeedIngredient[] = [
  ingredient('rice', 'Sushi rice', 'Cơm sushi', 'BASE', 240, 10_000, 150, VEGAN, 2),
  ingredient('brown-rice', 'Brown rice', 'Cơm gạo lứt', 'BASE', 220, 12_000, 150, VEGAN, 2),
  ingredient('mixed-greens', 'Mixed greens', 'Rau xanh trộn', 'BASE', 25, 10_000, 80, VEGAN, 2),
  ingredient('salmon', 'Salmon', 'Cá hồi', 'PROTEIN', 180, 45_000, 100, ['seafood']),
  ingredient('tuna', 'Tuna', 'Cá ngừ', 'PROTEIN', 130, 50_000, 100, ['seafood']),
  ingredient('shrimp', 'Shrimp', 'Tôm', 'PROTEIN', 100, 40_000, 100, ['seafood']),
  ingredient('tofu', 'Tofu', 'Đậu hũ', 'PROTEIN', 120, 25_000, 120, VEGAN),
  ingredient('teriyaki-chicken', 'Teriyaki chicken', 'Gà teriyaki', 'PROTEIN', 190, 35_000, 100, [
    'meat',
  ]),
  ingredient('edamame', 'Edamame', 'Đậu nành Nhật', 'TOPPING', 60, 10_000, 50, VEGAN),
  ingredient('avocado', 'Avocado', 'Bơ', 'TOPPING', 80, 15_000, 50, VEGAN),
  ingredient('cucumber', 'Cucumber', 'Dưa leo', 'TOPPING', 8, 5_000, 50, VEGAN),
  ingredient('mango', 'Mango', 'Xoài', 'TOPPING', 50, 12_000, 60, VEGAN),
  ingredient('seaweed-salad', 'Seaweed salad', 'Gỏi rong biển', 'TOPPING', 45, 12_000, 50, VEGAN),
  ingredient('pickled-ginger', 'Pickled ginger', 'Gừng hồng', 'TOPPING', 10, 5_000, 20, VEGAN),
  ingredient('shoyu', 'Shoyu', 'Nước tương shoyu', 'SAUCE', 45, 5_000, 30, VEGAN, 2),
  ingredient(
    'spicy-mayo',
    'Spicy mayo',
    'Sốt mayo cay',
    'SAUCE',
    110,
    8_000,
    30,
    ['vegetarian'],
    2,
  ),
  ingredient('ponzu', 'Ponzu', 'Sốt ponzu', 'SAUCE', 20, 5_000, 30, ['seafood'], 2),
  ingredient('crispy-onion', 'Crispy onion', 'Hành phi', 'CRUNCH', 70, 6_000, 15, VEGAN, 2),
  ingredient('sesame', 'Toasted sesame', 'Mè rang', 'CRUNCH', 50, 4_000, 10, VEGAN, 2),
  ingredient(
    'tempura-flakes',
    'Tempura flakes',
    'Vụn tempura',
    'CRUNCH',
    60,
    6_000,
    15,
    ['vegetarian'],
    2,
  ),
];

export const SIGNATURE_BOWLS: readonly SeedBowl[] = [
  {
    slug: 'classic-salmon',
    nameEn: 'Classic Salmon',
    nameVi: 'Cá hồi truyền thống',
    descEn: 'Salmon on sushi rice with edamame, cucumber, avocado and shoyu.',
    descVi: 'Cá hồi trên cơm sushi với đậu nành Nhật, dưa leo, bơ và nước tương.',
    priceVnd: 159_000,
    recipe: { rice: 1, salmon: 2, edamame: 1, cucumber: 1, avocado: 1, shoyu: 1, sesame: 1 },
  },
  {
    slug: 'spicy-tuna',
    nameEn: 'Spicy Tuna',
    nameVi: 'Cá ngừ cay',
    descEn: 'Tuna with seaweed salad, cucumber, spicy mayo and tempura flakes.',
    descVi: 'Cá ngừ với gỏi rong biển, dưa leo, sốt mayo cay và vụn tempura.',
    priceVnd: 169_000,
    recipe: {
      rice: 1,
      tuna: 2,
      cucumber: 1,
      'seaweed-salad': 1,
      'spicy-mayo': 1,
      'tempura-flakes': 1,
    },
  },
  {
    slug: 'tropical-shrimp',
    nameEn: 'Tropical Shrimp',
    nameVi: 'Tôm nhiệt đới',
    descEn: 'Shrimp on brown rice with mango, avocado, ponzu and crispy onion.',
    descVi: 'Tôm trên cơm gạo lứt với xoài, bơ, sốt ponzu và hành phi.',
    priceVnd: 149_000,
    recipe: { 'brown-rice': 1, shrimp: 2, mango: 1, avocado: 1, ponzu: 1, 'crispy-onion': 1 },
  },
  {
    slug: 'garden-tofu',
    nameEn: 'Garden Tofu',
    nameVi: 'Đậu hũ vườn xanh',
    descEn: 'Tofu on mixed greens with edamame, cucumber, avocado and shoyu.',
    descVi: 'Đậu hũ trên rau xanh với đậu nành Nhật, dưa leo, bơ và nước tương.',
    priceVnd: 119_000,
    recipe: {
      'mixed-greens': 1,
      tofu: 2,
      edamame: 1,
      cucumber: 1,
      avocado: 1,
      shoyu: 1,
      sesame: 1,
    },
  },
  {
    slug: 'teriyaki-chicken',
    nameEn: 'Teriyaki Chicken',
    nameVi: 'Gà teriyaki',
    descEn: 'Teriyaki chicken on brown rice with edamame, mango and crispy onion.',
    descVi: 'Gà teriyaki trên cơm gạo lứt với đậu nành Nhật, xoài và hành phi.',
    priceVnd: 139_000,
    recipe: {
      'brown-rice': 1,
      'teriyaki-chicken': 2,
      edamame: 1,
      mango: 1,
      shoyu: 1,
      'crispy-onion': 1,
    },
  },
  {
    slug: 'salmon-tuna-duo',
    nameEn: 'Salmon & Tuna Duo',
    nameVi: 'Song ngư cá hồi cá ngừ',
    descEn: 'Salmon and tuna with avocado, seaweed salad, ginger, shoyu and spicy mayo.',
    descVi: 'Cá hồi và cá ngừ với bơ, gỏi rong biển, gừng hồng, nước tương và mayo cay.',
    priceVnd: 179_000,
    recipe: {
      rice: 1,
      salmon: 1,
      tuna: 1,
      avocado: 1,
      'seaweed-salad': 1,
      'pickled-ginger': 1,
      shoyu: 1,
      'spicy-mayo': 1,
      sesame: 1,
    },
  },
];

export const SIDES: readonly SeedSide[] = [
  {
    slug: 'miso-soup',
    nameEn: 'Miso soup',
    nameVi: 'Súp miso',
    descEn: 'Miso broth with tofu and wakame.',
    descVi: 'Súp miso với đậu hũ và rong wakame.',
    priceVnd: 25_000,
    kcal: 40,
  },
  {
    slug: 'salted-edamame',
    nameEn: 'Salted edamame',
    nameVi: 'Đậu nành Nhật muối',
    descEn: 'Steamed edamame pods with sea salt.',
    descVi: 'Đậu nành Nhật hấp rắc muối biển.',
    priceVnd: 30_000,
    kcal: 120,
  },
  {
    slug: 'gyoza',
    nameEn: 'Vegetable gyoza',
    nameVi: 'Há cảo chay',
    descEn: 'Five pan-fried vegetable dumplings.',
    descVi: 'Năm chiếc há cảo rau áp chảo.',
    priceVnd: 45_000,
    kcal: 210,
  },
  {
    slug: 'matcha-mochi',
    nameEn: 'Matcha mochi',
    nameVi: 'Bánh mochi trà xanh',
    descEn: 'Two matcha ice cream mochi.',
    descVi: 'Hai bánh mochi kem trà xanh.',
    priceVnd: 35_000,
    kcal: 160,
  },
];

export const DEV_ACCOUNTS = [
  { email: 'customer@dev.poke', name: 'Dev Customer', role: 'CUSTOMER' },
  { email: 'admin@dev.poke', name: 'Dev Admin', role: 'ADMIN' },
] as const;
