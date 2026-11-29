// Self-test of the PR guards, on the real pull requests #12, #13 and #14 and on violations.
// Run: node scripts/guards/guards.test.mjs   (CI: workflow pr-guards, job guards-selftest)
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { harnessFiles } from './harness-change.mjs';
import { root } from './lib.mjs';
import { checkScope, loadScope } from './plan-scope.mjs';
import { checkTitle } from './pr-title.mjs';

const tests = [];
const test = (name, fn) => tests.push([name, fn]);
const scope = loadScope();

// --- the plan and its machine-readable copy agree -------------------------------------------
test('every PR in the plan table has a section with the same title, and no extra ones', () => {
  const plan = readFileSync(join(root, 'docs/v2-plan.md'), 'utf8');
  const rows = [...plan.matchAll(/^\| (\w+) \| `([^`]+)`/gm)].map((m) => [m[1], m[2]]);
  assert.equal(rows.length, 26);
  for (const [id, title] of rows) assert.equal(scope.sections[id]?.title, title, `section ${id}`);
  assert.deepEqual(Object.keys(scope.sections).sort(), rows.map(([id]) => id).sort());
});
test('every alias used by a section exists', () => {
  for (const s of Object.values(scope.sections))
    for (const p of s.paths) if (p.startsWith('@')) assert.ok(scope.aliases[p.slice(1)], p);
});

// --- titles -----------------------------------------------------------------------------------
test('every plan title and every harness title passes', () => {
  for (const s of Object.values(scope.sections)) assert.deepEqual(checkTitle(s.title), [], s.title);
  assert.deepEqual(
    checkTitle('ci(guards): plan scope, secret scan, PR title and harness-change checks'),
    [],
  );
});
test("v1's titles fail", () => {
  for (const t of [
    'Quan merge main',
    'Update README.md',
    'done CRUD basic',
    'quan push 23/09/2024',
  ])
    assert.ok(checkTitle(t).length, t);
});
test('a capital subject, a full stop, an unknown type and WIP fail', () => {
  assert.ok(checkTitle('feat(api): Catalog').length);
  assert.ok(checkTitle('feat(api): catalog.').length);
  assert.ok(checkTitle('feature(api): catalog').length);
  assert.ok(checkTitle('feat(api): catalog wip').length);
});

// --- scope on real PRs ------------------------------------------------------------------------
const PR13 = {
  title: 'feat(domain): bowl rules, totals and state machines',
  body: '## Scope\n`packages/domain/**` and the lockfile.\n',
  files: [
    'package-lock.json',
    'packages/domain/package.json',
    'packages/domain/src/bowl.ts',
    'packages/domain/src/bowl.test.ts',
    'packages/domain/vitest.config.ts',
  ],
};
// #14 at 32ff4b5: its file list, and its body's Scope section as written.
const PR14_FILES =
  `.env.example .github/workflows/ci.yml apps/api/package.json apps/api/prisma.config.ts
apps/api/prisma/migrations/20261129114534_init/migration.sql apps/api/prisma/migrations/migration_lock.toml
apps/api/prisma/schema.prisma apps/api/prisma/seed.ts apps/api/prisma/seed/catalog.ts apps/api/prisma/seed/seed.int.test.ts
apps/api/prisma/seed/seed.ts apps/api/src/health/health.controller.test.ts apps/api/src/health/health.controller.ts
apps/api/src/health/health.module.ts apps/api/src/health/readyz.int.test.ts apps/api/src/modules/config/app-config.ts
apps/api/src/modules/config/config.module.ts apps/api/src/modules/config/config.schema.ts apps/api/src/modules/config/config.test.ts
apps/api/src/modules/prisma/prisma.module.ts apps/api/src/modules/prisma/prisma.service.ts apps/api/src/modules/prisma/schema.int.test.ts
apps/api/test/setup/app.ts apps/api/test/setup/test-schema.ts apps/api/tsconfig.json apps/api/vitest.config.ts
infra/compose.dev.yml package-lock.json package.json scripts/docker.sh`.split(/\s+/);
const PR14 = {
  title: 'feat(api): core schema, migrations, seed and test harness',
  body: "## What changed\n- stuff\n\n## Scope\nOutside the plan's path list: `apps/api/tsconfig.json` (include `prisma/`, `test/`), `apps/api/vitest.config.ts` (`unit`/`int` projects), the `build` job's smoke step, and a root `overrides` of `effect`.\n\n## Tradeoffs\n- none\n",
  files: PR14_FILES,
};

test('#13 passes: everything is inside packages/domain', () => {
  const r = checkScope(PR13);
  assert.ok(r.ok, r.lines.join('\n'));
  assert.equal(r.id, '2');
});
test('#14 passes: its two outside paths are named in ## Scope', () => {
  const r = checkScope(PR14);
  assert.ok(r.ok, r.lines.join('\n'));
  assert.deepEqual(r.outside, ['apps/api/tsconfig.json', 'apps/api/vitest.config.ts']);
});
test('#14 without its Scope section fails on exactly those two paths', () => {
  const r = checkScope({ ...PR14, body: '## Why\nschema\n' });
  assert.ok(!r.ok);
  assert.deepEqual(r.unexplained, ['apps/api/tsconfig.json', 'apps/api/vitest.config.ts']);
});
test('a path mentioned outside ## Scope, or a one-level directory, does not count', () => {
  const r = checkScope({
    ...PR13,
    files: [...PR13.files, 'apps/api/src/main.ts'],
    body: '## Why\n`apps/api/src/main.ts`\n## Scope\nnothing in `apps/`\n',
  });
  assert.deepEqual(r.unexplained, ['apps/api/src/main.ts']);
});
test('a domain PR that also edits the API fails', () => {
  const r = checkScope({ ...PR13, files: [...PR13.files, 'apps/api/src/app.module.ts'] });
  assert.ok(!r.ok);
  assert.deepEqual(r.unexplained, ['apps/api/src/app.module.ts']);
});
test('a product change with an unknown title fails; `Plan: PR 2` maps it', () => {
  const unmapped = { ...PR13, title: 'feat(domain): tweak totals' };
  assert.ok(!checkScope(unmapped).ok);
  assert.ok(checkScope({ ...unmapped, body: 'Plan: PR 2\n' }).ok);
});
test('a docs or harness PR with no product path passes unmapped', () => {
  const r = checkScope({
    title: 'docs(process): hub',
    body: '',
    files: ['docs/README.md', 'scripts/guards/doc-links.mjs'],
  });
  assert.ok(r.ok);
});
test('an exempt PR number passes', () => {
  const s = { ...scope, exempt: { 99: 'test' } };
  assert.ok(
    checkScope({ ...PR13, files: ['apps/x.ts'], title: 'feat(x): y', number: '99', scope: s }).ok,
  );
});
test('aliases expand: a 9b PR may touch routes and locales, not checkout', () => {
  const r = checkScope({
    title: scope.sections['9b'].title,
    body: '',
    files: [
      'apps/web/src/app/router.tsx',
      'apps/web/src/shared/i18n/en.json',
      'apps/web/src/features/menu/Menu.tsx',
      'apps/web/src/features/checkout/Pay.tsx',
    ],
  });
  assert.deepEqual(r.unexplained, ['apps/web/src/features/checkout/Pay.tsx']);
});

// --- harness changes --------------------------------------------------------------------------
test('harness files are recognised, product files are not', () => {
  assert.deepEqual(
    harnessFiles([
      '.claude/hooks/guard.mjs',
      '.github/workflows/ci.yml',
      'evals/planted/x/case.json',
      'packages/domain/src/bowl.test.ts',
      'AGENTS.md',
    ]),
    [
      '.claude/hooks/guard.mjs',
      '.github/workflows/ci.yml',
      'evals/planted/x/case.json',
      'AGENTS.md',
    ],
  );
});

let failed = 0;
for (const [name, fn] of tests) {
  try {
    fn();
    console.log(`ok   ${name}`);
  } catch (e) {
    failed++;
    console.error(`FAIL ${name}\n     ${String(e.message).split('\n').join('\n     ')}`);
  }
}
console.log(`guards self-test: ${tests.length - failed}/${tests.length} passed`);
process.exit(failed ? 1 : 0);
