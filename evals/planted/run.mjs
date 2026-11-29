#!/usr/bin/env node
// The planted-defect dataset: known-bad changes that reviewers proved a check must catch.
// For each case in evals/planted/cases/<id>/ this applies defect.patch to the working tree, runs
// the case's check, and reverts. A case is CAUGHT when the check exits non-zero and its output
// matches `catches`; it SURVIVED when the check passes; it is STALE when the patch no longer
// applies (the code moved: regenerate it, never delete it to get green). Before the cases, every
// check runs once on the clean tree and must pass, or the dataset proves nothing.
//
//   node evals/planted/run.mjs                    the `pr` tier (default), as the CI job runs it
//   node evals/planted/run.mjs --tier db          cases that need Postgres (scheduled job)
//   node evals/planted/run.mjs --only p13-fee-25000 --out /tmp/planted
//
// Exit 0 only when every selected case is CAUGHT. Writes results.json and results.md to --out.
// Needs a clean working tree for the files the patches touch, and `npm ci` done.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const casesDir = join(root, 'evals/planted/cases');
const argv = process.argv.slice(2);
const flag = (n) => (argv.includes(`--${n}`) ? argv[argv.indexOf(`--${n}`) + 1] : undefined);
const tier = flag('tier') ?? 'pr';
const only = flag('only')?.split(',');
const out = flag('out');
const TIMEOUT = 240_000;

const git = (...args) =>
  execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const run = (command) => {
  const t = Date.now();
  const r = spawnSync('bash', ['-c', command], {
    cwd: root,
    encoding: 'utf8',
    timeout: TIMEOUT,
    env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1', CI: '1' },
  });
  return {
    status: r.status ?? (r.signal ? 124 : 1),
    output: `${r.stdout ?? ''}${r.stderr ?? ''}`,
    seconds: (Date.now() - t) / 1000,
  };
};
// Build output a check may leave behind (p12-b1 builds packages/domain).
const cleanBuildOutput = () => {
  for (const base of ['packages', 'apps'])
    for (const d of readdirSync(join(root, base)))
      rmSync(join(root, base, d, 'dist'), { recursive: true, force: true });
};

const cases = readdirSync(casesDir)
  .filter((id) => !only || only.includes(id))
  .map((id) => ({ id, ...JSON.parse(readFileSync(join(casesDir, id, 'case.json'), 'utf8')) }))
  .filter((c) => (c.tier ?? 'pr') === tier);
if (!cases.length) {
  console.error(`no cases in tier ${tier}`);
  process.exit(2);
}

const results = [];
const started = Date.now();

// 1. Every check passes on the clean tree.
for (const command of [...new Set(cases.map((c) => c.check.command))]) {
  const r = run(command);
  cleanBuildOutput();
  console.log(
    `baseline ${r.status === 0 ? 'pass' : 'FAIL'} (${r.seconds.toFixed(1)} s): ${command}`,
  );
  if (r.status !== 0) {
    console.error(r.output.slice(-3000));
    results.push({ id: `baseline: ${command}`, result: 'BASELINE_FAILS', seconds: r.seconds });
  }
}

// 2. Each case: apply, check, revert.
for (const c of cases) {
  const patch = join(casesDir, c.id, 'defect.patch');
  const row = { id: c.id, pr: c.source.pr, job: c.check.job, command: c.check.command };
  try {
    git('apply', '--check', patch);
  } catch (e) {
    results.push({
      ...row,
      result: 'STALE',
      detail: String(e.stderr ?? e.message)
        .trim()
        .slice(0, 300),
    });
    console.log(`STALE    ${c.id}: the patch no longer applies`);
    continue;
  }
  git('apply', patch);
  let r;
  try {
    r = run(c.check.command);
  } finally {
    git('apply', '-R', patch);
    cleanBuildOutput();
  }
  const matched = new RegExp(c.check.catches, 'i').test(r.output);
  const result =
    r.status !== 0 && matched ? 'CAUGHT' : r.status === 0 ? 'SURVIVED' : 'FAILED_OTHERWISE';
  const line =
    r.output
      .split('\n')
      .find((l) => new RegExp(c.check.catches, 'i').test(l))
      ?.trim()
      .slice(0, 200) ?? '';
  results.push({ ...row, result, exit: r.status, seconds: r.seconds, evidence: line });
  console.log(
    `${result.padEnd(8)} ${c.id} (${c.check.job}, exit ${r.status}, ${r.seconds.toFixed(1)} s) ${line}`,
  );
  if (result === 'FAILED_OTHERWISE') console.log(r.output.slice(-1500));
}

// 3. The tree is as it was.
const dirty = git('status', '--porcelain', '--untracked-files=no').trim();
if (dirty) results.push({ id: 'working tree', result: 'DIRTY', detail: dirty });

const bad = results.filter((r) => r.result !== 'CAUGHT');
const total = (Date.now() - started) / 1000;
const summary = `planted defects (${tier}): ${results.filter((r) => r.result === 'CAUGHT').length}/${cases.length} caught, ${bad.length} problems, ${total.toFixed(0)} s`;
console.log(summary);
if (out) {
  mkdirSync(out, { recursive: true });
  writeFileSync(
    join(out, 'results.json'),
    JSON.stringify({ tier, commit: git('rev-parse', 'HEAD').trim(), total, results }, null, 2),
  );
  const md = [
    '| Case | PR | Check | Result | Seconds | Evidence |',
    '| --- | --- | --- | --- | ---: | --- |',
  ];
  for (const r of results)
    md.push(
      `| ${r.id} | ${r.pr ?? ''} | \`${r.command ?? ''}\` | ${r.result} | ${r.seconds?.toFixed(1) ?? ''} | ${(r.evidence ?? r.detail ?? '').replace(/\|/g, '\\|')} |`,
    );
  writeFileSync(join(out, 'results.md'), `# ${summary}\n\n${md.join('\n')}\n`);
}
if (existsSync(join(root, '.git')) && bad.length)
  for (const b of bad) console.error(`problem: ${b.id} ${b.result} ${b.detail ?? ''}`);
process.exit(bad.length ? 1 : 0);
