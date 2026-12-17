import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const [oldLib, newLib, repo] = process.argv.slice(2);
const { globToRegExp: oldRe } = await import(oldLib);
const { globToRegExp: newRe } = await import(newLib);
const { HARNESS } = await import(`${repo}/scripts/guards/harness-change.mjs`);
const { DEPS_PATHS, PLANTED_APPLICATION } = await import(`${repo}/scripts/guards/plan-scope.mjs`);
const scope = JSON.parse(readFileSync(`${repo}/docs/process/plan-scope.json`, 'utf8'));
const globs = [...new Set([...HARNESS, ...PLANTED_APPLICATION, ...DEPS_PATHS, ...scope.always, ...scope.productPaths,
  ...Object.values(scope.aliases).filter(Array.isArray).flat(),
  ...Object.values(scope.sections).flatMap((s) => s.paths.filter((p) => !p.startsWith('@')))])];
const files = execFileSync('git', ['ls-files', '-z'], { cwd: repo, encoding: 'utf8' }).split('\0').filter(Boolean);
let pairs = 0, differ = 0, matched = 0;
for (const g of globs) {
  const a = oldRe(g), b = newRe(g);
  for (const f of files) {
    pairs++;
    const x = a.test(f), y = b.test(f);
    if (y) matched++;
    if (x !== y) { differ++; console.log(`DIFFERS ${g} ${f} old=${x} new=${y}`); }
  }
}
console.log(`${globs.length} globs x ${files.length} tracked files = ${pairs} pairs; ${matched} matches; ${differ} differ`);
const t = (re, g, p) => { try { return re(g).test(p) ? 'takes' : 'refuses'; } catch (e) { return `throws: ${e.message}`; } };
for (const [g, ps] of [['src/{*.ts,*.tsx}', ['src/a.ts', 'src/a.tsx', 'src/x/a.ts']], ['{src/**,test/**}', ['src/a/b.ts', 'test/c.ts']],
  ['src/{a?,b}.ts', ['src/.ts', 'src/a.ts', 'src/ax.ts', 'src/b.ts']], ['apps/{config*,x}/y', ['apps/confi/y', 'apps/configs/y', 'apps/x/y']],
  ['a/{b,{c,d}}/x', ['a/b/x', 'a/c/x']], ['a/{}/x', ['a//x']], ['apps/web/src/{*.ts,*.tsx}', ['apps/web/src/main.tsx']], ['apps/{a?,b}/**', ['apps/ax/x', 'apps/a/x']]])
  for (const p of ps) console.log(`${g}\t${p}\told: ${t(oldRe, g, p)}\tnew: ${t(newRe, g, p)}`);
