#!/usr/bin/env node
// The planted-defect dataset: known-bad changes that reviewers proved a check must catch.
// For each case in cases/<id>/ this applies defect.patch to a disposable worktree of the checkout,
// runs the case's check there, and resets. A case is CAUGHT when the check exits non-zero and its
// output matches `check.catches` (which names the guarding test or message); SURVIVED when the
// check passes; FAILED_OTHERWISE when it fails some other way; STALE when the defect no longer
// applies. Before the cases, every check runs once on the clean tree and must pass
// (BASELINE_FAILS otherwise). The checkout the run starts from is never edited.
//
//   node evals/planted/run.mjs                      the `pr` tier, as CI runs it
//   node evals/planted/run.mjs --tier db            cases that need Postgres
//   node evals/planted/run.mjs --only p13-fee-25000 --out /tmp/planted
//   node evals/planted/run.mjs --regenerate <id>[,<id>]
//        re-anchors a case whose code moved: applies its defect to the current tree (3-way, or by
//        its lines), checks that it is still CAUGHT, and rewrites cases/<id>/defect.patch only.
//   node evals/planted/run.mjs --regenerate <id> --from-worktree
//        for a STALE case (its own lines changed): make the defect by hand in the checkout as its
//        `defect` describes, then this takes that change as the new defect.patch if it is CAUGHT.
//        Undo the hand edit afterwards (git checkout -- <file>).
//
// CI (planted-defects.yml) runs the PR base commit's copy of this directory against the PR:
//   node <base>/evals/planted/run.mjs --root . --head-cases evals/planted/cases
// Then each case is defined by the base (source, defect, check, tier, v1), and the PR may change only
// its defect.patch: a base case that is missing, or whose definition differs, is a problem.
//
// Exit 0 only when every selected case is CAUGHT and no problem was found; 1 otherwise; 2 on a
// usage error; 130 or 143 when interrupted (the worktree is removed first).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  applyDefect,
  DEFINITION,
  defectLines,
  definitionOf,
  diffOf,
  git,
  killGroup,
  makeWorktree,
  readCases,
  removeWorktree,
  resetTree,
  runCheck,
} from './lib.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const flag = (n) => (argv.includes(`--${n}`) ? argv[argv.indexOf(`--${n}`) + 1] : undefined);
const root = resolve(flag('root') ?? join(here, '../..'));
const casesDir = resolve(flag('cases') ?? join(here, 'cases'));
const headDir = resolve(flag('head-cases') ?? join(root, 'evals/planted/cases'));
const tier = flag('tier') ?? 'pr';
const regenerate = flag('regenerate')?.split(',');
const fromWorktree = argv.includes('--from-worktree');
if (fromWorktree && regenerate?.length !== 1) {
  console.error('--from-worktree takes exactly one --regenerate <id>');
  process.exit(2);
}
const only = regenerate ?? flag('only')?.split(',');
const out = flag('out');
const TIMEOUT = Number(flag('timeout') ?? 240) * 1000;
const self = 'node evals/planted/run.mjs';

// --- which cases, defined by whom ---------------------------------------------------------------
const base = readCases(casesDir);
const head = headDir === casesDir ? base : readCases(headDir);
const problems = [];
const notes = [];
const cases = [];
for (const [id, c] of base) {
  const h = head.get(id);
  if (!h) {
    problems.push({
      id,
      result: 'MISSING',
      detail: 'a case of the base commit is gone; cases are never deleted',
    });
    continue;
  }
  if (definitionOf(h) !== definitionOf(c))
    problems.push({
      id,
      result: 'CHANGED',
      detail: `its definition (${DEFINITION.join(', ')}) differs from the base commit's; a PR may change only defect.patch, and the base's definition is what runs`,
    });
  if (h.patch !== c.patch)
    notes.push(
      defectLines(h.patch) === defectLines(c.patch)
        ? `${id}: re-anchored (same defect lines, new context)`
        : `${id}: DEFECT LINES CHANGED from the base commit's patch; the reviewer compares them with "${c.defect}"`,
    );
  cases.push({ ...c, patch: h.patch || c.patch });
}
for (const [id, h] of head)
  if (!base.has(id)) {
    notes.push(`${id}: new in this change`);
    cases.push(h);
  }
const selected = cases
  .filter((c) => !only || only.includes(c.id))
  .filter((c) => regenerate || (only && !flag('tier')) || (c.tier ?? 'pr') === tier);
for (const id of only ?? [])
  if (!cases.some((c) => c.id === id)) {
    console.error(`no case ${id}`);
    process.exit(2);
  }
if (!selected.length) {
  console.error(`no cases in tier ${tier}`);
  process.exit(2);
}
for (const n of notes) console.log(`note: ${n}`);

// --- a disposable worktree, removed on every exit ----------------------------------------------
let w = null;
let child = null;
const started = Date.now();
for (const [sig, code] of [
  ['SIGINT', 130],
  ['SIGTERM', 143],
  ['SIGHUP', 129],
])
  process.on(sig, () => {
    if (child) killGroup(child);
    removeWorktree(root, w);
    console.error(`interrupted (${sig}); the worktree is removed, the checkout was not touched`);
    process.exit(code);
  });
// --from-worktree: the builder's hand-made defect (tracked files, outside evals/planted) is the
// patch, applied to a worktree of HEAD.
const handMade = fromWorktree
  ? git(root, 'diff', '--full-index', '--no-color', 'HEAD', '--', '.', ':!evals/planted')
  : null;
if (fromWorktree && !handMade.trim()) {
  console.error('--from-worktree: no change in the working tree; make the defect by hand first');
  process.exit(2);
}
if (handMade) selected[0] = { ...selected[0], stored: selected[0].patch, patch: handMade };
w = makeWorktree(root, { rev: fromWorktree ? 'HEAD' : undefined });
const check = (command) =>
  runCheck(command, w.wt, { timeout: TIMEOUT, onChild: (c) => (child = c) });
const results = [...problems];
const logs = new Map();

try {
  // 1. Every check passes on the clean tree. A case whose check already fails proves nothing.
  const brokenBaseline = new Set();
  for (const command of [...new Set(selected.map((c) => c.check.command))]) {
    const r = await check(command);
    resetTree(w.wt);
    console.log(
      `baseline ${r.status === 0 ? 'pass' : 'FAIL'} (${r.seconds.toFixed(1)} s): ${command}`,
    );
    if (r.status !== 0) {
      console.error(r.output.slice(-3000));
      brokenBaseline.add(command);
    }
  }

  // 2. Each case: apply, check, reset.
  for (const c of selected) {
    const row = { id: c.id, pr: c.source?.pr, job: c.check.job, command: c.check.command };
    if (brokenBaseline.has(c.check.command)) {
      results.push({
        ...row,
        result: 'BASELINE_FAILS',
        detail: 'its check fails on the clean tree',
      });
      console.log(`BASELINE_FAILS ${c.id}: its check fails without the defect (output above)`);
      continue;
    }
    const applied = applyDefect(w.wt, c.patch, w.scratch);
    if (applied.error) {
      results.push({ ...row, result: 'STALE', detail: applied.error.slice(0, 400) });
      console.log(
        `STALE    ${c.id}: the defect no longer applies (${applied.error.slice(0, 300)})\n` +
          `         The lines it changes are gone or no longer unique. Make the defect by hand in your checkout\n` +
          `         ("${c.defect}"), then run: ${self} --regenerate ${c.id} --from-worktree\n` +
          `         It rewrites only defect.patch if the case is still CAUGHT. Never delete a case.`,
      );
      continue;
    }
    const patch = regenerate ? diffOf(w.wt) : null;
    const r = await check(c.check.command);
    resetTree(w.wt);
    logs.set(c.id, r.output);
    const re = new RegExp(c.check.catches, 'im');
    const matched = re.test(r.output);
    const result = r.status === 0 ? 'SURVIVED' : matched ? 'CAUGHT' : 'FAILED_OTHERWISE';
    const evidence =
      r.output
        .split('\n')
        .find((l) => re.test(l))
        ?.trim()
        .slice(0, 200) ?? '';
    const moved =
      applied.method === '3-way'
        ? ''
        : ` (applied ${applied.method}; ${self} --regenerate ${c.id} refreshes it)`;
    results.push({
      ...row,
      result,
      exit: r.status,
      seconds: r.seconds,
      method: applied.method,
      evidence,
    });
    console.log(
      `${result.padEnd(8)} ${c.id} (${c.check.job}, exit ${r.status}, ${r.seconds.toFixed(1)} s)${moved} ${evidence}`,
    );
    if (result === 'FAILED_OTHERWISE') console.log(r.output.slice(-1500));
    if (regenerate && result === 'CAUGHT') {
      const file = join(headDir, c.id, 'defect.patch');
      if (patch === (c.stored ?? c.patch))
        console.log(`         ${c.id}: defect.patch is already current`);
      else {
        writeFileSync(file, patch);
        console.log(`         ${c.id}: rewrote ${file} (definition unchanged)`);
      }
    } else if (regenerate)
      console.log(`         ${c.id}: not rewritten, it is not CAUGHT as its case says`);
  }
} finally {
  removeWorktree(root, w);
  w = null;
}

// 3. Report.
const bad = results.filter((r) => r.result !== 'CAUGHT');
const caught = results.filter((r) => r.result === 'CAUGHT').length;
const total = (Date.now() - started) / 1000;
const summary = `planted defects (${regenerate ? 'regenerate' : tier}): ${caught}/${selected.length} caught, ${bad.length} problems, ${total.toFixed(0)} s`;
console.log(summary);
if (out) {
  mkdirSync(out, { recursive: true });
  for (const [id, o] of logs) writeFileSync(join(out, `${id}.log`), o);
  writeFileSync(
    join(out, 'results.json'),
    JSON.stringify(
      { tier, commit: git(root, 'rev-parse', 'HEAD').trim(), total, notes, results },
      null,
      2,
    ),
  );
  const md = [
    '| Case | PR | Check | Result | Seconds | Evidence |',
    '| --- | --- | --- | --- | ---: | --- |',
    ...results.map(
      (r) =>
        `| ${r.id} | ${r.pr ?? ''} | \`${r.command ?? ''}\` | ${r.result} | ${r.seconds?.toFixed(1) ?? ''} | ${(r.evidence ?? r.detail ?? '').replace(/\|/g, '\\|')} |`,
    ),
  ];
  const notesMd = notes.length ? `\n\n${notes.map((n) => `- ${n}`).join('\n')}` : '';
  writeFileSync(join(out, 'results.md'), `# ${summary}\n\n${md.join('\n')}${notesMd}\n`);
}
for (const b of bad) console.error(`problem: ${b.id} ${b.result} ${b.detail ?? ''}`);
if (bad.some((b) => b.result === 'FAILED_OTHERWISE'))
  console.error(
    'FAILED_OTHERWISE: the defect applied but its check failed for another reason (its log is above). If the\n' +
      "guarding test was renamed, the case's `catches` must follow in a harness PR; this job runs the base's\n" +
      'definition, so that PR is red here until a person accepts it (evals/planted/README.md).',
  );
process.exit(bad.length ? 1 : 0);
