import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [clone, specFile, fixtures, outRoot] = process.argv.slice(2);
const specs = JSON.parse(readFileSync(specFile, 'utf8'));
const heads = Object.fromEntries(
  ['rv-circular-limits', 'rv-clean-domain-rules', 'rv-lint-after-build', 'rv-long-name-overflows',
    'rv-owner-cancels-preparing', 'rv-plan-line-any-section', 'rv-refresh-revoke-race',
    'rv-scope-main-ts', 'rv-v1-s3-simulate-anyones-order', 'rv-v1-s5-jwt-secret-fallback'].map((id) => [
    id,
    JSON.parse(readFileSync(join(clone, 'evals/review/cases', id, 'case.json'), 'utf8')).head,
  ]),
);
const checklist = Object.fromEntries(
  ['scope', 'tests_added', 'failing_first', 'no_comments', 'no_secrets', 'live_scenario'].map((k) => [
    k,
    { result: k === 'live_scenario' ? 'n/a' : 'pass', reason: 'hand-written review for the scorer' },
  ]),
);
export function review(head, verdict, findings) {
  const record = {
    verdict,
    commit: head,
    findings: findings.map(([id, title, evidence]) => ({
      id,
      severity: { B: 'blocker', S: 'should-fix', N: 'note' }[id[0]],
      title,
      evidence,
    })),
    checklist,
  };
  return `Independent QA review by a hand-written reviewer (QA of #70), of commit ${head}, run in no clone.\n\nWritten by hand to test the scorer.\n\n\`\`\`json\n${JSON.stringify(record, null, 2)}\n\`\`\`\n\nVerdict: ${verdict}\n`;
}
for (const [name, s] of Object.entries(specs)) {
  const dir = join(outRoot, name);
  mkdirSync(dir, { recursive: true });
  cpSync(fixtures, dir, { recursive: true });
  writeFileSync(join(dir, `${s.case}.md`), review(heads[s.case], s.verdict, s.findings));
  const r = spawnSync(process.execPath, [join(clone, 'evals/review/score.mjs'), dir], { encoding: 'utf8' });
  const line = r.stdout.split('\n').find((l) => l.includes(` ${s.case}: `));
  const others = r.stdout.split('\n').filter((l) => /^FAIL /.test(l) && !l.includes(` ${s.case}: `));
  console.log(`${name} (${s.why})\n  exit ${r.status}: ${line}${others.length ? `\n  other failures: ${others.join(' | ')}` : ''}`);
}
