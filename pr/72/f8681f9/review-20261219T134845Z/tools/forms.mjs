import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const clone = process.argv[2];
const M = join(clone, 'apps/api/src/modules');
const C = join(clone, 'evals/planted/cases');
const made = [];
const put = (path, text) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
};
const mod = (rel, body = "import { Module } from '@nestjs/common';\n\n@Module({})\nexport class X {}\n") => {
  put(join(M, rel), body);
  made.push(join(M, rel.split('/')[0]));
};
const lintCase = (id, folder, file, catches, extra = {}) => {
  const patch = `diff --git a/apps/api/src/modules/${folder}/${file} b/apps/api/src/modules/${folder}/${file}
--- a/apps/api/src/modules/${folder}/${file}
+++ b/apps/api/src/modules/${folder}/${file}
@@ -1,1 +1,2 @@
 import { Module } from '@nestjs/common';
+import '../users/users.module.js';
`;
  put(join(C, id, 'defect.patch'), patch);
  put(
    join(C, id, 'case.json'),
    JSON.stringify({ id, source: { pr: 72, review: 'qa', finding: 'qa' }, defect: 'qa', check: { job: 'lint', command: 'npm run lint', catches }, ...extra }, null, 2) + '\n',
  );
  made.push(join(C, id));
};

const forms = {
  F1_nested_new_folder_admin_reports_no_case: () => mod('admin/reports/reports.module.ts'),
  F2_subfolder_of_covered_stats: () => {
    put(join(M, 'stats/charts/charts.ts'), "export const charts = 1;\n");
    made.push(join(M, 'stats/charts'));
  },
  F3_folder_without_module_ts_ops_service_only: () => mod('ops/ops.service.ts', 'export class OpsService {}\n'),
  F4a_name_with_dot_stats_v2_no_case: () => mod('stats.v2/stats.module.ts'),
  F4b_stats_v2_case_with_escaped_catches: () => {
    mod('stats.v2/stats.module.ts');
    lintCase('p72qa-f4b', 'stats.v2', 'stats.module.ts', 'error\\s+Module "stats\\.v2" may not import module "users"');
  },
  F4c_stats_v2_case_with_unescaped_catches: () => {
    mod('stats.v2/stats.module.ts');
    lintCase('p72qa-f4c', 'stats.v2', 'stats.module.ts', 'error\\s+Module "stats.v2" may not import module "users"');
  },
  F5_file_directly_under_modules: () => {
    put(join(M, 'reports.ts'), "export const reports = 1;\n");
    made.push(join(M, 'reports.ts'));
  },
  F6_new_folder_case_in_tier_never_run: () => {
    mod('ai/ai.module.ts');
    lintCase('p72qa-f6', 'ai', 'ai.module.ts', 'error\\s+Module "ai" may not import module "users"', { tier: 'nightly' });
  },
};

const [, , , name] = process.argv;
try {
  forms[name]();
  const r = spawnSync('node', ['evals/planted/run.test.mjs'], { cwd: clone, encoding: 'utf8' });
  const out = `${r.stdout}${r.stderr}`;
  const line = out
    .split('\n')
    .filter((l) => /#65 S1/.test(l) || /^AssertionError.*no planted lint case/.test(l))
    .map((l) => l.slice(0, 160))
    .join('\n');
  console.log(`${name} | branch ${execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: clone, encoding: 'utf8' }).trim()} | self-test exit ${r.status}\n${line}`);
} finally {
  for (const p of made) rmSync(p, { recursive: true, force: true });
  console.log(`restored: ${execFileSync('git', ['status', '--short'], { cwd: clone, encoding: 'utf8' }).trim() || 'clean'}`);
}
