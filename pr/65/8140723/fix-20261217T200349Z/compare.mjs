import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const [oldLib, newLib, repo] = process.argv.slice(2);
const { globToRegExp: oldRe } = await import(oldLib);
const { globToRegExp: newRe } = await import(newLib);
const { HARNESS } = await import(`${repo}/scripts/guards/harness-change.mjs`);
const { DEPS_PATHS, PLANTED_APPLICATION } = await import(`${repo}/scripts/guards/plan-scope.mjs`);
const scope = JSON.parse(readFileSync(`${repo}/docs/process/plan-scope.json`, 'utf8'));
const globs = [...new Set([...HARNESS, ...PLANTED_APPLICATION, ...DEPS_PATHS, ...scope.always, ...scope.productPaths,
  ...Object.entries(scope.aliases).filter(([n]) => !n.startsWith('$')).flatMap(([, g]) => g),
  ...Object.values(scope.sections).flatMap((s) => s.paths.filter((p) => !p.startsWith('@')))])];
const files = execFileSync('git', ['ls-files', '-z'], { cwd: repo, encoding: 'utf8' }).split('\0').filter(Boolean);
let pairs = 0, differ = 0, matched = 0;
for (const g of globs) {
  const a = oldRe(g), b = newRe(g);
  for (const f of files) { pairs++; const x = a.test(f), y = b.test(f); if (y) matched++; if (x !== y) { differ++; console.log(`DIFFERS ${g} ${f}`); } }
}
console.log(`${globs.length} globs x ${files.length} tracked files = ${pairs} pairs; ${matched} matches; ${differ} differ (main's matcher vs this tree's)`);
