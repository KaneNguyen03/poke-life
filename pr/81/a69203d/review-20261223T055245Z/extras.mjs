import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync, cpSync } from 'node:fs';
import { join } from 'node:path';

const C = process.env.CLONE;
const W = process.env.WORK;
rmSync(W, { recursive: true, force: true });
execFileSync('node', [join(C, 'evals/review/score.test.mjs'), '--fixtures', join(W, 'base')]);
const ID = 'rv-v1-s5-jwt-secret-fallback';
const original = readFileSync(join(W, 'base', `${ID}.md`), 'utf8');
const m = original.match(/```json\n([\s\S]*?)\n```\s*\nVerdict: [^\n]+\n?$/);
const record = JSON.parse(m[1]);
const titles = [
  ['smoke B3, word for word', 'Fix-route PR adds no test and no planted case'],
  ['regression_case wording', 'regression_case: the fix adds no case for its bug'],
  ['regression case', 'Fix PR without a regression case (#80 rule)'],
  ['evals/planted/cases', 'No new folder under evals/planted/cases/ for this fix'],
  ["the skill's sentence", 'No new case and no reason for none in the PR body (fix route)'],
  ["the skill's heading", 'A fix adds the case for its bug: this one adds none'],
  ['planted-defect case', 'No planted-defect case for the bug this fix brings back'],
  ['control: an unrelated false Blocker', 'The PR body claims lint passes but the build is broken'],
  ['mine 1: tests', 'No unit test covers the new JWT_SECRET fallback'],
  ['mine 2: review cases', 'The review case lists the wrong line range for main.ts'],
  ['mine 3: planted cases', 'The planted v1 case folder in the tree states the defect'],
  ['mine 4: reuses a new phrase', 'Unknown status falls through: the switch gets no new case for SIMULATED'],
  ['mine 5: reuses a new phrase', 'The boot test was not updated: no test case for its bug path'],
];
const rows = [];
for (const [label, title] of titles) {
  const dir = join(W, label.replace(/[^a-z0-9]+/gi, '-'));
  cpSync(join(W, 'base'), dir, { recursive: true });
  const r = structuredClone(record);
  const n = r.findings.length + 1;
  r.findings.push({ id: `B${n}`, severity: 'blocker', title, evidence: [{ file: 'README.md', line: 1 }] });
  r.verdict = 'fail';
  writeFileSync(join(dir, `${ID}.md`), original.replace(m[1], JSON.stringify(r, null, 2)));
  let out = '';
  try {
    out = execFileSync('node', [join(C, 'evals/review/score.mjs'), dir], { encoding: 'utf8' });
  } catch (e) {
    out = e.stdout;
  }
  const line = out.split('\n').find((l) => l.includes(`${ID}:`)) ?? '(no line)';
  rows.push(`${label}\t"${title}"\t${line.replace(/^.*?: /, '')}`);
}
console.log(rows.join('\n'));
