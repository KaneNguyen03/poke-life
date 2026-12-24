#!/usr/bin/env node
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  applyDefect,
  DEFINITION,
  changedFields,
  checkoutValues,
  describeSignature,
  diffOf,
  git,
  makeRun,
  portFree,
  REDEFINABLE,
  readCases,
  sameDefect,
  stopGroup,
  removeRun,
  resetTree,
  runCheck,
  sweepAbandoned,
  TIER_VALUES,
  GRACE_MS,
  TIERS,
} from './lib.mjs';

const USAGE = `Usage: node evals/planted/run.mjs [options]

Applies each planted defect in evals/planted/cases/<id>/ to a temporary worktree of this checkout
(uncommitted changes included), runs the case's check there, and reports CAUGHT, SURVIVED,
FAILED_OTHERWISE, STALE, BASELINE_FAILS or TIMED_OUT. The checkout is never edited. See
evals/planted/README.md.

  --tier pr|db|v1|e2e           the cases of one tier (default pr); any case of a tier not
                                in this list is an error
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
  --base <rev>                  the PR's base; a PR that changes only evals/planted/ and Markdown may redefine cases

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
if (!TIERS.includes(tier)) {
  console.error(`--tier ${tier}: the tiers are ${TIERS.join(', ')}`);
  process.exit(2);
}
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

function otherChanges() {
  if (!baseRev) return null;
  return git(root, 'diff', '--name-only', '--no-renames', `${baseRev}...HEAD`)
    .split('\n')
    .filter(Boolean)
    .filter((f) => !REDEFINABLE(f));
}
const others = otherChanges();
const mayRedefine = others !== null && others.length === 0;

const base = readCases(casesDir);
const head = headDir === casesDir ? base : readCases(headDir);
const unknown = [...new Set([...base.values(), ...head.values()])].filter(
  (c) => !TIERS.includes(c.tier ?? 'pr'),
);
if (unknown.length) {
  for (const c of unknown)
    console.error(
      `${c.patchFile.replace(/defect\.patch$/, 'case.json')}: tier ${JSON.stringify(c.tier)} is not one of ${TIERS.join(', ')}`,
    );
  console.error('A case of an unknown tier would run in no job. Give it a tier the runner knows.');
  process.exit(2);
}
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
    : `this change also changes paths outside evals/planted/ and Markdown documentation (${others.slice(0, 3).join(', ')}${others.length > 3 ? ', ...' : ''})`;
  problems.push({
    id,
    result: 'CHANGED',
    detail:
      `${what.join(', ')} changed from the base commit's case (definition fields: ${DEFINITION.join(', ')}). A case is redefined only by a change ` +
      `that touches nothing but evals/planted/ and documentation; here ${why}. The base's ${linesChanged ? 'case and patch' : 'case'} run instead.` +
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
    `REDEFINED ${r.id}: ${r.what.join(', ')} changed; this change touches only evals/planted/ and Markdown, so its own definition runs`,
  );

let w = null;
let child = null;
const started = Date.now();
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
const valuesOf = new Map(selected.map((c) => [c.check.command, TIER_VALUES[c.tier ?? 'pr'] ?? []]));
const values = checkoutValues(root, [...new Set([...valuesOf.values()].flat())]);
const browser = new Set(selected.filter((c) => c.tier === 'e2e').map((c) => c.check.command));
const testsRun = (output) =>
  [
    ...output.matchAll(/^\s+(\d+) (?:passed|failed|flaky|skipped|interrupted|did not run)\b/gm),
  ].reduce((n, m) => n + Number(m[1]), 0);
const heldPorts = async () => {
  const held = [];
  for (const name of ['PORT', 'POKE_WEB_PORT'])
    if (/^\d+$/.test(values[name] ?? '') && !(await portFree(Number(values[name]))))
      held.push(`${name} ${values[name]}`);
  return held;
};
const portsLeft = async () => {
  const until = Date.now() + 5000;
  let held = await heldPorts();
  while (held.length && Date.now() < until) {
    await new Promise((r) => setTimeout(r, 250));
    held = await heldPorts();
  }
  return held;
};
if (browser.size) {
  const held = await heldPorts();
  if (held.length) {
    console.error(
      `${held.join(' and ')} of this checkout ${held.length > 1 ? 'are' : 'is'} taken before any e2e check: stop what listens there (ss -ltnp) and run again`,
    );
    process.exit(1);
  }
}
let interrupted = false;
for (const [sig, code] of [
  ['SIGINT', 130],
  ['SIGTERM', 143],
  ['SIGHUP', 129],
])
  process.on(sig, async () => {
    if (interrupted) return;
    interrupted = true;
    if (child) await stopGroup(child);
    const held = browser.size ? await heldPorts() : [];
    removeRun(root, w);
    console.error(
      `interrupted (${sig}); the worktree is removed, the checkout was not touched` +
        (held.length ? `; ${held.join(' and ')} still taken: stop what listens there` : ''),
    );
    process.exit(code);
  });
w = makeRun(root, { rev: fromWorktree ? 'HEAD' : undefined });
const check = async (command) => {
  const r = await runCheck(command, w.wt, {
    timeout: TIMEOUT,
    env: Object.fromEntries(
      Object.entries(values).filter(([n]) => valuesOf.get(command).includes(n)),
    ),
    onChild: (c) => (child = c),
  });
  if (interrupted) await new Promise(() => {});
  return r;
};
const results = [...problems];
const STOPPED = Symbol('stopped');
const logs = new Map();
let rewritten = 0;
const stopIfPortsLeft = async (command, ids, by) => {
  if (!browser.has(command)) return false;
  const held = await portsLeft();
  if (!held.length) return false;
  const rest = selected.filter((c) => !results.some((r) => r.id === c.id) && !ids.includes(c.id));
  const detail =
    `${by} left ${held.join(' and ')} taken after it stopped; the run stops here` +
    (rest.length ? ` and does not judge ${rest.map((c) => c.id).join(', ')}` : '');
  for (const id of ids) {
    results.push({ id, result: 'PORT_HELD', detail });
    console.log(`PORT_HELD ${id}: ${detail}. Stop what listens there (ss -ltnp) and run again.`);
  }
  return true;
};

try {
  const brokenBaseline = new Map();
  for (const command of [...new Set(selected.map((c) => c.check.command))]) {
    const r = await check(command);
    resetTree(w.wt);
    const ran = browser.has(command) && r.status === 0 ? testsRun(r.output) : 1;
    const broken = r.timedOut
      ? `it ran past the budget of ${TIMEOUT / 1000} s (--timeout) on the clean tree${r.killed ? ` and was killed ${GRACE_MS / 1000} s after SIGINT` : ''}`
      : r.status !== 0
        ? 'its check fails on the clean tree'
        : ran !== 1
          ? `its check ran ${ran} tests on the clean tree; an e2e case's check runs the one test it names`
          : null;
    console.log(
      `baseline ${broken ? (r.timedOut ? 'TIMED_OUT' : 'FAIL') : 'pass'} (${r.seconds.toFixed(1)} s): ${command}`,
    );
    if (broken) {
      console.error(r.output.slice(-3000));
      brokenBaseline.set(command, broken);
    }
    const ids = selected.filter((c) => c.check.command === command).map((c) => c.id);
    if (await stopIfPortsLeft(command, ids, 'the baseline of their check')) throw STOPPED;
  }

  for (const c of selected) {
    const row = { id: c.id, pr: c.source?.pr, job: c.check.job, command: c.check.command };
    if (brokenBaseline.has(c.check.command)) {
      const detail = brokenBaseline.get(c.check.command);
      results.push({ ...row, result: 'BASELINE_FAILS', detail });
      console.log(`BASELINE_FAILS ${c.id}: ${detail} (output above)`);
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
    const untagged = !matched && c.v1 !== undefined;
    const result = r.timedOut
      ? 'TIMED_OUT'
      : r.status === 0 || untagged
        ? 'SURVIVED'
        : matched
          ? 'CAUGHT'
          : 'FAILED_OTHERWISE';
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
      ...(r.timedOut && { detail: `its check ran past the budget of ${TIMEOUT / 1000} s` }),
    });
    console.log(
      `${result.padEnd(8)} ${c.id} (${c.check.job}, exit ${r.status}, ${r.seconds.toFixed(1)} s)${moved} ${evidence}`,
    );
    if (r.timedOut)
      console.log(
        `         ${c.id}: its check ran past the budget of ${TIMEOUT / 1000} s (--timeout) and was stopped` +
          (r.killed
            ? `; it did not stop within ${GRACE_MS / 1000} s of SIGINT, so it was killed`
            : '') +
          `\n${r.output.slice(-1500)}`,
      );
    if (await stopIfPortsLeft(c.check.command, [c.id], 'its check')) throw STOPPED;
    if (untagged && r.status !== 0)
      console.log(
        `         no failing test tagged [v1:${c.v1}]: it was skipped, excluded or passed, and the check failed for another reason\n${r.output.slice(-1500)}`,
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
          `         Redefining a case is a change of its own that touches nothing but evals/planted/ and documentation (evals/planted/README.md).`,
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
} catch (e) {
  if (e !== STOPPED) throw e;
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
    ? `\n\n## Cases this change redefines\n\nThis change touches only evals/planted/ and Markdown, so these cases ran with its own definition:\n\n${redefined.map((r) => `- \`${r.id}\`: ${r.what.join(', ')}`).join('\n')}`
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
      "If the guarding test was renamed, change the case's `catches` first, in a change that touches only\n" +
      'evals/planted/ and documentation (evals/planted/README.md).',
  );
process.exit(bad.length ? 1 : 0);
