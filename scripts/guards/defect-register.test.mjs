// Self-test of defect-register.mjs on altered copies of the real register.
// Run: node scripts/guards/defect-register.test.mjs   (CI: workflow defect-register)
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { check, root } from './defect-register.mjs';

const real = JSON.parse(readFileSync(join(root, 'docs/quality/v1-defects.json'), 'utf8'));
const alter = (id, change) => ({
  defects: real.defects.map((d) => (d.id === id ? change(structuredClone(d)) : d)),
});
const tests = [
  ['the real register passes', () => assert.deepEqual(check(real).problems, [])],
  [
    'a done entry whose test file is gone fails',
    () =>
      assert.match(
        check(
          alter('S5', (d) => ({
            ...d,
            test: { ...d.test, file: 'apps/api/src/modules/config/gone.test.ts' },
          })),
        ).problems.join(),
        /S5: done, but .* does not exist/,
      ),
  ],
  [
    'a done entry whose test was renamed fails',
    () =>
      assert.match(
        check(
          alter('C1', (d) => ({ ...d, test: { ...d.test, name: 'kcal ignores portions' } })),
        ).problems.join(),
        /C1: done, but "kcal ignores portions" is not in/,
      ),
  ],
  [
    'a done entry whose proof no longer holds fails',
    () =>
      assert.match(
        check(alter('D7', (d) => ({ ...d, proof: { ...d.proof, only: [] } }))).problems.join(),
        /D7: done, but its proof fails/,
      ),
  ],
  [
    'a done entry with neither test nor proof fails',
    () =>
      assert.match(
        check(
          alter('M4', (d) => ({ id: d.id, title: d.title, status: 'done', pr: '3' })),
        ).problems.join(),
        /M4: done without a test or a proof/,
      ),
  ],
  [
    'a dropped defect and an invented one fail',
    () => {
      const p = check({
        defects: [
          ...real.defects.filter((d) => d.id !== 'S2'),
          { id: 'X9', title: 'x', status: 'cut', decision: 'x' },
        ],
      }).problems.join();
      assert.match(p, /S2: in the inventory, 0 entries/);
      assert.match(p, /X9: not a defect/);
    },
  ],
  [
    'a cut entry needs a decision, a pending one a real plan PR and an expected test',
    () => {
      assert.match(
        check(alter('D2', (d) => ({ ...d, decision: '' }))).problems.join(),
        /D2: cut without a decision/,
      );
      assert.match(
        check(alter('S1', (d) => ({ ...d, pr: '99' }))).problems.join(),
        /S1: plan PR 99 does not exist/,
      );
      assert.match(
        check(alter('S1', (d) => ({ ...d, expect: '' }))).problems.join(),
        /S1: pending without the expected test/,
      );
    },
  ],
  [
    'a pending entry whose test has landed is reported',
    () =>
      assert.match(
        check(
          alter('S2', (d) => ({
            ...d,
            test: {
              file: 'apps/api/src/modules/config/config.test.ts',
              name: 'names every missing variable',
            },
          })),
        ).notices.join(),
        /S2: its test now exists/,
      ),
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
