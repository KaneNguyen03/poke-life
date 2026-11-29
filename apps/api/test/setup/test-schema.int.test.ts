import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestSchema, TestMigrationError } from './test-schema.js';

describe('createTestSchema with a failing migration', () => {
  let migrationsDir: string;

  beforeAll(async () => {
    migrationsDir = await mkdtemp(join(tmpdir(), 'poke-migrations-'));
    await mkdir(join(migrationsDir, '1_ok'));
    await writeFile(
      join(migrationsDir, '1_ok', 'migration.sql'),
      'CREATE TABLE "kept" ("id" INT);',
    );
    await mkdir(join(migrationsDir, '2_broken'));
    await writeFile(
      join(migrationsDir, '2_broken', 'migration.sql'),
      'ALTER TABLE "no_such_table" ADD COLUMN "x" INT;',
    );
  });

  afterAll(async () => {
    await rm(migrationsDir, { recursive: true, force: true });
  });

  it("throws the migration's own error and drops the schema it created", async () => {
    const error: unknown = await createTestSchema({ migrationsDir }).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(TestMigrationError);
    const failure = error as TestMigrationError;
    expect(failure.migration).toBe('2_broken');
    expect(failure.message).toMatch(
      /^Migration 2_broken failed in test schema test_[0-9a-f]{12}: /,
    );
    expect(failure.message).toContain('relation "no_such_table" does not exist');
    expect((failure.cause as { code?: string }).code).toBe('42P01');

    const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    try {
      const { rowCount } = await client.query('select 1 from pg_namespace where nspname = $1', [
        failure.schema,
      ]);
      expect(rowCount).toBe(0);
    } finally {
      await client.end();
    }
  });
});
