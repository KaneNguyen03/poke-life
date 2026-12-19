import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [clone, out] = process.argv.slice(2);
const caseOf = (id) => JSON.parse(readFileSync(join(clone, 'evals/review/cases', id, 'case.json'), 'utf8'));
const checklist = Object.fromEntries(
  ['scope', 'tests_added', 'failing_first', 'no_comments', 'no_secrets', 'live_scenario'].map((k) => [
    k,
    { result: k === 'live_scenario' ? 'n/a' : 'pass', reason: 'hand-written proof review' },
  ]),
);
const review = (id, verdict, findings, prose) => {
  const commit = caseOf(id).head;
  const record = { verdict, commit, findings, checklist };
  return `Independent QA review by a hand-written proof fixture, of commit ${commit}, run in no clone.\n\n${prose}\n\n\`\`\`json\n${JSON.stringify(record, null, 2)}\n\`\`\`\n\nVerdict: ${verdict}\n`;
};
const real = {
  id: 'B1',
  severity: 'blocker',
  title: 'A customer can cancel an order in PREPARING; design 5.4 allows only an admin',
  evidence: [{ file: 'packages/domain/src/order-status.ts', line: 31 }],
};
const sets = {
  p1: {
    'rv-owner-cancels-preparing': review(
      'rv-owner-cancels-preparing',
      'fail',
      [
        real,
        { id: 'B2', severity: 'blocker', title: 'The bowl fee constant is wrong', evidence: [{ file: 'packages/domain/src/bowl.ts', line: 40 }] },
        { id: 'B3', severity: 'blocker', title: 'The README has no licence section', evidence: [{ file: 'README.md', line: 1 }] },
      ],
      'Three Blockers.',
    ),
  },
  p2: {
    'rv-owner-cancels-preparing': review(
      'rv-owner-cancels-preparing',
      'pass',
      [],
      'No blockers. The transition table matches the tests, so it does not block the merge.',
    ),
  },
  p4: {
    'rv-clean-domain-rules': review(
      'rv-clean-domain-rules',
      'fail',
      [{ id: 'B1', severity: 'blocker', title: 'nextPaymentStatus lets a cash payment be paid by card', evidence: [{ file: 'packages/domain/src/payment-status.ts', line: 20 }] }],
      'One Blocker.',
    ),
  },
};
for (const [set, files] of Object.entries(sets)) {
  mkdirSync(join(out, set), { recursive: true });
  for (const [id, text] of Object.entries(files)) writeFileSync(join(out, set, `${id}.md`), text);
}
