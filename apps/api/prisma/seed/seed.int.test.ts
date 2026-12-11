import { describe, expect, it } from 'vitest';
import { useTestSchema, type TestSchema } from '../../test/setup/test-schema.js';
import { SEED_SANDBOX_ID } from '../../src/modules/demo/sandbox.constants.js';
import { seed } from './seed.js';

const DEV = { profile: 'dev', devAccountPassword: 'test-password-1' } as const;
const PROD = {
  profile: 'prod',
  admin: { email: 'Owner@Example.com', password: 'test-password-2' },
} as const;

describe('seed, dev profile', () => {
  const db = useTestSchema();

  it('creates 20 ingredients, 6 signature bowls, 4 sides and the two development accounts', async () => {
    const counts = await seed(db.prisma, DEV);
    expect(counts.ingredients).toBe(20);
    expect(counts.sandboxes).toBe(1);
    const sandbox = await db.prisma.sandbox.findUniqueOrThrow({ where: { id: SEED_SANDBOX_ID } });
    expect(sandbox.expiresAt.getUTCFullYear()).toBe(9999);
    expect(await db.prisma.product.count({ where: { kind: 'SIGNATURE_BOWL' } })).toBe(6);
    expect(await db.prisma.product.count({ where: { kind: 'SIDE' } })).toBe(4);
    const users = await db.prisma.user.findMany({
      select: { email: true, role: true },
      orderBy: { email: 'asc' },
    });
    expect(users).toEqual([
      { email: 'admin@dev.poke', role: 'ADMIN' },
      { email: 'customer@dev.poke', role: 'CUSTOMER' },
    ]);
  });

  it('keeps the figures the plan scenarios use', async () => {
    const kcal = await db.prisma.ingredient.findMany({
      where: { slug: { in: ['rice', 'salmon', 'edamame', 'shoyu'] } },
      select: { slug: true, kcalPerPortion: true },
      orderBy: { slug: 'asc' },
    });
    expect(kcal).toEqual([
      { slug: 'edamame', kcalPerPortion: 60 },
      { slug: 'rice', kcalPerPortion: 240 },
      { slug: 'salmon', kcalPerPortion: 180 },
      { slug: 'shoyu', kcalPerPortion: 45 },
    ]);
  });

  it('gives every product its photo at /images/products/<slug>-1024.webp', async () => {
    await seed(db.prisma, DEV);
    const products = await db.prisma.product.findMany({ select: { slug: true, imageUrl: true } });
    expect(Object.fromEntries(products.map(({ slug, imageUrl }) => [slug, imageUrl]))).toEqual({
      'classic-salmon': '/images/products/classic-salmon-1024.webp',
      'spicy-tuna': '/images/products/spicy-tuna-1024.webp',
      'tropical-shrimp': '/images/products/tropical-shrimp-1024.webp',
      'garden-tofu': '/images/products/garden-tofu-1024.webp',
      'teriyaki-chicken': '/images/products/teriyaki-chicken-1024.webp',
      'salmon-tuna-duo': '/images/products/salmon-tuna-duo-1024.webp',
      'miso-soup': '/images/products/miso-soup-1024.webp',
      'salted-edamame': '/images/products/salted-edamame-1024.webp',
      gyoza: '/images/products/gyoza-1024.webp',
      'matcha-mochi': '/images/products/matcha-mochi-1024.webp',
    });
  });

  it('is idempotent: a second run leaves ids, counts and password hashes unchanged', async () => {
    const before = await snapshot(db);
    const first = await seed(db.prisma, DEV);
    const second = await seed(db.prisma, DEV);
    expect(second).toEqual(first);
    expect(await snapshot(db)).toEqual(before);
  });
});

describe('seed, prod profile', () => {
  const db = useTestSchema();

  it('creates the catalog and the real admin, and no @dev.poke users', async () => {
    const counts = await seed(db.prisma, PROD);
    expect(counts).toMatchObject({ ingredients: 20, products: 10, users: 1, sandboxes: 1 });
    expect(await db.prisma.user.count({ where: { email: { endsWith: '@dev.poke' } } })).toBe(0);
    const admin = await db.prisma.user.findUniqueOrThrow({ where: { email: 'owner@example.com' } });
    expect(admin.role).toBe('ADMIN');
    expect(admin.passwordHash).toMatch(/^\$argon2id\$/);
  });
});

async function snapshot(db: Pick<TestSchema, 'prisma'>) {
  const [ingredients, products, recipe, users] = await Promise.all([
    db.prisma.ingredient.findMany({ select: { id: true, slug: true }, orderBy: { slug: 'asc' } }),
    db.prisma.product.findMany({ select: { id: true, slug: true }, orderBy: { slug: 'asc' } }),
    db.prisma.productIngredient.findMany({
      orderBy: [{ productId: 'asc' }, { ingredientId: 'asc' }],
    }),
    db.prisma.user.findMany({
      select: { id: true, email: true, passwordHash: true },
      orderBy: { email: 'asc' },
    }),
  ]);
  return { ingredients, products, recipe, users };
}
