// usage: node guard-mutants.mjs <clone>   each mutant alone: edit, run guards.test.mjs, revert
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const C = process.argv[2];
const LIB = 'scripts/guards/lib.mjs';
const TEST = 'scripts/guards/guards.test.mjs';
const r = (a, b) => (s) => s.replace(a, b);
const mutants = [
  ['G2 nested-brace refusal dropped', LIB, r("    if (inside.includes('{')) refuse('nested braces');\n", '')],
  ['G4 closing brace found with lastIndexOf', LIB, r("part.indexOf('}')", "part.lastIndexOf('}')")],
  ['G10 guardGlobs reads no HARNESS', TEST, r('const guardGlobs = () => [\n  ...HARNESS,\n', 'const guardGlobs = () => [\n')],
  ['G11 guardGlobs reads no DEPS_PATHS', TEST, r('  ...DEPS_PATHS,\n  ...scope.always,', '  ...scope.always,')],
  ['G12 guardGlobs reads no always and no productPaths', TEST, r('  ...scope.always,\n  ...scope.productPaths,\n', '')],
  ['G13 misread swallows a throwing glob', TEST, r('return [`${glob}: ${e.message}`];', 'return [];')],
  ['G14 no example path written', TEST, r('const examplesOf = (glob) => {', 'const examplesOf = (glob) => { return [];')],
  ['G15 guardGlobs reads no aliases', TEST, r("  ...Object.entries(scope.aliases)\n    .filter(([name]) => !name.startsWith('$'))\n    .flatMap(([, globs]) => globs),\n", '')],
  ['G16 guardGlobs reads no plan sections', TEST, r("  ...Object.values(scope.sections).flatMap((s) => s.paths.filter((p) => !p.startsWith('@'))),\n];", '];')],
  ['G17 guardGlobs reads no PLANTED_APPLICATION', TEST, r('  ...PLANTED_APPLICATION,\n  ...DEPS_PATHS,', '  ...DEPS_PATHS,')],
  ['M1 comma check before the nested check', LIB, r("    if (inside.includes('{')) refuse('nested braces');\n    if (!inside.includes(',')) refuse('a brace without a comma');", "    if (!inside.includes(',')) refuse('a brace without a comma');\n    if (inside.includes('{')) refuse('nested braces');")],
  ['M2 a stray closing brace no longer refused as unbalanced (open < 0 dropped)', LIB, r('if (open < 0 || close < open)', 'if (close < open)')],
  ['M3 unbalanced check removed', LIB, r("    if (open < 0 || close < open) refuse('unbalanced braces');\n", '')],
  ['M4 comma check removed', LIB, r("    if (!inside.includes(',')) refuse('a brace without a comma');\n", '')],
  ['M5 an empty brace {} allowed again', LIB, r("if (!inside.includes(','))", "if (inside && !inside.includes(','))")],
  ['M6 nested check only at the start of the brace', LIB, r("if (inside.includes('{'))", "if (inside.startsWith('{'))")],
  ['M7 refusal message no longer names the glob', LIB, r('throw new Error(`glob "${glob}": ${why}`);', 'throw new Error(why);')],
  ['M8 alternatives split on a comma and a space', LIB, r("inside.split(',')", "inside.split(/, ?/)")],
];
const run = () => {
  const p = spawnSync('node', [TEST], { cwd: C, encoding: 'utf8' });
  const out = `${p.stdout}${p.stderr}`;
  return { code: p.status, summary: out.match(/guards self-test: \d+\/\d+ passed/)?.[0] ?? out.trim().split('\n').at(-1), fails: out.split('\n').filter((l) => l.startsWith('FAIL ')).slice(0, 2).join(' | ') };
};
const base = run();
console.log(`unmutated: exit ${base.code}, ${base.summary}`);
for (const [name, file, edit] of mutants) {
  const path = join(C, file);
  const before = readFileSync(path, 'utf8');
  const after = edit(before);
  if (after === before) {
    console.log(`DID NOT APPLY ${name}`);
    continue;
  }
  writeFileSync(path, after);
  const res = run();
  writeFileSync(path, before);
  console.log(`${res.code === 0 ? 'SURVIVED' : 'KILLED  '} ${name}: exit ${res.code}, ${res.summary}${res.fails ? ` :: ${res.fails.slice(0, 220)}` : ''}`);
}
execFileSync('git', ['-C', C, 'diff', '--exit-code', '--stat']);
console.log('tree clean after the mutants');
