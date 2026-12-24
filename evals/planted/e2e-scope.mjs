#!/usr/bin/env node
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { changedPaths, DATASET, DOCUMENTATION } from './db-scope.mjs';
import { readCases } from './lib.mjs';

const USAGE = `Usage: node evals/planted/e2e-scope.mjs --root <dir> --event <name> [--base <rev>] --cases <dir> [--cases <dir> ...]

Decides whether the planted-defects-e2e job builds and runs its cases, and prints run=1 or run=0
for $GITHUB_OUTPUT (the reason goes to stderr). It runs on every event but a pull request, and on
every pull request that changes an e2e-tier case or any path but those that npm ci, the build, the
database reset, Playwright and the base's runner never read (NOT_READ). Paths are listed without
rename detection, so a file moved or deleted counts at its old path too.`;

export const NOT_READ = [
  { why: 'documentation', is: DOCUMENTATION },
  {
    why: 'evals/ outside the e2e cases: the base commit’s runner and cases judge',
    is: (p) => p.startsWith('evals/'),
  },
  {
    why: 'agent and review settings',
    is: (p) => p.startsWith('.claude/') || p === '.coderabbit.yaml',
  },
  {
    why: 'guards, QA scripts and the dev-env test',
    is: (p) =>
      p.startsWith('scripts/guards/') ||
      p.startsWith('scripts/qa/') ||
      p === 'scripts/dev-env.test.mjs',
  },
  {
    why: 'another workflow',
    is: (p) => p.startsWith('.github/') && p !== '.github/workflows/planted-defects.yml',
  },
  {
    why: 'production infrastructure',
    is: (p) => p.startsWith('infra/') && p !== 'infra/compose.dev.yml',
  },
  {
    why: 'formatting, secret-scan, Renovate and deploy settings',
    is: (p) =>
      [
        '.editorconfig',
        '.prettierrc',
        '.prettierignore',
        '.gitleaks.toml',
        '.gitleaksignore',
        'renovate.json',
        'wrangler.jsonc',
      ].includes(p),
  },
];

export function decide({ event, changed, cases }) {
  if (event !== 'pull_request') return { run: true, why: `event ${event}` };
  const e2eCases = cases
    .filter((c) => (c.tier ?? 'pr') === 'e2e')
    .map((c) => `${DATASET}cases/${c.id}/`);
  for (const f of changed) {
    if (e2eCases.some((d) => f.startsWith(d)))
      return { run: true, why: `${f} is part of an e2e-tier case` };
    if (!NOT_READ.some(({ is }) => is(f)))
      return { run: true, why: `${f} is read by the build, the database or the e2e tests` };
  }
  return {
    run: false,
    why: `nothing an e2e case rests on changed (${changed.length} paths: ${[...new Set(changed.map((f) => NOT_READ.find(({ is }) => is(f)).why))].join('; ')})`,
  };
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
  const cases = values('cases').flatMap((dir) => [...readCases(resolve(dir)).values()]);
  let changed = [];
  if (event === 'pull_request') {
    if (!flag('base')) {
      console.error('e2e-scope: a pull_request needs --base');
      return 2;
    }
    changed = changedPaths(root, flag('base'));
  }
  const { run, why } = decide({ event, changed, cases });
  console.error(`e2e-scope: ${run ? 'runs' : 'skipped, no build'}: ${why}`);
  console.log(`run=${run ? 1 : 0}`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href)
  process.exit(main(process.argv.slice(2)));
