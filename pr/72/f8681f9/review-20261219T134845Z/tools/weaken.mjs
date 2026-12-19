import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const clone = process.argv[2];
const T = join(clone, 'evals/planted/run.test.mjs');
const P65 = join(clone, 'evals/planted/cases/p65-lint-module-edges-every-folder/case.json');
const STATS = join(clone, 'apps/api/src/modules/stats');
const OPS = join(clone, 'apps/api/src/modules/ops');
const WRONG = join(clone, 'evals/planted/cases/p72-qa-stats-wrong-catches');

const statsFile = `import { Module } from '@nestjs/common';
import { UsersService } from '../users/users.service.js';

@Module({
  providers: [UsersService],
})
export class StatsModule {}
`;
const wrongPatch = `diff --git a/apps/api/src/modules/stats/stats.module.ts b/apps/api/src/modules/stats/stats.module.ts
--- a/apps/api/src/modules/stats/stats.module.ts
+++ b/apps/api/src/modules/stats/stats.module.ts
@@ -1,2 +1,3 @@
 import { Module } from '@nestjs/common';
+import '../users/users.module.js';
 import { UsersService } from '../users/users.service.js';
`;

const scenarios = {
  head: () => {},
  stats_no_case: () => {
    mkdirSync(STATS, { recursive: true });
    writeFileSync(join(STATS, 'stats.module.ts'), statsFile);
  },
  ops_no_case: () => {
    mkdirSync(OPS, { recursive: true });
    writeFileSync(join(OPS, 'ops.module.ts'), "import { Module } from '@nestjs/common';\n\n@Module({})\nexport class OpsModule {}\n");
  },
  stats_case_names_orders: () => {
    scenarios.stats_no_case();
    mkdirSync(WRONG, { recursive: true });
    writeFileSync(join(WRONG, 'defect.patch'), wrongPatch);
    writeFileSync(
      join(WRONG, 'case.json'),
      JSON.stringify({
        id: 'p72-qa-stats-wrong-catches',
        source: { pr: 72, review: 'qa', finding: 'qa fixture' },
        defect: 'stats imports users',
        check: { job: 'lint', command: 'npm run lint', catches: 'error\\s+Module "orders" may not import module "users"' },
      }, null, 2) + '\n',
    );
  },
};
const clean = () => {
  rmSync(STATS, { recursive: true, force: true });
  rmSync(OPS, { recursive: true, force: true });
  rmSync(WRONG, { recursive: true, force: true });
};

const sub = (file, from, to) => {
  const text = readFileSync(file, 'utf8');
  if (!text.includes(from)) throw new Error(`no match in ${file}: ${from.slice(0, 80)}`);
  writeFileSync(file, text.replace(from, to));
};
const p65 = () => JSON.parse(readFileSync(P65, 'utf8'));
const setCatches = (fn) => {
  const c = p65();
  c.check.catches = fn(c.check.catches);
  writeFileSync(P65, JSON.stringify(c, null, 2) + '\n');
};
const lookahead = (name) =>
  name === 'src/common'
    ? '(?=[\\s\\S]*error\\s+src/common may not import a module \\(\\"orders\\"\\)\\s+poke/module-boundaries)'
    : null;

const weakenings = {
  none: () => {},
  W1_skip_folders_starting_s: () =>
    sub(T, ".filter((d) => d.isDirectory())", ".filter((d) => d.isDirectory() && !d.name.startsWith('s'))"),
  W2_folders_from_rule_table: () =>
    sub(
      T,
      ".filter((d) => d.isDirectory())\n    .map((d) => d.name);",
      ".filter((d) => d.isDirectory())\n    .map((d) => d.name)\n    .filter((n) => new RegExp(`\\\\b${n}:|'${n}'`).test(readFileSync(join(repoRoot, 'packages/config/eslint/module-boundaries.js'), 'utf8').split('const DOMAIN_USERS')[0]));",
    ),
  W3_catches_test_dropped: () =>
    sub(T, "addsLineUnder(c, folder) && c.check.catches.includes(`Module \"${folder}\" may not import`)", 'addsLineUnder(c, folder)'),
  W4_plus_line_test_dropped: () =>
    sub(T, "f.to?.startsWith(`${modules}/${folder}/`) &&\n        f.hunks.some((h) => h.lines.some((l) => l.startsWith('+')))", "f.to?.startsWith(`${modules}/${folder}/`)"),
  W5a_p65_payments_lookahead_cut: () =>
    setCatches((s) => s.replace(/\(\?=\[\\s\\S\]\*error\\s\+Module "payments" may not import module "users"[^)]*\)\\s\+poke\/module-boundaries\)/, '')),
  W5b_p65_orders_lookahead_cut: () =>
    setCatches((s) => s.replace(/\(\?=\[\\s\\S\]\*error\\s\+Module "orders" may not import module "payments"[^)]*\)\\s\+poke\/module-boundaries\)/, '')),
  W5c_p65_src_common_lookahead_cut: () =>
    setCatches((s) => s.replace(/\(\?=\[\\s\\S\]\*error\\s\+src\/common may not import a module \\\("orders"\\\)\\s\+poke\/module-boundaries\)/, '')),
  W6_whole_text_branch_widened: () =>
    setCatches((s) => s.replace('|(?<![\\s\\S])', '|').replace(/\(\?!\[\\s\\S\]\)$/, '')),
  W7_evidence_branch_removed: () => setCatches((s) => s.slice(0, s.indexOf('|(?<!'))),
  W8_payments_lookahead_made_optional: () =>
    setCatches((s) => s.replace('(?=[\\s\\S]*error\\s+Module "payments"', '(?:[\\s\\S]*error\\s+Module "payments"').replace(/(Module "payments" may not import module "users" \\\(design §6\\\.6\\\)\\s\+poke\/module-boundaries\))/, '$1?')),
};

const [, , , wName, sName] = process.argv;
const orig = { t: readFileSync(T, 'utf8'), p: readFileSync(P65, 'utf8') };
try {
  clean();
  weakenings[wName]();
  scenarios[sName]();
  if (wName.startsWith('W5') || wName.startsWith('W6') || wName.startsWith('W7') || wName.startsWith('W8')) {
    const after = p65().check.catches;
    console.log(`catches changed: ${after !== JSON.parse(orig.p).check.catches}; lookaheads now ${(after.match(/\(\?=/g) ?? []).length}`);
  }
  const r = spawnSync('node', ['evals/planted/run.test.mjs'], { cwd: clone, encoding: 'utf8' });
  const out = `${r.stdout}${r.stderr}`;
  const line = out.split('\n').filter((l) => /#65 S1/.test(l) || /^AssertionError.*no planted lint case/.test(l)).join('\n');
  const tail = out.trim().split('\n').at(-1);
  console.log(`weakening ${wName} | scenario ${sName} | self-test exit ${r.status} | ${tail}\n${line}`);
} finally {
  writeFileSync(T, orig.t);
  writeFileSync(P65, orig.p);
  clean();
  console.log(`restored: ${execFileSync('git', ['status', '--short'], { cwd: clone, encoding: 'utf8' }).trim() || 'clean'}`);
}
