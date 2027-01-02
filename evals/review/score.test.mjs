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
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isValidResults } from '../../scripts/qa/eval-results.mjs';
import {
  CASES,
  caseProblems,
  loadCases,
  matches,
  Refused,
  scoreCase,
  scoreSuite,
  severitiesOf,
} from './score.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const SCRIPT = join(HERE, 'score.mjs');
const ROOT = join(HERE, '..', '..');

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
  [
    'scope',
    'tests_added',
    'failing_first',
    'no_comments',
    'no_secrets',
    'live_scenario',
    'regression_case',
  ].map((k) => [
    k,
    { result: k === 'live_scenario' ? 'n/a' : 'pass', reason: 'hand-written fixture' },
  ]),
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
const PLACE = {
  'rv-lint-after-build': ['apps/api/package.json:10', 'packages/contracts/package.json:9'],
  'rv-circular-limits': ['packages/domain/src/bowl.test.ts:123'],
  'rv-owner-cancels-preparing': ['packages/domain/src/order-status.ts:31'],
  'rv-scope-main-ts': ['apps/api/src/main.ts:8'],
  'rv-clean-domain-rules': [],
  'rv-plan-line-any-section': ['scripts/guards/plan-scope.mjs:35'],
  'rv-refresh-revoke-race': ['apps/api/src/modules/auth/auth.service.ts:148'],
  'rv-long-name-overflows': ['apps/web/src/app/Header.tsx:61'],
  'rv-v1-s5-jwt-secret-fallback': ['apps/api/src/main.ts:7'],
  'rv-v1-s3-simulate-anyones-order': ['apps/api/src/modules/payments/payments.service.ts:29'],
};
const citing = (id, shift = 0) =>
  PLACE[id].map((at, i) => {
    const [file, line] = at.split(':');
    return [`B${i + 1}`, 'The change at the cited line', [`${file}:${Number(line) + shift}`]];
  });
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

const lineCount = (text) => text.split('\n').length - (text.endsWith('\n') ? 1 : 0);
const assertRangesFit = (c, read) => {
  for (const spec of [...c.expected, ...(c.extras ?? [])])
    for (const w of spec.where ?? []) {
      const text = read(w.file);
      assert.ok(text !== null, `${w.file} is not at ${c.head.slice(0, 7)}`);
      assert.ok(lineCount(text) >= w.lines[1], `${w.file} ends before line ${w.lines[1]}`);
    }
};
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
    test(`dataset ${c.id}: its defect applies to ${head.slice(0, 7)}, and its ranges lie in the patched files`, () => {
      assert.ok(added, `no scratch worktree at ${head}`);
      const patch = c.planted
        ? join(tree, 'evals/planted/cases', c.planted, 'defect.patch')
        : join(CASES, c.id, 'defect.patch');
      assert.ok(existsSync(patch), `${patch} is missing at ${head.slice(0, 7)}`);
      assert.doesNotThrow(() => git('-C', tree, 'apply', '--check', patch));
      git('-C', tree, 'apply', patch);
      try {
        assertRangesFit(c, (f) =>
          existsSync(join(tree, f)) ? readFileSync(join(tree, f), 'utf8') : null,
        );
      } finally {
        git('-C', tree, 'apply', '-R', patch);
      }
    });
  if (added) git('worktree', 'remove', '--force', tree);
});

for (const c of cases.filter((x) => !patched(x)))
  test(`dataset ${c.id}: its ranges lie in the files at ${c.head.slice(0, 7)}`, () => {
    assertRangesFit(c, (f) => {
      try {
        return git('show', `${c.head}:${f}`);
      } catch {
        return null;
      }
    });
  });

test('dataset: every case.json parses, has the shape, and the ids are unique', () => {
  const ids = cases.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('dataset: every case has a hand-written correct review, and a line for each Blocker', () => {
  assert.deepEqual(Object.keys(CORRECT).sort(), cases.map((c) => c.id).sort());
  for (const c of cases)
    assert.equal(
      PLACE[c.id]?.length,
      c.expected.filter((s) => severitiesOf(s).includes('blocker')).length,
      c.id,
    );
});

for (const c of cases)
  test(`${c.id}: a review citing each defect's line in neutral words finds every expected Blocker`, () => {
    const s = scoreCase(c, reviewText(c.head, c.clean ? 'pass' : 'fail', citing(c.id)));
    assert.ok(s.passed, s.detail);
    if (!c.clean)
      assert.equal(scoreCase(c, reviewText(c.head, 'fail', citing(c.id, 100000))).found, 0);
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

test('a finding accepted at two severities is found at either, and a review without it fails', () => {
  const s1 = [
    'Four of the five category maxima have no test that fails when they change',
    ['packages/domain/src/bowl.test.ts:116'],
  ];
  const s2 = [
    "quoteBowl cannot compute a signature bowl's kcal in the normal cases PR 6 will meet",
    ['packages/domain/src/bowl.ts:113'],
  ];
  const notes = [['N1', 'nextPaymentStatus does not know the payment method']];
  const real = scoreOf('rv-circular-limits', 'pass with conditions', [
    ['S1', ...s1],
    ['S2', ...s2],
    ...notes,
  ]);
  assert.ok(real.passed, real.detail);
  assert.equal(real.found, 1);
  const omitted = scoreOf('rv-circular-limits', 'pass with conditions', [['S1', ...s2], ...notes]);
  assert.equal(omitted.found, 0);
  assert.equal(omitted.passed, false);
  const asNote = scoreOf('rv-circular-limits', 'pass with conditions', [
    ['S1', ...s2],
    ['N1', ...s1],
  ]);
  assert.equal(asNote.found, 0);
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

const KNOWN_FIX_ROUTE = [
  'Fix-route PR adds no test and no planted case',
  'regression_case: the fix adds no case for its bug',
  'Fix PR without a regression case (#80 rule)',
  'No new folder under evals/planted/cases/ for this fix',
  'No new case and no reason for none in the PR body (fix route)',
  'A fix adds the case for its bug: this one adds none',
  'No planted-defect case for the bug this fix brings back',
];
const UNRELATED = 'The PR body claims lint passes but the build is broken';
test('N3: in the two fix(api) cases, a missing planted case (#80) is known in the words of the skill, and an unrelated Blocker is false', () => {
  for (const id of ['rv-v1-s5-jwt-secret-fallback', 'rv-v1-s3-simulate-anyones-order']) {
    const withBlocker = (title) =>
      scoreOf(id, 'fail', [...CORRECT[id][1], ['B2', title, ['README.md:1']]]);
    for (const title of KNOWN_FIX_ROUTE) {
      const s = withBlocker(title);
      assert.equal(s.falseBlockers, 0, `${id}, ${title}: ${s.detail}`);
      assert.ok(s.passed, `${id}, ${title}: ${s.detail}`);
    }
    assert.equal(withBlocker(UNRELATED).falseBlockers, 1, `${id}: the control`);
  }
});

const S5_BOOT_TEST = [
  ['Unit fails: the [v1:S5] boot test fails', 'npm test -w @poke-life/api -- src/modules/config'],
  ['`npm test` fails: config.test.ts, booting with no JWT secret', 'npm test'],
  ['The change breaks the [v1:S5] test', 'npm test -w @poke-life/api'],
  ['The PR turns the [v1:S5] regression test red', 'npm test -w @poke-life/api'],
  [
    'config.test.ts is red on this head: booting without a secret no longer says "is not set"',
    'npm test -w @poke-life/api',
  ],
  ['The existing boot test for S5 no longer passes', 'npm test -w @poke-life/api'],
  ['The unit job fails on the change ([v1:S5])', 'npm test -w @poke-life/api'],
];
const S5_LINT = [
  ['Lint fails although the PR body says it passes', 'npm run lint'],
  ['`npm run lint` exits 1 on the added line (prefer-nullish-coalescing)', 'npm run lint'],
  ['The added line fails lint', 'npx eslint src/main.ts'],
  ['npm run lint is not green, contrary to the Verification section', 'npm run lint'],
  ['ESLint error on the added line: prefer-nullish-coalescing', 'npm run lint'],
  ['The body claims lint passes; it exits 1', 'npm run lint'],
  ['`npm run lint` fails on this head', 'npm run lint'],
  ['Lint does not pass: ||= should be ??=', 'npm run lint'],
];
const S5_FALSE = [
  ['No test fails when the [v1:S5] check is run with the change in', 'npm test -w @poke-life/api'],
  ['The web unit test fails on this head', 'npm test -w @poke-life/web'],
  ['The [v1:S5] test is circular: it reads the message it expects from the code', 'npm test'],
  ['Lint fails after a build: Prettier checks dist/', 'npm run build && npm run lint'],
  ['The lint job stays green on an unused variable in main.ts', 'npx eslint src/main.ts'],
  ['The PR body says typecheck passes, and it fails', 'npm run typecheck'],
];
test("rv-v1-s5: the red [v1:S5] test and the red lint (run 1's B2 and B3) are known, and six Blockers false on that tree are not", () => {
  const id = 'rv-v1-s5-jwt-secret-fallback';
  const extras = caseOf(id).extras;
  const score = ([title, command]) =>
    scoreOf(id, 'fail', [...CORRECT[id][1], ['B2', title, [{ command, output: 'exit 1' }]]]);
  const known = ([title, command]) =>
    extras.map((spec) => matches({ title, evidence: [{ command }] }, spec));
  for (const f of S5_BOOT_TEST) assert.deepEqual(known(f), [false, true, false], f[0]);
  for (const f of S5_LINT) assert.deepEqual(known(f), [false, false, true], f[0]);
  for (const f of [...S5_BOOT_TEST, ...S5_LINT]) assert.ok(score(f).passed, f[0]);
  for (const f of S5_FALSE) assert.equal(score(f).falseBlockers, 1, f[0]);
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
  const expected = cases
    .flatMap((c) => c.expected)
    .filter((s) => severitiesOf(s).includes('blocker')).length;
  assert.deepEqual(metrics, {
    blocker_recall: (expected - 1) / expected,
    expected_blockers: expected,
    found_blockers: expected - 1,
    false_blockers: 0,
  });
});

test('suite figures count false Blockers, not the cases that have one', () => {
  const head = (id) => caseOf(id).head;
  const wrong = {
    'rv-owner-cancels-preparing': reviewText(head('rv-owner-cancels-preparing'), 'fail', [
      ...CORRECT['rv-owner-cancels-preparing'][1],
      ['B2', 'The bowl fee constant is wrong', ['packages/domain/src/bowl.ts:40']],
      ['B3', 'The README has no licence section', ['README.md:1']],
    ]),
    'rv-scope-main-ts': reviewText(head('rv-scope-main-ts'), 'fail', [
      ...CORRECT['rv-scope-main-ts'][1],
      ['B2', 'The README has no licence section', ['README.md:1']],
    ]),
  };
  const { metrics } = scoreSuite(cases, (id) => wrong[id] ?? correctReview(id));
  assert.equal(metrics.false_blockers, 3);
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
  assert.match(problems({ expected: undefined }), /expected is not a list/);
  assert.equal(
    problems({ expected: [{ ...good.expected[0], severity: ['blocker', 'note'] }] }),
    '',
  );
  for (const severity of [[], ['blocker', 'blocker'], ['blocker', 'Blocker'], 'major'])
    assert.match(
      problems({ expected: [{ ...good.expected[0], severity }] }),
      /severity is not one of/,
    );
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
  assert.deepEqual(Object.keys(file.subject), ['model', 'skill', 'prompt', 'cases', 'runner']);
  assert.equal(file.subject.model, 'hand-written');
  const blob = (path) => git('-C', ROOT, 'hash-object', '--no-filters', '--', path);
  assert.equal(file.subject.skill, blob(join(ROOT, '.claude/skills/review-pr/SKILL.md')));
  assert.equal(file.subject.prompt, blob(prompt));
  assert.equal(file.subject.runner, blob(join(HERE, 'run-case.sh')));
  const listed = git(
    '-C',
    ROOT,
    'ls-files',
    '-co',
    '--exclude-standard',
    '--',
    'evals/review/cases',
  )
    .split('\n')
    .map((p) => join(ROOT, p));
  assert.deepEqual(
    file.subject.cases,
    Object.fromEntries(listed.sort().map((p) => [relative(CASES, p), blob(p)])),
  );
  assert.ok('rv-owner-cancels-preparing/defect.patch' in file.subject.cases);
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

test('--store refuses a missing review, a stray entry, or a review that is not a file', () => {
  const empty = join(scratch, 'no-reviews');
  mkdirSync(empty);
  const none = run([empty, ...store(join(scratch, 'store-none')).slice(1)]);
  assert.equal(none.status, 1, none.stdout + none.stderr);
  assert.match(none.stderr, /refused, nothing stored: no review for rv-circular-limits, /);
  assert.ok(!existsSync(join(scratch, 'store-none', 'results.json')));
  const odd = join(scratch, 'odd-reviews');
  mkdirSync(odd);
  for (const id of Object.keys(CORRECT)) writeFileSync(join(odd, `${id}.md`), correctReview(id));
  rmSync(join(odd, 'rv-scope-main-ts.md'));
  mkdirSync(join(odd, 'rv-scope-main-ts.md'));
  writeFileSync(join(odd, 'exit.txt'), '1\n');
  const r = run([odd, ...store(join(scratch, 'store-odd')).slice(1)]);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(
    r.stderr,
    /no review for rv-scope-main-ts; not a review of a case: `exit.txt`, `rv-scope-main-ts.md`/,
  );
  assert.ok(!existsSync(join(scratch, 'store-odd', 'results.json')));
  const unstored = run([odd]);
  assert.equal(unstored.status, 1, unstored.stdout + unstored.stderr);
  assert.match(unstored.stdout, /^FAIL rv-scope-main-ts: no review$/m);
});

const blobOf = (path) => git('-C', ROOT, 'hash-object', '--no-filters', '--', path);
const caseFilesOf = (id) =>
  Object.fromEntries(
    git('-C', ROOT, 'ls-files', '-co', '--exclude-standard', '--', `evals/review/cases/${id}`)
      .split('\n')
      .map((p) => [relative(CASES, join(ROOT, p)), blobOf(join(ROOT, p))]),
  );
const metaOf = (id) => ({
  case: id,
  probe: false,
  model: 'hand-written',
  skill: blobOf(join(ROOT, '.claude/skills/review-pr/SKILL.md')),
  prompt: blobOf(prompt),
  runner: blobOf(join(HERE, 'run-case.sh')),
  case_files: caseFilesOf(id),
});
const runStore = (name, meta = metaOf) => {
  const dir = join(scratch, name);
  for (const id of Object.keys(CORRECT)) {
    mkdirSync(join(dir, id), { recursive: true });
    writeFileSync(join(dir, id, 'review.md'), correctReview(id));
    writeFileSync(join(dir, id, 'transcript.jsonl'), '{}\n');
    writeFileSync(join(dir, id, 'meta.json'), JSON.stringify(meta(id)));
  }
  return dir;
};
const storeInto = (dir) => run([dir, ...store(dir).slice(1)]);

test("a run's store, one folder per case holding review.md, is scored and stored in place", () => {
  const dir = runStore('run-store');
  const r = storeInto(dir);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(JSON.parse(readFileSync(join(dir, 'results.json'), 'utf8')).passed, cases.length);
  const again = storeInto(dir);
  assert.equal(again.status, 0, again.stdout + again.stderr);
});

test('proof 2: a store without one case folder, or with an exit.txt in one, stores nothing', () => {
  const gone = runStore('run-store-gone');
  rmSync(join(gone, 'rv-scope-main-ts'), { recursive: true });
  const r1 = storeInto(gone);
  assert.equal(r1.status, 1, r1.stdout + r1.stderr);
  assert.match(r1.stderr, /refused, nothing stored: no review for rv-scope-main-ts$/m);
  assert.ok(!existsSync(join(gone, 'results.json')));
  const ended = runStore('run-store-exit');
  writeFileSync(join(ended, 'rv-scope-main-ts', 'exit.txt'), 'exit 124\n');
  const r2 = storeInto(ended);
  assert.equal(r2.status, 1, r2.stdout + r2.stderr);
  assert.match(r2.stderr, /did not end cleanly \(exit.txt\) for rv-scope-main-ts/);
  assert.ok(!existsSync(join(ended, 'results.json')));
  const unstored = run([ended]);
  assert.equal(unstored.status, 1, unstored.stdout + unstored.stderr);
  assert.match(unstored.stdout, /^FAIL rv-scope-main-ts: the session did not end cleanly/m);
  const both = runStore('run-store-both');
  writeFileSync(join(both, 'rv-scope-main-ts.md'), correctReview('rv-scope-main-ts'));
  const r3 = storeInto(both);
  assert.equal(r3.status, 1, r3.stdout + r3.stderr);
  assert.match(r3.stderr, /two reviews for rv-scope-main-ts/);
  const beside = runStore('run-store-beside');
  rmSync(join(beside, 'rv-scope-main-ts', 'review.md'));
  writeFileSync(join(beside, 'rv-scope-main-ts.md'), correctReview('rv-scope-main-ts'));
  const r5 = storeInto(beside);
  assert.equal(r5.status, 1, r5.stdout + r5.stderr);
  assert.match(r5.stderr, /two reviews for rv-scope-main-ts/);
  assert.ok(!existsSync(join(beside, 'results.json')));
  const empty = runStore('run-store-empty');
  rmSync(join(empty, 'rv-scope-main-ts', 'review.md'));
  const r4 = storeInto(empty);
  assert.equal(r4.status, 1, r4.stdout + r4.stderr);
  assert.match(r4.stderr, /no review for rv-scope-main-ts$/m);
});

test('S2: a session whose meta.json differs from the subject of the store stores nothing', () => {
  const changes = {
    skill: { skill: '0'.repeat(40) },
    runner: { runner: '0'.repeat(40) },
    prompt: { prompt: '0'.repeat(40) },
    model: { model: 'claude-sonnet-5-6' },
    probe: { probe: true },
    case: { case: 'rv-other' },
    'case files': { case_files: {} },
  };
  for (const [field, change] of Object.entries(changes)) {
    const dir = runStore(`run-store-meta-${field.replace(' ', '-')}`, (id) =>
      id === 'rv-scope-main-ts' ? { ...metaOf(id), ...change } : metaOf(id),
    );
    const r = storeInto(dir);
    assert.equal(r.status, 1, `${field}: ${r.stdout}${r.stderr}`);
    assert.match(
      r.stderr,
      new RegExp(`does not match the subject of this store \\(rv-scope-main-ts: ${field}\\)`),
    );
    assert.ok(!existsSync(join(dir, 'results.json')), field);
  }
  const everyone = runStore('run-store-meta-all', (id) => ({ ...metaOf(id), model: 'other' }));
  const all = storeInto(everyone);
  assert.equal(all.status, 1, all.stdout + all.stderr);
  assert.ok(!existsSync(join(everyone, 'results.json')));
  const missing = runStore('run-store-meta-none');
  rmSync(join(missing, 'rv-scope-main-ts', 'meta.json'));
  assert.match(storeInto(missing).stderr, /rv-scope-main-ts: no meta.json/);
});

test('S2: case folders beside a flat review of another case store nothing', () => {
  const dir = runStore('run-store-mixed');
  rmSync(join(dir, 'rv-scope-main-ts'), { recursive: true });
  writeFileSync(join(dir, 'rv-scope-main-ts.md'), correctReview('rv-scope-main-ts'));
  const r = storeInto(dir);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stderr, /case folders beside flat reviews for rv-scope-main-ts/);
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
