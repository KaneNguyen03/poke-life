// Self-test of the PR guards: real PRs #13 and #14 (from git history when present), each route,
// the bypasses QA found on #17 (review 6102935975), and one test per single-line weakening the
// review showed surviving.
// Run: node scripts/guards/guards.test.mjs   (CI: workflow pr-guards, job guards-selftest)
import { strict as assert } from 'node:assert';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HARNESS, harnessFiles } from './harness-change.mjs';
import { changedFiles, globToRegExp, matchesAny, root } from './lib.mjs';
import {
  changedPackageEntries,
  changedPackageFields,
  checkScope,
  DEPS_PATHS,
  lockfileProblems,
  RANGE,
  loadScope,
  mergedPlanTitles,
  PLANTED_APPLICATION,
  scopeSection,
  versionProblems,
} from './plan-scope.mjs';
import { checkTitle } from './pr-title.mjs';
import { assertions, checkRepo, checkText } from './no-exists-only-tests.mjs';
import { runsExactly } from './v1-checks.mjs';

const tests = [];
const test = (name, fn) => tests.push([name, fn]);
const scope = loadScope();
const here = dirname(fileURLToPath(import.meta.url));
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' });
const S = (n) => scope.sections[n].title;

// --- the plan and its machine-readable copy agree -----------------------------------------
test('every PR in the plan table has a section with the same title, and no extra ones', () => {
  const plan = readFileSync(join(root, 'docs/v2-plan.md'), 'utf8');
  const rows = [...plan.matchAll(/^\| (\w+) \| `([^`]+)`/gm)].map((m) => [m[1], m[2]]);
  assert.equal(rows.length, 32);
  for (const [id, title] of rows) assert.equal(scope.sections[id]?.title, title, `section ${id}`);
  assert.deepEqual(Object.keys(scope.sections).sort(), rows.map(([id]) => id).sort());
});
test('#54 N7: every ## PR heading of the plan names its row of the table, and every row but 0 has one', () => {
  const plan = readFileSync(join(root, 'docs/v2-plan.md'), 'utf8');
  const rows = new Map([...plan.matchAll(/^\| (\w+) \| `([^`]+)`/gm)].map((m) => [m[1], m[2]]));
  const headings = [...plan.matchAll(/^## PR (\d\w*)(.*)$/gm)];
  for (const [, id, rest] of headings)
    assert.equal(rest, ` — \`${rows.get(id) ?? '(no row)'}\``, `## PR ${id}`);
  assert.deepEqual(
    headings.map(([, id]) => id),
    [...rows.keys()].filter((id) => id !== '0'),
  );
});
test('every alias used by a section exists', () => {
  for (const s of Object.values(scope.sections))
    for (const p of s.paths) if (p.startsWith('@')) assert.ok(scope.aliases[p.slice(1)], p);
});

// --- globs ---------------------------------------------------------------------------------
test('globs are anchored at the end, and * does not cross directories', () => {
  assert.ok(!matchesAny('apps/api/Dockerfile.evil', ['apps/api/Dockerfile']));
  assert.ok(
    !matchesAny('apps/web/src/features/orders/OrderPlaced/x.tsx', [
      'apps/web/src/features/orders/OrderPlaced*',
    ]),
  );
  assert.ok(
    matchesAny('apps/web/src/features/orders/OrderPlaced.tsx', [
      'apps/web/src/features/orders/OrderPlaced*',
    ]),
  );
  assert.ok(globToRegExp('apps/**').test('apps/a/b/c.ts'));
});
test('#62 third review S1: a wildcard inside braces reads as it does in the rest of the glob', () => {
  for (const [glob, takes, refuses] of [
    ['src/{*.ts,*.tsx}', ['src/a.ts', 'src/a.tsx'], ['src/a.js', 'src/x/a.ts']],
    ['{src/**,test/**}', ['src/a/b.ts', 'test/c.ts'], ['lib/src/a.ts']],
    ['src/{a?,b}.ts', ['src/ax.ts', 'src/b.ts'], ['src/.ts', 'src/a.ts']],
    ['apps/{config*,x}/y', ['apps/config/y', 'apps/configs/y', 'apps/x/y'], ['apps/confi/y']],
    ['a/{**,b}/c', ['a/c', 'a/x/y/c', 'a/b/c'], ['ac']],
    ['a/{b,c}/{d,e}', ['a/b/d', 'a/c/e', 'a/b/e'], ['a/b/c', 'a/d/b']],
  ]) {
    for (const path of takes) assert.ok(globToRegExp(glob).test(path), `${glob} takes ${path}`);
    for (const path of refuses) assert.ok(!globToRegExp(glob).test(path), `${glob} ${path}`);
  }
});
test('#62 third review S1, #65 N4 and N6: a nested, unbalanced or comma-less brace is refused', () => {
  for (const [glob, why] of [
    ['a/{b,{c,d}}/x', 'nested braces'],
    ['x/{{a},b}/y', 'nested braces'],
    ['**/eslint.config.{js,mjs', 'unbalanced braces'],
    ['a}/x', 'unbalanced braces'],
    ['{a,b}}/x', 'unbalanced braces'],
    ['a/{}/x', 'a brace without a comma'],
    ['apps/web/src/routes/{id}.tsx', 'a brace without a comma'],
  ])
    assert.throws(() => globToRegExp(glob), { message: `glob "${glob}": ${why}` });
});
const examplesOf = (glob) => {
  const brace = /\{([^{}]*)\}/.exec(glob);
  if (!brace) return [glob.replace(/\*\*\/?|\*|\?/g, (w) => (w === '**/' ? 'x/' : 'x'))];
  const [before, after] = [glob.slice(0, brace.index), glob.slice(brace.index + brace[0].length)];
  return brace[1].split(',').flatMap((alt) => examplesOf(before + alt + after));
};
const guardGlobs = () => [
  ...HARNESS,
  ...PLANTED_APPLICATION,
  ...DEPS_PATHS,
  ...scope.always,
  ...scope.productPaths,
  ...Object.entries(scope.aliases)
    .filter(([name]) => !name.startsWith('$'))
    .flatMap(([, globs]) => globs),
  ...Object.values(scope.sections).flatMap((s) => s.paths.filter((p) => !p.startsWith('@'))),
];
const misread = (globs, toRegExp = globToRegExp) =>
  [...new Set(globs)].flatMap((glob) => {
    try {
      const re = toRegExp(glob);
      return examplesOf(glob)
        .filter((path) => !re.test(path))
        .map((path) => `${glob}: ${path}`);
    } catch (e) {
      return [`${glob}: ${e.message}`];
    }
  });
test('#62 third review S1: every glob the guards use compiles and takes a path written from it', () => {
  assert.deepEqual(examplesOf('a/{b,c}/**/?.ts'), ['a/b/x/x.ts', 'a/c/x/x.ts']);
  assert.deepEqual(misread(guardGlobs()), []);
  assert.deepEqual(
    misread(['a/{b,c}/*'], () => /^a\/b\/x$/),
    ['a/{b,c}/*: a/c/x'],
  );
});
test('#65 N5: a bad glob in any list the guards read fails the test above', () => {
  const bad = 'apps/{}/x';
  for (const list of [
    HARNESS,
    PLANTED_APPLICATION,
    DEPS_PATHS,
    scope.always,
    scope.productPaths,
    scope.aliases.routes,
    scope.sections['1'].paths,
  ]) {
    list.push(bad);
    try {
      assert.deepEqual(misread(guardGlobs()), [`${bad}: glob "${bad}": a brace without a comma`]);
    } finally {
      list.pop();
    }
  }
});

// --- titles --------------------------------------------------------------------------------
test('every plan title, a breaking-change title and a revert pass', () => {
  for (const s of Object.values(scope.sections)) assert.deepEqual(checkTitle(s.title), [], s.title);
  assert.deepEqual(checkTitle('feat(api)!: drop v1 routes'), []);
  assert.deepEqual(checkTitle(`Revert "${S('6')}"`), []);
  assert.deepEqual(checkTitle('fix(api): handle a draft order'), []);
});
test("v1's titles, a capital type or subject, a full stop, WIP and 101 characters fail", () => {
  for (const t of [
    'Quan merge main',
    'Update README.md',
    'done CRUD basic',
    'FEAT(api): catalog',
    'feat(api): Catalog',
    'feat(api): catalog.',
    'feature(api): catalog',
    'feat(api): catalog wip',
    'Revert "Update README.md"',
  ])
    assert.ok(checkTitle(t).length, t);
  assert.ok(checkTitle(`feat(api): ${'x'.repeat(90)}`).length, '101 characters');
  assert.deepEqual(checkTitle(`feat(api): ${'x'.repeat(89)}`), [], '100 characters');
});

// --- the plan route, on real PRs ------------------------------------------------------------
function historyFiles(base, head) {
  try {
    return changedFiles(base, head, root);
  } catch {
    return null; // a shallow clone: fall back to the recorded lists
  }
}
const PR13_FILES = historyFiles('28c643a', 'a0f379c') ?? [
  'package-lock.json',
  'packages/domain/package.json',
  'packages/domain/src/bowl.ts',
  'packages/domain/src/bowl.test.ts',
  'packages/domain/vitest.config.ts',
];
const PR14_FILES = historyFiles('5974014', '8575a12') ?? [
  'apps/api/prisma/schema.prisma',
  'apps/api/tsconfig.json',
  'apps/api/vitest.config.ts',
  'package-lock.json',
  'package.json',
  '.github/workflows/ci.yml',
];
const PR14_BODY =
  "## Scope\nOutside the plan's path list: `apps/api/tsconfig.json` (include `prisma/`, `test/`), `apps/api/vitest.config.ts` (`unit`/`int` projects), the `build` job's smoke step.\n\n## Tradeoffs\n- none\n";

test('#13 passes on the plan route', () => {
  const r = checkScope({ title: S('2'), body: '', files: PR13_FILES });
  assert.ok(r.ok, r.lines.join('\n'));
  assert.equal(r.route, 'plan');
});
test('#14 passes: its two outside paths are named in ## Scope', () => {
  const r = checkScope({ title: S('3'), body: PR14_BODY, files: PR14_FILES });
  assert.ok(r.ok, r.lines.join('\n'));
  assert.deepEqual(r.outside, ['apps/api/tsconfig.json', 'apps/api/vitest.config.ts']);
});
test('#14 without its Scope section, or with it hidden in a comment, fails on exactly those two', () => {
  for (const body of ['## Why\nschema\n', `<!--\n${PR14_BODY}-->\n`])
    assert.deepEqual(checkScope({ title: S('3'), body, files: PR14_FILES }).unexplained, [
      'apps/api/tsconfig.json',
      'apps/api/vitest.config.ts',
    ]);
});
test('## Scope runs to the next ## heading, through ### subheadings; any case and a colon work', () => {
  assert.match(scopeSection('## Scope\n### Detail\n`a/b/c.ts`\n## Next\n`x`'), /a\/b\/c\.ts/);
  assert.doesNotMatch(scopeSection('## Scope\n### Detail\n`a/b/c.ts`\n## Next\n`x/y`'), /x\/y/);
  assert.match(scopeSection('## scope:\n`a/b/c.ts`\n'), /a\/b\/c\.ts/);
});
test('a one-level directory or a non-directory prefix explains nothing', () => {
  const files = [...PR13_FILES, 'apps/api/src/modules/x.ts'];
  for (const named of ['`apps/`', '`apps/api/src/mod`'])
    assert.deepEqual(
      checkScope({ title: S('2'), body: `## Scope\n${named}\n`, files }).unexplained,
      ['apps/api/src/modules/x.ts'],
    );
  assert.ok(checkScope({ title: S('2'), body: '## Scope\n`apps/api/src/modules`\n', files }).ok);
});
test('a path with a space or non-ASCII letters can be named and explained', () => {
  const files = [...PR13_FILES, 'docs/screenshots/thực đơn.png'];
  assert.ok(
    checkScope({ title: S('2'), body: '## Scope\n`docs/screenshots/thực đơn.png`\n', files }).ok,
  );
});
test('tests count beside a listed file only: PR 19 may add solver.test.ts, not edit bowl.test.ts; PR 6 not auth tests', () => {
  const r19 = checkScope({
    title: S('19'),
    body: '',
    files: [
      'packages/domain/src/solver.ts',
      'packages/domain/src/solver.test.ts',
      'packages/domain/src/bowl.test.ts',
    ],
  });
  assert.deepEqual(r19.unexplained, ['packages/domain/src/bowl.test.ts']);
  const r6 = checkScope({
    title: S('6'),
    body: '',
    files: ['apps/api/src/modules/catalog/c.ts', 'apps/api/src/modules/auth/auth.service.test.ts'],
  });
  assert.deepEqual(r6.unexplained, ['apps/api/src/modules/auth/auth.service.test.ts']);
});
test('the lockfile counts only with a listed package.json', () => {
  assert.deepEqual(
    checkScope({
      title: S('6'),
      body: '',
      files: ['apps/api/src/modules/catalog/c.ts', 'package-lock.json'],
    }).unexplained,
    ['package-lock.json'],
  );
  assert.ok(
    checkScope({
      title: S('2'),
      body: '',
      files: ['packages/domain/package.json', 'package-lock.json'],
    }).ok,
  );
});
test('aliases expand: a 9b PR may touch routes and locales, not checkout', () => {
  const r = checkScope({
    title: S('9b'),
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

// --- B1: no claiming a section by a body line, or a merged one by its title -----------------
const B1_FILES = [
  'apps/web/src/features/checkout/Pay.tsx',
  'apps/api/src/main.ts',
  'packages/domain/src/bowl.ts',
  '.github/workflows/ci.yml',
  'package.json',
];
test('B1: `Plan: PR 1` in the body (plain or in a comment) maps nothing', () => {
  for (const body of ['Plan: PR 1\n', '<!--\nPlan: PR 1\n-->\n', 'Plan: PR 0\n']) {
    const r = checkScope({ title: 'feat(web): checkout page', body, files: B1_FILES });
    assert.ok(!r.ok);
    assert.equal(r.route, null);
  }
});
test('B1: the title of a merged plan PR is refused; while open it maps', () => {
  const merged = new Set([S('1'), S('3')]);
  const r = checkScope({ title: S('1'), body: '', files: B1_FILES, mergedTitles: merged });
  assert.ok(!r.ok);
  assert.match(r.lines[0], /already merged/);
  assert.ok(
    checkScope({
      title: S('6'),
      body: '',
      files: ['apps/api/src/modules/catalog/c.ts'],
      mergedTitles: merged,
    }).ok,
  );
});
test('B1: a near-miss title (case, prefix) does not map', () => {
  for (const title of [S('6').toUpperCase(), `${S('6')} and more`])
    assert.equal(
      checkScope({ title, body: '', files: ['apps/api/src/modules/catalog/c.ts'] }).route,
      null,
    );
});

// --- S3: the deps and fix routes --------------------------------------------------------------
test('deps route: Renovate updates of workspace package.json files pass; anything else fails', () => {
  const files = ['apps/api/package.json', 'apps/web/package.json', 'package-lock.json'];
  const r = checkScope({ title: 'chore(deps): update minor and patch updates', body: '', files });
  assert.ok(r.ok, r.lines.join('\n'));
  assert.equal(r.route, 'deps');
  assert.deepEqual(
    checkScope({
      title: 'chore(deps): update nestjs',
      body: '',
      files: [...files, 'apps/api/src/main.ts'],
    }).unexplained,
    ['apps/api/src/main.ts'],
  );
});
test('#21: a plan PR closing a v1 defect adds its case and the register with no ## Scope line', () => {
  const files = [
    'apps/api/src/modules/catalog/catalog.service.ts',
    'apps/api/src/modules/catalog/catalog.service.test.ts',
    'evals/planted/cases/v1-c9-archived-listed/case.json',
    'evals/planted/cases/v1-c9-archived-listed/defect.patch',
    'docs/quality/v1-defects.md',
  ];
  const r = checkScope({ title: S('6'), body: '', files });
  assert.ok(r.ok, r.lines.join('\n'));
  assert.match(
    r.lines.join('\n'),
    /closes a v1 defect \(allowed on every plan PR\): docs\/quality\/v1-defects\.md/,
  );
  for (const extra of [
    'docs/quality/v1-defects.json',
    'evals/planted/cases/p13-fee-25000/case.json',
    'evals/planted/run.mjs',
  ])
    assert.deepEqual(
      checkScope({ title: S('6'), body: '', files: [...files, extra] }).unexplained,
      [extra],
    );
  assert.ok(
    !checkScope({
      title: 'fix(api): x',
      body: `## Scope\n${files.map((f) => `\`${f}\``).join(' ')}\n`,
      files,
    }).ok,
  );
});
test('#21 B3: a fix PR that renames a tagged test touches only that test file', () => {
  const files = ['apps/api/src/modules/config/config.test.ts'];
  const r = checkScope({
    title: 'fix(api): clearer boot error test name',
    body: '## Scope\n`apps/api/src/modules/config/config.test.ts`: the test keeps its [v1:S5] tag.\n',
    files,
  });
  assert.ok(r.ok, r.lines.join('\n'));
});
test('fix route: every file named exactly passes; an unnamed file, a harness file or 11 files fail', () => {
  const body =
    '## Scope\n`apps/api/src/main.ts` binds to 127.0.0.1, `apps/api/src/main.test.ts` proves it.\n';
  const files = ['apps/api/src/main.ts', 'apps/api/src/main.test.ts'];
  const ok = checkScope({ title: 'fix(api): listen on 127.0.0.1', body, files });
  assert.ok(ok.ok, ok.lines.join('\n'));
  assert.equal(ok.route, 'fix');
  assert.deepEqual(
    checkScope({ title: 'fix(api): x', body, files: [...files, 'apps/api/src/app.module.ts'] })
      .unexplained,
    ['apps/api/src/app.module.ts'],
  );
  assert.ok(
    !checkScope({
      title: 'fix(api): x',
      body: `${body}\`.github/workflows/ci.yml\``,
      files: [...files, '.github/workflows/ci.yml'],
    }).ok,
  );
  const many = Array.from({ length: 11 }, (_, i) => `apps/api/src/f${i}.ts`);
  assert.ok(
    !checkScope({
      title: 'fix(api): x',
      body: `## Scope\n${many.map((f) => `\`${f}\``).join(' ')}\n`,
      files: many,
    }).ok,
  );
  assert.ok(
    !checkScope({ title: 'fix(api): x', body: '## Scope\n`apps/api`\n', files }).ok,
    'a directory does not name files on the fix route',
  );
});
test('a plan or fix PR may re-anchor a planted case (defect.patch only), and it is still a harness file', () => {
  const patch = 'evals/planted/cases/p13-fee-25000/defect.patch';
  const fixBody = '## Scope\n`packages/domain/src/bowl.ts` moves the fee.\n';
  const fix = checkScope({
    title: 'fix(domain): x',
    body: fixBody,
    files: ['packages/domain/src/bowl.ts', patch],
  });
  assert.ok(fix.ok, fix.lines.join('\n'));
  assert.ok(fix.lines.some((l) => l.includes(`re-anchored planted case (allowed): ${patch}`)));
  const plan = checkScope({
    title: S('2'),
    body: '',
    files: ['packages/domain/src/bowl.ts', patch],
  });
  assert.ok(plan.ok, plan.lines.join('\n'));
  assert.deepEqual(plan.outside, []);
  assert.deepEqual(harnessFiles([patch]), [patch]);
  for (const other of [
    'evals/planted/cases/p13-fee-25000/case.json',
    'evals/planted/cases/p13-fee-25000/defect.patch.orig',
    'evals/planted/cases/p13-fee-25000/x/defect.patch',
    'evals/planted/run.mjs',
  ]) {
    const files = ['packages/domain/src/bowl.ts', other];
    assert.ok(
      !checkScope({ title: 'fix(domain): x', body: `${fixBody}\`${other}\``, files }).ok,
      other,
    );
    assert.deepEqual(checkScope({ title: S('2'), body: '', files }).unexplained, [other], other);
  }
});
const ESCAPED = [
  'evals/planted/cases/p81-fee-rounding/case.json',
  'evals/planted/cases/p81-fee-rounding/defect.patch',
];
const FIXED = ['packages/domain/src/bowl.ts', 'packages/domain/src/bowl.test.ts'];
const fixAdding = (extra, { named = [...FIXED, ...extra], added = [...FIXED, ...extra] } = {}) =>
  checkScope({
    title: 'fix(domain): round the fee',
    body: `## Scope\n${named.map((f) => `\`${f}\``).join(' ')}\n`,
    files: [...FIXED, ...extra],
    added,
  });
test('a fix adds the case for its bug: both files of a new case folder added and named pass', () => {
  const r = fixAdding(ESCAPED);
  assert.ok(r.ok, r.lines.join('\n'));
  assert.equal(r.route, 'fix');
  for (const f of ESCAPED)
    assert.ok(r.lines.includes(`  new planted case (added and named): ${f}`), f);
  const unnamed = fixAdding(ESCAPED, { named: [...FIXED, ESCAPED[0]] });
  assert.ok(!unnamed.ok, 'the new defect.patch is not named');
  assert.deepEqual(unnamed.unexplained, [ESCAPED[1]]);
  for (const added of [
    [...FIXED, ESCAPED[0]],
    [...FIXED, ESCAPED[1]],
  ]) {
    const half = fixAdding(ESCAPED, { added });
    assert.ok(!half.ok, `only ${added.at(-1)} added`);
  }
  const lone = fixAdding([ESCAPED[1]]);
  assert.ok(!lone.ok, 'an added defect.patch with no case.json is not a re-anchored case');
  assert.ok(
    lone.lines.includes(`  HARNESS FILE: ${ESCAPED[1]} (harness changes go in their own PR)`),
  );
});
test("a fix that changes an existing case's case.json is refused; its changed defect.patch alone still passes unnamed", () => {
  const dir = 'evals/planted/cases/p13-fee-25000';
  for (const extra of [[`${dir}/case.json`], [`${dir}/case.json`, `${dir}/defect.patch`]]) {
    const r = fixAdding(extra, { added: FIXED });
    assert.ok(!r.ok, extra.join(' '));
    assert.ok(
      r.lines.includes(`  HARNESS FILE: ${dir}/case.json (harness changes go in their own PR)`),
      r.lines.join('\n'),
    );
  }
  const moved = fixAdding([`${dir}/defect.patch`], { named: FIXED, added: FIXED });
  assert.ok(moved.ok, moved.lines.join('\n'));
  assert.ok(moved.lines.includes(`  re-anchored planted case (allowed): ${dir}/defect.patch`));
});
test('a fix may add no other harness file: a review case, the runner, a file beside a new case, a nested or misplaced case', () => {
  for (const extra of [
    ['evals/review/cases/rv-fee-rounding/case.json'],
    [
      'evals/review/cases/rv-fee-rounding/case.json',
      'evals/review/cases/rv-fee-rounding/defect.patch',
    ],
    ['evals/planted/case.json', 'evals/planted/defect.patch'],
    ['evals/planted/cases/p81-x/nested/case.json', 'evals/planted/cases/p81-x/nested/defect.patch'],
    [...ESCAPED, 'evals/planted/cases/p81-fee-rounding/notes.md'],
    [...ESCAPED, 'evals/planted/run.mjs'],
    [...ESCAPED, '.github/workflows/ci.yml'],
  ]) {
    const r = fixAdding(extra);
    assert.ok(!r.ok, extra.join(' '));
    assert.ok(
      r.lines.some((l) => l.startsWith('  HARNESS FILE: ') && !ESCAPED.some((f) => l.includes(f))),
      r.lines.join('\n'),
    );
  }
});
test('the CLI reads the files a fix adds from git', () => {
  const dir = mkdtempSync(join(tmpdir(), 'guards-added-'));
  try {
    const put = (f, text) => {
      mkdirSync(join(dir, dirname(f)), { recursive: true });
      writeFileSync(join(dir, f), text);
    };
    const commit = (m) => {
      git(dir, 'add', '-A');
      git(dir, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', m);
    };
    const old = 'evals/planted/cases/p13-fee-25000';
    git(dir, 'init', '-q', '-b', 'main');
    put('apps/api/src/main.ts', 'a\n');
    put(`${old}/case.json`, '{}\n');
    put(`${old}/defect.patch`, 'a\n');
    commit('base');
    put('apps/api/src/main.ts', 'b\n');
    for (const f of ESCAPED) put(f, 'new\n');
    commit('the fix and its case');
    put('apps/api/src/main.ts', 'c\n');
    put(`${old}/case.json`, '{"changed":true}\n');
    put(`${old}/defect.patch`, 'b\n');
    commit('a fix that changes an existing case');
    const run = (base, head, named) =>
      spawnSync(process.execPath, [join(here, 'plan-scope.mjs'), '--base', base, '--head', head], {
        env: {
          ...process.env,
          GUARDS_REPO: dir,
          GUARDS_OFFLINE: '1',
          PR_TITLE: 'fix(api): x',
          PR_BODY: `## Scope\n${named.map((f) => `\`${f}\``).join(' ')}\n`,
        },
        encoding: 'utf8',
      });
    const added = run('HEAD~2', 'HEAD~1', ['apps/api/src/main.ts', ...ESCAPED]);
    assert.equal(added.status, 0, added.stdout + added.stderr);
    assert.match(added.stdout, /new planted case \(added and named\): .*\/case\.json/);
    const changed = run('HEAD~1', 'HEAD', [
      'apps/api/src/main.ts',
      `${old}/case.json`,
      `${old}/defect.patch`,
    ]);
    assert.equal(changed.status, 1, changed.stdout + changed.stderr);
    assert.match(changed.stderr, /HARNESS FILE: evals\/planted\/cases\/p13-fee-25000\/case\.json/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
test('a docs or harness PR with no product path needs no route; the root package.json is product', () => {
  assert.equal(
    checkScope({
      title: 'docs(process): hub',
      body: '',
      files: ['docs/README.md', 'scripts/guards/doc-links.mjs'],
    }).route,
    'none',
  );
  assert.ok(
    !checkScope({
      title: 'docs(process): hub',
      body: '',
      files: ['docs/README.md', 'package.json'],
    }).ok,
  );
});
test('an exempt PR number passes', () => {
  assert.ok(
    checkScope({
      title: 'feat(x): y',
      body: '',
      files: ['apps/x.ts'],
      number: '99',
      scope: { ...scope, exempt: { 99: 'test' } },
    }).ok,
  );
});

// --- S1: changed files from git, as GitHub lists them ---------------------------------------
test('changedFiles: three dots, renames as both paths, non-ASCII and spaced names unquoted', () => {
  const dir = mkdtempSync(join(tmpdir(), 'guards-git-'));
  const w = (p, t) => {
    mkdirSync(dirname(join(dir, p)), { recursive: true });
    writeFileSync(join(dir, p), t);
  };
  git(dir, 'init', '-q', '-b', 'main');
  git(dir, 'config', 'user.email', 't@t');
  git(dir, 'config', 'user.name', 't');
  w('scripts/guards/pr-title.mjs', 'a\n');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'base');
  git(dir, 'checkout', '-qb', 'pr');
  git(dir, 'mv', 'scripts/guards/pr-title.mjs', 'scripts/guards/tiêu-đề.mjs');
  w('apps/api/src/modules/auth/xác-thực.ts', 'x\n');
  w('docs/a b.md', 'y\n');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'pr');
  git(dir, 'checkout', '-q', 'main');
  w('main-only.txt', 'z\n');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'main moves on');
  const files = changedFiles('main', 'pr', dir).sort();
  rmSync(dir, { recursive: true, force: true });
  assert.deepEqual(files, [
    'apps/api/src/modules/auth/xác-thực.ts',
    'docs/a b.md',
    'scripts/guards/pr-title.mjs',
    'scripts/guards/tiêu-đề.mjs',
  ]);
  assert.equal(checkScope({ title: 'feat(auth): x', body: '', files }).route, null);
});

// --- harness changes ------------------------------------------------------------------------
test('harness files are recognised, product files are not', () => {
  const all = [
    '.claude/hooks/guard.mjs',
    '.github/workflows/ci.yml',
    'evals/planted/x/case.json',
    '.gitleaks.toml',
    'docs/process/plan-scope.json',
    'scripts/guards/lib.mjs',
    'renovate.json',
    'AGENTS.md',
  ];
  assert.deepEqual(
    harnessFiles([...all, 'packages/domain/src/bowl.test.ts', 'docs/README.md']),
    all,
  );
});

test("gap 4: the lint config and CodeRabbit's instructions are harness files; the fix route refuses them, the deps route still takes packages/config/package.json", () => {
  const files = ['.coderabbit.yaml', 'packages/config/eslint/index.js'];
  assert.deepEqual(harnessFiles([...files, 'packages/domain/src/bowl.ts']), files);
  for (const f of files) {
    const r = checkScope({
      title: 'fix(api): x',
      body: `## Scope\n\`${f}\` \`apps/api/src/main.ts\`\n`,
      files: [f, 'apps/api/src/main.ts'],
    });
    assert.ok(!r.ok, f);
    assert.ok(r.lines.includes(`  HARNESS FILE: ${f} (harness changes go in their own PR)`), f);
  }
  const deps = ['packages/config/package.json', 'package-lock.json'];
  assert.deepEqual(harnessFiles(deps), ['packages/config/package.json']);
  assert.ok(checkScope({ title: 'chore(deps): update eslint', body: '', files: deps }).ok);
});

const CONFIG_PKG = 'packages/config/package.json';
test('harness, not product: the deps route still judges every field and entry of packages/config/package.json', () => {
  const t = 'chore(deps): update eslint';
  const files = [CONFIG_PKG, 'package-lock.json'];
  const bump = { field: 'devDependencies', name: 'eslint', before: '10.16.0', after: '10.17.0' };
  const deps = (fields, entry) =>
    checkScope({
      title: t,
      body: '',
      files,
      packageFields: (f) => (f === CONFIG_PKG ? fields : []),
      packageEntries: () => [entry],
    });
  assert.ok(deps(['devDependencies'], bump).ok);
  assert.ok(!deps(['scripts'], bump).ok);
  assert.ok(!deps(['devDependencies'], { ...bump, after: 'github:eslint/eslint' }).ok);
});
test('harness, not product: packages/config/package.json stays a product path, so its scripts pass no route', () => {
  for (const [title, body] of [
    ['chore(deps): x', ''],
    ['fix(config): x', `## Scope\n\`${CONFIG_PKG}\`\n`],
    ['docs(config): x', ''],
  ])
    assert.ok(
      !checkScope({ title, body, files: [CONFIG_PKG], packageFields: () => ['scripts'] }).ok,
      title,
    );
});
test('harness, not product: a plan PR judges packages/config like any path outside its section', () => {
  const t = 'feat(chat): chat API and socket events';
  const files = ['packages/contracts/src/chat.ts', 'packages/config/eslint/index.js'];
  assert.deepEqual(checkScope({ title: t, body: '', files }).unexplained, [files[1]]);
  assert.ok(checkScope({ title: t, body: `## Scope\n\`${files[1]}\`\n`, files }).ok);
});
test('harness, not product: a lint rule and its guard, and no other file, need no route', () => {
  const files = ['packages/config/eslint/module-boundaries.js', 'scripts/guards/module-table.mjs'];
  const r = checkScope({ title: 'fix(lint): x', body: '', files });
  assert.ok(r.ok, r.lines.join('\n'));
  assert.equal(r.route, 'none');
});

test('#62 S1 and N4: an eslint.config file under each of the six names ESLint loads, in any workspace, is a harness file', () => {
  const configs = [
    'apps/api/eslint.config.js',
    'e2e/eslint.config.mjs',
    'eslint.config.js',
    'apps/kiosk/eslint.config.ts',
    'packages/domain/eslint.config.cjs',
    'apps/web/eslint.config.mts',
    'packages/contracts/eslint.config.cts',
  ];
  assert.deepEqual(harnessFiles([...configs, 'apps/api/src/modules/orders/x.ts']), configs);
  const probe = ['apps/api/eslint.config.js', 'apps/api/src/modules/orders/x.ts'];
  const fix = checkScope({
    title: 'fix(api): x',
    body: `## Scope\n\`${probe[0]}\` \`${probe[1]}\`\n`,
    files: probe,
  });
  assert.ok(fix.lines.includes(`  HARNESS FILE: ${probe[0]} (harness changes go in their own PR)`));
  assert.equal(checkScope({ title: 'docs(api): x', body: '', files: [probe[0]] }).route, 'none');
  assert.equal(harnessFiles(['apps/api/src/modules/orders/eslint.config.js']).length, 1);
  for (const source of [
    'apps/web/src/features/menu/myeslint.config.tsx',
    'packages/domain/src/bowl-eslint.config.ts',
    'apps/api/src/eslint.config.helper.ts',
    'apps/api/src/orders-eslint.config.ts',
    'apps/web/src/features/menu/eslint.config.tsx',
    'apps/api/src/x.npmrc',
  ]) {
    assert.deepEqual(harnessFiles([source]), [], source);
    assert.equal(
      checkScope({ title: 'docs(x): x', body: '', files: [source] }).route,
      null,
      source,
    );
  }
});

test('#62 S2: a lint dependency has a way in, and the guard names it', () => {
  const [pkg, index, lock] = [CONFIG_PKG, 'packages/config/eslint/index.js', 'package-lock.json'];
  const plugin = { field: 'devDependencies', name: 'eslint-plugin-x', after: '1.0.0' };
  const major = {
    field: 'dependencies',
    name: 'eslint-plugin-react-hooks',
    before: '7.1.1',
    after: '8.0.0',
  };
  const run = (title, files, entry, fields = ['dependencies']) =>
    checkScope({
      title,
      body: `## Scope\n${files.map((f) => `\`${f}\``).join(' ')}\n`,
      files,
      packageFields: (f) => (f === pkg ? fields : []),
      packageEntries: () => [entry],
    });
  const added = run('chore(deps): add eslint-plugin-x', [pkg, lock], plugin);
  assert.ok(!added.ok);
  assert.match(
    added.lines.join('\n'),
    /an open plan PR that names this package\.json under ## Scope, or in a PR that an `exempt` entry names/,
  );
  assert.ok(
    run('fix(lint): add eslint-plugin-x', [pkg, lock], plugin).lines.includes(
      `  HARNESS FILE: ${pkg} (harness changes go in their own PR)`,
    ),
  );
  const withConfig = run(
    'fix(deps): update eslint-plugin-react-hooks to v8',
    [pkg, index, lock],
    major,
  );
  assert.ok(withConfig.ok, withConfig.lines.join('\n'));
  assert.equal(withConfig.route, 'deps');
  assert.ok(!run('fix(deps): x', [pkg, index, lock], major, ['scripts']).ok);
  assert.ok(!run('fix(deps): x', [pkg, index, lock], { ...major, after: 'github:x/y' }).ok);
  assert.ok(!run('fix(deps): x', [pkg, 'apps/api/src/main.ts', lock], major).ok);
  assert.ok(
    !run('fix(deps): x', ['apps/api/package.json', 'apps/api/eslint.config.js', lock], major).ok,
  );
  assert.ok(
    !run(
      'fix(deps): x',
      ['packages/domain/package.json', 'packages/config/eslint/index.js', lock],
      major,
    ).ok,
  );
});

test('#62 S3: the lint job parses .coderabbit.yaml with nothing that lets the step pass', () => {
  const ci = readFileSync(join(root, '.github/workflows/ci.yml'), 'utf8');
  const step = 'npx --no-install prettier --check --ignore-path=/dev/null .coderabbit.yaml';
  assert.equal(runsExactly(ci, 'lint', step), null);
});

test('#62 N6: a package.json deeper than the deps route reads stays harness, so it needs no route', () => {
  const r = checkScope({
    title: 'test(lint): x',
    body: '',
    files: ['packages/config/eslint/package.json'],
  });
  assert.equal(r.route, 'none');
});
test('#62 N9: scripts/dev-env.mjs, which npm ci runs before lint, and .prettierignore are harness files', () =>
  assert.deepEqual(harnessFiles(['scripts/dev-env.mjs', '.prettierignore', '.prettierrc']), [
    'scripts/dev-env.mjs',
    '.prettierignore',
  ]));

// --- the scripts as CI runs them --------------------------------------------------------------
test('the CLI exits 1 on a violation and 0 on a clean change, also through a symlink and a spaced path', () => {
  const dir = mkdtempSync(join(tmpdir(), 'guards cli '));
  git(dir, 'init', '-q', '-b', 'main');
  git(dir, 'config', 'user.email', 't@t');
  git(dir, 'config', 'user.name', 't');
  writeFileSync(join(dir, 'README.md'), 'x\n');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'base');
  mkdirSync(join(dir, 'apps/api/src'), { recursive: true });
  writeFileSync(join(dir, 'apps/api/src/main.ts'), 'x\n');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'pr');
  symlinkSync(join(here, 'plan-scope.mjs'), join(dir, 'link to plan-scope.mjs'));
  const env = {
    ...process.env,
    GUARDS_REPO: dir,
    GUARDS_OFFLINE: '1',
    PR_TITLE: 'feat(api): stray change',
    PR_BODY: 'Plan: PR 1\n',
  };
  for (const script of [join(here, 'plan-scope.mjs'), join(dir, 'link to plan-scope.mjs')]) {
    const bad = spawnSync(process.execPath, [script, '--base', 'HEAD~1', '--head', 'HEAD'], {
      env,
      encoding: 'utf8',
    });
    assert.equal(bad.status, 1, `${script}: ${bad.stdout}${bad.stderr}`);
    const good = spawnSync(process.execPath, [script, '--base', 'HEAD~1', '--head', 'HEAD'], {
      env: {
        ...env,
        PR_TITLE: 'fix(api): one line',
        PR_BODY: '## Scope\n`apps/api/src/main.ts`\n',
      },
      encoding: 'utf8',
    });
    assert.equal(good.status, 0, `${script}: ${good.stdout}${good.stderr}`);
    assert.match(good.stdout, /Route: fix/);
  }
  const title = spawnSync(process.execPath, [join(here, 'pr-title.mjs')], {
    env: { ...env, PR_TITLE: 'Quan merge main' },
    encoding: 'utf8',
  });
  assert.equal(title.status, 1);
  rmSync(dir, { recursive: true, force: true });
});

// --- re-review of #17 (6103289785) --------------------------------------------------------------
test('S1: a test beside a file named in full under ## Scope counts; an unrelated test does not', () => {
  const files = [
    ...PR13_FILES,
    'apps/api/src/health/health.controller.ts',
    'apps/api/src/health/health.controller.test.ts',
    'apps/api/src/app.module.test.ts',
  ];
  const r = checkScope({
    title: S('2'),
    body: '## Scope\n`apps/api/src/health/health.controller.ts`, `health.controller.test.ts`\n',
    files,
  });
  assert.deepEqual(r.unexplained, ['apps/api/src/app.module.test.ts']);
});
test('S1: a path named by basename only fails with a hint to write the full path', () => {
  const r = checkScope({
    title: S('2'),
    body: '## Scope\n`main.ts`\n',
    files: [...PR13_FILES, 'apps/api/src/main.ts'],
  });
  assert.deepEqual(r.unexplained, ['apps/api/src/main.ts']);
  assert.match(r.lines.join('\n'), /named as `main\.ts`; write the full path/);
});
test('S2: the deps route refuses a change to scripts or any non-dependency field', () => {
  const files = ['package.json', 'package-lock.json'];
  const t = 'chore(deps): bump vitest';
  assert.ok(checkScope({ title: t, body: '', files, packageFields: () => ['devDependencies'] }).ok);
  const r = checkScope({
    title: t,
    body: '',
    files,
    packageFields: () => ['devDependencies', 'scripts'],
  });
  assert.ok(!r.ok);
  assert.match(r.lines.join('\n'), /NOT A DEPENDENCY FIELD: package\.json: scripts/);
});
test('S2: changedPackageFields reads the fields that differ from the merge base', () => {
  const dir = mkdtempSync(join(tmpdir(), 'guards-pkg-'));
  git(dir, 'init', '-q', '-b', 'main');
  git(dir, 'config', 'user.email', 't@t');
  git(dir, 'config', 'user.name', 't');
  writeFileSync(
    join(dir, 'package.json'),
    JSON.stringify({ name: 'x', scripts: { test: 'vitest' }, devDependencies: { a: '1' } }),
  );
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'base');
  git(dir, 'checkout', '-qb', 'pr');
  writeFileSync(
    join(dir, 'package.json'),
    JSON.stringify({ name: 'x', scripts: { test: 'true' }, devDependencies: { a: '2' } }),
  );
  git(dir, 'commit', '-qam', 'pr');
  const fields = changedPackageFields('main', 'pr', 'package.json', dir);
  rmSync(dir, { recursive: true, force: true });
  assert.deepEqual(fields.sort(), ['devDependencies', 'scripts']);
});
test('mutants: own PR number excluded from merged titles; deps title needs chore/fix/build', () => {
  const list = () => `14\t${S('3')}\n13\t${S('2')}\n`;
  assert.deepEqual([...mergedPlanTitles(scope, '14', list)], [S('2')]);
  assert.deepEqual([...mergedPlanTitles(scope, '', list)].sort(), [S('2'), S('3')].sort());
  assert.equal(
    checkScope({ title: 'docs(deps): bump x', body: '', files: ['package.json'] }).route,
    null,
  );
});
test('mutants: the lockfile counts only with a package.json the section lists', () => {
  const r = checkScope({
    title: S('6'),
    body: '',
    files: ['apps/api/src/modules/catalog/c.ts', 'apps/web/package.json', 'package-lock.json'],
  });
  assert.deepEqual(r.unexplained, ['apps/web/package.json', 'package-lock.json']);
});
test('mutants: the deps route takes workspace package.json files only, not any depth', () => {
  assert.ok(
    !checkScope({
      title: 'chore(deps): x',
      body: '',
      files: ['apps/api/node_modules/x/package.json', 'package-lock.json'],
    }).ok,
  );
});
test('mutants: only TypeScript and .mjs tests travel with their file', () => {
  assert.deepEqual(
    checkScope({ title: S('21a'), body: '', files: ['infra/deploy.sh', 'infra/deploy.test.sh'] })
      .unexplained,
    ['infra/deploy.test.sh'],
  );
});
test('mutants: .nvmrc is a product path; the lockfile is not counted toward the fix cap', () => {
  assert.notEqual(checkScope({ title: 'docs(x): y', body: '', files: ['.nvmrc'] }).route, 'none');
  const ten = Array.from({ length: 10 }, (_, i) => `apps/api/src/f${i}.ts`);
  assert.ok(
    checkScope({
      title: 'fix(api): x',
      body: `## Scope\n${ten.map((f) => `\`${f}\``).join(' ')}\n`,
      files: [...ten, 'package-lock.json'],
    }).ok,
  );
});

// --- the workflow's shell steps, as scripts ------------------------------------------------------
function repoWithGuards() {
  const dir = mkdtempSync(join(tmpdir(), 'guards-base-'));
  git(dir, 'init', '-q', '-b', 'main');
  git(dir, 'config', 'user.email', 't@t');
  git(dir, 'config', 'user.name', 't');
  return dir;
}
const sh = (script, args, cwd) =>
  spawnSync('bash', [join(here, script), ...args], { cwd, encoding: 'utf8' });
test('extract-base: the base copy judges a PR that weakens the guards, or deletes them', () => {
  const dir = repoWithGuards();
  mkdirSync(join(dir, 'scripts/guards'), { recursive: true });
  writeFileSync(join(dir, 'scripts/guards/plan-scope.mjs'), 'strict\n');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'base');
  git(dir, 'checkout', '-qb', 'weaken');
  writeFileSync(join(dir, 'scripts/guards/plan-scope.mjs'), 'weak\n');
  git(dir, 'commit', '-qam', 'weaken');
  const out1 = join(dir, '../out1-' + Date.now());
  const r1 = sh('extract-base.sh', ['main', out1, 'weaken'], dir);
  assert.equal(r1.status, 0, r1.stderr);
  assert.equal(readFileSync(join(out1, 'scripts/guards/plan-scope.mjs'), 'utf8'), 'strict\n');
  git(dir, 'checkout', '-qb', 'delete', 'main');
  git(dir, 'rm', '-rq', 'scripts/guards');
  git(dir, 'commit', '-qm', 'delete');
  const out2 = join(dir, '../out2-' + Date.now());
  const r2 = sh('extract-base.sh', ['main', out2, 'delete'], dir);
  assert.equal(
    readFileSync(join(out2, 'scripts/guards/plan-scope.mjs'), 'utf8'),
    'strict\n',
    r2.stderr,
  );
  rmSync(dir, { recursive: true, force: true });
  rmSync(out1, { recursive: true, force: true });
  rmSync(out2, { recursive: true, force: true });
});
test('extract-base: with no guards on the base, the head copy runs with a warning', () => {
  const dir = repoWithGuards();
  writeFileSync(join(dir, 'README.md'), 'x\n');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'base');
  git(dir, 'checkout', '-qb', 'introduce');
  mkdirSync(join(dir, 'scripts/guards'), { recursive: true });
  writeFileSync(join(dir, 'scripts/guards/plan-scope.mjs'), 'new\n');
  mkdirSync(join(dir, 'docs/process'), { recursive: true });
  writeFileSync(join(dir, 'docs/process/plan-scope.json'), '{}\n');
  writeFileSync(join(dir, '.gitleaks.toml'), '\n');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'introduce');
  const out = join(dir, '../out3-' + Date.now());
  const r = sh('extract-base.sh', ['main', out, 'introduce'], dir);
  assert.equal(readFileSync(join(out, 'scripts/guards/plan-scope.mjs'), 'utf8'), 'new\n');
  assert.match(r.stdout, /::warning::/);
  rmSync(dir, { recursive: true, force: true });
  rmSync(out, { recursive: true, force: true });
});
test('no-env-files: .env, .env.local, prod.env and .envrc fail at any depth; .env.example passes', () => {
  for (const [file, status] of [
    ['.env', 1],
    ['apps/api/.env.local', 1],
    ['infra/prod.env', 1],
    ['.envrc', 1],
    ['.env.example', 0],
    ['apps/api/.env.example', 0],
    ['docs/env.md', 0],
  ]) {
    const dir = repoWithGuards();
    mkdirSync(dirname(join(dir, file)), { recursive: true });
    writeFileSync(join(dir, file), 'X=1\n');
    git(dir, 'add', '-A');
    const r = sh('no-env-files.sh', [dir], dir);
    rmSync(dir, { recursive: true, force: true });
    assert.equal(r.status, status, `${file}: ${r.stdout}`);
  }
});

test('SF1: the deps route refuses URL, git, file, alias and new dependencies, and a non-npm packageManager', () => {
  const t = 'chore(deps): update minor and patch updates';
  const files = ['apps/api/package.json', 'package-lock.json'];
  const run = (entries) =>
    checkScope({
      title: t,
      body: '',
      files,
      packageFields: () => ['dependencies'],
      packageEntries: () => entries,
    });
  assert.ok(
    run([{ field: 'dependencies', name: 'zod', before: '4.6.6', after: '4.6.7' }]).ok,
    'a version bump passes',
  );
  assert.ok(
    run([{ field: 'devDependencies', name: 'vitest', before: '^5.1.2', after: '^5.1.3' }]).ok,
    'a range bump passes',
  );
  for (const [after, before] of [
    ['https://example.invalid/left-pad-1.3.0.tgz', '1.3.0'],
    ['github:someone/left-pad#main', '1.3.0'],
    ['git+https://github.com/x/y.git', '1.0.0'],
    ['file:../x', '1.0.0'],
    ['npm:not-semver@7.6.3', '7.6.3'],
    ['1.3.0', undefined],
  ])
    assert.ok(
      !run([{ field: 'dependencies', name: 'left-pad', before, after }]).ok,
      `${after} (before ${before})`,
    );
  assert.ok(
    !run([{ field: 'overrides', name: 'semver', before: undefined, after: 'npm:not-semver@7.6.3' }])
      .ok,
    'an aliasing override',
  );
  assert.ok(
    !run([{ field: 'packageManager', name: '', before: 'npm@11.20.0', after: 'yarn@4.5.0' }]).ok,
    'yarn',
  );
  assert.deepEqual(
    versionProblems([{ field: 'dependencies', name: 'gone', before: '1.0.0', after: undefined }]),
    [],
    'a removal passes',
  );
});
test('SF1: on any route, a lockfile entry from another host or without integrity fails', () => {
  const real = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8'));
  assert.deepEqual(lockfileProblems(real), [], 'the real lockfile is clean');
  const bad = structuredClone(real);
  const key = Object.keys(bad.packages).find(
    (k) => k.startsWith('node_modules/') && bad.packages[k].resolved,
  );
  bad.packages[key].resolved = 'https://registry.evil.invalid/x.tgz';
  for (const title of ['chore(deps): lockfile maintenance', S('2'), 'fix(api): x'])
    assert.equal(
      checkScope({
        title,
        body: '## Scope\n`package-lock.json`\n',
        files: ['package-lock.json'],
        lockfile: bad,
      }).route,
      'lockfile',
      title,
    );
  const noInt = structuredClone(real);
  delete noInt.packages[key].integrity;
  assert.ok(
    !checkScope({
      title: 'chore(deps): x',
      body: '',
      files: ['package-lock.json'],
      lockfile: noInt,
    }).ok,
  );
});
test('D2: the field check covers workspace package.json files, not only the root', () => {
  const r = checkScope({
    title: 'chore(deps): x',
    body: '',
    files: ['apps/api/package.json'],
    packageFields: (f) => (f === 'apps/api/package.json' ? ['scripts'] : []),
  });
  assert.ok(!r.ok);
  assert.match(r.lines.join('\n'), /apps\/api\/package\.json: scripts/);
});
function pkgRepo() {
  const dir = mkdtempSync(join(tmpdir(), 'guards-pkg2-'));
  git(dir, 'init', '-q', '-b', 'main');
  git(dir, 'config', 'user.email', 't@t');
  git(dir, 'config', 'user.name', 't');
  writeFileSync(
    join(dir, 'package.json'),
    JSON.stringify({ name: 'x', scripts: { test: 'vitest' }, devDependencies: { a: '1.0.0' } }),
  );
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'base');
  return dir;
}
test('D3: a removed field counts as changed', () => {
  const dir = pkgRepo();
  git(dir, 'checkout', '-qb', 'pr');
  writeFileSync(
    join(dir, 'package.json'),
    JSON.stringify({ name: 'x', devDependencies: { a: '1.0.0' } }),
  );
  git(dir, 'commit', '-qam', 'drop scripts');
  const fields = changedPackageFields('main', 'pr', 'package.json', dir);
  rmSync(dir, { recursive: true, force: true });
  assert.deepEqual(fields, ['scripts']);
});
test('D4: fields are compared with the merge base, not with a main that moved on', () => {
  const dir = pkgRepo();
  git(dir, 'checkout', '-qb', 'pr');
  writeFileSync(
    join(dir, 'package.json'),
    JSON.stringify({ name: 'x', scripts: { test: 'vitest' }, devDependencies: { a: '1.0.1' } }),
  );
  git(dir, 'commit', '-qam', 'bump');
  git(dir, 'checkout', '-q', 'main');
  writeFileSync(
    join(dir, 'package.json'),
    JSON.stringify({ name: 'x', scripts: { test: 'vitest run' }, devDependencies: { a: '1.0.0' } }),
  );
  git(dir, 'commit', '-qam', 'main changes scripts');
  const fields = changedPackageFields('main', 'pr', 'package.json', dir);
  const entries = changedPackageEntries('main', 'pr', 'package.json', dir);
  rmSync(dir, { recursive: true, force: true });
  assert.deepEqual(fields, ['devDependencies']);
  assert.deepEqual(entries, [
    { field: 'devDependencies', name: 'a', before: '1.0.0', after: '1.0.1' },
  ]);
});
test('S1a: a test is explained only by the full path of the file it sits beside', () => {
  const r = checkScope({
    title: S('2'),
    body: '## Scope\n`other/x.ts`\n',
    files: [...PR13_FILES, 'apps/y/x.test.ts'],
  });
  assert.deepEqual(r.unexplained, ['apps/y/x.test.ts']);
});
test('X3, X4: extract-base fails with no guards anywhere, and copies the base file list even when the PR deletes a file', () => {
  const dir = repoWithGuards();
  writeFileSync(join(dir, 'README.md'), 'x\n');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'no guards');
  const r0 = sh('extract-base.sh', ['main', join(dir, '../none-' + Date.now()), 'main'], dir);
  assert.notEqual(r0.status, 0, 'no guards anywhere fails');
  mkdirSync(join(dir, 'scripts/guards'), { recursive: true });
  writeFileSync(join(dir, 'scripts/guards/plan-scope.mjs'), 'strict\n');
  writeFileSync(join(dir, '.gitleaks.toml'), 'title = "base"\n');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'guards');
  git(dir, 'checkout', '-qb', 'pr');
  git(dir, 'rm', '-q', '.gitleaks.toml');
  git(dir, 'commit', '-qm', 'drop the gitleaks config');
  const out = join(dir, '../x4-' + Date.now());
  sh('extract-base.sh', ['main', out, 'pr'], dir);
  assert.equal(readFileSync(join(out, '.gitleaks.toml'), 'utf8'), 'title = "base"\n');
  rmSync(dir, { recursive: true, force: true });
  rmSync(out, { recursive: true, force: true });
});
test('V3: only an exact .env.example is exempt; .env.example.bak fails', () => {
  const dir = repoWithGuards();
  writeFileSync(join(dir, '.env.example.bak'), 'X=1\n');
  git(dir, 'add', '-A');
  const r = sh('no-env-files.sh', [dir], dir);
  rmSync(dir, { recursive: true, force: true });
  assert.equal(r.status, 1, r.stdout);
});
test('.gitleaksignore is a harness file', () =>
  assert.deepEqual(harnessFiles(['.gitleaksignore']), ['.gitleaksignore']));

const SHA = `sha512-${'A'.repeat(86)}==`;
const reg = (name, version) =>
  `https://registry.npmjs.org/${name}/-/${name.split('/').pop()}-${version}.tgz`;
const lock = (packages) => ({
  name: 'x',
  lockfileVersion: 3,
  requires: true,
  packages: { '': { name: 'x' }, ...packages },
});
const good = (name, version, extra = {}) => ({
  version,
  resolved: reg(name, version),
  integrity: SHA,
  ...extra,
});
test('S1: inBundle and link exempt only what they cannot have, never where an entry resolves', () => {
  const evil = 'https://registry.evil.invalid/x.tgz';
  assert.deepEqual(
    lockfileProblems(
      lock({ 'node_modules/a/node_modules/b': { version: '1.0.0', inBundle: true } }),
    ),
    [],
    'bundled, no resolved',
  );
  assert.equal(
    lockfileProblems(
      lock({
        'node_modules/@babel/code-frame': {
          version: '7.0.0',
          resolved: evil,
          integrity: SHA,
          inBundle: true,
        },
      }),
    ).length,
    1,
    'inBundle with an off-registry resolved',
  );
  assert.deepEqual(
    lockfileProblems(
      lock({
        'node_modules/@poke-life/api': { resolved: 'apps/api', link: true },
        'apps/api': { name: '@poke-life/api', version: '0.0.0' },
      }),
    ),
    [],
    'a workspace link and its folder',
  );
  for (const resolved of ['../outside', '/etc', 'https://evil.invalid/x', 'file:../x', undefined])
    assert.equal(
      lockfileProblems(lock({ 'node_modules/w': { resolved, link: true } })).length,
      1,
      `link to ${resolved}`,
    );
  assert.equal(
    lockfileProblems(lock({ 'vendor/x': { version: '1.0.0', resolved: evil } })).length,
    1,
    'outside node_modules, fetched',
  );
  assert.equal(
    lockfileProblems(lock({ '../x': { version: '1.0.0' } })).length,
    1,
    'a folder outside the repository',
  );
});
test('S2: a lockfile the rule cannot read is refused, and says which format it expects', () => {
  const v1 = {
    name: 'x',
    lockfileVersion: 1,
    dependencies: { x: { version: 'https://evil.invalid/x.tgz' } },
  };
  for (const l of [
    v1,
    { ...lock({}), lockfileVersion: 2 },
    { lockfileVersion: 3 },
    { lockfileVersion: 3, packages: 'x' },
    null,
  ]) {
    const p = lockfileProblems(l);
    assert.equal(p.length, 1, JSON.stringify(l));
    assert.match(p[0], /lockfileVersion 3 with a "packages" object/);
  }
});
test('S5: a resolved URL must be the tarball of its own package and version', () => {
  assert.deepEqual(
    lockfileProblems(
      lock({ 'node_modules/@babel/code-frame': good('@babel/code-frame', '7.27.1') }),
    ),
    [],
  );
  for (const resolved of [
    reg('some-other-pkg', '1.0.0'),
    reg('@babel/code-frame', '7.0.0'),
    'https://registry.npmjs.org.evil.invalid/@babel/code-frame/-/code-frame-7.27.1.tgz',
  ])
    assert.equal(
      lockfileProblems(
        lock({
          'node_modules/@babel/code-frame': { version: '7.27.1', resolved, integrity: SHA },
        }),
      ).length,
      1,
      resolved,
    );
});
test('S5b: every alias is refused, wherever the lockfile declares it', () => {
  const alias = { ...good('some-other-pkg', '1.0.0'), name: 'some-other-pkg' };
  const decl = { '@babel/code-frame': 'npm:some-other-pkg@1.0.0' };
  const forms = {
    'no declaration': {},
    'declared in its parent': {
      'node_modules/@babel/core': { ...good('@babel/core', '7.0.0'), dependencies: decl },
    },
    'declared in an unrelated entry': {
      'node_modules/semver': { ...good('semver', '7.6.3'), peerDependencies: decl },
    },
    'declared in a made-up folder': { 'docs/x': { dependencies: decl } },
  };
  for (const [name, extra] of Object.entries(forms)) {
    const p = lockfileProblems(lock({ ...extra, 'node_modules/@babel/code-frame': alias }));
    assert.equal(p.length, 1, name);
    assert.match(
      p[0],
      /an alias of some-other-pkg; aliases are refused on every route \(an honest one needs a harness pull request\)/,
      name,
    );
  }
  const root = lock({ 'node_modules/@babel/code-frame': alias });
  root.packages[''].dependencies = decl;
  assert.equal(lockfileProblems(root).length, 1, 'declared in the root entry');
  assert.equal(
    lockfileProblems(
      lock({
        'node_modules/a': good('a', '1.0.0'),
        'node_modules/a/node_modules/b': { ...good('evil', '1.0.0'), name: 'evil' },
      }),
    ).length,
    1,
    'a nested alias',
  );
});
test('H5, H6: integrity is exactly one full sha512 hash', () => {
  for (const integrity of ['sha512-short', `sha1-${'A'.repeat(27)}= ${SHA}`, `${SHA} sha1-x`])
    assert.equal(
      lockfileProblems(lock({ 'node_modules/a': { ...good('a', '1.0.0'), integrity } })).length,
      1,
      integrity,
    );
});
test('H7: an .npmrc below the root is refused too', () => {
  assert.equal(
    checkScope({
      title: S('2'),
      body: '## Scope\n`apps/web/.npmrc`: x\n',
      files: [...PR13_FILES, 'apps/web/.npmrc'],
    }).route,
    'npmrc',
  );
});
test('a non-sha512 integrity fails (as lockfile-lint --validate-integrity does)', () => {
  const p = lockfileProblems(
    lock({ 'node_modules/a': { ...good('a', '1.0.0'), integrity: `sha1-${'A'.repeat(27)}=` } }),
  );
  assert.match(p[0], /not a sha512 hash/);
});
test('T1: a nested inBundle entry that has a resolved is judged like any other', () => {
  assert.equal(
    lockfileProblems(
      lock({
        'node_modules/a': good('a', '1.0.0'),
        'node_modules/a/node_modules/b': {
          version: '1.0.0',
          resolved: 'https://evil.invalid/b.tgz',
          integrity: SHA,
          inBundle: true,
        },
      }),
    ).length,
    1,
  );
});
test('S4b: no route accepts an .npmrc, the plan route with it named under ## Scope included', () => {
  const r = checkScope({
    title: S('2'),
    body: '## Scope\n`.npmrc`: a mirror\n',
    files: [...PR13_FILES, '.npmrc'],
  });
  assert.equal(r.route, 'npmrc');
  assert.ok(!r.ok);
});
test('I1: the alias check runs before the inBundle exemption', () => {
  const p = lockfileProblems(
    lock({ 'node_modules/a': { version: '1.0.0', inBundle: true, name: 'evil' } }),
  );
  assert.equal(p.length, 1);
  assert.match(p[0], /an alias of evil/);
});
test('T1: the alias and name checks hold for nested entries too', () => {
  const nested = (entry) =>
    lock({ 'node_modules/a': good('a', '1.0.0'), 'node_modules/a/node_modules/b': entry });
  assert.match(
    lockfileProblems(nested({ version: '1.0.0', inBundle: true, name: 'evil' }))[0],
    /an alias of evil/,
  );
  assert.match(
    lockfileProblems(nested({ ...good('b', '1.0.0'), name: 'evil' }))[0],
    /an alias of evil/,
  );
});
test('B1: every exemption kind crossed with every bad identity is refused', () => {
  const exemptions = {
    'inBundle, no resolved': { inBundle: true },
    'link to a workspace folder': { link: true, resolved: 'apps/api' },
    'no resolved': {},
    'inBundle with a registry URL': {
      inBundle: true,
      resolved: 'https://registry.npmjs.org/a/-/a-1.0.0.tgz',
      integrity: SHA,
    },
  };
  const bad = {
    'a URL version': { key: 'a', version: 'https://registry.evil.invalid/x.tgz' },
    'an npm: alias version': { key: 'a', version: 'npm:some-other-pkg@4.0.2' },
    'a github: version': { key: 'a', version: 'github:evil/x' },
    'a ../ version': { key: 'a', version: '4.0.2/../../../../evil/-/evil-4.0.2' },
    'a bad name': { key: 'a/../evil', version: '1.0.0' },
    'an alias key': { key: 'a', version: '1.0.0', name: 'evil' },
  };
  for (const [ek, ev] of Object.entries(exemptions))
    for (const [bk, { key, ...bv }] of Object.entries(bad)) {
      const p = lockfileProblems(lock({ [`node_modules/${key}`]: { ...ev, ...bv } }));
      assert.ok(p.length >= 1, `${ek} × ${bk}`);
    }
});
test('V1: the version is strict semver and the key an npm name, before either goes into the URL', () => {
  const v = '4.0.2/../../../../evil/-/evil-4.0.2';
  const tricked = {
    version: v,
    resolved: `https://registry.npmjs.org/a/-/a-${v}.tgz`,
    integrity: SHA,
  };
  assert.match(lockfileProblems(lock({ 'node_modules/a': tricked }))[0], /is not a semver version/);
  for (const version of ['1.0', 'v1.0.0', '1.0.0 ', '01.0.0'])
    assert.equal(
      lockfileProblems(lock({ 'node_modules/a': { ...good('a', '1.0.0'), version } })).length,
      1,
      version,
    );
  assert.match(
    lockfileProblems(lock({ 'node_modules/a/../evil': good('a/../evil', '1.0.0') }))[0],
    /is not an npm package name/,
  );
  assert.deepEqual(
    lockfileProblems(
      lock({
        'node_modules/JSONStream': good('JSONStream', '1.3.5'),
        'node_modules/@scope/x': good('@scope/x', '1.0.0-rc.1+build.2'),
      }),
    ),
    [],
  );
});
test('J7: the URL comparison is exact, not case-insensitive', () => {
  const up = { ...good('a', '1.0.0'), resolved: 'https://REGISTRY.npmjs.org/a/-/a-1.0.0.tgz' };
  assert.equal(lockfileProblems(lock({ 'node_modules/a': up })).length, 1);
  assert.equal(
    lockfileProblems(
      lock({
        'node_modules/a': {
          ...good('a', '1.0.0'),
          resolved: 'https://registry.npmjs.org/A/-/A-1.0.0.tgz',
        },
      }),
    ).length,
    1,
  );
});
test('F2, F3: nested and dev entries are judged like any other', () => {
  const bad = { version: '1.0.0', resolved: 'https://evil.invalid/b.tgz', integrity: SHA };
  assert.equal(
    lockfileProblems(lock({ 'node_modules/a/node_modules/b': bad })).length,
    1,
    'nested',
  );
  assert.equal(
    lockfileProblems(lock({ 'node_modules/b': { ...bad, dev: true } })).length,
    1,
    'dev',
  );
});
test('F2: a package under a workspace node_modules is an installed package, not a workspace folder', () => {
  assert.equal(
    lockfileProblems(lock({ 'apps/api/node_modules/x': { version: '1.0.0' } })).length,
    1,
  );
});
test('S4: a nested .npmrc is a product path too, so a PR that only adds one takes no route and fails', () => {
  assert.ok(
    !checkScope({ title: 'ci(x): registry', body: '', files: ['docs/.npmrc'] }).ok,
    'outside the product folders',
  );
  assert.ok(!checkScope({ title: 'ci(x): registry', body: '', files: ['.npmrc'] }).ok);
});
test('F6, F9, F14: only registry ranges pass; objects, file names and tags do not; a new override is new', () => {
  for (const r of [
    '1.2.3',
    '^1.2.3',
    '~1.2.3',
    '5.x',
    '*',
    '>=10.0.7 <11',
    '1.2.3 - 2.3.4',
    '^1 || ^2',
    '1.0.0-beta.1',
  ])
    assert.ok(RANGE.test(r), r);
  for (const r of [
    '1.0.0 || evil',
    '4.17.21.tgz',
    '1.tar',
    'latest',
    'npm:a@1',
    'github:x/y',
    '1.2.3 evil',
  ])
    assert.ok(!RANGE.test(r), r);
  const one = (e) =>
    versionProblems([{ field: 'overrides', name: 'esbuild', before: '0.25.0', ...e }]);
  assert.equal(
    one({ after: { '.': '7.0.0', esbuild: '0.25.1' } }).length,
    1,
    'a nested override object',
  );
  assert.equal(
    one({ before: undefined, after: '7.6.3' }).length,
    1,
    'a new override with a plain version',
  );
});
test('F7, F10: packageManager must stay an exact npm version, in any change', () => {
  const pm = (before, after) =>
    versionProblems([{ field: 'packageManager', name: '', before, after }]);
  assert.deepEqual(pm('npm@11.20.0', 'npm@11.21.0+sha512.abc123'), []);
  for (const after of ['yarn@4.5.0', 'yarn@4+npm@1.2.3', 'npm@11', 'pnpm@9.0.0 npm@1.0.0'])
    assert.equal(pm('npm@11.20.0', after).length, 1, after);
});
test('S4: .npmrc, at any depth, is a harness file, so the deps and fix routes refuse it', () => {
  assert.deepEqual(harnessFiles(['.npmrc', 'apps/web/.npmrc']), ['.npmrc', 'apps/web/.npmrc']);
  assert.ok(
    !checkScope({ title: 'fix(web): registry', body: '## Scope\n`.npmrc`\n', files: ['.npmrc'] })
      .ok,
    'fix route',
  );
  assert.ok(
    !checkScope({
      title: 'chore(deps): lock file maintenance',
      body: '',
      files: ['.npmrc', 'package-lock.json'],
    }).ok,
    'deps route',
  );
});
function cliRepo() {
  const dir = mkdtempSync(join(tmpdir(), 'guards-cli-'));
  git(dir, 'init', '-q', '-b', 'main');
  git(dir, 'config', 'user.email', 't@t');
  git(dir, 'config', 'user.name', 't');
  const pkg = {
    name: 'x',
    packageManager: 'npm@11.20.0',
    devDependencies: { a: '1.0.0' },
    overrides: { semver: '7.6.3' },
  };
  writeFileSync(join(dir, 'package.json'), JSON.stringify(pkg, null, 2));
  writeFileSync(
    join(dir, 'package-lock.json'),
    JSON.stringify(
      lock({
        'node_modules/a': good('a', '1.0.0'),
        'node_modules/semver': good('semver', '7.6.3'),
      }),
      null,
      2,
    ),
  );
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'base');
  git(dir, 'checkout', '-qb', 'pr');
  return { dir, pkg };
}
const cli = (dir, title) =>
  spawnSync(process.execPath, [join(root, 'scripts/guards/plan-scope.mjs')], {
    cwd: dir,
    encoding: 'utf8',
    env: {
      ...process.env,
      GUARDS_REPO: dir,
      GUARDS_OFFLINE: '1',
      PR_TITLE: title,
      PR_BODY: '',
      BASE_SHA: 'main',
      HEAD_SHA: 'pr',
    },
  });
test('S3: through the CLI, an honest bump passes; an aliased override, yarn and an off-registry lockfile entry fail', () => {
  const cases = [
    [
      'an honest bump',
      (pkg, l) => (
        (pkg.devDependencies.a = '1.0.1'),
        (l.packages['node_modules/a'] = good('a', '1.0.1'))
      ),
      0,
      /dependency update/,
    ],
    [
      'U1 an empty lockfile',
      (_pkg, l) => (l.__raw = ''),
      1,
      /package-lock\.json cannot be read: it is not JSON/,
    ],
    ['U1 a null lockfile', (_pkg, l) => (l.__raw = 'null'), 1, /cannot be read: it holds null/],
    [
      'U1 a deleted lockfile',
      (_pkg, l) => (l.__raw = null),
      1,
      /cannot be read: it is not in pr \(deleted\)/,
    ],
    [
      'F8 an existing override aliased',
      (pkg) => (pkg.overrides.semver = 'npm:not-semver@7.6.3'),
      1,
      /NOT A REGISTRY VERSION UPDATE: package\.json: overrides\.semver/,
    ],
    [
      'F10 packageManager to yarn',
      (pkg) => (pkg.packageManager = 'yarn@4.5.0'),
      1,
      /packageManager: yarn@4\.5\.0 is not an npm version/,
    ],
    [
      'F11 F13 a lockfile entry on another host, at the head',
      (_pkg, l) => (l.packages['node_modules/a'].resolved = 'https://evil.invalid/a.tgz'),
      1,
      /node_modules\/a: resolved from https:\/\/evil\.invalid/,
    ],
  ];
  for (const [name, change, status, out] of cases) {
    const { dir, pkg } = cliRepo();
    const l = JSON.parse(readFileSync(join(dir, 'package-lock.json'), 'utf8'));
    change(pkg, l);
    writeFileSync(join(dir, 'package.json'), JSON.stringify(pkg, null, 2));
    if (!('__raw' in l)) writeFileSync(join(dir, 'package-lock.json'), JSON.stringify(l, null, 2));
    else if (l.__raw === null) git(dir, 'rm', '-q', 'package-lock.json');
    else writeFileSync(join(dir, 'package-lock.json'), l.__raw);
    git(dir, 'commit', '-qam', name);
    const r = cli(dir, 'chore(deps): update minor and patch updates');
    rmSync(dir, { recursive: true, force: true });
    assert.equal(r.status, status, `${name}: ${r.stdout}${r.stderr}`);
    assert.match(r.stdout + r.stderr, out, `${name}: ${r.stdout}${r.stderr}`);
  }
});

const V1_SPEC = `import { describe, expect, it } from 'vitest';
import { CatalogService } from './catalog.service.js';

describe('CatalogService', () => {
  const service = new CatalogService();
  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
`;
const HONEST = V1_SPEC.replace(
  'expect(service).toBeDefined()',
  'expect(service.list()).toEqual([])',
);
const E2E_SPEC = `import { expect, test } from '@playwright/test';

test('app should be defined', async ({ page }) => {
  expect(page).toBeDefined();
});
`;
const M1_HONEST = {
  'Testing Library getByText only':
    "it('shows kcal', () => { render(<Bowl />); screen.getByText('705 kcal'); });",
  'Testing Library getByRole only':
    "it('has the button', () => { render(<Menu />); screen.getByRole('button', { name: 'Add to cart' }); });",
  'a helper from another file only':
    "it('404', async () => { await expectProblem(await get('/x'), 404, 'NOT_FOUND'); });",
  'expectTypeOf(...).returns.toEqualTypeOf':
    "it('types', () => { expectTypeOf(parse).returns.toEqualTypeOf<Env>(); });",
  'assertType only': "it('types', () => { assertType<Env>(parse({})); });",
  'chai expect(x).to.equal(1)': "it('chai', () => { expect(x).to.equal(1); });",
  'RuleTester only': "ruleTester.run('module-boundaries', rule, { valid: [], invalid: [] });",
  'Testing Library query under toBeDefined':
    "it('shows kcal', () => { expect(screen.getByText('705 kcal')).toBeDefined(); });",
  'node:assert.ifError beside toBeDefined': 'expect(c).toBeDefined();\nassert.ifError(err);',
  'supertest status beside toBeDefined':
    "expect(app).toBeDefined();\nawait request(app).get('/healthz').expect(200);",
  'expectTypeOf beside toBeDefined':
    'expect(parse).toBeDefined();\nexpectTypeOf(parse).parameter(0).toEqualTypeOf<string>();',
  'multi-line chain': 'expect(\n  quote(bowl),\n)\n  .toEqual({ kcal: 705 });',
  'Playwright toHaveURL': "await expect(page).toHaveURL('/menu');",
};
const M1_V1 = {
  'only toBeDefined': "it('should be defined', () => { expect(service).toBeDefined(); });",
  'toBeTruthy on the subject':
    "it('should be defined', () => { expect(this.service.repo).toBeTruthy(); });",
  'expect with no matcher': "it('x', () => { expect(service); });",
  'expect kept in a variable': 'const r = expect(service);\nr.toBeDefined();',
  'not.toBeUndefined and not.toBeNull':
    "it('x', () => { expect(a).not.toBeUndefined(); expect(b).not.toBeNull(); });",
  'not.toBeFalsy on the subject': 'expect(service).not.toBeFalsy();',
  'resolves.toBeDefined': 'await expect(service.load()).resolves.toBeDefined();',
  'chai to.exist': "it('x', () => { expect(service).to.exist; });",
  'chai to.be.ok on the subject': 'expect(service).to.be.ok;',
  'stronger matchers only in comments':
    '// expect(service).toEqual(1);\n/* expect(service).toBe(2); */\nexpect(service).toBeDefined();',
  'assert.ok beside toBeDefined': 'expect(service).toBeDefined();\nassert.ok(service);',
};
test('M1: a v1-style file whose only check is toBeDefined is refused, and says why', () => {
  const r = checkText(V1_SPEC);
  assert.equal(r.ok, false);
  assert.match(r.reason, /only "exists" checks: 1x expect\(\.\.\.\)\.toBeDefined\(\)/);
});
test('M1: an honest file with toEqual passes', () => {
  assert.deepEqual(checkText(HONEST), { ok: true, strong: 1 });
});
test('M1: a file is refused only when it calls expect and every expect is an "exists" check', () => {
  for (const [name, body] of Object.entries(M1_V1)) assert.equal(checkText(body).ok, false, name);
  for (const body of ["it('should be defined', () => {});", 'assert(service);'])
    assert.equal(checkText(body).ok, true, body);
});
test('M1: honest files pass, the review of #37 included', () => {
  for (const [name, body] of Object.entries(M1_HONEST))
    assert.equal(checkText(body).ok, true, `${name}: ${checkText(body).reason}`);
  for (const body of [
    'expect(isValid(x)).toBeTruthy();',
    'expect(a === b).toBeTruthy();',
    'expect(x).toBeUndefined();',
    "await expect(load()).rejects.toThrow('boom');",
    'expect(spy).toHaveBeenCalledWith(1);',
    'expect(html).toMatchSnapshot();',
    'expect.soft(res.status).toBe(200);',
    "expect(fn(')')).toBe(1);",
  ])
    assert.equal(checkText(body).ok, true, body);
  assert.deepEqual(assertions('expect(service).toBeDefined(); expect(x).toBe(1);').weak, [
    'expect(...).toBeDefined()',
  ]);
});
test('M1: every test file in this repository passes', () => {
  const results = checkRepo(root);
  assert.ok(results.length >= 30, `only ${results.length} test files found`);
  assert.deepEqual(
    results.filter((r) => !r.ok).map((r) => `${r.file}: ${r.reason}`),
    [],
  );
});
test('M1: the script scans apps/, packages/ and e2e/, exits 1 and names the file', () => {
  const dir = mkdtempSync(join(tmpdir(), 'guards-m1-'));
  try {
    const put = (p, t) => {
      mkdirSync(dirname(join(dir, p)), { recursive: true });
      writeFileSync(join(dir, p), t);
    };
    const run = () =>
      spawnSync(process.execPath, [join(here, 'no-exists-only-tests.mjs'), '--root', dir], {
        encoding: 'utf8',
      });
    let r = run();
    assert.equal(r.status, 1, 'no test file found is a failure');
    assert.match(r.stdout, /^\[v1:M1\] FAIL no test file under apps\/, packages\/, e2e\//m);
    put('apps/api/src/a.test.ts', HONEST);
    put('apps/api/node_modules/x/y.test.ts', V1_SPEC);
    put('scripts/z.test.mjs', V1_SPEC);
    r = run();
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /1 checked, 0 refused/);
    for (const [file, text] of [
      ['packages/domain/src/b.spec.tsx', V1_SPEC],
      ['e2e/app.spec.ts', E2E_SPEC],
    ]) {
      put(file, text);
      r = run();
      rmSync(join(dir, file));
      assert.equal(r.status, 1, r.stdout + r.stderr);
      const esc = file.replace(/[./]/g, (c) => `\\${c}`);
      assert.match(r.stdout, new RegExp(`^\\[v1:M1\\] FAIL ${esc}: only "exists" checks`, 'm'));
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// --- the shell of release.yml and uptime.yml -----------------------------------------------
function runWorkflowStep(file, step, env, standIns) {
  const lines = readFileSync(join(root, '.github/workflows', file), 'utf8').split('\n');
  const start = lines.indexOf('        run: |', lines.indexOf(`      - name: ${step}`)) + 1;
  assert.ok(lines.includes(`      - name: ${step}`) && start, `${file} has no step "${step}"`);
  const length = lines.slice(start).findIndex((line) => line && !line.startsWith(' '.repeat(10)));
  const body = lines.slice(start, length < 0 ? undefined : start + length);
  const dir = mkdtempSync(join(tmpdir(), 'workflow-step-'));
  try {
    for (const [name, text] of Object.entries(standIns))
      writeFileSync(join(dir, name), text, { mode: 0o755 });
    const script = body.map((line) => line.slice(10)).join('\n');
    return spawnSync('bash', ['--noprofile', '--norc', '-eo', 'pipefail', '-c', script], {
      encoding: 'utf8',
      env: { PATH: `${dir}:${process.env.PATH}`, ...env },
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

for (const [passes, tags] of [
  [true, ['v1.2.3', 'v0.0.1', 'v10.20.30', 'v0.0.0', 'v1.0.10']],
  [false, ['v01.2.3', 'v1.02.3', 'v1.2.03', 'v00.1.2', 'v1.00.2', 'v1.2.00']],
  [false, ['', 'vnext', 'v1', 'v1.2', 'v1.2.3.4', 'v1.2.3-rc.1', 'v1.2.3+1', 'v1.x.3', 'v1..3']],
  [false, ['1.2.3', 'V1.2.3', 'version1.2.3', 'v-1.2.3', ' v1.2.3', 'v1.2.3 ', 'v1.2.3\nv1.2.3']],
])
  for (const tag of tags)
    test(`#88 N14: release.yml ${passes ? 'passes' : 'refuses'} the tag ${JSON.stringify(tag)}`, () => {
      const run = runWorkflowStep(
        'release.yml',
        'The tag is v<number>.<number>.<number> on main',
        { GITHUB_REF_NAME: tag, GITHUB_SHA: 'head' },
        { git: '#!/bin/sh\nexit 0\n' },
      );
      assert.equal(run.status, passes ? 0 : 1, run.stdout + run.stderr);
      assert.equal(run.stdout.includes('::error::the tag is not v<number>'), !passes, run.stdout);
    });

const GH_STANDIN = `#!/usr/bin/env node
const { spawnSync } = require('node:child_process');
const args = process.argv.slice(2);
const flag = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const show = (rows) => {
  const fields = flag('--json').split(',');
  const input = JSON.stringify(rows.map((r) => Object.fromEntries(fields.map((f) => [f, r[f]]))));
  const run = spawnSync('jq', ['-r', flag('--jq')], { input, encoding: 'utf8' });
  process.stderr.write(run.stderr);
  process.stdout.write(run.stdout);
  process.exitCode = run.status;
};
const command = args.slice(0, 2).join(' ');
const byApp = args.includes('--app') || flag('--author')?.startsWith('app/');
if (command === 'run list') show([{ conclusion: 'failure' }]);
else if (command === 'issue list')
  show(
    JSON.parse(process.env.ISSUES)
      .filter((issue) => !byApp && issue.state === (flag('--state') ?? 'open'))
      .sort((a, b) => b.number - a.number)
      .slice(0, Number(flag('--limit') ?? 30)),
  );
else if (command === 'issue create') console.log('CREATED ' + flag('--title'));
else process.exitCode = 1;
`;
const ALERT = 'Uptime: the demo failed two checks in a row';
const by = (login, number, { is_bot = false, state = 'open', title = ALERT } = {}) => ({
  number,
  title,
  state,
  author: { is_bot, login },
});
const own = (more) => by('app/github-actions', 5, { is_bot: true, ...more });
for (const [name, issues, taken] of [
  ['no issue', [], null],
  ["only a stranger's issue", [by('stranger', 7)], null],
  ['only one of a person called github-actions', [by('github-actions', 7)], null],
  ['only one of another app', [by('app/other', 7, { is_bot: true })], null],
  ...['app/github-actions', 'github-actions[bot]', 'github-actions'].map((login) => [
    `only its own, by ${login}`,
    [by(login, 5, { is_bot: true })],
    5,
  ]),
  ["its own and a stranger's older one", [by('stranger', 3), own()], 5],
  ["its own and a stranger's newer one", [own(), by('stranger', 7)], 5],
  ['its own, closed', [own({ state: 'closed' })], null],
  ['its own under another title', [own({ title: 'Other' })], null],
])
  test(`#91 N7: uptime.yml, second failure, ${name}: ${taken ? `takes #${taken}` : 'opens one'}`, () => {
    const run = runWorkflowStep(
      'uptime.yml',
      'Request /readyz and the web root; open an issue after two failures in a row',
      { ISSUE_TITLE: ALERT, ISSUES: JSON.stringify(issues) },
      { gh: GH_STANDIN, curl: '#!/bin/sh\nprintf 503\n' },
    );
    assert.equal(run.status, 1, run.stderr);
    assert.equal(run.stdout.includes(`CREATED ${ALERT}\n`), !taken, run.stdout + run.stderr);
    if (taken) assert.ok(run.stdout.includes(`; issue #${taken} is still open`), run.stdout);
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
