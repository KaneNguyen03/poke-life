import { randomBytes } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import pg from 'pg';
import { afterAll, beforeAll } from 'vitest';

const MIGRATIONS_DIR = resolve(import.meta.dirname, '../../prisma/migrations');

export interface TestSchema {
  /** The Postgres schema this test file owns, for example `test_3f9a0c1b2d4e`. */
  name: string;
  /** A client whose queries, raw ones included, run in that schema. */
  prisma: PrismaClient;
  /** Drops the schema and everything in it. */
  drop: () => Promise<void>;
}

export interface TestSchemaOptions {
  /** Defaults to `prisma/migrations`. Tests of the helper itself point it elsewhere. */
  migrationsDir?: string;
}

export class TestMigrationError extends Error {
  constructor(
    readonly migration: string,
    readonly schema: string,
    cause: unknown,
  ) {
    const reason = cause instanceof Error ? cause.message : String(cause);
    super(`Migration ${migration} failed in test schema ${schema}: ${reason}`, { cause });
    this.name = 'TestMigrationError';
  }
}

function databaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url)
    throw new Error('DATABASE_URL is not set: database tests need a Postgres (npm run db:up)');
  return url;
}

async function withClient<T>(run: (client: pg.Client) => Promise<T>): Promise<T> {
  const client = new pg.Client({ connectionString: databaseUrl() });
  await client.connect();
  try {
    return await run(client);
  } finally {
    await client.end();
  }
}

/**
 * Creates a fresh schema with every migration applied, so each test file gets its own empty database
 * (design §10) and files can run in parallel against one Postgres. If a migration fails, the schema
 * is dropped and the migration's own error is thrown.
 */
export async function createTestSchema(options: TestSchemaOptions = {}): Promise<TestSchema> {
  const connectionString = databaseUrl();
  const migrationsDir = options.migrationsDir ?? MIGRATIONS_DIR;
  const name = `test_${randomBytes(6).toString('hex')}`;
  const dropSchema = () =>
    withClient((client) => client.query(`DROP SCHEMA IF EXISTS "${name}" CASCADE`));

  const migrations = (await readdir(migrationsDir, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  await withClient(async (client) => {
    await client.query(`CREATE SCHEMA "${name}"`);
    await client.query(`SET search_path TO "${name}"`);
    for (const migration of migrations) {
      const sql = await readFile(join(migrationsDir, migration, 'migration.sql'), 'utf8');
      try {
        await client.query(sql);
      } catch (cause) {
        const error = new TestMigrationError(migration, name, cause);
        try {
          await dropSchema();
        } catch (dropError) {
          throw new AggregateError(
            [error, dropError],
            `${error.message}; dropping the schema also failed`,
            { cause: dropError },
          );
        }
        throw error;
      }
    }
  });

  const prisma = new PrismaClient({
    // Errors carry the database message only, never a snippet of the calling test's source.
    errorFormat: 'minimal',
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
      await dropSchema();
    },
  };
}

/**
 * Registers beforeAll/afterAll for one test file's schema and returns it. When creation fails,
 * the file fails with that error alone: afterAll has nothing to drop.
 */
export function useTestSchema(
  options: TestSchemaOptions = {},
): Pick<TestSchema, 'name' | 'prisma'> {
  let schema: TestSchema | undefined;
  beforeAll(async () => {
    schema = await createTestSchema(options);
  });
  afterAll(async () => {
    await schema?.drop();
  });
  const current = (): TestSchema => {
    if (!schema) throw new Error('The test schema was not created; see the beforeAll error');
    return schema;
  };
  return {
    get name() {
      return current().name;
    },
    get prisma() {
      return current().prisma;
    },
  };
}
