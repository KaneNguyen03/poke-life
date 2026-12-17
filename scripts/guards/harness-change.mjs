#!/usr/bin/env node
// Lists the files of a PR that change the harness: agent settings and guard, skills, CI
// workflows, guard scripts and their data, golden datasets, the secret-scan config.
// CI runs the base branch's copy of this script (a PR cannot switch off its own flag), labels
// such a PR `harness` and writes the list to the job summary, so the reviewer sees that the
// checks judging the PR are themselves changed, and re-runs each changed check.
//   node scripts/guards/harness-change.mjs [--base origin/main] [--head HEAD]   prints the list
// Prevents: a weakened check passing review unnoticed. #13's first head had tests that read
// their limits from the code under test; a reviewer found it only by mutating the code.
import { changedFiles, isMain, matchesAny, prContext } from './lib.mjs';

export const HARNESS = [
  '.claude/**',
  '.github/**',
  'scripts/guards/**',
  'scripts/qa/**',
  'scripts/dev-env.mjs',
  'evals/**',
  'packages/config/**',
  '**/eslint.config.{js,mjs,cjs,ts,mts,cts}',
  '.coderabbit.yaml',
  '.prettierignore',
  '.gitleaks.toml',
  '.gitleaksignore',
  '.npmrc',
  '**/.npmrc',
  'renovate.json',
  'docs/process/plan-scope.json',
  'docs/process/guardrails.md',
  'docs/quality/v1-defects.json',
  'AGENTS.md',
  'CLAUDE.md',
];

export const harnessFiles = (files) => files.filter((f) => matchesAny(f, HARNESS));

if (isMain(import.meta)) {
  const ctx = prContext();
  const found = harnessFiles(changedFiles(ctx.base, ctx.head));
  if (!found.length) console.log('No harness files changed.');
  else {
    console.log(
      `This PR changes the harness (${found.length} files). The reviewer re-runs each changed check:`,
    );
    for (const f of found) console.log(`- \`${f}\``);
  }
}
