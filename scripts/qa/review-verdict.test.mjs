import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { code } from './qa-log.mjs';
import { code as printed, loadSchema, validate } from './review-verdict.mjs';

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), 'review-verdict.mjs');

let pass = 0;
let fail = 0;
const test = (name, fn) => {
  try {
    fn();
    pass++;
    console.log(`ok   ${name}`);
  } catch (e) {
    fail++;
    console.log(`FAIL ${name}\n     ${e.message.split('\n').join('\n     ')}`);
  }
};

const HEAD = '2fa81ea8779fc03f4fcf0c2308631d7063dddacb';
const OTHER = 'affdb6026b02ab3de3f5099d3f7960daacf983f3';
const FIRST = `Independent QA review by a Claude Opus 5.5 agent working for Kane, of commit ${HEAD}, run in a scratch clone.`;
const item = (result, reason = `${result} because the log says so`) => ({ result, reason });
const CHECKLIST = () => ({
  scope: item('pass'),
  tests_added: item('pass'),
  failing_first: item('pass'),
  no_comments: item('pass'),
  no_secrets: item('pass'),
  live_scenario: item('n/a', 'the archive step runs only after the merge'),
  regression_case: item('n/a', 'not a fix pull request'),
});
const S1 = {
  id: 'S1',
  severity: 'should-fix',
  title: 'an unknown key is accepted',
  evidence: [{ file: 'scripts/qa/eval-results.mjs', line: 117 }],
};
const N1 = { id: 'N1', severity: 'note', title: 'a wording nit', evidence: [] };
const B1 = {
  id: 'B1',
  severity: 'blocker',
  title: 'the gate passes everything',
  evidence: [{ command: 'node x.mjs bad.json; echo $?', output: '0' }],
};
const record = (over = {}) => ({
  verdict: 'pass with conditions',
  commit: HEAD,
  findings: [S1, N1],
  checklist: CHECKLIST(),
  ...over,
});
const json = (o) => ['```json', JSON.stringify(o, null, 2), '```'].join('\n');
const review = ({
  rec = record(),
  last = `Verdict: ${rec.verdict}`,
  first = FIRST,
  beforeRecord = '',
  between = '',
  after = '',
} = {}) =>
  [
    first,
    '',
    'Pass with conditions: one should-fix.',
    '',
    '## What I ran',
    '',
    '```text',
    'node scripts/qa/eval-results.test.mjs   exit 0',
    '```',
    '',
    '## Not verified',
    '',
    '- The live archive step.',
    beforeRecord,
    '',
    typeof rec === 'string' ? rec : json(rec),
    between,
    '',
    last,
    after,
    '',
  ].join('\n');
const problems = (body, opts) => validate(body, opts).problems;
const only = (body, pattern, opts) => {
  const p = problems(body, opts);
  assert.equal(p.length, 1, `want one problem, got: ${JSON.stringify(p)}`);
  assert.match(p[0], pattern);
};
const valid = (body, opts) => assert.deepEqual(problems(body, opts), []);

const base = mkdtempSync(join(tmpdir(), 'review-verdict-test-'));
let n = 0;
const cli = (body, args = [], env = {}) => {
  const file = join(base, `review-${++n}.md`);
  if (body !== null) writeFileSync(file, body);
  const r = spawnSync(process.execPath, [SCRIPT, ...(body === null ? [] : [file]), ...args], {
    encoding: 'utf8',
    env: { ...process.env, ...env },
  });
  return { status: r.status, lines: r.stdout.split('\n').filter(Boolean), stderr: r.stderr };
};

test('a valid record: exit 0 and one line', () => {
  const r = cli(review());
  assert.deepEqual(
    [r.status, r.lines],
    [0, ['review-verdict: ok, `pass with conditions` at `2fa81ea` with 2 findings']],
  );
});
test('each verdict with the findings it needs is valid', () => {
  valid(review({ rec: record({ verdict: 'pass', findings: [S1, N1] }) }));
  valid(review({ rec: record({ verdict: 'pass', findings: [] }) }));
  valid(review({ rec: record({ verdict: 'fail', findings: [B1, S1] }) }));
  valid(
    review({
      rec: record({
        verdict: 'fail',
        findings: [B1],
        checklist: { ...CHECKLIST(), tests_added: item('fail') },
      }),
    }),
  );
});
test('proof 1: severity major is refused', () => {
  const r = cli(review({ rec: record({ findings: [S1, { ...N1, severity: 'major' }] }) }));
  assert.equal(r.status, 1);
  assert.deepEqual(r.lines, [
    'review-verdict: findings[1].severity is `"major"`, not one of blocker, should-fix, note',
  ]);
});
test('proof 2: the record says pass, the last line says fail', () => {
  const r = cli(review({ rec: record({ verdict: 'pass' }), last: 'Verdict: fail' }));
  assert.equal(r.status, 1);
  assert.deepEqual(r.lines, [
    'review-verdict: the record\'s verdict `"pass"` is not the last line\'s `"fail"`',
  ]);
});
test('proof 3: a blocker with no evidence', () => {
  only(
    review({ rec: record({ verdict: 'fail', findings: [{ ...B1, evidence: [] }] }) }),
    /^finding `B1` is a `blocker` with no evidence/,
  );
  only(
    review({ rec: record({ findings: [{ ...S1, evidence: [] }] }) }),
    /`S1` is a `should-fix` with no evidence/,
  );
});
test('a note needs no evidence; each evidence shape is accepted', () => {
  valid(
    review({
      rec: record({
        findings: [
          { ...S1, evidence: [{ link: 'https://github.com/o/r/actions/runs/1' }] },
          { ...N1, evidence: [] },
          { id: 'N2', severity: 'note', title: 't', evidence: [{ command: 'ls', output: 'a' }] },
        ],
      }),
    }),
  );
});
test('evidence that is none of the three shapes is refused', () => {
  for (const bad of [
    { file: 'a.mjs' },
    { file: 'a.mjs:3', line: 3 },
    { file: 'a.mjs', line: 0 },
    { link: 'http://example.invalid/log' },
    { command: 'ls' },
    { command: 'ls', output: '' },
    { file: 'a.mjs', line: 1, link: 'https://x' },
    'scripts/qa/a.mjs:12',
  ])
    only(
      review({ rec: record({ findings: [{ ...S1, evidence: [bad] }] }) }),
      /^findings\[0\]\.evidence\[0\] is .*, which is not exactly one of \{file, line\}, \{link\}, \{command, output\}$/,
    );
});
test('proof 4: a checklist without failing_first', () => {
  const checklist = CHECKLIST();
  delete checklist.failing_first;
  const r = cli(review({ rec: record({ checklist }) }));
  assert.deepEqual(
    [r.status, r.lines],
    [1, ['review-verdict: checklist.failing_first is missing']],
  );
});
test('each of the seven checklist keys is required', () => {
  for (const key of [
    'scope',
    'tests_added',
    'failing_first',
    'no_comments',
    'no_secrets',
    'live_scenario',
    'regression_case',
  ]) {
    const checklist = CHECKLIST();
    delete checklist[key];
    only(review({ rec: record({ checklist }) }), new RegExp(`^checklist\\.${key} is missing$`));
  }
});
const withoutRegressionCase = () => {
  const checklist = CHECKLIST();
  delete checklist.regression_case;
  return review({ rec: record({ checklist }) });
};
test('a record without regression_case is refused', () => {
  const r = cli(withoutRegressionCase());
  assert.deepEqual(
    [r.status, r.lines],
    [1, ['review-verdict: checklist.regression_case is missing']],
  );
});
test('regression_case is pass, fail or n/a, and a fail forbids the verdict pass', () => {
  for (const result of ['pass', 'fail', 'n/a'])
    valid(
      review({ rec: record({ checklist: { ...CHECKLIST(), regression_case: item(result) } }) }),
    );
  only(
    review({ rec: record({ checklist: { ...CHECKLIST(), regression_case: item('missing') } }) }),
    /^checklist\.regression_case\.result is `"missing"`, not one of pass, fail, n\/a$/,
  );
  only(
    review({
      rec: record({
        verdict: 'pass',
        findings: [],
        checklist: { ...CHECKLIST(), regression_case: item('fail', 'the fix adds no case') },
      }),
    }),
    /^verdict pass with the checklist fail regression_case$/,
  );
});
test('a checklist value is {result, reason} with a reason', () => {
  for (const [bad, pattern] of [
    [{ result: 'pass' }, /^checklist\.tests_added\.reason is missing or empty$/],
    [{ result: 'pass', reason: '  ' }, /^checklist\.tests_added\.reason is missing or empty$/],
    [
      { result: 'ok', reason: 'r' },
      /^checklist\.tests_added\.result is `"ok"`, not one of pass, fail, n\/a$/,
    ],
    [
      { result: 'pass', reason: 'r', extra: 1 },
      /^checklist\.tests_added is .*, not \{result, reason\}$/,
    ],
    ['pass', /^checklist\.tests_added is `"pass"`, not \{result, reason\}$/],
  ])
    only(review({ rec: record({ checklist: { ...CHECKLIST(), tests_added: bad } }) }), pattern);
});
test('proof 5: the record placed after the verdict line', () => {
  const body = [
    FIRST,
    '',
    'text',
    '',
    'Verdict: pass with conditions',
    '',
    json(record()),
    '',
  ].join('\n');
  const r = cli(body);
  assert.equal(r.status, 1);
  assert.deepEqual(r.lines, ["review-verdict: the last line is not a verdict line: `'''`"]);
});
test('proof 9: a record with one extra checklist key is valid', () => {
  const r = cli(
    review({ rec: record({ checklist: { ...CHECKLIST(), seventh_key: { result: 'pass' } } }) }),
  );
  assert.equal(r.status, 0, r.lines.join('\n'));
});
test('proof 10: a QA review with no record', () => {
  const body = [FIRST, '', '## Not verified', '', '- nothing', '', 'Verdict: pass', ''].join('\n');
  const r = cli(body);
  assert.deepEqual(
    [r.status, r.lines],
    [
      1,
      [
        'review-verdict: no verdict record: a QA review carries one fenced json block just before its verdict line',
      ],
    ],
  );
});
test('proof 11: a record whose commit is not the reviewed commit', () => {
  const r = cli(review({ rec: record({ commit: OTHER }) }));
  assert.deepEqual(
    [r.status, r.lines],
    [
      1,
      [
        `review-verdict: the record's commit \`${OTHER}\` is not \`${HEAD}\`, the commit in the first line`,
      ],
    ],
  );
});
test("in CI the record's commit is also the review's commit_id", () => {
  valid(review(), { commitId: HEAD });
  only(
    review(),
    /^the record's commit `2fa81ea[0-9a-f]+` is not `affdb60[0-9a-f]+`, the commit the review was posted on$/,
    {
      commitId: OTHER,
    },
  );
});
test('the full commit is compared, not its first seven characters', () => {
  const twin = `${HEAD.slice(0, 7)}${'0'.repeat(33)}`;
  only(
    review({ rec: record({ commit: twin }) }),
    new RegExp(
      `^the record's commit \`${twin}\` is not \`${HEAD}\`, the commit in the first line$`,
    ),
  );
  only(
    review(),
    new RegExp(
      `^the record's commit \`${HEAD}\` is not \`${twin}\`, the commit the review was posted on$`,
    ),
    { commitId: twin },
  );
});
test('the first line names the full commit, in a code span or not, and opens with the QA line', () => {
  valid(review({ first: FIRST.replace(HEAD, `\`${HEAD}\``) }));
  only(
    review({ first: FIRST.replace(HEAD, HEAD.slice(0, 7)) }),
    /^the first line names no full 40-character commit$/,
  );
  only(
    review({ first: FIRST.replace('QA review', 'QA re-review') }),
    /^the first line does not open with "Independent QA review", so the QA log does not count this review$/,
  );
});
test('proof 12: a json evidence block above the record is evidence, not the record', () => {
  const evidence = json({ tier: 'pr', results: [{ id: 'p2', result: 'SURVIVED' }] });
  const r = cli(review({ beforeRecord: `\nThe raw file:\n\n${evidence}\n` }));
  assert.equal(r.status, 0, r.lines.join('\n'));
});
test('proof 12: the record not last', () => {
  const evidence = json({ tier: 'pr' });
  const r = cli(review({ between: `\n${evidence}` }));
  assert.equal(r.status, 1);
  assert.deepEqual(r.lines, [
    'review-verdict: verdict is missing',
    'review-verdict: commit is missing',
    'review-verdict: findings is missing',
    'review-verdict: checklist is missing',
    'review-verdict: the record has the unknown key `tier`',
  ]);
});
test('prose between the record and the verdict line is refused', () => {
  only(
    review({ between: '\nSigned, the reviewer.' }),
    /^the record \(the last json block, lines \d+ to \d+\) is not just before the verdict line/,
  );
});
test('blank lines between the record and the verdict line are allowed', () => {
  valid(review({ between: '\n\n\n' }));
});
test('proof 13: scope n/a is refused, and so are no_comments and no_secrets n/a', () => {
  for (const key of ['scope', 'no_comments', 'no_secrets'])
    only(
      review({ rec: record({ checklist: { ...CHECKLIST(), [key]: item('n/a') } }) }),
      new RegExp(
        `^checklist\\.${key}\\.result is \`"n/a"\`, not one of pass, fail \\(the reviewer runs this check on every pull request\\)$`,
      ),
    );
  for (const key of ['tests_added', 'failing_first', 'live_scenario'])
    valid(review({ rec: record({ checklist: { ...CHECKLIST(), [key]: item('n/a') } }) }));
});
test('proof 16: an unknown top-level key, and an unknown key in a finding', () => {
  const top = cli(review({ rec: record({ verdcit: 'pass' }) }));
  assert.deepEqual(
    [top.status, top.lines],
    [1, ['review-verdict: the record has the unknown key `verdcit`']],
  );
  const inFinding = cli(review({ rec: record({ findings: [{ ...S1, evidance: [] }, N1] }) }));
  assert.deepEqual(
    [inFinding.status, inFinding.lines],
    [1, ['review-verdict: findings[0] has the unknown key `evidance`']],
  );
});
test('proof 17: a should-fix whose id starts with B', () => {
  const r = cli(review({ rec: record({ findings: [{ ...S1, id: 'B1' }] }) }));
  assert.deepEqual(
    [r.status, r.lines],
    [1, ['review-verdict: finding `B1` is a `should-fix`, so its id starts with S']],
  );
});
test('every id prefix matches its severity; SF counts as should-fix', () => {
  valid(review({ rec: record({ findings: [{ ...S1, id: 'SF2' }] }) }));
  only(
    review({
      rec: record({
        verdict: 'fail',
        findings: [
          { ...B1, id: 'S9' },
          { ...B1, id: 'B2' },
        ],
      }),
    }),
    /^finding `S9` is a `blocker`, so its id starts with B$/,
  );
  only(
    review({ rec: record({ findings: [S1, { ...N1, id: 'S2' }] }) }),
    /^finding `S2` is a `note`, so its id starts with N$/,
  );
  assert.match(
    problems(review({ rec: record({ findings: [S1, { ...N1, id: 'R1' }] }) }))[0],
    /^findings\[1\]\.id is `"R1"`, which does not match /,
  );
  only(review({ rec: record({ findings: [S1, { ...S1 }] }) }), /^finding id `S1` is used twice$/);
});
test('the verdict follows the findings and the checklist', () => {
  only(
    review({ rec: record({ verdict: 'pass', findings: [B1] }) }),
    /^verdict pass with the blocker `B1`$/,
  );
  only(
    review({
      rec: record({ verdict: 'pass', checklist: { ...CHECKLIST(), failing_first: item('fail') } }),
    }),
    /^verdict pass with the checklist fail failing_first$/,
  );
  only(
    review({ rec: record({ findings: [N1] }) }),
    /^verdict pass with conditions without a should-fix$/,
  );
  only(
    review({ rec: record({ findings: [S1, B1] }) }),
    /^verdict pass with conditions with the blocker `B1`$/,
  );
  only(
    review({ rec: record({ verdict: 'fail', findings: [S1] }) }),
    /^verdict fail without a blocker$/,
  );
});
test('the record is JSON, an object, with the four keys and their types', () => {
  only(
    review({ rec: '```json\n{"verdict": "pass",}\n```', last: 'Verdict: pass' }),
    /^the record is not JSON: `.+`$/,
  );
  only(
    review({ rec: '```json\n[]\n```', last: 'Verdict: pass' }),
    /^the record is `\[\]`, not an object$/,
  );
  assert.match(
    problems(review({ rec: record({ commit: HEAD.toUpperCase() }) }))[0],
    /^commit is `"2FA81EA[0-9A-F]+"`, which does not match/,
  );
  only(review({ rec: record({ findings: {} }) }), /^findings is `\{\}`, not an array$/);
  only(review({ rec: record({ checklist: [] }) }), /^checklist is `\[\]`, not an object$/);
  only(
    review({ rec: record({ findings: [S1, { ...N1, title: ' ' }] }) }),
    /^findings\[1\]\.title is empty$/,
  );
  only(
    review({ rec: record({ verdict: 'Pass' }), last: 'Verdict: pass' }),
    /^verdict is `"Pass"`, not one of pass, pass with conditions, fail$/,
  );
});
test('a json block that is never closed is no record', () => {
  const body = [
    FIRST,
    '',
    '```json',
    JSON.stringify(record()),
    '',
    'Verdict: pass with conditions',
    '',
  ].join('\n');
  const r = cli(body);
  assert.equal(r.status, 1);
  assert.ok(
    r.lines.some((l) => l.includes('no verdict record')),
    r.lines.join('\n'),
  );
});
test('a json block inside a longer fence is not a record', () => {
  const body = review({
    rec: ['````md', json(record()), '````'].join('\n'),
    last: 'Verdict: pass with conditions',
  });
  only(body, /^no verdict record/);
});
test('review text is printed only through code()', () => {
  const key = 'x`|y\n[link](https://evil.invalid)';
  const r = cli(review({ rec: record({ [key]: 1 }) }));
  assert.equal(r.status, 1);
  assert.deepEqual(r.lines, [`review-verdict: the record has the unknown key ${code(key)}`]);
  const last = cli(review({ last: 'Verdict: pass | [x](https://evil.invalid) `y`' }));
  assert.ok(
    last.lines.includes(
      `review-verdict: the last line is not a verdict line: ${code('Verdict: pass | [x](https://evil.invalid) `y`')}`,
    ),
    last.lines.join('\n'),
  );
});
test('N2: control characters from the review are not printed', () => {
  const esc = '\u001b[8mhidden\u001b[31m\u0007\u009b';
  const r = cli(review({ rec: record({ [esc]: 1 }) }));
  assert.equal(r.status, 1);
  assert.deepEqual(r.lines, ['review-verdict: the record has the unknown key `[8mhidden[31m`']);
  assert.ok(!/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/.test(r.lines.join('')));
  const last = cli(review({ last: `Verdict: pass ${esc}` }));
  assert.ok(
    last.lines.includes(
      'review-verdict: the last line is not a verdict line: `Verdict: pass [8mhidden[31m`',
    ),
    last.lines.join('\n'),
  );
  assert.equal(printed('a\u001bb'), '`ab`');
});
test('N5: Unicode format characters from the review are not printed', () => {
  const bidi = 'a\u202eb\u2066c\u2069d\u202ae\u200ff\u061cg\ufeffh';
  const r = cli(review({ rec: record({ [bidi]: 1 }) }));
  assert.equal(r.status, 1);
  assert.deepEqual(r.lines, ['review-verdict: the record has the unknown key `abcdefgh`']);
  assert.equal(printed('x\u202dy\u2067z'), '`xyz`');
});
test('N2: a severity named after an Object property gets no prefix rule and is printed escaped', () => {
  const p = problems(
    review({ rec: record({ findings: [S1, { ...N1, severity: 'constructor' }] }) }),
  );
  assert.deepEqual(p, [
    'findings[1].severity is `"constructor"`, not one of blocker, should-fix, note',
  ]);
});
test('CRLF line ends are read as LF', () => {
  valid(review().replace(/\n/g, '\r\n'));
});
test('usage: no file, or an unknown flag, exits 2', () => {
  const none = cli(null);
  assert.deepEqual(
    [none.status, none.stderr.trim()],
    [
      2,
      'review-verdict: usage: node scripts/qa/review-verdict.mjs <review.md> | --pr <number> --head <full sha> [--review <id>]',
    ],
  );
  assert.equal(cli(review(), ['--pr', '7']).status, 2);
  const missing = spawnSync(process.execPath, [SCRIPT, join(base, 'absent.md')], {
    encoding: 'utf8',
  });
  assert.equal(missing.status, 2);
});
test('the schema uses only keywords the validator applies', () => {
  const file = join(base, 'schema.json');
  const schema = loadSchema();
  writeFileSync(
    file,
    JSON.stringify({ ...schema, properties: { ...schema.properties, commit: { maxLength: 40 } } }),
  );
  assert.throws(() => loadSchema(file), /schema keyword maxLength is not supported/);
});

const bin = join(base, 'bin');
spawnSync('mkdir', ['-p', bin]);
writeFileSync(join(bin, 'gh'), '#!/bin/sh\necho "$*" >> "$STUB_CALLS"\ncat "$STUB_REVIEWS"\n');
chmodSync(join(bin, 'gh'), 0o755);
const reviewsFile = join(base, 'reviews.jsonl');
const calls = join(base, 'calls');
const posted = (
  id,
  body,
  {
    login = 'o',
    commit = HEAD,
    submitted = `2026-12-05T08:00:${String(id).padStart(2, '0')}Z`,
  } = {},
) => ({
  id,
  user: { login },
  commit_id: commit,
  body,
  ...(submitted === null ? {} : { submitted_at: submitted }),
});
const ghRun = (reviews, head = HEAD, extra = [], pr = '7') => {
  writeFileSync(reviewsFile, reviews.map((r) => JSON.stringify(r)).join('\n') + '\n');
  writeFileSync(calls, '');
  const r = spawnSync(process.execPath, [SCRIPT, '--pr', pr, '--head', head, ...extra], {
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${bin}:${process.env.PATH}`,
      STUB_REVIEWS: reviewsFile,
      STUB_CALLS: calls,
      GITHUB_REPOSITORY: 'o/r',
    },
  });
  return {
    status: r.status,
    lines: r.stdout.split('\n').filter(Boolean),
    stderr: r.stderr,
    calls: readFileSync(calls, 'utf8'),
  };
};
const noRecord = [FIRST, '', 'Verdict: pass', ''].join('\n');
test('--pr: the newest QA review on the head, from the owner, is checked', () => {
  const r = ghRun([
    posted(1, noRecord),
    posted(2, review()),
    posted(3, noRecord, { login: 'stranger' }),
    posted(4, 'thanks', { login: 'o' }),
  ]);
  assert.deepEqual(
    [r.status, r.lines],
    [0, ['review-verdict: review 2: ok, `pass with conditions` at `2fa81ea` with 2 findings']],
  );
  assert.match(r.calls, /^api --paginate repos\/o\/r\/pulls\/7\/reviews\?per_page=100 --jq/);
});
test('--pr: a newer invalid QA review on the head fails although an older one is valid', () => {
  const r = ghRun([posted(2, review()), posted(5, noRecord)]);
  assert.deepEqual(
    [r.status, r.lines],
    [
      1,
      [
        'review-verdict: review 5: no verdict record: a QA review carries one fenced json block just before its verdict line',
      ],
    ],
  );
});
test('--pr: the newest is chosen by submitted_at, not by the order the API lists', () => {
  const r = ghRun([
    posted(5, noRecord, { submitted: '2026-12-05T10:00:00Z' }),
    posted(2, review(), { submitted: '2026-12-05T09:00:00Z' }),
  ]);
  assert.equal(r.status, 1);
  assert.match(r.lines[0], /^review-verdict: review 5: no verdict record/);
});
test('--pr: a lower review id submitted later is the newest (not the highest id)', () => {
  const r = ghRun([
    posted(7, review(), { submitted: '2026-12-05T09:00:00Z' }),
    posted(3, noRecord, { submitted: '2026-12-05T10:00:00Z' }),
  ]);
  assert.equal(r.status, 1);
  assert.match(r.lines[0], /^review-verdict: review 3: no verdict record/);
});
test('--review: a QA review whose commit_id is not 40 hex characters exits 2', () => {
  const r = ghRun([posted(2, review(), { commit: 'abc1234' })], HEAD, ['--review', '2']);
  assert.equal(r.status, 2);
});
test('--pr: a pending review, with no submitted_at, is not checked', () => {
  const r = ghRun([posted(2, review()), posted(6, noRecord, { submitted: null })]);
  assert.deepEqual(
    [r.status, r.lines],
    [0, ['review-verdict: review 2: ok, `pass with conditions` at `2fa81ea` with 2 findings']],
  );
});
const reply = (id) => posted(id, 'thanks, fixed in the next commit');
test('B1 --review: a reply after a QA review with a bad record judges that QA review and fails', () => {
  const r = ghRun([posted(5, noRecord), reply(6)], HEAD, ['--review', '6']);
  assert.deepEqual(
    [r.status, r.lines],
    [
      1,
      [
        'review-verdict: review 5: no verdict record: a QA review carries one fenced json block just before its verdict line',
      ],
    ],
  );
});
test('B1 --review: a reply after a valid QA review judges that QA review and passes', () => {
  const r = ghRun([posted(5, review()), reply(6)], HEAD, ['--review', '6']);
  assert.deepEqual(
    [r.status, r.lines],
    [0, ['review-verdict: review 5: ok, `pass with conditions` at `2fa81ea` with 2 findings']],
  );
});
test('B1 --review: a reply on a head with no QA review has nothing to judge and passes', () => {
  const r = ghRun([posted(2, review(), { commit: OTHER }), reply(6)], HEAD, ['--review', '6']);
  assert.deepEqual(
    [r.status, r.lines],
    [
      0,
      [
        'review-verdict: review 6 is not a QA review, and head 2fa81ea of #7 has no QA review, so there is nothing to judge',
      ],
    ],
  );
});
test('B1 --review: an owner review opening Independent QA re-review fails, naming the words', () => {
  const reReview = review({ first: FIRST.replace('QA review', 'QA re-review') });
  const r = ghRun([posted(5, review()), posted(6, reReview)], HEAD, ['--review', '6']);
  assert.deepEqual(
    [r.status, r.lines],
    [
      1,
      [
        'review-verdict: review 6: the first line does not open with "Independent QA review", so the QA log does not count this review',
      ],
    ],
  );
});
test('B1 --review: a re-review on the head is judged even when a reply started the run', () => {
  const reReview = review({ first: FIRST.replace('QA review', 'QA re-review') });
  const r = ghRun([posted(5, reReview), reply(6)], HEAD, ['--review', '6']);
  assert.equal(r.status, 1);
  assert.match(r.lines[0], /^review-verdict: review 5: the first line does not open with/);
});
test("B1 --review: a stranger's review opening Independent QA is not a QA review", () => {
  const r = ghRun([posted(6, noRecord, { login: 'stranger' })], HEAD, ['--review', '6']);
  assert.equal(r.status, 0);
  assert.match(r.lines[0], /so there is nothing to judge$/);
});
test("--review: an owner's QA review with a bad record still fails", () => {
  const r = ghRun([posted(2, review()), posted(5, noRecord)], HEAD, ['--review', '5']);
  assert.equal(r.status, 1);
  assert.match(r.lines[0], /^review-verdict: review 5: no verdict record/);
});
test('--review naming a review that is not on the pull request exits 2', () => {
  const r = ghRun([posted(5, review())], HEAD, ['--review', '99']);
  assert.deepEqual([r.status, r.lines], [2, []]);
  assert.match(r.stderr, /^review-verdict: review 99 is not on #7$/m);
});
test('a QA review that starts a run on a commit that is no longer the head is judged on its own commit', () => {
  const stale = posted(
    2,
    review({ first: FIRST.replace(HEAD, OTHER), rec: record({ commit: OTHER }) }),
    { commit: OTHER },
  );
  const r = ghRun([stale], HEAD, ['--review', '2']);
  assert.deepEqual(
    [r.status, r.lines],
    [
      0,
      [
        'review-verdict: review 2, on affdb60, not head 2fa81ea: ok, `pass with conditions` at `affdb60` with 2 findings',
      ],
    ],
  );
});
test('a QA review on an older commit with a bad record fails, with its problem', () => {
  const stale = posted(5, noRecord.replace(HEAD, OTHER), { commit: OTHER });
  const r = ghRun([stale], HEAD, ['--review', '5']);
  assert.equal(r.status, 1);
  assert.match(
    r.lines[0],
    /^review-verdict: review 5, on affdb60, not head 2fa81ea: no verdict record/,
  );
});
test("--pr: a QA review on an older commit is not the head's", () => {
  const r = ghRun([posted(2, review(), { commit: OTHER })]);
  assert.deepEqual(
    [r.status, r.lines],
    [1, ['review-verdict: no QA review on head 2fa81ea of #7, so nothing says it passed']],
  );
});
test('--pr: the record is checked against the commit_id', () => {
  const r = ghRun([
    posted(2, review({ first: FIRST.replace(HEAD, OTHER), rec: record({ commit: OTHER }) })),
  ]);
  assert.equal(r.status, 1);
  assert.match(r.lines[0], /is not `2fa81ea[0-9a-f]+`, the commit the review was posted on$/);
});
test('a review of a pull request below #81 may leave regression_case out; from #81 on it may not', () => {
  for (const pr of ['7', '79', '80'])
    for (const extra of [[], ['--review', '2']])
      assert.deepEqual(
        ghRun([posted(2, withoutRegressionCase())], HEAD, extra, pr).lines,
        ['review-verdict: review 2: ok, `pass with conditions` at `2fa81ea` with 2 findings'],
        `#${pr} ${extra.join(' ')}`,
      );
  for (const pr of ['81', '120'])
    for (const extra of [[], ['--review', '2']])
      assert.deepEqual(
        ghRun([posted(2, withoutRegressionCase())], HEAD, extra, pr),
        {
          status: 1,
          lines: ['review-verdict: review 2: checklist.regression_case is missing'],
          stderr: '',
          calls: `api --paginate repos/o/r/pulls/${pr}/reviews?per_page=100 --jq .[] | tojson\n`,
        },
        `#${pr} ${extra.join(' ')}`,
      );
  const bad = { ...CHECKLIST(), regression_case: item('missing') };
  assert.equal(
    ghRun([posted(2, review({ rec: record({ checklist: bad }) }))], HEAD, [], '80').status,
    1,
  );
});
rmSync(base, { recursive: true, force: true });

console.log(`review-verdict unit tests: ${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
