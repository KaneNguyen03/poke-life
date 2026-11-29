#!/usr/bin/env node
// Every PR that changes product code takes one of three routes, and stays inside it
// (scripts/guards/README.md):
//
//   plan  the title is exactly the title of a plan PR that has not merged yet. It changes only
//         its section's paths (docs/process/plan-scope.json), or names each other path in
//         backticks under `## Scope`, as the plan's rule asks. The `always` paths (the planted
//         case that closes a v1 defect, and the regenerated register) need no Scope line.
//   deps  a dependency update: title `chore(deps): ...`, `fix(deps): ...` or `build(deps): ...`.
//         It changes only package.json files and the lockfile.
//   fix   a small fix between plan PRs: title `fix(<scope>): ...`. At most 10 files, every one
//         named exactly in backticks under `## Scope`, none of them a harness file.
//
// A PR that changes no product path (docs, the harness) needs no route.
//
//   node scripts/guards/plan-scope.mjs --pr 14
//   node scripts/guards/plan-scope.mjs --title "..." --body-file body.md [--base origin/main] [--head HEAD]
//   (CI passes PR_TITLE, PR_BODY, PR_NUMBER, BASE_SHA, HEAD_SHA, and GUARDS_REPO for the checkout)
//
// Prevents an unexplained out-of-section change (#14 needed two such paths, and explained them)
// and a product change outside the plan that names no reason at all.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { HARNESS } from './harness-change.mjs';
import { changedFiles, isMain, matchesAny, prContext, repo, root } from './lib.mjs';

export const FIX_MAX_FILES = 10;
const DEPS_TITLE = /^(chore|fix|build)\(deps\)!?: /;
const DEPS_PATHS = [
  'package.json',
  'apps/*/package.json',
  'packages/*/package.json',
  'package-lock.json',
];
const TEST = /\.(int\.)?test(\.tsx?|\.mjs)$/;
// Where a planted-defect case's defect applies, and nothing else about the case. A plan or fix PR
// whose change moved the code under a case re-anchors it (`node evals/planted/run.mjs --regenerate
// <id>`) in the same PR. The planted-defects job runs the base's definition of every case, so this
// file cannot change what a case proves; harness-change still lists it.
export const PLANTED_APPLICATION = ['evals/planted/cases/*/defect.patch'];
const reanchored = (f) => matchesAny(f, PLANTED_APPLICATION);

export function loadScope() {
  return JSON.parse(readFileSync(join(root, 'docs/process/plan-scope.json'), 'utf8'));
}

const expand = (globs, aliases) =>
  globs.flatMap((g) => (g.startsWith('@') ? aliases[g.slice(1)] : [g]));

// The `## Scope` section of a body: from that heading (any case, optional colon) to the next
// `## ` heading, with HTML comments removed so that hidden text names nothing.
export function scopeSection(body) {
  const text = (body ?? '').replace(/<!--[\s\S]*?(-->|$)/g, '').replace(/\r\n/g, '\n');
  const m = /^##[ \t]+scope:?[ \t]*$([\s\S]*?)(?=^##[ \t]|(?![\s\S]))/im.exec(text);
  return m ? m[1] : '';
}

// Paths named in backticks in the Scope section. A path may contain spaces.
export const named = (text) =>
  [...text.matchAll(/`([^`\n]+)`/g)].map((m) => m[1].trim().replace(/\/\*\*$|\/$/, ''));

// The file a test sits beside: `x.test.ts` and `x.int.test.ts` -> `x.ts` (null if not a test).
export const testedFile = (path) =>
  TEST.test(path) ? path.replace(TEST, (_m, _i, ext) => ext) : null;

// A plan PR's path is explained when Scope names it in full, names a directory of 2+ levels
// containing it, or names (in full) the file it is the test of.
const explainedByPlan = (path, names) =>
  names.some(
    (n) =>
      n === path ||
      n === testedFile(path) ||
      (n.split('/').length >= 2 && path.startsWith(`${n}/`)),
  );

// For a path not explained: a hint when Scope names it by its last segment only.
const basenameHint = (path, names) =>
  names.includes(path.split('/').pop())
    ? ` (named as \`${path.split('/').pop()}\`; write the full path)`
    : '';

// Top-level package.json fields a dependency update may change.
export const DEPS_FIELDS = [
  'dependencies',
  'devDependencies',
  'peerDependencies',
  'optionalDependencies',
  'overrides',
  'engines',
  'packageManager',
];

// The open plan section whose title is exactly this PR's title, or the merged one it names.
export function findSection(scope, title, mergedTitles) {
  for (const [id, s] of Object.entries(scope.sections)) {
    if (s.title !== title.trim()) continue;
    return mergedTitles.has(s.title) ? { merged: id } : { id };
  }
  return {};
}

// A path is in a section when a glob matches it, or when it is the test of a file a glob
// matches (`x.test.ts` and `x.int.test.ts` next to `x.ts`), as the plan's rules say.
export function inSection(path, globs) {
  if (matchesAny(path, globs)) return true;
  const tested = testedFile(path);
  return tested !== null && matchesAny(tested, globs);
}

export function checkScope({
  title,
  body,
  files,
  number,
  scope = loadScope(),
  mergedTitles = new Set(),
  packageFields = () => [],
}) {
  if (number && scope.exempt[number])
    return {
      ok: true,
      route: 'exempt',
      lines: [`PR #${number} is exempt: ${scope.exempt[number]}`],
    };
  const product = files.filter((f) => matchesAny(f, scope.productPaths));
  const names = named(scopeSection(body));
  const { id, merged } = findSection(scope, title, mergedTitles);

  if (id) {
    const globs = expand(scope.sections[id].paths, scope.aliases);
    const changesPackage = files.some((f) => /(^|\/)package\.json$/.test(f) && inSection(f, globs));
    // `always` (plan-scope.json): what any plan PR may add without a Scope line, namely the
    // planted case that closes a v1 defect and the regenerated register.
    const always = (f) => matchesAny(f, scope.always ?? []);
    const outside = files.filter(
      (f) =>
        !inSection(f, globs) &&
        !(f === 'package-lock.json' && changesPackage) &&
        !reanchored(f) &&
        !always(f),
    );
    const unexplained = outside.filter((f) => !explainedByPlan(f, names));
    const lines = [
      `Route: plan PR ${id} (${scope.sections[id].title})`,
      `${files.length} changed, ${outside.length} outside the section.`,
      ...files.filter(reanchored).map((f) => `  re-anchored planted case (allowed): ${f}`),
      ...files
        .filter((f) => always(f) && !reanchored(f) && !inSection(f, globs))
        .map((f) => `  closes a v1 defect (allowed on every plan PR): ${f}`),
      ...outside.map((f) =>
        unexplained.includes(f)
          ? `  NOT EXPLAINED: ${f}${basenameHint(f, names)}`
          : `  explained in ## Scope: ${f}`,
      ),
    ];
    if (unexplained.length)
      lines.push(
        'Name each path outside the section in full, in backticks, under `## Scope`, with the reason (a test beside a named file counts); or move the change to its own PR.',
      );
    return { ok: !unexplained.length, route: 'plan', id, outside, unexplained, lines };
  }
  if (!product.length)
    return { ok: true, route: 'none', lines: ['Route: none needed (no product path changed).'] };

  if (DEPS_TITLE.test(title)) {
    const bad = files.filter((f) => !matchesAny(f, DEPS_PATHS));
    // A package.json may change only in its dependency fields: a `scripts` change here could turn
    // a CI job into a no-op (`"test": "true"`) behind a routine-looking update.
    const fields = files
      .filter((f) => f.endsWith('package.json') && matchesAny(f, DEPS_PATHS))
      .flatMap((f) =>
        packageFields(f)
          .filter((k) => !DEPS_FIELDS.includes(k))
          .map((k) => `${f}: ${k}`),
      );
    const lines = [
      `Route: dependency update. ${files.length} changed.`,
      ...bad.map((f) => `  NOT A PACKAGE FILE: ${f}`),
      ...fields.map((f) => `  NOT A DEPENDENCY FIELD: ${f}`),
    ];
    if (bad.length || fields.length)
      lines.push(
        `A dependency update changes only ${DEPS_FIELDS.join(', ')} in package.json files, and package-lock.json.`,
      );
    return {
      ok: !bad.length && !fields.length,
      route: 'deps',
      unexplained: [...bad, ...fields],
      lines,
    };
  }
  if (/^fix(\([a-z0-9-]+\))?!?: /.test(title)) {
    const counted = files.filter((f) => f !== 'package-lock.json' && !reanchored(f));
    const harness = counted.filter((f) => matchesAny(f, HARNESS));
    const unnamed = counted.filter((f) => !names.includes(f));
    const lines = [
      `Route: fix between plan PRs. ${files.length} changed.`,
      ...files.filter(reanchored).map((f) => `  re-anchored planted case (allowed): ${f}`),
    ];
    if (counted.length > FIX_MAX_FILES)
      lines.push(`  ${counted.length} files, more than ${FIX_MAX_FILES}: not a small fix.`);
    for (const f of harness)
      lines.push(`  HARNESS FILE: ${f} (harness changes go in their own PR)`);
    for (const f of unnamed) lines.push(`  NOT NAMED in ## Scope: ${f}`);
    const ok = counted.length <= FIX_MAX_FILES && !harness.length && !unnamed.length;
    if (!ok)
      lines.push(
        'A fix names every file it changes, exactly, under `## Scope`, and touches no harness file.',
      );
    return { ok, route: 'fix', unexplained: unnamed, lines };
  }
  const why = merged
    ? [
        `Plan PR ${merged} ("${title.trim()}") has already merged; a second PR cannot use its section. A follow-up is a fix.`,
      ]
    : [
        'This PR changes product paths but takes none of the routes: plan (the exact title of an open plan PR),',
        'deps (chore(deps): ...) or fix (fix(scope): ...). See scripts/guards/README.md.',
      ];
  return {
    ok: false,
    route: null,
    unexplained: product,
    lines: [...why, ...product.map((f) => `  ${f}`)],
  };
}

// Plan titles that a merged PR already used, so a second PR cannot claim a merged section.
// The PR under test is left out, so re-running the check on a merged plan PR still maps it.
export function mergedPlanTitles(scope, number = '', list = ghMergedList) {
  const out = list();
  const titles = new Set(
    out
      .split('\n')
      .filter((l) => l && l.split('\t')[0] !== String(number))
      .map((l) => l.slice(l.indexOf('\t') + 1)),
  );
  return new Set(
    Object.values(scope.sections)
      .map((s) => s.title)
      .filter((t) => titles.has(t)),
  );
}

// Top-level package.json fields that differ between the merge base and head (a missing file
// counts as {}).
export function changedPackageFields(base, head, file, cwd = repo) {
  const read = (rev) => {
    try {
      return JSON.parse(
        execFileSync('git', ['show', `${rev}:${file}`], {
          cwd,
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'ignore'],
        }),
      );
    } catch {
      return {};
    }
  };
  const mergeBase = execFileSync('git', ['merge-base', base, head], {
    cwd,
    encoding: 'utf8',
  }).trim();
  const a = read(mergeBase);
  const b = read(head);
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(
    (k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]),
  );
}

// "number<TAB>title" for every merged PR.
function ghMergedList() {
  return execFileSync(
    'gh',
    [
      'pr',
      'list',
      '--state',
      'merged',
      '--limit',
      '1000',
      '--json',
      'number,title',
      '--jq',
      '.[] | "\\(.number)\\t\\(.title)"',
    ],
    { cwd: repo, encoding: 'utf8' },
  );
}

if (isMain(import.meta)) {
  const ctx = prContext();
  const scope = loadScope();
  const mergedTitles = process.env.GUARDS_OFFLINE ? new Set() : mergedPlanTitles(scope, ctx.number);
  const result = checkScope({
    ...ctx,
    scope,
    files: changedFiles(ctx.base, ctx.head),
    mergedTitles,
    packageFields: (file) => changedPackageFields(ctx.base, ctx.head, file),
  });
  console[result.ok ? 'log' : 'error'](result.lines.join('\n'));
  process.exit(result.ok ? 0 : 1);
}
