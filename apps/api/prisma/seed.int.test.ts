import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const API = resolve(import.meta.dirname, '..');
const MIGRATIONS = join(API, 'prisma/migrations');
const DAY_MS = 24 * 60 * 60 * 1000;
const SEED_NOW = '2030-01-15T05:00:00Z';
const database = `seed_now_${randomBytes(6).toString('hex')}`;

function urlOf(name: string): string {
  const url = new URL(process.env.DATABASE_URL ?? '');
  url.pathname = `/${name}`;
  return url.toString();
}

async function query<T extends pg.QueryResultRow>(name: string, sql: string): Promise<T[]> {
  const client = new pg.Client({ connectionString: urlOf(name) });
  await client.connect();
  try {
    return (await client.query<T>(sql)).rows;
  } finally {
    await client.end();
  }
}

function runSeed(seedNow: string) {
  return spawnSync(
    process.execPath,
    [
      '--conditions=@poke-life/source',
      '--disable-warning=DEP0205',
      '--import',
      '@swc-node/register/esm-register',
      'prisma/seed.ts',
    ],
    {
      cwd: API,
      encoding: 'utf8',
      timeout: 60_000,
      env: {
        PATH: process.env.PATH,
        DATABASE_URL: urlOf(database),
        SEED_PROFILE: 'prod',
        ADMIN_EMAIL: 'owner@example.com',
        ADMIN_PASSWORD: randomBytes(16).toString('hex'),
        SEED_NOW: seedNow,
      },
    },
  );
}

const counts = () =>
  query<{ ingredients: string; orders: string }>(
    database,
    'SELECT (SELECT count(*) FROM ingredients) AS ingredients, (SELECT count(*) FROM orders) AS orders',
  );

describe('the seed script with SEED_NOW', () => {
  beforeAll(async () => {
    const maintenance = new URL(process.env.DATABASE_URL ?? '').pathname.slice(1);
    await query(maintenance, `CREATE DATABASE "${database}"`);
    const migrations = (await readdir(MIGRATIONS, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
    for (const migration of migrations)
      await query(database, await readFile(join(MIGRATIONS, migration, 'migration.sql'), 'utf8'));
  });

  afterAll(async () => {
    const maintenance = new URL(process.env.DATABASE_URL ?? '').pathname.slice(1);
    await query(maintenance, `DROP DATABASE IF EXISTS "${database}" WITH (FORCE)`);
  });

  it('stops before it writes anything when SEED_NOW is not an ISO datetime', async () => {
    const run = runSeed('40 days from now');
    expect(run.status).not.toBe(0);
    expect(run.stderr).toContain('SEED_NOW is not an ISO datetime such as 2030-01-15T05:00:00Z');
    expect(await counts()).toEqual([{ ingredients: '0', orders: '0' }]);
  });

  it('dates the seed sandbox orders on the 60 days before SEED_NOW', async () => {
    const run = runSeed(SEED_NOW);
    expect(run.stderr).toBe('');
    expect(run.status).toBe(0);
    const [range] = await query<{ oldest: Date; newest: Date }>(
      database,
      'SELECT min(created_at) AS oldest, max(created_at) AS newest FROM orders',
    );
    const now = Date.parse(SEED_NOW);
    expect(range?.newest.getTime()).toBeLessThan(now);
    expect(range?.newest.getTime()).toBeGreaterThan(now - 2 * DAY_MS);
    expect(range?.oldest.getTime()).toBeGreaterThanOrEqual(now - 61 * DAY_MS);
    expect(range?.oldest.getTime()).toBeLessThan(now - 59 * DAY_MS);
  });
});
