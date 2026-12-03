import { strict as assert } from 'node:assert';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import {
  check,
  defaultRoot,
  load,
  MD,
  render,
  run,
  runsTests,
  statusOf,
} from './defect-register.mjs';
import { runChecks } from './v1-checks.mjs';

const real = load();
const tagRule = (cases, tags) =>
  cases.flatMap((k) => {
    const files = tags.get(k.v1) ?? [];
    if (!files.length) return [`${k.id}: no test tagged [v1:${k.v1}]`];
    const re = new RegExp(k.check.catches, 'im');
    const renamed = files.flatMap((f) => {
      const rel = f.replace(/^(apps|packages)\/[^/]+\//, '');
      return [
        ` FAIL  ${rel} > other words [v1:${k.v1}] > other words again`,
        ` FAIL  |unit| ${rel} > other block > other words [v1:${k.v1}]`,
        ` FAIL  ${rel.replace(/[^/]+$/, 'moved.test.ts')} > other words [v1:${k.v1}]`,
      ];
    });
    return renamed.some((line) => re.test(line))
      ? []
      : [`${k.id}: catches ${k.check.catches} matches no renamed title of ${files.join(', ')}`];
  });
const ctxWith = (change) => {
  const ctx = {
    ...real,
    register: structuredClone(real.register),
    cases: structuredClone(real.cases),
  };
  change(ctx);
  return ctx;
};
const entry = (ctx, id) => ctx.register.defects.find((d) => d.id === id);
const problems = (change) => check(ctxWith(change)).problems.join('\n');

const SCRATCH_FILES = [
  'docs/quality/v1-defects.json',
  MD,
  'docs/v1-inventory.md',
  'docs/v2-plan.md',
  'docs/v2-design.md',
  'docs/decisions.md',
  'evals/planted/cases',
  '.github/workflows/ci.yml',
  '.github/workflows/pr-guards.yml',
  'package.json',
  'apps/api/package.json',
  'apps/web/package.json',
  'packages/domain/package.json',
  'packages/contracts/package.json',
  'packages/config/package.json',
  'apps/api/prisma/schema.prisma',
  'apps/api/src',
  'infra/compose.dev.yml',
];
function scratch() {
  const dir = mkdtempSync(join(tmpdir(), 'register-'));
  for (const f of SCRATCH_FILES) {
    mkdirSync(dirname(join(dir, f)), { recursive: true });
    cpSync(join(defaultRoot, f), join(dir, f), { recursive: true });
  }
  return dir;
}
const edit = (dir, f, from, to) => {
  const text = readFileSync(join(dir, f), 'utf8');
  assert.ok(text.includes(from), `${f} lacks ${from}`);
  writeFileSync(join(dir, f), text.replace(from, to));
};

const tests = [
  [
    'the real register passes and its rendering is current',
    () => {
      assert.deepEqual(check(real).problems, []);
      assert.deepEqual(run().problems, []);
    },
  ],
  [
    'the inventory has all 31 defects, through M7 (not only Security)',
    () => {
      assert.equal(real.inventory.length, 31);
      assert.deepEqual(real.inventory.at(-1)[0], 'M7');
      assert.match(
        problems((c) => (c.register.defects = c.register.defects.filter((d) => d.id !== 'M7'))),
        /M7: in the inventory, 0 entries/,
      );
    },
  ],
  [
    'a duplicated, a dropped and an invented entry fail',
    () => {
      assert.match(
        problems((c) => c.register.defects.push({ ...entry(c, 'S1') })),
        /S1: in the inventory, 2 entries/,
      );
      assert.match(
        problems((c) => (c.register.defects = c.register.defects.filter((d) => d.id !== 'S2'))),
        /S2: in the inventory, 0 entries/,
      );
      assert.match(
        problems((c) => c.register.defects.push({ id: 'X9', plan: '1', mustAdd: 'x' })),
        /X9: not a defect/,
      );
    },
  ],
  [
    'status is derived: a written status or an unknown field fails',
    () => {
      assert.match(
        problems((c) => (entry(c, 'S1').status = 'done')),
        /S1: has a status; status is derived/,
      );
      assert.match(
        problems((c) => (entry(c, 'S1').test = { file: 'x', name: 'y' })),
        /S1: unknown field test/,
      );
    },
  ],
  [
    'done only with a planted case: removing the case makes it pending',
    () => {
      assert.equal(statusOf(entry(real, 'D5'), real.cases), 'done');
      const c = ctxWith((x) => (x.cases = x.cases.filter((k) => k.v1 !== 'D5')));
      assert.equal(statusOf(entry(c, 'D5'), c.cases), 'pending');
      assert.match(render(c), /\| \*\*D5\*\* .* \| pending \|/);
    },
  ],
  [
    'D5 is proven by its transition tests, never by the fixture count in the same tagged block',
    () => {
      const d5 = real.cases.filter((k) => k.v1 === 'D5');
      assert.equal(d5.length, 2);
      const fixture =
        'FAIL src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors [v1:D5] > covers 108 cases, 10 of them allowed';
      const order =
        'FAIL src/order-status.test.ts > canTransition: all 36 order status pairs × 3 actors [v1:D5] > AWAITING_PAYMENT → PLACED by owner: allowed=false';
      const payment =
        'FAIL src/payment-status.test.ts > payment status pairs [v1:D5] > SUCCEEDED → PENDING: allowed=true';
      const terminal =
        'FAIL src/payment-status.test.ts > payment status pairs [v1:D5] > leaves FAILED, VOIDED and REFUNDED terminal';
      for (const k of d5) {
        const re = new RegExp(k.check.catches, 'im');
        for (const line of [fixture, terminal]) assert.doesNotMatch(line, re, k.id);
      }
      const matched = [order, payment].map((line) =>
        d5.filter((k) => new RegExp(k.check.catches, 'im').test(line)).map((k) => k.id),
      );
      assert.deepEqual(matched, [
        ['v1-d5-any-order-transition'],
        ['v1-d5-payment-back-to-pending'],
      ]);
    },
  ],
  [
    '#21 SF1: a test-based v1 case matches its tagged test by the tag, whatever the rest of the title says',
    () => {
      const testBased = real.cases.filter((k) => runsTests(k.check));
      assert.ok(testBased.length >= 9, `${testBased.length} test-based v1 cases`);
      assert.deepEqual(tagRule(testBased, real.tags), []);
    },
  ],
  [
    'a case is test-based by the command it runs: a test runner, not a guard script',
    () => {
      const byId = (id) => real.cases.find((k) => k.id === id);
      assert.ok(runsTests(byId('v1-c1-kcal-ignores-portions').check), 'C1 runs vitest');
      assert.ok(runsTests(byId('v1-s2-logout-revokes-everyone').check), 'S2 runs npm run test:int');
      assert.ok(runsTests(byId('v1-s5-jwt-secret-fallback').check), 'S5 runs npm test');
      assert.ok(runsTests({ command: 'npx playwright test e2e/auth.spec.ts' }));
      assert.ok(runsTests({ command: 'npm run test:e2e -- e2e/auth.spec.ts' }));
      assert.ok(!runsTests({ command: 'npx playwright install chromium' }));
      assert.ok(
        !runsTests(byId('v1-m1-should-be-defined-test').check),
        'M1 runs the exists-only guard',
      );
      assert.ok(!runsTests(byId('v1-m1-ci-step-removed').check), 'M1 runs v1-checks');
      assert.ok(!runsTests(byId('v1-s8-audit-or-true').check), 'S8 runs v1-checks');
      assert.ok(
        !runsTests({ command: 'node scripts/guards/no-exists-only-tests.mjs', job: 'unit' }),
        'the job name does not decide',
      );
      assert.ok(
        runsTests({ command: 'npx vitest run -t x', job: 'guards-selftest' }),
        'nor for a test runner',
      );
    },
  ],
  [
    '#35 rule kept: a test-based case whose tag no test carries fails the tag rule',
    () => {
      const c1 = real.cases.filter((k) => k.v1 === 'C1');
      const tags = new Map([...real.tags].filter(([id]) => id !== 'C1'));
      assert.deepEqual(tagRule(c1, tags), [`${c1[0].id}: no test tagged [v1:C1]`]);
    },
  ],
  [
    'a v1 case must name its tag, sit in tier v1 or db, carry a patch and a v1- id',
    () => {
      const first = (c) => c.cases.find((k) => k.v1 === 'C1');
      assert.match(
        problems((c) => (first(c).check.catches = 'FAIL .*quoteBowl properties')),
        /catches must name the tag \\\[v1:C1\\\]/,
      );
      assert.match(
        problems((c) => delete first(c).tier),
        /tier pr; a v1 case runs in tier v1/,
      );
      assert.match(
        problems((c) => (first(c).hasPatch = false)),
        /no defect\.patch/,
      );
      assert.match(
        problems((c) => (first(c).dir = 'p13-kcal')),
        /starts with v1-c1-/,
      );
      assert.match(
        problems((c) => (first(c).v1 = 'Z1')),
        /names v1 defect Z1, which the inventory lacks/,
      );
    },
  ],
  [
    'a done or pending entry needs a plan section that exists',
    () => {
      assert.match(
        problems((c) => (entry(c, 'D5').plan = '99')),
        /D5: plan section 99 does not exist/,
      );
      assert.match(
        problems((c) => delete entry(c, 'D5').plan),
        /D5: done without a plan section/,
      );
      assert.match(
        problems((c) => (entry(c, 'S1').plan = '99')),
        /S1: plan section 99 does not exist/,
      );
    },
  ],
  [
    "a pending entry quotes its section's verification, or says what to add",
    () => {
      assert.match(
        problems((c) => (entry(c, 'C9').verification = 'Archived items are shown')),
        /C9: the verification .* is not in plan section 6/,
      );
      assert.match(
        problems((c) => (entry(c, 'D1').plan = '6')),
        /D1: the verification .* is not in plan section 6/,
      );
      assert.match(
        problems((c) => {
          delete entry(c, 'D4').mustAdd;
        }),
        /D4: pending without/,
      );
    },
  ],
  [
    'cut needs a decision that docs/decisions.md has',
    () => {
      assert.match(
        problems((c) => (entry(c, 'D2').decision = 99)),
        /D2: cut by decision 99/,
      );
      assert.match(
        problems((c) => (entry(c, 'D2').decision = null)),
        /D2: cut by decision null/,
      );
    },
  ],
  [
    'gone-by-design needs a quote in that design section and a planted case',
    () => {
      assert.match(
        problems((c) => (entry(c, 'C5').design.quote = 'custom bowls are Food rows')),
        /C5: the quote is not in design §5\.3/,
      );
      assert.match(
        problems((c) => (entry(c, 'C5').design.section = '2')),
        /C5: the quote is not in design §2/,
      );
      assert.match(
        problems((c) => (c.cases = c.cases.filter((k) => k.v1 !== 'C5'))),
        /C5: gone-by-design without a planted case/,
      );
    },
  ],
  [
    'a tagged test without a case is reported, so the entry gets its case',
    () => {
      const c = ctxWith((x) => (x.tags = new Map([...x.tags, ['C9', ['apps/api/x.test.ts']]])));
      assert.match(
        check(c).notices.join(),
        /C9: a test tagged \[v1:C9\] exists .* but no planted case/,
      );
    },
  ],
  [
    'the rendering escapes |, shows each status, and the run fails when it is stale',
    () => {
      const c = ctxWith((x) => (entry(x, 'S1').verification = 'a | b'));
      assert.match(render(c), /a \\\| b/);
      for (const [id, s] of [
        ['D5', 'done'],
        ['C5', 'gone-by-design'],
        ['D2', 'cut'],
        ['M1', 'done'],
        ['S1', 'pending'],
      ])
        assert.match(render(real), new RegExp(`\\| \\*\\*${id}\\*\\* [^|]* \\| ${s} \\|`));
      assert.match(
        render(ctxWith((x) => (entry(x, 'M2').needsDecision = 'Kane?'))),
        /\| \*\*M2\*\* [^|]* \| needs-decision \| 7 \| Needs Kane: Kane\? \|/,
      );
      const dir = scratch();
      try {
        assert.deepEqual(run({ root: dir }).problems, []);
        writeFileSync(join(dir, MD), `${readFileSync(join(dir, MD), 'utf8')}extra\n`);
        assert.match(run({ root: dir }).problems.join(), /v1-defects\.md is out of date/);
        run({ root: dir, write: true });
        assert.deepEqual(run({ root: dir }).problems, []);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    },
  ],
  [
    'v1-checks: each check holds on this tree, and fails with its defect back',
    () => {
      assert.deepEqual(
        runChecks().filter((r) => !r.ok),
        [],
      );
      const dir = scratch();
      const bad = (f, from, to, id) => {
        const before = readFileSync(join(dir, f), 'utf8');
        edit(dir, f, from, to);
        const r = runChecks(dir).find((x) => x.id === id);
        writeFileSync(join(dir, f), before);
        assert.equal(r.ok, false, `${id} held with ${to}`);
        return r.detail;
      };
      try {
        const audit = '      - run: npm audit --omit=dev --audit-level=high\n';
        bad('.github/workflows/ci.yml', audit, audit.replace('\n', ' || true\n'), 'S8');
        bad(
          '.github/workflows/ci.yml',
          audit,
          `      # was: ${audit.trim()}\n      - run: "true"\n`,
          'S8',
        );
        bad('.github/workflows/ci.yml', audit, `      - continue-on-error: true\n${audit}`, 'S8');
        bad('.github/workflows/ci.yml', audit, `        if: false\n${audit}`, 'S8');
        const m1 = '        run: node /tmp/guards/scripts/guards/no-exists-only-tests.mjs\n';
        const pg = '.github/workflows/pr-guards.yml';
        bad(pg, m1, '        run: "true"\n', 'M1');
        bad(pg, m1, m1.replace('\n', ' || true\n'), 'M1');
        bad(pg, m1, `${m1}        continue-on-error: true\n`, 'M1');
        bad(pg, m1, `${m1}        if: false\n`, 'M1');
        bad(pg, '          GUARDS_REPO: ${{ github.workspace }}\n', '', 'M1');
        bad(
          'apps/api/prisma/schema.prisma',
          'model User {',
          'model Customer {\n  id String @id\n}\n\nmodel User {',
          'D3',
        );
        bad(
          'apps/api/package.json',
          '"lint": "eslint . --max-warnings 0"',
          '"lint": "npm run lint:fix",\n    "lint:fix": "eslint . --fix"',
          'M5',
        );
        bad(
          'package.json',
          '"lint": "npm run lint --workspaces',
          '"lint": "prettier --write . && npm run lint --workspaces',
          'M5',
        );
        bad(
          'apps/web/package.json',
          '"dependencies": {',
          '"dependencies": {\n    "ioredis": "5.0.0",',
          'M6',
        );
        bad(
          'apps/api/prisma/schema.prisma',
          '  SIGNATURE_BOWL\n  SIDE\n',
          '  SIGNATURE_BOWL\n  SIDE\n  CUSTOM_BOWL\n',
          'C5',
        );
        writeFileSync(
          join(dir, 'apps/api/src/db.ts'),
          "import { PrismaClient as C } from '@prisma/client';\nexport class Db extends C {}\n",
        );
        assert.equal(runChecks(dir).find((x) => x.id === 'D7').ok, false);
        rmSync(join(dir, 'apps/api/src/db.ts'));
        rmSync(join(dir, 'infra/compose.dev.yml'));
        assert.match(
          runChecks(dir).find((x) => x.id === 'M6').detail,
          /infra\/compose\.dev\.yml does not exist/,
        );
        writeFileSync(join(dir, 'apps/api/package.json'), '{ not json');
        assert.equal(runChecks(dir).find((x) => x.id === 'M5').ok, false);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    },
  ],
];

let failed = 0;
for (const [name, fn] of tests) {
  try {
    fn();
    console.log(`ok   ${name}`);
  } catch (e) {
    failed++;
    console.error(`FAIL ${name}\n     ${e.message}`);
  }
}
console.log(`defect-register self-test: ${tests.length - failed}/${tests.length} passed`);
process.exit(failed ? 1 : 0);
