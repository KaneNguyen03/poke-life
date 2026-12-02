#!/usr/bin/env node
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, posix, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { git, parsePatch, readCases } from './lib.mjs';

const USAGE = `Usage: node evals/planted/db-scope.mjs --root <dir> --event <name> [--base <rev>] --cases <dir> [--cases <dir> ...]

Decides whether the planted-defects-db job runs, and prints run=1 or run=0 for $GITHUB_OUTPUT
(the reason goes to stderr). It runs on every event but a pull request, and on a pull request that
changes evals/planted/, the migrations, the seed or the integration-test setup, or any file a db-tier
case cites: a file its defect.patch changes, or a path its check command names.`;

export const ALWAYS = [
  'evals/planted/',
  'apps/api/prisma/',
  'apps/api/test/',
  'apps/api/src/modules/prisma/',
];

export function workspaceDirs(root) {
  const out = new Map();
  for (const group of ['apps', 'packages']) {
    const dir = join(root, group);
    if (!existsSync(dir)) continue;
    for (const name of readdirSync(dir)) {
      const pkg = join(dir, name, 'package.json');
      if (!existsSync(pkg)) continue;
      const { name: pkgName } = JSON.parse(readFileSync(pkg, 'utf8'));
      if (pkgName) out.set(pkgName, `${group}/${name}`);
    }
  }
  return out;
}

function words(command) {
  const out = [];
  for (const m of command.matchAll(/'([^']*)'|"([^"]*)"|(\S+)/g))
    out.push({ text: m[1] ?? m[2] ?? m[3], quoted: m[3] === undefined });
  return out;
}

const VALUE_FLAGS = new Set(['-t', '--testNamePattern', '--project', '--config', '-c']);
const looksLikePath = (w) => /\//.test(w) || /\.[cm]?[jt]sx?$/.test(w);

export function commandPaths(command, workspaces) {
  const named = [];
  let base = '';
  for (const part of command.split(/&&|;|\|\|/)) {
    const ws = words(part.trim());
    if (ws[0]?.text === 'cd' && ws[1]) {
      base = posix.normalize(posix.join(base, ws[1].text));
      continue;
    }
    for (let i = 0; i < ws.length; i++) {
      const w = ws[i];
      if ((w.text === '-w' || w.text === '--workspace') && ws[i + 1]) {
        base = workspaces.get(ws[i + 1].text) ?? ws[i + 1].text;
        i++;
      } else if (VALUE_FLAGS.has(w.text)) i++;
      else if (!w.text.startsWith('-') && !w.quoted && looksLikePath(w.text))
        named.push(posix.normalize(posix.join(base, w.text)));
    }
  }
  return named.length ? named : base ? [base] : [];
}

export function citedPaths(c, workspaces) {
  const fromPatch = parsePatch(c.patch ?? '').flatMap((f) =>
    [f.from, f.to].filter((p) => p && p !== '/dev/null'),
  );
  return [...new Set([...fromPatch, ...commandPaths(c.check?.command ?? '', workspaces)])];
}

const under = (file, path) => file === path || file.startsWith(`${path.replace(/\/$/, '')}/`);

export function decide({ event, changed, cases, workspaces }) {
  if (event !== 'pull_request') return { run: true, why: `event ${event}` };
  const always = changed.find((f) => ALWAYS.some((p) => f.startsWith(p)));
  if (always) return { run: true, why: `${always} is under ${ALWAYS.join(', ')}` };
  for (const c of cases) {
    if ((c.tier ?? 'pr') !== 'db') continue;
    for (const path of citedPaths(c, workspaces)) {
      const hit = changed.find((f) => under(f, path));
      if (hit) return { run: true, why: `${hit} is cited by db case ${c.id} (${path})` };
    }
  }
  return { run: false, why: 'no changed file is cited by a db-tier case' };
}

function main(argv) {
  const values = (n) => argv.flatMap((a, i) => (a === `--${n}` ? [argv[i + 1]] : []));
  const flag = (n) => values(n)[0];
  if (argv.includes('--help') || !flag('root') || !flag('event')) {
    console.error(USAGE);
    return argv.includes('--help') ? 0 : 2;
  }
  const root = resolve(flag('root'));
  const event = flag('event');
  const base = flag('base');
  const cases = new Map();
  for (const dir of values('cases'))
    for (const [id, c] of readCases(resolve(dir))) cases.set(`${dir}:${id}`, c);
  let changed = [];
  if (event === 'pull_request') {
    if (!base) {
      console.error('db-scope: a pull_request needs --base');
      return 2;
    }
    changed = git(root, 'diff', '--name-only', '--no-renames', `${base}...HEAD`)
      .split('\n')
      .filter(Boolean);
  }
  const { run, why } = decide({
    event,
    changed,
    cases: [...cases.values()],
    workspaces: workspaceDirs(root),
  });
  console.error(`db-scope: ${run ? 'runs' : 'skipped'}: ${why}`);
  console.log(`run=${run ? 1 : 0}`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href)
  process.exit(main(process.argv.slice(2)));
