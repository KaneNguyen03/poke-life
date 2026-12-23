import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { test } from 'node:test';
import PokeAllureReporter, {
  addLabels,
  allureReporters,
  FEATURES,
  featureFor,
  projectRootFrom,
  repoRoot,
  storyFor,
} from './index.js';

/** @param {string | undefined} value @param {() => void} run */
function withResultsDir(value, run) {
  const saved = process.env.ALLURE_RESULTS_DIR;
  try {
    if (value === undefined) delete process.env.ALLURE_RESULTS_DIR;
    else process.env.ALLURE_RESULTS_DIR = value;
    run();
  } finally {
    if (saved === undefined) delete process.env.ALLURE_RESULTS_DIR;
    else process.env.ALLURE_RESULTS_DIR = saved;
  }
}

test('every row of the map, through a real test path', () => {
  const rows = [
    ['apps/api/test/catalog/catalog-read.int.test.ts', 'Catalog'],
    ['apps/api/src/modules/catalog/catalog.service.test.ts', 'Catalog'],
    ['packages/domain/src/bowl.test.ts', 'Catalog'],
    ['apps/api/test/orders/orders.int.test.ts', 'Orders'],
    ['apps/api/src/modules/orders/orders.service.test.ts', 'Orders'],
    ['packages/domain/src/order-status.test.ts', 'Orders'],
    ['packages/domain/src/payment-status.test.ts', 'Orders'],
    ['apps/api/src/modules/auth/auth.int.test.ts', 'Auth and session slots'],
    ['apps/api/test/authz/authz-matrix.int.test.ts', 'Auth and session slots'],
    ['apps/web/src/features/auth/session.test.tsx', 'Auth and session slots'],
    ['apps/web/src/shared/api/client.test.ts', 'Auth and session slots'],
    ['apps/api/src/modules/demo/scope.test.ts', 'Demo sandboxes'],
    ['apps/api/test/demo/demo.int.test.ts', 'Demo sandboxes'],
    ['apps/web/src/features/menu/MenuPage.test.tsx', 'Menu and demo entry'],
    ['apps/web/src/features/demo/DemoPanel.test.tsx', 'Menu and demo entry'],
    ['apps/web/src/features/admin/page-without-a-row/Page.test.tsx', 'Menu and demo entry'],
    ['apps/web/src/features/admin/layout/AdminLayout.test.tsx', 'Auth and session slots'],
    ['apps/web/src/features/admin/orders/OrdersBoard.test.tsx', 'Orders'],
    ['apps/web/src/features/admin/catalog/CatalogPage.test.tsx', 'Catalog'],
    ['apps/web/src/features/admin/stats/StatsPage.test.tsx', 'Admin statistics'],
    ['apps/api/src/modules/stats/stats.service.test.ts', 'Admin statistics'],
    ['apps/api/test/stats/stats.int.test.ts', 'Admin statistics'],
    ['apps/api/src/modules/chat/chat.service.test.ts', 'Chat'],
    ['apps/api/test/chat/chat.int.test.ts', 'Chat'],
    ['apps/web/src/features/chat/ChatDrawer.test.tsx', 'Chat'],
    ['apps/web/src/features/admin/chat/AdminInbox.test.tsx', 'Chat'],
    ['apps/api/src/modules/ai/ai-prompt.test.ts', 'AI suggestions'],
    ['apps/api/test/ai/bowl-suggestions.int.test.ts', 'AI suggestions'],
    ['apps/web/src/features/ai-suggest/SuggestionsPanel.test.tsx', 'AI suggestions'],
    ['apps/web/src/app/routes.test.tsx', 'Menu and demo entry'],
    ['apps/web/src/features/checkout/CheckoutPage.test.tsx', 'Checkout and payment'],
    ['apps/web/src/features/orders/OrderPlacedPage.test.tsx', 'Orders'],
    ['apps/web/src/shared/i18n/messages.test.ts', 'Web shell and i18n'],
    ['apps/web/src/shared/ui/Field.test.tsx', 'Web shell and i18n'],
    ['apps/api/prisma/seed/seed.int.test.ts', 'Database and seed'],
    ['apps/api/src/modules/prisma/schema.int.test.ts', 'Database and seed'],
    ['apps/api/test/setup/test-schema.int.test.ts', 'Database and seed'],
    ['apps/api/src/health/readyz.int.test.ts', 'API platform'],
    ['packages/contracts/src/health.test.ts', 'Contracts'],
    ['apps/web/src/contracts.test.ts', 'Contracts'],
    ['packages/domain/src/assert-never.test.ts', 'Domain rules'],
    ['packages/domain/src/solver.test.ts', 'Domain rules'],
    ['packages/domain/src/repair.test.ts', 'Domain rules'],
    ['e2e/ordering.spec.ts', 'Other'],
  ];
  for (const [path = '', feature] of rows) assert.equal(featureFor(path), feature, path);
});

test('an e2e file names Allure only in a feature annotation whose label is a value of FEATURES', () => {
  const values = new Set(Object.values(FEATURES));
  const dir = join(repoRoot, 'e2e');
  const files = readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((f) =>
    f.endsWith('.ts'),
  );
  assert.ok(files.length > 0, 'no e2e file found');
  const declared = files.flatMap((file) => {
    const text = readFileSync(join(dir, file), 'utf8');
    const labels = [
      ...text.matchAll(/type:\s*(['"`])allure\.label\.feature\1,\s*description:\s*(['"`])(.*?)\2/g),
    ].map((m) => m[3] ?? '');
    assert.equal(
      labels.length,
      text.split(/allure/i).length - 1,
      `e2e/${file} names Allure outside a feature annotation this test reads`,
    );
    return labels.map((label) => ({ file: `e2e/${file}`, label }));
  });
  assert.ok(declared.length > 0, 'no e2e file declares a feature label');
  assert.deepEqual(
    declared.filter((d) => !values.has(d.label)),
    [],
  );
});

test('no file of an admin page is filed under the menu', () => {
  const admin = join(repoRoot, 'apps/web/src/features/admin');
  const files = readdirSync(admin, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => relative(repoRoot, join(e.parentPath, e.name)).split('\\').join('/'));
  assert.ok(files.length > 0, 'no file under apps/web/src/features/admin');
  assert.deepEqual(
    files.filter((f) => featureFor(f) === 'Menu and demo entry'),
    [],
  );
});

test('the longest prefix wins whatever the order of the keys', () => {
  const path = 'apps/web/src/features/menu/MenuPage.test.tsx';
  const broadFirst = { 'apps/': 'Broad', 'apps/web/src/features/': 'Narrow' };
  const narrowFirst = { 'apps/web/src/features/': 'Narrow', 'apps/': 'Broad' };
  assert.equal(featureFor(path, broadFirst), 'Narrow');
  assert.equal(featureFor(path, narrowFirst), 'Narrow');
  assert.equal(featureFor('packages/x.test.ts', broadFirst), 'Other');
});

test('the story is the first describe, else the file name', () => {
  assert.equal(storyFor('apps/api/test/catalog/read.int.test.ts', undefined), 'read');
  assert.equal(storyFor('apps/web/src/x/Card.test.tsx', ' menu cards '), 'menu cards');
});

test('labels come from the spec path and suite, once, and never replace given ones', () => {
  const result = {
    labels: [
      { name: 'parentSuite', value: 'test/catalog/catalog-read.int.test.ts' },
      { name: 'suite', value: 'public catalog reads' },
    ],
  };
  addLabels(result, join(repoRoot, 'apps/api'));
  addLabels(result, join(repoRoot, 'apps/api'));
  assert.deepEqual(result.labels.slice(2), [
    { name: 'feature', value: 'Catalog' },
    { name: 'story', value: 'public catalog reads' },
  ]);
  const given = {
    labels: [
      { name: 'parentSuite', value: 'src/a.test.ts' },
      { name: 'feature', value: 'Mine' },
    ],
  };
  addLabels(given, join(repoRoot, 'packages/domain'));
  assert.deepEqual(given.labels.slice(1), [
    { name: 'feature', value: 'Mine' },
    { name: 'story', value: 'a' },
  ]);
  const none = { labels: [] };
  addLabels(none, repoRoot);
  assert.deepEqual(none.labels, []);
});

test('the base is the nearest folder with a package.json, as Allure computes it', () => {
  assert.equal(projectRootFrom(join(repoRoot, 'apps/web/src/shared')), join(repoRoot, 'apps/web'));
  assert.equal(projectRootFrom(join(repoRoot, 'apps/web')), join(repoRoot, 'apps/web'));
  assert.equal(projectRootFrom(repoRoot), repoRoot);
});

test('no reporter option unless ALLURE_RESULTS_DIR is set, and only an absolute one', () => {
  withResultsDir(undefined, () => assert.deepEqual(allureReporters(['verbose']), {}));
  withResultsDir('/tmp/x', () =>
    assert.deepEqual(allureReporters(), {
      reporters: ['default', '@poke-life/config/allure'],
    }),
  );
  withResultsDir('allure-results', () =>
    assert.throws(() => allureReporters(), /ALLURE_RESULTS_DIR must be an absolute path/),
  );
});

test('the reporter refuses to start without an absolute ALLURE_RESULTS_DIR', () => {
  withResultsDir(undefined, () =>
    assert.throws(() => new PokeAllureReporter(), /ALLURE_RESULTS_DIR is not set/),
  );
  withResultsDir('allure-results', () =>
    assert.throws(() => new PokeAllureReporter(), /ALLURE_RESULTS_DIR must be an absolute path/),
  );
});

test('a real run writes into the given folder with the same labels from any working directory', () => {
  const vitest = join(repoRoot, 'node_modules/vitest/vitest.mjs');
  const web = join(repoRoot, 'apps/web');
  const places = [
    { cwd: repoRoot, args: ['--root', 'apps/web'] },
    { cwd: web, args: [] },
    { cwd: join(web, 'src'), args: ['--root', '..'] },
  ];
  const seen = [];
  for (const { cwd, args } of places) {
    const parent = mkdtempSync(join(tmpdir(), 'allure-config-'));
    try {
      const dir = join(parent, 'results');
      const run = spawnSync(
        process.execPath,
        [vitest, 'run', ...args, 'src/shared/api/slot.test.ts'],
        { cwd, env: { ...process.env, ALLURE_RESULTS_DIR: dir }, encoding: 'utf8' },
      );
      assert.equal(run.status, 0, run.stderr);
      assert.deepEqual(readdirSync(parent), ['results']);
      const results = readdirSync(dir)
        .filter((f) => f.endsWith('-result.json'))
        .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')));
      assert.ok(results.length > 0, `no results from ${cwd}`);
      /** @param {{ labels: { name: string, value: string }[] }} r @param {string} n */
      const value = (r, n) => r.labels.filter((l) => l.name === n).map((l) => l.value);
      const labels = results.map((r) => [...value(r, 'feature'), ...value(r, 'story')].join(' / '));
      assert.ok(
        labels.every((l) => l === 'Auth and session slots / slotForPath'),
        `${cwd}: ${[...new Set(labels)].join(', ')}`,
      );
      seen.push(results.length);
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  }
  assert.equal(new Set(seen).size, 1);
  assert.equal(existsSync(join(web, 'allure-results')), false);
});
