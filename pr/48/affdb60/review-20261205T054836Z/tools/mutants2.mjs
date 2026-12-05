import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const clone = process.argv[2];
const target = `${clone}/scripts/qa/eval-results.mjs`;
const original = readFileSync(target, 'utf8');

const MUTANTS = [
  ['K1 allure_report dropped from the top-level list', "  'allure_report',\n];", '];'],
  ['K2 metrics dropped from the top-level list', "  'metrics',\n  'subject',\n  'allure_report',\n];", "  'subject',\n  'allure_report',\n];"],
  ['K3 subject dropped from the top-level list', "  'subject',\n  'allure_report',\n];", "  'allure_report',\n];"],
  ['K4 ref dropped from the top-level list', "  'ref',\n  'started',", "  'started',"],
  ['K5 the Actions keys not spread into the top-level list', '  ...ACTIONS_ONLY,\n', ''],
  ['K6 the outcome list allows one more key (link)', "const OUTCOME_KEYS = ['id', 'outcome', 'detail'];", "const OUTCOME_KEYS = ['id', 'outcome', 'detail', 'link'];"],
  ['K7 the outcome list allows one more key (trial)', "const OUTCOME_KEYS = ['id', 'outcome', 'detail'];", "const OUTCOME_KEYS = ['id', 'outcome', 'detail', 'trial'];"],
  ['K8 the top-level list allows one more key (report_url)', "  'allure_report',\n];", "  'allure_report',\n  'report_url',\n];"],
  ['K9 no key check on outcomes', '    if (!isObject(o) || !onlyKeys(o, OUTCOME_KEYS)) return false;', '    if (!isObject(o)) return false;'],
  ['K10 no key check at the top level', '  if (!isObject(file) || !onlyKeys(file, FILE_KEYS) || file.schema !== 1) return false;', '  if (!isObject(file) || file.schema !== 1) return false;'],
  ['K11 onlyKeys with some instead of every', 'Object.keys(o).every((key) => keys.includes(key))', 'Object.keys(o).some((key) => keys.includes(key))'],
  ['K12 toWellFormed removed', '[...text.toWellFormed()]', '[...text]'],
  ['K13 manual checks run and source only (attempt, pull_requests free)', "if (file.event === 'manual') return ACTIONS_ONLY.every((key) => !(key in file));", "if (file.event === 'manual') return ['run', 'source'].every((key) => !(key in file));"],
  ['K14 Actions shape: run not required', '    isPositive(file.run) &&\n', "    (!('run' in file) || isPositive(file.run)) &&\n"],
  ['K15 Actions shape: attempt not required', '    isPositive(file.attempt) &&\n', "    (!('attempt' in file) || isPositive(file.attempt)) &&\n"],
];

for (const [name, from, to] of MUTANTS) {
  if (!original.includes(from)) {
    console.log(`${name}: NOT APPLIED (pattern not found)`);
    continue;
  }
  writeFileSync(target, original.replace(from, to));
  try {
    const u = spawnSync(process.execPath, ['scripts/qa/eval-results.test.mjs'], { encoding: 'utf8', cwd: clone });
    const fails = (u.stdout.match(/^FAIL .*/gm) || []).map((l) => l.slice(5));
    console.log(name);
    console.log(`  unit: exit ${u.status}; ${u.stdout.trim().split('\n').pop()}${u.stderr ? ' stderr: ' + u.stderr.split('\n')[0] : ''}`);
    for (const f of fails.slice(0, 4)) console.log(`    FAIL ${f}`);
    if (fails.length > 4) console.log(`    ... ${fails.length - 4} more`);
  } finally {
    writeFileSync(target, original);
  }
}
const d = spawnSync('git', ['diff', '--stat'], { encoding: 'utf8', cwd: clone });
console.log(`restored; git diff --stat: [${d.stdout.trim()}]`);
