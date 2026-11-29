import { randomBytes } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import pg from 'pg';

const MIGRATIONS_DIR = resolve(import.meta.dirname, '../../prisma/migrations');

export interface TestSchema {
  /** The Postgres schema this test file owns, for example `test_3f9a0c1b2d4e`. */
  name: string;
  /** A client whose queries, raw ones included, run in that schema. */
  prisma: PrismaClient;
  /** Drops the schema and everything in it. Call it in afterAll. */
  drop: () => Promise<void>;
}

function databaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url)
    throw new Error('DATABASE_URL is not set: database tests need a Postgres (npm run db:up)');
  return url;
}

/**
 * Creates a fresh schema with every migration applied, so each test file gets its own empty database
 * (design §10) and files can run in parallel against one Postgres.
 */
export async function createTestSchema(): Promise<TestSchema> {
  const connectionString = databaseUrl();
  const name = `test_${randomBytes(6).toString('hex')}`;

  const admin = new pg.Client({ connectionString });
  await admin.connect();
  try {
    await admin.query(`CREATE SCHEMA "${name}"`);
    await admin.query(`SET search_path TO "${name}"`);
    const migrations = (await readdir(MIGRATIONS_DIR, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
    for (const migration of migrations) {
      await admin.query(await readFile(join(MIGRATIONS_DIR, migration, 'migration.sql'), 'utf8'));
    }
  } finally {
    await admin.end();
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg(
      { connectionString, options: `-c search_path="${name}"` },
      { schema: name },
    ),
  });

  return {
    name,
    prisma,
    drop: async () => {
      await prisma.$disconnect();
      const client = new pg.Client({ connectionString });
      await client.connect();
      try {
        await client.query(`DROP SCHEMA "${name}" CASCADE`);
      } finally {
        await client.end();
      }
    },
  };
}
