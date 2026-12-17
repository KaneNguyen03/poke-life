// usage: node braces.mjs <head clone> <main clone>
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';

const [headDir, mainDir] = process.argv.slice(2);
const NEW = await import(pathToFileURL(join(headDir, 'scripts/guards/lib.mjs')));
const OLD = await import(pathToFileURL(join(mainDir, 'scripts/guards/lib.mjs')));
const { minimatch } = createRequire(join(headDir, 'package.json'))('minimatch');

const run = (lib, g, p) => {
  try {
    return lib.globToRegExp(g).test(p) ? 'takes' : 'refuses';
  } catch (e) {
    return `throws (${e.message.replace(/^Invalid regular expression: .*: /, '')})`;
  }
};
const mm = (g, p) => (minimatch(p, g, { dot: true }) ? 'takes' : 'refuses');
const bash = (g) => {
  try {
    return execFileSync('bash', ['-c', `set -f; printf '%s\\n' ${g.replace(/[*?\\]/g, '\\$&')}`], {
      encoding: 'utf8',
    })
      .trim()
      .split('\n')
      .join(' ');
  } catch {
    return 'error';
  }
};

const rows = [
  ['src/{*.ts,*.tsx}', ['src/a.ts', 'src/a.tsx', 'src/x/a.ts', 'src/*.ts']],
  ['{src/**,test/**}', ['src/a/b.ts', 'test/c.ts', 'lib/src/a.ts', 'src']],
  ['src/{a?,b}.ts', ['src/.ts', 'src/a.ts', 'src/ax.ts', 'src/b.ts']],
  ['apps/{config*,x}/y', ['apps/confi/y', 'apps/config/y', 'apps/configgg/y', 'apps/x/y']],
  ['a/{b,{c,d}}/x', ['a/b/x', 'a/c/x', 'a/d/x']],
  ['a/{}/x', ['a//x', 'a/{}/x']],
  ['apps/web/src/{*.ts,*.tsx}', ['apps/web/src/main.tsx', 'apps/web/src/main.ts']],
  ['apps/{a?,b}/**', ['apps/ax/x', 'apps/a/x', 'apps/b/c/d']],
  ['apps/web/src/routes/{id}.tsx', ['apps/web/src/routes/id.tsx', 'apps/web/src/routes/{id}.tsx']],
  ['a/{b/c,d}/e', ['a/b/c/e', 'a/d/e', 'a/b/e']],
  ['a/{b,}x', ['a/bx', 'a/x', 'a/b']],
  ['a/{,b}/x', ['a//x', 'a/b/x', 'a/x']],
  ['a/{b,c', ['a/{b,c', 'a/b']],
  ['a/b,c}', ['a/b,c}', 'a/b']],
  ['a/\\{b,c\\}', ['a/{b,c}', 'a/b']],
  ['a/{b,c}/{d,e}', ['a/b/d', 'a/c/e', 'a/b/e']],
  ['**/{a,b}/**', ['a/x', 'x/b/y', 'xa/y']],
  ['{**/,}x.md', ['x.md', 'd/x.md', 'dx.md']],
  ['a/{**,b}/c', ['a/c', 'a/x/y/c', 'a/b/c', 'ac']],
  ['**/eslint.config.{js,mjs,cjs,ts,mts,cts}', ['eslint.config.cts', 'apps/x/eslint.config.mts', 'myeslint.config.js', 'eslint.config.jsx', 'eslint.config.{js,mjs,cjs,ts,mts,cts}']],
  ['a/}{b,c}', ['a/}b']],
  ['a/{b,c}}', ['a/b}']],
];
console.log('| Glob | bash expands to | Path | main | head | minimatch |');
console.log('| --- | --- | --- | --- | --- | --- |');
for (const [g, paths] of rows)
  for (const p of paths)
    console.log(`| \`${g}\` | \`${bash(g)}\` | \`${p}\` | ${run(OLD, g, p)} | ${run(NEW, g, p)} | ${mm(g, p)} |`);
