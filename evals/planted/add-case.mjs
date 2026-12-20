#!/usr/bin/env node
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const argv = process.argv.slice(2);
const USAGE = `Usage: node evals/planted/add-case.mjs --id p15-short-name --pr 15 \\
  --review https://github.com/KaneNguyen03/poke-life/pull/15#pullrequestreview-N \\
  --finding "what the review said" --defect "what the change does" \\
  --job unit --check "npm test -w @poke-life/domain" \\
  --catches "FAIL .* > quoteBowl category limits .* > TOPPING: 5 \\+ 1 is TOO_MANY" [--tier db]
       node evals/planted/add-case.mjs --id p81-short-name --pr 81 \\
  --escaped "the issue or report that found the bug" --defect ... --job ... --check ... --catches ...

Turns a break you just made in this checkout into a planted-defect case. Start from a tree with no
other change: every tracked change outside evals/planted is recorded (new files: git add -N).
--catches names the guarding test as Vitest prints it, or the exact message, never "some test
failed". The diff is saved with full blob ids as cases/<id>/defect.patch, with case.json; the
change is taken out of the tree and the case runs once. If it is not CAUGHT, the case is removed
and the change is put back. See evals/planted/README.md.

--escaped is for a bug found after merge, which no review found: --pr is the pull request that
fixes it, the case goes in that pull request, and --review and --finding are not needed.`;
if (argv.includes('--help') || argv.includes('-h')) {
  console.log(USAGE);
  process.exit(0);
}
const flag = (n) => (argv.includes(`--${n}`) ? argv[argv.indexOf(`--${n}`) + 1] : undefined);
const escaped = argv.includes('--escaped');
const need = [
  'id',
  'pr',
  ...(escaped ? ['escaped'] : ['review', 'finding']),
  'defect',
  'job',
  'check',
  'catches',
];
const missing = need.filter((n) => !flag(n));
if (missing.length) {
  console.error(`missing: ${missing.map((m) => `--${m}`).join(' ')}\n\n${USAGE}`);
  process.exit(2);
}
const id = flag('id');
if (!/^p\d+-[a-z0-9-]+$/.test(id)) {
  console.error('--id is p<PR>-<short-name>, for example p15-limit-off-by-one');
  process.exit(2);
}
if (!/^\d+$/.test(flag('pr'))) {
  console.error(
    '--pr is the number of the PR whose review made the break or asked for the case, or that fixes an escaped bug',
  );
  process.exit(2);
}
try {
  new RegExp(flag('catches'), 'im');
} catch (e) {
  console.error(`--catches is not a valid regular expression: ${e.message}`);
  process.exit(2);
}
const dir = join(root, 'evals/planted/cases', id);
if (existsSync(dir)) {
  console.error(`${id} exists; cases are never overwritten`);
  process.exit(2);
}
const diff = execFileSync('git', ['diff', '--full-index', 'HEAD', '--', '.', ':!evals/planted'], {
  cwd: root,
  encoding: 'utf8',
});
if (!diff.trim()) {
  console.error('no change in the working tree to record');
  process.exit(2);
}
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, 'defect.patch'), diff);
const meta = {
  id,
  source: escaped
    ? { pr: Number(flag('pr')), escaped: flag('escaped') }
    : { pr: Number(flag('pr')), review: flag('review'), finding: flag('finding') },
  defect: flag('defect'),
  check: { job: flag('job'), command: flag('check'), catches: flag('catches') },
};
if (flag('tier')) meta.tier = flag('tier');
writeFileSync(join(dir, 'case.json'), `${JSON.stringify(meta, null, 2)}\n`);
execFileSync('git', ['apply', '-R', join(dir, 'defect.patch')], { cwd: root });
const r = spawnSync(
  process.execPath,
  [join(root, 'evals/planted/run.mjs'), '--only', id, '--tier', meta.tier ?? 'pr'],
  { cwd: root, stdio: 'inherit' },
);
if (r.status !== 0) {
  execFileSync('git', ['apply', join(dir, 'defect.patch')], { cwd: root });
  rmSync(dir, { recursive: true, force: true });
  console.error(
    `${id} was not caught as described; the change is back in the working tree and no case was saved`,
  );
  process.exit(1);
}
console.log(
  escaped
    ? `saved ${id}; commit evals/planted/cases/${id}/ in the fix PR, and name its case.json and defect.patch under ## Scope`
    : `saved ${id}; commit evals/planted/cases/${id}/ in the plan PR whose section lists it (a new module folder's lint case), or else in a harness PR`,
);
