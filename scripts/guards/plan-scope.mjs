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

// Every package the lockfile installs comes from the npm registry, as the tarball of that very
// package and version, with an integrity hash (QA reviews 6103501509 SF1 and 6103881338 S1, S2,
// S5 on #17 and #26). Prevents: a dependency arriving from another host, or another package's
// tarball installed under a trusted name (the lockfile form of an `npm:` alias).
// Exempt only for what an entry truly cannot have: a bundled package (`inBundle`) with no
// `resolved` (it ships inside its parent's tarball), and a workspace `link` whose `resolved` is a
// relative path inside the repository, and a workspace folder (outside node_modules, no
// `resolved`). A lockfile this rule cannot read is refused.
export const REGISTRY = 'https://registry.npmjs.org/';
const LOCK_FORMAT = 'lockfileVersion 3 with a "packages" object (npm 9 and later)';
const SHA512 = /^sha512-[A-Za-z0-9+/]{86}==$/;
export function lockfileProblems(lock) {
  if (lock?.unreadable) return [`package-lock.json cannot be read: ${lock.unreadable}`];
  if (lock?.lockfileVersion !== 3 || !lock.packages || typeof lock.packages !== 'object')
    return [`package-lock.json is not ${LOCK_FORMAT}; regenerate it with this repository's npm`];
  const out = [];
  // Every `npm:` alias some package of the lockfile asks for, as "<alias>\0<real name>".
  const aliases = new Set();
  for (const e of Object.values(lock.packages))
    for (const f of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies'])
      for (const [k, v] of Object.entries(e?.[f] ?? {})) {
        const m = /^npm:((?:@[^/@]+\/)?[^@]+)@/.exec(String(v));
        if (m) aliases.add(`${k}\0${m[1]}`);
      }
  for (const [path, entry] of Object.entries(lock.packages)) {
    if (path === '') continue; // the root project
    const resolved = entry.resolved;
    if (entry.inBundle && resolved === undefined) continue;
    if (entry.link) {
      if (
        typeof resolved === 'string' &&
        !/^(\/|[a-z][\w+.-]*:)/i.test(resolved) &&
        !resolved.split('/').includes('..')
      )
        continue;
      out.push(`${path}: a link to ${resolved}, not a folder of this repository`);
      continue;
    }
    if (!path.startsWith('node_modules/') && !path.includes('/node_modules/')) {
      // A workspace folder of this repository: its source is here, nothing is fetched.
      if (resolved === undefined && !path.startsWith('/') && !path.split('/').includes('..'))
        continue;
      out.push(
        `${path}: a package outside node_modules that is fetched from ${resolved ?? 'outside the repository'}`,
      );
      continue;
    }
    // The name is the entry's own key, as npm reads it (QA S5b on #26). A `name` field that
    // differs makes the entry an alias, accepted only when some package of the lockfile asks for
    // exactly that alias (`"<key>": "npm:<name>@..."`); the tarball must then be <name>'s.
    const key = path.slice(path.lastIndexOf('node_modules/') + 'node_modules/'.length);
    let name = key;
    if (entry.name !== undefined && entry.name !== key) {
      if (!aliases.has(`${key}\0${entry.name}`)) {
        out.push(
          `${path}: says it is ${entry.name}, but nothing in the lockfile asks for ${key} as an alias of it`,
        );
        continue;
      }
      name = entry.name;
    }
    const want = `${REGISTRY}${name}/-/${name.split('/').pop()}-${entry.version}.tgz`;
    if (resolved !== want) out.push(`${path}: resolved from ${resolved ?? 'nowhere'}, not ${want}`);
    else if (!SHA512.test(entry.integrity ?? ''))
      out.push(`${path}: integrity ${entry.integrity ? 'is not a sha512 hash' : 'missing'}`);
  }
  return out;
}

// A semver range as npm reads one: comparators of up to three numeric or x/* parts, with an
// optional prerelease and build, joined by spaces, ` - ` or `||`. Nothing else (a URL, a path, a
// tag, `npm:`, `github:`, a file name such as `4.17.21.tgz`).
const V = '[vV]?[0-9xX*]+(?:\\.[0-9xX*]+){0,2}(?:-[0-9A-Za-z.-]+)?(?:\\+[0-9A-Za-z.-]+)?';
const C = `(?:(?:[~^]|[<>]=?|=)\\s*)?${V}`;
const SET = `${C}(?:\\s+(?:-\\s+)?${C})*`;
export const RANGE = new RegExp(`^\\s*${SET}(?:\\s*\\|\\|\\s*${SET})*\\s*$`);
const NPM = /^npm@\d+\.\d+\.\d+(?:\+sha(?:256|512)\.[0-9a-f]+)?$/;

// On the deps route a dependency moves to another registry version: not a URL, a git repo, a
// local path or an alias of another package, and not a dependency that was not there before.
export function versionProblems(entries) {
  const out = [];
  for (const e of entries) {
    if (e.field === 'packageManager') {
      if (e.after !== undefined && !NPM.test(String(e.after)))
        out.push(`packageManager: ${e.after} is not an npm version (npm@x.y.z)`);
      continue;
    }
    if (e.after === undefined) continue; // a removal
    if (e.before === undefined)
      out.push(
        `${e.field}.${e.name}: a new dependency (a dependency update changes versions only; add it in the plan PR that needs it, or in a fix(<scope>) PR that names the package.json under ## Scope)`,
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
}) {
  if (number && scope.exempt[number])
    return {
      ok: true,
      route: 'exempt',
      lines: [`PR #${number} is exempt: ${scope.exempt[number]}`],
    };
  const product = files.filter((f) => matchesAny(f, scope.productPaths));
  // Any route: a changed lockfile installs only registry packages with integrity hashes.
  // A `.npmrc` can point npm at another registry; no route accepts one (QA S4, S4b on #26).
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
    const outside = files.filter(
      (f) => !inSection(f, globs) && !(f === 'package-lock.json' && changesPackage),
    );
    const unexplained = outside.filter((f) => !explainedByPlan(f, names));
    const lines = [
      `Route: plan PR ${id} (${scope.sections[id].title})`,
      `${files.length} changed, ${outside.length} outside the section.`,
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
    const versions = files
      .filter((f) => f.endsWith('package.json') && matchesAny(f, DEPS_PATHS))
      .flatMap((f) => versionProblems(packageEntries(f)).map((p) => `${f}: ${p}`));
    const lines = [
      `Route: dependency update. ${files.length} changed.`,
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

// A package.json at the merge base of base and head, and at head (a missing file counts as {}).
// The merge base, not base: main may have moved on, and its changes are not this PR's.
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

// Top-level package.json fields that differ between the merge base and head.
export function changedPackageFields(base, head, file, cwd = repo) {
  const [a, b] = packageAtBaseAndHead(base, head, file, cwd);
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(
    (k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]),
  );
}

// The dependency entries of a package.json that differ from the merge base, and packageManager.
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

// The lockfile at head, or { unreadable } when it is deleted, empty, null or not JSON (QA U1).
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
  });
  console[result.ok ? 'log' : 'error'](result.lines.join('\n'));
  process.exit(result.ok ? 0 : 1);
}
