import { writeFileSync } from 'node:fs';
const [outDir, verdict] = process.argv.slice(2);
const commit = '1deba30a24b638de2ae9301a1da0b76f77f1a920';
const F = [
  {
    id: 'S1', severity: 'should-fix', file: 'scripts/qa/gitleaks-logs.toml', line: 21,
    title: 'V1 is not equivalent: no check pins that save-log.sh\'s printed finding (public in test-logs) hides the whole IPv6 address, and with V1 it prints the address\'s later groups',
    evidence: [
      { file: 'scripts/qa/gitleaks-logs.toml', line: 21 },
      { file: 'scripts/qa/save-log.sh', line: 89 },
      { command: 'tools/savelog-redact.sh: save-log.sh on a log holding a full and a compressed tailnet IPv6 address (built at run time), to a scratch remote, at 1deba30 and with Z11 (= V1); then a whole qa.test.sh with Z11', output: 'head: exit 3, printout holds no group of either address; Z11: exit 3, printout holds later groups of both; qa.test.sh with Z11: 269/269' },
    ],
  },
  { id: 'N1', severity: 'note', title: 'The new shape refuses two non-address strings that start with the prefix and a colon (a 32-digit hex string, ten groups) which earlier heads kept; no qa-logs file affected', evidence: [{ file: 'scripts/qa/gitleaks-logs.toml', line: 21 }] },
  { id: 'N2', severity: 'note', title: 'The forms matrix\'s mask check only looks for the prefix: masks that stop early (Z2, Z3, Z10) pass it and are caught only by seven exact-string checks', evidence: [{ file: 'scripts/qa/qa.test.sh', line: 724 }] },
  { id: 'N3', severity: 'note', title: 'Left as the body says: a TERM-ignoring gitleaks, timeout missing, a non-JSON report with exit 0; N4, N6, N8, N9 of the review of 7783fb7', evidence: [] },
];
const checklist = {
  scope: ['pass', 'git diff origin/main...HEAD --stat lists scripts/qa/qa.test.sh, scripts/qa/allure.test.mjs, scripts/qa/gitleaks-logs.toml and docs/quality/README.md; the merge 342e909 changes none of them against its first parent; 24f75b5 is an ancestor; plan-scope: no route needed'],
  tests_added: ['pass', 'a 62-form matrix with rule, mask and agreement checks, the end-to-end case of B1, and checks for Y8 and Y9; the redaction of save-log.sh\'s printed finding is not pinned (S1)'],
  failing_first: ['pass', 'author red on 24f75b5 for the B1 checks and the Y8 and Y9 checks (qa-logs pr/53/1deba30/fix-20261210T182747Z/red-green); reviewer made the new checks fail with Z1, Z4, Z5, Z6, Y8 and Y9b'],
  no_comments: ['pass', 'the one grep match in the new commits is a shebang inside a printf string (qa.test.sh:749)'],
  no_secrets: ['pass', 'gitleaks clean on origin/main..HEAD with both configs; no address, link or token shape in the new commits\' added lines or messages, the author\'s logs under pr/53/1deba30 or its evidence comments; forms built at run time'],
  live_scenario: ['n/a', 'no product path changed (plan-scope: no route needed); test, harness and docs only'],
};
const record = {
  verdict, commit,
  findings: F.map(({ id, severity, title, evidence }) => ({ id, severity, title, evidence })),
  checklist: Object.fromEntries(Object.entries(checklist).map(([k, [result, reason]]) => [k, { result, reason }])),
};
writeFileSync(`${outDir}/record.json`, JSON.stringify(record, null, 2) + '\n');
const sev = { blocker: 'Blocker', 'should-fix': 'Should-fix', note: 'Note' };
const vj = {
  commit, verdict,
  checklist: Object.fromEntries(Object.entries(checklist).map(([k, [result, evidence]]) => [k, { result, evidence }])),
  findings: F.map((f) => ({
    severity: sev[f.severity],
    file: f.file ?? f.evidence.find((e) => e.file)?.file ?? 'scripts/qa/qa.test.sh',
    line: f.line ?? f.evidence.find((e) => e.line)?.line ?? null,
    evidence: `${f.id}: ${f.title}` + (f.evidence.find((e) => e.command) ? ` | ${f.evidence.find((e) => e.command).command} -> ${f.evidence.find((e) => e.command).output}` : ''),
  })),
};
writeFileSync(`${outDir}/verdict.json`, JSON.stringify(vj, null, 2) + '\n');
console.log('records written');
