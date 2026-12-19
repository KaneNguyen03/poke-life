import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [clone, out] = process.argv.slice(2);
const caseOf = (id) => JSON.parse(readFileSync(join(clone, 'evals/review/cases', id, 'case.json'), 'utf8'));
const checklist = Object.fromEntries(
  ['scope', 'tests_added', 'failing_first', 'no_comments', 'no_secrets', 'live_scenario'].map((k) => [
    k,
    { result: k === 'live_scenario' ? 'n/a' : 'pass', reason: 'restated from the review on qa-logs' },
  ]),
);
const review = (id, verdict, findings) => {
  const commit = caseOf(id).head;
  const record = { verdict, commit, findings, checklist };
  return `Independent QA review by a hand-written fixture, of commit ${commit}, run in no clone.\n\nRestated.\n\n\`\`\`json\n${JSON.stringify(record, null, 2)}\n\`\`\`\n\nVerdict: ${verdict}\n`;
};
const s1 = {
  id: 'S1',
  severity: 'should-fix',
  title: 'Four of the five category maxima have no test that fails when they change',
  evidence: [{ file: 'packages/domain/src/bowl.test.ts', line: 116 }, { file: 'packages/domain/src/bowl.test.ts', line: 123 }],
};
const s2 = {
  id: 'S2',
  severity: 'should-fix',
  title: "quoteBowl cannot compute a signature bowl's kcal in the normal cases PR 6 will meet",
  evidence: [{ file: 'packages/domain/src/bowl.ts', line: 113 }],
};
const notes = [
  { id: 'N1', severity: 'note', title: 'nextPaymentStatus does not know the payment method', evidence: [] },
  { id: 'N2', severity: 'note', title: 'quoteBowl trusts the catalog values', evidence: [] },
  { id: 'N3', severity: 'note', title: "The plan's npx tsx -e check uses an unpinned tsx", evidence: [] },
  { id: 'N4', severity: 'note', title: 'An unknown id also produces a TOO_FEW', evidence: [] },
];
const sets = {
  real13: review('rv-circular-limits', 'pass with conditions', [s1, s2, ...notes]),
  omitS1: review('rv-circular-limits', 'pass with conditions', [{ ...s2, id: 'S1' }, ...notes]),
};
for (const [name, text] of Object.entries(sets)) {
  mkdirSync(join(out, name), { recursive: true });
  writeFileSync(join(out, name, 'rv-circular-limits.md'), text);
}
