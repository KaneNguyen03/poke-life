import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [, , clone, name] = process.argv;
const T = join(clone, 'evals/planted/run.test.mjs');
const P65 = join(clone, 'evals/planted/cases/p65-lint-module-edges-every-folder/case.json');
const sub = (file, from, to) => {
  const text = readFileSync(file, 'utf8');
  if (!text.includes(from)) throw new Error(`no match in ${file}: ${from.slice(0, 90)}`);
  writeFileSync(file, text.replace(from, to));
};
const setCatches = (fn) => {
  const c = JSON.parse(readFileSync(P65, 'utf8'));
  c.check.catches = fn(c.check.catches);
  writeFileSync(P65, JSON.stringify(c, null, 2) + '\n');
};
const JUDGE = `    const catches = new RegExp(c.check.catches, 'im');
    return (
      !catches.test(lintOutput(folders.filter((f) => f !== folder))) &&
      catches.test(lintOutput(folders))
    );`;

const weakenings = {
  none: () => {},
  W1_skip_folders_starting_s: () =>
    sub(T, '.filter((d) => d.isDirectory())', ".filter((d) => d.isDirectory() && !d.name.startsWith('s'))"),
  W2_folders_from_rule_table: () =>
    sub(
      T,
      '.map((d) => d.name)\n    .sort();',
      ".map((d) => d.name)\n    .filter((n) => new RegExp(`\\\\b${n}:|'${n}'`).test(readFileSync(join(repoRoot, 'packages/config/eslint/module-boundaries.js'), 'utf8').split('const DOMAIN_USERS')[0]))\n    .sort();",
    ),
  W3_judgement_true: () => sub(T, JUDGE, '    return true;'),
  W3d_substring_test_of_f8681f9: () =>
    sub(T, JUDGE, '    return c.check.catches.includes(`Module "${folder}" may not import`);'),
  W3a_must_not_match_half_dropped: () =>
    sub(T, '      !catches.test(lintOutput(folders.filter((f) => f !== folder))) &&\n', ''),
  W3b_must_match_half_dropped: () =>
    sub(T, ' &&\n      catches.test(lintOutput(folders))', ''),
  W3c_tier_test_dropped: () => sub(T, " || (c.tier ?? 'pr') !== 'pr'", ''),
  W3e_addsLineUnder_dropped: () => sub(T, ' || !addsLineUnder(c, folder)', ''),
  Wx_made_up_lines_point_at_x_as_first_review_wrote: () =>
    sub(
      T,
      '        folders.map(\n          (to) =>\n            `  1:1  error  Module "${from}" may not import module "${to}" (design §6.6)  poke/module-boundaries`,\n        ),',
      '        [`  1:1  error  Module "${from}" may not import module "x" (design §6.6)  poke/module-boundaries`],',
    ),
  Wsrc_common_lines_dropped: () =>
    sub(
      T,
      '      ...folders.map(\n        (to) =>\n          `  1:1  error  src/common may not import a module ("${to}")  poke/module-boundaries`,\n      ),\n',
      '',
    ),
  W6_p65_whole_text_branch_widened: () =>
    setCatches((s) => s.replace('|(?<![\\s\\S])', '|').replace(/\(\?!\[\\s\\S\]\)$/, '')),
  W7_p65_evidence_branch_removed: () => setCatches((s) => s.slice(0, s.indexOf('|(?<!'))),
  W8_p65_payments_lookahead_optional: () =>
    setCatches((s) =>
      s
        .replace('(?=[\\s\\S]*error\\s+Module "payments"', '(?:[\\s\\S]*error\\s+Module "payments"')
        .replace(/(Module "payments" may not import module "users" \\\(design §6\\\.6\\\)\\s\+poke\/module-boundaries\))/, '$1?'),
    ),
};

const orig = { t: readFileSync(T, 'utf8'), p: readFileSync(P65, 'utf8') };
try {
  weakenings[name]();
  const r = spawnSync('node', ['evals/planted/run.test.mjs'], { cwd: clone, encoding: 'utf8' });
  const out = `${r.stdout}${r.stderr}`;
  const lines = out
    .split('\n')
    .filter((l) => /^(ok|FAIL)\s+#(65 S1|72 N1)/.test(l) || /^AssertionError/.test(l))
    .map((l) => l.slice(0, 170))
    .join('\n');
  console.log(`${name} | self-test exit ${r.status} | ${out.trim().split('\n').at(-1)}\n${lines}`);
} finally {
  writeFileSync(T, orig.t);
  writeFileSync(P65, orig.p);
  console.log(`restored: ${execFileSync('git', ['status', '--short'], { cwd: clone, encoding: 'utf8' }).trim() || 'clean'}`);
}
