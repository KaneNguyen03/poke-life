import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isValidResults, scorePlanted } from './eval-results.mjs';

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), 'eval-results.mjs');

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

const HEAD = '68e68f1c6a59a4c281a4ac4ad74b5220f3c7313c';
const MERGE = 'e9a50c5e9a50c5e9a50c5e9a50c5e9a50c5e9a50';
const META = {
  run: 47151979968,
  attempt: 1,
  workflow: 'planted-defects',
  event: 'pull_request',
  conclusion: 'success',
  branch: 'KaneNguyen03/some-branch',
  sha: HEAD,
  created: '2026-12-03T10:15:00Z',
  url: 'https://github.com/o/r/actions/runs/47151979968',
  jobs: [],
  pull_requests: [47],
};
const CI = 'ci/2026-12-03/planted-defects-47151979968-1-68e68f1';
const SOURCE = `${CI}/reports/planted-defects/results.json`;
const P14_EVIDENCE =
  'FAIL  |unit| src/modules/config/config.test.ts > parseEnv > names every missing variable';
const caught = (id, evidence = `FAIL ${id} caught`) => ({ id, result: 'CAUGHT', evidence });
const raw = (results, tier = 'pr') => ({
  tier,
  commit: MERGE,
  total: 12.5,
  notes: [],
  redefined: [],
  results,
});
const score = (file, artifact = 'planted-defects') =>
  scorePlanted(file, META, { artifact, source: SOURCE });
const written = [];
const scored = (file, artifact) => {
  const out = score(file, artifact);
  written.push(out);
  return out;
};
const without = (o, key) => {
  const copy = structuredClone(o);
  delete copy[key];
  return copy;
};
const counts = (f) => [f.cases, f.passed, f.failed];
const outcomeOf = (f, id) => f.outcomes.find((o) => o.id === id);

test('a CHANGED case is one case with two rows: cases count ids, never rows', () => {
  const f = scored(
    raw([
      {
        id: 'p3-order-total',
        result: 'CHANGED',
        detail: 'defect lines changed from the base commit\n  base defect lines:\n    x',
      },
      caught('p1-auth-guard'),
      caught('p3-order-total'),
      caught('p2-price-floor'),
    ]),
  );
  assert.deepEqual(counts(f), [3, 2, 1]);
  assert.deepEqual(
    f.outcomes.map((o) => [o.id, o.outcome]),
    [
      ['p3-order-total', 'failed'],
      ['p1-auth-guard', 'passed'],
      ['p2-price-floor', 'passed'],
    ],
  );
  assert.equal(
    outcomeOf(f, 'p3-order-total').detail,
    'CHANGED+CAUGHT defect lines changed from the base commit\n  base defect lines:\n    x',
  );
});
for (const result of ['SURVIVED', 'FAILED_OTHERWISE', 'STALE', 'BASELINE_FAILS', 'MISSING'])
  test(`a case whose row is ${result} counts as failed`, () => {
    const f = scored(
      raw([caught('p1-auth-guard'), { id: 'p9-other', result, evidence: '', detail: 'why' }]),
    );
    assert.deepEqual(counts(f), [2, 1, 1]);
    assert.equal(outcomeOf(f, 'p9-other').outcome, 'failed');
  });
test('all five failing results in one file: one passed, five failed', () => {
  const f = scored(
    raw([
      caught('a'),
      { id: 'b', result: 'SURVIVED', evidence: '' },
      { id: 'c', result: 'FAILED_OTHERWISE', evidence: 'x' },
      { id: 'd', result: 'STALE', detail: 'patch does not apply' },
      { id: 'e', result: 'BASELINE_FAILS', detail: 'its check fails on the clean tree' },
      { id: 'f', result: 'MISSING', detail: 'a case of the base commit is gone' },
    ]),
  );
  assert.deepEqual(counts(f), [6, 1, 5]);
  assert.equal(outcomeOf(f, 'b').detail, 'SURVIVED');
});
test('a raw file with results: [] is scored 0, 0, 0 and is a valid stored file', () => {
  const f = scored(raw([]));
  assert.deepEqual(counts(f), [0, 0, 0]);
  assert.deepEqual(f.outcomes, []);
  assert.equal(isValidResults(f), true);
});
test('evidence text with | is scored, not refused (p14-jwt-secret-default)', () => {
  const f = scored(
    raw([{ id: 'p14-jwt-secret-default', result: 'CAUGHT', evidence: P14_EVIDENCE }]),
  );
  assert.deepEqual(outcomeOf(f, 'p14-jwt-secret-default'), {
    id: 'p14-jwt-secret-default',
    outcome: 'passed',
    detail: `CAUGHT ${P14_EVIDENCE}`,
  });
});
test('detail: the first row text is cut to 400 characters', () => {
  const f = scored(raw([caught('p1-long', `${'é'.repeat(399)}xyz`)]));
  assert.equal(outcomeOf(f, 'p1-long').detail, `CAUGHT ${'é'.repeat(399)}x`);
});
test('commit is meta.json sha, the head, not the artifact commit (a merge commit)', () => {
  const f = scored(raw([caught('p1-auth-guard')]));
  assert.equal(f.commit, HEAD);
  assert.notEqual(f.commit, MERGE);
});
test('the run fields come from meta.json, and nothing optional is written', () => {
  const f = scored(raw([caught('p1-auth-guard')]));
  assert.deepEqual(
    { ...f, outcomes: undefined },
    {
      schema: 1,
      suite: 'planted-pr',
      commit: HEAD,
      event: 'pull_request',
      ref: 'KaneNguyen03/some-branch',
      started: '2026-12-03T10:15:00Z',
      run: 47151979968,
      attempt: 1,
      pull_requests: [47],
      source: SOURCE,
      cases: 1,
      passed: 1,
      failed: 0,
      outcomes: undefined,
    },
  );
  for (const key of ['metrics', 'subject', 'allure_report']) assert.equal(key in f, false, key);
});
test('the three shapes of the raw file: six keys, no redefined, no redefined and no notes', () => {
  const rows = [caught('p1-auth-guard'), { id: 'p2-x', result: 'STALE', detail: 'no apply' }];
  const six = raw(rows);
  const five = without(six, 'redefined');
  const four = without(five, 'notes');
  const [a, b, c] = [six, five, four].map((f) => scored(f));
  assert.deepEqual(Object.keys(five).length, 5);
  assert.deepEqual(Object.keys(four).length, 4);
  assert.deepEqual(b, a);
  assert.deepEqual(c, a);
  assert.deepEqual(counts(a), [2, 1, 1]);
});
test('each artifact name fixes its tier and suite', () => {
  assert.equal(scored(raw([caught('a')], 'v1'), 'planted-defects-v1').suite, 'planted-v1');
  assert.equal(scored(raw([caught('a')], 'db'), 'planted-defects-db').suite, 'planted-db');
});
test('NOT_REWRITTEN is a runner result: scored as failed, not refused', () => {
  const f = scored(raw([{ id: 'a', result: 'NOT_REWRITTEN', detail: 'x' }]));
  assert.deepEqual(counts(f), [1, 0, 1]);
});

const refuses = (file, artifact, pattern) => assert.throws(() => score(file, artifact), pattern);
test('refused: an id outside [a-z0-9-]+ (a | in it)', () =>
  refuses(raw([caught('p1-ok'), caught('p2|forged')]), undefined, /row 1 has id "p2\|forged"/));
test('refused: an id outside [a-z0-9-]+ (upper case)', () =>
  refuses(raw([caught('P1-Auth')]), undefined, /row 0 has id "P1-Auth"/));
test('refused: a result outside the runner values', () =>
  refuses(raw([{ id: 'p1', result: 'PASSED', evidence: '' }]), undefined, /result "PASSED"/));
test('refused: a tier that is not the one its artifact fixes (v1 under planted-defects)', () =>
  refuses(raw([caught('a')], 'v1'), 'planted-defects', /tier "v1" is not pr/));
test('refused: a tier outside pr, v1 and db', () =>
  refuses(raw([caught('a')], 'prod'), 'planted-defects-db', /tier "prod" is not db/));
test('refused: a raw file with no tier', () => {
  refuses(without(raw([caught('a')]), 'tier'), 'planted-defects-v1', /tier undefined is not v1/);
});

test('a lone surrogate in evidence is stored as well-formed text', () => {
  const f = scored(raw([caught('p1-lone-surrogate', 'FAIL \ud800 x')]));
  assert.equal(outcomeOf(f, 'p1-lone-surrogate').detail.isWellFormed(), true);
  assert.equal(JSON.stringify(f).includes('\\ud800'), false);
});

const ACTIONS_LITERAL = {
  schema: 1,
  suite: 'planted-pr',
  commit: '68e68f1c6a59a4c281a4ac4ad74b5220f3c7313c',
  event: 'pull_request',
  ref: 'KaneNguyen03/some-branch',
  started: '2026-12-03T10:15:00Z',
  run: 47151979968,
  attempt: 1,
  pull_requests: [47],
  source:
    'ci/2026-12-03/planted-defects-47151979968-1-68e68f1/reports/planted-defects/results.json',
  cases: 2,
  passed: 1,
  failed: 1,
  outcomes: [
    { id: 'p1-auth-guard', outcome: 'passed', detail: 'CAUGHT FAIL |unit| a > b' },
    { id: 'p2-price-floor', outcome: 'failed', detail: 'STALE the defect no longer applies' },
  ],
};
const SERVER_LITERAL = {
  schema: 1,
  suite: 'review',
  commit: '3385500dab05bda7e9c585a8d29b35f385f9c801',
  event: 'manual',
  ref: 'main',
  started: '2026-12-10T08:00:00Z',
  cases: 1,
  passed: 0,
  failed: 1,
  outcomes: [{ id: 'r1-missing-guard', outcome: 'failed', detail: 'the finding was not reported' }],
  metrics: { recall: 0.5 },
  subject: { model: 'm', skill: 'abc1234' },
};
const SERVER_WITH_ALLURE = { ...SERVER_LITERAL, allure_report: 'poke-life-selftest report 1' };
const valid = (o) => assert.equal(isValidResults(o), true);
const invalid = (o) => assert.equal(isValidResults(o), false);

test('check accepts the Actions-shape literal', () => valid(ACTIONS_LITERAL));
test('check accepts the server-shape literal', () => valid(SERVER_LITERAL));
test('check accepts a server-shape literal with allure_report poke-life-selftest report 1', () =>
  valid(SERVER_WITH_ALLURE));
test('check accepts every file scored in these tests, and none has allure_report', () => {
  assert.ok(written.length > 15);
  for (const f of written) {
    valid(f);
    assert.equal('allure_report' in f, false);
  }
});
const rejects = (name, make) => test(`check rejects ${name}`, () => invalid(make()));
rejects('a file with no schema', () => without(ACTIONS_LITERAL, 'schema'));
rejects('schema: 2', () => ({ ...ACTIONS_LITERAL, schema: 2 }));
rejects('a suite outside [a-z0-9-]+', () => ({ ...ACTIONS_LITERAL, suite: 'planted_pr' }));
rejects('an outcome id outside [a-z0-9-]+', () => {
  const f = structuredClone(ACTIONS_LITERAL);
  f.outcomes[0].id = 'p1|x';
  return f;
});
rejects('an outcome other than passed or failed', () => {
  const f = structuredClone(ACTIONS_LITERAL);
  f.outcomes[1].outcome = 'STALE';
  return f;
});
rejects('cases different from the number of outcomes', () => ({
  ...ACTIONS_LITERAL,
  cases: 3,
  failed: 2,
}));
rejects('passed + failed different from cases', () => ({ ...ACTIONS_LITERAL, failed: 2 }));
rejects('passed different from the number of passed outcomes', () => ({
  ...ACTIONS_LITERAL,
  passed: 2,
  failed: 0,
}));
rejects('a commit that is not 40 hex characters', () => ({
  ...ACTIONS_LITERAL,
  commit: '68e68f1',
}));
rejects('a file with event push and no source', () =>
  without({ ...ACTIONS_LITERAL, event: 'push' }, 'source'),
);
rejects('a file with event manual that has run', () => ({ ...SERVER_LITERAL, run: 1 }));
rejects('a metrics that is a string', () => ({ ...SERVER_LITERAL, metrics: 'recall 0.5' }));
rejects('a subject that is an array', () => ({ ...SERVER_LITERAL, subject: ['m'] }));
rejects('allure_report with text after the number (poke-life report 3/x)', () => ({
  ...SERVER_LITERAL,
  allure_report: 'poke-life report 3/x',
}));
rejects('allure_report with text before the project (x/poke-life report 3)', () => ({
  ...SERVER_LITERAL,
  allure_report: 'x/poke-life report 3',
}));
rejects('allure_report with a . in the project (a.b report 3)', () => ({
  ...SERVER_LITERAL,
  allure_report: 'a.b report 3',
}));
rejects('allure_report with no number (poke-life report)', () => ({
  ...SERVER_LITERAL,
  allure_report: 'poke-life report',
}));
rejects('an empty allure_report', () => ({ ...SERVER_LITERAL, allure_report: '' }));
rejects('an unknown top-level key', () => ({
  ...SERVER_LITERAL,
  report_link: 'https://example.invalid/report/3',
}));
rejects('a misspelt allure_report key', () => ({
  ...SERVER_LITERAL,
  allureReport: 'https://example.invalid/report/3',
}));
rejects('an unknown key in an outcome', () => ({
  ...ACTIONS_LITERAL,
  outcomes: [{ ...ACTIONS_LITERAL.outcomes[0], link: 'x' }, ACTIONS_LITERAL.outcomes[1]],
}));
for (const key of ['source', 'attempt', 'pull_requests'])
  rejects(`a file with event manual that has ${key}`, () => ({
    ...SERVER_LITERAL,
    [key]: ACTIONS_LITERAL[key],
  }));
rejects('a metrics that is null', () => ({ ...SERVER_LITERAL, metrics: null }));
rejects('an event outside [a-z_]+', () => ({ ...ACTIONS_LITERAL, event: 'pull-request' }));
for (const key of ['pull_requests', 'run', 'attempt'])
  rejects(`an Actions-shape file with no ${key}`, () => without(ACTIONS_LITERAL, key));

const base = mkdtempSync(join(tmpdir(), 'eval-results-'));
let runs = 0;
const runDir = (meta, files) => {
  const dir = join(base, `run-${++runs}`);
  mkdirSync(dir);
  writeFileSync(join(dir, 'meta.json'), JSON.stringify(meta));
  for (const [rel, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), typeof content === 'string' ? content : JSON.stringify(content));
  }
  return dir;
};
const cli = (dir) => {
  const evals = join(dir, 'evals-out');
  const r = spawnSync(process.execPath, [SCRIPT, dir, CI, evals], { encoding: 'utf8' });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr, evals };
};
const FOLDER = '20261203T101500Z-47151979968-1-68e68f1';
const planted = (tier, rows = [caught('p1-auth-guard')]) => raw(rows, tier);

test('the command line writes one folder per tier file, named for the run, and prints each', () => {
  const r = cli(
    runDir(META, {
      'reports/planted-defects/results.json': planted('pr'),
      'reports/planted-defects-v1/results.json': planted('v1'),
      'reports/planted-defects-db/results.json': planted('db'),
    }),
  );
  assert.equal(r.status, 0, r.stderr);
  const dests = ['planted-pr', 'planted-v1', 'planted-db'].map((s) => `evals/${s}/${FOLDER}`);
  assert.deepEqual(r.stdout.trim().split('\n'), dests);
  for (const d of dests) {
    const f = JSON.parse(readFileSync(join(r.evals, d, 'results.json'), 'utf8'));
    written.push(f);
    valid(f);
    assert.equal(f.commit, HEAD);
  }
  const v1 = JSON.parse(readFileSync(join(r.evals, dests[1], 'results.json'), 'utf8'));
  assert.equal(v1.source, `${CI}/reports/planted-defects-v1/results.json`);
});
test('a missing tier gives no folder: a run with pr and v1 only writes two', () => {
  const r = cli(
    runDir(META, {
      'reports/planted-defects/results.json': planted('pr'),
      'reports/planted-defects-v1/results.json': planted('v1'),
    }),
  );
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(r.stdout.trim().split('\n'), [
    `evals/planted-pr/${FOLDER}`,
    `evals/planted-v1/${FOLDER}`,
  ]);
  assert.equal(existsSync(join(r.evals, 'evals/planted-db')), false);
});
test('a planted run with no planted file exits 0 with no folder', () => {
  const r = cli(runDir(META, { 'artifacts-none.txt': 'no artifacts in this run\n' }));
  assert.deepEqual([r.status, r.stdout, existsSync(r.evals)], [0, '', false]);
});
test('one refused file beside valid ones: exit 1 and no folder for any tier', () => {
  const r = cli(
    runDir(META, {
      'reports/planted-defects/results.json': planted('pr'),
      'reports/planted-defects-v1/results.json': planted('v1', [caught('p1|x')]),
    }),
  );
  assert.deepEqual([r.status, r.stdout, existsSync(r.evals)], [1, '', false]);
  assert.match(r.stderr, /refused, no eval folder is written for this run: .*"p1\|x"/);
});
test('a raw file that is not JSON is refused', () => {
  const r = cli(runDir(META, { 'reports/planted-defects/results.json': '{"tier":' }));
  assert.deepEqual([r.status, existsSync(r.evals)], [1, false]);
});
const CI_META = { ...META, workflow: 'CI' };
test('a CI run with JUnit and coverage reports exits 0 with no folder', () => {
  const r = cli(
    runDir(CI_META, {
      'reports/test-reports/junit.xml': '<testsuites tests="1" failures="0"/>',
      'reports/test-reports/coverage-summary.json': { total: {} },
    }),
  );
  assert.deepEqual([r.status, r.stdout, existsSync(r.evals)], [0, '', false]);
});
test('a CI run holding reports/x/results.json exits 0 with no folder', () => {
  const r = cli(runDir(CI_META, { 'reports/x/results.json': { anything: ['|'] } }));
  assert.deepEqual([r.status, r.stdout, existsSync(r.evals)], [0, '', false]);
});
test('a CI run holding a planted artifact name is not scored either', () => {
  const r = cli(runDir(CI_META, { 'reports/planted-defects/results.json': { tier: 'x' } }));
  assert.deepEqual([r.status, r.stdout, existsSync(r.evals)], [0, '', false]);
});
test('a planted run with another results.json ignores it', () => {
  const r = cli(runDir(META, { 'reports/x/results.json': { tier: 'pr', results: 'no' } }));
  assert.deepEqual([r.status, r.stdout, existsSync(r.evals)], [0, '', false]);
});
test('no arguments: usage and exit 2', () => {
  const r = spawnSync(process.execPath, [SCRIPT], { encoding: 'utf8' });
  assert.deepEqual(
    [r.status, r.stderr.trim()],
    [2, 'usage: node scripts/qa/eval-results.mjs <run-dir> <ci-path> <evals-dir>'],
  );
});
rmSync(base, { recursive: true, force: true });

console.log(`eval-results unit tests: ${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
