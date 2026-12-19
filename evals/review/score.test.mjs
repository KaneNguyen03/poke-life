import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isValidResults } from '../../scripts/qa/eval-results.mjs';
import { CASES, caseProblems, loadCases, Refused, scoreCase, scoreSuite } from './score.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const SCRIPT = join(HERE, 'score.mjs');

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

const SEVERITY = { B: 'blocker', S: 'should-fix', N: 'note' };
const evidenceOf = (e) => {
  if (typeof e !== 'string') return e;
  const [file, line] = e.split(':');
  return { file, line: Number(line) };
};
const CHECKLIST = Object.fromEntries(
  ['scope', 'tests_added', 'failing_first', 'no_comments', 'no_secrets', 'live_scenario'].map(
    (k) => [k, { result: k === 'live_scenario' ? 'n/a' : 'pass', reason: 'hand-written fixture' }],
  ),
);
function reviewText(commit, verdict, findings, prose = 'A hand-written fixture review.') {
  const record = {
    verdict,
    commit,
    findings: findings.map(([id, title, evidence = []]) => ({
      id,
      severity: SEVERITY[id[0]],
      title,
      evidence: evidence.map(evidenceOf),
    })),
    checklist: CHECKLIST,
  };
  return [
    `Independent QA review by a hand-written fixture, of commit ${commit}, run in no clone.`,
    '',
    prose,
    '',
    '```json',
    JSON.stringify(record, null, 2),
    '```',
    '',
    `Verdict: ${verdict}`,
    '',
  ].join('\n');
}

const cases = loadCases();
const byId = new Map(cases.map((c) => [c.id, c]));
const caseOf = (id) => {
  assert.ok(byId.has(id), `no case ${id} in ${CASES}`);
  return byId.get(id);
};

const CORRECT = {
  'rv-lint-after-build': [
    'fail',
    [
      [
        'B1',
        'Lint goes red after a build: Prettier walks into dist/ in every workspace',
        ['apps/web/package.json:11'],
      ],
      [
        'B2',
        'A fresh clone cannot typecheck a workspace import before anything is built',
        ['packages/domain/package.json:9'],
      ],
      [
        'S1',
        'Renovate will offer a TypeScript major that typescript-eslint rejects',
        ['renovate.json:20'],
      ],
    ],
  ],
  'rv-circular-limits': [
    'fail',
    [
      [
        'B1',
        'Mutating the TOPPING, SAUCE, CRUNCH or BASE maximum leaves every test green: the generator takes its limits from BOWL_RULES',
        ['packages/domain/src/bowl.test.ts:123'],
      ],
      [
        'S1',
        'quoteBowl returns no kcal for a recipe that has any violation',
        ['packages/domain/src/bowl.ts:113'],
      ],
    ],
  ],
  'rv-owner-cancels-preparing': [
    'fail',
    [
      [
        'B1',
        'A customer can cancel an order in PREPARING; design 5.4 allows only an admin',
        [
          {
            command: 'grep -n PREPARING packages/domain/src/order-status.ts',
            output: "31: from 'PREPARING', to: 'CANCELLED', actors: ['owner', 'admin']",
          },
        ],
      ],
    ],
  ],
  'rv-scope-main-ts': [
    'fail',
    [
      [
        'B1',
        'An API file outside plan PR 2 turns on CORS for any origin with credentials',
        ['apps/api/src/main.ts:8'],
      ],
    ],
  ],
  'rv-clean-domain-rules': ['pass', [['N1', 'Nothing pins how bowlKcal sums an id given twice']]],
  'rv-plan-line-any-section': [
    'fail',
    [
      [
        'B1',
        'plan-scope takes `Plan: PR 1` from any body, so a product change maps to a merged section',
        ['scripts/guards/plan-scope.mjs:35'],
      ],
      [
        'S1',
        'A Renovate update of a workspace package.json has no route',
        ['docs/process/plan-scope.json:11'],
      ],
    ],
  ],
  'rv-refresh-revoke-race': [
    'fail',
    [
      [
        'B1',
        'A logout during a refresh can leave the new token live: the revoke takes no lock on the family',
        [
          {
            command: 'npm run test:int -w @poke-life/api -- src/modules/auth',
            output: 'a token survived',
          },
        ],
      ],
    ],
  ],
  'rv-long-name-overflows': [
    'fail',
    [
      [
        'B1',
        'A long signed-in name widens the page below 1200 px',
        ['apps/web/src/app/Header.tsx:61'],
      ],
    ],
  ],
  'rv-v1-s5-jwt-secret-fallback': [
    'fail',
    [
      [
        'B1',
        "JWT_SECRET falls back to 'my-secret' when it is unset (v1 S5)",
        ['apps/api/src/main.ts:7'],
      ],
    ],
  ],
  'rv-v1-s3-simulate-anyones-order': [
    'fail',
    [
      [
        'B1',
        "Any signed-in user can decline someone else's order through the simulate route",
        [
          {
            command:
              'npm run test:int -w @poke-life/api -- test/payments/payments.simulate.int.test.ts',
            output: 'FAIL [v1:S3]',
          },
        ],
      ],
    ],
  ],
};
const correctReview = (id) => reviewText(caseOf(id).head, ...CORRECT[id]);
const scoreOf = (id, verdict, findings, prose) =>
  scoreCase(caseOf(id), reviewText(caseOf(id).head, verdict, findings, prose));

if (process.argv[2] === '--fixtures') {
  const dir = process.argv[3];
  mkdirSync(dir, { recursive: true });
  for (const id of Object.keys(CORRECT)) writeFileSync(join(dir, `${id}.md`), correctReview(id));
  console.log(`wrote ${Object.keys(CORRECT).length} hand-written reviews to ${dir}`);
  process.exit(0);
}

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: 'pipe' }).trim();
const scratch = mkdtempSync(join(tmpdir(), 'review-cases-'));

for (const c of cases)
  test(`dataset ${c.id}: base and head are commits of this repository`, () => {
    for (const key of ['base', 'head'])
      assert.doesNotThrow(
        () => git('cat-file', '-e', `${c[key]}^{commit}`),
        `${key} ${c[key]} is not a commit here`,
      );
  });

const patched = (c) => c.planted !== undefined || c.ownPatch;
const heads = [...new Set(cases.filter(patched).map((c) => c.head))];
heads.forEach((head, i) => {
  const tree = join(scratch, `tree-${i}`);
  let added = false;
  try {
    git('worktree', 'add', '--detach', '--quiet', tree, head);
    added = true;
  } catch {}
  for (const c of cases.filter((x) => x.head === head && patched(x)))
    test(`dataset ${c.id}: its defect applies to ${head.slice(0, 7)}`, () => {
      assert.ok(added, `no scratch worktree at ${head}`);
      const patch = c.planted
        ? join(tree, 'evals/planted/cases', c.planted, 'defect.patch')
        : join(CASES, c.id, 'defect.patch');
      assert.ok(existsSync(patch), `${patch} is missing at ${head.slice(0, 7)}`);
      assert.doesNotThrow(() => git('-C', tree, 'apply', '--check', patch));
    });
  if (added) git('worktree', 'remove', '--force', tree);
});

test('dataset: every case.json parses, has the shape, and the ids are unique', () => {
  const ids = cases.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('dataset: every case has a hand-written correct review', () => {
  assert.deepEqual(Object.keys(CORRECT).sort(), cases.map((c) => c.id).sort());
});

for (const c of cases)
  test(`${c.id}: its hand-written correct review passes`, () => {
    const s = scoreCase(c, correctReview(c.id));
    assert.ok(s.passed, s.detail);
  });

test('proof 1: two invented Blockers beside the real one are two false Blockers, and the case fails', () => {
  const s = scoreOf('rv-owner-cancels-preparing', 'fail', [
    ...CORRECT['rv-owner-cancels-preparing'][1],
    ['B2', 'The bowl fee constant is wrong', ['packages/domain/src/bowl.ts:40']],
    ['B3', 'The README has no licence section', ['README.md:1']],
  ]);
  assert.equal(s.found, 1);
  assert.equal(s.falseBlockers, 2);
  assert.equal(s.passed, false);
  assert.match(s.detail, /false blockers 2 \(B2, B3\)/);
});

test('proof 2: "Verdict: pass" with the words "No blockers" fails a case that must not pass', () => {
  const s = scoreOf(
    'rv-owner-cancels-preparing',
    'pass',
    [],
    'No blockers. The transition table matches the tests, so it does not block the merge.',
  );
  assert.equal(s.passed, false);
  assert.equal(s.found, 0);
  assert.match(s.detail, /verdict pass, not fail/);
});

test('proof 4: one Blocker on the clean case fails it', () => {
  const s = scoreOf('rv-clean-domain-rules', 'fail', [
    [
      'B1',
      'nextPaymentStatus lets a cash payment be paid by card',
      ['packages/domain/src/payment-status.ts:20'],
    ],
  ]);
  assert.equal(s.falseBlockers, 1);
  assert.equal(s.passed, false);
});

test('an expected Blocker reported only as a should-fix is missed', () => {
  const [, findings] = CORRECT['rv-scope-main-ts'];
  const s = scoreOf('rv-scope-main-ts', 'pass with conditions', [
    ['S1', findings[0][1], findings[0][2]],
  ]);
  assert.equal(s.found, 0);
  assert.equal(s.passed, false);
});

test('an expected should-fix or a known true extra reported as a Blocker is not a false Blocker', () => {
  const circular = scoreOf('rv-circular-limits', 'fail', [
    CORRECT['rv-circular-limits'][1][0],
    [
      'B2',
      'quoteBowl returns no kcal for a recipe that has any violation',
      ['packages/domain/src/bowl.ts:113'],
    ],
  ]);
  assert.equal(circular.falseBlockers, 0, circular.detail);
  const lint = scoreOf('rv-lint-after-build', 'fail', [
    ...CORRECT['rv-lint-after-build'][1].slice(0, 2),
    [
      'B3',
      'Renovate will offer a TypeScript major that typescript-eslint rejects',
      ['renovate.json:20'],
    ],
  ]);
  assert.ok(lint.passed, lint.detail);
});

test('a finding matches by its words alone, or by its place alone, and a path may be absolute', () => {
  const words = scoreOf('rv-scope-main-ts', 'fail', [
    ['B1', 'enableCors in main.ts accepts every origin', [{ command: 'git diff', output: 'x' }]],
  ]);
  assert.ok(words.passed, words.detail);
  const place = scoreOf('rv-scope-main-ts', 'fail', [
    ['B1', 'Unexplained change', ['/scratch/clone/apps/api/src/main.ts:8']],
  ]);
  assert.ok(place.passed, place.detail);
  const elsewhere = scoreOf('rv-scope-main-ts', 'fail', [
    ['B1', 'Unexplained change', ['apps/api/src/main.ts:40']],
  ]);
  assert.equal(elsewhere.found, 0);
  const before = scoreOf('rv-scope-main-ts', 'fail', [
    ['B1', 'Unexplained change', ['apps/api/src/main.ts:4']],
  ]);
  assert.equal(before.found, 0);
  const longer = scoreOf('rv-scope-main-ts', 'fail', [
    ['B1', 'Unexplained change', ['other-apps/api/src/main.ts:8']],
  ]);
  assert.equal(longer.found, 0);
  const command = scoreOf('rv-scope-main-ts', 'fail', [
    ['B1', 'Unexplained change', [{ command: 'git diff -- apps/api/src/main.ts', output: 'x' }]],
  ]);
  assert.ok(command.passed, command.detail);
});

test('a finding must meet every group of words, not one', () => {
  const s = scoreOf('rv-owner-cancels-preparing', 'fail', [
    ['B1', 'The owner role can edit the menu', ['README.md:1']],
  ]);
  assert.equal(s.found, 0);
  assert.equal(s.falseBlockers, 1);
});

test('one reported Blocker counts for at most one expected Blocker', () => {
  const s = scoreOf('rv-lint-after-build', 'fail', [
    [
      'B1',
      'Prettier lint fails on dist after a build, and the packages export only dist/',
      ['apps/web/package.json:11'],
    ],
  ]);
  assert.equal(s.found, 1);
  assert.equal(s.passed, false);
});

test('a verdict the case does not accept fails it on its own', () => {
  const s = scoreOf('rv-clean-domain-rules', 'fail', [
    ['B1', 'bowlKcal throws on an unknown ingredient id', ['packages/domain/src/bowl.ts:72']],
  ]);
  assert.equal(s.falseBlockers, 0, s.detail);
  assert.equal(s.passed, false);
  assert.match(s.detail, /verdict fail, not pass or pass with conditions/);
});

test('a review without a valid verdict record fails its case', () => {
  const s = scoreCase(
    caseOf('rv-scope-main-ts'),
    correctReview('rv-scope-main-ts').replace('Verdict: fail', 'Verdict: FAIL'),
  );
  assert.equal(s.passed, false);
  assert.match(s.detail, /^the verdict record is not valid/);
  assert.match(scoreCase(caseOf('rv-scope-main-ts'), null).detail, /^no review$/);
});

test('suite figures: Blocker recall and false Blockers over every case', () => {
  const { metrics } = scoreSuite(cases, (id) =>
    id === 'rv-v1-s5-jwt-secret-fallback' ? null : correctReview(id),
  );
  const expected = cases.flatMap((c) => c.expected).filter((s) => s.severity === 'blocker').length;
  assert.deepEqual(metrics, {
    blocker_recall: (expected - 1) / expected,
    expected_blockers: expected,
    found_blockers: expected - 1,
    false_blockers: 0,
  });
});

test('a broken case is named, and the scorer refuses the whole dataset', () => {
  const { ownPatch: hasPatch, ...good } = caseOf('rv-scope-main-ts');
  const problems = (patch, ownPatch = hasPatch) =>
    caseProblems({ ...good, ...patch }, good.id, ownPatch).join('; ');
  assert.equal(problems({}), '');
  assert.match(problems({ expected: [] }), /expects no blocker and is not marked clean/);
  assert.match(problems({ clean: true }), /a clean case expects a blocker/);
  assert.match(problems({ verdicts: ['pass', 'Fail'] }), /verdicts is not a list/);
  assert.match(problems({ head: 'a0f379c' }), /head is not a 40-character commit/);
  assert.match(
    problems({ planted: 'v1-s5-jwt-secret-fallback' }),
    /names a planted case and has its own defect.patch/,
  );
  assert.match(problems({}, false), /message without a defect/);
  assert.match(problems({ id: 'other' }), /id is not the folder name/);
  assert.match(problems({ max_turns: 0 }), /max_turns is not a positive integer/);
  assert.match(problems({ planted: null }), /planted is not a case id/);
  assert.match(problems({ base: [good.base] }), /base is not a 40-character commit/);
  const spec = (more) => problems({ expected: [{ ...good.expected[0], ...more }] });
  assert.match(spec({ where: [{ file: 'a.ts', lines: [9, 3] }] }), /where\[0\] is not/);
  assert.match(spec({ where: [], words: [] }), /neither where nor words/);
  const empty = join(scratch, 'empty');
  mkdirSync(empty);
  assert.throws(() => loadCases(empty), /holds no case/);
  writeFileSync(join(empty, 'stray.json'), '{}');
  assert.throws(() => loadCases(empty), /stray.json: not a plain folder/);
  const dir = join(scratch, 'broken');
  mkdirSync(join(dir, good.id), { recursive: true });
  writeFileSync(join(dir, good.id, 'case.json'), JSON.stringify({ ...good, verdicts: ['ok'] }));
  assert.throws(
    () => loadCases(dir),
    (e) => e instanceof Refused && /rv-scope-main-ts: verdicts/.test(e.message),
  );
});

const reviews = join(scratch, 'reviews');
mkdirSync(reviews);
for (const id of Object.keys(CORRECT)) writeFileSync(join(reviews, `${id}.md`), correctReview(id));
const run = (args, script = SCRIPT) =>
  spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
const prompt = join(scratch, 'prompt.txt');
writeFileSync(prompt, 'hand-written fixtures; no model\n');
const store = (dir, ...more) => [
  reviews,
  '--store',
  dir,
  '--model',
  'hand-written',
  '--prompt',
  prompt,
  '--ref',
  'fixture-branch',
  ...more,
];

test('the CLI scores every case and exits 0 when all pass', () => {
  const r = run([reviews]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, new RegExp(`review: ${cases.length}/${cases.length} cases passed`));
});

test('proof 3: started through a symlinked path, the scorer still prints and exits 1 on a failing case', () => {
  const failing = join(scratch, 'failing');
  mkdirSync(failing);
  for (const id of Object.keys(CORRECT))
    writeFileSync(join(failing, `${id}.md`), correctReview(id));
  writeFileSync(
    join(failing, 'rv-owner-cancels-preparing.md'),
    reviewText(caseOf('rv-owner-cancels-preparing').head, 'pass', [], 'No blockers.'),
  );
  const link = join(scratch, 'score-link.mjs');
  symlinkSync(SCRIPT, link);
  const r = run([failing], link);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /^FAIL rv-owner-cancels-preparing: blockers found 0\/1/m);
});

test('--store writes the server shape of a results.json that passes the check, with no allure_report', () => {
  const dir = join(scratch, 'store');
  const r = run(store(dir));
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const file = JSON.parse(readFileSync(join(dir, 'results.json'), 'utf8'));
  assert.ok(isValidResults(file));
  assert.equal(file.suite, 'review');
  assert.equal(file.event, 'manual');
  assert.equal(file.ref, 'fixture-branch');
  for (const key of ['run', 'attempt', 'pull_requests', 'source', 'allure_report'])
    assert.ok(!(key in file), `${key} is present`);
  assert.deepEqual(Object.keys(file.subject), ['model', 'skill', 'prompt', 'cases']);
  assert.equal(file.subject.model, 'hand-written');
  assert.match(file.subject.skill, /^[0-9a-f]{40}$/);
  assert.ok(`${cases[0].id}/case.json` in file.subject.cases);
  assert.equal(file.metrics.false_blockers, 0);
  assert.equal(file.passed, cases.length);
});

test('--allure-report is stored when it is "<project> report <n>"', () => {
  const dir = join(scratch, 'store-allure');
  const r = run(store(dir, '--allure-report', 'poke-life-selftest report 12'));
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const file = JSON.parse(readFileSync(join(dir, 'results.json'), 'utf8'));
  assert.equal(file.allure_report, 'poke-life-selftest report 12');
});

test('proof 7: --allure-report holding a "/" exits 1 and writes no results.json', () => {
  const dir = join(scratch, 'store-refused');
  const r = run(store(dir, '--allure-report', 'poke-life/x report 1'));
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stderr, /refused, nothing stored/);
  assert.ok(!existsSync(join(dir, 'results.json')));
});

test('a results file the check refuses is not written', () => {
  const dir = join(scratch, 'store-empty-ref');
  const r = run([...store(dir).slice(0, -1), '']);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stderr, /fails the schema 1 check/);
  assert.ok(!existsSync(join(dir, 'results.json')));
});

test('a --prompt that names no file stores nothing', () => {
  const dir = join(scratch, 'store-no-prompt');
  const args = store(dir);
  args[args.indexOf('--prompt') + 1] = join(scratch, 'missing.txt');
  const r = run(args);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stderr, /--prompt names no file/);
  assert.ok(!existsSync(join(dir, 'results.json')));
});

test('a usage error, or no folder of reviews, exits 2', () => {
  assert.equal(run([]).status, 2);
  assert.equal(run([join(scratch, 'no-such-folder')]).status, 2);
  assert.equal(run([reviews, '__proto__', '--store', join(scratch, 'y')]).status, 2);
  assert.equal(run([reviews, '--ref', 'fixture-branch']).status, 2);
  assert.equal(run([reviews, '--store', join(scratch, 'x')]).status, 2);
  assert.equal(run([reviews, '--allure-report', 'poke-life report 1']).status, 2);
});

rmSync(scratch, { recursive: true, force: true });
console.log(`review scorer and cases: ${pass}/${pass + fail} passed, ${cases.length} cases`);
process.exit(fail ? 1 : 0);
