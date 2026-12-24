// `npm run db:seed`: seeds the database in DATABASE_URL with the profile in SEED_PROFILE.
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { seedOrders } from './seed/orders.js';
import { seed, type SeedOptions } from './seed/seed.js';

const password = z.string().min(10).max(128);
const envSchema = z.discriminatedUnion('SEED_PROFILE', [
  z.object({ SEED_PROFILE: z.literal('dev'), DEV_ACCOUNT_PASSWORD: password }),
  z.object({ SEED_PROFILE: z.literal('prod'), ADMIN_EMAIL: z.email(), ADMIN_PASSWORD: password }),
]);

function readOptions(): SeedOptions {
  const result = envSchema.safeParse({ SEED_PROFILE: 'dev', ...process.env });
  if (!result.success) {
    const names = result.error.issues.map((issue) => issue.path.join('.') || 'SEED_PROFILE');
    throw new Error(`Invalid seed environment: ${[...new Set(names)].join(', ')}`);
  }
  const env = result.data;
  return env.SEED_PROFILE === 'dev'
    ? { profile: 'dev', devAccountPassword: env.DEV_ACCOUNT_PASSWORD }
    : { profile: 'prod', admin: { email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD } };
}

const databaseUrl = z
  .string()
  .min(1)
  .parse(process.env.DATABASE_URL, { error: () => 'DATABASE_URL is not set' });
const seedNow = z.iso
  .datetime({ offset: true })
  .optional()
  .parse(process.env.SEED_NOW, {
    error: () => 'SEED_NOW is not an ISO datetime such as 2030-01-15T05:00:00Z',
  });
const options = readOptions();
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
try {
  const counts = await seed(prisma, options);
  const orders = await seedOrders(prisma, seedNow === undefined ? new Date() : new Date(seedNow));
  console.log(`Seeded profile ${options.profile}:`, { ...counts, orders });
} finally {
  await prisma.$disconnect();
}
