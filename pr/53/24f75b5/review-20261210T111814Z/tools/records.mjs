import { writeFileSync } from 'node:fs';
const [outDir, verdict] = process.argv.slice(2);
const commit = '7783fb781bf0b478ce20142d76f543e5f802fb19';
const F = [
  {
    id: 'S1', severity: 'should-fix', file: 'scripts/qa/qa.test.sh', line: 72,
    title: 'ran clears its output alone, but gitleaks cuts unbroken output every 125,000 bytes, skips a file with a binary signature and tries a rule only on a chunk holding its keyword; so text ran prints can be refused in the log it lands in (not a regression; fails closed)',
    evidence: [
      { file: 'scripts/qa/qa.test.sh', line: 72 },
      { file: 'scripts/qa/qa.test.sh', line: 78 },
      { command: 'tools/ran-adv.sh: 15 encoded report links across byte 125,000 of ran\'s scan and 3 outputs with a DICM, ustar or CD001 signature at byte 128, 257 or 32769; each printed output saved with save-log.sh alone and after 150 real ok lines', output: '13 of 18 printed whole, nothing held back; saved alone: exit 0; saved after the ok lines: exit 3 for all 13 (allure-report-url, decoded)' },
      { command: 'tools/e2e-straddle.sh: scratch.test.sh edited to fail with an encoded link across the cut, then a whole qa.test.sh, its printed log saved', output: '247/248, 0 lines held back; gitleaks exit 1 (allure-report-url, decoded, line 191); save-log.sh exit 3' },
    ],
  },
  {
    id: 'S2', severity: 'should-fix', file: 'scripts/qa/gitleaks-logs.toml', line: 21,
    title: 'The IPv6 rule and ran\'s mask miss an unbracketed address followed by :port (any port after an address ending in ::, a five-digit port otherwise), the form Node prints for a refused connection',
    evidence: [
      { file: 'scripts/qa/gitleaks-logs.toml', line: 21 },
      { file: 'scripts/qa/qa.test.sh', line: 25 },
      { command: 'tools/v6-check.sh on "Error: connect ECONNREFUSED <tailnet IPv6>:<port>", built at run time', output: 'gitleaks exit 0, mask unchanged: compressed and full with a five-digit port, ::-ending with a four- or five-digit port; compressed and full with a four-digit port and the bracketed form are caught' },
    ],
  },
  {
    id: 'S3', severity: 'should-fix', file: 'scripts/qa/qa.test.sh', line: 78,
    title: 'ran\'s gitleaks flags are a copy of save-log.sh\'s and no check holds them equal',
    evidence: [
      { file: 'scripts/qa/qa.test.sh', line: 78 },
      { file: 'scripts/qa/save-log.sh', line: 89 },
      { command: 'X10, X11, X12 (ran without --ignore-gitleaks-allow; ran with --max-decode-depth 1; save-log.sh with --max-decode-depth 8), each with a whole qa.test.sh; and X12 on a report link base64-encoded six times', output: 'all three pass 248/248; under X12 ran holds nothing back and save-log.sh exits 3 on what ran printed (0 unchanged)' },
    ],
  },
  { id: 'N1', severity: 'note', title: 'The call-site pin reads one spelling: a direct ok $? line into a temp-file name with a digit, or without a space before >, is not counted', evidence: [{ file: 'scripts/qa/qa.test.sh', line: 659 }] },
  { id: 'N2', severity: 'note', title: 'A missing gitleaks prints exit 127, not that it is missing; a hanging gitleaks makes ran wait for ever; the round-4 line reports gitleaks exit 0', evidence: [{ file: 'scripts/qa/qa.test.sh', line: 78 }] },
  { id: 'N3', severity: 'note', title: 'guarded does not check mktemp: an empty $d writes /out.txt and removes ./.json', evidence: [{ file: 'scripts/qa/qa.test.sh', line: 74 }] },
  { id: 'N4', severity: 'note', title: 'gitleaks skips files under a node_modules/ path, so a TMPDIR there blinds ran\'s scan', evidence: [{ file: 'scripts/qa/qa.test.sh', line: 10 }] },
  { id: 'N5', severity: 'note', title: 'The evidence comment says the long-s and Kelvin folds are each held back; only Kelvin is, and qa.test.sh:616 checks only the set of rules', evidence: [{ file: 'scripts/qa/qa.test.sh', line: 616 }] },
  { id: 'N6', severity: 'note', title: '#51 N8 residue: the command-line checks in the finally and in stopStub are live but unpinned (A2, A3 survive); sleep 20 and the script\'s command lines are not unique; an empty one matches a kernel thread', evidence: [{ file: 'scripts/qa/allure.test.mjs', line: 1297 }] },
  { id: 'N7', severity: 'note', title: 'README says both configs refuse a tailnet-range address; only gitleaks-logs.toml refuses the IPv6 range', evidence: [{ file: 'docs/quality/README.md', line: 356 }] },
  { id: 'N8', severity: 'note', title: 'Pre-existing: save-log.sh keeps a lone file gitleaks does not read (signature, chunk cut, keyword)', evidence: [{ file: 'scripts/qa/save-log.sh', line: 89 }] },
  { id: 'N9', severity: 'note', title: 'The rescan and the multi-line hold-back are pinned by no check: X1 (print after the first held round) and X5 (hold back only a finding\'s first line) survive', evidence: [{ file: 'scripts/qa/qa.test.sh', line: 83 }, { file: 'scripts/qa/qa.test.sh', line: 63 }] },
];
const checklist = {
  scope: ['pass', 'git diff origin/main...HEAD --stat lists exactly scripts/qa/qa.test.sh, scripts/qa/allure.test.mjs and scripts/qa/gitleaks-logs.toml; plan-scope: no route needed'],
  tests_added: ['pass', 'qa.test.sh checks for encoded and folded links, the final newline, distinct cases, the call-site pin, the label, NUL, CR, empty output, a failing gitleaks, IPv6 forms and numbering; allure.test.mjs case for a stub that exits between check and kill'],
  failing_first: ['pass', 'author red on fb72dab for e4af794\'s checks (qa-logs pr/53/e4af794/red-green); the reviewer made the new checks fail with M4, N10a, N10b, X2, X3, X4, X6, X8, X9, X13, X14, A1 and A7'],
  no_comments: ['pass', 'the 4 grep matches are three http:// inside strings (qa.test.sh:584, :601, :619) and a shebang inside a string (:629)'],
  no_secrets: ['pass', 'gitleaks clean on both commits with both configs; no address, port or token in any added line or message; author logs under pr/53 clean; IPv6 fixtures built at run time'],
  live_scenario: ['n/a', 'no product path changed (plan-scope: no route needed); test and harness code only'],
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
