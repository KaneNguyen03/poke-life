#!/usr/bin/env node
import { strict as assert } from 'node:assert';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decide } from './db-scope.mjs';
import { decide as decideE2e } from './e2e-scope.mjs';
import { parsePatch, readCases, REDEFINABLE, TIERS } from './lib.mjs';

const runner = join(dirname(fileURLToPath(import.meta.url)), 'run.mjs');
const dbScope = join(dirname(fileURLToPath(import.meta.url)), 'db-scope.mjs');
const e2eScope = join(dirname(fileURLToPath(import.meta.url)), 'e2e-scope.mjs');
const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '../..');
const scratch = mkdtempSync(join(tmpdir(), 'planted-selftest-'));
const cleanup = () => rmSync(scratch, { recursive: true, force: true });
for (const [sig, code] of [
  ['SIGINT', 130],
  ['SIGTERM', 143],
  ['SIGHUP', 129],
])
  process.on(sig, () => {
    cleanup();
    process.exit(code);
  });

const tests = [];
const test = (name, fn) => tests.push([name, fn]);
const git = (cwd, ...args) =>
  execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

const LIMITS = 'header\nbase=1\nprotein=2\ntopping=5\nsauce=2\nfooter\n';
const DUP = 'a\nx=1\nb\nx=1\nc\n';
const CHECK_TOPPING = `grep -qx 'topping=5' src/limits.txt && echo 'checked topping' || { echo '× limits > topping is 5'; exit 1; }`;
const CHECK_WEAK = `echo 'checked: × limits > sauce is 2 (skipped)'`;
const CHECK_BROKEN = `echo '× limits > broken on the clean tree'; exit 1`;
const CHECK_OTHER = `grep -qx 'protein=2' src/limits.txt || { echo 'Error: something else'; exit 1; }`;
const CHECK_NEXT = `grep -qx 'topping=5' src/limits.txt || { echo 'leftover from another case'; exit 1; }; grep -qx 'slow=1' src/slow.txt || { echo '× slow is 1'; exit 1; }`;
const CHECK_WIP = `grep -qx 'wip=1' src/limits.txt || { echo 'no uncommitted wip line'; exit 1; }; ${CHECK_TOPPING}`;
const CHECK_DUP = `[ "$(grep -c '^x=1$' src/dup.txt)" -ge 2 ] || { echo '× dup x=1 changed'; exit 1; }`;
const CHECK_INDENT = `grep -Eqx '[[:space:]]*topping=5' src/limits.txt || { echo '× indented topping is 5'; exit 1; }`;
const DEV_ENV = `import { realpathSync } from 'node:fs';
import { resolve } from 'node:path';
const root = realpathSync(resolve(import.meta.dirname, '..'));
const values = {
  DATABASE_URL: process.env.DATABASE_URL || 'toy-db-for:' + root,
  PORT: process.env.PORT || 'toy-api-for:' + root,
  POKE_WEB_PORT: process.env.POKE_WEB_PORT || 'toy-web-for:' + root,
  WEB_ORIGINS: process.env.WEB_ORIGINS || 'toy-origins-for:' + root,
  POKE_DB_PROJECT: 'toy',
  POKE_DB_VOLUME: 'toy',
  POKE_DB_NAME: 'toy',
  POKE_DB_PORT: '1',
};
if (process.argv[2] === '--get') console.log(values[process.argv[3]]);
`;

function patchFor(dir, file, from, to) {
  const p = join(dir, file);
  const before = readFileSync(p, 'utf8');
  writeFileSync(p, before.replace(from, to));
  const diff = git(dir, 'diff', '--full-index', '--no-color', '--', file);
  writeFileSync(p, before);
  return diff;
}
const FAKE_BLOBS = (patch) =>
  patch.replace(/^index \w+\.\.\w+/m, `index ${'1'.repeat(40)}..${'2'.repeat(40)}`);
function writeCase(casesDir, id, { check, catches, patch, defect = id, tier }) {
  mkdirSync(join(casesDir, id), { recursive: true });
  const c = {
    id,
    source: { pr: 1, review: 'toy', finding: id },
    defect,
    check: { job: 'unit', command: check, catches },
  };
  if (tier) c.tier = tier;
  writeFileSync(join(casesDir, id, 'case.json'), `${JSON.stringify(c, null, 2)}\n`);
  writeFileSync(join(casesDir, id, 'defect.patch'), patch);
}

const ASIDE = 'v1';
const BROWSER_FAILS = `{ echo '  1) [chromium] › toy.spec.ts:3:5 › limits › topping is 5'; echo '  1 failed'; exit 1; }`;
const BROWSER_CATCHES =
  '^\\s+1\\) \\[chromium\\] › toy\\.spec\\.ts:\\d+:\\d+ › limits › topping is 5';

function toyRepo() {
  const dir = realpathSync(mkdtempSync(join(scratch, 'toy-')));
  git(dir, 'init', '-q', '-b', 'main');
  git(dir, 'config', 'user.email', 'toy@example.invalid');
  git(dir, 'config', 'user.name', 'toy');
  mkdirSync(join(dir, 'src'));
  mkdirSync(join(dir, 'scripts'));
  mkdirSync(join(dir, 'docs/process'), { recursive: true });
  writeFileSync(join(dir, 'src/limits.txt'), LIMITS);
  writeFileSync(join(dir, 'src/slow.txt'), 'slow=1\n');
  writeFileSync(join(dir, 'src/dup.txt'), DUP);
  writeFileSync(join(dir, 'scripts/dev-env.mjs'), DEV_ENV);
  writeFileSync(
    join(dir, 'docs/process/plan-scope.json'),
    JSON.stringify({ productPaths: ['src/**'] }),
  );
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'toy');
  const cases = join(dir, 'evals/planted/cases');
  const topping = patchFor(dir, 'src/limits.txt', 'topping=5', 'topping=6');
  writeCase(cases, 'p1-caught', {
    check: CHECK_TOPPING,
    catches: '× limits > topping is 5',
    patch: topping,
  });
  writeCase(cases, 'p1-caught-next', {
    check: CHECK_NEXT,
    catches: '× slow is 1',
    patch: patchFor(dir, 'src/slow.txt', 'slow=1', 'slow=2'),
  });
  writeCase(cases, 'p1-survived', {
    check: CHECK_WEAK,
    catches: '× limits > sauce is 2',
    patch: patchFor(dir, 'src/limits.txt', 'sauce=2', 'sauce=3'),
  });
  writeCase(cases, 'p1-stale', {
    check: CHECK_TOPPING,
    catches: '× limits > topping is 5',
    patch: FAKE_BLOBS(topping).replaceAll('topping=5', 'crunch=2'),
  });
  writeCase(cases, 'p1-baseline-fails', {
    check: CHECK_BROKEN,
    catches: '× limits > broken',
    patch: patchFor(dir, 'src/limits.txt', 'base=1', 'base=2'),
  });
  writeCase(cases, 'p1-failed-otherwise', {
    check: CHECK_OTHER,
    catches: '× limits > protein is 2',
    patch: patchFor(dir, 'src/limits.txt', 'protein=2', 'protein=3'),
  });
  writeCase(cases, 'p1-slow', {
    check: `grep -qx topping=6 src/limits.txt && sleep 30; ${CHECK_TOPPING}`,
    catches: '× limits > topping is 5',
    patch: topping,
    tier: ASIDE,
  });
  writeCase(cases, 'p1-wip', {
    check: CHECK_WIP,
    catches: '× limits > topping is 5',
    patch: topping,
    tier: ASIDE,
  });
  writeCase(cases, 'p1-dup', {
    check: CHECK_DUP,
    catches: '× dup x=1 changed',
    patch: patchFor(dir, 'src/dup.txt', 'b\nx=1', 'b\nx=2'),
    tier: ASIDE,
  });
  writeCase(cases, 'p1-indent', {
    check: CHECK_INDENT,
    catches: '× indented topping is 5',
    patch: topping,
    tier: ASIDE,
  });
  writeCase(cases, 'p1-db', {
    check: `test "$DATABASE_URL" = 'toy-db-for:${dir}' || { echo "wrong database: $DATABASE_URL"; exit 1; }; ${CHECK_TOPPING}`,
    catches: '× limits > topping is 5',
    patch: topping,
    tier: 'db',
  });
  writeCase(cases, 'p1-move', {
    check: `f=src/limits.txt; [ -f "$f" ] || f=src/moved/limits.txt; grep -qx 'topping=5' "$f" || { echo '× moved topping is 5'; exit 1; }`,
    catches: '× moved topping is 5',
    patch: topping,
    tier: ASIDE,
  });
  writeCase(cases, 'p1-nodb', {
    check: `[ -z "$DATABASE_URL" ] || { echo "a check outside the db tier got $DATABASE_URL"; exit 1; }; ${CHECK_TOPPING}`,
    catches: '× limits > topping is 5',
    patch: topping,
    tier: ASIDE,
  });
  writeCase(cases, 'p1-e2e', {
    check:
      `for v in "DATABASE_URL=toy-db-for" "PORT=toy-api-for" "POKE_WEB_PORT=toy-web-for" "WEB_ORIGINS=toy-origins-for"; do ` +
      `[ "$(printenv "\${v%%=*}")" = "\${v#*=}:${dir}" ] || { echo "not the checkout's \${v%%=*}"; exit 1; }; done; ` +
      `grep -qx 'topping=5' src/limits.txt && echo '  1 passed (1.0s)' || ${BROWSER_FAILS}`,
    catches: BROWSER_CATCHES,
    patch: topping,
    tier: 'e2e',
  });
  writeCase(cases, 'p1-e2e-two-tests', {
    check: `grep -qx 'topping=5' src/limits.txt && echo '  2 passed (2.0s)' || ${BROWSER_FAILS}`,
    catches: BROWSER_CATCHES,
    patch: topping,
    tier: 'e2e',
  });
  writeCase(cases, 'p1-hangs', {
    check: `[ -e src/hang ] && sleep 30; grep -qx topping=6 src/limits.txt && { echo '× limits > topping is 5'; sleep 30; exit 1; }; ${CHECK_TOPPING}`,
    catches: '× limits > topping is 5',
    patch: topping,
    tier: ASIDE,
  });
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'cases');
  const runTmp = mkdtempSync(join(scratch, 'tmp-'));
  return { dir, cases, runTmp };
}

const runnerEnv = (runTmp) => {
  const env = { ...process.env, TMPDIR: runTmp };
  for (const name of ['DATABASE_URL', 'PORT', 'POKE_WEB_PORT', 'WEB_ORIGINS']) delete env[name];
  return env;
};
const run = (toy, ...args) => {
  const r = spawnSync(
    process.execPath,
    [runner, '--root', toy.dir, '--cases', join(toy.dir, 'evals/planted/cases'), ...args],
    { cwd: toy.dir, encoding: 'utf8', env: runnerEnv(toy.runTmp) },
  );
  return { status: r.status, out: `${r.stdout}${r.stderr}` };
};
const label = (out, id) =>
  new RegExp(
    `^(CAUGHT|SURVIVED|STALE|FAILED_OTHERWISE|BASELINE_FAILS|TIMED_OUT)\\s+${id}\\b`,
    'm',
  ).exec(out)?.[1];
const clean = (dir) => git(dir, 'status', '--porcelain', '--untracked-files=all');
const worktrees = (dir) => git(dir, 'worktree', 'list').trim().split('\n').length;
const leftInTmp = (toy) => readdirSync(toy.runTmp);
const commitFile = (toy, file, text, message = 'change') => {
  writeFileSync(join(toy.dir, file), text);
  git(toy.dir, 'commit', '-qam', message);
};

test('add-case --escaped needs no --review or --finding and stores source {pr, escaped}', () => {
  const toy = toyRepo();
  const planted = join(toy.dir, 'evals/planted');
  for (const f of ['add-case.mjs', 'run.mjs', 'lib.mjs'])
    cpSync(join(dirname(runner), f), join(planted, f));
  writeFileSync(join(toy.dir, 'src/limits.txt'), LIMITS.replace('topping=5', 'topping=6'));
  const r = spawnSync(
    process.execPath,
    [
      join(planted, 'add-case.mjs'),
      ...['--id', 'p2-escaped', '--pr', '2', '--escaped', 'issue 9', '--defect', 'topping 6'],
      ...['--job', 'unit', '--check', CHECK_TOPPING, '--catches', '× limits > topping is 5'],
    ],
    { cwd: toy.dir, encoding: 'utf8', env: runnerEnv(toy.runTmp) },
  );
  assert.equal(r.status, 0, `${r.stdout}${r.stderr}`);
  const saved = JSON.parse(readFileSync(join(planted, 'cases/p2-escaped/case.json'), 'utf8'));
  assert.deepEqual(saved.source, { pr: 2, escaped: 'issue 9' });
});
test('each outcome gets its label and exit code, the tree is untouched, nothing is left in TMPDIR', () => {
  const toy = toyRepo();
  const one = (id) => run(toy, '--only', id);
  let r = one('p1-caught');
  assert.equal(label(r.out, 'p1-caught'), 'CAUGHT', r.out);
  assert.equal(r.status, 0, r.out);
  assert.match(r.out, /1\/1 caught, 0 problems/);
  r = one('p1-survived');
  assert.equal(label(r.out, 'p1-survived'), 'SURVIVED', r.out);
  assert.equal(r.status, 1, r.out);
  r = one('p1-stale');
  assert.equal(label(r.out, 'p1-stale'), 'STALE', r.out);
  assert.equal(r.status, 1, r.out);
  r = one('p1-baseline-fails');
  assert.match(r.out, /BASELINE_FAILS/, r.out);
  assert.equal(r.status, 1, r.out);
  r = one('p1-failed-otherwise');
  assert.equal(label(r.out, 'p1-failed-otherwise'), 'FAILED_OTHERWISE', r.out);
  assert.equal(r.status, 1, r.out);
  r = run(toy);
  assert.equal(r.status, 1, r.out);
  assert.equal(label(r.out, 'p1-caught-next'), 'CAUGHT', r.out);
  assert.match(r.out, /2\/6 caught, 4 problems/, r.out);
  assert.doesNotMatch(r.out, /p1-db|p1-e2e/, 'tier pr runs no case of tier db or e2e');
  assert.equal(clean(toy.dir), '');
  assert.equal(worktrees(toy.dir), 1, 'the temporary worktree is removed');
  assert.deepEqual(leftInTmp(toy), []);
});

test('uncommitted work is what the cases run against, and it is neither touched nor reported', () => {
  const toy = toyRepo();
  const mine = `${LIMITS}wip=1\n`;
  writeFileSync(join(toy.dir, 'src/limits.txt'), mine);
  writeFileSync(join(toy.dir, 'src/untracked.txt'), 'mine\n');
  const r = run(toy, '--only', 'p1-wip,p1-caught');
  assert.equal(label(r.out, 'p1-wip'), 'CAUGHT', r.out);
  assert.equal(label(r.out, 'p1-caught'), 'CAUGHT', r.out);
  assert.equal(r.status, 0, r.out);
  assert.equal(readFileSync(join(toy.dir, 'src/limits.txt'), 'utf8'), mine);
  assert.equal(clean(toy.dir), ' M src/limits.txt\n?? src/untracked.txt\n');
  assert.deepEqual(leftInTmp(toy), []);
});

test('#73 N1: a file whose index stat is stale but whose content is unchanged, as add-case leaves it after git apply -R, runs', () => {
  const toy = toyRepo();
  const past = new Date('2026-01-01T00:00:00Z');
  utimesSync(join(toy.dir, 'src/limits.txt'), past, past);
  const r = run(toy, '--only', 'p1-caught');
  assert.equal(label(r.out, 'p1-caught'), 'CAUGHT', r.out);
  assert.equal(r.status, 0, r.out);
  assert.equal(clean(toy.dir), '');
});

test('db-tier checks get the checkout’s own database, not one derived from the worktree path; others get none', () => {
  const toy = toyRepo();
  const r = run(toy, '--only', 'p1-db');
  assert.equal(label(r.out, 'p1-db'), 'CAUGHT', r.out);
  assert.equal(r.status, 0, r.out);
  const n = run(toy, '--only', 'p1-nodb');
  assert.equal(label(n.out, 'p1-nodb'), 'CAUGHT', n.out);
});

test('e2e-tier checks get the checkout’s database and ports, not ones derived from the worktree path', () => {
  const toy = toyRepo();
  const r = run(toy, '--tier', 'e2e', '--only', 'p1-e2e');
  assert.equal(label(r.out, 'p1-e2e'), 'CAUGHT', r.out);
  assert.equal(r.status, 0, r.out);
});

test('an e2e case’s check runs the one test it names: a baseline that runs two is BASELINE_FAILS', () => {
  const toy = toyRepo();
  const r = run(toy, '--only', 'p1-e2e-two-tests');
  assert.equal(r.status, 1, r.out);
  assert.match(r.out, /BASELINE_FAILS p1-e2e-two-tests: its check ran 2 tests on the clean tree/);
});

const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
const pidIn = (file) => (existsSync(file) ? Number(readFileSync(file, 'utf8')) : NaN);
const until = async (ok, ms) => {
  const end = Date.now() + ms;
  while (!ok() && Date.now() < end) await new Promise((r) => setTimeout(r, 100));
  return ok();
};

test('#92 S1: a check stopped at its budget gets SIGINT first, so a child in a process group of its own is stopped too', async () => {
  const toy = toyRepo();
  const script = join(toy.runTmp, '..', `keeper-${Date.now()}.mjs`);
  const pidFile = `${script}.pid`;
  writeFileSync(
    script,
    "import { spawn } from 'node:child_process';\n" +
      "import { writeFileSync } from 'node:fs';\n" +
      "const child = spawn('sleep', ['300'], { detached: true, stdio: 'ignore' });\n" +
      'writeFileSync(process.argv[2], String(child.pid));\n' +
      "process.on('SIGINT', () => {\n" +
      "  process.kill(-child.pid, 'SIGTERM');\n" +
      '  process.exit(1);\n' +
      '});\n' +
      'setInterval(() => {}, 1000);\n',
  );
  writeCase(toy.cases, 'p1-keeps-a-child', {
    check: `grep -qx topping=6 src/limits.txt && node ${script} ${pidFile}; ${CHECK_TOPPING}`,
    catches: '× limits > topping is 5',
    patch: readFileSync(join(toy.cases, 'p1-caught/defect.patch'), 'utf8'),
    tier: ASIDE,
  });
  try {
    const r = run(toy, '--only', 'p1-keeps-a-child', '--timeout', '3');
    assert.equal(label(r.out, 'p1-keeps-a-child'), 'TIMED_OUT', r.out);
    assert.equal(r.status, 1, r.out);
    const pid = pidIn(pidFile);
    assert.ok(Number.isInteger(pid), r.out);
    assert.ok(
      await until(() => !alive(pid), 3000),
      `the check's own child ${pid} outlived the run\n${r.out}`,
    );
  } finally {
    if (alive(pidIn(pidFile))) process.kill(pidIn(pidFile), 'SIGKILL');
  }
});

test('#92 S1: a check that ignores SIGINT is killed when the grace period ends, and the run says so', async () => {
  const toy = toyRepo();
  const pidFile = join(toy.runTmp, '..', `ignores-${Date.now()}.pid`);
  writeCase(toy.cases, 'p1-ignores-sigint', {
    check: `grep -qx topping=6 src/limits.txt && { trap '' INT; echo $$ > ${pidFile}; while :; do sleep 0.2; done; }; ${CHECK_TOPPING}`,
    catches: '× limits > topping is 5',
    patch: readFileSync(join(toy.cases, 'p1-caught/defect.patch'), 'utf8'),
    tier: ASIDE,
  });
  try {
    const r = run(toy, '--only', 'p1-ignores-sigint', '--timeout', '2');
    assert.equal(label(r.out, 'p1-ignores-sigint'), 'TIMED_OUT', r.out);
    assert.equal(r.status, 1, r.out);
    assert.match(
      r.out,
      /p1-ignores-sigint: .*did not stop within 30 s of SIGINT, so it was killed/,
    );
    assert.ok(!alive(pidIn(pidFile)), r.out);
  } finally {
    if (alive(pidIn(pidFile))) process.kill(pidIn(pidFile), 'SIGKILL');
  }
});

const freePort = () =>
  new Promise((done) => {
    const s = createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => done(port));
    });
  });

test('#92 S1: a port of the checkout still taken after an e2e check stops the run, naming the case', async () => {
  const toy = toyRepo();
  const [api, web] = [await freePort(), await freePort()];
  const server = join(toy.runTmp, '..', `server-${Date.now()}.mjs`);
  const pidFile = `${server}.pid`;
  writeFileSync(
    server,
    "import { createServer } from 'node:net';\n" +
      "import { writeFileSync } from 'node:fs';\n" +
      'createServer().listen(Number(process.argv[2]), () => writeFileSync(process.argv[3], String(process.pid)));\n',
  );
  const patch = readFileSync(join(toy.cases, 'p1-caught/defect.patch'), 'utf8');
  writeCase(toy.cases, 'p1-browser-leaves-port', {
    check:
      `grep -qx topping=5 src/limits.txt && echo '  1 passed (1.0s)' && exit 0; ` +
      `node -e "require('child_process').spawn(process.execPath, process.argv.slice(1), { detached: true, stdio: 'ignore' }).unref()" ${server} "$PORT" ${pidFile}; ` +
      `for i in $(seq 100); do [ -s ${pidFile} ] && break; sleep 0.1; done; ${BROWSER_FAILS}`,
    catches: BROWSER_CATCHES,
    patch,
    tier: 'e2e',
  });
  writeCase(toy.cases, 'p1-browser-next', {
    check: `grep -qx 'topping=5' src/limits.txt && echo '  1 passed (1.0s)' || ${BROWSER_FAILS}`,
    catches: BROWSER_CATCHES,
    patch,
    tier: 'e2e',
  });
  const ports = (...args) => {
    const r = spawnSync(
      process.execPath,
      [runner, '--root', toy.dir, '--cases', toy.cases, ...args],
      {
        cwd: toy.dir,
        encoding: 'utf8',
        env: { ...runnerEnv(toy.runTmp), PORT: String(api), POKE_WEB_PORT: String(web) },
      },
    );
    return { status: r.status, out: `${r.stdout}${r.stderr}` };
  };
  try {
    let r = ports('--only', 'p1-browser-leaves-port,p1-browser-next');
    assert.equal(r.status, 1, r.out);
    assert.match(
      r.out,
      new RegExp(
        `PORT_HELD p1-browser-leaves-port: its check left PORT ${api} taken after it stopped; the run stops here and does not judge p1-browser-next`,
      ),
    );
    assert.equal(label(r.out, 'p1-browser-next'), undefined, r.out);
    r = ports('--only', 'p1-browser-next');
    assert.equal(r.status, 1, r.out);
    assert.match(r.out, new RegExp(`PORT ${api} of this checkout is taken before any e2e check`));
    assert.deepEqual(leftInTmp(toy), []);
  } finally {
    if (alive(pidIn(pidFile))) process.kill(pidIn(pidFile), 'SIGKILL');
  }
});

test('a check that runs past --timeout is TIMED_OUT with the case’s id, even when its output names the test', () => {
  const toy = toyRepo();
  let r = run(toy, '--only', 'p1-hangs', '--timeout', '3');
  assert.equal(r.status, 1, r.out);
  assert.equal(label(r.out, 'p1-hangs'), 'TIMED_OUT', r.out);
  assert.match(
    r.out,
    /p1-hangs: its check ran past the budget of 3 s \(--timeout\) and was stopped/,
  );
  assert.match(r.out, /problem: p1-hangs TIMED_OUT its check ran past the budget of 3 s/);
  writeFileSync(join(toy.dir, 'src/hang'), '');
  git(toy.dir, 'add', 'src/hang');
  git(toy.dir, 'commit', '-qm', 'hang');
  r = run(toy, '--only', 'p1-hangs', '--timeout', '3');
  assert.equal(r.status, 1, r.out);
  assert.match(r.out, /baseline TIMED_OUT/);
  assert.match(
    r.out,
    /BASELINE_FAILS p1-hangs: it ran past the budget of 3 s \(--timeout\) on the clean tree/,
  );
  assert.equal(clean(toy.dir), '');
  assert.deepEqual(leftInTmp(toy), []);
});

test('a case of a tier the runner does not know is an error in every run, never a case that no job runs', () => {
  const toy = toyRepo();
  const pr = prOnBase(toy);
  writeCase(toy.cases, 'p1-nightly', {
    check: CHECK_TOPPING,
    catches: '× limits > topping is 5',
    patch: readFileSync(join(toy.cases, 'p1-caught/defect.patch'), 'utf8'),
    tier: 'nightly',
  });
  pr.commit();
  const unknown = /p1-nightly\/case\.json: tier "nightly" is not one of pr, db, v1, e2e/;
  for (const args of [[], ['--tier', 'e2e'], ['--only', 'p1-caught']]) {
    const r = run(toy, ...args);
    assert.equal(r.status, 2, `${args.join(' ')}: ${r.out}`);
    assert.match(r.out, unknown, args.join(' '));
  }
  const judged = pr.judge('--tier', 'pr');
  assert.equal(judged.status, 2, judged.out);
  assert.match(judged.out, unknown);
  const tier = run(toy, '--tier', 'nightly');
  assert.equal(tier.status, 2, tier.out);
  assert.match(tier.out, /--tier nightly: the tiers are pr, db, v1, e2e/);
});

test('every case of the dataset is of a tier the runner knows', () => {
  const unknown = [...readCases(join(repoRoot, 'evals/planted/cases')).values()]
    .filter((c) => !TIERS.includes(c.tier ?? 'pr'))
    .map((c) => `${c.id}: ${String(c.tier)}`);
  assert.deepEqual(unknown, [], `tiers the runner does not know (${TIERS.join(', ')})`);
});

test('a moved defect applies 3-way, then by its lines with the most context that is unique', () => {
  const toy = toyRepo();
  commitFile(toy, 'src/limits.txt', LIMITS.replace('sauce=2', 'sauce=2\nextra=1'));
  const p = join(toy.cases, 'p1-caught/defect.patch');
  assert.throws(() => git(toy.dir, 'apply', '--check', p));
  let r = run(toy, '--only', 'p1-caught');
  assert.equal(label(r.out, 'p1-caught'), 'CAUGHT', r.out);
  assert.doesNotMatch(r.out, /applied by its lines/);
  commitFile(toy, p.slice(toy.dir.length + 1), FAKE_BLOBS(readFileSync(p, 'utf8')), 'no blobs');
  r = run(toy, '--only', 'p1-caught');
  assert.equal(label(r.out, 'p1-caught'), 'CAUGHT', r.out);
  assert.match(r.out, /applied by its lines, 3 context lines;/);
});

test('by its lines, a defect line that is no longer unique is STALE, never planted on a lookalike', () => {
  const toy = toyRepo();
  const p = join(toy.cases, 'p1-dup/defect.patch');
  commitFile(toy, p.slice(toy.dir.length + 1), FAKE_BLOBS(readFileSync(p, 'utf8')), 'no blobs');
  let r = run(toy, '--only', 'p1-dup');
  assert.equal(label(r.out, 'p1-dup'), 'CAUGHT', r.out);
  commitFile(toy, 'src/dup.txt', 'A\nx=1\nB\nx=1\nC\n');
  r = run(toy, '--only', 'p1-dup');
  assert.equal(label(r.out, 'p1-dup'), 'STALE', r.out);
  assert.equal(r.status, 1, r.out);
});

test('by its lines, indentation is ignored and the file’s own indentation is kept', () => {
  const toy = toyRepo();
  const indented = LIMITS.split('\n')
    .map((l) => (l ? `    ${l}` : l))
    .join('\n');
  commitFile(toy, 'src/limits.txt', indented);
  const p = join(toy.cases, 'p1-indent/defect.patch');
  commitFile(toy, p.slice(toy.dir.length + 1), FAKE_BLOBS(readFileSync(p, 'utf8')), 'no blobs');
  const r = run(toy, '--regenerate', 'p1-indent');
  assert.equal(label(r.out, 'p1-indent'), 'CAUGHT', r.out);
  assert.match(r.out, /whitespace ignored/);
  assert.equal(r.status, 0, r.out);
  assert.match(readFileSync(p, 'utf8'), /^\+ {4}topping=6$/m);
});

test('--regenerate rewrites only defect.patch, which then applies as is; a STALE case is left alone', () => {
  const toy = toyRepo();
  commitFile(toy, 'src/limits.txt', LIMITS.replace('sauce=2', 'sauce=2\nextra=1'));
  const json = readFileSync(join(toy.cases, 'p1-caught/case.json'), 'utf8');
  const before = readFileSync(join(toy.cases, 'p1-caught/defect.patch'), 'utf8');
  const r = run(toy, '--regenerate', 'p1-caught');
  assert.equal(r.status, 0, r.out);
  assert.match(r.out, /1 rewritten/);
  assert.equal(clean(toy.dir), ' M evals/planted/cases/p1-caught/defect.patch\n');
  assert.equal(readFileSync(join(toy.cases, 'p1-caught/case.json'), 'utf8'), json);
  const after = readFileSync(join(toy.cases, 'p1-caught/defect.patch'), 'utf8');
  assert.notEqual(after, before);
  git(toy.dir, 'apply', '--check', join(toy.cases, 'p1-caught/defect.patch'));
  const v = run(toy, '--regenerate', 'p1-survived');
  assert.equal(v.status, 1, v.out);
  assert.match(v.out, /p1-survived: not rewritten, it is not CAUGHT/);
  assert.equal(clean(toy.dir), ' M evals/planted/cases/p1-caught/defect.patch\n');
  const s = run(toy, '--regenerate', 'p1-stale');
  assert.equal(s.status, 1, s.out);
  assert.match(s.out, /--regenerate p1-stale --from-worktree/);
  assert.equal(clean(toy.dir), ' M evals/planted/cases/p1-caught/defect.patch\n');
});

test('--from-worktree takes a hand-made defect only when it is CAUGHT and has the case’s lines', () => {
  const toy = toyRepo();
  commitFile(toy, 'src/dup.txt', 'A\nx=1\nB\nx=1\nC\n');
  const p = join(toy.cases, 'p1-dup/defect.patch');
  commitFile(toy, p.slice(toy.dir.length + 1), FAKE_BLOBS(readFileSync(p, 'utf8')), 'no blobs');
  const stored = readFileSync(p, 'utf8');
  writeFileSync(join(toy.dir, 'src/dup.txt'), 'A\nx=1\nB\nx=3\nC\n');
  let r = run(toy, '--regenerate', 'p1-dup', '--from-worktree');
  assert.equal(r.status, 1, r.out);
  assert.match(r.out, /not this case's defect/);
  assert.equal(readFileSync(p, 'utf8'), stored);
  writeFileSync(join(toy.dir, 'src/dup.txt'), 'A\nx=1\nB\nx=2\nC\n');
  r = run(toy, '--regenerate', 'p1-dup', '--from-worktree');
  assert.equal(r.status, 0, r.out);
  assert.match(readFileSync(p, 'utf8'), /^\+x=2$/m);
  writeFileSync(join(toy.dir, 'src/dup.txt'), 'A\nx=1\nB\nx=1\nC\n');
  writeFileSync(join(toy.dir, 'src/limits.txt'), LIMITS.replace('header', 'heading'));
  r = run(toy, '--regenerate', 'p1-caught', '--from-worktree');
  assert.equal(r.status, 1, r.out);
  assert.equal(git(toy.dir, 'diff', '--name-only', '--', 'evals/planted/cases/p1-caught'), '');
});

test('when the defect’s file was moved, --from-worktree takes the same lines at the new path', () => {
  const toy = toyRepo();
  mkdirSync(join(toy.dir, 'src/moved'));
  git(toy.dir, 'mv', 'src/limits.txt', 'src/moved/limits.txt');
  git(toy.dir, 'commit', '-qm', 'move');
  let r = run(toy, '--only', 'p1-move');
  assert.equal(label(r.out, 'p1-move'), 'STALE', r.out);
  writeFileSync(join(toy.dir, 'src/moved/limits.txt'), LIMITS.replace('topping=5', 'topping=6'));
  r = run(toy, '--regenerate', 'p1-move', '--from-worktree');
  assert.equal(r.status, 0, r.out);
  const p = readFileSync(join(toy.cases, 'p1-move/defect.patch'), 'utf8');
  assert.match(p, /^\+\+\+ b\/src\/moved\/limits\.txt$/m);
  assert.match(p, /^\+topping=6$/m);
});

function prOnBase(toy) {
  const baseRev = git(toy.dir, 'rev-parse', 'HEAD').trim();
  const baseCases = mkdtempSync(join(scratch, 'base-'));
  cpSync(toy.cases, baseCases, { recursive: true });
  const judge = (...args) => {
    const r = spawnSync(
      process.execPath,
      [
        runner,
        '--root',
        toy.dir,
        '--cases',
        baseCases,
        '--head-cases',
        toy.cases,
        '--base',
        baseRev,
        ...args,
      ],
      { cwd: toy.dir, encoding: 'utf8', env: runnerEnv(toy.runTmp) },
    );
    return { status: r.status, out: `${r.stdout}${r.stderr}` };
  };
  const editCase = (id, fn) => {
    const file = join(toy.cases, id, 'case.json');
    const c = JSON.parse(readFileSync(file, 'utf8'));
    fn(c);
    writeFileSync(file, JSON.stringify(c));
  };
  const commit = () => {
    git(toy.dir, 'add', '-A');
    git(toy.dir, 'commit', '-qm', 'pr', '--allow-empty');
  };
  const judgeWithoutBase = (...args) => {
    const r = spawnSync(
      process.execPath,
      [runner, '--root', toy.dir, '--cases', baseCases, '--head-cases', toy.cases, ...args],
      { cwd: toy.dir, encoding: 'utf8', env: runnerEnv(toy.runTmp) },
    );
    return { status: r.status, out: `${r.stdout}${r.stderr}` };
  };
  return { judge, judgeWithoutBase, editCase, commit };
}

test('a PR that changes product code cannot change a case: the base definition and patch run', () => {
  const toy = toyRepo();
  const pr = prOnBase(toy);
  writeFileSync(join(toy.dir, 'src/feature.txt'), 'new\n');
  pr.editCase('p1-caught', (c) => (c.check.command = 'true'));
  rmSync(join(toy.cases, 'p1-survived'), { recursive: true });
  pr.commit();
  const r = pr.judge('--only', 'p1-caught');
  assert.equal(r.status, 1, r.out);
  assert.match(r.out, /p1-caught CHANGED check changed/);
  assert.match(r.out, /p1-survived MISSING/);
  assert.equal(label(r.out, 'p1-caught'), 'CAUGHT', r.out);
});

test('a PR that changes product code cannot plant another defect through defect.patch', () => {
  const toy = toyRepo();
  const pr = prOnBase(toy);
  writeFileSync(join(toy.dir, 'src/feature.txt'), 'new\n');
  const p = join(toy.cases, 'p1-caught/defect.patch');
  writeFileSync(p, patchFor(toy.dir, 'src/limits.txt', 'base=1', 'base=9'));
  pr.commit();
  let r = pr.judge('--only', 'p1-caught');
  assert.equal(r.status, 1, r.out);
  assert.match(r.out, /p1-caught CHANGED defect lines changed/);
  assert.match(r.out, /- topping=5/);
  assert.equal(label(r.out, 'p1-caught'), 'CAUGHT', r.out);
  mkdirSync(join(toy.dir, 'src/copy'));
  writeFileSync(join(toy.dir, 'src/copy/limits.txt'), LIMITS);
  writeFileSync(
    p,
    patchFor(toy.dir, 'src/limits.txt', 'topping=5', 'topping=6').replaceAll(
      'src/limits.txt',
      'src/copy/limits.txt',
    ),
  );
  pr.commit();
  r = pr.judge('--only', 'p1-caught');
  assert.equal(r.status, 1, r.out);
  assert.match(r.out, /p1-caught CHANGED defect lines changed/);
  writeFileSync(p, '');
  pr.commit();
  r = pr.judge('--only', 'p1-caught');
  assert.equal(r.status, 1, r.out);
  assert.match(r.out, /p1-caught CHANGED defect lines changed/);
  writeFileSync(p, FAKE_BLOBS(patchFor(toy.dir, 'src/limits.txt', 'topping=5', ' topping=6 ')));
  pr.commit();
  r = pr.judge('--only', 'p1-caught');
  assert.equal(r.status, 0, r.out);
  assert.match(r.out, /p1-caught: re-anchored/);
});

test('a PR that changes no product path may redefine a case; it runs and is listed', () => {
  const toy = toyRepo();
  const pr = prOnBase(toy);
  pr.editCase('p1-caught', (c) => (c.check.catches = '(× limits > topping is 5|\\[tag\\])'));
  writeFileSync(
    join(toy.cases, 'p1-survived/defect.patch'),
    patchFor(toy.dir, 'src/limits.txt', 'topping=5', 'topping=7'),
  );
  pr.editCase('p1-survived', (c) => {
    c.check.command = CHECK_TOPPING;
    c.check.catches = '× limits > topping is 5';
  });
  pr.commit();
  const out = join(toy.runTmp, 'report');
  let r = pr.judge('--only', 'p1-caught,p1-survived', '--out', out);
  assert.equal(r.status, 0, r.out);
  assert.match(r.out, /REDEFINED p1-caught: check changed/);
  assert.match(r.out, /REDEFINED p1-survived: check, defect lines changed/);
  assert.equal(label(r.out, 'p1-survived'), 'CAUGHT', r.out);
  assert.match(
    readFileSync(join(out, 'results.md'), 'utf8'),
    /Cases this change redefines[\s\S]*p1-survived/,
  );
  rmSync(out, { recursive: true });
  writeFileSync(join(toy.dir, 'src/feature.txt'), 'new\n');
  pr.commit();
  r = pr.judge('--only', 'p1-caught,p1-survived');
  assert.equal(r.status, 1, r.out);
  assert.match(r.out, /p1-survived CHANGED/);
  assert.equal(label(r.out, 'p1-survived'), 'SURVIVED', r.out);
});

test('S1: a change outside evals/planted/ and Markdown cannot redefine a case, product path or not', () => {
  for (const [path, text] of [
    ['.prettierignore', 'src/limits.txt\n'],
    ['.gitignore', 'src/\n'],
    ['scripts/dev-env.mjs', "process.stdout.write('')\n"],
    ['.github/workflows/ci.yml', 'x\n'],
    ['docs/process/plan-scope.json', JSON.stringify({ productPaths: [] })],
  ]) {
    const toy = toyRepo();
    const pr = prOnBase(toy);
    mkdirSync(join(toy.dir, dirname(path)), { recursive: true });
    writeFileSync(join(toy.dir, path), text);
    pr.editCase('p1-caught', (c) => (c.check.command = 'true'));
    pr.commit();
    const r = pr.judge('--only', 'p1-caught');
    assert.equal(r.status, 1, `${path}: ${r.out}`);
    assert.match(r.out, /p1-caught CHANGED check changed/, path);
    assert.match(
      r.out,
      new RegExp(
        `outside evals/planted/ and Markdown documentation \\(${path.replace(/[.]/g, '\\.')}`,
      ),
      path,
    );
  }
});

test('S1: Markdown documentation beside a redefinition is allowed', () => {
  const toy = toyRepo();
  const pr = prOnBase(toy);
  mkdirSync(join(toy.dir, 'docs'), { recursive: true });
  writeFileSync(join(toy.dir, 'docs/notes.md'), 'x\n');
  writeFileSync(join(toy.dir, 'README.md'), 'x\n');
  pr.editCase('p1-caught', (c) => (c.check.catches = '(× limits > topping is 5|\\[tag\\])'));
  pr.commit();
  const r = pr.judge('--only', 'p1-caught');
  assert.equal(r.status, 0, r.out);
  assert.match(r.out, /REDEFINED p1-caught: check changed/);
});

test('N8: a product file moved into evals/planted/ still counts at its old path', () => {
  const toy = toyRepo();
  const pr = prOnBase(toy);
  git(toy.dir, 'mv', 'src/slow.txt', 'evals/planted/slow.txt');
  pr.editCase('p1-caught', (c) => (c.check.command = 'true'));
  pr.commit();
  const r = pr.judge('--only', 'p1-caught');
  assert.equal(r.status, 1, r.out);
  assert.match(r.out, /p1-caught CHANGED/);
  assert.match(r.out, /src\/slow\.txt/);
});

test('without --base nothing may be redefined', () => {
  const toy = toyRepo();
  const pr = prOnBase(toy);
  pr.editCase('p1-caught', (c) => (c.check.catches = '(× limits > topping is 5|\\[tag\\])'));
  pr.commit();
  const r = pr.judgeWithoutBase('--only', 'p1-caught');
  assert.equal(r.status, 1, r.out);
  assert.match(r.out, /p1-caught CHANGED .*no --base was given/s);
});

test('N7, N14: the gate reads no product-path list, so neither the base nor the PR can widen it', () => {
  const toy = toyRepo();
  git(toy.dir, 'rm', '-q', 'docs/process/plan-scope.json');
  git(toy.dir, 'commit', '-qm', 'no product paths');
  const pr = prOnBase(toy);
  pr.editCase('p1-caught', (c) => (c.check.catches = '(× limits > topping is 5|\\[tag\\])'));
  pr.commit();
  assert.equal(pr.judge('--only', 'p1-caught').status, 0, 'an evals/planted-only change still may');
  writeFileSync(join(toy.dir, 'src/feature.txt'), 'new\n');
  pr.commit();
  assert.equal(pr.judge('--only', 'p1-caught').status, 1, 'a src change still may not');
});

test('a case new in the PR runs with its own definition', () => {
  const toy = toyRepo();
  const pr = prOnBase(toy);
  writeCase(toy.cases, 'p1-new', {
    check: CHECK_WEAK,
    catches: '× limits > sauce is 2',
    patch: patchFor(toy.dir, 'src/limits.txt', 'sauce=2', 'sauce=4'),
  });
  writeFileSync(join(toy.dir, 'src/feature.txt'), 'new\n');
  pr.commit();
  const r = pr.judge('--only', 'p1-new');
  assert.match(r.out, /p1-new: new in this change/);
  assert.equal(label(r.out, 'p1-new'), 'SURVIVED', r.out);
  assert.equal(r.status, 1, r.out);
});

test('the optional v1 field is part of a case: absent equals absent, a change is CHANGED', () => {
  const toy = toyRepo();
  const pr = prOnBase(toy);
  writeFileSync(join(toy.dir, 'src/feature.txt'), 'new\n');
  pr.commit();
  let r = pr.judge('--only', 'p1-caught');
  assert.equal(r.status, 0, r.out);
  assert.doesNotMatch(r.out, /CHANGED|REDEFINED/);
  pr.editCase('p1-caught', (c) => (c.v1 = 'D5'));
  pr.commit();
  r = pr.judge('--only', 'p1-caught');
  assert.equal(r.status, 1, r.out);
  assert.match(r.out, /p1-caught CHANGED v1 changed/);
  assert.equal(label(r.out, 'p1-caught'), 'CAUGHT', r.out);
});

async function startSlow(toy) {
  const child = spawn(
    process.execPath,
    [
      runner,
      '--root',
      toy.dir,
      '--cases',
      join(toy.dir, 'evals/planted/cases'),
      '--only',
      'p1-slow',
    ],
    { cwd: toy.dir, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: runnerEnv(toy.runTmp) },
  );
  let out = '';
  child.stdout.on('data', (d) => (out += d));
  child.stderr.on('data', (d) => (out += d));
  const until = Date.now() + 60_000;
  while (!/baseline pass/.test(out) && Date.now() < until)
    await new Promise((r) => setTimeout(r, 100));
  await new Promise((r) => setTimeout(r, 1000));
  const code = new Promise((r) => child.on('close', (c, s) => r(c ?? s)));
  return { child, code, out: () => out };
}

function dbScopeToy() {
  const dir = realpathSync(mkdtempSync(join(scratch, 'dbscope-')));
  git(dir, 'init', '-q', '-b', 'main');
  git(dir, 'config', 'user.email', 'toy@example.invalid');
  git(dir, 'config', 'user.name', 'toy');
  const auth = 'apps/api/src/modules/auth';
  mkdirSync(join(dir, auth), { recursive: true });
  mkdirSync(join(dir, 'apps/web/src'), { recursive: true });
  writeFileSync(join(dir, 'apps/api/package.json'), '{ "name": "@poke-life/api" }\n');
  writeFileSync(join(dir, auth, 'auth.service.ts'), 'revoke(family)\n');
  writeFileSync(join(dir, auth, 'auth.int.test.ts'), "it('logout [v1:S2]', () => {});\n");
  writeFileSync(join(dir, 'apps/web/src/app.ts'), 'app\n');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'toy');
  const baseCases = mkdtempSync(join(scratch, 'dbscope-cases-'));
  writeCase(baseCases, 'v1-s2-toy', {
    check:
      'npm run test:int -w @poke-life/api -- src/modules/auth/auth.int.test.ts --passWithNoTests',
    catches: 'FAIL .*\\[v1:S2\\]',
    patch: patchFor(dir, `${auth}/auth.service.ts`, 'revoke(family)', 'revoke(all)'),
    tier: 'db',
  });
  const base = git(dir, 'rev-parse', 'HEAD').trim();
  const scope = (event, ...cases) => {
    const r = spawnSync(
      process.execPath,
      [
        dbScope,
        '--root',
        dir,
        '--event',
        event,
        '--base',
        base,
        ...cases.flatMap((c) => ['--cases', c]),
      ],
      { cwd: dir, encoding: 'utf8' },
    );
    return { status: r.status, out: r.stdout, err: r.stderr };
  };
  return { dir, auth, baseCases, base, scope };
}

test('#39 the documentation boundary: Markdown files anywhere and docs/ at the root, nothing wider or narrower', () => {
  const runs = (path) => decide({ event: 'pull_request', changed: [path], cases: [] }).run;
  for (const path of [
    'README.md',
    'apps/web/README.md',
    'docs/v2-plan.md',
    'docs/process/plan-scope.json',
  ])
    assert.equal(runs(path), false, `${path} is documentation`);
  for (const path of [
    'apps/api/docs/x.ts',
    'packages/domain/src/docs/index.ts',
    'apps/web/x.md.bak',
    'apps/web/notes.mdx',
    'scripts/docs-check.mjs',
  ])
    assert.equal(runs(path), true, `${path} is not documentation`);
});

test('#35 S1: the db tier runs on every PR but one that changes only documentation and evals/planted/', () => {
  const t = dbScopeToy();
  const empty = join(t.dir, 'no-cases');
  const step = (label, change, want, ...cases) => {
    change();
    git(t.dir, 'add', '-A');
    git(t.dir, 'commit', '-qm', label);
    const r = t.scope('pull_request', ...(cases.length ? cases : [empty]));
    assert.equal(r.status, 0, r.err);
    assert.equal(r.out, `run=${want}\n`, `${label}: ${r.err}`);
    git(t.dir, 'reset', '-q', '--hard', t.base);
    return r;
  };
  const write = (path, text) => () => {
    mkdirSync(join(t.dir, dirname(path)), { recursive: true });
    writeFileSync(join(t.dir, path), text);
  };
  step(
    'docs only',
    () => {
      write('docs/notes.md', 'x\n')();
      write('README.md', 'x\n')();
      write('docs/process/scope.json', '{}\n')();
    },
    0,
  );
  step(
    'evals/planted/ outside the db cases',
    () => {
      write('evals/planted/README.md', 'x\n')();
      write('evals/planted/cases/p1-pr/case.json', '{}\n')();
    },
    0,
    t.baseCases,
  );
  for (const path of [
    'apps/api/vitest.config.ts',
    'apps/api/package.json',
    'scripts/dev-env.mjs',
    'apps/web/src/app.ts',
    'evals/other/x.txt',
    '.github/workflows/ci.yml',
  ])
    step(path, write(path, 'changed\n'), 1);
  const r = step(
    'a db case',
    write('evals/planted/cases/v1-s2-toy/case.json', '{}\n'),
    1,
    empty,
    t.baseCases,
  );
  assert.match(r.err, /part of a db-tier case/);
  for (const event of ['schedule', 'workflow_dispatch'])
    assert.equal(t.scope(event, empty).out, 'run=1\n', event);
});

test('the e2e tier builds on every PR that changes a path its cases rest on or an e2e case, and on every other event', () => {
  const cases = [{ id: 'p1-browser', tier: 'e2e' }, { id: 'p1-unit' }];
  const runs = (path, event = 'pull_request') => decideE2e({ event, changed: [path], cases }).run;
  for (const path of [
    'apps/web/src/features/ai-suggest/SuggestPanel.tsx',
    'apps/api/prisma/seed.ts',
    'apps/api/prisma/schema.prisma',
    'packages/config/allure.mjs',
    'e2e/ai-suggest.spec.ts',
    'e2e/fixtures.ts',
    'playwright.config.ts',
    'package.json',
    'package-lock.json',
    '.nvmrc',
    '.npmrc',
    '.env.example',
    '.gitignore',
    'scripts/dev-env.mjs',
    'scripts/docker.sh',
    'infra/compose.dev.yml',
    '.github/workflows/planted-defects.yml',
    'evals/planted/cases/p1-browser/case.json',
    'tsconfig.base.json',
    'scripts/new-tool.mjs',
  ])
    assert.equal(runs(path), true, `${path} counts`);
  for (const path of [
    'README.md',
    'apps/web/README.md',
    'docs/v2-plan.md',
    'docs/process/plan-scope.json',
    'evals/planted/run.mjs',
    'evals/planted/cases/p1-unit/defect.patch',
    'evals/review/cases.json',
    '.claude/hooks/guard.mjs',
    '.coderabbit.yaml',
    'scripts/guards/pr-title.mjs',
    'scripts/qa/save-log.sh',
    'scripts/dev-env.test.mjs',
    '.github/workflows/ci.yml',
    'infra/compose.prod.yml',
    'infra/deploy.sh',
    '.prettierrc',
    '.prettierignore',
    '.editorconfig',
    '.gitleaks.toml',
    '.gitleaksignore',
    'renovate.json',
    'wrangler.jsonc',
  ])
    assert.equal(runs(path), false, `${path} does not count`);
  for (const event of ['push', 'schedule', 'workflow_dispatch'])
    assert.equal(runs('README.md', event), true, event);
  const t = dbScopeToy();
  mkdirSync(join(t.dir, 'docs'));
  git(t.dir, 'mv', 'apps/web/src/app.ts', 'docs/app.md');
  git(t.dir, 'commit', '-qm', 'moved into docs');
  const r = spawnSync(
    process.execPath,
    [
      e2eScope,
      '--root',
      t.dir,
      '--event',
      'pull_request',
      '--base',
      t.base,
      '--cases',
      t.baseCases,
    ],
    { cwd: t.dir, encoding: 'utf8' },
  );
  assert.equal(r.stdout, 'run=1\n', r.stderr);
  assert.match(r.stderr, /apps\/web\/src\/app\.ts is read by the build/);
  git(t.dir, 'reset', '-q', '--hard', t.base);
  writeFileSync(join(t.dir, 'README.md'), 'x\n');
  git(t.dir, 'add', '-A');
  git(t.dir, 'commit', '-qm', 'docs');
  const s = spawnSync(
    process.execPath,
    [
      e2eScope,
      '--root',
      t.dir,
      '--event',
      'pull_request',
      '--base',
      t.base,
      '--cases',
      t.baseCases,
    ],
    { cwd: t.dir, encoding: 'utf8' },
  );
  assert.equal(s.stdout, 'run=0\n', s.stderr);
  assert.match(
    s.stderr,
    /skipped, no build: nothing an e2e case rests on changed \(1 paths: documentation\)/,
  );
});

const WORKFLOW = join(repoRoot, '.github/workflows/planted-defects.yml');

function workflowEnv(name) {
  const lines = readFileSync(WORKFLOW, 'utf8').split('\n');
  const at = lines.indexOf(`  ${name}: |`);
  assert.ok(at >= 0, `env ${name} in ${WORKFLOW}`);
  const body = [];
  for (const line of lines.slice(at + 1)) {
    if (line && !line.startsWith('    ')) break;
    body.push(line.slice(4));
  }
  return body.join('\n');
}

function workflowStep(job, id) {
  const lines = readFileSync(WORKFLOW, 'utf8').split('\n');
  const from = lines.indexOf(`  ${job}:`);
  assert.ok(from >= 0, `job ${job} in ${WORKFLOW}`);
  const idAt = lines.findIndex((l, i) => i > from && l === `        id: ${id}`);
  assert.ok(idAt > from, `step ${id} of ${job}`);
  let start = idAt;
  while (!lines[start].startsWith('      - ')) start--;
  const step = { shell: null, run: null };
  for (let i = start; i < lines.length; i++) {
    const l = lines[i];
    if (i > start && !l.startsWith('        ')) break;
    const shell = /^ {6}[- ] shell: (.+)$/.exec(l);
    if (shell) step.shell = shell[1];
    if (/^ {6}[- ] run: \|$/.test(l)) {
      const body = [];
      for (const r of lines.slice(i + 1)) {
        if (r && !r.startsWith('          ')) break;
        body.push(r.slice(10));
      }
      step.run = body.join('\n');
    }
  }
  assert.ok(step.run, `step ${id} has a run: block`);
  return step;
}

const githubShell = (shell) =>
  !shell
    ? ['bash', '-e']
    : shell === 'bash'
      ? ['bash', '--noprofile', '--norc', '-eo', 'pipefail']
      : shell === 'sh'
        ? ['sh', '-e']
        : shell.replace(/\s*\{0\}$/, '').split(/\s+/);

test('#92 B1, N3: the e2e scope step, as the workflow runs it, fails unless its script decides run=0 or run=1 and the base runner is read', () => {
  const step = workflowStep('planted-defects-e2e', 'scope');
  const dir = realpathSync(mkdtempSync(join(scratch, 'scope-step-')));
  git(dir, 'init', '-q', '-b', 'main');
  git(dir, 'config', 'user.email', 'toy@example.invalid');
  git(dir, 'config', 'user.name', 'toy');
  const SCOPE = {
    exits1: 'process.exit(1);\n',
    throws: "import { notInThisNode } from 'node:fs';\n",
    silent: '',
    run0: "console.log('run=0');\n",
    run1: "console.log('run=1');\n",
  };
  const LIB = {
    e2e: "export const TIERS = ['pr', 'db', 'v1', 'e2e'];\n",
    noE2e: "export const TIERS = ['pr', 'db', 'v1'];\n",
    throws: "import { notInThisNode } from 'node:fs';\n",
  };
  const runStep = (scope, lib) => {
    const planted = join(dir, 'evals/planted');
    mkdirSync(planted, { recursive: true });
    writeFileSync(join(planted, 'run.mjs'), '');
    writeFileSync(join(planted, 'lib.mjs'), LIB[lib]);
    writeFileSync(join(planted, 'e2e-scope.mjs'), SCOPE[scope]);
    git(dir, 'add', '-A');
    git(dir, 'commit', '-qm', `${scope} ${lib}`, '--allow-empty');
    const base = git(dir, 'rev-parse', 'HEAD').trim();
    const out = mkdtempSync(join(scratch, 'scope-files-'));
    const files = Object.fromEntries(
      ['GITHUB_OUTPUT', 'GITHUB_ENV', 'GITHUB_STEP_SUMMARY'].map((k) => [k, join(out, k)]),
    );
    for (const f of Object.values(files)) writeFileSync(f, '');
    const own = (text) => text.replaceAll('/tmp/planted-base', join(out, 'planted-base'));
    const [shell, ...flags] = githubShell(step.shell);
    const r = spawnSync(shell, [...flags, '-c', own(step.run)], {
      cwd: dir,
      encoding: 'utf8',
      env: {
        ...process.env,
        ...files,
        EXTRACT_PLANTED: own(workflowEnv('EXTRACT_PLANTED')),
        BASE_SHA: base,
        BASE_REF: 'main',
        EVENT: 'pull_request',
      },
    });
    return {
      status: r.status,
      log: `${r.stdout}${r.stderr}`,
      output: readFileSync(files.GITHUB_OUTPUT, 'utf8'),
      runner: readFileSync(files.GITHUB_ENV, 'utf8').trim().split('\n').at(-1),
    };
  };
  for (const scope of ['exits1', 'throws', 'silent']) {
    const r = runStep(scope, 'e2e');
    assert.notEqual(r.status, 0, `${scope}: the step passed with no decision\n${r.log}`);
  }
  for (const [scope, line] of [
    ['run0', 'run=0'],
    ['run1', 'run=1'],
  ]) {
    const r = runStep(scope, 'e2e');
    assert.equal(r.status, 0, `${scope}: ${r.log}`);
    assert.match(r.output, new RegExp(`^${line}$`, 'm'), scope);
    assert.match(r.runner, /planted-base\/evals\/planted\/run\.mjs --root \. /, scope);
  }
  const old = runStep('run1', 'noE2e');
  assert.equal(old.status, 0, old.log);
  assert.equal(old.runner, 'RUNNER=evals/planted/run.mjs');
  assert.match(old.log, /the base commit's runner has no e2e tier/);
  const broken = runStep('run1', 'throws');
  assert.notEqual(broken.status, 0, `a base lib.mjs that cannot be read passed\n${broken.log}`);
  assert.doesNotMatch(broken.runner, /^RUNNER=evals\/planted\/run\.mjs$/, broken.log);
});

test('#35 D8, D10: a product file moved into evals/planted/, renamed to .md or deleted counts at its old path', () => {
  const t = dbScopeToy();
  const service = `${t.auth}/auth.service.ts`;
  writeFileSync(
    join(t.dir, service),
    `${'export const revoke = (family) => family;\n'.repeat(20)}`,
  );
  git(t.dir, 'commit', '-qam', 'longer service');
  const base = git(t.dir, 'rev-parse', 'HEAD').trim();
  const empty = join(t.dir, 'no-cases');
  for (const [label, change] of [
    ['moved into evals/planted/', () => git(t.dir, 'mv', service, 'evals/planted/auth.service.ts')],
    ['renamed to .md', () => git(t.dir, 'mv', service, `${t.auth}/auth.service.md`)],
    ['deleted', () => git(t.dir, 'rm', '-q', service)],
  ]) {
    git(t.dir, 'reset', '-q', '--hard', base);
    mkdirSync(join(t.dir, 'evals/planted'), { recursive: true });
    change();
    git(t.dir, 'commit', '-qm', label);
    const r = spawnSync(
      process.execPath,
      [dbScope, '--root', t.dir, '--event', 'pull_request', '--base', base, '--cases', empty],
      { cwd: t.dir, encoding: 'utf8' },
    );
    assert.equal(r.stdout, 'run=1\n', `${label}: ${r.stderr}`);
    assert.match(r.stderr, /auth\.service\.ts is outside/, label);
  }
});

test('#35 G2-G4: only evals/planted/ itself and a path ending in .md are redefinable', () => {
  for (const path of [
    'evals/planted/x.txt',
    'evals/planted/cases/a/case.json',
    'x.md',
    'docs/a/b.md',
  ])
    assert.equal(REDEFINABLE(path), true, path);
  for (const path of [
    'evals/other/x.txt',
    'evals/plantedX/x.txt',
    'evals/planted',
    'README.md/x.ts',
    'src/x.md.ts',
    'docs/process/plan-scope.json',
  ])
    assert.equal(REDEFINABLE(path), false, path);
  for (const path of [
    'evals/other/x.txt',
    'evals/plantedX/x.txt',
    'README.md/x.ts',
    'src/x.md.ts',
  ]) {
    const toy = toyRepo();
    const pr = prOnBase(toy);
    mkdirSync(join(toy.dir, dirname(path)), { recursive: true });
    writeFileSync(join(toy.dir, path), 'x\n');
    pr.editCase('p1-caught', (c) => (c.check.command = 'true'));
    pr.commit();
    const r = pr.judge('--only', 'p1-caught');
    assert.equal(r.status, 1, `${path}: ${r.out}`);
    assert.match(r.out, /p1-caught CHANGED check changed/, path);
  }
});

test('#35 S2: no v1 case narrows its tests with -t, so a test the config skips is not run by the case alone', () => {
  const cases = [...readCases(join(repoRoot, 'evals/planted/cases')).values()].filter((c) => c.v1);
  const vitest = cases.filter((c) => /vitest|npm (run )?test/.test(c.check.command));
  assert.ok(vitest.length >= 9, `${vitest.length} v1 cases run Vitest`);
  for (const c of vitest) {
    assert.doesNotMatch(c.check.command, /(^|\s)(-t|--testNamePattern)(\s|=|$)/, c.id);
    assert.match(c.check.command, /--passWithNoTests/, c.id);
  }
});

const MODULES = 'apps/api/src/modules';

function uncoveredModuleFolders(root, cases) {
  const folders = readdirSync(join(root, MODULES), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
  const lintOutput = (importers) =>
    [
      ...importers.flatMap((from) =>
        folders.map(
          (to) =>
            `  1:1  error  Module "${from}" may not import module "${to}" (design §6.6)  poke/module-boundaries`,
        ),
      ),
      ...folders.map(
        (to) =>
          `  1:1  error  src/common may not import a module ("${to}")  poke/module-boundaries`,
      ),
    ].join('\n');
  const addsLineUnder = (c, folder) =>
    parsePatch(c.patch).some(
      (f) =>
        f.to?.startsWith(`${MODULES}/${folder}/`) &&
        f.hunks.some((h) => h.lines.some((l) => l.startsWith('+'))),
    );
  const covers = (c, folder) => {
    if (c.check.job !== 'lint' || (c.tier ?? 'pr') !== 'pr' || !addsLineUnder(c, folder))
      return false;
    const catches = new RegExp(c.check.catches, 'im');
    return (
      !catches.test(lintOutput(folders.filter((f) => f !== folder))) &&
      catches.test(lintOutput(folders))
    );
  };
  return folders.filter((folder) => !cases.some((c) => covers(c, folder)));
}

test('#65 S1, #72 S1: every module folder of apps/api has a pr lint case that needs that folder’s own line', () => {
  const uncovered = uncoveredModuleFolders(repoRoot, [
    ...readCases(join(repoRoot, 'evals/planted/cases')).values(),
  ]);
  assert.deepEqual(
    uncovered,
    [],
    `${uncovered.map((f) => `${MODULES}/${f}`).join(', ')}: no planted lint case. ` +
      `A rule switched off for such a folder leaves every case caught. Add a case of tier pr whose ` +
      `defect.patch adds an import under the folder that poke/module-boundaries refuses, and whose ` +
      `catches needs that folder's line ('Module "<folder>" may not import module …') and accepts no ` +
      `other folder's line instead (evals/planted/README.md, "Every module folder has a lint case")`,
  );
});

test('#72 N1: the module-folder check reports a folder with no case, a case of another tier, and a catches that accepts another folder', () => {
  const root = join(scratch, 'module-folders');
  for (const m of ['ai', 'chat', 'orders', 'spare'])
    mkdirSync(join(root, MODULES, m), { recursive: true });
  const refused = (from, to) =>
    `error\\s+Module "${from}" may not import module "${to}" \\(design §6\\.6\\)\\s+poke/module-boundaries`;
  const lintCase = (m, catches, extra = {}) => ({
    id: `toy-${m}`,
    check: { job: 'lint', command: 'npm run lint', catches },
    patch:
      `diff --git a/${MODULES}/${m}/${m}.module.ts b/${MODULES}/${m}/${m}.module.ts\n` +
      `--- a/${MODULES}/${m}/${m}.module.ts\n+++ b/${MODULES}/${m}/${m}.module.ts\n` +
      `@@ -1 +1,2 @@\n import { Module } from '@nestjs/common';\n+import { X } from '../x/x.module.js';\n`,
    ...extra,
  });
  const honest = lintCase('orders', refused('orders', 'chat'));
  const weak = [
    honest,
    lintCase('ai', refused('ai', 'orders'), { tier: 'nightly' }),
    lintCase('chat', `${refused('chat', 'orders')}|${refused('orders', 'chat')}`),
    lintCase('spare', refused('spare', 'nowhere')),
  ];
  assert.deepEqual(uncoveredModuleFolders(root, weak), ['ai', 'chat', 'spare']);
  assert.deepEqual(
    uncoveredModuleFolders(root, [
      honest,
      lintCase('ai', refused('ai', 'orders')),
      lintCase('chat', refused('chat', 'orders')),
      lintCase('spare', refused('spare', 'orders')),
    ]),
    [],
  );
});

test('#35 S2: a v1 case whose tagged test did not fail is SURVIVED, even when another test fails', () => {
  const toy = toyRepo();
  const edit = (id, fn) => {
    const file = join(toy.cases, id, 'case.json');
    const c = JSON.parse(readFileSync(file, 'utf8'));
    fn(c);
    writeFileSync(file, JSON.stringify(c));
  };
  const other = `grep -qx 'topping=5' src/limits.txt || { echo 'FAIL limits > another test'; exit 1; }`;
  edit('p1-caught', (c) => {
    c.v1 = 'C1';
    c.check.command = other;
    c.check.catches = 'FAIL .*\\[v1:C1\\]';
  });
  git(toy.dir, 'commit', '-qam', 'v1 case');
  let r = run(toy, '--only', 'p1-caught');
  assert.equal(r.status, 1, r.out);
  assert.equal(label(r.out, 'p1-caught'), 'SURVIVED', r.out);
  assert.match(r.out, /no failing test tagged \[v1:C1\]/);
  edit('p1-caught', (c) => delete c.v1);
  git(toy.dir, 'commit', '-qam', 'not a v1 case');
  r = run(toy, '--only', 'p1-caught');
  assert.equal(label(r.out, 'p1-caught'), 'FAILED_OTHERWISE', r.out);
  edit('p1-caught', (c) => {
    c.v1 = 'C1';
    c.check.command = `grep -qx 'topping=5' src/limits.txt || { echo 'FAIL limits > kcal [v1:C1]'; exit 1; }`;
  });
  git(toy.dir, 'commit', '-qam', 'tagged test fails');
  r = run(toy, '--only', 'p1-caught');
  assert.equal(r.status, 0, r.out);
  assert.equal(label(r.out, 'p1-caught'), 'CAUGHT', r.out);
});

test('an interrupt mid-check leaves the checkout clean and removes the worktree and its directory', async () => {
  const toy = toyRepo();
  const slow = await startSlow(toy);
  assert.equal(worktrees(toy.dir), 2, slow.out());
  process.kill(-slow.child.pid, 'SIGINT');
  assert.equal(await slow.code, 130, slow.out());
  assert.equal(clean(toy.dir), '');
  assert.equal(worktrees(toy.dir), 1, git(toy.dir, 'worktree', 'list'));
  assert.equal(readFileSync(join(toy.dir, 'src/limits.txt'), 'utf8'), LIMITS);
  assert.deepEqual(leftInTmp(toy), []);
});

test('a run killed with SIGKILL leaves a worktree that the next run removes', async () => {
  const toy = toyRepo();
  const slow = await startSlow(toy);
  process.kill(-slow.child.pid, 'SIGKILL');
  await slow.code;
  assert.equal(worktrees(toy.dir), 2);
  assert.equal(leftInTmp(toy).length, 1);
  assert.equal(clean(toy.dir), '');
  const r = run(toy, '--only', 'p1-caught');
  assert.equal(r.status, 0, r.out);
  assert.match(r.out, /removed .*planted-run-.*, left by a run that was killed/);
  assert.equal(worktrees(toy.dir), 1);
  assert.deepEqual(leftInTmp(toy), []);
});

let failed = 0;
try {
  for (const [name, fn] of tests) {
    try {
      await fn();
      console.log(`ok   ${name}`);
    } catch (e) {
      failed++;
      console.log(`FAIL ${name}\n${e.stack ?? e}`);
    }
  }
} finally {
  cleanup();
}
console.log(
  `${tests.length - failed}/${tests.length} passed${existsSync(scratch) ? '' : ', scratch removed'}`,
);
process.exit(failed ? 1 : 0);
