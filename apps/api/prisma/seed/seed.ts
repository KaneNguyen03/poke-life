import { createHash } from 'node:crypto';
import type { PrismaClient, Role } from '@prisma/client';
import { argon2id, hash } from 'argon2';
import {
  SEED_SANDBOX_EXPIRES_AT,
  SEED_SANDBOX_ID,
} from '../../src/modules/demo/sandbox.constants.js';
import { DEV_ACCOUNTS, INGREDIENTS, SIDES, SIGNATURE_BOWLS } from './catalog.js';

export type SeedProfile = 'dev' | 'prod';

export type SeedOptions =
  | { profile: 'dev'; devAccountPassword: string }
  | { profile: 'prod'; admin: { email: string; password: string } };

export interface SeedCounts {
  ingredients: number;
  products: number;
  recipeRows: number;
  users: number;
  sandboxes: number;
}

/**
 * A stable UUID for a seed row, so every run writes the same ids (version 8, name-based on sha256).
 * App-created rows use UUID v7 (design §5.1); seed rows are the one place ids must not vary.
 */
export function seedId(key: string): string {
  const bytes = createHash('sha256').update(`poke-life-seed:${key}`).digest().subarray(0, 16);
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x80;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = bytes.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

interface SeedUser {
  email: string;
  name: string;
  role: Role;
  password: string;
}

/**
 * Writes the catalog, the seed sandbox (design §6.5, both profiles) and the profile's accounts in
 * one transaction. Safe to run again: rows are
 * upserted on their natural keys with fixed ids, and a password is set only when the user is created.
 */
export async function seed(prisma: PrismaClient, options: SeedOptions): Promise<SeedCounts> {
  const users: SeedUser[] =
    options.profile === 'dev'
      ? DEV_ACCOUNTS.map((account) => ({ ...account, password: options.devAccountPassword }))
      : [
          {
            email: options.admin.email.toLowerCase(),
            name: 'Admin',
            role: 'ADMIN',
            password: options.admin.password,
          },
        ];
  const hashed = await Promise.all(
    users.map(async (user) => ({
      ...user,
      passwordHash: await hash(user.password, { type: argon2id }),
    })),
  );

  await prisma.$transaction(async (tx) => {
    // The seed sandbox that every sandbox admin also reads; it never expires. Its fictional orders
    // arrive with the orders (plan PR 7 on).
    await tx.sandbox.upsert({
      where: { id: SEED_SANDBOX_ID },
      create: { id: SEED_SANDBOX_ID, ipHash: 'seed', expiresAt: SEED_SANDBOX_EXPIRES_AT },
      update: { expiresAt: SEED_SANDBOX_EXPIRES_AT },
    });

    for (const item of INGREDIENTS) {
      await tx.ingredient.upsert({
        where: { slug: item.slug },
        create: { id: seedId(`ingredient:${item.slug}`), ...item },
        update: item,
      });
    }

    for (const { recipe, ...bowl } of SIGNATURE_BOWLS) {
      const productId = seedId(`product:${bowl.slug}`);
      const data = { ...bowl, kind: 'SIGNATURE_BOWL' as const, kcal: null };
      await tx.product.upsert({
        where: { slug: bowl.slug },
        create: { id: productId, ...data },
        update: data,
      });
      const ingredientIds = Object.keys(recipe).map((slug) => seedId(`ingredient:${slug}`));
      await tx.productIngredient.deleteMany({
        where: { productId, ingredientId: { notIn: ingredientIds } },
      });
      for (const [slug, portions] of Object.entries(recipe)) {
        const ingredientId = seedId(`ingredient:${slug}`);
        await tx.productIngredient.upsert({
          where: { productId_ingredientId: { productId, ingredientId } },
          create: { productId, ingredientId, portions },
          update: { portions },
        });
      }
    }

    for (const side of SIDES) {
      const data = { ...side, kind: 'SIDE' as const };
      await tx.product.upsert({
        where: { slug: side.slug },
        create: { id: seedId(`product:${side.slug}`), ...data },
        update: data,
      });
    }

    for (const { email, name, role, passwordHash } of hashed) {
      await tx.user.upsert({
        where: { email },
        create: { id: seedId(`user:${email}`), email, name, role, passwordHash },
        update: { name, role },
      });
    }
  });

  const [ingredients, products, recipeRows, userCount, sandboxes] = await Promise.all([
    prisma.ingredient.count(),
    prisma.product.count(),
    prisma.productIngredient.count(),
    prisma.user.count(),
    prisma.sandbox.count(),
  ]);
  return { ingredients, products, recipeRows, users: userCount, sandboxes };
}
