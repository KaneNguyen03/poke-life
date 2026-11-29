#!/usr/bin/env node
// Lists the files of a PR that change the harness: agent settings and guard, skills, CI
// workflows, guard scripts, golden datasets, the plan-scope map and the secret-scan config.
// CI labels such a PR `harness` and writes the list to the job summary, so the reviewer sees
// that the checks judging the PR are themselves changed, and re-runs the changed check.
//   node scripts/guards/harness-change.mjs [--base origin/main]      prints the list, exit 0
// Prevents: a PR that weakens a check (a test's limits read from the code under test, as #13's
// first head did) passing review because nobody noticed the check itself changed.
import { changedFiles, matchesAny, prContext } from './lib.mjs';

export const HARNESS = [
  '.claude/**',
  '.github/**',
  'scripts/guards/**',
  'scripts/qa/**',
  'evals/**',
  '.gitleaks.toml',
  'docs/process/plan-scope.json',
  'docs/process/guardrails.md',
  'docs/quality/v1-defects.json',
  'AGENTS.md',
  'CLAUDE.md',
];

export const harnessFiles = (files) => files.filter((f) => matchesAny(f, HARNESS));

if (import.meta.url === `file://${process.argv[1]}`) {
  const ctx = prContext();
  const found = harnessFiles(changedFiles(ctx.base, ctx.head));
  if (!found.length) {
    console.log('No harness files changed.');
  } else {
    console.log(
      `This PR changes the harness (${found.length} files). The reviewer re-runs each changed check:`,
    );
    for (const f of found) console.log(`- \`${f}\``);
  }
}
