// usage: node guard-mutants.mjs <clone>   each mutant alone: edit, run guards.test.mjs, revert
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const C = process.argv[2];
const LIB = 'scripts/guards/lib.mjs';
const TEST = 'scripts/guards/guards.test.mjs';
const HC = 'scripts/guards/harness-change.mjs';
const PS = 'scripts/guards/plan-scope.mjs';
const SCOPE = 'docs/process/plan-scope.json';
const json = (edit) => (s) => JSON.stringify(edit(JSON.parse(s)), null, 2) + '\n';
const mutants = [
  ['G1 lib: unbalanced test flipped (close > open)', LIB, (s) => s.replace('close < open', 'close > open')],
  ['G2 lib: nested-brace refusal dropped', LIB, (s) => s.replace(" || inside.includes('{')", '')],
  ['G3 lib: empty-brace refusal dropped', LIB, (s) => s.replace(' || !inside', '')],
  ['G4 lib: closing brace found with lastIndexOf', LIB, (s) => s.replace("part.indexOf('}')", "part.lastIndexOf('}')")],
  ['G5 lib: stray closing brace allowed (open < 0 check dropped)', LIB, (s) => s.replace('if (open < 0 || close < open', 'if (close < open')],
  ['G6 lib: expansions joined without the end anchor', LIB, (s) => s.replace(".join('|')})$`)", ".join('|')})`)")],
  ['G7 lib: alternatives trimmed of spaces', LIB, (s) => s.replace("inside.split(',')", "inside.split(',').map((a) => a.trim())")],
  ['G8 lib: braces read literally again (expand returns the glob)', LIB, (s) => s.replace('const expand = (part) => {', 'const expand = (part) => { return [part];')],
  ['G9 lib: main\'s matcher restored', LIB, () => readFileSync('<main-clone>/' + LIB, 'utf8')],
  ['G10 compile test: HARNESS not read', TEST, (s) => s.replace('    ...HARNESS,\n    ...PLANTED_APPLICATION,', '    ...PLANTED_APPLICATION,')],
  ['G11 compile test: DEPS_PATHS not read', TEST, (s) => s.replace('    ...DEPS_PATHS,\n    ...scope.always,', '    ...scope.always,')],
  ['G12 compile test: always and productPaths not read', TEST, (s) => s.replace('    ...scope.always,\n    ...scope.productPaths,', '')],
  ['G13 compile test: a throwing glob ignored', TEST, (s) => s.replace('return [`${glob}: ${e.message}`];', 'return [];')],
  ['G14 compile test: no example path written', TEST, (s) => s.replace('const examplesOf = (glob) => {', 'const examplesOf = (glob) => { return [];')],
  ['G15 compile test: size floor removed and aliases not read', TEST, (s) => s.replace("    ...Object.entries(scope.aliases)\n      .filter(([name]) => !name.startsWith('$'))\n      .flatMap(([, globs]) => globs),", '')],
  ['R5 pin: cts dropped from the eslint.config pattern', HC, (s) => s.replace('{js,mjs,cjs,ts,mts,cts}', '{js,mjs,cjs,ts,mts}')],
  ['R6 pin: cjs dropped', HC, (s) => s.replace('{js,mjs,cjs,ts,mts,cts}', '{js,mjs,ts,mts,cts}')],
  ['R7 pin: mts dropped', HC, (s) => s.replace('{js,mjs,cjs,ts,mts,cts}', '{js,mjs,cjs,ts,cts}')],
  ['B-HARNESS bad glob in HARNESS (apps/{}/x)', HC, (s) => s.replace("  'CLAUDE.md',\n];", "  'CLAUDE.md',\n  'apps/{}/x',\n];")],
  ['B-DEPS bad glob in DEPS_PATHS (apps/{a,b)', PS, (s) => s.replace("  'package-lock.json',\n];", "  'package-lock.json',\n  'apps/{a,b',\n];")],
  ['B-PLANTED bad glob in PLANTED_APPLICATION (nested)', PS, (s) => s.replace("['evals/planted/cases/*/defect.patch']", "['evals/planted/cases/*/defect.patch', 'a/{b,{c,d}}']")],
  ['B-productPaths bad glob in plan-scope.json productPaths', SCOPE, json((j) => ({ ...j, productPaths: [...j.productPaths, 'apps/{}/y'] }))],
  ['B-always bad glob in plan-scope.json always', SCOPE, json((j) => ({ ...j, always: [...(j.always ?? []), 'x}/y'] }))],
  ['B-alias bad glob in a plan-scope.json alias', SCOPE, json((j) => ({ ...j, aliases: { ...j.aliases, e2e: [...j.aliases.e2e, 'e2e/{a,'] } }))],
  ['B-section bad glob in a plan section', SCOPE, json((j) => { const k = Object.keys(j.sections)[5]; j.sections[k].paths.push('apps/web/{}/z'); return j; })],
  ['B2 third review: apps/web/src/{*.ts,*.tsx} in a plan section', SCOPE, json((j) => { const k = Object.keys(j.sections)[5]; j.sections[k].paths.push('apps/web/src/{*.ts,*.tsx}'); return j; })],
  ['B3 third review: apps/{a?,b}/** in productPaths', SCOPE, json((j) => ({ ...j, productPaths: [...j.productPaths, 'apps/{a?,b}/**'] }))],
  ['L1 single-alternative brace meant literally: apps/web/src/routes/{id}.tsx', SCOPE, json((j) => { const k = Object.keys(j.sections)[5]; j.sections[k].paths.push('apps/web/src/routes/{id}.tsx'); return j; })],
  ['L2 escaped brace meant literally: apps/web/src/\\{x\\}.ts', SCOPE, json((j) => { const k = Object.keys(j.sections)[5]; j.sections[k].paths.push('apps/web/src/\\{x\\}.ts'); return j; })],
];
const run = () => {
  const r = spawnSync('node', [TEST], { cwd: C, encoding: 'utf8' });
  const out = `${r.stdout}${r.stderr}`;
  const summary = out.match(/guards self-test: \d+\/\d+ passed/)?.[0] ?? out.trim().split('\n').at(-1);
  const fails = [...out.matchAll(/^not ok \d+ - (.*)$|^FAIL\s+(.*)$|^✗ (.*)$/gm)].map((m) => m[1] ?? m[2] ?? m[3]);
  return { code: r.status, summary, fails, out };
};
const base = run();
console.log(`unmutated: exit ${base.code}, ${base.summary}`);
for (const [name, file, edit] of mutants) {
  const path = join(C, file);
  const before = readFileSync(path, 'utf8');
  const after = edit(before);
  if (after === before) {
    console.log(`${name}: DID NOT APPLY`);
    continue;
  }
  writeFileSync(path, after);
  const r = run();
  writeFileSync(path, before);
  const failing = r.out.split('\n').filter((l) => /^(not ok|FAIL|✗|  ✗)/.test(l) || /^fail /i.test(l)).slice(0, 3).join(' | ');
  console.log(`${r.code === 0 ? 'SURVIVED' : 'KILLED  '} ${name}: exit ${r.code}, ${r.summary}${failing ? ` :: ${failing.slice(0, 300)}` : ''}`);
}
execFileSync('git', ['-C', C, 'diff', '--exit-code', '--stat']);
console.log('tree clean after the mutants');
