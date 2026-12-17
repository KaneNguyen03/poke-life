// usage: node braces.mjs <head clone> <main clone>
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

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
const rows = [
  ['apps/web/src/routes/{id}.tsx', ['apps/web/src/routes/id.tsx', 'apps/web/src/routes/{id}.tsx']],
  ['a/{}/x', ['a//x', 'a/{}/x']],
  ['x/{{a},b}/y', ['x/a/y', 'x/b/y']],
  ['a/{b,{c,d}}/x', ['a/b/x']],
  ['a/{b,c}/{d,e}', ['a/b/d', 'a/c/e', 'a/b/c']],
  ['a/\\{x\\}.ts', ['a/{x}.ts', 'a/\\x\\.ts']],
  ['a/\\{b,c\\}', ['a/{b,c}', 'a/\\b']],
  ['a/{b,}x', ['a/bx', 'a/x']],
  ['a/{,}x', ['a/x']],
  ['src/{*.ts,*.tsx}', ['src/a.ts', 'src/x/a.ts']],
  ['a/{b,c', ['a/b']],
  ['a/b,c}', ['a/b,c}']],
  ['**/eslint.config.{js,mjs,cjs,ts,mts,cts}', ['eslint.config.cts', 'x/eslint.config.mjs', 'myeslint.config.js']],
];
console.log('| Glob | Path | main | head | minimatch |');
console.log('| --- | --- | --- | --- | --- |');
for (const [g, ps] of rows)
  for (const p of ps)
    console.log(`| \`${g}\` | \`${p}\` | ${run(OLD, g, p)} | ${run(NEW, g, p)} | ${minimatch(p, g, { dot: true }) ? 'takes' : 'refuses'} |`);
