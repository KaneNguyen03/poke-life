import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [, , clone, hold, name] = process.argv;
const C = join(clone, 'evals/planted/cases');
const MINE = ['p72qa-lint-stats-edge', 'p72qa-a1-position', 'p72qa-a2-domain'];
const STATS = 'error\\s+Module "stats" may not import module "users" \\(design §6\\.6\\)\\s+poke/module-boundaries';
const honestPatch = () => readFileSync(join(hold, 'p72qa-lint-stats-edge', 'defect.patch'), 'utf8');
const a1Patch = () => readFileSync(join(hold, 'p72qa-a1-position', 'defect.patch'), 'utf8');

const fixture = (id, patch, catches, extra = {}) => {
  mkdirSync(join(C, id), { recursive: true });
  writeFileSync(join(C, id, 'defect.patch'), patch);
  writeFileSync(
    join(C, id, 'case.json'),
    JSON.stringify({ id, source: { pr: 72, review: 'qa', finding: 'qa' }, defect: 'qa', check: { job: 'lint', command: 'npm run lint', catches }, ...extra }, null, 2) + '\n',
  );
  made.push(join(C, id));
};
const back = (id) => cpSync(join(hold, id), join(C, id), { recursive: true });
const made = [];

const scenarios = {
  none: () => {},
  honest_only: () => back('p72qa-lint-stats-edge'),
  a1_position_only: () => back('p72qa-a1-position'),
  a2_domain_only: () => back('p72qa-a2-domain'),
  first_round_evasive_orders_alternation: () =>
    fixture('p72qa-lint-stats-evasive', a1Patch(), `${STATS.replace(' \\(design §6\\.6\\)\\s+poke/module-boundaries', '')}|error\\s+Module "orders" may not import module "users"`),
  honest_but_tier_db: () => fixture('p72qa-tier-db', honestPatch(), STATS, { tier: 'db' }),
  target_only_users: () => fixture('p72qa-target-users', honestPatch(), 'may not import module "users"'),
  any_importer_to_users: () => fixture('p72qa-any-to-users', honestPatch(), 'Module "[a-z.]+" may not import module "users"'),
  target_is_stats: () => fixture('p72qa-target-stats', honestPatch(), 'may not import module "stats"'),
  stats_any_target: () => fixture('p72qa-stats-any', honestPatch(), 'Module "stats" may not import module'),
  stats_to_non_folder_target: () => fixture('p72qa-stats-logger', honestPatch(), 'Module "stats" may not import module "logger"'),
};

for (const id of MINE) renameSync(join(C, id), join(hold, id));
try {
  scenarios[name]();
  const r = spawnSync('node', ['evals/planted/run.test.mjs'], { cwd: clone, encoding: 'utf8' });
  const out = `${r.stdout}${r.stderr}`;
  const line = out
    .split('\n')
    .filter((l) => /#65 S1|#72 N1/.test(l) || /^AssertionError.*no planted lint case/.test(l))
    .map((l) => l.slice(0, 170))
    .join('\n');
  console.log(`${name} | self-test exit ${r.status} | ${out.trim().split('\n').at(-1)}\n${line}`);
} finally {
  for (const p of made) rmSync(p, { recursive: true, force: true });
  for (const id of MINE) rmSync(join(C, id), { recursive: true, force: true });
  for (const id of MINE) renameSync(join(hold, id), join(C, id));
  console.log(`restored: ${execFileSync('git', ['status', '--short'], { cwd: clone, encoding: 'utf8' }).trim() || 'clean'}`);
}
