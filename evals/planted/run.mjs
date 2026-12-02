#!/usr/bin/env node
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  applyDefect,
  DEFINITION,
  changedFields,
  checkoutDatabase,
  describeSignature,
  diffOf,
  git,
  killGroup,
  makeRun,
  matchesAny,
  readCases,
  sameDefect,
  removeRun,
  resetTree,
  runCheck,
  sweepAbandoned,
} from './lib.mjs';

const USAGE = `Usage: node evals/planted/run.mjs [options]

Applies each planted defect in evals/planted/cases/<id>/ to a temporary worktree of this checkout
(uncommitted changes included), runs the case's check there, and reports CAUGHT, SURVIVED,
FAILED_OTHERWISE, STALE or BASELINE_FAILS. The checkout is never edited. See evals/planted/README.md.

  --tier pr|db|v1               the cases of one tier (default pr)
  --only <id>[,<id>]            these cases, in any tier unless --tier is given
  --out <dir>                   write results.json, results.md and one log per case
  --regenerate <id>[,<id>]      re-apply each defect to the current tree and, when it is still
                                CAUGHT with the same defect lines, rewrite only its defect.patch
  --regenerate <id> --from-worktree
                                take the defect you made by hand in this checkout as the new patch,
                                when it is CAUGHT and has the case's defect lines
  --timeout <seconds>           per check (default 240)

CI, judged by the base commit's copy of evals/planted:
  --root <dir>                  the checkout to judge (default: the one this file is in)
  --cases <dir>                 the case definitions that judge (default: next to this file)
  --head-cases <dir>            the checkout's own cases
  --base <rev>                  the PR's base; a PR that changes no product path may redefine cases

Exit 0 when every selected case is CAUGHT and nothing else is wrong, 1 otherwise, 2 on a usage
error, 129, 130 or 143 when interrupted.`;

const here = dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
if (argv.includes('--help') || argv.includes('-h')) {
  console.log(USAGE);
  process.exit(0);
}
const flag = (n) => (argv.includes(`--${n}`) ? argv[argv.indexOf(`--${n}`) + 1] : undefined);
const root = resolve(flag('root') ?? join(here, '../..'));
const casesDir = resolve(flag('cases') ?? join(here, 'cases'));
const headDir = resolve(flag('head-cases') ?? join(root, 'evals/planted/cases'));
const baseRev = flag('base');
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

function productChanges() {
  if (!baseRev) return { known: false, files: [] };
  const files = git(root, 'diff', '--name-only', '--no-renames', `${baseRev}...HEAD`)
    .split('\n')
    .filter(Boolean);
  let productPaths = null;
  try {
    productPaths = JSON.parse(
      git(root, 'show', `${baseRev}:docs/process/plan-scope.json`),
    ).productPaths;
  } catch {
    productPaths = null;
  }
  if (!Array.isArray(productPaths)) return { known: true, files, unknownPaths: true };
  return { known: true, files: files.filter((f) => matchesAny(f, productPaths)) };
}
const product = productChanges();
const mayRedefine = product.known && !product.unknownPaths && product.files.length === 0;

const base = readCases(casesDir);
const head = headDir === casesDir ? base : readCases(headDir);
const problems = [];
const notes = [];
const redefined = [];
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
  const fields = changedFields(c, h);
  const linesChanged = !sameDefect(root, h.patch, c.patch);
  const what = [...fields, ...(linesChanged ? ['defect lines'] : [])];
  if (!what.length) {
    if (h.patch !== c.patch) notes.push(`${id}: re-anchored (same defect lines, new context)`);
    cases.push({ ...c, patch: h.patch });
    continue;
  }
  if (mayRedefine) {
    redefined.push({ id, what });
    cases.push(h);
    continue;
  }
  const why = !baseRev
    ? 'no --base was given'
    : product.unknownPaths
      ? 'the base has no product paths to judge by, so every change counts as one'
      : `this change also changes product paths (${product.files.slice(0, 3).join(', ')}${product.files.length > 3 ? ', ...' : ''})`;
  problems.push({
    id,
    result: 'CHANGED',
    detail:
      `${what.join(', ')} changed from the base commit's case (definition fields: ${DEFINITION.join(', ')}). A case is redefined only by a change ` +
      `that touches no product path; here ${why}. The base's ${linesChanged ? 'case and patch' : 'case'} run instead.` +
      (linesChanged
        ? `\n  base defect lines:\n${describeSignature(c.patch)}\n  this change's:\n${describeSignature(h.patch) || '    (none)'}`
        : ''),
  });
  cases.push({ ...c, patch: linesChanged ? c.patch : h.patch });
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
for (const r of redefined)
  console.log(
    `REDEFINED ${r.id}: ${r.what.join(', ')} changed; this change touches no product path, so its own definition runs`,
  );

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
    removeRun(root, w);
    console.error(`interrupted (${sig}); the worktree is removed, the checkout was not touched`);
    process.exit(code);
  });
const handMade = fromWorktree
  ? git(root, 'diff', '--full-index', '--no-color', 'HEAD', '--', '.', ':!evals/planted')
  : null;
if (fromWorktree && !handMade.trim()) {
  console.error('--from-worktree: no change in the working tree; make the defect by hand first');
  process.exit(2);
}
if (handMade) selected[0] = { ...selected[0], stored: selected[0].patch, patch: handMade };
for (const gone of sweepAbandoned(root))
  console.log(`note: removed ${gone}, left by a run that was killed`);
const database = checkoutDatabase(root);
const needsDatabase = new Set(selected.filter((c) => c.tier === 'db').map((c) => c.check.command));
w = makeRun(root, { rev: fromWorktree ? 'HEAD' : undefined });
const check = (command) =>
  runCheck(command, w.wt, {
    timeout: TIMEOUT,
    env: needsDatabase.has(command) ? database : {},
    onChild: (c) => (child = c),
  });
const results = [...problems];
const logs = new Map();
let rewritten = 0;

try {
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
          `         Make the defect by hand in your checkout ("${c.defect}"), then run:\n` +
          `         ${self} --regenerate ${c.id} --from-worktree\n` +
          `         It rewrites only defect.patch, when the case is CAUGHT and the lines are the case's. Never delete a case.`,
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
    if (!regenerate) continue;
    const stored = c.stored ?? c.patch;
    if (result !== 'CAUGHT') {
      console.log(`         ${c.id}: not rewritten, it is not CAUGHT as its case says`);
      results.push({ id: c.id, result: 'NOT_REWRITTEN', detail: 'not CAUGHT' });
    } else if (!sameDefect(root, patch, stored)) {
      console.log(
        `         ${c.id}: not rewritten, the change is not this case's defect.\n` +
          `         The case's defect lines:\n${describeSignature(stored)}\n` +
          `         This change's:\n${describeSignature(patch) || '    (none)'}\n` +
          `         Redefining a case is a change of its own that touches no product path (evals/planted/README.md).`,
      );
      results.push({ id: c.id, result: 'NOT_REWRITTEN', detail: 'different defect lines' });
    } else if (patch === stored) {
      console.log(`         ${c.id}: defect.patch is already current`);
    } else {
      const file = join(headDir, c.id, 'defect.patch');
      writeFileSync(file, patch);
      rewritten++;
      console.log(`         ${c.id}: rewrote ${file} (same defect lines, definition unchanged)`);
    }
  }
} finally {
  removeRun(root, w);
  w = null;
}

const bad = results.filter((r) => r.result !== 'CAUGHT');
const caught = results.filter((r) => r.result === 'CAUGHT').length;
const total = (Date.now() - started) / 1000;
const summary = `planted defects (${regenerate ? 'regenerate' : tier}): ${caught}/${selected.length} caught, ${bad.length} problems, ${total.toFixed(0)} s${regenerate ? `, ${rewritten} rewritten` : ''}`;
console.log(summary);
if (out) {
  mkdirSync(out, { recursive: true });
  for (const [id, o] of logs) writeFileSync(join(out, `${id}.log`), o);
  writeFileSync(
    join(out, 'results.json'),
    JSON.stringify(
      {
        tier,
        commit: git(root, 'rev-parse', 'HEAD').trim(),
        total,
        notes,
        redefined,
        results,
      },
      null,
      2,
    ),
  );
  const md = [
    '| Case | PR | Check | Result | Seconds | Evidence |',
    '| --- | --- | --- | --- | ---: | --- |',
    ...results.map(
      (r) =>
        `| ${r.id} | ${r.pr ?? ''} | \`${r.command ?? ''}\` | ${r.result} | ${r.seconds?.toFixed(1) ?? ''} | ${(r.evidence ?? r.detail ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ')} |`,
    ),
  ];
  const redefinedMd = redefined.length
    ? `\n\n## Cases this change redefines\n\nThis change touches no product path, so these cases ran with its own definition:\n\n${redefined.map((r) => `- \`${r.id}\`: ${r.what.join(', ')}`).join('\n')}`
    : '';
  const notesMd = notes.length ? `\n\n${notes.map((n) => `- ${n}`).join('\n')}` : '';
  writeFileSync(
    join(out, 'results.md'),
    `# ${summary}\n\n${md.join('\n')}${redefinedMd}${notesMd}\n`,
  );
}
for (const b of bad) console.error(`problem: ${b.id} ${b.result} ${b.detail ?? ''}`);
if (bad.some((b) => b.result === 'FAILED_OTHERWISE'))
  console.error(
    'FAILED_OTHERWISE: the defect applied but its check failed for another reason (its log is above).\n' +
      "If the guarding test was renamed, change the case's `catches` first, in a change that touches no\n" +
      'product path (evals/planted/README.md).',
  );
process.exit(bad.length ? 1 : 0);
