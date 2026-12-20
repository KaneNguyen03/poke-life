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
//         named exactly in backticks under `## Scope`, none of them a harness file but the
//         planted case it adds for the bug it fixes.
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
import { dirname, join } from 'node:path';
import { HARNESS } from './harness-change.mjs';
import { changedFiles, isMain, matchesAny, prContext, repo, root } from './lib.mjs';

export const FIX_MAX_FILES = 10;
const DEPS_TITLE = /^(chore|fix|build)\(deps\)!?: /;
export const DEPS_PATHS = [
  'package.json',
  'apps/*/package.json',
  'packages/*/package.json',
  'package-lock.json',
];
const TEST = /\.(int\.)?test(\.tsx?|\.mjs)$/;
export const PLANTED_APPLICATION = ['evals/planted/cases/*/defect.patch'];
const reanchored = (f) => matchesAny(f, PLANTED_APPLICATION);
export const NEW_PLANTED_CASE = ['evals/planted/cases/*/case.json', ...PLANTED_APPLICATION];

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

export const REGISTRY = 'https://registry.npmjs.org/';
const LOCK_FORMAT = 'lockfileVersion 3 with a "packages" object (npm 9 and later)';
const SHA512 = /^sha512-[A-Za-z0-9+/]{86}==$/;
const NAME = /^(?:@[a-zA-Z0-9-~][a-zA-Z0-9-._~]*\/)?[a-zA-Z0-9-~][a-zA-Z0-9-._~]*$/;
const SEMVER =
  /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;
function identityProblems(path, entry, installed, key) {
  const out = [];
  if (installed && entry.name !== undefined && entry.name !== key)
    out.push(
      `${path}: an alias of ${entry.name}; aliases are refused on every route (an honest one needs a harness pull request)`,
    );
  if (installed && !NAME.test(key)) out.push(`${path}: ${key} is not an npm package name`);
  if (entry.version !== undefined && !SEMVER.test(String(entry.version)))
    out.push(`${path}: version ${entry.version} is not a semver version`);
  else if (entry.version === undefined && installed && !entry.link) out.push(`${path}: no version`);
  return out;
}

function sourceProblems(path, entry, installed, key) {
  const resolved = entry.resolved;
  if (entry.link) {
    const local =
      typeof resolved === 'string' &&
      !/^(\/|[a-z][\w+.-]*:)/i.test(resolved) &&
      !resolved.split('/').includes('..');
    return local ? [] : [`${path}: a link to ${resolved}, not a folder of this repository`];
  }
  if (!installed) {
    const local =
      resolved === undefined && !path.startsWith('/') && !path.split('/').includes('..');
    return local
      ? []
      : [
          `${path}: a package outside node_modules that is fetched from ${resolved ?? 'outside the repository'}`,
        ];
  }
  if (entry.inBundle && resolved === undefined) return [];
  const want = `${REGISTRY}${key}/-/${key.split('/').pop()}-${entry.version}.tgz`;
  if (resolved !== want) return [`${path}: resolved from ${resolved ?? 'nowhere'}, not ${want}`];
  if (!SHA512.test(entry.integrity ?? ''))
    return [`${path}: integrity ${entry.integrity ? 'is not a sha512 hash' : 'missing'}`];
  return [];
}

export function lockfileProblems(lock) {
  if (lock?.unreadable) return [`package-lock.json cannot be read: ${lock.unreadable}`];
  if (lock?.lockfileVersion !== 3 || !lock.packages || typeof lock.packages !== 'object')
    return [`package-lock.json is not ${LOCK_FORMAT}; regenerate it with this repository's npm`];
  const out = [];
  for (const [path, entry] of Object.entries(lock.packages)) {
    if (path === '') continue;
    const installed = path.startsWith('node_modules/') || path.includes('/node_modules/');
    const key = installed
      ? path.slice(path.lastIndexOf('node_modules/') + 'node_modules/'.length)
      : '';
    const identity = identityProblems(path, entry, installed, key);
    out.push(...(identity.length ? identity : sourceProblems(path, entry, installed, key)));
  }
  return out;
}

const V = '[vV]?[0-9xX*]+(?:\\.[0-9xX*]+){0,2}(?:-[0-9A-Za-z.-]+)?(?:\\+[0-9A-Za-z.-]+)?';
const C = `(?:(?:[~^]|[<>]=?|=)\\s*)?${V}`;
const SET = `${C}(?:\\s+(?:-\\s+)?${C})*`;
export const RANGE = new RegExp(`^\\s*${SET}(?:\\s*\\|\\|\\s*${SET})*\\s*$`);
const NPM = /^npm@\d+\.\d+\.\d+(?:\+sha(?:256|512)\.[0-9a-f]+)?$/;

export function versionProblems(entries, harness = false) {
  const where = harness
    ? 'add it in an open plan PR that names this package.json under ## Scope, or in a PR that an `exempt` entry names, merged first'
    : 'add it in the plan PR that needs it, or in a fix(<scope>) PR that names the package.json under ## Scope';
  const out = [];
  for (const e of entries) {
    if (e.field === 'packageManager') {
      if (e.after !== undefined && !NPM.test(String(e.after)))
        out.push(`packageManager: ${e.after} is not an npm version (npm@x.y.z)`);
      continue;
    }
    if (e.after === undefined) continue;
    if (e.before === undefined)
      out.push(
        `${e.field}.${e.name}: a new dependency (a dependency update changes versions only; ${where})`,
      );
    else if (typeof e.after !== 'string' || !RANGE.test(e.after))
      out.push(
        `${e.field}.${e.name}: "${typeof e.after === 'string' ? e.after : JSON.stringify(e.after)}" is not a registry version range`,
      );
  }
  return out;
}

export function checkScope({
  title,
  body,
  files,
  number,
  scope = loadScope(),
  mergedTitles = new Set(),
  packageFields = () => [],
  packageEntries = () => [],
  lockfile = null,
  added = [],
}) {
  if (number && scope.exempt[number])
    return {
      ok: true,
      route: 'exempt',
      lines: [`PR #${number} is exempt: ${scope.exempt[number]}`],
    };
  const product = files.filter(
    (f) =>
      matchesAny(f, scope.productPaths) && (!matchesAny(f, HARNESS) || matchesAny(f, DEPS_PATHS)),
  );
  const npmrc = files.filter((f) => /(^|\/)\.npmrc$/.test(f));
  if (npmrc.length)
    return {
      ok: false,
      route: 'npmrc',
      unexplained: npmrc,
      lines: [
        ...npmrc.map(
          (f) =>
            `  NPMRC: ${f} (no route accepts a change to an .npmrc: it can move npm to another registry)`,
        ),
      ],
    };
  const lockBad = files.includes('package-lock.json') && lockfile ? lockfileProblems(lockfile) : [];
  if (lockBad.length)
    return {
      ok: false,
      route: 'lockfile',
      unexplained: lockBad,
      lines: [
        'package-lock.json installs packages from outside the npm registry, or without an integrity hash:',
        ...lockBad.map((l) => `  ${l}`),
      ],
    };
  const names = named(scopeSection(body));
  const { id, merged } = findSection(scope, title, mergedTitles);

  if (id) {
    const globs = expand(scope.sections[id].paths, scope.aliases);
    const changesPackage = files.some((f) => /(^|\/)package\.json$/.test(f) && inSection(f, globs));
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
    const harnessPackages = files
      .filter(
        (f) => f.endsWith('package.json') && matchesAny(f, DEPS_PATHS) && matchesAny(f, HARNESS),
      )
      .map((f) => f.slice(0, -'package.json'.length));
    const beside = files.filter(
      (f) =>
        !matchesAny(f, DEPS_PATHS) &&
        matchesAny(f, HARNESS) &&
        harnessPackages.some((dir) => f.startsWith(dir)),
    );
    const bad = files.filter((f) => !matchesAny(f, DEPS_PATHS) && !beside.includes(f));
    // A package.json may change only in its dependency fields: a `scripts` change here could turn
    // a CI job into a no-op (`"test": "true"`) behind a routine-looking update.
    const fields = files
      .filter((f) => f.endsWith('package.json') && matchesAny(f, DEPS_PATHS))
      .flatMap((f) =>
        packageFields(f)
          .filter((k) => !DEPS_FIELDS.includes(k))
          .map((k) => `${f}: ${k}`),
      );
    const versions = files
      .filter((f) => f.endsWith('package.json') && matchesAny(f, DEPS_PATHS))
      .flatMap((f) =>
        versionProblems(packageEntries(f), matchesAny(f, HARNESS)).map((p) => `${f}: ${p}`),
      );
    const lines = [
      `Route: dependency update. ${files.length} changed.`,
      ...beside.map((f) => `  harness file beside its package.json (allowed, labelled): ${f}`),
      ...bad.map((f) => `  NOT A PACKAGE FILE: ${f}`),
      ...fields.map((f) => `  NOT A DEPENDENCY FIELD: ${f}`),
      ...versions.map((v) => `  NOT A REGISTRY VERSION UPDATE: ${v}`),
    ];
    if (bad.length || fields.length || versions.length)
      lines.push(
        `A dependency update changes only ${DEPS_FIELDS.join(', ')} in package.json files, and package-lock.json.`,
      );
    return {
      ok: !bad.length && !fields.length && !versions.length,
      route: 'deps',
      unexplained: [...bad, ...fields, ...versions],
      lines,
    };
  }
  if (/^fix(\([a-z0-9-]+\))?!?: /.test(title)) {
    const moved = (f) => reanchored(f) && !added.includes(f);
    const newCase = (f) =>
      matchesAny(f, NEW_PLANTED_CASE) &&
      [`${dirname(f)}/case.json`, `${dirname(f)}/defect.patch`].every(
        (p) => added.includes(p) && names.includes(p),
      );
    const counted = files.filter((f) => f !== 'package-lock.json' && !moved(f));
    const harness = counted.filter((f) => matchesAny(f, HARNESS) && !newCase(f));
    const unnamed = counted.filter((f) => !names.includes(f));
    const lines = [
      `Route: fix between plan PRs. ${files.length} changed.`,
      ...files.filter(moved).map((f) => `  re-anchored planted case (allowed): ${f}`),
      ...counted.filter(newCase).map((f) => `  new planted case (added and named): ${f}`),
    ];
    if (counted.length > FIX_MAX_FILES)
      lines.push(`  ${counted.length} files, more than ${FIX_MAX_FILES}: not a small fix.`);
    for (const f of harness)
      lines.push(`  HARNESS FILE: ${f} (harness changes go in their own PR)`);
    for (const f of unnamed) lines.push(`  NOT NAMED in ## Scope: ${f}`);
    const ok = counted.length <= FIX_MAX_FILES && !harness.length && !unnamed.length;
    if (!ok)
      lines.push(
        'A fix names every file it changes, exactly, under `## Scope`, and touches no harness file but the planted case it adds (case.json and defect.patch of a new folder under evals/planted/cases/).',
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

function packageAtBaseAndHead(base, head, file, cwd) {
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
  return [read(mergeBase), read(head)];
}

export function changedPackageFields(base, head, file, cwd = repo) {
  const [a, b] = packageAtBaseAndHead(base, head, file, cwd);
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(
    (k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]),
  );
}

export function changedPackageEntries(base, head, file, cwd = repo) {
  const [a, b] = packageAtBaseAndHead(base, head, file, cwd);
  const out = [];
  for (const field of [
    'dependencies',
    'devDependencies',
    'peerDependencies',
    'optionalDependencies',
    'overrides',
  ]) {
    const x = a[field] ?? {};
    const y = b[field] ?? {};
    for (const name of new Set([...Object.keys(x), ...Object.keys(y)]))
      if (JSON.stringify(x[name]) !== JSON.stringify(y[name]))
        out.push({ field, name, before: x[name], after: y[name] });
  }
  if (a.packageManager !== b.packageManager)
    out.push({
      field: 'packageManager',
      name: '',
      before: a.packageManager,
      after: b.packageManager,
    });
  return out;
}

export function addedFiles(base, head, cwd = repo) {
  return execFileSync(
    'git',
    [
      '-c',
      'core.quotePath=false',
      'diff',
      '--name-only',
      '--no-renames',
      '--diff-filter=A',
      '-z',
      `${base}...${head}`,
    ],
    { cwd, encoding: 'utf8' },
  )
    .split('\0')
    .filter(Boolean);
}

export function lockfileAt(head, cwd = repo) {
  let text;
  try {
    text = execFileSync('git', ['show', `${head}:package-lock.json`], {
      cwd,
      encoding: 'utf8',
      maxBuffer: 256 << 20,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    return { unreadable: `it is not in ${head} (deleted)` };
  }
  try {
    const lock = JSON.parse(text);
    return lock && typeof lock === 'object'
      ? lock
      : { unreadable: `it holds ${JSON.stringify(lock)}, not an object` };
  } catch (e) {
    return { unreadable: `it is not JSON (${e.message.split('\n')[0]})` };
  }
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
    packageEntries: (file) => changedPackageEntries(ctx.base, ctx.head, file),
    lockfile: lockfileAt(ctx.head),
    added: addedFiles(ctx.base, ctx.head),
  });
  console[result.ok ? 'log' : 'error'](result.lines.join('\n'));
  process.exit(result.ok ? 0 : 1);
}
