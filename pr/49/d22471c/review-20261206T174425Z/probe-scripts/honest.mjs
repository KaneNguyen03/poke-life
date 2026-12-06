import { validate } from '/tmp/tmp.nerPtrw654/clone/scripts/qa/review-verdict.mjs';

const H = 'd22471c7594284c4ced60174d0bb6168f6541db1';
const first = `Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit ${H}, run in a scratch clone.`;
const c = (result) => ({ result, reason: 'r' });
const cl = (o = {}) => ({ scope: c('pass'), tests_added: c('pass'), failing_first: c('pass'), no_comments: c('pass'), no_secrets: c('pass'), live_scenario: c('n/a'), ...o });
const body = (rec, { last = `Verdict: ${rec.verdict}`, f = first } = {}) =>
  [f, '', '## Not verified', '', '- x', '', '```json', JSON.stringify(rec, null, 2), '```', '', last, ''].join('\n');
const S = (id, evidence, severity = 'should-fix') => ({ id, severity, title: 't', evidence });
const cases = [
  ['pass with a should-fix kept for a later PR', { verdict: 'pass', commit: H, findings: [S('S1', [{ file: 'a.mjs', line: 1 }])], checklist: cl() }],
  ['should-fix whose evidence is a qa-logs link', { verdict: 'pass with conditions', commit: H, findings: [S('SF1', [{ link: 'https://github.com/KaneNguyen03/poke-life/tree/qa-logs/pr/49' }])], checklist: cl() }],
  ['live_scenario n/a, tests_added n/a, failing_first n/a', { verdict: 'pass', commit: H, findings: [], checklist: cl({ tests_added: c('n/a'), failing_first: c('n/a') }) }],
  ['whole-file finding as {file} with no line', { verdict: 'pass with conditions', commit: H, findings: [S('S1', [{ file: 'scripts/qa/qa.test.sh' }])], checklist: cl() }],
  ['whole-file finding as {file, line: null}', { verdict: 'pass with conditions', commit: H, findings: [S('S1', [{ file: 'scripts/qa/qa.test.sh', line: null }])], checklist: cl() }],
  ['file path with a space', { verdict: 'pass with conditions', commit: H, findings: [S('S1', [{ file: 'docs/a b.md', line: 2 }])], checklist: cl() }],
  ['a "merge main first" fail: B1 with command/output', { verdict: 'fail', commit: H, findings: [S('B1', [{ command: 'scripts/qa/scratch.sh new <sha>', output: 'does not merge cleanly' }], 'blocker')], checklist: cl() }],
  ['pass with conditions whose only reason is a checklist fail, no should-fix', { verdict: 'pass with conditions', commit: H, findings: [], checklist: cl({ failing_first: c('fail') }) }],
  ['checklist fail with verdict pass and a note explaining it', { verdict: 'pass', commit: H, findings: [S('N1', [], 'note')], checklist: cl({ failing_first: c('fail') }) }],
  ['evidence link to http (not https)', { verdict: 'pass with conditions', commit: H, findings: [S('S1', [{ link: 'http://example.com/log' }])], checklist: cl() }],
  ['id with a sub-letter S1a', { verdict: 'pass with conditions', commit: H, findings: [S('S1a', [{ file: 'a', line: 1 }])], checklist: cl() }],
  ['uppercase SHA in record and first line', { verdict: 'pass', commit: H.toUpperCase(), findings: [], checklist: cl() }, { f: first.replace(H, H.toUpperCase()) }],
  ['first line with the SHA in a code span and Verdict line with trailing spaces', { verdict: 'pass', commit: H, findings: [], checklist: cl() }, { f: first.replace(H, '`' + H + '`'), last: 'Verdict: pass   ' }],
];
for (const [name, rec, opt] of cases) {
  const { problems } = validate(body(rec, opt));
  console.log(`${problems.length ? 'REFUSED ' : 'ACCEPTED'} ${name}${problems.length ? ' | ' + problems.join(' || ') : ''}`);
}
