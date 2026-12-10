import { writeFileSync, readFileSync } from 'node:fs';
const [outDir, verdict] = process.argv.slice(2);
const commit = '24f75b58e6649dd2869ddd1eb91ff54271373cca';
const fills = JSON.parse(readFileSync(`${outDir}/fills.json`, 'utf8'));
const F = [
  {
    id: 'B1', severity: 'blocker', file: 'scripts/qa/gitleaks-logs.toml', line: 21,
    title: 'Since 24f75b5, a full tailnet IPv6 address followed by ":" and text, or by ":" at the end of a line, is neither refused by the rule nor masked by ran; ran prints it raw and save-log.sh keeps it (caught at 7783fb7, 5b28710 and 6a0e3b1)',
    evidence: [
      { file: 'scripts/qa/gitleaks-logs.toml', line: 21 },
      { file: 'scripts/qa/qa.test.sh', line: 25 },
      { command: 'tools/regress-v6.sh <commit>: a failing output with "<full address>: timed out" and "<full address>:" (built at run time) through that commit\'s ran, then saved alone with that commit\'s save-log.sh to a scratch remote', output: '7783fb7, 5b28710, 6a0e3b1: 2 placeholders, 0 lines with the prefix, exit 0; 24f75b5: 0 placeholders, 2 lines holding a raw tailnet address, exit 0' },
    ],
  },
  {
    id: 'S1', severity: 'should-fix', file: 'docs/quality/README.md', line: 47,
    title: 'The README says the filter holds back "the forms an accident produces", but an encoded form that happens to cross a gitleaks chunk cut in ordinary long output prints whole',
    evidence: [
      { file: 'docs/quality/README.md', line: 47 },
      { command: 'tools/recheck-24f.sh (a): 2,012 ordinary lines (max 141 bytes) with one base64 report link crossing byte 125,000, through the head\'s ran, saved alone', output: 'held back 0; save-log.sh exit 0' },
    ],
  },
  {
    id: 'S2', severity: 'should-fix', file: 'docs/quality/README.md', line: 60,
    title: 'The README\'s port sentence is false: an address ending in :: shows a short port, and a bracketed compressed address shows a 4-digit port',
    evidence: [
      { file: 'docs/quality/README.md', line: 60 },
      { command: 'tools/v6-check2.sh at 24f75b5 (forms built at run time)', output: '::-ending with 1-, 2-, 4-digit port: port visible; compressed in brackets with 4-digit port: port visible; compressed (not ::-ending) with 1-4 digits: port masked' },
    ],
  },
  { id: 'N1', severity: 'note', title: `The flags check compares the array, not ran's call; a flag added inline in the call is not seen (Y9 ${fills.Y9STATE ?? ''})`, evidence: [{ file: 'scripts/qa/qa.test.sh', line: 81 }] },
  { id: 'N2', severity: 'note', title: 'timeout has no -k (a TERM-ignoring gitleaks still hangs); a missing timeout prints "gitleaks exit 127"; a non-JSON report with exit 0 prints "still flagged"; the "still flagged" wording is unpinned', evidence: [{ file: 'scripts/qa/qa.test.sh', line: 88 }] },
  { id: 'N3', severity: 'note', title: 'N4, N6, N8, N9 of the review of 7783fb7 left on purpose', evidence: [] },
  { id: 'N4', severity: 'note', title: 'Body: "All 37 mutants ... still caught" counts N10c and N10d, which survived at 7783fb7', evidence: [] },
];
const checklist = {
  scope: ['pass', 'git diff origin/main...HEAD --stat lists scripts/qa/qa.test.sh, scripts/qa/allure.test.mjs, scripts/qa/gitleaks-logs.toml and docs/quality/README.md, the four allowed paths; plan-scope: no route needed; 7783fb7 is an ancestor of the head'],
  tests_added: ['pass', 'checks for Node\'s address:port lines (three forms and the full-address short port), the flags comparison with save-log.sh, a missing gitleaks, the time limit, the scan folder, and the call-site pin in any spelling; but no check covers a full address followed by ":" (B1)'],
  failing_first: ['pass', 'author red on 7783fb7 for S2, S3 (X10-X12), N1 (N10c, N10d), N2 and N3 (qa-logs pr/53/6a0e3b1/fix-20261210T042920Z/red-green); reviewer made the new checks fail with Y1-Y7 and Y10, and X10b, X11b, N10c, N10d'],
  no_comments: ['pass', 'the 2 grep matches in the five commits are a shebang inside a printf string (qa.test.sh:683) and a regex holding \\/ in flags_of'],
  no_secrets: ['pass', 'gitleaks clean on all seven commits with both configs; no address, link or token shape in the five commits\' added lines or messages, the author\'s new logs under pr/53/6a0e3b1, or its two evidence comments; IPv6 fixtures built at run time'],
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
