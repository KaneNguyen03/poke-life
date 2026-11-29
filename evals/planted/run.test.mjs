#!/usr/bin/env node
// Self-test of the planted-defect runner, on a toy repository with one case of each outcome.
// A runner that hides a SURVIVED, STALE, BASELINE_FAILS or FAILED_OTHERWISE, that lets the exit
// status or the regex alone decide, that accepts a changed or deleted case, that rewrites more than
// defect.patch when it regenerates, or that leaves a defect behind when interrupted, fails here.
// Run: node evals/planted/run.test.mjs   (CI: workflow planted-defects, job planted-runner-selftest)
import { strict as assert } from 'node:assert';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const runner = join(dirname(fileURLToPath(import.meta.url)), 'run.mjs');
const tests = [];
const test = (name, fn) => tests.push([name, fn]);
const git = (cwd, ...args) =>
  execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

// The toy repository: src/limits.txt holds the rule, the checks read it.
const LIMITS = 'header\nbase=1\nprotein=2\ntopping=5\nsauce=2\nfooter\n';
const CHECK_TOPPING = `grep -qx 'topping=5' src/limits.txt && echo 'checked topping' || { echo '× limits > topping is 5'; exit 1; }`;
// Passes whatever the tree holds, and still prints the text its case expects (mutant M5).
const CHECK_WEAK = `echo 'checked: × limits > sauce is 2 (skipped)'`;
const CHECK_BROKEN = `echo '× limits > broken on the clean tree'; exit 1`;
const CHECK_OTHER = `grep -qx 'protein=2' src/limits.txt || { echo 'Error: something else'; exit 1; }`;

function patchFor(dir, file, from, to) {
  const p = join(dir, file);
  const before = readFileSync(p, 'utf8');
  writeFileSync(p, before.replace(from, to));
  const diff = git(dir, 'diff', '--full-index', '--no-color', '--', file);
  writeFileSync(p, before);
  return diff;
}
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

function toyRepo() {
  const dir = mkdtempSync(join(tmpdir(), 'planted-toy-'));
  git(dir, 'init', '-q', '-b', 'main');
  git(dir, 'config', 'user.email', 'toy@example.invalid');
  git(dir, 'config', 'user.name', 'toy');
  mkdirSync(join(dir, 'src'));
  writeFileSync(join(dir, 'src/limits.txt'), LIMITS);
  writeFileSync(join(dir, 'src/slow.txt'), 'slow=1\n');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'toy');
  const cases = join(dir, 'evals/planted/cases');
  writeCase(cases, 'p1-caught', {
    check: CHECK_TOPPING,
    catches: '× limits > topping is 5',
    patch: patchFor(dir, 'src/limits.txt', 'topping=5', 'topping=6'),
  });
  writeCase(cases, 'p1-survived', {
    check: CHECK_WEAK,
    catches: '× limits > sauce is 2',
    patch: patchFor(dir, 'src/limits.txt', 'sauce=2', 'sauce=3'),
  });
  writeCase(cases, 'p1-stale', {
    check: CHECK_TOPPING,
    catches: '× limits > topping is 5',
    patch: patchFor(dir, 'src/limits.txt', 'topping=5', 'topping=6')
      .replace(/^index \w+\.\.\w+/m, `index ${'1'.repeat(40)}..${'2'.repeat(40)}`)
      .replaceAll('topping=5', 'crunch=2'),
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
    patch: patchFor(dir, 'src/limits.txt', 'topping=5', 'topping=6'),
    tier: 'slow',
  });
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'cases');
  return { dir, cases };
}

const run = (dir, ...args) => {
  const r = spawnSync(
    process.execPath,
    [runner, '--root', dir, '--cases', join(dir, 'evals/planted/cases'), ...args],
    {
      cwd: dir,
      encoding: 'utf8',
    },
  );
  return { status: r.status, out: `${r.stdout}${r.stderr}` };
};
const label = (out, id) => new RegExp(`^(\\w+)\\s+${id}\\b`, 'm').exec(out)?.[1];
const clean = (dir) => git(dir, 'status', '--porcelain', '--untracked-files=all');
const worktrees = (dir) => git(dir, 'worktree', 'list').trim().split('\n').length;

test('each outcome gets its label and exit code, and the tree is untouched', () => {
  const { dir } = toyRepo();
  const one = (id) => run(dir, '--only', id);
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
  r = run(dir);
  assert.equal(r.status, 1, r.out);
  assert.match(r.out, /1\/5 caught, 4 problems/, r.out);
  assert.equal(clean(dir), '');
  assert.equal(worktrees(dir), 1, 'the temporary worktree is removed');
});

test('uncommitted work in the checkout is neither touched nor reported as a problem', () => {
  const { dir } = toyRepo();
  writeFileSync(join(dir, 'src/limits.txt'), `${LIMITS}mine=1\n`);
  writeFileSync(join(dir, 'src/untracked.txt'), 'mine\n');
  const r = run(dir, '--only', 'p1-caught');
  assert.equal(r.status, 0, r.out);
  assert.equal(readFileSync(join(dir, 'src/limits.txt'), 'utf8'), `${LIMITS}mine=1\n`);
  assert.equal(clean(dir), ' M src/limits.txt\n?? src/untracked.txt\n');
});

test('a defect whose surrounding lines moved still applies (3-way, then by its lines)', () => {
  const { dir } = toyRepo();
  // Commit an edit next to the defect: plain `git apply` of the old patch no longer applies.
  writeFileSync(join(dir, 'src/limits.txt'), LIMITS.replace('sauce=2', 'sauce=2\nextra=1'));
  git(dir, 'commit', '-qam', 'move');
  const p = join(dir, 'evals/planted/cases/p1-caught/defect.patch');
  assert.throws(() => git(dir, 'apply', '--check', p));
  let r = run(dir, '--only', 'p1-caught');
  assert.equal(label(r.out, 'p1-caught'), 'CAUGHT', r.out);
  // Without the blobs (abbreviated, unknown ids), it applies by its lines.
  writeFileSync(p, readFileSync(p, 'utf8').replace(/^index \w+\.\.\w+/m, 'index 1111111..2222222'));
  git(dir, 'commit', '-qam', 'no blobs');
  r = run(dir, '--only', 'p1-caught');
  assert.equal(label(r.out, 'p1-caught'), 'CAUGHT', r.out);
  assert.match(r.out, /applied by its lines/);
});

test('--regenerate rewrites only defect.patch, which then applies as is; a STALE case is left alone', () => {
  const { dir, cases } = toyRepo();
  writeFileSync(join(dir, 'src/limits.txt'), LIMITS.replace('sauce=2', 'sauce=2\nextra=1'));
  git(dir, 'commit', '-qam', 'move');
  const json = readFileSync(join(cases, 'p1-caught/case.json'), 'utf8');
  const before = readFileSync(join(cases, 'p1-caught/defect.patch'), 'utf8');
  const r = run(dir, '--regenerate', 'p1-caught');
  assert.equal(r.status, 0, r.out);
  assert.equal(clean(dir), ' M evals/planted/cases/p1-caught/defect.patch\n');
  assert.equal(readFileSync(join(cases, 'p1-caught/case.json'), 'utf8'), json);
  const after = readFileSync(join(cases, 'p1-caught/defect.patch'), 'utf8');
  assert.notEqual(after, before);
  git(dir, 'apply', '--check', join(cases, 'p1-caught/defect.patch'));
  assert.match(after, /^-topping=5$/m);
  assert.match(after, /^\+topping=6$/m);
  const s = run(dir, '--regenerate', 'p1-stale');
  assert.equal(s.status, 1, s.out);
  assert.match(s.out, /--regenerate p1-stale --from-worktree/);
  assert.equal(clean(dir), ' M evals/planted/cases/p1-caught/defect.patch\n');
});

test('--regenerate --from-worktree takes a hand-made defect, only when it is CAUGHT', () => {
  const { dir, cases } = toyRepo();
  writeFileSync(join(dir, 'src/limits.txt'), LIMITS.replace('topping=5', 'topping=7'));
  let r = run(dir, '--regenerate', 'p1-stale', '--from-worktree');
  assert.equal(r.status, 0, r.out);
  assert.match(readFileSync(join(cases, 'p1-stale/defect.patch'), 'utf8'), /^\+topping=7$/m);
  git(dir, 'checkout', '--', '.');
  writeFileSync(join(dir, 'src/limits.txt'), LIMITS.replace('header', 'heading'));
  r = run(dir, '--regenerate', 'p1-caught', '--from-worktree');
  assert.equal(r.status, 1, r.out);
  assert.equal(git(dir, 'diff', '--name-only', '--', 'evals'), '');
});

test('judged by the base: a changed definition or a deleted case is a problem; the base check runs', () => {
  const { dir, cases } = toyRepo();
  const base = mkdtempSync(join(tmpdir(), 'planted-base-'));
  cpSync(cases, base, { recursive: true });
  // The PR weakens the check of p1-caught (now passes) in its own copy, and deletes p1-survived.
  const c = JSON.parse(readFileSync(join(cases, 'p1-caught/case.json'), 'utf8'));
  c.check.command = `echo '× limits > topping is 5'; exit 1`;
  writeFileSync(join(cases, 'p1-caught/case.json'), JSON.stringify(c));
  rmSync(join(cases, 'p1-survived'), { recursive: true });
  const r = spawnSync(
    process.execPath,
    [runner, '--root', dir, '--cases', base, '--head-cases', cases, '--only', 'p1-caught'],
    { cwd: dir, encoding: 'utf8' },
  );
  const out = `${r.stdout}${r.stderr}`;
  assert.equal(r.status, 1, out);
  assert.match(out, /p1-caught CHANGED/);
  assert.match(out, /p1-survived MISSING/);
  // A patch-only change (re-anchored) is no problem, and is listed.
  rmSync(cases, { recursive: true });
  cpSync(base, cases, { recursive: true });
  const p = join(cases, 'p1-caught/defect.patch');
  writeFileSync(p, readFileSync(p, 'utf8').replace(/^index \w+\.\.\w+/m, 'index 1111111..2222222'));
  const ok = spawnSync(
    process.execPath,
    [runner, '--root', dir, '--cases', base, '--head-cases', cases, '--only', 'p1-caught'],
    { cwd: dir, encoding: 'utf8' },
  );
  assert.equal(ok.status, 0, `${ok.stdout}${ok.stderr}`);
  assert.match(ok.stdout, /p1-caught: re-anchored/);
});

test('the optional v1 field is part of a case: absent equals absent, a change is CHANGED', () => {
  const { dir, cases } = toyRepo();
  const base = mkdtempSync(join(tmpdir(), 'planted-base-'));
  cpSync(cases, base, { recursive: true });
  const args = [
    runner,
    '--root',
    dir,
    '--cases',
    base,
    '--head-cases',
    cases,
    '--only',
    'p1-caught',
  ];
  const same = spawnSync(process.execPath, args, { cwd: dir, encoding: 'utf8' });
  assert.equal(same.status, 0, `${same.stdout}${same.stderr}`);
  const file = join(cases, 'p1-caught/case.json');
  writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, 'utf8')), v1: 'D5' }));
  const r = spawnSync(process.execPath, args, { cwd: dir, encoding: 'utf8' });
  assert.equal(r.status, 1, `${r.stdout}${r.stderr}`);
  assert.match(`${r.stdout}${r.stderr}`, /p1-caught CHANGED .*source, defect, check, tier, v1/);
});

test('an interrupt mid-check leaves the checkout clean and removes the worktree', async () => {
  const { dir } = toyRepo();
  const child = spawn(
    process.execPath,
    [runner, '--root', dir, '--cases', join(dir, 'evals/planted/cases'), '--tier', 'slow'],
    {
      cwd: dir,
      detached: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
  let out = '';
  child.stdout.on('data', (d) => (out += d));
  child.stderr.on('data', (d) => (out += d));
  // Wait for the baseline to finish and the case check (with the defect applied) to start.
  const until = Date.now() + 60_000;
  while (!/baseline pass/.test(out) && Date.now() < until)
    await new Promise((r) => setTimeout(r, 100));
  await new Promise((r) => setTimeout(r, 1000));
  process.kill(-child.pid, 'SIGINT');
  const code = await new Promise((r) => child.on('close', (c, s) => r(c ?? s)));
  assert.equal(code, 130, out);
  assert.equal(clean(dir), '');
  assert.equal(worktrees(dir), 1, git(dir, 'worktree', 'list'));
  assert.equal(readFileSync(join(dir, 'src/limits.txt'), 'utf8'), LIMITS);
});

let failed = 0;
for (const [name, fn] of tests) {
  try {
    await fn();
    console.log(`ok   ${name}`);
  } catch (e) {
    failed++;
    console.log(`FAIL ${name}\n${e.stack ?? e}`);
  }
}
console.log(`${tests.length - failed}/${tests.length} passed`);
process.exit(failed ? 1 : 0);
