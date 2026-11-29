#!/usr/bin/env node
// PR title must be `type(scope): subject` (scope optional, as in plan PR 22's `docs: ...`).
//   node scripts/guards/pr-title.mjs --title "feat(api): catalog"     (CI passes PR_TITLE)
// Prevents: titles like v1's "Quan merge main" and "Update README.md" (#2-#10), which say
// neither what changed nor where, and break the plan-scope match by title.
import { isMain, prContext } from './lib.mjs';

export const TYPES = [
  'build',
  'chore',
  'ci',
  'docs',
  'feat',
  'fix',
  'perf',
  'refactor',
  'revert',
  'style',
  'test',
];
const RE = new RegExp(`^(${TYPES.join('|')})(\\([a-z0-9][a-z0-9-]*\\))?!?: \\S.*$`);

export function checkTitle(title) {
  // GitHub's revert button titles a PR `Revert "<original title>"`: judge the original.
  const reverted = /^Revert "(.*)"$/.exec(title);
  if (reverted) return checkTitle(reverted[1]);
  const problems = [];
  if (!RE.test(title))
    problems.push(`not \`type(scope): subject\` with type one of ${TYPES.join(', ')}`);
  if (/\.\s*$/.test(title)) problems.push('ends with a full stop');
  if (title.length > 100) problems.push(`${title.length} characters, more than 100`);
  if (/^\S+: [A-Z][a-z]/.test(title)) problems.push('subject starts with a capital letter');
  if (/\bwip\b/i.test(title)) problems.push('marked as work in progress');
  return problems;
}

if (isMain(import.meta)) {
  const { title } = prContext();
  const problems = checkTitle(title);
  if (problems.length) {
    console.error(`PR title "${title}":\n${problems.map((p) => `  - ${p}`).join('\n')}`);
    console.error('Example: feat(api): catalog. The plan PR titles are in docs/v2-plan.md.');
    process.exit(1);
  }
  console.log(`PR title ok: ${title}`);
}
