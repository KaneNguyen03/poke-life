import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [root, id] = process.argv.slice(2);
const RUN = 'scripts/qa/allure-run.sh';
const TEST = 'scripts/qa/allure.test.mjs';
const QA = 'scripts/qa/qa.test.sh';
const RAN = `ran() { ok "$1" 0 "$2"; [ "$1" = 0 ] || shown "$3"; }`;
const WAIT_GATE = "        await until(\n          () => p.out.includes('host busy') && napping(p.child.pid),\n          `the load wait's sleep 20, before ${signal}`,\n        );";
const WAIT_RESET = "      await until(\n        () => s.read('hanging-reset') && p.out.includes('stub reset'),\n        'db:reset to hang, relayed by the script',\n      );";
const WAIT_WEB = "      await until(\n        () => s.read('hanging-web') && p.out.includes('stub web'),\n        'the web suite to hang, relayed by the script',\n      );";
const UNTIL = "const until = async (check, what, ms = 60000) => {\n  for (const end = Date.now() + ms; Date.now() < end; await new Promise((r) => setTimeout(r, 50)))\n    if (check()) return;\n  throw new Error(`timed out after ${ms} ms waiting for ${what}`);\n};";
const CLEAN_GROUP = '    for (const p of runs) stopGroup(p.child);\n';
const CLEAN_STUB = "    for (const f of existsSync(state) ? readdirSync(state) : [])\n      if (f.startsWith('hanging-')) stopStub(Number(read(f)), join(bin, 'npm'));\n";
const RM = '    rmSync(home, { recursive: true, force: true });\n';
const M = {
  K1: [[RUN, '\nwait_for_host\ndb_check\n', '\narmed=1\nwait_for_host\ndb_check\n']],
  K2: [[RUN, 'stop_children() {\n  if [ -n "$child" ]; then', 'stop_children() {\n  if false; then']],
  K3: [[RUN, '  if [ "$armed" = 1 ]; then destroy || code=1; fi\n', '']],
  K4: [[RUN, 'nap() { sleep "$1" & child=$!; wait "$child"; child=""; }', 'nap() { sleep "$1" & wait $!; }']],
  D1: [[RUN, '  stop_children\n  if [ "$armed" = 1 ]; then destroy || code=1; fi\n', '  if [ "$armed" = 1 ]; then destroy || code=1; fi\n  stop_children\n']],
  O1: [[TEST, "const running = (pid) => !['Z', 'X', undefined].includes(stat(pid)?.state);", 'const running = (pid) => {\n  try {\n    process.kill(pid, 0);\n    return true;\n  } catch {\n    return false;\n  }\n};']],
  O2: [
    [TEST, WAIT_GATE, "        await until(() => p.out.includes('host busy'), 'host busy');"],
    [TEST, WAIT_RESET, "      await until(() => s.read('hanging-reset'), 'hanging-reset');"],
    [TEST, WAIT_WEB, "      await until(() => s.read('hanging-web'), 'hanging-web');"],
  ],
  O3: [[TEST, UNTIL, 'const until = async () => {\n  await new Promise((r) => setTimeout(r, 1000));\n};']],
  O4: [[QA, RAN, `ran() { ok "$1" 0 "$2"; shown "$3"; }`]],
  O5: [[QA, RAN, `ran() { ok 0 0 "$2"; [ "$1" = 0 ] || shown "$3"; }`]],
  O6: [[QA, RAN, `ran() { ok "$1" 0 "$2"; }`]],
  O8: [[QA, 'node --test "$here/allure.test.mjs" > "$t/allure" 2>&1; ran $? "Allure guard and video self-test" "$t/allure"', 'node --test "$here/allure.test.mjs" > "$t/allure" 2>&1; ok $? 0 "Allure guard and video self-test"']],
  O9: [[RUN, `began="$(node -e 'process.stdout.write(String(Date.now()))')"\nrun_child "$run/db-reset.log" npm run db:reset || fail "npm run db:reset failed (output above); nothing uploaded"\n`, `run_child "$run/db-reset.log" npm run db:reset || fail "npm run db:reset failed (output above); nothing uploaded"\nbegan="$(node -e 'process.stdout.write(String(Date.now()))')"\n`]],
  O10: [[RUN, `began="$(node -e 'process.stdout.write(String(Date.now()))')"`, `began="$(node -e 'process.stdout.write(String(Math.floor(Date.now() / 1000) * 1000))')"`]],
  O11: [[RUN, `began="$(node -e 'process.stdout.write(String(Date.now()))')"`, 'began="$(date +%s%3N)"']],
  O14: [
    [TEST, WAIT_GATE, "        await until(() => p.out.includes('host busy'), 'host busy');"],
    [RUN, 'nap() { sleep "$1" & child=$!; wait "$child"; child=""; }', 'nap() { sleep "$1" & wait $!; }'],
  ],
  O15: [
    [TEST, "  writeFileSync(join(state, 'running-at-destroy'), running.join(' '));", "  writeFileSync(join(state, 'running-at-destroy'), '');"],
    [RUN, '  stop_children\n  if [ "$armed" = 1 ]; then destroy || code=1; fi\n', '  if [ "$armed" = 1 ]; then destroy || code=1; fi\n  stop_children\n'],
  ],
  PA: [[TEST, CLEAN_GROUP, '']],
  PB: [[TEST, CLEAN_STUB, '']],
  PC: [[TEST, CLEAN_GROUP + CLEAN_STUB + RM, RM + CLEAN_GROUP + CLEAN_STUB]],
  M1: [[QA, '    .replace(new RegExp(`(^|[^0-9.])0*100\\\\.0*(?:6[4-9]|[7-9][0-9]|1[01][0-9]|12[0-7])\\\\.${octet}\\\\.${octet}(?=[^0-9.]|\\\\.(?:[^0-9]|$)|$)`, "gm"), "$1<tailnet address>")\n', '']],
  M2: [[QA, '    .replace(/(?:https?:\\/\\/)?[a-z0-9.-]*(?::[0-9]{1,5})?\\/allure-docker-service/gi, "<report server>")\n', '']],
  M3: [[QA, '    .replace(/\\b[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\\.ts\\.net\\b/gi, "<tailnet host>")\n', '']],
  M4: [[QA, '    .replace(/^/gm, "     | ") + "\\n",', '    .replace(/^/gm, "     | "),']],
  M5: [[QA, '    .replace(/(?:https?:\\/\\/)?[a-z0-9.-]*', '    .replace(/(?:[a-z][a-z0-9+.-]*:\\/\\/)?[a-z0-9.-]*']],
  M6: [[TEST, '  if (pid > 0 && running(pid) && cmdline(pid).includes(npm)) process.kill(pid, \'SIGKILL\');', '  if (pid > 0 && running(pid)) process.kill(pid, \'SIGKILL\');']],
  M7: [[TEST, '  if ((child.exitCode !== null || child.signalCode !== null) && !members(child.pid).length) return;', '  if (child.exitCode !== null || child.signalCode !== null) return;']],
  M8: [[TEST, '  throw new Error(`timed out after ${ms} ms waiting for ${what}`);\n};', "  throw new Error('timed out');\n};"]],
  M9: [[TEST, 'const signalCase = { timeout: 120000 };', 'const signalCase = {};']],
  M10: [[TEST, "      if (f.startsWith('hanging-')) stopStub(Number(read(f)), join(bin, 'npm'));", "      if (f.startsWith('hanging-')) stopStub(Number(read(f)), join(bin, 'node'));"]],
  LIM: [
    [TEST, 'const signalCase = { timeout: 120000 };', 'const signalCase = { timeout: 3000 };'],
    [TEST, "children(pid).some((c) => c.argv[0]?.endsWith('sleep') && c.argv[1] === '20');", "children(pid).some((c) => c.argv[0]?.endsWith('sleep') && c.argv[1] === '21');"],
    [TEST, 'const until = async (check, what, ms = 60000) => {', 'const until = async (check, what, ms = 8000) => {'],
  ],
  LIMW: [
    [TEST, 'const signalCase = { timeout: 120000 };', 'const signalCase = { timeout: 3000 };'],
    [TEST, 'const within = (promise, what, ms = 60000) =>', 'const within = (promise, what, ms = 8000) =>'],
    [RUN, "trap 'exit 143' TERM", "trap '' TERM"],
  ],
  W1: [['scripts/qa/qa-log.test.mjs', "assert.equal(formSince(dir), '2026-12-03T09:00:00.000Z', 'the merge, not the branch commit');", "assert.equal(formSince(dir), '2026-12-03T09:00:00.001Z', 'the merge, not the branch commit');"]],
  W2: [['scripts/qa/review-verdict.test.mjs', "[0, ['review-verdict: ok, `pass with conditions` at `2fa81ea` with 2 findings']],", "[0, ['review-verdict: ok, `pass with conditions` at `2fa81ea` with 3 findings']],"]],
  W3: [['scripts/qa/eval-results.test.mjs', "    outcome: 'passed',\n    detail: `CAUGHT ${P14_EVIDENCE}`,", "    outcome: 'failed',\n    detail: `CAUGHT ${P14_EVIDENCE}`,"]],
  W4: [['scripts/qa/scratch.test.sh', 'run new feature; ok "$?" 0 "new <branch> makes a folder and a clone"', 'run new feature; ok "$?" 1 "new <branch> makes a folder and a clone"']],
  W5: [[TEST, "assert.equal(readFileSync(join(run, 'upload.txt'), 'utf8'), `sent files\\n${link}\\n`);", "assert.equal(readFileSync(join(run, 'upload.txt'), 'utf8'), `sent files\\n${link}\\nX`);"]],
  W6: [[TEST, '      assert.equal(r.status, status, r.out);\n      const run = s.runDir(r.out);', '      assert.equal(r.status, status + 5, r.out);\n      const run = s.runDir(r.out);']],
  PD: [[TEST, '    for (const p of runs) stopGroup(p.child);\n', "    for (const p of runs) if (!(existsSync(state) && readdirSync(state).some((f) => f.startsWith('hanging-')))) stopGroup(p.child);\n"]],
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
