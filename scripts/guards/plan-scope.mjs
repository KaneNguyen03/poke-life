#!/usr/bin/env node
// Every PR that changes product code takes one of three routes, and stays inside it
// (scripts/guards/README.md):
//
//   plan  the title is exactly the title of a plan PR that has not merged yet. It changes only
//         its section's paths (docs/process/plan-scope.json), or names each other path in
//         backticks under `## Scope`, as the plan's rule asks.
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

// A plan PR's path is explained when Scope names it, or a directory of 2+ levels containing it.
const explainedByPlan = (path, names) =>
  names.some((n) => n === path || (n.split('/').length >= 2 && path.startsWith(`${n}/`)));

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
  return (
    TEST.test(path) &&
    matchesAny(
      path.replace(TEST, (_m, _i, ext) => ext),
      globs,
    )
  );
}

export function checkScope({
  title,
  body,
  files,
  number,
  scope = loadScope(),
  mergedTitles = new Set(),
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
    const outside = files.filter(
      (f) => !inSection(f, globs) && !(f === 'package-lock.json' && changesPackage),
    );
    const unexplained = outside.filter((f) => !explainedByPlan(f, names));
    const lines = [
      `Route: plan PR ${id} (${scope.sections[id].title})`,
      `${files.length} changed, ${outside.length} outside the section.`,
      ...outside.map(
        (f) => `  ${unexplained.includes(f) ? 'NOT EXPLAINED' : 'explained in ## Scope'}: ${f}`,
      ),
    ];
    if (unexplained.length)
      lines.push(
        'Each path outside the section must be named in backticks under `## Scope`, with the reason; or the change belongs in its own PR.',
      );
    return { ok: !unexplained.length, route: 'plan', id, outside, unexplained, lines };
  }
  if (!product.length)
    return { ok: true, route: 'none', lines: ['Route: none needed (no product path changed).'] };

  if (DEPS_TITLE.test(title)) {
    const bad = files.filter((f) => !matchesAny(f, DEPS_PATHS));
    const lines = [
      `Route: dependency update. ${files.length} changed.`,
      ...bad.map((f) => `  NOT A PACKAGE FILE: ${f}`),
    ];
    if (bad.length)
      lines.push('A dependency update changes only package.json files and package-lock.json.');
    return { ok: !bad.length, route: 'deps', unexplained: bad, lines };
  }
  if (/^fix(\([a-z0-9-]+\))?!?: /.test(title)) {
    const counted = files.filter((f) => f !== 'package-lock.json');
    const harness = files.filter((f) => matchesAny(f, HARNESS));
    const unnamed = counted.filter((f) => !names.includes(f));
    const lines = [`Route: fix between plan PRs. ${files.length} changed.`];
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
export function mergedPlanTitles(scope, number = '') {
  const out = execFileSync(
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

if (isMain(import.meta)) {
  const ctx = prContext();
  const scope = loadScope();
  const mergedTitles = process.env.GUARDS_OFFLINE ? new Set() : mergedPlanTitles(scope, ctx.number);
  const result = checkScope({
    ...ctx,
    scope,
    files: changedFiles(ctx.base, ctx.head),
    mergedTitles,
  });
  console[result.ok ? 'log' : 'error'](result.lines.join('\n'));
  process.exit(result.ok ? 0 : 1);
}
