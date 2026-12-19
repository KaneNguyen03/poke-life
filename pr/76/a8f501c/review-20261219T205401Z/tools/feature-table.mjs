import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [clone, mainRef] = process.argv.slice(2);
const git = (...args) => execFileSync('git', ['-C', clone, ...args], { encoding: 'utf8' });

function mapOf(text) {
  const block = /^export const FEATURES = \{\n([\s\S]*?)\n\};$/m.exec(text);
  if (!block) throw new Error('no FEATURES block');
  const map = {};
  for (const line of block[1].split('\n')) {
    const row = /^\s*(['"])(.+?)\1:\s*(['"])(.+?)\3,?$/.exec(line);
    if (!row) throw new Error(`unreadable row: ${line}`);
    map[row[2]] = row[4];
  }
  return map;
}

const head = await import(pathToFileURL(join(clone, 'packages/config/allure/index.js')).href);
const headMap = mapOf(readFileSync(join(clone, 'packages/config/allure/index.js'), 'utf8'));
const mainMap = mapOf(git('show', `${mainRef}:packages/config/allure/index.js`));
if (JSON.stringify(headMap) !== JSON.stringify(head.FEATURES)) throw new Error('parsed head map differs from the module');

const files = git('ls-files')
  .split('\n')
  .filter((f) => /\.(test|spec)\.[cm]?[jt]sx?$/.test(f));
let changed = 0;
const rows = files.map((f) => {
  const before = head.featureFor(f, mainMap);
  const after = head.featureFor(f, head.FEATURES);
  if (before !== after) changed++;
  return { f, before, after, moved: before !== after };
});
console.log(`test files: ${files.length}; moved: ${changed}`);
console.log('\nMOVED');
for (const r of rows.filter((r) => r.moved)) console.log(`${r.f}\t${r.before}\t->\t${r.after}`);
console.log('\nUNCHANGED (by feature)');
const by = new Map();
for (const r of rows.filter((r) => !r.moved)) by.set(r.after, [...(by.get(r.after) ?? []), r.f]);
for (const [feat, fs] of [...by].sort()) {
  console.log(`\n## ${feat} (${fs.length})`);
  for (const f of fs) console.log(`  ${f}`);
}
const added = Object.keys(headMap).filter((k) => !(k in mainMap));
const removed = Object.keys(mainMap).filter((k) => !(k in headMap));
const revalued = Object.keys(mainMap).filter((k) => k in headMap && mainMap[k] !== headMap[k]);
console.log('\nROWS added:', JSON.stringify(added.map((k) => [k, headMap[k]])));
console.log('ROWS removed:', JSON.stringify(removed), 'revalued:', JSON.stringify(revalued));
console.log('FEATURES values main:', JSON.stringify([...new Set(Object.values(mainMap))]));
console.log('FEATURES values head:', JSON.stringify([...new Set(Object.values(headMap))]));
