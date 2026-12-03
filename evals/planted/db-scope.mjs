#!/usr/bin/env node
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { git, readCases } from './lib.mjs';

const USAGE = `Usage: node evals/planted/db-scope.mjs --root <dir> --event <name> [--base <rev>] --cases <dir> [--cases <dir> ...]

Decides whether the planted-defects-db job runs, and prints run=1 or run=0 for $GITHUB_OUTPUT
(the reason goes to stderr). It runs on every event but a pull request, and on every pull request
that changes a path outside the documentation (Markdown files and docs/) and evals/planted/, or a
db-tier case under evals/planted/cases/. Paths are listed without rename detection, so a file moved
or deleted counts at its old path too.`;

export const DOCUMENTATION = (path) => path.endsWith('.md') || path.startsWith('docs/');
export const DATASET = 'evals/planted/';

export function decide({ event, changed, cases }) {
  if (event !== 'pull_request') return { run: true, why: `event ${event}` };
  const dbCases = new Set(
    cases.filter((c) => (c.tier ?? 'pr') === 'db').map((c) => `${DATASET}cases/${c.id}/`),
  );
  for (const f of changed) {
    if ([...dbCases].some((d) => f.startsWith(d)))
      return { run: true, why: `${f} is part of a db-tier case` };
    if (DOCUMENTATION(f) || f.startsWith(DATASET)) continue;
    return { run: true, why: `${f} is outside the documentation and ${DATASET}` };
  }
  return { run: false, why: `only documentation and ${DATASET} outside the db-tier cases changed` };
}

export const changedPaths = (root, base) =>
  git(root, 'diff', '--name-only', '--no-renames', `${base}...HEAD`).split('\n').filter(Boolean);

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
  const cases = [];
  for (const dir of values('cases')) cases.push(...readCases(resolve(dir)).values());
  let changed = [];
  if (event === 'pull_request') {
    if (!base) {
      console.error('db-scope: a pull_request needs --base');
      return 2;
    }
    changed = changedPaths(root, base);
  }
  const { run, why } = decide({ event, changed, cases });
  console.error(`db-scope: ${run ? 'runs' : 'skipped'}: ${why}`);
  console.log(`run=${run ? 1 : 0}`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href)
  process.exit(main(process.argv.slice(2)));
