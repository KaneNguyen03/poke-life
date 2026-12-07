import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [root, id] = process.argv.slice(2);
const RUN = 'scripts/qa/allure-run.sh';
const TEST = 'scripts/qa/allure.test.mjs';
const QA = 'scripts/qa/qa.test.sh';
const M = {
  K1: [[RUN, '\nwait_for_host\ndb_check\n', '\narmed=1\nwait_for_host\ndb_check\n']],
  K2: [[RUN, 'stop_children() {\n  if [ -n "$child" ]; then', 'stop_children() {\n  if false; then']],
  K3: [[RUN, '  if [ "$armed" = 1 ]; then destroy || code=1; fi\n', '']],
  K4: [[RUN, 'nap() { sleep "$1" & child=$!; wait "$child"; child=""; }', 'nap() { sleep "$1" & wait $!; }']],
  O1: [
    [
      TEST,
      "const running = (pid) => !['Z', 'X', undefined].includes(stat(pid)?.state);",
      'const running = (pid) => {\n  try {\n    process.kill(pid, 0);\n    return true;\n  } catch {\n    return false;\n  }\n};',
    ],
  ],
  O2: [
    [TEST, "await until(() => s.read('hanging-reset') && p.out.includes('stub reset'));", "await until(() => s.read('hanging-reset'));"],
    [TEST, "await until(() => s.read('hanging-web') && p.out.includes('stub web'));", "await until(() => s.read('hanging-web'));"],
    [TEST, "await until(() => p.out.includes('host busy') && napping(p.child.pid));", "await until(() => p.out.includes('host busy'));"],
  ],
  O3: [
    [
      TEST,
      "const until = async (check, ms = 60000) => {\n  for (const end = Date.now() + ms; Date.now() < end; await new Promise((r) => setTimeout(r, 50)))\n    if (check()) return;\n  throw new Error('timed out');\n};",
      'const until = async () => {\n  await new Promise((r) => setTimeout(r, 1000));\n};',
    ],
  ],
  O4: [[QA, `ran() { ok "$1" 0 "$2"; [ "$1" = 0 ] || sed 's/^/     | /' "$3"; }`, `ran() { ok "$1" 0 "$2"; sed 's/^/     | /' "$3"; }`]],
  O5: [[QA, `ran() { ok "$1" 0 "$2"; [ "$1" = 0 ] || sed 's/^/     | /' "$3"; }`, `ran() { ok 0 0 "$2"; [ "$1" = 0 ] || sed 's/^/     | /' "$3"; }`]],
  O6: [[QA, `ran() { ok "$1" 0 "$2"; [ "$1" = 0 ] || sed 's/^/     | /' "$3"; }`, `ran() { ok "$1" 0 "$2"; }`]],
  O8: [[QA, 'node --test "$here/allure.test.mjs" > "$t/allure" 2>&1; ran $? "Allure guard and video self-test" "$t/allure"', 'node --test "$here/allure.test.mjs" > "$t/allure" 2>&1; ok $? 0 "Allure guard and video self-test"']],
  O9: [
    [RUN, `began="$(node -e 'process.stdout.write(String(Date.now()))')"\nrun_child "$run/db-reset.log" npm run db:reset || fail "npm run db:reset failed (output above); nothing uploaded"\n`, `run_child "$run/db-reset.log" npm run db:reset || fail "npm run db:reset failed (output above); nothing uploaded"\nbegan="$(node -e 'process.stdout.write(String(Date.now()))')"\n`],
  ],
  O10: [[RUN, `began="$(node -e 'process.stdout.write(String(Date.now()))')"`, `began="$(node -e 'process.stdout.write(String(Math.floor(Date.now() / 1000) * 1000))')"`]],
  O11: [[RUN, `began="$(node -e 'process.stdout.write(String(Date.now()))')"`, 'began="$(date +%s%3N)"']],
  D1: [[RUN, '  stop_children\n  if [ "$armed" = 1 ]; then destroy || code=1; fi\n', '  if [ "$armed" = 1 ]; then destroy || code=1; fi\n  stop_children\n']],
  O14: [
    [TEST, "await until(() => p.out.includes('host busy') && napping(p.child.pid));", "await until(() => p.out.includes('host busy'));"],
    [RUN, 'nap() { sleep "$1" & child=$!; wait "$child"; child=""; }', 'nap() { sleep "$1" & wait $!; }'],
  ],
  O15: [[TEST, "  writeFileSync(join(state, 'running-at-destroy'), running.join(' '));", "  writeFileSync(join(state, 'running-at-destroy'), '');"], [RUN, '  stop_children\n  if [ "$armed" = 1 ]; then destroy || code=1; fi\n', '  if [ "$armed" = 1 ]; then destroy || code=1; fi\n  stop_children\n']],
  W1: [['scripts/qa/qa-log.test.mjs', "assert.equal(formSince(dir), '2026-12-03T09:00:00.000Z', 'the merge, not the branch commit');", "assert.equal(formSince(dir), '2026-12-03T09:00:00.001Z', 'the merge, not the branch commit');"]],
  W2: [['scripts/qa/review-verdict.test.mjs', "[0, ['review-verdict: ok, `pass with conditions` at `2fa81ea` with 2 findings']],", "[0, ['review-verdict: ok, `pass with conditions` at `2fa81ea` with 3 findings']],"]],
  W3: [['scripts/qa/eval-results.test.mjs', "    outcome: 'passed',\n    detail: `CAUGHT ${P14_EVIDENCE}`,", "    outcome: 'failed',\n    detail: `CAUGHT ${P14_EVIDENCE}`,"]],
  W4: [['scripts/qa/scratch.test.sh', 'run new feature; ok "$?" 0 "new <branch> makes a folder and a clone"', 'run new feature; ok "$?" 1 "new <branch> makes a folder and a clone"']],
  W5: [[TEST, "assert.equal(readFileSync(join(run, 'upload.txt'), 'utf8'), `sent files\\n${link}\\n`);", "assert.equal(readFileSync(join(run, 'upload.txt'), 'utf8'), `sent files\\n${link}\\nX`);"]],
};
if (!M[id]) throw new Error(`unknown mutant ${id}`);
for (const [file, from, to] of M[id]) {
  const path = join(root, file);
  const text = readFileSync(path, 'utf8');
  const n = text.split(from).length - 1;
  if (n !== 1) throw new Error(`${id}: expected exactly one match in ${file}, found ${n}`);
  writeFileSync(path, text.replace(from, () => to));
}
console.log(`applied ${id}`);
